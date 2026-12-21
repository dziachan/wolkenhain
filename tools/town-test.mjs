// Vom Start in alle Viertel und durch alle Tore, ohne unerreichbare Zellen beim Einloggen.
import assert from 'node:assert/strict';
import { getMap, TOWN, RESPAWN, pavedAt } from '../shared/maps.js';
import { findPath } from '../shared/path.js';
import { PADDOCK } from '../shared/town.js';

const map = getMap('welt');
const town = map.npcs.filter(n => Math.hypot(n.x - TOWN.x, n.z - TOWN.z) < 30);
assert.equal(town.length, 9);
assert(map.walkable(RESPAWN.x, RESPAWN.z));
assert.equal(map.gates.filter(g => g.clock).length, 1);
const entrances = map.gates.map(g => ({ x: g.x + 3 * Math.sin(g.r), z: g.z + 3 * Math.cos(g.r) }));
for (const start of [RESPAWN, ...entrances]) {
  assert(map.walkable(start.x, start.z));
  for (const goal of [...town, ...entrances]) {
    const path = findPath(map, start.x, start.z, goal.x, goal.z);
    const id = goal.npc ?? 'Stadttor';
    assert(path, id);
    let { x, z } = start;
    for (const [px, pz] of path) {
      assert(map.los(x, z, px, pz), id + ' blockiert');
      x = px; z = pz;
    }
    assert(Math.hypot(x - goal.x, z - goal.z) <= 2.1, id + ' außer Reichweite');
  }
}
const { left, right, back, front } = PADDOCK;
for (let x = left + .5; x < right; x++) {
  for (let z = back + .5; z < front; z++) {
    assert(!map.walkable(TOWN.x + x, TOWN.z + z));
    assert(!pavedAt(TOWN.x + x, TOWN.z + z));
  }
}
// Durch die Umgestaltung können alte Speicherpunkte in Häusern liegen.
const seen = new Set(), queue = [[RESPAWN.x, RESPAWN.z]];
for (const [x, z] of queue) {
  const idx = z * map.w + x;
  if (seen.has(idx) || !map.walkable(x, z)) continue;
  seen.add(idx);
  if (Math.abs(x - TOWN.x) > 36 || Math.abs(z - TOWN.z) > 36) continue;
  queue.push([x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]);
}
for (let dx = -31; dx <= 31; dx++) for (let dz = -32; dz <= 31; dz++) {
  const [x, z] = map.nearestWalkable(TOWN.x + dx + .5, TOWN.z + dz + .5);
  assert(seen.has(Math.floor(z) * map.w + Math.floor(x)), 'Isolierter Speicherpunkt ' + [dx, dz]);
}
console.log('Alle Stadttore, Händler, Questgeber, die Weide und alte Speicherpositionen geprüft.');
