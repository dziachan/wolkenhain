// Alle Pfade, Formen und Vertiefungen im Kampf: löst jeder Hauptskill aus, wie viel Schaden macht er, bleibt der Server fehlerfrei?
// Aufruf: node tools/build-test.mjs [pfad oder klasse]  – je Klasse etwa 25 s, die fünf Klassen dürfen gleichzeitig laufen
import assert from 'node:assert/strict';
let NOW = Date.now(); Date.now = () => NOW;
const { G } = await import('../server/game.js'); G.dev = true;
const { createCore } = await import('../server/core.js');
const { PATHS, MAIN, pathCode, mainDef, NODE_LEVELS } = await import('../shared/data/paths.js');
const { CLASSES } = await import('../shared/data/classes.js');
const { Mob } = await import('../server/entities.js');
const { MOBS } = await import('../shared/data/mobs.js');
const errors = []; console.error = (...a) => errors.push(a.map((e) => e?.stack || e).join(' '));
const acc = new Map();
const core = createCore({ loadAccount: (n) => structuredClone(acc.get(n.toLowerCase())), createAccount: (name, pass) => ({ name, pass, char: null }), checkPass: () => true, saveAccount: (a) => acc.set(a.name.toLowerCase(), structuredClone(a)) }, { log() {} });
let ev = [];
const sock = { readyState: 1, send: (d) => ev.push(JSON.parse(d)) };
const send = (m) => core.message(sock, JSON.stringify(m));
send({ t: 'auth', name: 'Pfadprobe', pass: 'test123' }); send({ t: 'create', look: {} });
const p = sock.player;
const step = (ms) => { for (let t = 0; t < ms; t += 50) { NOW += 50; core.tick(); } };
const WEAPON = { krieger: 'drachenzahn', faust: 'drachenfaeuste', magier: 'sternenstab', waldlaeufer: 'sturmbogen', priester: 'sonnenzepter' };
const MAINSTAT = { krieger: 'str', faust: 'str', magier: 'int', waldlaeufer: 'dex', priester: 'int' };
MOBS.puppe = { ...MOBS.puschel, id: 'puppe', lvl: 28, atkMul: 0, speed: 3, aggro: true, respawn: 0, drops: [], gold: [0, 0] };
const inst = p.inst;
for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
inst.map.spawns = []; inst.invasionAt = Infinity;   // nur die Testpuppen
const run = (n, secs) => {
  for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
  p.x = 160; p.z = 290; p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.target = null; p.cd = {}; p.gcdUntil = 0; p.casting = null;
  const far = p.s.ranged ? 6 : 1.8, list = [];
  for (let k = 0; k < n; k++) { const m = new Mob('puppe', 160 + (k % 3 - 1) * 1.3, 290 + far + Math.floor(k / 3) * 1.1, inst); m.maxHp = m.hp = 1e9; inst.addMob(m); list.push(m); }
  step(300); ev = [];
  send({ t: 'atk', id: list[0].id });
  step(secs * 1000);
  return { dps: list.reduce((a, m) => a + (1e9 - m.hp), 0) / secs, uses: ev.filter((e) => e.t === 'sk' && e.k === MAIN).length, ult: ev.filter((e) => e.t === 'sk' && e.v?.endsWith('!')).length };
};
const only = process.argv[2];
for (const P of Object.values(PATHS)) {
  if (only && P.id !== only && P.cls !== only) continue;
  const c = p.c;
  c.cls = P.cls; c.equip.weapon = { id: WEAPON[P.cls], r: 1, b: {} };
  const out = [];
  for (const [lvl, form, mod] of [[15], [18], [21, 0], [21, 1], [29, 0, 0], [29, 0, 1], [29, 1, 0], [29, 1, 1]]) {
    p.combatUntil = 0; c.level = lvl; c.gold = 1e6; c.build = null; c.skills = {};
    c.stats = { str: 5, vit: 5, dex: 5, int: 5 };
    const main = Object.entries(P.sc).sort((a, b) => b[1] - a[1]), pts = (lvl - 1) * 2;
    c.stats[main[0][0]] += Math.round(pts * 0.6); c.stats[main[1]?.[0] || MAINSTAT[P.cls]] += Math.round(pts * 0.4);
    send({ t: 'build', a: 'path', id: P.id });
    assert.equal(c.build?.path, P.id, P.id + ' gewählt');
    if (form !== undefined) { send({ t: 'build', a: 'form', i: form }); assert.equal(c.build.form, form); }
    if (mod !== undefined) { send({ t: 'build', a: 'mod', i: mod }); assert.equal(c.build.mod, mod); }
    c.skills[MAIN] = lvl >= 29 ? 10 : lvl >= 21 ? 5 : 2;
    p.recalc();
    const d = mainDef(pathCode(c));
    assert.equal(d.stage, NODE_LEVELS.filter((l) => lvl >= l).length);
    const one = run(1, 40), five = run(5, 40);
    assert.ok(one.uses >= 2 && one.dps > 0, `${P.id} ${d.name}: löst nicht aus (${one.uses})`);
    if (lvl === 29) assert.ok(one.ult + five.ult > 0, `${P.id} ${d.name}: Meisterform kam nicht`);
    out.push(`   L${lvl} ${d.name.padEnd(18)} einzeln ${String(Math.round(one.dps)).padStart(5)}/s · Gruppe ${String(Math.round(five.dps)).padStart(6)}/s · ${one.uses} Einsätze, ${one.ult} Meisterformen`);
  }
  console.log(`${CLASSES[P.cls].name} · ${P.name}\n${out.join('\n')}`);
}
// Heiler ohne Gegner, Wechselkosten, alte Skills
for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
p.target = null; p.cd = {}; p.combatUntil = 0; p.c.cls = 'priester'; p.c.equip.weapon = { id: WEAPON.priester, r: 1, b: {} }; p.c.level = 21; p.c.build = null; p.c.skills = {}; p.c.gold = 100;
send({ t: 'build', a: 'path', id: 'quell' }); step(6500); p.hp = 10; ev = []; send({ t: 'skill', k: MAIN });
step(400); assert.ok(p.hp > 30, 'Lebensquell heilt ohne Gegner'); step(7000);
send({ t: 'build', a: 'path', id: 'kampf' }); assert.equal(p.c.build.path, 'quell', 'Wechsel kostet Gold');
send({ t: 'build', a: 'path', id: 'feuer' }); assert.equal(p.c.build.path, 'quell', 'fremder Pfad geht nicht');
assert.equal(errors.length, 0, errors.slice(0, 2).join('\n'));
console.log('Alle Pfade geprüft.');
process.exit(0);
