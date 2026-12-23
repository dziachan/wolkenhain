// Regeln für Ausrüstung, Fundorte, Elite-Gegner und Questangebot. Ohne Server: node tools/stats-test.mjs
import assert from 'node:assert/strict';
import { ITEMS, bonusPool, fitsClass } from '../shared/data/items.js';
import { SETS, SET_OF, setBonusTotal } from '../shared/data/sets.js';
import { MOBS } from '../shared/data/mobs.js';
import { QUESTS, QUEST_BELOW, questAvailable, questNeed } from '../shared/data/npcs.js';
import { CHEST_LOOT, HARD_LOOT, HARD_LEVEL } from '../shared/data/chests.js';
import { EFFECTS, TALENTS } from '../shared/data/effects.js';
import { sourcesOf, mobPlace } from '../shared/data/sources.js';
import { DUNGEONS, getMap } from '../shared/maps.js';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { makeItem } from '../server/inventory.js';

const gear = Object.values(ITEMS).filter((d) => ['weapon', 'head', 'body', 'feet', 'ring'].includes(d.slot)), CLASSES = ['krieger', 'faust', 'magier', 'waldlaeufer', 'priester'];
const odd = (o) => Object.entries(o || {}).filter(([, v]) => v % 2);

// 1. Nur gerade Zahlen: Grundwerte, Unikate, Set-Boni und ausgewürfelte Boni
for (const d of gear) { assert.deepEqual(odd(d.stats), [], d.id + ' ungerade'); assert.deepEqual(odd(d.fx), [], d.id + ' Effekt ungerade'); }
for (const [id, s] of Object.entries(SETS)) for (const b of Object.values(s.bonus)) assert.deepEqual(odd(b), [], 'Set ' + id);
for (const d of gear) for (let k = 0; k < 40; k++) { const it = makeItem(d.id, 0, 3); assert.deepEqual(odd(it.b), [], d.id + ' Bonus'); assert.deepEqual(odd(it.e), [], d.id + ' Effekt'); }

// 2. Jeder Platz hat eine Aufgabe, und höhere Stufe ist innerhalb derselben Art immer spürbar besser
for (const d of gear) {
  const s = d.stats;
  if (d.slot === 'weapon') assert.ok((s.atk || s.matk) && !s.def, d.id + ': Waffe = Schaden');
  if (d.slot === 'body') assert.ok(s.def && s.hp && !s.atk && !s.matk && !s.crit && !s.aspd, d.id + ': Rüstung = Leben und Verteidigung');
  if (d.slot === 'ring') assert.ok(!s.def && (s.crit || s.aspd || s.hp || s.heal || s.mp || s.critdmg), d.id + ': Ring');
  assert.ok(bonusPool(d).length >= 3, d.id);
}
const wtypes = [...new Set(gear.filter((d) => d.slot === 'weapon').map((d) => d.wtype))];
for (const w of wtypes) {
  const l = gear.filter((d) => d.wtype === w && !d.uniq).sort((a, b) => a.lvl - b.lvl);
  for (let i = 1; i < l.length; i++) if (l[i].lvl > l[i - 1].lvl) assert.ok(Math.max(l[i].stats.atk || 0, l[i].stats.matk || 0) > Math.max(l[i - 1].stats.atk || 0, l[i - 1].stats.matk || 0), l[i - 1].id + ' → ' + l[i].id);
}
for (const base of ['sporen', 'koralle', 'nachtfels', 'frost']) for (const [i, id] of SETS[base].items.entries()) {
  const u = ITEMS[SETS['ur_' + base].items[i]];
  assert.ok(u && u.lvl === 30, id + ' ohne Ur-Fassung');
  for (const [k, v] of Object.entries(ITEMS[id].stats)) assert.ok((u.stats[k] || 0) >= v, u.id + ' ' + k);
}

// 3. Sets gehören keiner Klasse: alle Boni wirken bei jedem und helfen Angriff und Magie gleich. Jede Klasse hat einen Elite-Gegner in der Oberwelt mit ihrer besten Waffe
const skulls = Object.values(MOBS).filter((m) => m.skull);
for (const cls of CLASSES) {
  for (const [id, s] of Object.entries(SETS)) {
    assert.ok(!('cls' in s) && s.idea, 'Set ' + id + ' darf keiner Klasse gehören');
    const equip = Object.fromEntries(s.items.map((it) => [ITEMS[it].slot, { id: it, r: 1, b: {} }])), all = setBonusTotal(equip);
    for (const b of Object.values(s.bonus)) for (const k of Object.keys(b)) assert.ok(all[k] >= b[k], id + ' ' + k);
    assert.equal(!!all.atk, !!all.matk, id + ': Angriff und Magie nur gemeinsam');
    for (const it of s.items) assert.ok(fitsClass(ITEMS[it], cls), it + ' für ' + cls);
  }
  const best = gear.filter((d) => d.elite && fitsClass(d, cls));
  assert.ok(best.length, 'Elite-Waffe für ' + cls);
  for (const d of best) { assert.equal(d.lvl, 30); assert.ok(skulls.some((m) => m.wants === cls && m.drops.some(([id]) => id === d.id)), d.id + ' ohne Elite-Gegner'); }
}
for (const m of skulls) {
  const at = mobPlace(m.id), map = getMap(at.map);
  assert.ok(map.walkable(at.x, at.z), m.id + ' steht im Hindernis');
  for (const s of map.spawns) if (s.mob !== m.id) assert.ok(Math.hypot(s.x - at.x, s.z - at.z) > s.r + 6, `${m.id} steht im Gebiet von ${s.mob}`);
}

// 4. Jedes Ausrüstungsteil hat einen Fundort
const lost = gear.filter((d) => !sourcesOf(d.id).length).map((d) => d.id);
assert.deepEqual(lost, [], 'ohne Fundort');

// 5. Jeder Dungeon gibt nur sein eigenes Set, schwer dasselbe als Ur-Set
for (const id of Object.keys(DUNGEONS)) {
  assert.equal(HARD_LOOT[id].set, 'ur_' + CHEST_LOOT[id].set); assert.ok(SETS[HARD_LOOT[id].set]);
  for (const L of [CHEST_LOOT[id], HARD_LOOT[id]]) for (const x of [...L.pool, ...L.rare, ...Object.values(L.cls).flat()]) assert.ok(!SET_OF[x] || SET_OF[x] === L.set, `${id}: ${x} gehört zu ${SET_OF[x]}`);
}
assert.equal(HARD_LEVEL, 30);

// 6. Alte Spielstände: ungerade Werte werden beim Laden gerade, nichts geht verloren
const c = newChar('Alt', {}); c.level = 30;
c.inv[0] = { id: 'runenklinge', r: 3, u: 4, b: { atk: 7, str: 3 }, e: { boom: 23 } };
c.equip.ring = { id: 'goldring', r: 2, u: 1, b: { crit: 1 } };
const p = new Player(null, { char: c });
assert.deepEqual([p.c.inv[0].id, p.c.inv[0].r, p.c.inv[0].u], ['runenklinge', 3, 4]);
assert.deepEqual(odd(p.c.inv[0].b), []); assert.ok(p.c.inv[0].b.atk >= 6 && p.c.inv[0].b.str >= 2 && p.c.equip.ring.b.crit >= 2);

// 7. Auftragsangebot: höchstens QUEST_BELOW Stufen unter der eigenen, auf jeder Stufe genug
let least = 99;
for (let level = 1; level <= 30; level++) {
  const ch = newChar('Q', {}); ch.level = level;
  for (const [id, q] of Object.entries(QUESTS)) if (q.lvl < level - QUEST_BELOW) ch.quests.done[id] = true;   // alles Frühere erledigt
  const open = Object.entries(QUESTS).filter(([id, q]) => questAvailable(q, id, ch));
  for (const [id, q] of open) assert.ok(q.lvl <= level && q.lvl >= level - QUEST_BELOW, `${id} (Stufe ${q.lvl}) auf Stufe ${level}`);
  assert.ok(open.length >= 3, `nur ${open.length} Aufträge auf Stufe ${level}`);
  least = Math.min(least, open.length);
}
for (const [id, q] of Object.entries(QUESTS)) { assert.ok(questNeed(q) > 0, id); if (q.kill) assert.ok(MOBS[q.kill], id); }
assert.ok(Object.values(QUESTS).filter((q) => q.lvl >= 24).length >= 20);
console.log(`${gear.length} Ausrüstungsteile, ${skulls.length} Elite-Gegner, ${Object.keys(SETS).length} Sets, ${Object.keys(QUESTS).length} Aufträge (mindestens ${least} je Stufe) geprüft.`);
