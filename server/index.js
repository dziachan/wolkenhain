// Wolkenhain Online — Spielserver (HTTP für den Client + WebSocket für das Spiel).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { G, sendAll } from './game.js';
import { Instance } from './instance.js';
import { Player } from './entities.js';
import { handle, meData, leaveDungeon } from './handlers.js';
import { sendParty, leave as leaveParty } from './party.js';
import { loadAccount, saveAccount, createAccount, checkPass, validName, newChar, sanitizeLook, LOOK_OPTIONS } from './store.js';
import { TICK_MS, SNAP_MS } from '../shared/constants.js';
import { DUNGEONS } from '../shared/maps.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;

// ------------------------------------------------------------ Statische Dateien
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const ROUTES = [
  ['/vendor/three/', path.join(ROOT, 'node_modules/three/build')],
  ['/vendor/three-addons/', path.join(ROOT, 'node_modules/three/examples/jsm')],
  ['/client/', path.join(ROOT, 'client')],
  ['/shared/', path.join(ROOT, 'shared')],
];
const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/' || url === '/index.html') url = '/client/index.html';
  for (const [prefix, dir] of ROUTES) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, url.slice(prefix.length)));
    if (!file.startsWith(dir)) break;
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
    return;
  }
  res.writeHead(404);
  res.end('Nicht gefunden');
});

// ------------------------------------------------------------ Spielwelt
G.overworld = new Instance('welt');

function saveChar(p) {
  const c = p.c;
  if (p.inst && !p.inst.dungeon) { c.x = p.x; c.z = p.z; }
  else if (p.inst?.dungeon) { const e = DUNGEONS[p.inst.mapId].entrance; c.x = e.x; c.z = e.z; }
  c.map = 'welt';
  c.hp = p.dead ? Math.round(p.s.maxHp * 0.5) : Math.round(p.hp);
  c.mp = Math.round(p.mp);
  try { saveAccount(p.acc); } catch (e) { console.error('Speichern fehlgeschlagen', p.name, e); }
}

function enterWorld(sock, acc) {
  const p = new Player(sock, acc);
  sock.player = p;
  G.players.set(p.id, p);
  G.byName.set(p.name.toLowerCase(), p);
  sock.send(JSON.stringify({ t: 'ready', dev: G.dev }));
  G.overworld.addPlayer(p, p.c.x, p.c.z);
  p.send({ t: 'chat', ch: 'sys', msg: `Willkommen in Wolkenhain, ${p.name}! Linksklick: laufen & angreifen · Rechts ziehen: Kamera drehen · /hilfe` });
  sendAll({ t: 'chat', ch: 'world', from: '☁', msg: `${p.name} hat Wolkenhain betreten.` });
  console.log(`[+] ${p.name} (Stufe ${p.c.level}) — ${G.players.size} online`);
}

function logout(p) {
  if (!G.players.has(p.id)) return;
  if (p.party) leaveParty(p);
  saveChar(p);
  if (p.inst) p.inst.removePlayer(p);
  G.players.delete(p.id);
  G.byName.delete(p.name.toLowerCase());
  sendAll({ t: 'chat', ch: 'world', from: '☁', msg: `${p.name} hat Wolkenhain verlassen.` });
  console.log(`[-] ${p.name} — ${G.players.size} online`);
}

function handleAuth(sock, m) {
  const err = (msg) => sock.send(JSON.stringify({ t: 'autherr', msg }));
  if (m.t === 'auth') {
    const name = String(m.name || '').trim();
    const pass = String(m.pass || '');
    if (!validName(name)) return err('Name: 3–14 Zeichen, Buchstaben/Zahlen, beginnt mit einem Buchstaben.');
    if (pass.length < 3) return err('Passwort: mindestens 3 Zeichen.');
    if (G.byName.has(name.toLowerCase())) return err('Dieser Charakter ist bereits eingeloggt.');
    let acc = loadAccount(name);
    if (!acc) {
      acc = createAccount(name, pass);
      saveAccount(acc);
    } else if (!checkPass(acc, pass)) return err('Falsches Passwort.');
    sock.acc = acc;
    if (!acc.char) return sock.send(JSON.stringify({ t: 'needchar', name: acc.name, opts: LOOK_OPTIONS }));
    return enterWorld(sock, acc);
  }
  if (m.t === 'create' && sock.acc && !sock.acc.char) {
    sock.acc.char = newChar(sock.acc.name, sanitizeLook(m.look));
    saveAccount(sock.acc);
    return enterWorld(sock, sock.acc);
  }
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
wss.on('connection', (sock) => {
  sock.on('message', (data) => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    G.now = Date.now();
    try {
      if (sock.player) handle(sock.player, m);
      else handleAuth(sock, m);
    } catch (e) {
      console.error('Fehler bei Nachricht', m.t, e);
    }
  });
  sock.on('close', () => { if (sock.player) logout(sock.player); });
  sock.on('error', () => {});
});

// ------------------------------------------------------------ Spielschleife
let last = Date.now(), lastSnap = 0, lastParty = 0, lastSave = Date.now();
setInterval(() => {
  const now = Date.now();
  G.now = now;
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  for (const inst of G.instances.values()) {
    try { inst.update(now, dt); } catch (e) { console.error('Instanz-Fehler', e); }
  }
  for (const p of G.players.values()) if (p.moving && now - p.lastMove > 350) p.moving = false;
  if (now - lastSnap >= SNAP_MS) {
    lastSnap = now;
    for (const inst of G.instances.values()) if (inst.players.size) inst.snapshot(now);
    for (const p of G.players.values()) if (p.dirtyMe) { p.dirtyMe = false; p.send(meData(p)); }
  }
  if (now - lastParty >= 1000) {
    lastParty = now;
    for (const party of G.parties.values()) sendParty(party);
    // leere Dungeon-Instanzen nach 5 Minuten schließen
    for (const inst of G.instances.values()) {
      if (inst.dungeon && inst.players.size === 0 && inst.dungeon.emptySince && now - inst.dungeon.emptySince > 5 * 60 * 1000) G.instances.delete(inst.id);
    }
  }
  if (now - lastSave > 60000) {
    lastSave = now;
    for (const p of G.players.values()) saveChar(p);
  }
}, TICK_MS);

function shutdown() {
  console.log('\nSpeichere alle Spieler…');
  for (const p of G.players.values()) saveChar(p);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n☁  Wolkenhain Online läuft!`);
  console.log(`   Lokal:     http://localhost:${PORT}`);
  for (const ip of ips) console.log(`   Im Netzwerk: http://${ip}:${PORT}`);
  if (G.dev) console.log('   DEV-Modus: /level, /gold, /item, /xp, /heal aktiv');
  console.log('');
});

export { leaveDungeon };
