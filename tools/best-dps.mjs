// Schadensrechner: sucht für einen Weg auf Stufe 30 die Ausrüstung, Punkte, Talente und Effekte mit dem höchsten Schaden,
// einmal gegen einen Boss (n: 1) und einmal gegen fünf Gegner (n: 5). top = episch/legendär +10 mit perfekten Boni, gut = selten/legendär +5.
// Aufruf: node tools/best-dps.mjs <weg> [form+mod, z. B. 01] [waffe]   – etwa 3 s je Ausbau, eine JSON-Zeile je Ergebnis.
// Alle Wege: for w in waechter henker …; do for v in 00 01 10 11; do echo $w $v; done; done | xargs -P 4 -L 1 node tools/best-dps.mjs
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
MOBS.bossp = { ...MOBS.puppe, id: 'bossp', boss: 'probe', defMul: 1.25 };
inst.map.spawns = []; inst.invasionAt = Infinity; for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
const BUFF = { krieger: 'k_schrei', faust: 'f_rausch', magier: 'm_klarheit', waldlaeufer: 'w_adlerauge', priester: 'p_segen' };
const [pid, only] = [process.argv[2], process.argv[3]], P = PATHS[pid], cls = P.cls;
c.cls = cls; c.level = 30; c.gold = 1e7; c.build = null; c.skills = {}; c.hotbar.fill(null); c.paragon = 0;
c.equip = { weapon: null, head: null, body: null, feet: null, ring: null };
send({ t: 'build', a: 'path', id: pid });
const magic = cls === 'magier' || cls === 'priester', AT = magic ? 'matk' : 'atk';
const WEAP = Object.values(ITEMS).filter((d) => d.slot === 'weapon' && d.cls?.includes(cls) && d.lvl >= 19 && d.lvl <= 30 && (!process.argv[4] || d.id === process.argv[4])).map((d) => d.id);
const ARM = { frost: SETS.frost.items, nachtfels: SETS.nachtfels.items, sturm: SETS.sturm.items, 'frost3+walreif': ['eiskrone', 'frostpanzer', 'froststiefel', 'walreif'], 'frost3+fuerstenring': ['eiskrone', 'frostpanzer', 'froststiefel', 'fuerstenring'], koralle: SETS.koralle.items };
const mainS = Object.entries(P.sc).sort((a, b) => b[1] - a[1]), base = cls === 'waldlaeufer' ? 'dex' : magic ? 'int' : 'str';
const two = [...new Set([base, ...mainS.map((e) => e[0]), 'dex'])], SPLIT = [];
for (const a of two) { SPLIT.push({ [a]: 1 }); for (const b of two) if (a !== b) SPLIT.push({ [a]: 0.7, [b]: 0.3 }); }
const S1 = ['str', 'dex', 'int', 'vit'].filter((k) => two.includes(k));
const ROLLS = [[AT, 'critdmg', 'crit'], [AT, 'critdmg', base], [AT, 'crit', base], [AT, 'aspd', 'critdmg'], [AT, 'aspd', 'crit'], [AT, 'aspd', base], ['aspd', 'crit', 'critdmg'], ...S1.filter((k) => k !== base).flatMap((k) => [[AT, base, k], [AT, 'critdmg', k]])];
const FXS = ['exec exec exec exec exec', 'boom exec exec exec exec', 'boom boom exec exec exec', 'boom chain chain chain chain', 'boom boom chain chain chain', 'chain chain chain chain chain', 'exec exec chain chain chain'].map((x) => x.split(' '));
const TAL = []; for (const a of ['scharf', 'wucht']) for (const b of ['zerschmettern', 'raserei']) for (const d of ['henker', 'sturmseele']) TAL.push([a, b, d]);
const Q = { top: { r: 3, u: 10, f: 1 }, gut: { r: 2, u: 5, f: 0.5 } };
const rollV = (s, L, f) => { const lo = { crit: 1, critdmg: 5 + Math.floor(L / 3), aspd: 2 + Math.floor(L / 8), atk: 2 + Math.round(L * 0.42), matk: 2 + Math.round(L * 0.42) }[s] ?? 1 + Math.floor(L / 7), hi = { crit: 3, critdmg: 10 + Math.floor(L / 3), aspd: 4 + Math.floor(L / 8), atk: 2 + Math.round(L * 0.78), matk: 2 + Math.round(L * 0.78) }[s] ?? 1 + Math.floor(L / 7 + 1.999); return Math.round(lo + (hi - lo) * f); };
const FX = { exec: [15, 30], boom: [20, 40], chain: [8, 15], mana: [1, 3] };
const mk = (id, g, q, i) => { const d = ITEMS[id]; if (d.uniq) return { id, r: 4, u: q.u, b: {} }; const rl = q.r === 3 ? g.rolls : g.rolls.slice(0, 2); return { id, r: q.r, u: q.u, b: Object.fromEntries(rl.map((s) => [s, rollV(s, d.lvl, q.f)])), ...(q.r === 3 ? { e: { [g.fx[i]]: Math.round(FX[g.fx[i]][0] + (FX[g.fx[i]][1] - FX[g.fx[i]][0]) * q.f) } } : {}) }; };
function wear(g, q) {
  const a = ARM[g.arm]; c.equip = { weapon: mk(g.weapon, g, q, 4), head: mk(a[0], g, q, 0), body: mk(a[1], g, q, 1), feet: mk(a[2], g, q, 2), ring: mk(a[3], g, q, 3) };
  c.stats = { str: 5, vit: 5, dex: 5, int: 5 }; let left = 58; const es = Object.entries(g.split); es.forEach(([k, f], i) => { const n = i === es.length - 1 ? left : Math.round(58 * f); c.stats[k] += n; left -= n; });
  c.talents = { 0: g.tal[0], 1: g.tal[1], 2: g.tal[2] };
  c.skills = {}; for (const k of P.kit) c.skills[k] = 5; c.skills.v_mut = 5; c.skills[BUFF[cls]] = 5; p.recalc();
}
function sim(n, secs, sd, info) {
  seed = sd; for (const m of [...inst.mobs.values()]) inst.mobs.delete(m.id);
  p.x = 160; p.z = 290; p.cd = {}; p.gcdUntil = 0; p.casting = null; p.empower = p.charge = null; p.buffs = []; p.shield = 0; p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.target = null;
  const far = p.s.ranged ? 6 : 1.8, list = [];
  for (let k = 0; k < n; k++) { const m = new Mob(n === 1 ? 'bossp' : 'puppe', 160 + (n === 1 ? 0 : (k % 3 - 1) * 1.3), 290 + far + Math.floor(k / 3) * 1.1, inst); m.maxHp = m.hp = 1e9; inst.addMob(m); list.push(m); }
  step(300); ev = []; send({ t: 'atk', id: list[0].id });
  for (let t = 0; t < secs * 1000; t += 100) {
    for (const m of list) m.hp = 1e9 * Math.max(0.01, 1 - t / secs / 1000);   // Leben sinkt gleichmäßig wie in einem echten Kampf
    p.dashUntil = 0; p.hp = p.s.maxHp;
    if (!p.casting && p.gcdUntil <= NOW) { const b = [BUFF[cls], 'v_mut'].find((k) => !((p.cd[k] || 0) > NOW) && !p.buffs.some((q) => q.id === k && q.until > NOW + 1500)); if (b) send({ t: 'skill', k: b, id: p.id }); }
    pressSkills(p, NOW, (k, id) => send({ t: 'skill', k, id }), { support: false });
    const d = Math.hypot(p.x - 160, p.z - 290); if (d > 0.6 && !p.casting) { const f = Math.min(d, 0.55); send({ t: 'mv', x: p.x + (160 - p.x) / d * f, z: p.z + (290 - p.z) / d * f, f: p.f, m: 1 }); }
    step(100);
  }
  let sum = 0; const by = {}; for (const e of ev) if (e.t === 'h' && e.s === p.id && e.v) { sum += e.v; by[e.k || 'auto'] = (by[e.k || 'auto'] || 0) + e.v; }
  if (info) { info.mp = p.mp / p.s.maxMp; info.by = by; info.uses = ev.filter((e) => e.t === 'sk').length; }
  return sum / secs;
}
for (let f = 0; f < 2; f++) for (let m = 0; m < 2; m++) {
  if (only && only !== `${f}${m}`) continue;
  c.build = { path: pid, form: f, mod: m };
  for (const n of [1, 5]) {
    let g = { weapon: WEAP[0], arm: 'frost', split: SPLIT[0], rolls: ROLLS[0], fx: FXS[n === 1 ? 0 : 4], tal: ['wucht', 'zerschmettern', n === 1 ? 'henker' : 'sturmseele'] };
    const score = (x, s = 60) => { wear(x, Q.top); return (sim(n, s, 11) + sim(n, s, 77)) / 2; };
    let best = score(g);
    for (let pass = 0; pass < 2; pass++) { const vor = JSON.stringify(g); for (const [key, opts] of [['weapon', WEAP], ['split', SPLIT], ['arm', Object.keys(ARM)], ['rolls', ROLLS], ['fx', FXS], ['tal', TAL]]) for (const o of opts) { if (JSON.stringify(o) === JSON.stringify(g[key])) continue; const x = { ...g, [key]: o }, v = score(x); if (v > best) { best = v; g = x; } } if (JSON.stringify(g) === vor) break; }
    const fin = (q) => { wear(g, q); const v = [], i = {}; for (const s of [101, 202, 303, 404, 505, 606]) v.push(sim(n, 90, s, i)); const a = v.reduce((x, y) => x + y) / v.length; return { v: Math.round(a), sd: Math.round(Math.sqrt(v.reduce((x, y) => x + (y - a) ** 2, 0) / v.length)), mp: +i.mp.toFixed(2), by: i.by, st: { atk: p.s.atk, matk: p.s.matk, crit: Math.round(p.s.crit), cd: +p.s.critDmg.toFixed(2), iv: +p.s.interval.toFixed(2), hp: p.s.maxHp } }; };
    const top = fin(Q.top), gut = fin(Q.gut);
    console.log(JSON.stringify({ weg: pid, cls, name: P.name, form: P.forms[f].name, mod: P.mods[m].name, n, g, top, gut, err: errors.length }));
  }
}
if (errors.length) console.log('FEHLER', errors[0].slice(0, 300));
process.exit(0);
