// Boss-Auftritt und zweite Phase: Vorstellung, Verwandlung des Raums, Schaden durch den Raum.
import { G } from './game.js';
import { ROOMS, roomHurts } from '../shared/arena.js';
import { damagePlayer } from './combat.js';

export const INTRO_MS = 3800;
const send = (inst) => inst.all(roomFor(inst));

// Vorstellung: beim ersten Mal mit Kamerafahrt (niemand nimmt Schaden), danach nur kurz
export function bossIntro(m, now, line) {
  const first = !m.introDone;
  m.introDone = true;
  const ms = first ? INTRO_MS : 0;
  if (ms) m.cineUntil = now + ms;
  m.inst.near(m, { t: 'boss', ev: first ? 'intro' : 'again', id: m.id, line, ms }, 120);
  return ms;
}

export function phase(m, n, now = G.now) {
  const R = ROOMS[m.def.id], a = m.inst.map.def?.arena;
  m.inst.near(m, { t: 'boss', ev: 'phase', id: m.id, n, name: R?.name, hint: R?.hint }, 120);
  if (!R?.k || !a) return;   // ohne eigenen Raum bleibt es bei der Ansage
  const [x, z, rx, rz] = a;
  const room = { k: R.k, x, z, rx, rz, at: now, ms: 0, pct: R.pct, boss: m.id, hurtAt: now + 3000, nextAt: now + 12000 };
  if (R.k === 'dornen') Object.assign(room, { r0: Math.max(rx, rz) + 2, r: Math.min(rx, rz) * 0.74, ms: 7000, nextAt: Infinity });
  if (R.k === 'flut') Object.assign(room, { side: m.x > x ? -1 : 1, first: 1, ms: 4000, nextAt: now + 14000 });
  if (R.k === 'frost') Object.assign(room, { fires: m.inst.map.def.fires, lit: [0, 1], r: 6.5, hurtAt: now + 5000 });
  if (R.k === 'nacht') Object.assign(room, { r: 7.5, fx: m.x, fz: m.z, tx: m.x, tz: m.z, nextAt: now + 6000 });
  m.inst.room = room;
  send(m.inst);
}

export function arenaTick(m, now) {
  const inst = m.inst, room = inst.room;
  if (!room || room.boss !== m.id) return;
  if (now >= room.nextAt) {
    room.at = now;
    if (room.k === 'flut') { room.side *= -1; room.first = 0; room.ms = 5500; room.nextAt = now + 15000; inst.all({ t: 'note', msg: room.side > 0 ? 'Das Wasser steigt im Osten!' : 'Das Wasser steigt im Westen!', kind: 'warn' }); }
    if (room.k === 'frost') { room.lit = [room.lit[1], (room.lit[1] + 1) % room.fires.length]; room.nextAt = now + 12000; room.hurtAt = Math.max(room.hurtAt, now + 3500); inst.all({ t: 'note', msg: 'Ein Feuer erlischt – ein neues flammt auf!', kind: 'warn' }); }
    if (room.k === 'nacht') {
      room.fx = room.tx; room.fz = room.tz;
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2, x = room.x + Math.cos(a) * room.rx * 0.6 * Math.random(), z = room.z + Math.sin(a) * room.rz * 0.6 * Math.random();
        if (inst.map.walkable(x, z) && Math.hypot(x - room.fx, z - room.fz) > 5) { room.tx = x; room.tz = z; break; }
      }
      room.ms = Math.hypot(room.tx - room.fx, room.tz - room.fz) / 2.2 * 1000;   // langsamer als jeder Spieler
      room.nextAt = now + room.ms + 5000;
    }
    send(inst);
  }
  if (now >= room.hurtAt) {
    room.hurtAt = now + 1000;
    for (const p of inst.players.values()) {
      if (!p.dead && roomHurts(room, p.x, p.z, now)) damagePlayer(m, p, p.s.maxHp * room.pct, { unavoidable: true, raw: true });
    }
  }
}
export function arenaEnd(inst) {
  if (!inst.room) return;
  inst.room = null;
  inst.all({ t: 'room', k: null });
}
export function roomFor(inst) { const { at, hurtAt, nextAt, ...msg } = inst.room; return { t: 'room', ...msg, ago: Math.round(G.now - at) }; }
