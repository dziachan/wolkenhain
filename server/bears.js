// Brumm, der Bär des Bärenhüters: läuft mit, steckt für seinen Hüter ein und gehorcht dessen Fertigkeiten.
// Er ist kein Spieler und kein Monster (kind 'b'), steht aber in den Bedrohungslisten der Monster; inst.who(id) findet beide.
import { G } from './game.js';
import { nextId } from './entities.js';
import { mitigate } from '../shared/formulas.js';
import { PATHS, pathOf, pathPick, kitMul } from '../shared/data/paths.js';
import { PLAYER_SPEED, ST_COMBAT, ST_DEAD } from '../shared/constants.js';
import { damageMob, healPlayer, taunt, addThreat } from './combat.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const HP = 1.55, DEF = 1.7, HIT = 0.38, EVERY = 1500, REST = 25000;   // Leben und Verteidigung gemessen am Hüter, Wucht eines Hiebs
const THREAT = 9;   // er schlägt schwach, macht aber viel Ärger

export const wantsBear = (p) => !p.dead && !p.c.riding && !!pathOf(p.c)?.bear;
const pet = (p) => Object.assign({ hp: 1, dmg: 1, cleave: 0.45, thorns: 0, bond: 0, feed: 0 }, ...pathPick(p.c).map((o) => o.pet || {}));

export class Bear {
  constructor(p) {
    this.id = nextId();
    this.kind = 'b';
    this.owner = p;
    this.name = 'Brumm';
    this.radius = 0.8;
    this.version = 1;
    this.buffs = [];
    this.shield = 0;
    this.f = p.f; this.x = p.x; this.z = p.z;
    this.nextAttack = this.guardUntil = this.urUntil = this.regenAt = this.thinkAt = 0;
    this.path = null; this.pathAt = 0;
    this.sync();
    this.hp = this.s.maxHp;
  }
  // Werte aus denen des Hüters: seine Ausrüstung stärkt auch den Bären
  sync() {
    const o = this.owner.s, T = this.pet = pet(this.owner), old = this.s?.maxHp;
    if (this.from === o && this.key === JSON.stringify(T)) return;
    this.from = o; this.key = JSON.stringify(T);
    this.s = { maxHp: Math.round(o.maxHp * HP * T.hp), def: o.def * DEF, dmgTaken: 0, dex: 0, fx: {} };
    if (old && old !== this.s.maxHp) { this.hp = this.hp / old * this.s.maxHp; this.version++; }
  }
  get level() { return this.owner.level; }
  get ur() { return this.urUntil > G.now; }
  state_bits() { return (this.dead ? ST_DEAD : 0) | (this.owner.combatUntil > G.now ? ST_COMBAT : 0); }
  full() {
    return { id: this.id, k: 'b', own: this.owner.id, name: this.name, von: this.owner.name, lvl: this.level, x: this.x, z: this.z, f: this.f,
      hp: Math.round(this.hp), mhp: this.s.maxHp, st: this.state_bits(), v: this.version, pt: this.owner.party ? this.owner.party.id : 0, ur: this.ur ? this.urUntil - G.now : 0 };
  }
}
export const bearOf = (p) => (p.bear?.inst && p.bear.inst === p.inst ? p.bear : null);
// Ein Hieb des Bären: Schaden zählt für den Hüter, der Ärger geht an den Bären
export function bearHit(b, m, mult, skill, side = 0) {
  const p = b.owner, P = PATHS.baer, base = p.s.atk;
  const scale = (1 + Object.entries(P.sc).reduce((a, [k, v]) => a + (p.s[k] || 0) * v, 0) / Math.max(1, base)) * kitMul(p.c.skills[skill === 'baer' ? 'baer1' : skill]);
  const crit = Math.random() * 100 < p.s.crit;
  let d = base * mult * scale * b.pet.dmg * (b.ur ? b.urX : 1) * (0.9 + Math.random() * 0.2);
  if (crit) d *= p.s.critDmg || 1.8;
  damageMob(p, m, mitigate(d, m.defv), { by: b, crit, skill, side, proc: 1, threat: THREAT });
}
// Auftrag aus einer Fertigkeit des Hüters; gibt einen Fehlertext zurück, wenn der Bär gerade nicht kann
export function bearFail(p, B) {
  const b = p.bear;
  if (!b?.inst) return 'Brumm ist nicht bei dir';
  if (b.dead && B.do === 'ruf') return 'Brumm erholt sich noch';
  return null;
}
const say = (b, fx, o = {}) => b.inst.near(b, { t: 'fx', fx, id: b.id, x: b.x, z: b.z, ...o });
function wake(b, frac) {
  const p = b.owner;
  b.dead = false; b.hp = b.s.maxHp * frac; b.shield = 0; b.buffs = []; b.version++;
  [b.x, b.z] = beside(b, p); b.path = null;
  say(b, 'baerda');
}
function guard(b, x, dur) { if (b.guardUntil > G.now && b.guardX > x) return; b.guardX = x; b.guardUntil = G.now + dur * 1000; }

export function bearDo(p, d, target, mult) {
  const b = bearOf(p), B = d.bear;
  if (!b) return;
  const inst = b.inst, k = mult || 1;
  if (B.do === 'fass') {
    if (b.dead || !target || target.dead) return;
    b.aim = target.id; b.aimUntil = G.now + 8000;
    const a = Math.atan2(target.x - b.x, target.z - b.z), r = target.radius + 1.1, len = Math.max(0, dist(b, target) - r);
    const x = target.x - Math.sin(a) * r, z = target.z - Math.cos(a) * r, spot = len > 0.4 && inst.map.walkable(x, z);
    b.f = a; b.busy = G.now + 380;
    say(b, 'baersprung', { x: spot ? x : b.x, z: spot ? z : b.z, ms: 340 });
    if (spot) { b.x = x; b.z = z; }
    inst.later(340, () => {
      if (b.dead || b.inst !== inst || target.dead) return;
      taunt(target, b, B.taunt);
      if (!target.def.boss && !target.def.static) target.stunUntil = Math.max(target.stunUntil || 0, G.now + B.stun * 1000);
      bearHit(b, target, B.dmg * k, d.id);
    });
  } else if (B.do === 'ruf') {
    guard(b, B.guard, B.dur); b.busy = G.now + 700;
    say(b, 'baerruf', { r: B.r });
    for (const m of inst.mobsNear(b.x, b.z, B.r)) if (m.threat.size || dist(m, b) < 5) taunt(m, b, B.taunt);
  } else if (B.do === 'honig') {
    if (b.dead) b.backAt -= 10000;
    else {
      healPlayer(p, b, b.s.maxHp * B.heal * kitMul(p.c.skills[d.id]), d.id);
      wardOn(b, B.ward);
    }
  } else if (B.do === 'pranke') {
    if (b.dead) return;
    b.f = target ? Math.atan2(target.x - b.x, target.z - b.z) : b.f; b.busy = G.now + 400;
    say(b, 'baerpranke', { r: B.r });
    inst.later(160, () => { if (!b.dead && b.inst === inst) for (const [i, m] of inst.mobsNear(b.x, b.z, B.r * (b.ur ? 1.3 : 1)).entries()) bearHit(b, m, B.dmg * k, d.id, i ? 1 : 0); });
  } else if (B.do === 'ur') {
    if (b.dead) wake(b, 0.5); else healPlayer(p, b, b.s.maxHp * B.heal, d.id);
    b.urX = B.x; b.urUntil = G.now + B.dur * 1000; guard(b, B.guard, B.dur); b.busy = G.now + 900;
    say(b, 'urbaer', { ms: B.dur * 1000, r: B.r });
    inst.later(520, () => {
      if (b.dead || b.inst !== inst) return;
      for (const [i, m] of inst.mobsNear(b.x, b.z, B.r).entries()) {
        taunt(m, b, B.taunt);
        if (!m.def.boss && !m.def.static) m.stunUntil = Math.max(m.stunUntil || 0, G.now + B.stun * 1000);
        bearHit(b, m, B.dmg / B.x, d.id, i ? 1 : 0);
      }
    });
  }
}
function wardOn(b, frac) {
  b.shield = Math.min(b.s.maxHp * 0.35, (b.shield || 0) + b.s.maxHp * frac);
  b.buffs = [{ id: 'ward', until: G.now + 8000, mods: {}, shield: true }];
}

// Treffer auf den Bären (aus damagePlayer)
export function damageBear(src, b, amount, o = {}) {
  if (b.dead || !b.inst) return;
  const p = b.owner, now = G.now;
  let d = o.raw ? amount : mitigate(amount * (0.9 + Math.random() * 0.2), b.s.def);
  if (b.guardUntil > now) d *= 1 - b.guardX;
  d = Math.max(1, Math.round(d));
  const ab = Math.min(b.shield || 0, d);
  b.shield -= ab; d -= ab;
  b.hp -= d;
  p.combatUntil = now + 6000;
  b.inst.near(b, { t: 'h', s: src.id, d: b.id, v: d, ab, hp: Math.max(0, Math.round(b.hp)), mhp: b.s.maxHp });
  if (b.pet.thorns && src.kind === 'm' && !src.dead && !o.bond) damageMob(p, src, d * b.pet.thorns + p.s.atk * 0.12, { by: b, proc: 1, skill: 'thorns', threat: THREAT });
  if (b.hp > 0) return;
  b.dead = true; b.hp = 0; b.shield = 0; b.buffs = []; b.urUntil = b.guardUntil = 0; b.moving = false;
  b.backAt = now + REST;
  for (const m of b.inst.mobs.values()) { m.threat.delete(b.id); if (m.tauntBy === b.id) m.tauntUntil = 0; }
  b.inst.near(b, { t: 'die', id: b.id }, 60);
  p.send({ t: 'note', msg: 'Brumm muss sich ausruhen! Halte dich zurück, bis er wieder da ist.', kind: 'warn' });
  p.dirtyMe = true;
}

const beside = (b, p) => {
  const map = p.inst.map;
  for (const a of [2.4, -2.4, Math.PI, 0.9, -0.9]) { const x = p.x + Math.sin(p.f + a) * 1.9, z = p.z + Math.cos(p.f + a) * 1.9; if (map.walkable(x, z)) return [x, z]; }
  return [p.x, p.z];
};
export function dropBear(b) {
  const inst = b.inst;
  if (!inst) return;
  inst.bears.delete(b.id);
  for (const m of inst.mobs.values()) { m.threat.delete(b.id); if (m.tauntBy === b.id) m.tauntUntil = 0; }
  b.inst = null; b.moving = false;
}

export function bearTick(inst, p, now, dt) {
  let b = p.bear;
  if (!wantsBear(p)) { if (b?.inst) dropBear(b); if (b && !pathOf(p.c)?.bear) p.bear = null; return; }
  if (!b) b = p.bear = new Bear(p);
  if (b.inst !== inst) {
    if (b.inst) dropBear(b);
    b.inst = inst; inst.bears.set(b.id, b);
    [b.x, b.z] = beside(b, p); b.f = p.f; b.path = null; b.aim = null; b.version++;
  }
  b.sync();
  const fight = p.combatUntil > now;
  if (b.dead) { if (now >= b.backAt - (fight ? 0 : 15000)) wake(b, 0.5); return; }
  if (b.buffs.length && b.buffs.some((o) => o.until <= now)) { if (b.buffs.some((o) => o.shield && o.until <= now)) b.shield = 0; b.buffs = b.buffs.filter((o) => o.until > now); }
  if (now >= b.regenAt) { b.regenAt = now + 1000; if (!fight) b.hp = Math.min(b.s.maxHp, b.hp + b.s.maxHp * 0.05); }
  if (now < b.busy) { b.moving = false; return; }
  // Zu weit weg oder eingeklemmt (Tore, Teleport): er steht wieder neben dir
  if (dist(b, p) > 24 || !inst.map.walkable(b.x, b.z)) { [b.x, b.z] = beside(b, p); b.path = null; b.aim = null; say(b, 'baerda'); }
  if (now >= b.thinkAt) { b.thinkAt = now + 250; b.foe = pickFoe(inst, b, p, now); }
  const m = b.foe && !b.foe.dead && b.foe.inst === inst ? b.foe : null;
  if (m) {
    const d = dist(b, m), reach = 1.5 + m.radius + (b.ur ? 0.7 : 0);
    if (d > reach) return inst.moveToward(b, m.x, m.z, PLAYER_SPEED * 1.25, dt, now);
    b.moving = false; b.f = Math.atan2(m.x - b.x, m.z - b.z);
    if (now < b.nextAttack) return;
    b.nextAttack = now + EVERY;
    inst.near(b, { t: 'atk', s: b.id, d: m.id });
    inst.later(200, () => {
      if (b.dead || b.inst !== inst || m.inst !== inst) return;
      if (!m.dead) bearHit(b, m, HIT, 'baer');
      for (const o of inst.mobsNear(m.x, m.z, 2.2)) if (o !== m) bearHit(b, o, HIT * b.pet.cleave, 'baer', 1);
    });
    return;
  }
  const [x, z] = [p.x + Math.sin(p.f + 2.4) * 1.9, p.z + Math.cos(p.f + 2.4) * 1.9], d = Math.hypot(b.x - x, b.z - z), far = dist(b, p);
  if (far > 3.4 || (b.moving && d > 0.5)) inst.moveToward(b, x, z, Math.min(PLAYER_SPEED * 1.5, PLAYER_SPEED * (0.7 + far * 0.12)), dt, now);
  else b.moving = false;
}
// Ziel: 1. was „Fass!“ befahl, 2. wer den Hüter schlägt, 3. sein Ziel, 4. wer auf den Bären losgeht, 5. wer die Gruppe schlägt
function pickFoe(inst, b, p, now) {
  const ok = (m) => m && !m.dead && dist(m, p) < 20 && !(m.cineUntil > now);
  if (b.aimUntil > now && ok(inst.mobs.get(b.aim))) return inst.mobs.get(b.aim);
  const aims = (m) => (m.tauntUntil > now ? m.tauntBy : m.focus);
  let best = null, bv = 0;
  for (const m of inst.mobs.values()) {
    if (!m.threat.size || !ok(m)) continue;
    const a = aims(m), who = a && a !== p.id && a !== b.id && p.party?.members.some((q) => q.id === a && !(pathOf(q.c)?.tank?.threat > 1) && q.c.cls !== 'krieger');
    const v = a === p.id ? 5 : m.id === (p.target ?? p.aim) ? 4 : a === b.id ? 3 : who ? 2 : 0;
    const w = v && v + 1 / (1 + dist(m, b)) + (m === b.foe ? 0.3 : 0);
    if (w > bv) { bv = w; best = m; }
  }
  const t = inst.mobs.get(p.target);
  if (!best && ok(t) && p.combatUntil > now) best = t;
  if (best && !best.threat.has(b.id)) addThreat(best, b, 1);
  return best;
}
