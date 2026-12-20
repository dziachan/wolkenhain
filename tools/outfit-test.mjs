// Serverregeln, Spielstand und die vier Zufahrten. Kein laufender Server nötig.
import assert from 'node:assert/strict';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { handle, meData } from '../server/handlers.js';
import { COSTUMES } from '../shared/data/costumes.js';
import { getMap } from '../shared/maps.js';
import { SKILL_SOUNDS } from '../client/audio.js';
import { SKILLS } from '../shared/data/skills.js';

assert.deepEqual(Object.keys(SKILLS).sort(), Object.keys(SKILL_SOUNDS).sort());
const map = getMap('welt');
assert.equal(map.gates.length, 4);
for (const { x, z, r } of map.gates) {
  const dx = Math.sin(r), dz = Math.cos(r);
  for (const offset of [-1, 0, 1]) {
    const X = x + offset * dz, Z = z - offset * dx;
    assert(map.los(X - 2 * dx, Z - 2 * dz, X + 2 * dx, Z + 2 * dz), 'Freie Durchfahrt');
  }
  for (const side of [-3.5, 3.5]) assert(!map.walkable(x + dz * side, z - dx * side), 'Torsockel');
}

const char = newChar('Beispiel', {});
delete char.costumes;
delete char.costume;
char.equip.body.u = 9;
char.equip.weapon.u = 10;
const p = new Player(null, { char });
const yuna = map.npcs.find(n => n.npc === 'yuna');
p.inst = { npcs: new Map([[1, yuna], [2, { ...yuna, npc: 'bruno' }]]) };
p.x = yuna.x;
p.z = yuna.z + 1;
assert(map.walkable(p.x, p.z));
const buy = (outfit, id = 1) => handle(p, { t: 'npcact', a: 'outfit', id, outfit, price: 0 });
const wear = outfit => handle(p, { t: 'costume', outfit });
const base = p.look(), stats = structuredClone(p.s), gear = structuredClone(char.equip);
for (const id of ['elf', 'constructor', '__proto__', ['street'], null]) { buy(id); wear(id); }
buy('street', 2);
assert.deepEqual(char.costumes, []);
assert.equal(char.gold, 50);
buy('street');
assert.equal(char.costume, 'street');
char.gold = 1000;
p.z += 10;
buy('panda');
assert.equal(char.gold, 1000);
p.z -= 10;
buy('panda');
buy('panda');
assert.equal(char.gold, 1000 - COSTUMES.panda.price);
assert.deepEqual(meData(p).costumes, ['street', 'panda']);
assert.deepEqual(p.look(), { ...base, ...COSTUMES.panda.look });
p.recalc();
assert.deepEqual(p.s, stats);
assert.deepEqual(p.c.equip, gear);
const restored = new Player(null, { char: JSON.parse(JSON.stringify(char)) });
assert.deepEqual(restored.look(), p.look());
wear('elf');
assert.equal(p.c.costume, 'panda');
wear(null);
assert.deepEqual(p.look(), base);
console.log('Kostüme, Kauf, Spielstand, Fertigkeitsliste und Stadttore bestanden');
