// Weg-Fertigkeiten (shared/data/paths.js): Wahl des Wegs, Lernen, Eigenart und Wirkung im Kampf.
import { G, notice } from './game.js';
import { mitigate } from '../shared/formulas.js';
import { SKILLS } from '../shared/data/skills.js';
import { PATHS, KIT, PATH_LEVEL, FORM_LEVEL, MOD_LEVEL, MASTER_LEVEL, pathChangeCost, pathCode, hitAt, kitDef, kitFor, kitKnown, kitMul, pathOf, pathPick, stockMax } from '../shared/data/paths.js';
import { moveWithCollision } from '../shared/path.js';
import { GCD } from '../shared/constants.js';
import { physDamage, magicDamage, tickDamage, damageMob, healPlayer, partyNear, alliesNear, addBuff, taunt } from './combat.js';
import { bearDo } from './bears.js';

const rnd = Math.random;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Definition zu einer Fertigkeit; Weg-Fertigkeiten hängen von den Entscheidungen des Spielers ab
export const defOf = (p, id) => (KIT[id] ? kitFor(p.c, id) : SKILLS[id]);

// ------------------------------------------------------------------ Lernen
// Weg-Fertigkeiten kommen mit der Stufe von selbst (Rang 1 gratis); Fremdes verschwindet, Punkte werden dadurch wieder frei.
export function syncKit(c) {
  const known = kitKnown(c), fresh = [];
  for (const id of Object.keys(c.skills)) if (!SKILLS[id] && !known.includes(id)) delete c.skills[id];
  c.hotbar = (c.hotbar || []).map((h) => (h?.s && !SKILLS[h.s] && !known.includes(h.s) ? null : h));
  known.forEach((id, i) => {
    if (c.skills[id]) return;
    c.skills[id] = 1; fresh.push(id);
    const hb = c.hotbar, old = hb[i], free = (from) => hb.findIndex((h, j) => j >= from && j < 8 && !h);
    if (!old) hb[i] = { s: id };
    else if (old.s?.startsWith('v_')) { const f = free(5); if (f >= 0) hb[f] = old; hb[i] = { s: id }; }   // Vagabundenskill macht Platz
    else { const f = free(0); if (f >= 0) hb[f] = { s: id }; }
  });
  return fresh;
}

export function buildAction(p, m) {
  const c = p.c;
  if (p.ghost) return;
  if (p.combatUntil > G.now) return p.send({ t: 'err', msg: 'Erst nach dem Kampf möglich' });
  const sparkle = () => p.inst.near(p, { t: 'fx', fx: 'path', id: p.id, c: PATHS[c.build.path].icon.c }, 60);
  if (m.a === 'path') {
    const P = Object.hasOwn(PATHS, m.id) ? PATHS[m.id] : null;
    if (!P || P.cls !== c.cls || c.level < PATH_LEVEL || c.build?.path === m.id) return;
    const cost = c.build ? pathChangeCost(c.level) : 0;
    if (c.gold < cost) return p.send({ t: 'err', msg: `Der Wechsel kostet ${cost} Gold` });
    c.gold -= cost;
    c.build = { path: m.id };
    syncKit(c);
    notice(p, `Dein Weg: ${P.name}!`, 'class');
  } else if (m.a === 'form' || m.a === 'mod') {
    const k = m.a, i = m.i | 0;
    if (!c.build || c.level < (k === 'form' ? FORM_LEVEL : MOD_LEVEL) || (i !== 0 && i !== 1) || c.build[k] === i) return;
    c.build[k] = i;
    notice(p, `${PATHS[c.build.path][k + 's'][i].name} gewählt!`, 'class');
  } else return;
  sparkle();
  resetKit(p);
  p.recalc();
  p.version++;
  p.dirtyMe = true;
}
export function resetKit(p) {
  setStock(p, 0); dropLife(p);
  p.autoN = 0; p.charge = null; p.empower = null; p.procAt = 0;
  p.buffs = p.buffs.filter((b) => !KIT[b.id]);
}
// Beim Stufenaufstieg: neue Fertigkeiten lernen und ansagen
export function nodeNews(p, before) {
  const c = p.c, P = PATHS[c.build?.path];
  if (!P) return;
  for (const id of syncKit(c)) notice(p, `Neue Fertigkeit: ${KIT[id].name}! Sie liegt auf deiner Leiste.`, 'class');
  const hit = (l) => before < l && c.level >= l;
  if (hit(FORM_LEVEL)) notice(p, 'Entscheide dich: Wie sollen sich deine Fertigkeiten verändern? (K)', 'class');
  if (hit(MOD_LEVEL)) notice(p, 'Vertiefe deinen Weg! (K)', 'class');
  if (hit(MASTER_LEVEL)) notice(p, `Meisterschaft erreicht: ${P.master.name}!`, 'class');
}

// ------------------------------------------------------------------ Eigenart: ein Ereignis macht eine Fertigkeit sofort bereit
export function procKit(p, on) {
  const P = p.c.build && PATHS[p.c.build.path]?.proc;
  if (!P || P.on !== on || p.dead || p.procAt > G.now || rnd() > P.ch) return;
  const id = p.c.build.path + P.k;
  if (!p.c.skills[id] || p.empower?.k === id) return;
  p.procAt = G.now + 3500;
  p.cd[id] = 0;
  p.empower = { k: id, until: G.now + 8000 };   // außerdem 35 % stärker und ohne Zauberzeit
  p.send({ t: 'bereit', k: id, ms: 8000 });
}
export const empowered = (p, id) => p.empower?.k === id && p.empower.until > G.now;

// ------------------------------------------------------------------ Bausteine
const scale = (p, d, base) => {
  const add = Object.entries(d.sc).reduce((a, [k, v]) => a + (p.s[k] || 0) * v, 0);
  return (base > 0 ? 1 + add / base : 1) * kitMul(p.c.skills[d.id]);
};
function ward(q, frac, cap = 0.35) {
  q.shield = Math.min(q.s.maxHp * Math.max(cap, frac), (q.shield || 0) + q.s.maxHp * frac);
  q.buffs = q.buffs.filter((b) => b.id !== 'ward');
  q.buffs.push({ id: 'ward', until: G.now + 8000, mods: {}, shield: true });
  q.dirtyMe = true;
}
export function push(m, x, z, d) {
  if (m.def.boss || m.def.static || m.dead || d === 0) return;
  let dx = m.x - x, dz = m.z - z;
  const l = Math.hypot(dx, dz);
  if (l < 0.05) { dx = 0; dz = 1; } else { dx /= l; dz /= l; }
  if (d < 0) d = -Math.min(-d, Math.max(0, l - 1.3));   // heranziehen, aber nicht durch den Spieler hindurch
  [m.x, m.z] = moveWithCollision(m.inst.map, m.x, m.z, dx * d, dz * d);
}
// Spieler springt ein Stück weit; bleibt vor Wänden stehen
export function dashTo(p, ang, len, ms = 170) {
  const map = p.inst.map, n = Math.ceil(len / 0.35);
  let x = p.x, z = p.z;
  for (let k = 0; k < n; k++) {
    const nx = x + Math.sin(ang) * len / n, nz = z + Math.cos(ang) * len / n;
    if (!map.walkable(nx, nz)) break;
    x = nx; z = nz;
  }
  p.x = Math.round(x * 100) / 100; p.z = Math.round(z * 100) / 100;
  if (!map.walkable(p.x, p.z)) { p.x = x; p.z = z; }
  p.dashUntil = G.now + ms + 60;   // so lange zählen noch unterwegs befindliche Positionsmeldungen nicht
  p.moveBudget = 2;
  p.inst.near(p, { t: 'dash', id: p.id, x: p.x, z: p.z, ms });
}

// ------------------------------------------------------------------ Vorrat: Felsplatten (Erderschütterer) und Seelen (Totenbeschwörer)
// Reiner Bonus: ohne Vorrat geht jede Fertigkeit genauso. Alle sehen ihn um die Figur kreisen.
export function setStock(p, n) {
  n = Math.max(0, Math.min(stockMax(p.c), n));
  if ((p.stock || 0) === n) return;
  p.stock = n; p.stockAt = G.now;
  p.inst?.near(p, { t: 'stock', id: p.id, n });
}
export const gain = (p, n = 1) => { setStock(p, (p.stock || 0) + n); p.stockAt = G.now; };
export function hurtStock(p) {   // jeder eingesteckte Treffer wird zur Felsplatte
  if (pathOf(p.c)?.stock?.k !== 'platten' || p.stockHurt > G.now) return;
  p.stockHurt = G.now + 600;
  gain(p);
}
export function stockTick(p, now) {   // nach dem Kampf bröckelt der Vorrat langsam ab
  if (p.stock && p.combatUntil + 6000 < now && p.stockAt + 1500 < now) setStock(p, p.stock - 1);
}

// Zustände auf dem Ziel. Der Spieler bekommt sie gemeldet, damit seine Leiste reagieren kann.
const tell = (p, m, k, n, ms) => p.send({ t: 'mk', id: m.id, k, n, ms: Math.round(ms) });
const dotOf = (p, m, tag) => m.dots.find((x) => x.src === p && x.tag === tag);
const markOf = (p, m, k) => m.marks?.find((x) => x.src === p && x.k === k && x.until > G.now);
const stacksOf = (p, m, k) => dotOf(p, m, k)?.n || markOf(p, m, k)?.n || 0;
function has(p, m, k) {
  const now = G.now;
  if (k === 'low') return m.hp < m.maxHp * 0.35;
  if (k === 'full') return m.hp > m.maxHp * 0.9;
  if (k === 'schild') return p.shield > 0;
  if (k === 'kalt') return m.slowUntil > now;
  if (k === 'starr') return m.stunUntil > now || m.starrUntil > now;
  return stacksOf(p, m, k) > 0;
}
function addMark(p, m, M) {
  let x = markOf(p, m, M.k);
  if (!x) { x = { src: p, k: M.k, n: 0 }; m.marks = [...(m.marks || []).filter((y) => y.until > G.now), x]; }
  x.n = Math.min(M.max || 1, x.n + 1); x.until = G.now + M.dur * 1000; x.vuln = M.vuln || 0;
  tell(p, m, M.k, x.n, M.dur * 1000);
}
export const vulnOf = (p, m) => (m.marks || []).reduce((a, x) => a + (x.src === p && x.until > G.now ? x.vuln || 0 : 0), 0);
// Betäuben und Einfrieren wirken nicht auf Bosse, zählen dort aber für Fertigkeiten, die darauf aufbauen
function stiff(p, m, s, ice) {
  const ms = s * 1000;
  if (!m.def.boss && !m.def.static) {
    m.stunUntil = Math.max(m.stunUntil || 0, G.now + ms);
    if (ice) m.inst.near(m, { t: 'fx', fx: 'frozen', id: m.id, ms });
  }
  m.starrUntil = Math.max(m.starrUntil || 0, G.now + ms);
  tell(p, m, 'starr', 1, ms);
}
function chill(p, m, slow, dur) {
  m.slowUntil = G.now + dur * 1000; m.slowF = 1 - slow;
  tell(p, m, 'kalt', 1, dur * 1000);
}
function addDot(p, d, m, n = 1) {
  const now = G.now, k = 'weg:' + d.tag, base = d.magic ? p.s.matk : p.s.atk;
  const one = Math.max(1, Math.round(mitigate(base * d.dot * scale(p, d, base), m.defv * (d.magic ? 0.5 : 1))));
  let D = dotOf(p, m, d.tag);
  if (!D) { D = { src: p, k, tag: d.tag, n: 0, one: 0, next: now + 1000 }; m.dots.push(D); }
  D.n = Math.max(D.n, Math.min(d.stacks || 1, D.n + n));
  D.one = Math.max(D.one, one); D.dmg = D.one * D.n;
  D.dur = d.dotDur; D.until = now + d.dotDur * 1000;
  D.leech = d.dotLeech; D.spread = d.spread; D.drain = d.dotDrain; D.skill = d.id; D.cap = d.stacks || 1;
  tell(p, m, d.tag, D.n, d.dotDur * 1000);
}
// Welkfluch: beim Tod springt er über und die Seele geht an den Totenbeschwörer (aus killMob)
export function spreadDots(mob) {
  for (const D of mob.dots || []) {
    if (!D.spread || D.src.inst !== mob.inst) continue;
    gain(D.src);
    mob.inst.near(mob, { t: 'fx', fx: 'fluch', id: D.src.id, x: mob.x, z: mob.z, r: D.spread });
    for (const m of mob.inst.mobsNear(mob.x, mob.z, D.spread)) {
      if (m === mob || m.dead) continue;
      m.dots = m.dots.filter((x) => !(x.src === D.src && x.k === D.k && x.n < D.n));
      if (!dotOf(D.src, m, D.tag)) m.dots.push({ ...D, next: G.now + 1000, until: G.now + D.dur * 1000 });
      tell(D.src, m, D.tag, D.n, D.dur * 1000);
    }
  }
}

// Ein Treffer mit allen Zusätzen
function hit(p, d, m, mult, o = {}) {
  if (m.dead) return 0;
  const base = d.magic ? p.s.matk : p.s.atk;
  mult *= scale(p, d, base);
  if (d.taunt) taunt(m, p, d.taunt);
  let bonus = 0;
  for (const [k, v] of Object.entries(d.vs || {})) if (has(p, m, k)) bonus += v;
  if (d.eat && !o.side2) {
    const n = stacksOf(p, m, d.eat);
    if (n) {
      bonus += n * d.eatX;
      const D = dotOf(p, m, d.eat);
      if (D) m.dots = m.dots.filter((x) => x !== D);
      else m.marks = m.marks.filter((x) => x.src !== p || x.k !== d.eat);
      tell(p, m, d.eat, 0, 0);
    }
  }
  mult *= 1 + bonus;
  if (d.far) mult *= 1 + d.far * Math.min(1, Math.max(0, dist(p, m) - 3) / 10);
  const r = (d.magic ? magicDamage : physDamage)(p, m, mult);
  if (!r.crit && !r.miss && d.critAdd && rnd() * 100 < d.critAdd) { r.crit = true; r.d *= p.s.critDmg || 1.8; }
  damageMob(p, m, r.d, { crit: r.crit, miss: r.miss, skill: d.id, threat: d.threat || 1, big: !o.side && (d.ult || bonus >= 0.6) ? 1 : 0, side: o.side });
  if (r.miss) return 0;
  if (r.crit) procKit(p, 'crit');
  if (d.leech) p.hp = Math.min(p.s.maxHp, p.hp + r.d * d.leech / 100);
  if (m.dead) {
    if (d.reset && !o.side) { p.cd[d.id] = 0; p.send({ t: 'bereit', k: d.id, ms: 0 }); }
    return r.d;
  }
  if (d.slow) chill(p, m, d.slow, d.slowDur || 2);
  if (d.stun && (!d.stunC || rnd() < d.stunC) && !o.side2) stiff(p, m, d.stun);
  if (d.freeze && (!d.freezeC || rnd() < d.freezeC)) stiff(p, m, d.freeze, true);
  if (d.push) push(m, p.x, p.z, d.push);
  else if (d.ult && !d.pull) push(m, o.x ?? p.x, o.z ?? p.z, 1.6);
  if (d.dot && d.tag) addDot(p, d, m, o.side ? 1 : d.addStacks || 1);
  if (d.mark) addMark(p, m, d.mark);
  return r.d;
}

// Lebende Gruppenmitglieder samt Bären (und der Spieler selbst) im Umkreis eines Punktes
const standing = (p, x, z, r) => alliesNear(p, 40).filter((q) => !q.dead && Math.hypot(q.x - x, q.z - z) <= r);
function empower(q, id, x, ms) {
  const b = q.buffs.find((o) => o.id === id && o.until > G.now);
  if (!b || b.mods.atkPct !== x) return addBuff(q, id, { atkPct: x }, ms / 1000);
  b.until = G.now + ms; q.send({ t: 'buff', k: id, ms });
}
// Licht fließt vom getroffenen Gegner zu allen, die nah bei ihm stehen; höchstens 12 % des Lebens je Einsatz
function bless(p, d, sum, spots) {
  if (!d.bless || sum <= 0) return;
  for (const q of alliesNear(p, 40)) {
    if (q.dead || q.hp >= q.s.maxHp) continue;
    const s = spots.find((m) => dist(m, q) <= d.blessR);
    if (!s) continue;
    p.inst.near(q, { t: 'fx', fx: 'segen', id: q.id, x: s.x, z: s.z });
    healPlayer(p, q, Math.min(sum * d.bless, q.s.maxHp * 0.12), d.id);
  }
}

// Gestohlenes Leben fließt vom Gegner zu den am stärksten Verletzten
function drain(p, m, v, n, id) {
  for (const q of wounded(p, n)) {
    if (q.hp >= q.s.maxHp) continue;
    p.inst.near(q, { t: 'fx', fx: 'seele', id: q.id, s: p.id, x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10 });
    healPlayer(p, q, Math.min(v * (n > 1 ? 0.6 : 1), q.s.maxHp * 0.25), id);
  }
}
export function drainDot(D, m) { if (!D.src.dead) drain(D.src, m, D.dmg * D.drain, 1, D.skill); }

// Boden, auf dem etwas weiterwirkt: Feuer, Bannkreis, Quelle
function groundZone(p, d, x, z) {
  const inst = p.inst, Z = d.zone;
  inst.near({ x, z }, { t: 'fx', fx: 'zone', k: d.look, x, z, r: Z.r, ms: Z.dur * 1000 });
  // Kampfzone: solange jemand aus der Gruppe darin steht, schlägt er härter zu (jede halbe Sekunde aufgefrischt)
  if (Z.power) for (let k = 0; k < Z.dur * 2; k++) inst.later(k * 500, () => { if (p.inst === inst) for (const q of standing(p, x, z, Z.r + 0.3)) if (q.kind === 'p') empower(q, d.id, Z.power, 900); });
  for (let k = 1; k <= Z.dur; k++) inst.later(k * 1000, () => {
    if (p.inst !== inst) return;
    const base = d.magic ? p.s.matk : p.s.atk, f = scale(p, d, base);
    for (const m of inst.mobsNear(x, z, Z.r)) {
      tickDamage(p, m, mitigate(base * Z.f * f, m.defv * (d.magic ? 0.5 : 1)), { skill: d.id });
      if (m.dead) continue;
      if (Z.slow) chill(p, m, Z.slow, 1.5); else if (d.slow) chill(p, m, d.slow, 1.5);
      if (d.look === 'teppich') addDot(p, { ...d, dot: 0.1, dotDur: 6, stacks: d.stacks || 3, tag: 'brand' }, m);
    }
    if (Z.heal) for (const q of standing(p, x, z, Z.r + 0.5)) if (q.hp < q.s.maxHp) healPlayer(p, q, base * Z.heal * f + p.s.heal * 0.5, d.id);
  });
}
const nearest = (inst, from, r, skip) => {
  let best = null, bd = r;
  for (const m of inst.mobs.values()) { if (m.dead || skip.has(m.id)) continue; const q = dist(m, from); if (q < bd) { bd = q; best = m; } }
  return best;
};
function splashHit(p, d, m, mult) {
  if (!d.splash) return 0;
  let sum = 0;
  const { slow, stun, reset, eat, ...rest } = d; void stun; void reset; void eat;
  const s = { ...rest, slow };
  for (const o of p.inst.mobsNear(m.x, m.z, d.splash)) if (o !== m) sum += hit(p, s, o, mult * d.splashF, { side: 1, side2: 1, x: m.x, z: m.z });
  return sum;
}
function groupHit(p, d, list, mult, x, z) {
  // Ziehen und Umhauen: je mehr getroffen werden, desto härter. Wege für viele Gegner (one) bündeln alles, wenn nur einer da steht.
  const k = list.length === 1 && d.one ? 1 + d.one : 1 + Math.min(0.4, 0.06 * Math.max(0, list.length - 1));
  const first = list.find((m) => m.id === (p.aim ?? p.target)) || list[0];
  let sum = 0;
  for (const m of list) sum += hit(p, d, m, mult * k, { x, z, side: m === first ? 0 : 1 });
  return sum;
}
// Verbündete mit der größten Wunde zuerst
const wounded = (p, n) => alliesNear(p, 18).filter((q) => !q.dead).sort((a, b) => a.hp / a.s.maxHp - b.hp / b.s.maxHp).slice(0, n);
// Wen schützt der Knochenpanzer? Das gewählte Ziel, sonst den, auf den die meisten Gegner losgehen, sonst den Schwächsten
function shieldFor(p) {
  const list = alliesNear(p, 18).filter((q) => !q.dead), pick = list.find((q) => q.id === p.ally);
  if (pick) return pick;
  const n = new Map();
  for (const m of p.inst.mobs.values()) if (!m.dead && m.threat.size) { const id = m.tauntUntil > G.now ? m.tauntBy : m.focus; n.set(id, (n.get(id) || 0) + (m.def.boss ? 5 : 1)); }
  return list.sort((a, b) => (n.get(b.id) || 0) - (n.get(a.id) || 0) || a.hp / a.s.maxHp - b.hp / b.s.maxHp)[0];
}
function care(p, d, more = 1) {
  const base = p.s.matk, k = scale(p, d, base);
  if (d.healPct) healPlayer(p, p, p.s.maxHp * d.healPct, d.id);
  if (d.miracle) for (const q of alliesNear(p, 18)) if (!q.dead) healPlayer(p, q, q.s.maxHp * d.miracle, d.id);
  if (d.wardAll) for (const q of alliesNear(p, 18)) if (!q.dead) ward(q, d.wardAll * kitMul(p.c.skills[d.id]), 0.4);
  if (d.wardOne) {
    const q = shieldFor(p);
    if (q) { ward(q, d.wardOne * kitMul(p.c.skills[d.id]), 0.4); p.inst.near(q, { t: 'fx', fx: 'knochen', id: q.id }); }
  }
  if (!d.care || d.hop) return;
  for (const q of wounded(p, d.careN)) {
    const v = (base * d.care * k + p.s.heal * 2) * more;
    if (q.hp < q.s.maxHp) healPlayer(p, q, v, d.id);
    if (d.careWard) ward(q, d.careWard);
    if (d.regen) for (let s = 1; s <= 4; s++) p.inst.later(s * 1000, () => { if (!q.dead && q.inst === p.inst && q.hp < q.s.maxHp) healPlayer(p, q, v * d.regen / 4, d.id); });
  }
}

// ------------------------------------------------------------------ Leben nehmen und geben (Lebensentzug des Totenbeschwörers)
// Erster Druck: jeder Zug sammelt Leben in p.leben. Zweiter Druck: alles strömt in die Gruppe. Wer nicht drückt, gibt am Ende gut die Hälfte.
const SOLO = 0.03;   // ohne Gegner kostet jeder Zug so viel eigenes Leben
function takeLife(p, d, boost) {
  const inst = p.inst, W = d.waves, end = hitAt(d) + (W - 1) * d.waveMs, L = p.leben = { d, v: 0, n: 0, boost, until: G.now + end + d.hold };
  p.gcdUntil = G.now + end + 150;
  p.send({ t: 'leben', k: d.id, n: 0, of: W, ms: end + d.hold, gcd: end + 150 });
  for (let w = 0; w < W; w++) inst.later(hitAt(d) + w * d.waveMs, () => {
    if (p.leben !== L || p.inst !== inst || p.dead) return;
    const list = inst.mobsNear(p.x, p.z, d.radius), base = p.s.matk;
    if (list.length) groupHit(p, d, list, d.dmg * boost, p.x, p.z);
    else if (p.hp > p.s.maxHp * 0.3) { p.hp -= p.s.maxHp * SOLO; p.dirtyMe = true; }
    L.v += (base * d.take * scale(p, d, base) + p.s.heal * 0.35) * boost * (1 + 0.25 * Math.min(4, Math.max(0, list.length - 1)));
    L.n++;
    inst.near(p, { t: 'fx', fx: 'sog', id: p.id, to: list.slice(0, 10).map((m) => m.id), n: L.n, of: W, ms: d.waveMs });
    p.send({ t: 'leben', k: d.id, n: L.n, of: W, ms: L.until - G.now });
  });
  inst.later(end + d.hold, () => { if (p.leben !== L) return; if (p.inst === inst) giveLife(p, 0.6); else dropLife(p); });   // inzwischen weg (Portal, abgemeldet): verfallen
}
export function giveLife(p, part = 1) {
  const L = p.leben;
  if (!L || p.dead || !p.inst || !L.n) return false;
  const n = p.stock || 0, v = L.v * part * (1 + n * L.d.spend.care), list = alliesNear(p, 18).filter((q) => !q.dead);
  dropLife(p); setStock(p, 0);
  p.gcdUntil = G.now + 450; p.combatUntil = Math.max(p.combatUntil, p.target ? G.now + 6000 : 0);
  p.inst.near(p, { t: 'fx', fx: 'geben', id: p.id, to: list.map((q) => q.id), n });
  p.inst.later(320, () => {
    for (const q of list) {
      if (q.dead || q.inst !== p.inst) continue;
      const over = v - (q.s.maxHp - q.hp);
      if (q.hp < q.s.maxHp) healPlayer(p, q, v, L.d.id);
      if (over > 0) ward(q, Math.min(0.08, over / q.s.maxHp), 0.3);
    }
  });
  return true;
}
export function dropLife(p) { if (p.leben) { p.leben = null; p.send({ t: 'leben', k: '', ms: 0 }); } }

// ------------------------------------------------------------------ Von einem zum nächsten: Schildwurf, Wirbelkick, Heilende Welle
function hopLine(p, d, target) {
  const H = d.hop, inst = p.inst, seen = new Set(), out = [];
  const next = (from, r) => { const m = nearest(inst, from, r, seen); if (m) seen.add(m.id); return m; };
  if (target && !target.dead) seen.add(target.id); else target = null;
  if (H.do === 'welle') {   // Freund, Feind, Freund …; ohne Verletzte wenigstens über den Priester selbst
    let q = wounded(p, H.n).filter((a) => a.hp < a.s.maxHp);
    if (!q.length) q = [p];
    let m = target || next(p, H.r);
    for (let k = 0; k < Math.max(q.length, H.n); k++) { if (q[k]) out.push(q[k]); if (m) { out.push(m); m = next(m, H.r); } }
    return out;
  }
  for (let m = target || next(p, d.range); m && out.length < H.n; m = next(m, H.r)) out.push(m);
  if (H.do === 'kick' && out.length === 1) out.push(out[0]);   // allein: zwei Tritte auf der Stelle, damit er nie durch einen Boss hindurch in Gefahr gerät
  return out;
}
function hop(p, d, target, mult) {
  const inst = p.inst, H = d.hop, list = hopLine(p, d, target), foes = list.filter((e) => e.kind === 'm').length;
  if (!list.length) return;
  const alone = foes === 1 ? 1 : 1 + Math.min(0.4, 0.06 * (foes - 1));
  inst.near(p, { t: 'fx', fx: 'hop', id: p.id, k: d.id, to: list.map((e) => e.id), ms: H.ms });
  let n = 0;
  list.forEach((e, i) => inst.later((i + (H.do === 'kick' ? 0 : 1)) * H.ms, () => {
    if (p.inst !== inst || p.dead || e.dead) return;
    if (e.kind !== 'm') {
      const base = p.s.matk, v = base * d.care * scale(p, d, base) + p.s.heal * 2;
      if (e.hp < e.s.maxHp) healPlayer(p, e, v, d.id);
      if (d.regen) for (let s = 1; s <= 4; s++) inst.later(s * 1000, () => { if (!e.dead && e.inst === inst && e.hp < e.s.maxHp) healPlayer(p, e, v * d.regen / 4, d.id); });
      return;
    }
    if (H.do === 'kick') { const l = dist(p, e) - 1 - e.radius; if (l > 0.3) dashTo(p, Math.atan2(e.x - p.x, e.z - p.z), l, H.ms - 20); }
    hit(p, d, e, mult * alone, { side: i ? 1 : 0 }); n++;
  }));
  inst.later((list.length + 1) * H.ms, () => {
    if (p.inst !== inst || p.dead) return;
    if (H.ward && n) ward(p, H.ward * n);   // der Schild ist zurück
    const e = list[0];
    if (H.do === 'kick' && foes > 1 && !e.dead && dist(p, e) > 1.5 + e.radius) dashTo(p, Math.atan2(e.x - p.x, e.z - p.z), dist(p, e) - 1 - e.radius, H.ms);
  });
}

// ------------------------------------------------------------------ Einsatz
export function execKit(p, d, target, x, z) {
  const inst = p.inst, now = G.now;
  const boost = empowered(p, d.id) ? 1.35 : 1;
  if (boost > 1) p.empower = null;
  p.mp = Math.max(0, p.mp - p.s.maxMp * d.mp);
  const cd = Math.round(d.cd * 1000 * p.s.cdMul);
  p.cd[d.id] = now + cd;
  p.aim = target?.id;   // Hauptziel, auch wenn kein normaler Angriff läuft
  p.gcdUntil = now + Math.max(GCD * 1000, hitAt(d) + 120);   // eine ausgeholte Fertigkeit erst zu Ende schlagen
  if (d.type !== 'self') p.combatUntil = target ? now + 6000 : p.combatUntil;
  p.send({ t: 'cd', k: d.id, ms: cd });
  if (p.s.auto < 1) {   // Zauberklassen: Eigenart und Mana kommen aus den Fertigkeiten, nicht aus normalen Treffern
    p.mp = Math.min(p.s.maxMp, p.mp + p.s.maxMp * 0.016);
    procKit(p, 'cast');
  }
  if (target) { x ??= target.x; z ??= target.z; }
  const ang = Math.atan2((x ?? p.x + Math.sin(p.f)) - p.x, (z ?? p.z + Math.cos(p.f)) - p.z);
  inst.near(p, { t: 'sk', s: p.id, k: d.id, v: pathCode(p.c), d: target?.id, x, z, b: boost > 1 ? 1 : undefined });
  let mult = d.dmg * boost;
  if (d.dump) { const spent = Math.floor(p.mp * d.dump); p.mp -= spent; mult += spent * d.dumpF; }
  if (d.dmg && p.charge?.until > now) { mult *= 1 + p.charge.x; p.charge = null; p.send({ t: 'charge', ms: 0 }); }
  if (d.ward) ward(p, d.ward);
  let more = 1;
  if (d.spend && !d.take) {   // Vorrat entladen
    const n = p.stock || 0, S = d.spend;
    if (n) {
      mult *= 1 + n * (S.dmg || 0); more += n * (S.care || 0);
      if (S.heal) healPlayer(p, p, p.s.maxHp * S.heal * n, d.id);
      setStock(p, Math.min(n, S.keep || 0));
    }
  }
  if (d.gain) gain(p, d.gain);
  care(p, d, more);
  if (d.bear) bearDo(p, d, target, boost);
  if (d.share) for (const q of wounded(p, 1)) if (q.hp < q.s.maxHp) healPlayer(p, q, q.s.maxHp * d.share, d.id);
  p.dirtyMe = true;
  const ok = () => p.inst === inst && !p.dead;

  switch (d.type) {
    case 'self':
      if (d.charge) { p.charge = { x: d.charge * kitMul(p.c.skills[d.id]), until: now + 8000 }; p.send({ t: 'charge', ms: 8000 }); }
      if (d.buff) { addBuff(p, d.id, { aspd: d.buff.aspd || 0, crit: d.buff.crit || 0, atkPct: (d.buff.atkPct || 0) * (d.buff.ranked ? kitMul(p.c.skills[d.id]) : 1) }, d.buff.dur); p.buffs.at(-1).kit = d; }
      break;
    case 'dash': {
      const far = Math.max(0, dist(p, target) - 1.1 - target.radius);
      const at = d.at || 190;
      if (far > 0.3) dashTo(p, ang, far, at - 20);
      inst.later(at, () => {
        if (target.dead || target.inst !== inst || !ok()) return;
        hit(p, d, target, mult); splashHit(p, d, target, mult);
      });
      break;
    }
    case 'melee':
      for (let k = 0; k < (d.hits || 1); k++) inst.later((d.at || 170) + k * (d.hitMs || 150), () => {
        if (target.inst !== inst || !ok()) return;
        if (!target.dead) hit(p, d, target, mult);
        const S = !d.splash && p.s.auto < 1 && p.buffs.find((b) => b.kit?.buff.autoSplash)?.kit.buff;   // Kampfpriester: auch Fertigkeiten zersplittern
        splashHit(p, S ? { ...d, splash: S.autoSplash, splashF: S.autoSplashF } : d, target, mult);
      });
      break;
    case 'target':
      if (!target) break;   // Lebensstrahl ohne Gegner: nur Heilung
      for (let h = 0; h < (d.hits || 1); h++) inst.later(hitAt(d) + (d.proj ? Math.round(dist(p, target) / 22 * 1000) : 0) + h * (d.hitMs || 130), () => {
        if (target.inst !== inst || !ok()) return;
        const sealed = d.sealWard && stacksOf(p, target, d.eat) >= d.sealN;
        let sum = target.dead ? 0 : hit(p, d, target, mult);
        sum += splashHit(p, d, target, mult);
        if (d.chain) {
          const seen = new Set([target.id]);
          const { eat, ...c } = d; void eat;
          let from = target, f = d.chainF;
          for (let k = 0; k < d.chain; k++) {
            const m = nearest(inst, from, 7, seen);
            if (!m) break;
            seen.add(m.id);
            inst.near(p, { t: 'fx', fx: 'chain', a: from.id, b: m.id, k: d.id });
            sum += hit(p, c, m, mult * f, { side: 1 });
            from = m; f *= 0.9;
          }
        }
        if (d.drain && sum) drain(p, target, sum * d.drain, d.drainN || 1, d.id);
        bless(p, d, sum, [target]);
        if (sealed) for (const q of standing(p, p.x, p.z, 18)) { ward(q, d.sealWard * kitMul(p.c.skills[d.id])); inst.near(q, { t: 'fx', fx: 'siegelschild', id: q.id }); }
      });
      break;
    case 'hop': inst.later(hitAt(d), () => { if (ok()) hop(p, d, target, mult); }); break;
    case 'aoeSelf': {
      if (d.take) { takeLife(p, d, boost); break; }
      const px = p.x, pz = p.z;
      const first = d.at || 130;
      for (let w = 0; w < (d.waves || 1); w++) inst.later(first + w * (d.waveMs || 400), () => {
        if (!ok()) return;
        const cx = p.x, cz = p.z;
        if (d.pull && w) for (const m of inst.mobsNear(cx, cz, d.pull)) push(m, cx, cz, -d.pull);
        groupHit(p, d, inst.mobsNear(cx, cz, d.radius), mult, cx, cz);
        if (w === 0 && d.zone) groundZone(p, d, px, pz);
      });
      if (d.pull) for (const m of inst.mobsNear(p.x, p.z, d.pull)) push(m, p.x, p.z, -d.pull);
      break;
    }
    case 'ground':
      for (let w = 0; w < (d.waves || 1); w++) inst.later(hitAt(d) + w * (d.waveMs || 400), () => {
        if (!ok()) return;
        const sum = groupHit(p, d, inst.mobsNear(x, z, d.radius), mult, x, z);
        if (d.tide && sum) for (const q of alliesNear(p, 24)) if (!q.dead && q.hp < q.s.maxHp) { inst.near(q, { t: 'fx', fx: 'seele', id: q.id, x, z }); healPlayer(p, q, q.s.maxHp * d.tide, d.id); }
        if (w === 0 && d.zone) groundZone(p, d, x, z);
        if (d.blessAll) for (const q of standing(p, x, z, d.radius + 0.5)) { inst.near(q, { t: 'fx', fx: 'segen', id: q.id, x, z }); if (q.hp < q.s.maxHp) healPlayer(p, q, q.s.maxHp * d.blessAll, d.id); }
      });
      break;
    case 'burst':   // alles mit dem passenden Zustand im Umkreis platzt
      inst.later(hitAt(d), () => {
        if (!ok()) return;
        const list = inst.mobsNear(p.x, p.z, d.range).filter((m) => stacksOf(p, m, d.eat));
        for (const m of list) {
          inst.near(m, { t: 'fx', fx: d.look, x: m.x, z: m.z, r: 1.4 + stacksOf(p, m, d.eat) * 0.35 });
          const [mx, mz] = [m.x, m.z];
          hit(p, d, m, mult, { side: m.id === (p.aim ?? p.target) ? 0 : 1 });
          if (d.splash) for (const o of inst.mobsNear(mx, mz, d.splash)) if (o !== m) hit(p, d, o, mult * d.splashF, { side: 1, side2: 1 });
        }
        if (!list.length && target && !target.dead) hit(p, d, target, mult);
      });
      break;
    case 'cone': case 'line': {
      const n = d.waves || 1, back = d.type === 'line' && n > 1;   // Klingenwurf fliegt von einem festen Punkt aus, der Flammenwerfer geht mit
      const sx = p.x, sz = p.z;
      for (let w = 0; w < n; w++) inst.later((d.at || 140) + w * (d.waveMs || 300), () => {
        if (!ok()) return;
        const ox = back ? sx : p.x, oz = back ? sz : p.z;
        const a0 = w && !back && target && !target.dead ? Math.atan2(target.x - p.x, target.z - p.z) : w && !back ? p.f : ang;
        let list = [];
        for (const m of inst.mobs.values()) {
          if (m.dead) continue;
          const dx = m.x - ox, dz = m.z - oz, l = Math.hypot(dx, dz);
          if (l > d.range + m.radius) continue;
          if (d.type === 'line') {
            const along = dx * Math.sin(a0) + dz * Math.cos(a0), side = Math.abs(dx * Math.cos(a0) - dz * Math.sin(a0));
            if (along > -0.6 && side <= d.width / 2 + m.radius) list.push([l, m]);
          } else {
            let a = Math.abs(Math.atan2(dx, dz) - a0); if (a > Math.PI) a = 2 * Math.PI - a;
            if (l < 1.2 + m.radius || a <= d.arc + Math.atan2(m.radius, l)) list.push([l, m]);
          }
        }
        list = list.sort((a, b) => a[0] - b[0]).slice(0, d.pick || 40).map((e) => e[1]);
        bless(p, d, groupHit(p, d, list, mult, ox, oz), list);
      });
      break;
    }
  }
}

// Verstärkte normale Angriffe (Sturmrausch, Federleicht, Heiliger Zorn …). r = { d, crit, miss }
export function stanceHit(p, m, r) {
  if (r.miss) return r;
  if (p.c.build && p.s.auto === 1) p.mp = Math.min(p.s.maxMp, p.mp + p.s.maxMp * 0.012);   // normale Treffer bringen etwas Mana zurück
  procKit(p, r.crit && PATHS[p.c.build?.path]?.proc.on === 'crit' ? 'crit' : 'auto');
  const on = p.buffs.filter((b) => b.kit);
  if (!on.length) return r;
  const inst = p.inst;
  let v = r.d, big, twice = 0, area = 0, areaF = 0, leech = 0;
  for (const { kit: d } of on) {
    const B = d.buff, f = kitMul(p.c.skills[d.id]);
    v *= (B.bonus ? 1 + B.bonus * f : 1);
    // Haltungen leben von den normalen Schlägen: die Werte des Wegs zählen hier mit
    if (B.aspd || B.bonus) v *= Math.min(1.9, scale(p, d, d.magic ? p.s.matk : p.s.atk) / f);
    twice = Math.max(twice, B.twice || 0); leech += B.leech || 0;
    if (B.autoSplash) { area = Math.max(area, B.autoSplash); areaF = Math.max(areaF, B.autoSplashF * f); }
    if (B.every) {
      p.autoN = (p.autoN || 0) + 1;
      if (p.autoN % B.every === 0) { v *= B.everyF; big = 1; if (B.stun) stiff(p, m, B.stun); inst.near(m, { t: 'fx', fx: 'nerv', id: m.id, x: m.x, z: m.z }); }
    }
  }
  if (twice && rnd() < twice) inst.later(90, () => { if (!m.dead && p.inst === inst) damageMob(p, m, v * 0.9, { crit: r.crit, skill: on[0].id, side: 1 }); });
  if (area) for (const o of inst.mobsNear(m.x, m.z, area)) if (o !== m) damageMob(p, o, v * areaF, { skill: on[0].id, side: 1 });
  if (leech) p.hp = Math.min(p.s.maxHp, p.hp + v * leech / 100);
  return { ...r, d: v, big };
}
// Schadensminderung und Dornen aus laufenden Weg-Fertigkeiten
const stockGuard = (p) => (p.stock || 0) * (pathOf(p.c)?.stock?.guard || 0);
export const guardOf = (p) => Math.min(0.6, stockGuard(p) + p.buffs.reduce((a, b) => a + (b.kit?.buff.guard || 0), 0));
export const thornsOf = (p) => p.buffs.reduce((a, b) => a + (b.kit?.buff.thorns || 0), 0) + (p.stock ? p.stock * pathPick(p.c).reduce((a, o) => a + (o.thorns || 0), 0) : 0);
export { kitDef };
