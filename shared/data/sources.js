// Woher kommt welcher Gegenstand? Wird aus den echten Beutetabellen abgeleitet, damit der Tooltip nie etwas Falsches sagt.
import { ITEMS } from './items.js';
import { MOBS } from './mobs.js';
import { NPCS, QUESTS } from './npcs.js';
import { CHEST_LOOT, HARD_LOOT } from './chests.js';
import { SET_OF } from './sets.js';
import { CLASSES } from './classes.js';
import { DUNGEONS, ZONES, getMap, zoneAt } from '../maps.js';

const inDungeon = (id) => (DUNGEONS[id].acc || 'die ').startsWith('den') ? 'im ' + DUNGEONS[id].name : 'in der ' + DUNGEONS[id].name;
let places = null;
// Wo lebt ein Monster? { text, map, x, z }
export function mobPlace(id) {
  if (!places) {
    places = {};
    for (const key of ['welt', 'himmel']) for (const s of getMap(key).spawns) places[s.mob] ||= { map: key, x: s.x, z: s.z, text: MOBS[s.mob].place || (key === 'welt' ? ZONES[zoneAt(s.x, s.z)]?.name : 'Himmelsgärten') };
    for (const [d, D] of Object.entries(DUNGEONS)) for (const [mob, x, z] of D.packs.flat()) places[mob] ||= { map: d, x, z, text: D.name };
  }
  return places[id] || null;
}
const SPECIAL = { karawanenklinge: 'Prolog „Die Sturmnacht“', karawanenweste: 'Prolog „Die Sturmnacht“', walreif: 'Orkan auf dem Wolkenwal' };
let cache = null;
function build() {
  cache = {};
  const add = (id, rank, text) => { const l = (cache[id] ||= []); if (!l.some((e) => e.text === text)) l.push({ rank, text }); };
  for (const [d, L] of Object.entries(CHEST_LOOT)) for (const id of new Set([...L.pool, ...L.rare, ...Object.values(L.cls).flat(), ...setItems(L.set)])) add(id, 1, 'Truhe ' + inDungeon(d));
  for (const [d, L] of Object.entries(HARD_LOOT)) for (const id of new Set([...L.pool, ...Object.values(L.cls).flat(), ...setItems(L.set)])) add(id, SET_OF[id] ? 1 : 6, 'Truhe ' + inDungeon(d) + ' (Schwer)');
  for (const m of Object.values(MOBS)) for (const [id, chance] of m.drops) {
    const p = mobPlace(m.id);
    if (!p) continue;
    const rank = m.skull ? 0 : m.boss || m.rare ? 2 : 4 - Math.min(0.9, chance * 10);
    add(id, rank, m.skull ? `☠ ${m.name} (Stufe ${m.lvl}) ${m.place}` : `${m.name} (${p.text})`);
    if (ITEMS['ur_' + id] && DUNGEONS[p.map]) add('ur_' + id, rank + 1, `${m.name} (${p.text}, Schwer)`);
  }
  for (const N of Object.values(NPCS)) for (const id of N.shop || []) add(id, 3, `Laden: ${N.name}`);
  for (const q of Object.values(QUESTS)) for (const [id] of q.items) if (!ITEMS[id]?.stack) add(id, 5, `Auftrag „${q.name}“`);
  // Grundausrüstung der Klassen: Prüfung auf Stufe 15, später ersatzweise aus der Truhe der Wurzelhöhle
  for (const C of Object.values(CLASSES)) for (const id of C.starter || []) { add(id, 0, `Klassenwahl: ${C.name}`); add(id, 2, 'Truhe in der Wurzelhöhle'); }
  for (const [id, text] of Object.entries(SPECIAL)) add(id, 0, text);
  for (const l of Object.values(cache)) l.sort((a, b) => a.rank - b.rank);
}
const setItems = (set) => Object.keys(SET_OF).filter((id) => SET_OF[id] === set);
// Die besten Fundorte (höchstens n), als Texte
export function sourcesOf(id, n = 2) {
  if (!cache) build();
  return (cache[id] || []).slice(0, n).map((e) => e.text);
}
