// Bosskämpfe im Zeitraffer, ohne Browser. Simulierte Spieler kämpfen wirklich: sie weichen aus (mit Reaktionszeit),
// schlagen Pilze, Eis und Skelette kaputt, der Tank spottet, der Heiler heilt. Geprüft wird:
//   – genau die zwei vorgesehenen Mechaniken, nie zwei gleichzeitig, genug Ruhe dazwischen
//   – wer die Regeln befolgt, gewinnt (allein, zu zweit, zu fünft); ohne Ausweichen verliert die Gruppe oder bezahlt fast ein volles Leben je Spieler (dumm)
//   – Tor schließt, geht nach dem Sieg auf, Truhe fällt
// Aufruf: node tools/boss-sim.mjs [dungeon …] [n=5] [runden=2] [hp=1.5] [schwer] [dumm] [weg, z. B. feuer: wer allein kämpft] [tank=baer] [heiler=toten] [v]   (v = jeden Kampf ausführlich)
import assert from 'node:assert/strict';
let NOW = 1_800_000_000_000;
Date.now = () => NOW;
let seed = 7;
Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { G } = await import('../server/game.js');
G.dev = true;
const { createCore } = await import('../server/core.js');
const { DUNGEONS } = await import('../shared/maps.js');
const { ITEMS, fitsClass } = await import('../shared/data/items.js');
const { SKILLS } = await import('../shared/data/skills.js');
const { PATHS, KIT } = await import('../shared/data/paths.js');
const { waterSpan } = await import('../shared/arena.js');
const { wegSkip } = await import('../server/wege.js');
const { pressSkills } = await import('./rotation.mjs');
const errors = [], log = console.error;
console.error = (...a) => { errors.push(a.map((e) => e?.stack || String(e)).join(' ')); log(...a); };
const accounts = new Map();
const core = createCore({ loadAccount: (n) => structuredClone(accounts.get(n.toLowerCase())), createAccount: (name, pass) => ({ name, pass, char: null }), checkPass: () => true, saveAccount: (a) => accounts.set(a.name.toLowerCase(), structuredClone(a)) }, { log() {} });

const arg = process.argv.slice(2), opt = (k, d) => { const a = arg.find((x) => x.startsWith(k + '=')); return a ? +a.slice(k.length + 1) : d; };
const list = arg.filter((a) => DUNGEONS[a]).length ? arg.filter((a) => DUNGEONS[a]) : ['wurzelhoehle', 'korallentempel', 'gruft', 'frostzitadelle'];
const LEVEL = { wurzelhoehle: 13, korallentempel: 17, gruft: 22, frostzitadelle: 28 };
// Fähigkeiten, an denen man die zwei Mechaniken eines Bosses erkennt
const MECH = { wurzelhoehle: ['wolken', 'schild'], korallentempel: ['stern', 'flut'], gruft: ['kreuz', 'marsch'], frostzitadelle: ['sturm', 'eis'] };
const TEAMS = { 1: ['sturm'], 2: ['waechter', 'feuer'], 5: ['waechter', 'quell', 'feuer', 'scharf', 'sturm'] };
const word = (k) => arg.find((x) => x.startsWith(k + '='))?.slice(k.length + 1);
for (const n of [2, 5]) { if (word('tank')) TEAMS[n][0] = word('tank'); if (word('heiler') && n === 5) TEAMS[n][1] = word('heiler'); }   // z. B. tank=baer heiler=toten
const alone = arg.find((a) => PATHS[a]);
if (alone) TEAMS[1] = [alone];   // Weg für den Einzelkampf
let serial = 0;

function gear(c, main) {
  // Ordentlich, aber nicht perfekt: passende Teile der letzten Stufen, magisch, +2
  const magic = ['magier', 'priester'].includes(c.cls);
  const worth = (d) => Object.entries(d.stats).reduce((s, [k, v]) => s + v * ({ atk: magic ? 0 : 3, matk: magic ? 3 : 0, def: 1, hp: 0.12, mp: 0, crit: 3, aspd: 2, critdmg: 0.8, heal: 0.5 }[k] ?? (k === main ? 5 : k === 'vit' ? 2 : 0)), 0) - (d.cls ? 0 : 0);
  for (const slot of ['weapon', 'head', 'body', 'feet', 'ring']) {
    const best = Object.values(ITEMS).filter((d) => d.slot === slot && !d.uniq && !d.fest && d.lvl <= Math.min(26, c.level) && fitsClass(d, c.cls)).sort((a, b) => worth(b) - worth(a))[0];
    c.equip[slot] = best ? { id: best.id, r: 1, u: 2, b: {} } : null;
  }
}
function join(path, level) {
  const name = 'Sim' + (++serial), ev = [], sock = { readyState: 1, send: (d) => ev.push(JSON.parse(d)) }, send = (m) => core.message(sock, JSON.stringify(m));
  send({ t: 'auth', name, pass: 'test123' }); send({ t: 'create', look: {} });
  const p = sock.player, c = p.c, P = PATHS[path];
  c.gold = 1e6;
  c.level = level; c.cls = level >= 15 ? P.cls : 'vagabund';
  if (level >= 15) send({ t: 'build', a: 'path', id: path });
  const main = level < 15 ? 'str' : c.cls === 'waldlaeufer' ? 'dex' : ['magier', 'priester'].includes(c.cls) ? 'int' : 'str', vit = ['waechter', 'beben'].includes(path) ? 0.5 : 0.3, pts = (level - 1) * 2;
  c.stats = { str: 5, vit: 5 + Math.round(pts * vit), dex: 5, int: 5 }; c.stats[main] += pts - Math.round(pts * vit);
  for (const s of Object.values(SKILLS)) if ((!s.cls || s.cls === c.cls) && s.req <= level && !s.passive) c.skills[s.id] ||= 3;
  // Verstärkungspunkte wie ein echter Spieler reihum auf die Weg-Fertigkeiten verteilen
  for (const k of Object.keys(c.skills)) if (!KIT[k]) c.skills[k] = Math.min(c.skills[k], 1);
  for (let g = 0; g < 5; g++) for (const k of Object.keys(c.skills)) if (KIT[k]) send({ t: 'skup', k });
  gear(c, main);
  c.inv[0] = { id: level >= 20 ? 'trank_gross' : 'trank', n: 20 };
  p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  return { name, ev, send, sock, p, path, tank: ['waechter', 'beben'].includes(path), heal: path === 'quell', chat: (msg) => send({ t: 'chat', msg }), see: new Map(), potAt: 0, deaths: 0 };
}

// ---------------------------------------------------------------- Verhalten der simulierten Spieler
const REACT = 550;   // so lange braucht ein Mensch, bis er auf eine Markierung reagiert
const inTele = (t, x, z, m = 0.6) => {
  const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
  if (t.sh === 'c') return d < t.r + m;
  if (t.sh === 'o') return d > t.r0 - m * 0.5 && d < t.r;
  if (t.sh !== 'l') return false;
  const along = dx * Math.sin(t.ang) + dz * Math.cos(t.ang), side = dx * Math.cos(t.ang) - dz * Math.sin(t.ang);
  return along > -1 && along < t.len + m && Math.abs(side) < t.w / 2 + m;
};
function danger(b, inst, x, z) {
  const known = (o) => { if (!b.see.has(o)) b.see.set(o, NOW); return NOW - b.see.get(o) >= REACT; };
  let n = 0;
  for (const t of inst.telegraphs) if (known(t) && inTele(t, x, z)) n += 2;
  for (const f of inst.fields) if (known(f)) for (const dt of [0, 350, 750]) if (f.test(x, z, NOW + dt) || (dt && [0.5, -0.5].some((o) => f.test(x + o, z, NOW + dt) || f.test(x, z + o, NOW + dt)))) n++;
  const R = inst.room;
  if (R && known(R) && NOW < R.at + R.rise + R.stay + 1200 && (R.side > 0 ? x > R.x - 1 : x < R.x + 1)) n += 2;
  return n;
}
function play(b, inst, boss, mates, stupid) {
  const p = b.p;
  if (p.dead || p.ice) return;
  const alive = (m) => m && !m.dead, d = (o) => Math.hypot(o.x - p.x, o.z - p.z);
  // Ziel: erst das, was die Mechanik verlangt
  let t = boss;
  if (!stupid) {
    const helpers = [...inst.mobs.values()].filter((m) => !m.dead && m !== boss && m.leash === 60 && NOW - (b.see.get(m) || (b.see.set(m, NOW), NOW)) > REACT);
    if (helpers.length && !(b.tank && mates.length > 1 && helpers.every((h) => h.def.static))) t = helpers.sort((a, q) => d(a) - d(q))[0];
  }
  if (!alive(t)) return;
  if (p.target !== t.id) b.send({ t: 'atk', id: t.id });
  // Bewegen
  const reach = p.s.ranged ? Math.min(8, p.s.range) + t.radius : p.s.range + t.radius + 0.4, D = d(t);
  const soak = stupid ? null : inst.telegraphs.filter((q) => q.sh === 'soak').map((q, i) => (mates.filter((m) => !m.p.dead)[i] === b ? q : null)).find(Boolean);
  const here = stupid ? 0 : danger(b, inst, p.x, p.z);
  let goal = soak ? [soak.x, soak.z] : null;
  if (!goal && (here || D > reach) && NOW >= (b.thinkAt || 0)) {
    b.thinkAt = NOW + 150;
    let best = null, bv = 1e9;
    const far = p.s.ranged ? 7 + t.radius : reach - 0.5, cand = [];
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; for (const r of p.s.ranged ? [far, 4.6 + t.radius] : [far, far + 2.5, far + 6]) cand.push([t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]); }
    if (!stupid) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; for (const r of [1.5, 3.5, 6, 10]) cand.push([p.x + Math.sin(a) * r, p.z + Math.cos(a) * r]); }
    for (const [x, z] of cand) {
      if (!inst.map.walkable(x, z) || ![0.25, 0.5, 0.75].every((f) => inst.map.walkable(p.x + (x - p.x) * f, p.z + (z - p.z) * f))) continue;   // nicht durch Wände
      const v = (stupid ? 0 : danger(b, inst, x, z) * 60) + Math.hypot(x - p.x, z - p.z) + Math.max(0, Math.hypot(x - t.x, z - t.z) - reach) * (here ? 0.8 : 4);
      if (v < bv) { bv = v; best = [x, z]; }
    }
    b.goal = best;
  }
  goal ||= b.goal;
  let moving = false;
  if (goal) {
    const dx = goal[0] - p.x, dz = goal[1] - p.z, l = Math.hypot(dx, dz);
    if (l < 0.3) b.goal = null;
    else {
      const s = Math.min(l, 0.6), x = p.x + dx / l * s, z = p.z + dz / l * s;
      if (inst.map.walkable(x, z) && (here || soak || !danger(b, inst, x, z))) { b.send({ t: 'mv', x, z, f: Math.atan2(dx, dz), m: 1 }); moving = true; }
      else { b.goal = null; b.thinkAt = 0; }
    }
  }
  if (p.hp < p.s.maxHp * 0.45 && NOW > b.potAt) { b.potAt = NOW + 12000; b.send({ t: 'use', slot: p.c.inv.findIndex((s) => s?.id?.startsWith('trank')) }); }
  if (here && moving) return;
  if (b.path === 'waechter' && !((p.cd.k_spott || 0) > NOW) && d(boss) < 9) return b.send({ t: 'skill', k: 'k_spott', id: boss.id });
  if (b.heal) {
    const low = mates.filter((m) => !m.p.dead).sort((a, q) => a.p.hp / a.p.s.maxHp - q.p.hp / q.p.s.maxHp)[0];
    if (low.p.hp < low.p.s.maxHp * 0.75 && !((p.cd.p_heilung || 0) > NOW)) return b.send({ t: 'skill', k: 'p_heilung', id: low.p.id });
  }
  // Rücksprung (Blitzsprung) nur, wenn er nicht in eine Gefahr führt
  const back = (q) => { const l = d(t) || 1; return [0.5, 1].some((f) => danger(b, inst, p.x + (p.x - t.x) / l * q.back * f, p.z + (p.z - t.z) / l * q.back * f)); };
  pressSkills(p, NOW, (k, id) => b.send({ t: 'skill', k, id }), { rank: (q, v) => (q.back && !stupid && back(q) ? -1 : v) });
}

function fight(id, n, { stupid = false, hard = false, tier = 1, level = LEVEL[id] } = {}) {
  const D = DUNGEONS[id], [bossId, bx, bz] = D.packs.at(-1)[0], bots = TEAMS[n].map((w) => join(w, hard ? 30 : level));
  for (const b of bots.slice(1)) { bots[0].send({ t: 'party', a: 'invite', name: b.name }); const inv = b.ev.filter((e) => e.t === 'pinv').pop(); b.send({ t: 'party', a: 'accept', fid: inv.fid }); }
  for (const b of bots) b.chat('/dungeon ' + id + (hard ? ' schwer' : ''));
  const inst = bots[0].p.inst;
  assert.ok(inst.mapId === id && bots.every((b) => b.p.inst === inst), id + ': Gruppe ist nicht zusammen im Dungeon');
  for (const m of inst.mobs.values()) if (m.def.id !== bossId) { m.hp = 0; m.dead = true; inst.onMobKilled?.(m, bots[0].p); }
  wegSkip(inst); inst.updateDoors();
  bots.forEach((b, i) => { [b.p.x, b.p.z] = inst.map.nearestWalkable(bx + (i - n / 2) * 1.4, bz + 5); b.p.hp = b.p.s.maxHp; b.p.mp = b.p.s.maxMp; });
  const boss = [...inst.mobs.values()].find((m) => m.def.id === bossId);
  if (opt('hp', 1) !== 1) boss.hp = boss.maxHp = Math.round(boss.maxHp * opt('hp', 1));
  bots[0].send({ t: 'atk', id: boss.id });
  const tick = (ms, f) => { for (let k = 0; k < ms; k += 50) { NOW += 50; core.tick(); if (k % 100 === 0) f?.(); } };
  tick(500);
  const t0 = NOW, S = { id, n, mech: new Set(), both: 0, busy: 0, ticks: 0, starts: [] };
  let last = '', idle = 9e9, low = 1, sealed = false;
  while (!boss.dead && bots.some((b) => !b.p.dead) && NOW - t0 < 900000) tick(100, () => {
    for (const b of bots) play(b, inst, boss, bots, stupid);
    for (const b of bots) for (const o of inst.bears.values()) if (o.owner === b.p) { const B = b.bear ||= { falls: 0, low: 1, was: false }; if (o.dead && !B.was) B.falls++; B.was = o.dead; if (!o.dead) B.low = Math.min(B.low, o.hp / (o.s?.maxHp || o.maxHp)); }
    if (!inst.map.doors.some((g, i) => g.seal && inst.map.doorOpen.has(i))) sealed = true;
    // Welche Mechaniken laufen gerade?
    const act = new Set(), mine = inst.telegraphs.filter((t) => t.src === boss && !(t.sh === 'c' && t.r === 3.2));
    if (id === 'wurzelhoehle') { if (mine.length || inst.fields.length) act.add('wolken'); if (boss.shields) act.add('schild'); }
    if (id === 'korallentempel') { if (mine.length) act.add('stern'); if (inst.room) act.add('flut'); }
    if (id === 'gruft') { if (inst.fields.length) act.add('kreuz'); if ([...inst.mobs.values()].some((m) => m.goal && !m.dead)) act.add('marsch'); if (mine.length) act.add('fremd'); }
    if (id === 'frostzitadelle') { if (mine.some((t) => t.sh !== 'eis')) act.add('sturm'); if (mine.some((t) => t.sh === 'eis') || bots.some((b) => b.p.ice)) act.add('eis'); }
    for (const a of act) S.mech.add(a);
    S.ticks++; if (act.size) S.busy++; if (act.size > 1) S.both++;
    const key = [...act].join('+'); if (key && !last && idle > 1200) S.starts.push(NOW); idle = key ? 0 : idle + 100; last = key;
    low = Math.min(low, boss.hp / boss.maxHp);
  });
  S.secs = Math.round((NOW - t0 - 3800) / 1000);
  S.win = boss.dead; S.left = Math.round(low * 100); S.dead = bots.filter((b) => b.p.dead).length;
  // Woher kam der Schaden? (Anteil am Leben, Summe über den Kampf)
  const G1 = (hard ? 1.15 : 1) * (0.85 + 0.15 * n);
  const hurt = (b) => { const o = { Mechanik: 0, Schläge: 0, Helfer: 0 }; for (const e of b.ev) if (e.t === 'h' && e.d === b.p.id && e.v) { const f = e.v / b.p.s.maxHp; o[e.s !== boss.id ? 'Helfer' : [0.03, 0.04, 0.14, 0.2, 0.4, 0.5].some((q) => Math.abs(f - Math.min(0.9, q * G1)) < 0.003) ? 'Mechanik' : 'Schläge'] += f * 100; } S.pain = (S.pain || 0) + o.Mechanik / n; return Object.entries(o).filter((x) => x[1] >= 1).map((x) => x[0] + ' ' + Math.round(x[1]) + ' %').join(' + ') || '0'; };
  S.dmg = bots.map((b) => { const B = b.bear; return b.path + ' (' + hurt(b) + ')' + (b.p.dead ? '†' : '') + (B ? ` [Bär ${B.falls}× gefallen, tiefster Stand ${Math.round(B.low * 100)} %]` : ''); });
  S.sealed = sealed;
  if (S.win) { tick(4000); S.open = inst.map.doors.every((_, i) => inst.map.doorOpen.has(i)); S.chest = inst.chests.size; }
  const ev = bots[0].ev;
  S.show = ev.some((e) => e.t === 'boss' && e.ev === 'intro') && ev.some((e) => e.t === 'boss' && e.ev === 'phase');
  for (const b of bots) core.close(b.sock);
  return S;
}

const only = opt('n', 0), hard = arg.includes('schwer'), dumm = arg.includes('dumm'), RUNS = opt('runden', 2);
let bad = 0;
const check = (ok, text) => { if (!ok) { bad++; console.log('   ✗ ' + text); } };
for (const id of list) for (const n of only ? [only] : [1, 2, 5]) {
  const runs = []; for (let r = 0; r < RUNS; r++) { seed = 100 * r + n; runs.push(fight(id, n, { hard, stupid: dumm })); }
  const S = runs[0], gaps = runs.flatMap((r) => r.starts.slice(1).map((t, i) => (t - r.starts[i]) / 1000));
  console.log(`${DUNGEONS[id].name.padEnd(20)} ${n} Spieler${hard ? ' schwer' : ''}${dumm ? ' ohne Ausweichen' : ''}: ${runs.map((r) => `${r.win ? 'Sieg' : 'verloren bei ' + r.left + ' %'} nach ${r.secs} s, ${r.dead} tot`).join(' | ')} · Mechanik läuft ${Math.round(S.busy / S.ticks * 100)} % · Abstand ${gaps.length ? Math.min(...gaps).toFixed(0) + '–' + Math.max(...gaps).toFixed(0) : '–'} s`);
  if (arg.includes('v')) for (const r of runs) console.log('     ' + r.dmg.join(', '));
  if (dumm) { for (const r of runs) check(!r.win || r.dead || r.pain > 80, 'Wer nicht ausweicht, kommt zu leicht davon'); continue; }
  for (const r of runs) {
    check(r.win, 'Wer die Regeln befolgt, muss gewinnen');
    check([...r.mech].every((m) => MECH[id].includes(m)), 'Fremde Mechanik: ' + [...r.mech]);
    check(r.both === 0, `Zwei Mechaniken gleichzeitig (${r.both / 10} s)`);
    if (r.win) { check(MECH[id].every((m) => r.mech.has(m)), 'Mechanik kam nie: ' + MECH[id].filter((m) => !r.mech.has(m))); check(r.sealed && r.open, 'Tor schließt oder öffnet nicht'); check(r.chest > 0, 'keine Truhe'); check(r.show, 'Vorstellung oder Ansage der zweiten Hälfte fehlt'); }
  }
  check(!gaps.length || Math.min(...gaps) >= 9, 'Mechaniken folgen zu dicht aufeinander');
}
assert.equal(errors.length, 0, 'Fehler im Server: ' + errors.slice(0, 2).join(' / '));
console.log(bad ? `${bad} Punkte offen.` : 'Alle Bosskämpfe in Ordnung.');
process.exit(bad ? 1 : 0);
