// Prolog „Die Sturmnacht“ ohne Server: node tools/start-test.mjs [klasse …]
// Spielt alle Schritte im Zeitraffer durch, mit jeder geborgten Klasse, dazu Abbruch, Wiederkehr, Tod und Überspringen.
import assert from 'node:assert/strict';
import { createCore } from '../server/core.js';
import { G } from '../server/game.js';
import { SCHRITTE, AHNEN, PROLOG, stepNo } from '../shared/prolog.js';
import { findPath } from '../shared/path.js';
import { readFileSync } from 'node:fs';
import { ROOMS } from '../shared/arena.js';
import { pressSkills } from './rotation.mjs';
import { getMap } from '../shared/maps.js';

const fehler = [], log0 = console.error;
console.error = (...a) => { fehler.push(a.map((x) => x?.stack || x).join(' ')); log0(...a); };   // Fehler im Servertakt dürfen nicht untergehen
let clock = Date.now(); Date.now = () => clock;
const accounts = new Map();
const store = { PERSISTENT: true, loadAccount: (n) => structuredClone(accounts.get(n.toLowerCase())), saveAccount: (a) => accounts.set(a.name.toLowerCase(), structuredClone(a)), createAccount: (name, pass) => ({ name, pass, char: null }), checkPass: () => true };
const core = createCore(store, { log: () => {} });
G.dev = true;
const run = (ms, fn) => { for (let t = 0; t < ms; t += 50) { clock += 50; core.tick(); if (fn?.()) return true; } return false; };
function login(name, prolog = true) {
  const ev = [], sock = { readyState: 1, send: (s) => ev.push(JSON.parse(s)) }, send = (m) => core.message(sock, JSON.stringify(m));
  send({ t: 'auth', name, pass: 'test123' });
  if (!accounts.get(name.toLowerCase())?.char) send({ t: 'create', look: {}, prolog });
  const T = { ev, sock, send, close: () => core.close(sock), get p() { return sock.player; }, get inst() { return sock.player.inst; }, get st() { return SCHRITTE[sock.player.inst.prolog?.st]?.id; } };
  // Laufen wie ein Mensch: Weg suchen, Zelle für Zelle
  T.go = (x, z, near = 1, max = 60000) => {
    const start = T.inst;
    let path = null;
    const ok = run(max, () => {
      const p = T.p; if (T.inst !== start) return true;
      if (p.dead) return false;
      if (Math.hypot(p.x - x, p.z - z) <= near) return true;
      path ||= findPath(T.inst.map, p.x, p.z, x, z, 50000);
      const [tx, tz] = path?.[0] || [x, z], d = Math.hypot(tx - p.x, tz - p.z), s = Math.min(d, p.s.speed * 0.05);
      if (d < 0.2) { path?.shift(); return false; }
      send({ t: 'mv', x: p.x + (tx - p.x) / d * s, z: p.z + (tz - p.z) / d * s, f: 0, m: 1 });
    });
    assert(ok, `Kommt nicht an: ${x},${z}`);
  };
  T.fight = (max, dodge = true) => {   // nächstes Ziel angreifen, Fertigkeiten drücken wie ein Spieler; tritt aus Warnflächen heraus
    const st = T.st, hp0 = { min: 1, deaths: 0 };
    const ok = run(max, () => {
      const p = T.p; if (T.st !== st) return true;
      if (p.dead) { hp0.deaths++; send({ t: 'respawn' }); return false; }
      hp0.min = Math.min(hp0.min, p.hp / p.s.maxHp);
      const tele = dodge && T.inst.telegraphs.find((t) => t.sh === 'l' ? Math.abs((p.x - t.x) * Math.cos(t.ang) - (p.z - t.z) * Math.sin(t.ang)) < t.w / 2 + 0.8 : Math.hypot(p.x - t.x, p.z - t.z) < t.r + 0.6);
      const step = p.s.speed * 0.05;
      const move = (dx, dz) => { const d = Math.hypot(dx, dz) || 1, x = p.x + dx / d * step, z = p.z + dz / d * step; if (T.inst.map.walkable(x, z)) { send({ t: 'mv', x, z, f: 0, m: 1 }); return true; } };
      if (tele) { const a = tele.sh === 'l' ? tele.ang + Math.PI / 2 : Math.atan2(p.x - tele.x, p.z - tele.z); if (move(Math.sin(a), Math.cos(a)) || move(-Math.sin(a), -Math.cos(a))) return false; }
      const foe = [...T.inst.mobs.values()].filter((m) => !m.dead).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!foe) return false;
      if (p.target !== foe.id) send({ t: 'atk', id: foe.id });
      pressSkills(p, clock, (k, id) => { T.pressed = (T.pressed || 0) + 1; send({ t: 'skill', k, id }); });
      if (Math.hypot(foe.x - p.x, foe.z - p.z) > p.s.range + foe.radius && p.dashUntil < clock) move(foe.x - p.x, foe.z - p.z);
      return false;
    });
    assert(ok, `Kampf ${st} dauert zu lange`);
    return hp0;
  };
  T.npc = (key) => [...T.inst.npcs.values()].find((n) => n.npc === key);
  T.click = (e) => { T.go(e.x, e.z, 3.5); send({ t: 'npc', id: e.id }); run(100); };
  return T;
}
const secs = (t0) => Math.round((clock - t0) / 1000);

const map = getMap(PROLOG);
for (let i = 1; i < SCHRITTE.length; i++) assert(findPath(map, ...SCHRITTE[i - 1].start, ...SCHRITTE[i].start, 50000)?.length, 'Kein Weg zu Schritt ' + SCHRITTE[i].id);

function first(name) {   // Schritte bis zu den Steinen
  const T = login(name);
  assert.equal(T.inst.mapId, PROLOG); assert.equal(T.st, 'wach'); assert(T.p.sit);
  T.go(...SCHRITTE[0].goal, 4); run(100); assert.equal(T.st, 'kampf');
  T.fight(60000); assert.equal(T.st, 'kiste');
  T.click([...T.inst.chests.values()][0]); assert.equal(T.st, 'anlegen');
  T.send({ t: 'use', id: 'karawanenklinge' }); run(200);
  assert.equal(T.st, 'hieb', 'Schwert angelegt');
  T.fight(60000); assert.equal(T.st, 'steine');
  return T;
}
const list = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AHNEN);
for (const cls of list) {
  const t0 = clock, T = first('Neu' + cls.slice(0, 5)), tA = secs(t0), real = T.p.acc.char;
  T.click(T.npc('stein_' + cls)); assert.equal(T.st, 'rotte');
  assert.equal(T.p.c.cls, cls); assert.equal(real.cls, 'vagabund'); assert.equal(real.level, T.p.acc.char.level);
  let t = clock; const a = T.fight(120000), tB = secs(t); assert.equal(T.st, 'boss');
  T.go(...SCHRITTE[7].goal, 8); t = clock; const b = T.fight(300000), tC = secs(t); assert.equal(T.st, 'tor');
  assert.equal(T.p.c, real, 'Kraft zurückgegeben'); assert.equal(real.cls, 'vagabund'); assert(real.level >= 3 && real.level <= 4, 'Stufe ' + real.level);
  assert(!real.inv.some((i) => i?.id === 'trank_gross'), 'nichts Geborgtes behalten');
  T.click([...T.inst.chests.values()].at(-1)); assert(real.gold >= 170);
  T.go(...SCHRITTE[8].goal, 1); run(3000);
  assert.equal(T.inst.mapId, 'welt'); assert.equal(real.prolog, undefined); assert.equal(real.quests.active.q_ahnen, 0);
  T.click(T.npc('elara')); assert(real.quests.done.q_ahnen, 'Auftrag bei Elara');
  T.close();
  console.log(`${cls.padEnd(12)} bis zu den Steinen ${tA} s · Rotte ${tB} s (min ${Math.round(a.min * 100)} % LP, ${a.deaths} Tode) · Boss ${tC} s (min ${Math.round(b.min * 100)} % LP, ${b.deaths} Tode)`);
}
// Verbindungsabbruch mitten in der geborgten Kraft: gespeichert wird nur die echte Figur, weiter geht es an den Steinen
{
  let T = first('Abbruch'); T.click(T.npc('stein_magier')); run(3000); T.close();
  const c = accounts.get('abbruch').char;
  assert.equal(c.cls, 'vagabund'); assert(c.level < 10); assert.equal(c.equip.weapon.id, 'karawanenklinge');
  T = login('Abbruch'); assert.equal(T.st, 'steine'); assert.equal(T.p.c.cls, 'vagabund'); assert.equal(T.p.hp, T.p.s.maxHp);
  T.click(T.npc('stein_faust')); T.click(T.npc('stein_priester')); assert.equal(T.p.c.cls, 'priester', 'Stein wechseln');
  T.p.hp = 1; T.p.shield = 0; run(20000, () => T.p.dead); assert(T.p.dead); T.send({ t: 'respawn' }); run(100); assert(!T.p.dead); assert.equal(T.p.c.cls, 'priester');
  T.send({ t: 'prolog', a: 'skip' }); run(100);
  assert.equal(T.inst.mapId, 'welt'); assert.equal(T.p.c.cls, 'vagabund'); assert.equal(T.p.c.prolog, undefined);
  T.close(); T = login('Abbruch'); assert.equal(T.inst.mapId, 'welt'); T.close();
}
{ // sofort überspringen: gleiches Schwert, gleicher Auftrag; ohne Prolog geht es direkt in die Stadt
  let T = login('Eilig'); T.send({ t: 'prolog', a: 'skip' }); run(100);
  assert.equal(T.inst.mapId, 'welt'); assert.equal(T.p.c.equip.weapon.id, 'karawanenklinge'); assert.equal(T.p.c.quests.active.q_ahnen, 0); T.close();
  T = login('Direkt', false); assert.equal(T.inst.mapId, 'welt'); assert.equal(T.p.c.equip.weapon.id, 'holzknueppel'); T.send({ t: 'prolog', a: 'skip' }); run(100); assert.equal(T.p.c.equip.weapon.id, 'holzknueppel'); T.close();
}
// Jeder Verwandlungsraum, den der Server ansagen kann, braucht Aufbau und Takt im Client (sonst friert das Bild ein)
const raum = readFileSync(new URL('../client/render/arena.js', import.meta.url), 'utf8');
for (const [id, R] of Object.entries(ROOMS)) if (R.k) for (const f of ['build_', 'tick_']) assert(raum.includes(f + R.k + '('), `Raum „${R.k}“ von ${id} fehlt im Client: ${f}${R.k}`);
assert.equal(fehler.length, 0, 'Serverfehler: ' + fehler[0]);
console.log('Prolog: alles in Ordnung.');
process.exit(0);
