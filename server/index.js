// Wolkenhain Online — Spielserver (HTTP für den Client + WebSocket für das Spiel).
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { G } from './game.js';
import { createCore } from './core.js';
import * as store from './store.js';
import { Buckets } from './guard.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;

// ------------------------------------------------------------ Statische Dateien
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const ROUTES = [
  ['/vendor/', path.join(ROOT, 'vendor')],   // Three.js liegt im Repo (für GitHub Pages ohne Build)
  ['/assets/', path.join(ROOT, 'assets')],   // 3D-Modelle und Klänge
  ['/client/', path.join(ROOT, 'client')],
  ['/shared/', path.join(ROOT, 'shared')],
  ['/server/', path.join(ROOT, 'server')],
];
// Echte Adresse des Besuchers. Bei Railway steht der Vorserver dazwischen und trägt sie in X-Real-IP ein.
// Ohne Angabe: leer, dann gelten nur die Grenzen je Konto und je Verbindung (sonst teilten sich alle eine Adresse).
const HOSTED = !!process.env.RAILWAY_ENVIRONMENT;
const PROXY = HOSTED || process.env.TRUST_PROXY === '1';
const maintenance = process.env.WH_MAINTENANCE === '1';
function ipOf(req) {
  const ip = String((PROXY ? req.headers['x-real-ip'] : req.socket.remoteAddress) || '').trim().replace(/^::ffff:/, '').slice(0, 45);
  if (!net.isIP(ip)) return '';
  if (!ip.includes(':')) return ip;
  // Bei IPv6 gehört einem Anschluss ein ganzer /64-Block
  const [l, r = ''] = ip.split('::'), left = l.split(':'), right = r ? r.split(':') : [];
  const all = ip.includes('::') ? [...left.filter(Boolean), ...new Array(Math.max(0, 8 - left.filter(Boolean).length - right.length)).fill('0'), ...right] : left;
  return all.slice(0, 4).map((h) => parseInt(h, 16).toString(16)).join(':') + '::/64';
}
const requests = new Buckets(2000, 40);

const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...(HOSTED ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}) };
// Nur eigener Code darf laufen. Skripte, die direkt in einer Seite stehen, sind über ihre Prüfsumme erlaubt.
function policy(html) {
  const own = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  return `default-src 'self'; script-src 'self' ${own.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: ws: wss:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`;
}
const plain = (res, code, text) => { res.writeHead(code, { ...HEAD, 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text); };

function serve(req, res) {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { return plain(res, 400, 'Ungültige Adresse'); }
  if (url.includes('\0')) return plain(res, 400, 'Ungültige Adresse');
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'Nicht erlaubt');
  const ip = ipOf(req);
  // Nur für den Anfragenden selbst: wurde seine Adresse erkannt (Kürzel)? Sonst wirken die Grenzen je Adresse nicht.
  if (url === '/health') { res.setHeader('X-Besucher', ip ? crypto.createHash('sha256').update(ip).digest('hex').slice(0, 8) : 'unbekannt'); return plain(res, storageMissing ? 503 : 200, storageMissing ? 'Volume fehlt' : 'ok'); }
  if (ip && !G.dev && !requests.get(ip).take()) return plain(res, 429, 'Zu viele Anfragen');
  if (url === '/' || url === '/index.html') { res.writeHead(302, { ...HEAD, Location: '/client/' }); res.end(); return; }
  if (/\.(whkey|whb|jsonl)$/i.test(url)) return plain(res, 404, 'Nicht gefunden');
  if (url.endsWith('/')) url += 'index.html';
  const route = ROUTES.find(([prefix]) => url.startsWith(prefix));
  const file = route && path.normalize(path.join(route[1], url.slice(route[0].length)));
  if (!file || !file.startsWith(route[1] + path.sep)) return plain(res, 404, 'Nicht gefunden');
  if (route[0] === '/server/' && (path.extname(file) !== '.js' || ['index.js', 'store.js', 'paths.js', 'archive.js'].includes(path.basename(file)))) return plain(res, 404, 'Nicht gefunden');
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  if (file.endsWith('.html')) {
    fs.readFile(file, 'utf8', (err, html) => {
      if (err) return plain(res, 404, 'Nicht gefunden');
      res.writeHead(200, { ...HEAD, 'Content-Type': type, 'Cache-Control': 'no-cache', 'Content-Security-Policy': policy(html) });
      res.end(html);
    });
    return;
  }
  // Alles andere in Stücken: große Dateien liegen nie ganz im Speicher
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return plain(res, 404, 'Nicht gefunden');
    const music = file.endsWith('.mp3');   // Safari spielt Audio nur mit Teilabrufen ab
    const m = music && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    const a = m ? (m[1] ? +m[1] : Math.max(0, st.size - +m[2])) : 0, b = m && m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
    const head = { ...HEAD, 'Content-Type': type, ...(music ? { 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' } : { 'Cache-Control': 'no-cache' }) };
    if (m && a > b) { res.writeHead(416, { ...HEAD, 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
    res.writeHead(m ? 206 : 200, { ...head, 'Content-Length': b - a + 1, ...(m ? { 'Content-Range': `bytes ${a}-${b}/${st.size}` } : {}) });
    if (req.method === 'HEAD' || st.size === 0) return res.end();
    const stream = fs.createReadStream(file, { start: a, end: b });
    stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}
const server = http.createServer((req, res) => {
  try { serve(req, res); } catch (e) { console.error('Fehler bei Anfrage', e); if (!res.headersSent) plain(res, 500, 'Fehler'); else res.destroy(); }
});

// ------------------------------------------------------------ Spielwelt
G.dev = !HOSTED && process.env.NODE_ENV !== 'production' && process.env.DEV === '1';
// Bei einem fehlenden Railway-Volume keine leere Ersatzwelt für Logins öffnen.
const storageMissing = HOSTED && !store.PERSISTENT;
const core = createCore(store);
core.start();

const MAX_PER_IP = 20, MAX_ALL = 500;
const open = new Map();   // Adresse -> offene Verbindungen
const joins = new Buckets(60, 0.5);
// Nur die eigene Seite darf sich aus einem Browser verbinden. Programme ohne Origin (Testbots) bleiben erlaubt, sie haben dieselben Grenzen.
function ownOrigin(req) {
  if (!req.headers.origin) return true;
  try { return [req.headers.host, PROXY && req.headers['x-forwarded-host'], process.env.RAILWAY_PUBLIC_DOMAIN].includes(new URL(req.headers.origin).host); } catch { return false; }
}
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, verifyClient: ({ req }, done) => {
  if (maintenance || storageMissing) return done(false, 503);
  if (!ownOrigin(req)) return done(false, 403);
  const ip = ipOf(req);
  if (!G.dev && (wss.clients.size >= MAX_ALL || (ip && ((open.get(ip) || 0) >= MAX_PER_IP || !joins.get(ip).take())))) return done(false, 429);
  done(true);
} });
wss.on('error', () => {});   // Startfehler meldet server.on('error')
wss.on('connection', (sock, req) => {
  const ip = sock.ip = ipOf(req);
  // Freie Plätze für aktive Spieler. Im Charaktereditor darf man sich Zeit lassen.
  const idle = setTimeout(() => { if (!sock.player && !sock.acc) sock.terminate(); }, 60000);
  const selection = setTimeout(() => { if (!sock.player) sock.terminate(); }, 30 * 60000);
  sock.once('close', () => { clearTimeout(idle); clearTimeout(selection); });
  open.set(ip, (open.get(ip) || 0) + 1);
  sock.alive = true;
  sock.on('pong', () => { sock.alive = true; });
  sock.on('message', (data) => core.message(sock, data));
  sock.on('close', () => {
    const n = open.get(ip) - 1;
    if (n > 0) open.set(ip, n); else open.delete(ip);
    core.close(sock);
  });
  sock.on('error', () => {});
});
// Abgerissene Verbindungen beenden, sonst bliebe das Konto als „spielt gerade“ gesperrt.
setInterval(() => {
  for (const sock of wss.clients) {
    if (!sock.alive || sock.bufferedAmount > 8e6) { sock.terminate(); continue; }
    sock.alive = false; sock.ping();
  }
}, 40000);

const backup = () => store.backup().then((made) => { if (made) console.log('Spielstände gesichert.'); }, (e) => console.error('Sicherung fehlgeschlagen', e));
if (!maintenance && !storageMissing) { backup(); setInterval(backup, 3600000); }

// Ein unerwarteter Fehler darf nicht alle hinauswerfen: melden, speichern, weiterspielen.
process.on('uncaughtException', (e) => { console.error('Unerwarteter Fehler', e); try { core.saveAll(); } catch (x) { console.error(x); } });
server.on('error', (e) => { console.error('Server startet nicht:', e.message); process.exit(1); });

function shutdown() {
  console.log('\nSpeichere alle Spieler…');
  core.saveAll();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, process.env.BIND_HOST || '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n☁  Wolkenhain Online läuft!`);
  if (storageMissing) console.error('Kein dauerhaftes Volume für diese Welt. Anmeldungen bleiben gesperrt.');
  if (maintenance) console.log('Wartungsmodus. Anmeldungen gesperrt.');
  console.log(`   Lokal:     http://localhost:${PORT}`);
  for (const ip of ips) console.log(`   Im Netzwerk: http://${ip}:${PORT}`);
  if (G.dev) console.log('   DEV-Modus: /level, /gold, /item, /xp, /heal aktiv');
  console.log('');
});

