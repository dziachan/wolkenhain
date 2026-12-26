// Alle Wege, Formen und Vertiefungen im Kampf: kommt jede Fertigkeit zum Einsatz, wie viel Schaden entsteht, bleibt der Server fehlerfrei?
// Aufruf: node tools/build-test.mjs [weg oder klasse] [-v für Schadensanteile]  – je Klasse etwa 25 s, die fünf Klassen dürfen gleichzeitig laufen
import assert from 'node:assert/strict';
let NOW = Date.now(); Date.now = () => NOW;
const { G } = await import('../server/game.js'); G.dev = true;
const { createCore } = await import('../server/core.js');
const { PATHS, KIT, pathCode, kitDef } = await import('../shared/data/paths.js');
const { freeSkillPoints } = await import('../shared/formulas.js');
const { syncKit } = await import('../server/builds.js');
const { pressSkills } = await import('./rotation.mjs');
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
const run = (n, secs, only) => {
  for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
  p.x = 160; p.z = 290; p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.target = null; p.cd = {}; p.gcdUntil = 0; p.casting = null; p.empower = p.charge = null; p.buffs = []; p.recalc();
  const far = p.s.ranged ? 6 : 1.8, list = [];
  for (let k = 0; k < n; k++) { const m = new Mob('puppe', 160 + (k % 3 - 1) * 1.3, 290 + far + Math.floor(k / 3) * 1.1, inst); m.maxHp = m.hp = 1e9; inst.addMob(m); list.push(m); }
  step(300); ev = [];
  send({ t: 'atk', id: list[0].id });
  let gap = 0, lastSk = NOW;
  for (let t = 0; t < secs * 1000; t += 100) {
    p.dashUntil = 0; if (only !== 'auto') { if (pressSkills(p, NOW, (k, id) => send({ t: 'skill', k, id }), { support: false, rank: only && ((s, v) => (s.id === only ? v : 0)) })) lastSk = NOW; }
    gap = Math.max(gap, NOW - lastSk);
    // Blitzsprung: wieder herangehen
    // (Der Bär zieht die Puppen weg: dann geht der Hüter mit)
    const hx = p.bear ? list[0].x : 160, hz = p.bear ? list[0].z - far : 290;
    const d = Math.hypot(p.x - hx, p.z - hz); if (d > (p.bear ? 3 : 0.6) && !p.casting) { const f = Math.min(d, 0.55); send({ t: 'mv', x: p.x + (hx - p.x) / d * f, z: p.z + (hz - p.z) / d * f, f: p.f, m: 1 }); }
    step(100);
  }
  const dmg = {}; for (const e of ev) if (e.t === 'h' && e.s === p.id && e.v) dmg[e.k || 'auto'] = (dmg[e.k || 'auto'] || 0) + e.v;
  const uses = {}; for (const e of ev) if (e.t === 'sk') uses[e.k] = (uses[e.k] || 0) + 1;
  const sum = Object.values(dmg).reduce((a, b) => a + b, 0);
  return { dps: sum / secs, dmg, uses, n: Object.values(uses).reduce((a, b) => a + b, 0), gap: gap / 1000, sum, mp: p.mp / p.s.maxMp, ready: ev.filter((e) => e.t === 'bereit').length };
};
const only = process.argv[2], detail = process.argv.includes('-v');
for (const P of Object.values(PATHS)) {
  if (only && P.id !== only && P.cls !== only) continue;
  const c = p.c;
  c.cls = P.cls; c.equip.weapon = { id: WEAPON[P.cls], r: 1, b: {} };
  const out = [];
  for (const [lvl, form, mod] of [[15], [19], [23, 0], [23, 1], [29, 0, 0], [29, 0, 1], [29, 1, 0], [29, 1, 1]]) {
    p.combatUntil = 0; c.level = lvl; c.gold = 1e6; c.build = null; c.skills = {}; c.hotbar.fill(null);
    c.stats = { str: 5, vit: 5, dex: 5, int: 5 };
    const main = Object.entries(P.sc).sort((a, b) => b[1] - a[1]), pts = (lvl - 1) * 2;
    c.stats[main[0][0]] += Math.round(pts * 0.6); c.stats[main[1]?.[0] || MAINSTAT[P.cls]] += Math.round(pts * 0.4);
    if (P.id === 'waechter') { c.stats.vit -= Math.round(pts * 0.2); c.stats.str += Math.round(pts * 0.2); }
    send({ t: 'build', a: 'path', id: P.id });
    assert.equal(c.build?.path, P.id, P.id + ' gewählt');
    const known = P.kit.filter((k) => lvl >= KIT[k].req);
    assert.deepEqual(known.filter((k) => c.skills[k] === 1), known, P.id + ': Fertigkeiten gelernt');
    assert.ok(known.every((k) => c.hotbar.some((h) => h?.s === k)), P.id + ': liegt auf der Leiste');
    if (form !== undefined) { send({ t: 'build', a: 'form', i: form }); assert.equal(c.build.form, form); }
    if (mod !== undefined) { send({ t: 'build', a: 'mod', i: mod }); assert.equal(c.build.mod, mod); }
    for (const k of known) c.skills[k] = lvl >= 29 ? 4 : lvl >= 23 ? 3 : 2;
    p.recalc();
    const secs = lvl === 29 ? 90 : 60, one = run(1, secs), five = run(5, secs), auto = run(1, 30, 'auto');
    for (const k of known) {
      assert.ok(one.uses[k], `${P.id}: ${KIT[k].name} kam gegen einen Gegner nie zum Einsatz`);
      const d = kitDef(k, pathCode(c));
      if (d.dmg) assert.ok(five.dmg[k] || five.dmg['weg:' + d.tag], `${P.id} L${lvl}: ${d.name} macht keinen Schaden ${JSON.stringify(five.uses)} ${JSON.stringify(five.dmg)}`);
    }
    const share = Object.entries(one.dmg).map(([k, v]) => [k, v / one.sum]), top = Math.max(...known.map((k) => (one.uses[k] || 0) / one.n));
    if (lvl >= 19) assert.ok(top < 0.62, `${P.id} L${lvl}: eine Taste macht ${Math.round(top * 100)} % aller Einsätze`);
    assert.ok(one.mp > 0.02, P.id + ': Mana leer');
    out.push(`   L${lvl} ${(form === undefined ? '' : P.forms[form].name).padEnd(18)}${(mod === undefined ? '' : P.mods[mod].name).padEnd(20)} einzeln ${String(Math.round(one.dps)).padStart(5)}/s (nur Schläge ${Math.round(auto.dps)}) · Gruppe ${String(Math.round(five.dps)).padStart(6)}/s · ${(one.n / secs * 60).toFixed(0)} Tasten/min, längste Pause ${one.gap.toFixed(1)} s, Mana ${Math.round(one.mp * 100)} %`);
    if (detail) out.push('        ' + share.sort((a, b) => b[1] - a[1]).map(([k, v]) => `${KIT[k]?.name || k} ${Math.round(v * 100)}%/${one.uses[k] || 0}×`).join(', '), '        Gruppe: ' + Object.entries(five.dmg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${KIT[k]?.name || k} ${Math.round(v / five.sum * 100)}%`).join(', '));
  }
  console.log(`${CLASSES[P.cls].name} · ${P.name}\n${out.join('\n')}`);
}
// Heiler ohne Gegner, Wechselkosten, fremde Wege, alte Spielstände
for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
p.target = null; p.cd = {}; p.combatUntil = 0; p.c.cls = 'priester'; p.c.equip.weapon = { id: WEAPON.priester, r: 1, b: {} }; p.c.level = 21; p.c.build = null; p.c.skills = {}; p.c.gold = 100; p.recalc();
send({ t: 'build', a: 'path', id: 'quell' }); step(6500); p.hp = 10; ev = []; send({ t: 'skill', k: 'quell1' });
step(400); assert.ok(p.hp > 30, 'Lebensstrahl heilt ohne Gegner'); step(7000);
send({ t: 'build', a: 'path', id: 'kampf' }); assert.equal(p.c.build.path, 'quell', 'Wechsel kostet Gold');
send({ t: 'build', a: 'path', id: 'feuer' }); assert.equal(p.c.build.path, 'quell', 'fremder Weg geht nicht');
send({ t: 'skill', k: 'feuer1' }); assert.equal(p.cd.feuer1, undefined, 'fremde Fertigkeit geht nicht');
p.c.gold = 1e5; p.c.skills.quell1 = 5; const free = freeSkillPoints(p.c);
send({ t: 'build', a: 'path', id: 'kampf' }); assert.equal(p.c.build.path, 'kampf'); assert.equal(freeSkillPoints(p.c), free + 4, 'Punkte kommen zurück');
assert.ok(!p.c.hotbar.some((h) => h?.s?.startsWith('quell')) && p.c.hotbar.some((h) => h?.s === 'kampf1'), 'Leiste getauscht');
const old = { cls: 'magier', level: 24, build: { path: 'frost', form: 1 }, skills: { haupt: 8, m_siphon: 2, v_hieb: 3 }, hotbar: [{ s: 'haupt' }, { s: 'v_hieb' }, { s: 'm_siphon' }, null, null, null, null, null, { i: 'mana' }, null] };
syncKit(old); assert.equal(old.skills.haupt, undefined); assert.equal(Object.keys(old.skills).filter((k) => KIT[k]).length, 5); assert.deepEqual(old.hotbar.slice(0, 2).map((h) => h.s), ['frost1', 'frost2']); assert.ok(['frost3', 'frost4', 'frost5', 'm_siphon', 'v_hieb'].every((k) => old.hotbar.some((h) => h?.s === k)), JSON.stringify(old.hotbar));
// Obergrenze der Krit-Explosion, legendäre Waffen mindestens so stark wie epische gleicher Stufe, Intelligenz stärkt Zauber-Krits
{
  const { computeStats, itemStats } = await import('../shared/formulas.js'), { ITEMS } = await import('../shared/data/items.js'), { EFFECT_MAX } = await import('../shared/data/effects.js');
  const eq = (w, e) => ({ weapon: { id: w, r: 3, b: {}, e }, ring: { id: 'seelenring', r: 3, b: {}, e } }), ch = (cls, int, e) => ({ cls, level: 30, stats: { str: 5, vit: 5, dex: 5, int }, talents: { 1: 'zerschmettern' }, equip: eq('sternenstab', e) });
  assert.equal(computeStats(ch('magier', 5, { boom: 40 })).fx.boom, EFFECT_MAX.boom, 'Krit-Explosion ist gedeckelt');
  assert.ok(computeStats(ch('magier', 60)).critDmg > computeStats(ch('magier', 5)).critDmg + 0.2, 'Intelligenz stärkt Zauber-Krits');
  assert.equal(computeStats(ch('priester', 60)).critDmg, computeStats(ch('priester', 5)).critDmg, 'nur beim Magier');
  const pow = (i) => { const s = itemStats(i); return Math.max(s.atk || 0, s.matk || 0); };
  for (const u of Object.values(ITEMS)) if (u.uniq && u.slot === 'weapon') for (const d of Object.values(ITEMS)) if (!d.uniq && d.wtype === u.wtype && d.cls?.some((c) => u.cls.includes(c)) && d.lvl <= u.lvl + 2) assert.ok(pow({ id: u.id, r: 4 }) > pow({ id: d.id, r: 3 }), `${u.name} ist schwächer als epischer ${d.name}`);
}
// Lichtrichter in der Gruppe: heilt durch Treffer, aber nur nah am Gegner; Kampfzone, Siegelschild, Jüngster Tag
{
  const ev2 = [], sock2 = { readyState: 1, send: (d) => ev2.push(JSON.parse(d)) };
  core.message(sock2, JSON.stringify({ t: 'auth', name: 'Mitstreiter', pass: 'test123' })); core.message(sock2, JSON.stringify({ t: 'create', look: {} }));
  const q = sock2.player, c = p.c; if (q.inst !== inst) { q.inst.players.delete(q.id); q.inst = inst; inst.players.set(q.id, q); }
  p.party = q.party = { members: [p, q], leader: p, id: 'probe' };
  c.level = 29; c.gold = 1e6; p.combatUntil = 0; c.stats = { str: 5, vit: 5, dex: 5, int: 60 }; send({ t: 'build', a: 'path', id: 'richter' }); send({ t: 'build', a: 'form', i: 0 }); send({ t: 'build', a: 'mod', i: 1 }); p.recalc();
  const m = new Mob('puppe', 160, 294, inst); m.maxHp = m.hp = 1e9; inst.addMob(m);
  const at = (o, x, z) => { o.x = x; o.z = z; o.dashUntil = 0; }, cast = (n) => { p.cd = {}; p.gcdUntil = 0; p.mp = p.s.maxMp; send({ t: 'skill', k: 'richter' + n, id: m.id }); step(1500); }, low = () => { p.hp = p.s.maxHp * 0.3; q.hp = q.s.maxHp * 0.3; };
  at(p, 160, 289); at(q, 162, 294); low(); let h = q.hp; cast(1); cast(1); assert.ok(q.hp > h * 1.1 && p.hp > p.s.maxHp * 0.33, 'Heiliges Licht heilt beide am Gegner');
  at(q, 160, 306); low(); h = q.hp; ev = []; cast(1); assert.ok(!ev.some((e) => e.t === 'heal' && e.d === q.id), 'weit weg vom Gegner keine Heilung');
  at(q, 160, 287); const a0 = q.s.atk, m0 = p.s.matk; cast(3); assert.ok(q.s.atk > a0 && p.s.matk > m0 * 1.15, 'Kampfzone verstärkt die Gruppe'); step(8000); assert.ok(q.s.atk <= a0 && p.s.matk <= m0, 'Kampfzone endet');
  p.shield = q.shield = 0; m.marks = []; cast(1); cast(4); assert.ok(!q.shield, 'ein Siegel gibt keinen Schild'); for (let k = 0; k < 4; k++) cast(1); cast(4); assert.ok(q.shield > 0 && p.shield > 0, 'drei Siegel schützen die Gruppe');
  at(q, 160, 306); low(); cast(5); assert.ok(p.hp > p.s.maxHp * 0.55 && q.hp < q.s.maxHp * 0.5, 'Jüngster Tag heilt nur in der Fläche');
  p.party = q.party = null;
}
// Leben nehmen und geben (Lebensentzug), Springen von einem zum nächsten (Schildwurf, Wirbelkick, Heilende Welle)
{
  const ev3 = [], sock3 = { readyState: 1, send: (d) => ev3.push(JSON.parse(d)) };
  core.message(sock3, JSON.stringify({ t: 'auth', name: 'Freundin', pass: 'test123' })); core.message(sock3, JSON.stringify({ t: 'create', look: {} }));
  const q = sock3.player, c = p.c; if (q.inst !== inst) { q.inst.players.delete(q.id); q.inst = inst; inst.players.set(q.id, q); }
  p.party = q.party = { members: [p, q], leader: p, id: 'probe2' };
  const setup = (cls, path, mod = 0) => { p.combatUntil = 0; p.target = null; c.cls = cls; c.equip.weapon = { id: WEAPON[cls], r: 1, b: {} }; c.level = 29; c.gold = 1e6; c.build = null; c.skills = {}; c.stats = { str: 5, vit: 5, dex: 5, int: 60 }; send({ t: 'build', a: 'path', id: path }); send({ t: 'build', a: 'form', i: 0 }); send({ t: 'build', a: 'mod', i: mod }); p.recalc(); };
  const foes = (n) => { for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id); return Array.from({ length: n }, (_, k) => { const m = new Mob('puppe', 160 + k * 1.6, 293, inst); m.maxHp = m.hp = 1e9; inst.addMob(m); return m; }); };
  const press = (k, id) => { p.gcdUntil = 0; send({ t: 'skill', k, id }); }, place = () => { p.x = 160; p.z = 289; q.x = 163; q.z = 289; p.shield = q.shield = 0; p.cd = {}; p.casting = null; p.mp = p.s.maxMp; };
  setup('magier', 'toten'); let L = foes(3); place(); q.hp = q.s.maxHp * 0.2; p.hp = p.s.maxHp * 0.5; ev = [];
  press('toten4', L[0].id); step(3000); assert.ok(p.leben?.n === 6 && L.every((m) => m.hp < 1e9), 'sechs Züge an allen Gegnern'); assert.ok(q.hp < q.s.maxHp * 0.35, 'Nehmen allein heilt noch niemanden');
  const h0 = q.hp; press('toten4'); step(500); assert.ok(!p.leben && q.hp > h0 * 1.5, 'zweiter Druck gibt der Gruppe das Leben'); assert.ok(ev.some((e) => e.fx === 'geben' && e.to.length === 2)); assert.ok(p.cd.toten4 > NOW, 'danach läuft die Abklingzeit');
  place(); press('toten4', L[0].id); step(900); const n1 = p.leben.n; press('toten4'); assert.ok(n1 < 6 && !p.leben, 'früher loslassen geht'); const hp1 = L[0].hp; p.target = null; step(2500); assert.equal(L[0].hp, hp1, 'nach dem Geben zieht er nicht weiter');
  foes(0); place(); p.hp = p.s.maxHp; press('toten4'); step(2700); assert.ok(p.hp < p.s.maxHp * 0.95 && p.leben, 'ohne Gegner kostet es eigenes Leben'); step(7000); assert.ok(!p.leben, 'nicht gedrückt: fließt von selbst');
  place(); press('toten4'); step(1200); p.dead = true; press('toten4'); p.dead = false; p.inst.players.delete(p.id); p.inst = null; step(9000); p.inst = inst; inst.players.set(p.id, p); assert.ok(!p.leben, 'weg mitten im Zauber: kein Fehler');
  setup('krieger', 'waechter'); L = foes(7); place(); ev = []; press('waechter2', L[0].id); step(1600); assert.equal(ev.find((e) => e.fx === 'hop').to.length, 5, 'Schildwurf trifft fünf'); assert.ok(p.shield > 0 && L[4].tauntBy === p.id, 'Schild kehrt zurück, Getroffene greifen an');
  setup('faust', 'sturm'); L = foes(3); place(); p.z = 291.5; ev = []; press('sturm2', L[0].id); step(1200); assert.equal(ev.find((e) => e.fx === 'hop').to.length, 3, 'Wirbelkick trifft alle drei'); assert.ok(Math.hypot(p.x - L[0].x, p.z - L[0].z) < 3, 'und landet wieder beim Ziel');
  setup('priester', 'quell'); L = foes(2); place(); q.hp = q.s.maxHp * 0.3; const h2 = q.hp; press('quell2', L[0].id); step(1500); assert.ok(q.hp > h2 * 1.2 && L.every((m) => m.hp < 1e9), 'Welle heilt Freunde und trifft Feinde');
  p.party = q.party = null;
}
assert.equal(errors.length, 0, errors.slice(0, 2).join('\n'));
console.log('Alle Wege geprüft.');
process.exit(0);
