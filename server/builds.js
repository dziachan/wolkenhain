// Hauptskills der Pfade (shared/data/paths.js): Auswahl, automatische Wiederholung und Wirkung.
import { G, notice } from './game.js';
import { mitigate } from '../shared/formulas.js';
import { SKILLS } from '../shared/data/skills.js';
import { PATHS, MAIN, NODE_LEVELS, PATH_LEVEL, pathChangeCost, pathCode, mainDef, mainLevelMul, mainReach } from '../shared/data/paths.js';
import { moveWithCollision } from '../shared/path.js';
import { physDamage, magicDamage, damageMob, healPlayer, partyNear, addBuff } from './combat.js';

const rnd = Math.random;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const mainOf = (p, ult = false) => mainDef(pathCode(p.c), ult);
// Definition zu einer Fertigkeit; der Hauptskill hängt vom Spieler ab
export const defOf = (p, id) => (id === MAIN ? mainOf(p) : SKILLS[id]);

// ------------------------------------------------------------------ Auswahl
export function buildAction(p, m) {
  const c = p.c;
  if (p.combatUntil > G.now) return p.send({ t: 'err', msg: 'Erst nach dem Kampf möglich' });
  if (m.a === 'path') {
    const P = PATHS[m.id];
    if (!P || P.cls !== c.cls || c.level < PATH_LEVEL || c.build?.path === m.id) return;
    const cost = c.build ? pathChangeCost(c.level) : 0;
    if (c.gold < cost) return p.send({ t: 'err', msg: `Der Wechsel kostet ${cost} Gold` });
    c.gold -= cost;
    c.build = { path: m.id };
    if (!c.skills[MAIN]) c.skills[MAIN] = 1;
    // Hauptskill auf den ersten Platz, Bisheriges rückt auf einen freien
    if (!c.hotbar.some((h) => h?.s === MAIN)) {
      const old = c.hotbar[0], free = c.hotbar.findIndex((h, i) => i > 0 && !h);
      if (old && free > 0) c.hotbar[free] = old;
      c.hotbar[0] = { s: MAIN };
    }
    notice(p, `Dein Pfad: ${P.name}!`, 'class');
    p.inst.near(p, { t: 'fx', fx: 'path', id: p.id, c: P.icon.c }, 60);
  } else if (m.a === 'form' || m.a === 'mod') {
    const k = m.a, lvl = NODE_LEVELS[k === 'form' ? 2 : 3], i = m.i | 0;
    if (!c.build || c.level < lvl || (i !== 0 && i !== 1) || c.build[k] === i) return;
    c.build[k] = i;
    notice(p, `${PATHS[c.build.path][k + 's'][i].name} gewählt!`, 'class');
    p.inst.near(p, { t: 'fx', fx: 'path', id: p.id, c: PATHS[c.build.path].icon.c }, 60);
  } else if (m.a === 'auto') { c.autoMain = !!m.v; p.dirtyMe = true; return; }
  else return;
  resetMain(p);
  p.recalc();
  p.version++;
  p.dirtyMe = true;
}
export function resetMain(p) {
  p.mainN = 0; p.autoN = 0; p.ramp = null;
  p.buffs = p.buffs.filter((b) => b.id !== MAIN);
}
// Beim Stufenaufstieg: neue Ausbaustufe ansagen
export function nodeNews(p, before) {
  const c = p.c, P = PATHS[c.build?.path];
  if (!P) return;
  const hit = (l) => before < l && c.level >= l;
  if (hit(18)) notice(p, `Dein Hauptskill wächst: ${P.big.name}!`, 'class');
  if (hit(21)) notice(p, 'Entscheide dich: Welche Form soll dein Hauptskill haben? (K)', 'class');
  if (hit(25)) notice(p, 'Vertiefe deinen Hauptskill! (K)', 'class');
  if (hit(29)) notice(p, `Meisterschaft erreicht: ${P.master.name}!`, 'class');
}

// ------------------------------------------------------------------ Im Kampf
export const mainRange = (p, d, m) => mainReach(d, p.s.range) + 1 + (m?.radius || 0);

// Automatische Wiederholung: liefert true, wenn der Hauptskill den normalen Angriff ersetzt
export function autoMain(p, m, now, cast) {
  const d = p.c.skills[MAIN] ? mainOf(p) : null;
  if (!d || p.c.autoMain === false) return false;
  const ready = (p.cd[MAIN] || 0) <= now && p.gcdUntil <= now;
  const far = dist(p, m);
  if (d.type === 'stance') {
    if (ready && far <= p.s.range + 1 + m.radius) cast(p, m);
    return false;   // Haltung verstärkt die normalen Angriffe
  }
  if (far > mainRange(p, d, m)) return false;
  if (ready) { cast(p, m); return true; }
  return d.cd < 3;   // bei langen Abklingzeiten füllen normale Schläge die Pause
}

const scale = (p, d, base) => {
  const add = Object.entries(d.sc).reduce((a, [k, v]) => a + (p.s[k] || 0) * v, 0);
  return (base > 0 ? 1 + add / base : 1) * mainLevelMul(p.c.skills[MAIN]);
};
function ward(q, frac, cap = 0.3) {
  q.shield = Math.min(q.s.maxHp * cap, (q.shield || 0) + q.s.maxHp * frac);
  q.buffs = q.buffs.filter((b) => b.id !== 'ward');
  q.buffs.push({ id: 'ward', until: G.now + 6000, mods: {}, shield: true });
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

// Ein Treffer des Hauptskills mit allen Zusätzen
function hit(p, d, m, mult, o = {}) {
  if (m.dead) return 0;
  const now = G.now, base = d.magic ? p.s.matk : p.s.atk;
  mult *= scale(p, d, base);
  if (d.exec && m.hp < m.maxHp * 0.35) mult *= 1 + d.exec;
  if (d.opener && m.hp > m.maxHp * 0.9) mult *= 1 + d.opener;
  if (d.shatter && (m.slowUntil > now || m.stunUntil > now)) mult *= 1 + d.shatter;
  if (d.far) mult *= 1 + d.far * Math.min(1, Math.max(0, dist(p, m) - 3) / 10);
  if (d.ramp && !o.side) {
    if (p.ramp?.id !== m.id || p.ramp.until < now) p.ramp = { id: m.id, n: 0 };
    mult *= 1 + d.ramp * p.ramp.n;
    p.ramp.n = Math.min(d.rampMax, p.ramp.n + 1); p.ramp.until = now + 3500;
  }
  const r = (d.magic ? magicDamage : physDamage)(p, m, mult);
  // eigener Krit-Bonus des Skills
  if (!r.crit && !r.miss && d.critAdd && rnd() * 100 < d.critAdd) { r.crit = true; r.d *= p.s.critDmg || 1.8; }
  if (r.crit && d.critDmg) r.d *= 1 + d.critDmg / 1.8;
  damageMob(p, m, r.d, { crit: r.crit, miss: r.miss, skill: MAIN, threat: d.threat || 1, big: d.ult || d.dump ? 1 : 0, side: o.side });
  if (r.miss) return 0;
  if (d.leech) p.hp = Math.min(p.s.maxHp, p.hp + r.d * d.leech / 100);
  if (!m.dead) {
    if (d.slow) { m.slowUntil = now + (d.slowDur || 2) * 1000; m.slowF = 1 - d.slow; }
    if (!m.def.boss && !m.def.static) {
      if (d.stunC && rnd() < d.stunC) m.stunUntil = Math.max(m.stunUntil || 0, now + d.stun * 1000);
      if (d.freeze && rnd() < d.freeze) { m.stunUntil = Math.max(m.stunUntil || 0, now + 1500); m.inst.near(m, { t: 'fx', fx: 'frozen', id: m.id, ms: 1500 }); }
      if (d.ult) push(m, o.x ?? p.x, o.z ?? p.z, 1.6);
    }
    if (d.dot) addDot(p, d, m);
  }
  return r.d;
}
function addDot(p, d, m) {
  const now = G.now, k = 'haupt:' + d.path;
  const base = d.magic ? p.s.matk : p.s.atk;
  const one = Math.max(1, Math.round(mitigate(base * d.dot * scale(p, d, base), m.defv)));
  let D = m.dots.find((x) => x.src === p && x.k === k);
  if (!D) { D = { src: p, k, n: 0, next: now + 1000 }; m.dots.push(D); }
  D.n = Math.min(d.stacks || 1, D.n + 1);
  D.dmg = one * D.n;
  D.until = now + d.dotDur * 1000;
  D.leech = d.dotLeech; D.spread = d.spread; D.one = one; D.dur = d.dotDur;
  if (d.detonate && D.n >= d.stacks) {
    m.dots = m.dots.filter((x) => x !== D);
    m.inst.near(m, { t: 'fx', fx: 'gift', x: m.x, z: m.z, r: 2.2 });
    damageMob(p, m, one * d.stacks * d.dotDur * 0.5 * d.detonate, { skill: MAIN, big: 1 });
  }
}
// Seuche: beim Tod springt das Gift über (aus killMob)
export function spreadDots(mob) {
  for (const D of mob.dots || []) {
    if (!D.spread || !D.src.inst) continue;
    mob.inst.near(mob, { t: 'fx', fx: 'gift', x: mob.x, z: mob.z, r: D.spread });
    for (const m of mob.inst.mobsNear(mob.x, mob.z, D.spread)) {
      if (m === mob || m.dead) continue;
      m.dots = m.dots.filter((x) => !(x.src === D.src && x.k === D.k && x.n < D.n));
      if (!m.dots.some((x) => x.src === D.src && x.k === D.k)) m.dots.push({ ...D, next: G.now + 1000, until: G.now + D.dur * 1000 });
    }
  }
}

function burnZone(p, d, x, z) {
  const inst = p.inst, Z = d.zone;
  inst.near({ x, z }, { t: 'fx', fx: 'brand', x, z, r: Z.r, ms: Z.dur * 1000 });
  for (let k = 1; k <= Z.dur; k++) inst.later(k * 1000, () => {
    if (p.inst !== inst) return;
    const base = d.magic ? p.s.matk : p.s.atk;
    for (const m of inst.mobsNear(x, z, Z.r)) damageMob(p, m, mitigate(base * Z.f * scale(p, d, base), m.defv), { skill: MAIN, dot: 1 });
  });
}
const nearest = (inst, from, r, skip) => {
  let best = null, bd = r;
  for (const m of inst.mobs.values()) { if (m.dead || skip.has(m.id)) continue; const q = dist(m, from); if (q < bd) { bd = q; best = m; } }
  return best;
};
function splashHit(p, d, m, mult) {
  if (!d.splash) return;
  for (const o of p.inst.mobsNear(m.x, m.z, d.splash)) if (o !== m) hit(p, d, o, mult * d.splashF, { side: 1, x: m.x, z: m.z });
}
function groupHit(p, d, list, mult, x, z) {
  // Ziehen und Umhauen: je mehr getroffen werden, desto härter
  const k = 1 + Math.min(d.crowd ? 0.9 : 0.4, (0.06 + (d.crowd || 0)) * Math.max(0, list.length - 1));
  const first = list.find((m) => m.id === p.target) || list[0];
  for (const m of list) hit(p, d, m, mult * k, { x, z, side: m === first ? 0 : 1 });
}
// Verbündete mit der größten Wunde zuerst
const wounded = (p, n) => partyNear(p, 16).filter((q) => !q.dead).sort((a, b) => a.hp / a.s.maxHp - b.hp / b.s.maxHp).slice(0, n);
function care(p, d) {
  const base = p.s.matk, k = scale(p, d, base);
  if (d.miracle) for (const q of partyNear(p, 18)) if (!q.dead) healPlayer(p, q, q.s.maxHp * d.miracle, MAIN);
  for (const q of wounded(p, d.careN)) {
    const v = base * d.care * k + p.s.heal * 2;
    if (q.hp < q.s.maxHp) healPlayer(p, q, v, MAIN);
    if (d.careWard) ward(q, d.careWard);
    if (d.regen) for (let s = 1; s <= 4; s++) p.inst.later(s * 1000, () => { if (!q.dead && q.inst === p.inst && q.hp < q.s.maxHp) healPlayer(p, q, v * d.regen / 4, MAIN); });
  }
}

export function execMain(p, d0, target, x, z) {
  const inst = p.inst, now = G.now;
  // Meisterform: jeder n-te Einsatz
  let d = d0;
  if (d0.nth && d0.type !== 'stance') { p.mainN = (p.mainN || 0) + 1; if (p.mainN >= d0.nth) { p.mainN = 0; d = mainOf(p, true); } }
  p.cd[MAIN] = now + Math.max(0.35, d0.cd) * 1000;
  p.combatUntil = target ? now + 6000 : p.combatUntil;
  if (d0.cd >= 3) p.send({ t: 'cd', k: MAIN, ms: d0.cd * 1000 });
  if (target) { x ??= target.x; z ??= target.z; }
  const ang = Math.atan2((x ?? p.x) - p.x, (z ?? p.z + 1) - p.z);
  inst.near(p, { t: 'sk', s: p.id, k: MAIN, v: pathCode(p.c) + (d.ult ? '!' : ''), d: target?.id, x, z });
  let mult = d.dmg;
  if (d.dump) {
    const spent = Math.floor(p.mp * d.dump);
    p.mp -= spent;
    mult += spent * d.dumpF * (d.dmg / 3) ** 0.5 * (d.hits ? 1 / d.hits : 1);
  }
  if (d.ward) ward(p, d.ward);
  if (d.care) care(p, d);
  const ok = () => p.inst === inst && !p.dead;
  const mendBy = (sum) => { if (d.mend && sum > 0) for (const q of wounded(p, d.mendN)) if (q.hp < q.s.maxHp) healPlayer(p, q, sum * d.mend, MAIN); };

  if (d.type === 'stance') {
    addBuff(p, MAIN, { aspd: d.aspd, crit: d.critAdd || 0 }, d.dur);
    return;
  }
  // Meisterform eines Einzelziel-Skills trifft einen ganzen Bereich um das Ziel
  if (d.ult && ['target', 'line', 'cone', 'ground', 'melee'].includes(d.type) && target) {
    inst.later(d.magic || p.s.ranged ? 520 : 260, () => {
      if (!ok()) return;
      if (d.pull) for (const m of inst.mobsNear(target.x, target.z, d.radius + 2)) push(m, target.x, target.z, -d.pull);
      let sum = 0;
      for (const m of inst.mobsNear(target.x, target.z, d.radius)) sum += hit(p, d, m, mult * (m === target ? 1 : 0.7), { x: target.x, z: target.z, side: m === target ? 0 : 1 });
      mendBy(sum);
      if (d.zone) burnZone(p, d, target.x, target.z);
    });
    return;
  }
  switch (d.type) {
    case 'melee':
      for (let k = 0; k < (d.hits || 1); k++) inst.later(170 + k * 150, () => {
        if (target.dead || target.inst !== inst || !ok()) return;
        hit(p, d, target, mult);
        splashHit(p, d, target, mult);
      });
      break;
    case 'target': {
      if (!target) break;
      inst.later(d.proj ? Math.round(dist(p, target) / 22 * 1000) + 80 : 110, () => {
        if (target.inst !== inst || !ok()) return;
        const at = { x: target.x, z: target.z };
        let sum = hit(p, d, target, mult);
        splashHit(p, d, target, mult);
        if (d.zone) burnZone(p, d, at.x, at.z);
        if (d.chain) {
          const seen = new Set([target.id]);
          let from = target, f = d.chainF;
          for (let k = 0; k < d.chain; k++) {
            const m = nearest(inst, from, 7, seen);
            if (!m) break;
            seen.add(m.id);
            inst.near(p, { t: 'fx', fx: 'chain', a: from.id, b: m.id });
            sum += hit(p, d, m, mult * f, { side: 1 });
            from = m; f *= 0.9;
          }
        }
        mendBy(sum);
      });
      break;
    }
    case 'aoeSelf': {
      const go = (w) => inst.later((d.pull ? 260 : 130) + w * 380, () => {
        if (!ok()) return;
        let list = inst.mobsNear(p.x, p.z, d.radius);
        if (d.pick) list = list.sort(() => rnd() - 0.5).slice(0, d.pick);
        if (d.look === 'gewitter' || d.look === 'zorn') for (const m of list) inst.near(m, { t: 'fx', fx: 'blitz', x: m.x, z: m.z });
        groupHit(p, d, list, mult, p.x, p.z);
      });
      if (d.pull) for (const m of inst.mobsNear(p.x, p.z, d.pull)) push(m, p.x, p.z, -d.pull);
      for (let w = 0; w < (d.waves || 1); w++) go(w);
      break;
    }
    case 'ground': {
      for (let w = 0; w < (d.waves || 1); w++) inst.later((d.delay || 0.25) * 1000 + w * (d.waveMs || 400), () => {
        if (!ok()) return;
        const list = inst.mobsNear(x, z, d.radius);
        groupHit(p, d, list, mult, x, z);
        if (w === 0 && d.zone) burnZone(p, d, x, z);
        if (d.mend && list.length) mendBy((d.magic ? p.s.matk : p.s.atk) * mult);
      });
      break;
    }
    case 'cone': case 'line': {
      const sx = p.x, sz = p.z;
      inst.later(140, () => {
        if (!ok()) return;
        let list = [];
        for (const m of inst.mobs.values()) {
          if (m.dead) continue;
          const dx = m.x - sx, dz = m.z - sz, l = Math.hypot(dx, dz);
          if (l > d.range + m.radius) continue;
          if (d.type === 'line') {
            const along = dx * Math.sin(ang) + dz * Math.cos(ang), side = Math.abs(dx * Math.cos(ang) - dz * Math.sin(ang));
            if (along > -0.6 && side <= d.width / 2 + m.radius) list.push([l, m]);
          } else {
            let a = Math.abs(Math.atan2(dx, dz) - ang); if (a > Math.PI) a = 2 * Math.PI - a;
            if (l < 1.2 + m.radius || a <= d.arc + Math.atan2(m.radius, l)) list.push([l, m]);
          }
        }
        list = list.sort((a, b) => a[0] - b[0]).slice(0, d.pick || 40).map((e) => e[1]);
        let sum = 0;
        const k = 1 + Math.min(0.4, 0.06 * Math.max(0, list.length - 1));
        for (const m of list) { sum += hit(p, d, m, mult * k, { side: m === target ? 0 : 1 }); }
        if (d.zone && target && rnd() < (d.cast ? 1 : 0.22)) burnZone(p, d, target.x, target.z);
        mendBy(sum);
      });
      break;
    }
  }
}

// Haltungen (Sturmfaust, Kampfpriester): was ein normaler Treffer zusätzlich tut. r = { d, crit, miss }
export function stanceHit(p, m, r) {
  const d = p.c.skills[MAIN] ? mainOf(p) : null;
  if (d?.gain && !r.miss) { p.mp = Math.min(p.s.maxMp, p.mp + p.s.maxMp * d.gain); }
  if (d?.type !== 'stance' || !p.buffs.some((b) => b.id === MAIN) || r.miss) return r;
  const inst = p.inst, f = scale(p, d, d.magic ? p.s.matk : p.s.atk);
  let v = r.d * f * (1 + (d.bonus || 0));
  if (r.crit && d.critDmg) v *= 1 + d.critDmg / 1.8;
  p.autoN = (p.autoN || 0) + 1;
  if (d.every && p.autoN % d.every === 0) {
    v *= d.everyF; r.big = 1;
    if (!m.def.boss && !m.def.static) m.stunUntil = Math.max(m.stunUntil || 0, G.now + d.stun * 1000);
    inst.near(m, { t: 'fx', fx: d.magic ? 'urteil' : 'nerv', id: m.id, x: m.x, z: m.z });
  }
  if (d.twice && rnd() < d.twice) inst.later(90, () => { if (!m.dead && p.inst === inst) damageMob(p, m, v * 0.9, { crit: r.crit, skill: MAIN, side: 1 }); });
  if (d.autoSplash) for (const o of inst.mobsNear(m.x, m.z, d.autoSplash)) if (o !== m) damageMob(p, o, v * d.autoSplashF, { skill: MAIN, side: 1 });
  if (d.leech) p.hp = Math.min(p.s.maxHp, p.hp + v * d.leech / 100);
  if (d.nth && p.autoN % d.nth === 0) {
    const u = mainOf(p, true);
    inst.near(p, { t: 'sk', s: p.id, k: MAIN, v: pathCode(p.c) + '!', d: m.id, x: m.x, z: m.z });
    for (let k = 0; k < u.burst; k++) inst.later(120 + k * 110, () => {
      if (p.inst !== inst || p.dead) return;
      for (const o of inst.mobsNear(p.s.ranged ? m.x : p.x, p.s.ranged ? m.z : p.z, u.radius)) damageMob(p, o, v * u.burstF * (o === m ? 1 : 0.7), { crit: k === u.burst - 1, skill: MAIN, side: k ? 1 : 0, big: k === u.burst - 1 ? 1 : 0 });
    });
  }
  return { ...r, d: v };
}
// Schadensminderung des Pfads (Eisenhaut, Frostpanzer …)
export const guardOf = (p) => (p.c.build && p.c.skills[MAIN] ? mainOf(p)?.guard || 0 : 0);
