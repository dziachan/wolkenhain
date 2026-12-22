// Zweite Boss-Phase: der Raum selbst wird zum Gegner. Server und Client rechnen mit derselben Geometrie.
// room = { k, x, z, rx, rz, at, ms, … }, at = Beginn der laufenden Bewegung in der jeweils eigenen Uhr.
export const ROOMS = {
  gewitterkeiler: { k: 'sturm', pct: 0, name: 'Das Auge des Sturms', hint: 'Blitze schlagen ein – bleib in Bewegung!' },   // ohne eigenen Raum, nur Ansage
  pilzkoenig: { k: 'dornen', pct: 0.05, name: 'Die Wurzeln erwachen', hint: 'Dornen wuchern von den Wänden – bleib in der Mitte!', bad: 'Raus aus den Dornen!' },
  nerissa: { k: 'flut', pct: 0.06, name: 'Die Flut kommt', hint: 'Das Wasser wechselt die Seite – lauf mit der Ebbe!', bad: 'Raus aus dem Wasser!' },
  glazius: { k: 'frost', pct: 0.06, name: 'Ewiger Winter', hint: 'Nur am brennenden Feuer erfrierst du nicht!', bad: 'Zurück ans Feuer!' },
  knochenkoenig: { k: 'nacht', pct: 0.06, name: 'Die ewige Nacht', hint: 'Bleib im wandernden Seelenlicht!', bad: 'Zurück ins Licht!' },
};
const lerp = (a, b, f) => a + (b - a) * f;
export const roomF = (room, now) => (room.ms ? Math.max(0, Math.min(1, (now - room.at) / room.ms)) : 1);

// Wasser: läuft erst auf der alten Seite ab, dann steigt es von der anderen Wand her
export function waterSpan(room, now) {
  const f = roomF(room, now), s = room.side, old = 0.3;
  if (f < old && !room.first) return s > 0 ? [room.x - room.rx, lerp(room.x, room.x - room.rx, f / old)] : [lerp(room.x, room.x + room.rx, f / old), room.x + room.rx];
  const g = room.first ? f : (f - old) / (1 - old);
  return s > 0 ? [lerp(room.x + room.rx, room.x, g), room.x + room.rx] : [room.x - room.rx, lerp(room.x - room.rx, room.x, g)];
}
export const safeRadius = (room, now) => lerp(room.r0, room.r, roomF(room, now));
export function lightAt(room, now) { const f = roomF(room, now); return [lerp(room.fx, room.tx, f), lerp(room.fz, room.tz, f)]; }

// Steht (x, z) gerade in der Gefahr?
export function roomHurts(room, x, z, now) {
  if (Math.abs(x - room.x) > room.rx + 2 || Math.abs(z - room.z) > room.rz + 2) return false;   // außerhalb des Bossraums
  if (room.k === 'dornen') return Math.hypot(x - room.x, z - room.z) > safeRadius(room, now);
  if (room.k === 'flut') { const [a, b] = waterSpan(room, now); return x > a + 0.3 && x < b - 0.3; }
  if (room.k === 'frost') return !room.fires.some(([fx, fz], i) => room.lit.includes(i) && Math.hypot(x - fx, z - fz) < room.r);
  if (room.k === 'nacht') { const [lx, lz] = lightAt(room, now); return Math.hypot(x - lx, z - lz) > room.r; }
  return false;
}
