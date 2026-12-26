// Bestenliste: höchste Stufe (mit Paragon), höchste Dungeon-Stufe, meiste besiegte Monster.
// Gespeichert über den Speicher des Servers (store.loadBoard/saveBoard), ohne eigene Node-Abhängigkeiten.
import { DUNGEONS } from '../shared/maps.js';

let data = { players: {} };
let saver = null;
let dirty = false;

export function init(loaded, save) { if (loaded && loaded.players) data = loaded; saver = save; }
export function flush() { if (dirty && saver) { try { saver(data); } catch (e) { console.error('Bestenliste', e); } dirty = false; } }

export function update(p) {
  const c = p.c;
  let best = 0, bestD = '', dh = 0;
  for (const [id, t] of Object.entries(c.dtier || {})) if (t > best) { best = t; bestD = DUNGEONS[id]?.name || id; }
  // Die schwere Version zählt mehr als jede normale Stufe
  for (const [id, t] of Object.entries(c.dhard || {})) if (!dh || t > best) { best = t; dh = 1; bestD = DUNGEONS[id]?.name || id; }
  data.players[c.name.toLowerCase()] = { name: c.name, cls: c.cls, lvl: c.level, par: c.paragon || 0, dt: best, dn: bestD, dh, kills: c.kills?._total || 0 };
  dirty = true;
}

export function remove(name) { if (delete data.players[name.toLowerCase()]) dirty = true; }

export function top() {
  const all = Object.values(data.players);
  const pick = (key, n = 10) => [...all].sort((a, b) => key(b) - key(a)).slice(0, n);
  return {
    level: pick((e) => e.lvl * 10000 + e.par),
    dungeon: pick((e) => (e.dh ? 1000 : 0) * 1e6 + e.dt * 1e6 + e.lvl).filter((e) => e.dt > 0),
    kills: pick((e) => e.kills).filter((e) => e.kills > 0),
  };
}
