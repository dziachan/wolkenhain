// Spielweise der vier Dungeons ohne Browser: Finsternis, Jagd, Gezeiten, Aufstieg.
// Aufruf: node tools/weg-test.mjs [dungeon …]
import assert from 'node:assert/strict';
let NOW = 1_800_000_000_000;
Date.now = () => NOW;
const { G } = await import('../server/game.js');
G.dev = true;
const { createCore } = await import('../server/core.js');
const { DUNGEONS } = await import('../shared/maps.js');
const { findPath } = await import('../shared/path.js');
const { COLD, HUNT, TIDE, TIDE_T, tideAt } = await import('../shared/wege.js');
const { damageMob } = await import('../server/combat.js');
const errors = [], log = console.error;
console.error = (...a) => { errors.push(a.map(String).join(' ')); log(...a); };
const acc = new Map();
const core = createCore({ loadAccount: (n) => structuredClone(acc.get(n.toLowerCase())), createAccount: (name, pass) => ({ name, pass, char: null }), checkPass: (a, p) => a.pass === p, saveAccount: (a) => acc.set(a.name.toLowerCase(), structuredClone(a)) }, { log() {} });
const step = (ms, fn) => { for (let t = 0; t < ms; t += 50) { NOW += 50; core.tick(); fn?.(); } };
function enter(id) {
  const ev = [], sock = { readyState: 1, send: (d) => ev.push(JSON.parse(d)) }, send = (m) => core.message(sock, JSON.stringify(m));
  send({ t: 'auth', name: 'Weg' + id.slice(0, 6), pass: 'test123' }); send({ t: 'create', look: {} });
  send({ t: 'chat', msg: '/level ' + (DUNGEONS[id].minLevel + 3) }); send({ t: 'chat', msg: '/dungeon ' + id });
  const p = sock.player, inst = p.inst;
  assert.equal(inst.mapId, id);
  assert.ok(ev.some((e) => e.t === 'weg'), id + ': Spielweise kommt nicht beim Client an');
  const kill = (f) => { for (const m of inst.mobs.values()) if (!m.dead && f(m)) { m.hp = 0; m.dead = true; m.diedAt = NOW; inst.onMobKilled(m, p); } };
  const put = ([x, z]) => { p.x = x; p.z = z; };
  const reach = (x, z) => !!findPath(inst.map, p.x, p.z, x, z, 1e6);
  return { p, inst, ev, kill, put, reach, D: DUNGEONS[id], notes: () => ev.filter((e) => e.t === 'note').map((e) => e.msg) };
}
const T = {
  wurzelhoehle({ p, inst, kill, put, D, reach }) {
    kill(() => false);
    const boss = D.packs.at(-1)[0];
    assert.equal(inst.weg.lit.size, 0);
    put([60, 100]); p.hp = p.s.maxHp;
    for (const m of [...inst.mobs.values()]) if (m.packIdx !== 12) { m.hp = 0; m.dead = true; inst.onMobKilled(m, p); }
    step(300);
    assert.ok(!inst.map.doorOpen.has(0) && !reach(boss[1], boss[2]), 'Ohne Licht bleibt die Herzwurzel zu');
    step(40000);
    assert.equal(p.hp, p.s.maxHp, 'Das Licht reicht gut 40 Sekunden');
    step(14000);
    assert.ok(p.hp < p.s.maxHp, 'Erloschenes Licht schadet');
    put(D.shrooms[0]); step(3000);
    assert.ok(inst.weg.vals.get(p.id) === 1, 'Pilz füllt das Licht auf');
    D.shrooms.slice(1, D.need).forEach((s) => { put(s); step(100); });
    assert.equal(inst.weg.lit.size, D.need);
    assert.ok(inst.map.doorOpen.has(0) && reach(boss[1], boss[2]), 'Mit genug Licht öffnet sich der Weg');
  },
  gruft({ p, inst, kill, put, D, ev }) {
    const k = inst.weg.king;
    step(3000); assert.equal(k.hunt.st, 'wait', 'Varkh schläft, solange man im Vorraum steht');
    put([60, 90]); step(200); assert.equal(k.hunt.st, 'roam');
    const hp = k.hp; damageMob(p, k, 500); assert.equal(k.hp, hp, 'Während der Jagd unverwundbar'); assert.ok(ev.some((e) => e.t === 'imm'));
    p.s.maxHp = p.hp = 100000;
    put([60, 87]); k.x = 60; k.z = 76; k.hunt.stuck = 0; step(6000);
    assert.ok(p.hp <= 100000 * (1 - HUNT.hit) + 6000, 'Der Sensenhieb trifft hart: ' + p.hp);
    // Auf einem Umlauf ist jeder Spieler schneller als er
    put([60, 112]); p.hp = p.s.maxHp; step(12000);
    assert.ok(k.hunt, 'Jagd läuft weiter');
    const far = Math.hypot(k.x - 60, k.z - 58); assert.ok(far > 1, 'Er bewegt sich');
    inst.weg.seals.forEach((s, i) => {
      damageMob(p, s, 1e9); assert.ok(!s.dead, 'Wachen schützen das Siegel');
      kill((m) => s.guarded.includes(m.packIdx)); damageMob(p, s, 1e9); assert.ok(s.dead, 'Siegel ' + i); step(200);
    });
    assert.equal(k.hunt, null); assert.deepEqual([k.x, k.z], [k.home.x, k.home.z]);
    damageMob(p, k, 500); assert.ok(k.hp < k.maxHp, 'Danach verwundbar');
  },
  korallentempel({ p, inst, kill, reach, D, put }) {
    const open = (i) => inst.map.doorOpen.has(i);
    step(100); assert.ok(open(0) && !open(1), 'Ebbe: tiefer Gang offen, Empore zu');
    assert.ok(reach(13, 73) && !reach(97, 70));
    put([29.5, 77]); step(TIDE.ebb + 100);
    assert.ok(!open(0) && inst.map.walkable(p.x, p.z), 'Steigendes Wasser spült aus dem Gang');
    put([55, 90]); step(TIDE.rise);
    assert.ok(open(1) && !open(0) && reach(97, 70) && !reach(13, 73), 'Flut: umgekehrt');
    kill((m) => m.packIdx < 9); step(200);
    const b = D.packs.at(-1)[0];
    assert.ok(reach(b[1], b[2]), 'Bei Flut führt der Weg über die Vorhalle zu Nerissa');
    step(TIDE_T); assert.equal(tideAt(0).st, -1);
  },
  frostzitadelle({ p, inst, put, D, kill, reach }) {
    p.s.maxHp = p.hp = 100000;
    kill((m) => m.packIdx < 11); step(100);
    assert.equal(inst.weg.lit.size, 1);
    put(D.camps[1].map((v, i) => v + (i ? 0 : 3.4))); step(COLD.ms + 3000);
    assert.ok(p.hp < 100000, 'Ohne Feuer erfriert man');
    put(D.camps[1]); step(1200); assert.ok(inst.weg.lit.has(1), 'Feuer lässt sich entzünden');
    step(3000); assert.equal(inst.weg.vals.get(p.id), 1, 'Am Feuer wird man warm');
    // Von Feuer zu Feuer reicht die Wärme auch im Sturm
    let L = 0;
    for (let i = 1; i < D.camps.length; i++) {
      let d = 0, a = D.camps[i - 1]; for (const q of findPath(inst.map, ...a, ...D.camps[i], 1e6)) { d += Math.hypot(q[0] - a[0], q[1] - a[1]); a = q; }
      L = Math.max(L, d);
    }
    assert.ok(L / 6.2 * 1000 * COLD.gust < COLD.ms, 'Längste Strecke zwischen zwei Feuern: ' + Math.round(L));
    p.hp = 0; p.dead = true; core.message(p.sock, JSON.stringify({ t: 'respawn' }));
    assert.ok(Math.hypot(p.x - D.camps[1][0], p.z - D.camps[1][1]) < 2, 'Wiederbeleben am höchsten Feuer');
    assert.ok(reach(62, 58));
  },
};
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T)) { const c = enter(id); T[id](c); console.log('✓ ' + DUNGEONS[id].name); core.close(c.p.sock); }
assert.equal(errors.length, 0, errors[0]);
console.log('Alle Spielweisen geprüft.');
process.exit(0);
