// Schadensrechner für Stufe 30: Kreuztabelle aller Sets und Waffen eines Wegs mit realistischer Ausrüstung
// (seltene Teile und Ur-Sets auf +7, durchschnittliche Boni), gegen einen Boss (n: 1) und gegen fünf Gegner (n: 5).
// arms = Schaden/s je Set mit der Elite-Waffe der Klasse, weps = Schaden/s je Waffe mit einem festen Vergleichs-Set (OWN), st = Werte der Figur.
// Aufruf: node tools/best-dps.mjs <weg> [form+mod, z. B. 01]   – etwa 2 s, eine JSON-Zeile je Ergebnis.
// Alle: for w in waechter henker …; do for v in 00 01 10 11; do echo $w $v; done; done | xargs -P 4 -L 1 node tools/best-dps.mjs
let NOW = Date.now(); Date.now = () => NOW;
let seed = 1; Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = '../';
const { G } = await import(R + 'server/game.js'); G.dev = true;
const { createCore } = await import(R + 'server/core.js');
const { PATHS, KIT } = await import(R + 'shared/data/paths.js');
const { SKILLS } = await import(R + 'shared/data/skills.js');
const { ITEMS } = await import(R + 'shared/data/items.js');
const { SETS } = await import(R + 'shared/data/sets.js');
const { freeSkillPoints, freeStatPoints } = await import(R + 'shared/formulas.js');
const { pressSkills } = await import(R + 'tools/rotation.mjs');
const { Mob } = await import(R + 'server/entities.js');
const { MOBS } = await import(R + 'shared/data/mobs.js');
const errors = []; console.error = (...a) => errors.push(a.map((e) => e?.stack || e).join(' '));
const acc = new Map();
const core = createCore({ loadAccount: (n) => structuredClone(acc.get(n.toLowerCase())), createAccount: (name, pass) => ({ name, pass, char: null }), checkPass: () => true, saveAccount: (a) => acc.set(a.name.toLowerCase(), structuredClone(a)) });
let ev = [];
const sock = { readyState: 1, send: (d) => { const m = JSON.parse(d); if (m.t === 'h' || m.t === 'sk') ev.push(m); } };
const send = (m) => core.message(sock, JSON.stringify(m));
send({ t: 'auth', name: 'Rechner', pass: 'test123' }); send({ t: 'create', look: {} });
const p = sock.player, inst = p.inst, c = p.c;
const step = (ms) => { for (let t = 0; t < ms; t += 50) { NOW += 50; core.tick(); } };
MOBS.puppe = { ...MOBS.puschel, id: 'puppe', lvl: 30, atkMul: 0, speed: 3, aggro: true, respawn: 0, drops: [], gold: [0, 0] };
MOBS.schlag = { ...MOBS.glazius, id: 'schlag', boss: 'probe', respawn: 0, drops: [], gold: [0, 0] };
MOBS.wild = { ...MOBS.puppe, id: 'wild', lvl: 28, atkMul: 1 };
MOBS.bossp = { ...MOBS.puppe, id: 'bossp', boss: 'probe', defMul: 1.25 };
inst.map.spawns = []; inst.invasionAt = Infinity; for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
const BUFF = { krieger: 'k_schrei', faust: 'f_rausch', magier: 'm_klarheit', waldlaeufer: 'w_adlerauge', priester: 'p_segen' };
const pid = process.argv[2], P = PATHS[pid], cls = P.cls;
c.cls = cls; c.level = 30; c.gold = 1e7; c.build = null; c.skills = {}; c.hotbar.fill(null); c.paragon = 0;
c.equip = { weapon: null, head: null, body: null, feet: null, ring: null };
send({ t: 'build', a: 'path', id: pid });
const magic = cls === 'magier' || cls === 'priester', AT = magic ? 'matk' : 'atk';
const WEAP = Object.values(ITEMS).filter((d) => d.slot === 'weapon' && d.cls?.includes(cls) && d.lvl >= 19);
const OWN = { krieger: 'nachtfels', faust: 'frost', magier: 'koralle', waldlaeufer: 'sporen', priester: 'himmel' }[cls];
const ARM = Object.fromEntries(Object.keys(SETS).filter((k) => SETS[k].items.length === 4).map((k) => [k, SETS[k].items]));
const mainS = Object.entries(P.sc).sort((a, b) => b[1] - a[1]), base = cls === 'waldlaeufer' ? 'dex' : magic ? 'int' : 'str';
const two = [...new Set([base, ...mainS.map((e) => e[0]), 'dex'])], SPLIT = [];
for (const a of two) { SPLIT.push({ [a]: 1 }); for (const b of two) if (a !== b) SPLIT.push({ [a]: 0.7, [b]: 0.3 }); }
const { bonusPool, even } = await import(R + 'shared/data/items.js');
const mk = (id, i) => { const d = ITEMS[id]; if (d.uniq) return { id, r: 4, u: 7, b: {} }; const pool = bonusPool(d).filter((k) => k !== 'mp' && k !== 'vit'); const pref = i === 3 ? ['crit', base] : i === 4 ? [AT, base] : [base, 'hp']; const L = d.lvl, val = (k) => even({ hp: 10 + L * 3, crit: 3, critdmg: 8 + L / 3, aspd: 3 + L / 8, atk: 2 + L * .6, matk: 2 + L * .6 }[k] ?? 1 + L / 7 + .5); return { id, r: 2, u: i === 4 ? 7 : 5, b: Object.fromEntries(pref.filter((k) => pool.includes(k)).map((k) => [k, val(k)])) }; };
function wear(g, q) {
  const a = ARM[g.arm]; c.equip = { weapon: mk(g.weapon, 4), head: mk(a[0], 0), body: mk(a[1], 1), feet: mk(a[2], 2), ring: mk(a[3], 3) };
  c.stats = { str: 5, vit: 5, dex: 5, int: 5 }; let left = 58; const es = Object.entries(g.split); es.forEach(([k, f], i) => { const n = i === es.length - 1 ? left : Math.round(58 * f); c.stats[k] += n; left -= n; });
  c.talents = { 0: g.tal[0], 1: g.tal[1], 2: g.tal[2] };
  c.skills = {}; for (const k of P.kit) c.skills[k] = 5; c.skills.v_mut = 5; c.skills[BUFF[cls]] = 5; p.recalc();
}
function sim(n, secs, sd, info, real) {
  let loss = 0, soak = 0;
  seed = sd; for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
  p.x = 160; p.z = 290; p.cd = {}; p.gcdUntil = 0; p.casting = null; p.empower = p.charge = null; p.buffs = []; p.shield = 0; p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.target = null;
  const far = p.s.ranged ? 6 : 1.8, list = [];
  for (let k = 0; k < n; k++) { const m = new Mob(real ? (n === 1 ? 'schlag' : 'wild') : n === 1 ? 'bossp' : 'puppe', 160 + (n === 1 ? 0 : (k % 3 - 1) * 1.3), 290 + far + Math.floor(k / 3) * 1.1, inst); m.maxHp = m.hp = 1e9; inst.addMob(m); list.push(m); }
  step(300); ev = []; send({ t: 'atk', id: list[0].id });
  for (let t = 0; t < secs * 1000; t += 100) {
    for (const m of list) m.hp = 1e9 * Math.max(0.01, 1 - t / secs / 1000);   // Leben sinkt gleichmäßig wie in einem echten Kampf
    p.dashUntil = 0; if (real) { loss += p.s.maxHp * 0.6 - p.hp; p.dead = false; p.hp = p.s.maxHp * 0.6; } else p.hp = p.s.maxHp;
    if (!p.casting && p.gcdUntil <= NOW) { const b = [BUFF[cls], 'v_mut'].find((k) => !((p.cd[k] || 0) > NOW) && !p.buffs.some((q) => q.id === k && q.until > NOW + 1500)); if (b) send({ t: 'skill', k: b, id: p.id }); }
    pressSkills(p, NOW, (k, id) => send({ t: 'skill', k, id }), { support: !!real });
    const d = Math.hypot(p.x - 160, p.z - 290); if (d > 0.6 && !p.casting) { const f = Math.min(d, 0.55); send({ t: 'mv', x: p.x + (160 - p.x) / d * f, z: p.z + (290 - p.z) / d * f, f: p.f, m: 1 }); }
    step(100);
  }
  let sum = 0; const by = {}; for (const e of ev) if (e.t === 'h' && e.s === p.id && e.v) { sum += e.v; by[e.k || 'auto'] = (by[e.k || 'auto'] || 0) + e.v; }
  if (info && real) { info.loss = loss / secs / p.s.maxHp; return sum / secs; }
  if (info) { info.mp = p.mp / p.s.maxMp; info.by = by; info.uses = ev.filter((e) => e.t === 'sk').length; }
  return sum / secs;
}

const [bf, bm] = (process.argv[3] || '00').split('').map(Number);
const normW = WEAP.filter((d) => !d.uniq).sort((a, b) => b.lvl - a.lvl), top = WEAP.filter((d) => d.elite), leg = WEAP.filter((d) => d.uniq && !d.elite);
c.build = { path: pid, form: bf, mod: bm };
for (const n of [1, 5]) {
  const tal = ['wucht', 'zerschmettern', n === 1 ? 'henker' : 'sturmseele'], run = (weapon, arm, split, secs = 60) => { wear({ weapon, arm, split, tal }, 0); return (sim(n, secs, 11) + sim(n, secs, 77)) / 2; };
  const ur = ARM['ur_' + OWN] ? 'ur_' + OWN : OWN, w = (top[0] || normW[0]).id;
  let split = SPLIT[0], bs = 0; for (const x of SPLIT) { const v = run(w, ur, x, 40); if (v > bs) { bs = v; split = x; } }
  const arms = {}, weps = {}; for (const a of Object.keys(ARM)) if (ITEMS[ARM[a][0]].lvl >= 12) arms[a] = Math.round(run(w, a, split));
  for (const d of WEAP) weps[d.id] = Math.round(run(d.id, ur, split));
  wear({ weapon: w, arm: ur, split, tal }, 0); const st = { hp: p.s.maxHp, def: p.s.def, atk: p.s.atk, matk: p.s.matk, crit: p.s.crit };
  console.log(JSON.stringify({ weg: pid, cls, n, own: OWN, ur, split, arms, weps, st, err: errors.length }));
}
if (errors.length) console.log('FEHLER', errors[0].slice(0, 300));
process.exit(0);
