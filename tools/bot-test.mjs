// Integrationstest: zwei Bots loggen ein, kämpfen, bilden eine Gruppe, betreten einen Dungeon
// und besiegen den Boss. Aufruf: node tools/bot-test.mjs [port]   (Server mit DEV=1 starten!)
import WebSocket from 'ws';
import { getMap } from '../shared/maps.js';
import { findPath } from '../shared/path.js';

const PORT = process.argv[2] || 8091;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

class Bot {
  constructor(name) {
    this.name = name;
    this.ents = new Map();
    this.me = null;
    this.events = [];
    this.x = 0; this.z = 0;
  }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(`ws://localhost:${PORT}/ws`);
      this.ws.on('open', () => this.send({ t: 'auth', name: this.name, pass: 'test123' }));
      this.ws.on('error', rej);
      this.ws.on('message', (d) => {
        const m = JSON.parse(d);
        if (m.t !== 's') { this.events.push(m); if (this.events.length > 4000) this.events.splice(0, 1000); }
        if (m.t === 'needchar') this.send({ t: 'create', look: { hs: 2, hc: '#ff8fb1', ec: '#3a7aff', sk: '#ffe6d2', g: 'f' } });
        if (m.t === 'autherr') rej(new Error(m.msg));
        if (m.t === 'welcome') { this.map = m.map; this.x = m.x; this.z = m.z; this.ents.clear(); res(); }
        if (m.t === 'tp' || m.t === 'alive') { this.x = m.x; this.z = m.z; }
        if (m.t === 'me') this.me = m;
        if (m.t === 'pinv') this.lastInvite = m;
        if (m.t === 's') {
          for (const a of m.a || []) this.ents.set(a.id, { ...a });
          for (const id of m.d || []) this.ents.delete(id);
          for (const [id, x, z, f, st, hp] of m.e) { const e = this.ents.get(id); if (e) Object.assign(e, { x, z, st, hp }); }
          if (m.v) this.vit = m.v;
        }
        if (m.t === 'die') { const e = this.ents.get(m.id); if (e) e.dead = true; }
      });
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  chat(msg) { this.send({ t: 'chat', msg }); }
  nearestMob(filter = () => true) {
    let best = null, bd = 1e9;
    for (const e of this.ents.values()) {
      if (e.k !== 'm' || e.dead || (e.st & 2) || !filter(e)) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  async walkTo(tx, tz, stop = 0.5) {
    const map = getMap(this.map);
    let path = findPath(map, this.x, this.z, tx, tz, 20000) || [[tx, tz]];
    for (let k = 0; k < 600 && path.length; k++) {
      const [px, pz] = path[0];
      const last = path.length === 1;
      const dx = px - this.x, dz = pz - this.z, d = Math.hypot(dx, dz);
      if (Math.hypot(tx - this.x, tz - this.z) <= stop) return true;
      if (d < 0.3 && !last) { path.shift(); continue; }
      if (d < 0.05) return true;
      const step = Math.min(d, 0.5);
      this.x += (dx / d) * step; this.z += (dz / d) * step;
      this.send({ t: 'mv', x: this.x, z: this.z, f: Math.atan2(dx, dz), m: 1 });
      await sleep(95);
    }
    return Math.hypot(tx - this.x, tz - this.z) <= stop + 0.5;
  }
  async fight(mob, timeout = 30000) {
    const t0 = Date.now();
    this.send({ t: 'atk', id: mob.id });
    while (Date.now() - t0 < timeout) {
      const e = this.ents.get(mob.id);
      if (!e || e.dead || (e.st & 2)) return true;
      if (this.events.some((x) => x.t === 'dead' && !x.handled)) { for (const x of this.events) if (x.t === 'dead') x.handled = true; this.deaths = (this.deaths || 0) + 1; this.send({ t: 'respawn' }); await sleep(300); this.chat('/heal'); return false; }
      if (this.vit && this.vit[0] < this.vit[2] * 0.45) this.chat('/heal');
      // Telegraphs ausweichen (wie ein echter Spieler)
      for (const t of this.events) {
        if (t.t !== 'tele' || t.dodged) continue;
        t.dodged = true;
        let inside = false, ex = 0, ez = 0;
        if (t.sh === 'line') {
          const dx = Math.sin(t.ang), dz = Math.cos(t.ang);
          const px = this.x - t.x, pz = this.z - t.z, along = px * dx + pz * dz, side = px * dz - pz * dx;
          if (along > -1 && along < t.len + 1 && Math.abs(side) < t.w / 2 + 0.8) { inside = true; const sg = side >= 0 ? 1 : -1; ex = this.x + dz * sg * (t.w / 2 + 1.5 - Math.abs(side)); ez = this.z - dx * sg * (t.w / 2 + 1.5 - Math.abs(side)); }
        } else {
          const d = Math.hypot(this.x - t.x, this.z - t.z);
          if (d < t.r + 0.8) { inside = true; const a = d > 0.1 ? Math.atan2(this.z - t.z, this.x - t.x) : Math.random() * 6.28; ex = t.x + Math.cos(a) * (t.r + 1.6); ez = t.z + Math.sin(a) * (t.r + 1.6); }
        }
        if (inside) { this.dodges = (this.dodges || 0) + 1; await this.walkTo(ex, ez, 0.3); }
      }
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d > 1.8) await this.walkTo(e.x, e.z, 1.4);
      else await sleep(200);
      if (this.me && this.me.skills.v_hieb) this.send({ t: 'skill', k: 'v_hieb', id: mob.id });
      if (process.env.DBG && Math.random() < 0.05) console.log('   dbg', this.name, 'pos', this.x.toFixed(1), this.z.toFixed(1), 'mob', e.x, e.z, 'hp', e.hp, 'd', d.toFixed(2), 'hits', this.events.filter((x) => x.t === 'h').length, 'tp', this.events.filter((x) => x.t === 'tp').length, 'err', this.events.filter((x)=>x.t==='err').map(x=>x.msg).slice(-2));
    }
    return false;
  }
}

function assert(cond, msg) {
  if (!cond) { console.error('✗ FEHLER:', msg); process.exitCode = 1; } else log('✓', msg);
}

const stamp = Date.now() % 100000;
const a = new Bot('TestA' + stamp), b = new Bot('TestB' + stamp);
await a.connect();
await b.connect();
await sleep(500);
assert(a.me && a.me.lvl === 1, 'Bot A eingeloggt, Stufe 1');
assert([...a.ents.values()].some((e) => e.k === 'n'), 'NPCs sichtbar');
assert([...a.ents.values()].some((e) => e.id !== a.me && e.k === 'p' && e.name === b.name), 'Bot B für A sichtbar');

// Zu den Puscheln laufen und einen besiegen
await a.walkTo(100, 176, 1);
await sleep(400);
let mob = a.nearestMob((e) => e.mob === 'puschel');
assert(!!mob, 'Puschel in Sichtweite');
const xp0 = a.me.xp;
const won = await a.fight(mob);
await sleep(400);
assert(won, 'Puschel besiegt');
assert(a.me.xp > xp0 || a.me.lvl > 1, `Erfahrung erhalten (${xp0} → ${a.me.xp})`);
const hits = a.events.filter((e) => e.t === 'h' && e.s === a.events.find((x) => x.t === 'welcome').you);
assert(hits.length > 0, `Treffer-Ereignisse empfangen (${hits.length})`);

// Gruppe
a.send({ t: 'party', a: 'invite', name: b.name });
await sleep(300);
assert(!!b.lastInvite, 'Einladung bei B angekommen');
b.send({ t: 'party', a: 'accept', fid: b.lastInvite.fid });
await sleep(1300);
const pty = b.events.filter((e) => e.t === 'pty').pop();
assert(pty && pty.m.length === 2, 'Gruppe mit 2 Mitgliedern');

// Hochstufen (DEV) und Dungeon
for (const bot of [a, b]) { bot.chat('/level 14'); bot.chat('/item eisenschwert'); bot.chat('/item trank 20'); }
await sleep(400);
for (const bot of [a, b]) {
  const i = bot.me.inv.findIndex((s) => s && s.id === 'eisenschwert');
  if (i >= 0) bot.send({ t: 'equip', slot: i });
  for (const k of ['str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'dex', 'dex', 'dex', 'dex', 'dex', 'dex']) bot.send({ t: 'stat', k });
}
await sleep(300);
assert(a.me.lvl === 14, 'Stufe 14 gesetzt');
// Portal ansprechen (Teleport per Kristall)
const crystal = [...a.ents.values()].find((e) => e.npc === 'kristall');
for (const bot of [a, b]) {
  for (let k = 0; k < 6; k++) { await bot.walkTo(100, 141, 0.5); if (Math.hypot(bot.x - 100, bot.z - 141) < 3) break; }
  const cr = [...bot.ents.values()].find((e) => e.npc === 'kristall');
  bot.send({ t: 'npcact', id: cr.id, a: 'tp', dest: 'wald' });
}
await sleep(600);
assert(Math.abs(a.x - 30) < 2 && Math.abs(a.z - 76) < 2, 'Teleport zum Flüsterwald');
for (const bot of [a, b]) {
  let portal;
  for (let k = 0; k < 40 && !portal; k++) { portal = [...bot.ents.values()].find((e) => e.npc === 'hoehlenportal'); if (!portal) await sleep(100); }
  await bot.walkTo(portal.x, portal.z + 1.5, 0.3);
  bot.send({ t: 'npcact', id: portal.id, a: 'enter' });
  await sleep(500);
}
assert(a.map === 'wurzelhoehle' && b.map === 'wurzelhoehle', 'Beide in der Wurzelhöhle');
const instA = a.events.filter((e) => e.t === 'welcome').pop(), instB = b.events.filter((e) => e.t === 'welcome').pop();
await sleep(400);
assert([...a.ents.values()].some((e) => e.k === 'p' && e.name === b.name), 'Gleiche Instanz (B sichtbar für A)');

// Durch den Dungeon kämpfen: alle Monster bis zum Boss
const order = [[44, 84], [28, 58], [64, 47], [64, 25], [33, 19]];
let kills = 0;
for (const [x, z] of order) {
  await Promise.all([a.walkTo(x, z + 8, 1), b.walkTo(x + 1, z + 9, 1)]);
  for (let rep = 0; rep < 12; rep++) {
    const m1 = a.nearestMob((e) => Math.hypot(e.x - x, e.z - z) < 14);
    if (!m1) break;
    b.send({ t: 'atk', id: m1.id });
    const ok = await Promise.race([a.fight(m1, 45000), b.fight(m1, 45000)]);
    if (ok) kills++;
    for (const bot of [a, b]) {
      if (bot.vit && bot.vit[0] < bot.vit[2] * 0.5) bot.send({ t: 'use', id: 'trank' });
      if (bot.events.some((e) => e.t === 'dead' && !e.handled)) {
        for (const e of bot.events) if (e.t === 'dead') e.handled = true;
        bot.send({ t: 'respawn' });
        await sleep(300);
        bot.chat('/heal');
      }
    }
  }
}
// Endboss gezielt angehen
for (const bot of [a, b]) { bot.chat('/level 22'); bot.chat('/heal'); }
await sleep(300);
for (let k = 0; k < 4; k++) { await Promise.all([a.walkTo(33, 22, 1), b.walkTo(34, 23, 1)]); if (a.nearestMob((e) => e.mob === 'pilzkoenig')) break; }
await sleep(500);
const boss = a.nearestMob((e) => e.mob === 'pilzkoenig');
log('   Boss gefunden:', !!boss);
if (boss) {
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const e = a.ents.get(boss.id);
    if (!e || e.dead || (e.st & 2)) break;
    await Promise.all([a.fight(boss, 20000), b.fight(boss, 20000)]);
  }
}
// Falls zwei Bots den Boss nicht schaffen (für 5er-Gruppen ausgelegt): Dev-Abschluss, um Truhe & Abschluss zu prüfen
a.chat('/heal');
if (boss && !a.ents.get(boss.id) && !a.events.some((e) => e.t === 'dclear')) for (let k = 0; k < 4 && !a.ents.get(boss.id); k++) await a.walkTo(33, 22, 1);
const bossLeft = boss && a.ents.get(boss.id);
if (bossLeft && !bossLeft.dead && !(bossLeft.st & 2)) {
  log('   Boss nach 4 Min. bei', bossLeft.hp, 'LP — Dev-Abschluss per /toeten');
  a.send({ t: 'atk', id: boss.id });
  await sleep(200);
  a.chat('/toeten');
  await sleep(800);
}
log('   Kills im Dungeon:', kills, 'Tode:', a.deaths || 0, b.deaths || 0, 'Ausweichen:', a.dodges || 0, b.dodges || 0);
const clear = a.events.find((e) => e.t === 'dclear');
const teles = a.events.filter((e) => e.t === 'tele').length;
const shouts = a.events.filter((e) => e.t === 'shout').map((e) => e.msg);
log('   Boss-Rufe:', [...new Set(shouts)].join(' | '));
assert(teles > 0, `Boss-Telegraphs empfangen (${teles})`);
assert(!!clear, 'Dungeon abgeschlossen (Boss besiegt)');
await sleep(400);
const chest = [...a.ents.values()].find((e) => e.k === 'c');
assert(!!chest, 'Schatztruhe erschienen');
if (chest) {
  await a.walkTo(chest.x, chest.z, 1);
  a.send({ t: 'npc', id: chest.id });
  await sleep(400);
  const loot = a.events.find((e) => e.t === 'loot');
  assert(loot && loot.items.length > 0, `Truhenbeute: ${loot ? loot.items.map((i) => i.id + (i.r ? '(r' + i.r + ')' : '')).join(', ') + ', ' + loot.gold + ' Gold' : '-'}`);
}
a.ws.close(); b.ws.close();
await sleep(300);
log(process.exitCode ? '\nEinige Tests fehlgeschlagen.' : '\nAlle Tests bestanden.');
process.exit();
