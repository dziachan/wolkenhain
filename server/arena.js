// Boss-Auftritt, Ansage der zweiten Kampfhälfte und die Flut im Bossraum.
import { G } from './game.js';
import { PHASES, floodMs, roomHurts } from '../shared/arena.js';
import { damagePlayer } from './combat.js';

export const INTRO_MS = 3800;

// Vorstellung mit Kamerafahrt für die ganze Gruppe, egal wo jemand steht (niemand nimmt Schaden).
// Kurz bleibt sie nur, wenn alle Anwesenden sie bei diesem Boss schon gesehen haben.
export function bossIntro(m, now, line) {
  const seen = m.introSeen ||= new Set(), all = [...m.inst.players.values()];
  const first = all.some((p) => !seen.has(p.name));
  for (const p of all) seen.add(p.name);
  const ms = first ? INTRO_MS : 0;
  if (ms) m.cineUntil = m.inst.cineUntil = now + ms;
  m.inst.all({ t: 'boss', ev: first ? 'intro' : 'again', id: m.id, line, ms });
  return ms;
}

export function phase(m, n) {
  m.inst.all({ t: 'boss', ev: 'phase', id: m.id, n, ...PHASES[m.def.id] });
}

// Eine Hälfte des Bossraums läuft voll (side: 1 = Osten, -1 = Westen), bleibt kurz stehen und läuft wieder ab. Gibt die Gesamtdauer zurück.
export function flood(m, side, now, rise, stay, pct = 0.05) {
  const [x, z, rx, rz] = m.inst.map.def.arena;
  const room = m.inst.room = { k: 'flut', x, z, rx, rz, side, at: now, rise, stay, pct, boss: m.id, hurtAt: now };
  m.inst.all(roomFor(m.inst));
  m.inst.all({ t: 'note', msg: `Das Wasser steigt im ${side > 0 ? 'Osten' : 'Westen'} – auf die andere Seite!`, kind: 'warn' });
  return floodMs(room);
}

export function arenaTick(m, now) {
  const inst = m.inst, room = inst.room;
  if (!room || room.boss !== m.id) return;
  if (now >= room.at + floodMs(room)) return arenaEnd(inst);
  if (now < room.hurtAt) return;
  room.hurtAt = now + 1000;
  for (const p of inst.players.values()) {
    if (!p.dead && roomHurts(room, p.x, p.z, now)) damagePlayer(m, p, p.s.maxHp * room.pct, { unavoidable: true, raw: true });
  }
}
export function arenaEnd(inst) {
  if (!inst.room) return;
  inst.room = null;
  inst.all({ t: 'room', k: null });
}
export function roomFor(inst) { const { at, hurtAt, ...msg } = inst.room; return { t: 'room', ...msg, ago: Math.round(G.now - at) }; }
