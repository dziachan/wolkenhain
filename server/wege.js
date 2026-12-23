// Spielweise der Dungeons (Daten in shared/wege.js): Finsternis, Jagd, Gezeiten, Aufstieg.
// Zustand liegt in inst.weg. { t: 'weg', … } geht bei jeder Änderung an alle, der eigene Wert (Licht, Kälte) steckt im Snapshot.
import { G } from './game.js';
import { HUNT, DARK, COLD, TIDE_T, tideAt, gustAt } from '../shared/wege.js';
import { damagePlayer, damageMob } from './combat.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const alive = (inst) => [...inst.players.values()].filter((p) => !p.dead);
const note = (inst, msg, kind = 'quest') => inst.all({ t: 'note', msg, kind });

export function wegInit(inst) {
  const D = inst.map.def, k = D.weg, now = Date.now();
  const w = inst.weg = { k, t0: now, vals: new Map() };
  if (k === 'finsternis') w.lit = new Set();
  if (k === 'aufstieg') { w.lit = new Set([0]); w.warm = new Map(); }
  if (k === 'gezeiten') { w.shift = 0; w.st = -1; }
  if (k === 'jagd') {
    const mobs = [...inst.mobs.values()];
    w.king = mobs.find((m) => m.def.boss === 'final');
    w.king.hunt = { st: 'wait', at: now, way: null, target: 0, seen: 0, stuck: 0, next: 0 };
    w.seals = D.seals.map((s) => { const m = mobs.find((o) => o.packIdx === s.pack); m.guarded = s.guards; return m; });
  }
}
export function wegInfo(inst) {
  const w = inst.weg, now = G.now || Date.now(), m = { t: 'weg', k: w.k, ago: now - w.t0 };
  if (w.lit) m.lit = [...w.lit];
  if (w.k === 'gezeiten') { m.ago = tideMs(w, now); m.stop = w.stop ? 1 : 0; }
  if (w.k === 'jagd') { m.left = w.seals.filter((s) => !s.dead).length; m.seals = w.seals.map((s) => (s.dead ? 1 : 0)); m.on = w.king.hunt ? 1 : 0; m.see = w.king.hunt?.target || 0; }
  return m;
}
const tell = (inst) => inst.all(wegInfo(inst));
const tideMs = (w, now) => (w.stop ? w.stop.ms : (now - w.t0 + w.shift) % TIDE_T);

// Zusatzbedingungen eines Tors
export function wegGate(inst, g) {
  const w = inst.weg;
  if (g.tide) return w.st === 2 || w.st === g.tide;
  if (g.lit) return w.lit.size >= g.lit;
  return true;
}
export const wegRespawn = (inst) => {
  const w = inst.weg, D = inst.map.def;
  if (w?.k === 'aufstieg') return D.camps[Math.max(...w.lit)];
  if (w?.k === 'finsternis' && w.lit.size) return D.shrooms[[...w.lit].at(-1)];
  return [inst.map.respawn.x, inst.map.respawn.z];
};
// Unverwundbar? Liefert den Grund als Text
export function immune(mob) {
  if (mob.hunt) return `Unverwundbar! Noch ${mob.inst.weg.seals.filter((s) => !s.dead).length} Siegel`;
  if (mob.guarded && [...mob.inst.mobs.values()].some((m) => !m.dead && mob.guarded.includes(m.packIdx))) return 'Erst die Wachen besiegen!';
  return null;
}
// Im Licht der Pilze trifft man härter
export const lightBonus = (inst, mob) => (inst.weg?.k === 'finsternis' && inst.map.def.shrooms.some(([x, z], i) => inst.weg.lit.has(i) && Math.hypot(x - mob.x, z - mob.z) < inst.map.def.shroomR) ? 1.25 : 1);

export function wegTick(inst, now, dt) {
  const w = inst.weg, D = inst.map.def;
  if (!w || !inst.players.size) return;
  const live = alive(inst), done = inst.dungeon.cleared;
  if (w.k === 'finsternis') {
    for (const p of live) {
      D.shrooms.forEach(([x, z], i) => {
        if (w.lit.has(i) || Math.hypot(p.x - x, p.z - z) > 3) return;
        w.lit.add(i);
        tell(inst);
        inst.all({ t: 'fx', fx: 'pilz', i });
        if (w.lit.size === D.need) note(inst, 'Die Herzwurzel ist erwacht!' + (inst.map.doorOpen.has(0) ? '' : ' Jetzt fehlen nur noch ihre Wächter.'));
        inst.updateDoors();
      });
      const safe = done || inArena(D, p) || D.shrooms.some(([x, z], i) => w.lit.has(i) && Math.hypot(p.x - x, p.z - z) < D.shroomR);
      gauge(w, p, safe ? dt / 2.5 : -dt * 1000 / DARK.ms, now, DARK.hurt, 'die Finsternis', 0);
    }
  }
  if (w.k === 'aufstieg') {
    const gust = !done && live.some((p) => !inArena(D, p)) && gustAt(now - w.t0);   // oben beim Boss weht kein Sturm
    if (gust !== !!w.gust) { w.gust = gust; if (gust) note(inst, 'Ein Schneesturm zieht auf! Schnell ans Feuer!', 'warn'); }
    for (const p of live) {
      D.camps.forEach(([x, z], i) => {
        if (w.lit.has(i) || Math.hypot(p.x - x, p.z - z) > 2.6) return;
        const t = (w.warm.get(i) || 0) + dt;
        w.warm.set(i, t);
        if (t < 0.8) return;
        w.lit.add(i);
        tell(inst);
        inst.all({ t: 'fx', fx: 'feuer', i });
      });
      const warm = done || inArena(D, p) || D.camps.some(([x, z], i) => w.lit.has(i) && Math.hypot(p.x - x, p.z - z) < COLD.fireR);
      gauge(w, p, warm ? dt * COLD.warm : -dt * 1000 / COLD.ms * (gust ? COLD.gust : 1), now, COLD.hurt, 'die Kälte', 0);
    }
  }
  if (w.k === 'gezeiten') {
    // Während des Endkampfs steht die Flut still: Nerissa hat ihr eigenes Wasser
    const boss = [...inst.mobs.values()].find((m) => m.def.boss === 'final'), hold = !!boss?.bs || done;
    if (hold !== !!w.stop) {
      if (hold) w.stop = { ms: done ? 1000 : 1000 }; else { w.stop = null; w.t0 = now; w.shift = 0; }
      tell(inst);
    }
    const st = hold ? (done ? 2 : -1) : tideAt(tideMs(w, now)).st;
    if (st !== w.st) {
      w.st = st;
      if (st === 0 && !hold) note(inst, tideAt(tideMs(w, now)).up ? 'Die Flut steigt!' : 'Das Wasser läuft ab!', 'info');
      inst.updateDoors();
      for (const m of inst.mobs.values()) if (!m.dead && !inst.map.walkable(m.x, m.z)) { [m.x, m.z] = inst.map.nearestWalkable(m.x, m.z); m.version++; }
    }
  }
  if (w.k === 'jagd' && w.king.hunt && w.seals.every((s) => s.dead)) {
    const k = w.king;
    k.hunt = null; k.path = null; k.threat.clear(); k.speedMul = 1; k.channelUntil = 0;
    k.x = k.home.x; k.z = k.home.z; k.hp = k.maxHp; k.version++;
    inst.telegraphs = inst.telegraphs.filter((t) => t.src !== k);
    tell(inst);
    inst.all({ t: 'fx', fx: 'sterblich', x: k.x, z: k.z });
    note(inst, 'Das letzte Siegel bricht! Varkh ist sterblich und wartet in der Rundhalle.', 'level');
  }
}
const inArena = (D, p) => { const [x, z, rx, rz] = D.arena; return Math.abs(p.x - x) <= rx + 1 && Math.abs(p.z - z) <= rz + 1; };
// Eigener Vorrat (Licht oder Wärme) zwischen 0 und 1; leer = Schaden pro Sekunde
function gauge(w, p, d, now, hurt, name) {
  const v = Math.max(0, Math.min(1, (w.vals.get(p.id) ?? 1) + d));
  w.vals.set(p.id, v);
  if (v > 0) { p.wegHurt = now + 1000; return; }
  if (now < (p.wegHurt || 0)) return;
  p.wegHurt = now + 1000;
  damagePlayer({ id: 0, name }, p, p.s.maxHp * hurt, { unavoidable: true, raw: true });
}
export const wegValue = (inst, p) => { const v = inst.weg?.vals.get(p.id); return v === undefined ? undefined : Math.round(v * 100); };

export function wegKilled(inst, mob) {
  const w = inst.weg;
  if (w?.k !== 'jagd' || !w.seals.includes(mob)) return;
  const left = w.seals.filter((s) => !s.dead).length, k = w.king, H = k.hunt;
  tell(inst);
  inst.all({ t: 'fx', fx: 'siegel', x: mob.x, z: mob.z });
  if (!left || !H) return;
  note(inst, left === 1 ? 'Nur noch ein Siegel! Varkh tobt.' : `Ein Siegel ist gebrochen! Noch ${left}. Varkh weiß, wo du bist.`);
  // Er spürt den Bruch und kommt sofort herbei
  const p = alive(inst).sort((a, b) => dist(a, mob) - dist(b, mob))[0];
  if (p) { H.st = 'chase'; H.target = p.id; H.seen = G.now + 9000; H.stuck = 0; k.near = 1; }
  inst.all({ t: 'shout', id: k.id, msg: ['', 'MEIN LETZTES SIEGEL!', 'Ihr brecht meine Ketten … und eure Knochen!', 'Wer wagt es?!'][left] });
}

// ---------------------------------------------------------------- Varkh auf der Jagd
export function huntTick(inst, m, now, dt) {
  const w = inst.weg, H = m.hunt, D = inst.map.def, live = alive(inst);
  m.hp = m.maxHp;
  if (H.st === 'wait') {
    m.moving = false;
    // Er erwacht, sobald jemand den Vorraum verlässt
    if (!live.some((p) => p.z < 102)) return;
    H.st = 'roam';
    inst.all({ t: 'fx', fx: 'jagd', id: m.id });
    inst.all({ t: 'shout', id: m.id, msg: 'Ich rieche … Leben.' });
    note(inst, 'Varkh jagt dich! Brich die vier Siegel, erst dann ist er verwundbar.', 'warn');
    H.stuck = now + 2500;
    return;
  }
  if (now < H.stuck) { m.moving = false; return; }
  const broken = w.seals.filter((s) => s.dead).length;
  const sees = (p) => dist(p, m) < HUNT.see && inst.map.los(m.x, m.z, p.x, p.z);
  let t = inst.players.get(H.target);
  if (t && t.dead) t = null;
  if (t && sees(t)) H.seen = Math.max(H.seen, now + 3500);
  if (t && now > H.seen) t = null;
  // Näheres sichtbares Opfer geht vor
  for (const p of live) if (sees(p) && (!t || dist(p, m) < dist(t, m) - 3)) { t = p; H.seen = now + 3500; }
  const was = H.target;
  H.target = t ? t.id : 0;
  if (was !== H.target) {
    inst.all(wegInfo(inst));
    if (H.target && !was) inst.near(m, { t: 'shout', id: m.id, msg: ['Da bist du.', 'Lauf. LAUF!', 'Deine Knochen gehören mir!'][Math.floor(Math.random() * 3)] }, 60);
  }
  if (!t) {
    // Umherstreifen, meist grob in die Richtung der Spieler
    if (!H.way || Math.hypot(H.way[0] - m.x, H.way[1] - m.z) < 2) {
      const p = live[Math.floor(Math.random() * live.length)];
      const list = D.ways.filter((q) => q !== H.way).sort((a, b) => (p ? Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z) : 0));
      H.way = list[Math.floor(Math.random() * (Math.random() < 0.6 ? 3 : list.length))];
      H.stuck = now + 900;
    }
    inst.moveToward(m, H.way[0], H.way[1], HUNT.roam + broken * HUNT.perSeal, dt, now);
    return;
  }
  const d = dist(t, m);
  if (d > 2.6 || !inst.map.los(m.x, m.z, t.x, t.z)) { inst.moveToward(m, t.x, t.z, HUNT.chase + broken * HUNT.perSeal, dt, now); return; }
  if (now < H.next) { m.moving = false; return; }
  // Sensenhieb: trifft auch seine eigenen Diener. Danach steckt die Klinge kurz im Boden
  m.f = Math.atan2(t.x - m.x, t.z - m.z);
  m.moving = false;
  const x = m.x + Math.sin(m.f) * 1.8, z = m.z + Math.cos(m.f) * 1.8;
  inst.addTelegraph({ sh: 'c', x, z, r: HUNT.reach, delay: 900, dmg: 1, pct: HUNT.hit, src: m });
  inst.later(900, () => {
    if (!m.hunt) return;
    inst.near(m, { t: 'fx', fx: 'hieb', id: m.id, x, z });
    for (const o of inst.mobs.values()) if (o !== m && !o.dead && !o.def.static && !o.def.boss && Math.hypot(o.x - x, o.z - z) < HUNT.reach) damageMob(t, o, o.maxHp * 0.6, { proc: 1 });
  });
  H.stuck = now + 3300;
  H.next = now + 3600;
}

// Testbefehl /boss: alles überspringen
export function wegSkip(inst) {
  const w = inst.weg, D = inst.map.def;
  if (w.lit) { (D.shrooms || D.camps).forEach((_, i) => w.lit.add(i)); inst.all(wegInfo(inst)); }
  if (w.king?.hunt) { const k = w.king; k.hunt = null; k.x = k.home.x; k.z = k.home.z; k.version++; inst.all(wegInfo(inst)); }
}
