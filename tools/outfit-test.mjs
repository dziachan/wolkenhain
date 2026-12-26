// Serverregeln, Spielstand und die vier Zufahrten. Kein laufender Server nötig.
import assert from 'node:assert/strict';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { handle, meData } from '../server/handlers.js';
import { COSTUMES, COSTUME_SLOTS, costumePrice } from '../shared/data/costumes.js';
import { G } from '../server/game.js';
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
const buy = (outfit, slot, id = 1) => handle(p, { t: 'npcact', a: 'outfit', id, outfit, slot, price: 0 });
const wear = (outfit, slot) => handle(p, { t: 'costume', outfit, slot });
const base = p.look(), stats = structuredClone(p.s), gear = structuredClone(char.equip);
const whole = id => ({ head: id, body: id, feet: id });
for (const id of ['elf', 'constructor', '__proto__', ['street'], null]) { buy(id); wear(id); }
for (const slot of ['weapon', 'ring', 'constructor', ['head'], null, '']) buy('street', slot);
buy('street', 'head', 2);
assert.deepEqual(char.costumes, { head: [], body: [], feet: [] });
assert.equal(char.gold, 50);
buy('street');
assert.deepEqual(char.costume, whole('street'));
char.gold = 1000;
p.z += 10;
buy('panda', 'head');
assert.equal(char.gold, 1000);
p.z -= 10;
buy('panda', 'head');
buy('panda', 'head');
assert.equal(char.gold, 1000 - COSTUMES.panda.prices.head);
wear('panda');
wear('panda', 'feet');
assert.deepEqual(char.costume, { ...whole('street'), head: 'panda' });
assert.deepEqual(meData(p).costumes.feet, ['street']);
assert.equal(costumePrice(char.costumes, 'panda'), 525);
buy('panda');
assert.equal(char.gold, 1000 - COSTUMES.panda.price);
assert.deepEqual(p.look(), { ...base, ...COSTUMES.panda.look });
buy('festival', 'body');
assert.equal(char.gold, 250);
assert.equal(char.costume.body, 'panda');
char.gold = 2000;
buy('festival', 'body');
buy('hiphop', 'feet');
const mix = { head: 'panda', body: 'festival', feet: 'hiphop' };
assert.deepEqual(char.costume, mix);
assert.deepEqual(p.look(), { ...base, ...Object.fromEntries(COSTUME_SLOTS.map(s => [s, COSTUMES[mix[s]].look[s]])) });
assert.equal(char.gold, 2000 - COSTUMES.festival.prices.body - COSTUMES.hiphop.prices.feet);
p.recalc();
assert.deepEqual(p.s, stats);
assert.deepEqual(p.c.equip, gear);
const restore = c => new Player(null, { char: structuredClone(c) });
const restored = restore(char);
assert.deepEqual(restored.look(), p.look());
assert.deepEqual(restored.c.costumes, char.costumes);
wear(null, 'body');
assert.deepEqual(p.look().body, base.body);
assert.deepEqual(char.costume, { ...mix, body: null });
wear('snowboard', 'body');
assert.equal(char.costume.body, null);
wear(null);
assert.deepEqual(p.look(), base);

// Alte Komplettkäufe und ungültige Einträge beim Einlesen.
const legacy = restore({ ...char, costumes: ['panda', 'panda', '__proto__', 2, 'elf'], costume: 'panda' });
for (const slot of COSTUME_SLOTS) assert.deepEqual(legacy.c.costumes[slot], ['panda', 'elf']);
assert.deepEqual(legacy.c.costume, whole('panda'));
assert.deepEqual(restore(legacy.c).c.costume, whole('panda'));
assert.deepEqual(restore({ ...char, costumes: ['elf'], costume: 'street' }).c.costume, whole(null));

// Den Einzelkauf beim späteren Setkauf anrechnen, auch nach erneutem Laden.
for (const id of ['countess', 'count', 'shinobi']) {
  char.gold = COSTUMES[id].price;
  buy(id, 'body');
  assert.equal(char.gold, costumePrice(char.costumes, id));
  buy(id);
  assert.equal(char.gold, 0);
  assert.deepEqual(restore(char).look(), { ...base, ...COSTUMES[id].look });
  p.recalc();
  assert.deepEqual(p.s, stats);
  assert.deepEqual(p.c.equip, gear);
  wear(null);
}

G.dev = false;
handle(p, { t: 'devwear', outfit: 'snowboard' });
assert.deepEqual(char.costume, whole(null));
G.dev = true;
handle(p, { t: 'devwear', outfit: 'snowboard' });
handle(p, { t: 'devwear', outfit: 'panda', slot: 'head' });
p.inst.near = () => {};
handle(p, { t: 'devwear', id: 'leinenhemd' });
assert.deepEqual(char.costume, { head: 'panda', body: null, feet: 'snowboard' });
const ids = Object.keys(COSTUMES);
char.gold = 50000;
for (const id of ids) buy(id);
for (const head of ids) for (const body of ids) for (const feet of ids) {
  const parts = { head, body, feet };
  for (const slot of COSTUME_SLOTS) wear(parts[slot], slot);
  const look = p.look();
  for (const slot of COSTUME_SLOTS) assert.deepEqual(look[slot], COSTUMES[parts[slot]].look[slot]);
}
console.log(ids.length ** 3, 'Kombinationen, Teilkäufe, alte Spielstände, Fertigkeiten und Stadttore bestanden');
