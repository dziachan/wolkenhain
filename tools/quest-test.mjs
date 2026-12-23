// Ohne laufenden Server mit node tools/quest-test.mjs ausführen.
import assert from 'node:assert/strict';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { handle, exploreCheck } from '../server/handlers.js';
import { getMap, DUNGEONS } from '../shared/maps.js';
import { findPath } from '../shared/path.js';
import { QUESTS, NPCS, questGiver, questNeed } from '../shared/data/npcs.js';
import { ITEMS, canUseItem, fitsClass } from '../shared/data/items.js';
import { CLASSES } from '../shared/data/classes.js';
import { questGoal } from '../client/ui/quest-guide.js';

let map, npcs;
function selectMap(id='welt') {
  map=getMap(id);
  npcs=new Map(map.npcs.map((n, i) => [i+1, { ...n, id: i+1 }]));
}
selectMap();
const npc = (id, x, z) => [...npcs.values()].find(n => n.npc === id && (x === undefined || (n.x === x && n.z === z)));
function makePlayer(c = newChar('Probe', {})) {
  const p = new Player(null, { char: c });
  p.inst = { npcs, map, chests: new Map(), near() {} };
  return p;
}
function visit(p, n, action) {
  [p.x, p.z] = map.nearestWalkable(n.x, n.z);
  handle(p, { t: action ? 'npcact' : 'npc', id: n.id, ...action });
}
function checkRoute(world, x, z, target, id) {
  const route = findPath(world, x, z, target.x, target.z, 50000);
  assert.ok(route?.length, 'Weg ' + id);
  for (const [a, b] of route) {
    // Unabhängig von der Glättung auch die Zwischenpositionen beim Laufen testen.
    const steps = Math.ceil(Math.hypot(a-x, b-z) * 50);
    for (let k = 1; k < steps; k++) {
      assert.ok(world.walkable(x + (a-x)*k/steps, z + (b-z)*k/steps), id + ' blockierter Abschnitt');
    }
    assert.ok(world.walkable(a, b), id);
    x = a; z = b;
  }
  return [x, z];
}
checkRoute(map, 149.408, 247.303, npc('bruno'), 'Ecke vor der Schmiede');
const quests = Object.entries(QUESTS);
for (const [id, q] of quests) {
  selectMap(q.map);
  const p = makePlayer(), data = p.c, giver = npc(questGiver(q));
  data.level = q.lvl;
  assert.ok(giver, id);
  const seen = new Set([id]);
  for (let after = q.after; after; after = QUESTS[after].after) {
    assert.ok(QUESTS[after]?.lvl <= q.lvl && !seen.has(after), id);
    seen.add(after);
    data.quests.done[after] = true;
  }
  for (const [key, count] of q.items) assert.ok(ITEMS[key] && count > 0, id);
  const g = { map, data, px: giver.x, pz: giver.z, ents: new Map() };
  assert.equal(questGoal(id, g), null, id + ' vor der Annahme');
  assert.equal(questGoal(id, { ...g, map: getMap('wurzelhoehle') }), null, id + ' vor der Annahme im Dungeon');
  visit(p, giver, { a: 'qaccept', q: id });
  assert.equal(data.quests.active[id], 0, id);
  const t = questGoal(id, g);
  const end = checkRoute(map, p.x, p.z, t, id);
  if (!q.to) checkRoute(map, ...end, giver, id + ' Rückweg');
  if (q.to) {
    assert.equal(t.npc, q.to, id);
    visit(p, npc(q.to));
  } else {
    if (q.at) {
      p.x = t.x; p.z = t.z;
      exploreCheck(p);
    } else if (q.gather) {
      const picked = new Map();
      for (let i = 0; i < q.n; i++) {
        const s = questGoal(id, g, picked);
        assert.equal(NPCS[s.npc].gather, q.gather);
        const key = s.x + '/' + s.z;
        assert.ok(!picked.has(key));
        visit(p, npc(s.npc, s.x, s.z));
        picked.set(key, performance.now() + 60000);
      }
    } else if (q.item) {
      const drop = { k: 'd', item: q.item, rx: g.px, rz: g.pz };
      g.ents.set(1, drop);
      if (!NPCS[t.npc]?.dungeon) assert.equal(questGoal(id, g).entity, drop);   // sonst fällt sie nur im Dungeon
      data.inv[0] = { id: q.item, n: q.n };
    } else {
      const dungeon = NPCS[t.npc]?.dungeon;
      if (dungeon) {
        const inside = { ...g, map: getMap(dungeon) };
        const target = questGoal(id, inside);
        const d = DUNGEONS[dungeon];
        assert.ok(d.packs.flat().some(([mob, x, z]) => mob === q.kill && x === target.x && z === target.z));
        // Siegeltore gehen beim Säubern auf: der Weg muss mit offenen Toren durchgehen
        const shut = inside.map.doorOpen;
        if (inside.map.doors) inside.map.doorOpen = new Set(inside.map.doors.map((_, i) => i));
        checkRoute(inside.map, ...d.start, target, id);
        inside.map.doorOpen = shut;
        data.quests.active[id] = questNeed(q);
        assert.equal(questGoal(id, inside).npc, 'ausgang');
      } else {
        assert.ok(map.spawns.some(s => s.mob === q.kill && s.x === t.x && s.z === t.z), id);
        data.quests.active[id] = questNeed(q);
      }
    }
    const back = questGoal(id, g);
    assert.equal(back.npc, giver.npc, id);
    assert.equal(back.action, 'Abgeben', id);
    visit(p, giver, { a: 'qdone', q: id });
  }
  assert.equal(data.quests.done[id], true, id);
  assert.equal(data.quests.active[id], undefined, id);
  assert.equal(questGoal(id, g), null, id + ' nach der Abgabe');
}
console.log(quests.length, 'Aufträge mit Annahme, Weg, Ziel und Abgabe geprüft.');

const weapons = Object.values(ITEMS).filter(d => d.slot === 'weapon');
const types = { bow: 'waldlaeufer', staff: 'magier', scepter: 'priester', knuckle: 'faust', greatsword: 'krieger' };
assert.equal(fitsClass({ slot: 'weapon' }, 'krieger'), false);
for (const d of weapons) {
  const expected = types[d.wtype] || (d.lvl < 15 ? 'vagabund' : 'krieger');
  assert.deepEqual(d.cls, [expected], d.id);
  assert.equal(canUseItem(d, { cls: expected, level: d.lvl - 1 }), false);
  for (const cls of Object.keys(CLASSES)) {
    const p = makePlayer();
    p.c.cls = cls;
    p.c.level = d.lvl;
    p.c.equip.weapon = null;
    p.c.inv[0] = { id: d.id };
    handle(p, { t: 'equip', slot: 0 });
    assert.equal(p.c.equip.weapon?.id, cls === expected ? d.id : undefined, d.id + ' ' + cls);
    assert.equal(p.c.inv[0]?.id, cls === expected ? undefined : d.id);
  }
}
const c = newChar('Probe', {});
const old = { id: 'varkhklinge', r: 4, u: 9, b: { str: 7 } };
c.cls = 'magier'; c.level = 25; c.equip.weapon = old;
c.inv.fill({ id: 'trank', n: 1 });
const p = makePlayer(c);
assert.equal(p.c.equip.weapon, null);
assert.deepEqual(p.c.returnWeapons, [old]);
const again = makePlayer(JSON.parse(JSON.stringify(p.c)));
again.c.inv[7] = null;
again.returnWeapons();
assert.deepEqual(again.c.inv[7], old);
assert.equal(again.c.returnWeapons, undefined);
for (const [cls, d] of Object.entries(CLASSES)) {
  if (!d.starter) continue;
  const p = makePlayer();
  p.c.level = 15;
  p.c.inv.fill({ id: 'trank', n: 1 });
  const choose = () => visit(p, npc('elara'), { a: 'class', cls });
  choose();
  assert.equal(p.c.cls, 'vagabund');
  p.c.inv.fill(null, 0, d.starter.length);
  choose();
  assert.equal(p.c.cls, cls);
  assert.ok(canUseItem(ITEMS[p.c.equip.weapon.id], p.c));
  assert.ok(p.c.inv.some(i => i?.id === 'holzknueppel'));
}
console.log(weapons.length, 'Waffen für alle Klassen, Klassenwechsel und alte Spielstände geprüft.');
