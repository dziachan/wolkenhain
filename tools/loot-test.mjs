// Reproduzierbare Beuteproben mit dem echten Spielkern. Aufruf: node tools/loot-test.mjs
import assert from 'node:assert/strict';
import { mulberry32 } from '../shared/rng.js';
import { ITEMS, fitsClass } from '../shared/data/items.js';
import { SET_OF } from '../shared/data/sets.js';
import { CLASS_ORDER } from '../shared/data/classes.js';
import { worldGear, GEAR_CHANCE } from '../server/loot.js';
import { newChar } from '../server/account.js';
import { Player, Mob, Chest } from '../server/entities.js';
import { G } from '../server/game.js';
import { Party } from '../server/party.js';

// combat.js übernimmt die Zufallsfunktion beim Import in diesen Testprozess.
Math.random = mulberry32(45678);
const { killMob } = await import('../server/combat.js');
const { handle } = await import('../server/handlers.js');
const { isEquip } = await import('../server/inventory.js');
const drops = [];
const inst = { map: { walkable: () => true }, near() {}, addDrop: d => drops.push(d),
  chests: new Map(), npcs: new Map() };
function player(cls) {
  const char = { ...newChar(cls, {}), cls, level: 30 };
  const p = new Player({ readyState: 1, send() {} }, { char });
  p.inst = inst;
  p.x = p.z = 60;
  G.players.set(p.id, p);
  return p;
}
assert.equal(GEAR_CHANCE, .025);
const classes = ['vagabund', ...CLASS_ORDER];
for (const cls of classes) {
  const team = [{ c: { cls } }];
  for (let level = 1; level <= 30; level++) {
    // Letzter Wert des gezielten Bereichs und erster Wert der offenen Auswahl.
    const targeted = worldGear(level, team, () => .599999);
    assert.ok(fitsClass(targeted, cls));
    if (level >= 15 && cls !== 'vagabund') assert.ok(targeted.cls?.includes(cls));
    for (const d of [targeted, worldGear(level, team, () => .60)]) {
      assert.ok(isEquip(d) && !d.uniq && !SET_OF[d.id] && d.id !== 'walreif');
      assert.ok(d.lvl <= level + 1);
    }
  }
}

const leader = player('priester');
function sample(group) {
  const mob = new Mob('sterngeist', 60, 60, inst);
  const hits = Object.fromEntries(CLASS_ORDER.map(cls => [cls, 0]));
  const n = 100000;
  let total = 0;
  for (let i = 0; i < n; i++) {
    drops.length = 0;
    G.now += 2000;
    mob.reset();
    killMob(mob, leader);
    const gear = drops.filter(d => isEquip(ITEMS[d.item.id]));
    assert.ok(gear.length <= 1);
    if (!gear.length) continue;
    const d = gear[0];
    assert.equal(d.owner, leader.tagKey());
    const def = ITEMS[d.item.id];
    assert.equal(def.lvl, 22);
    assert.ok(!def.uniq && !SET_OF[def.id]);
    hits[def.cls[0]]++;
    total++;
  }
  assert.ok(Math.abs(total / n - .025) < .002);
  // Sterngeist: gleich viele Chancen je Klasse im offenen Anteil von 40 %.
  for (const cls of CLASS_ORDER) {
    const expected = .4 / 5 + (group.includes(cls) ? .6 / group.length : 0);
    assert.ok(Math.abs(hits[cls] / total - expected) < .04, cls);
  }
  console.log(group, total, 'Ausrüstungsteile bei', n, 'Sterngeistern', hits);
}
sample(['priester']);
const party = leader.party = new Party(leader);
for (const cls of ['krieger','krieger','magier','faust']) {
  const p = player(cls);
  p.party = party;
  party.members.push(p);
  if (cls === 'magier') p.dead = true;
  if (cls === 'faust') p.x += 50;
}
sample(['priester','krieger']);

// Persönliche Truhen über den NPC-Handler öffnen. Die separaten Setwürfe
// (40 % und 6 %) sowie die alten Setanteile im Zusatzbeutel bleiben erhalten.
for (const dungeon of ['wurzelhoehle','gruft','korallentempel','frostzitadelle']) {
  for (const cls of classes) {
    const p = player(cls);
    const chest = new Chest(60, 60, dungeon);
    inst.chests.set(chest.id, chest);
    const n = 4000;
    let gear = 0, sets = 0, opened = 0;
    p.send = m => {
      if (m.t !== 'loot') return;
      opened++;
      for (const it of m.items) {
        const d = ITEMS[it.id];
        assert.ok(d && !d.uniq);
        if (SET_OF[it.id]) sets++;
        else if (d.cls) {
          assert.ok(fitsClass(d, cls));
          gear++;
        }
      }
    };
    for (let i = 0; i < n; i++) {
      p.c.inv.fill(null);
      p.chestsOpened.clear();
      handle(p, { t:'npc', id:chest.id });
    }
    handle(p, { t:'npc', id:chest.id });
    assert.equal(opened, n);
    assert.ok(Math.abs(gear / n - .4) < .04, dungeon + ' ' + cls);
    let additional = 0;
    if (dungeon === 'gruft' && cls === 'vagabund') additional = .15;
    if (dungeon === 'frostzitadelle') additional = cls === 'vagabund' ? .3 : cls === 'krieger' ? .1 : .15;
    assert.ok(Math.abs(sets / n - (.46 + additional)) < .045, dungeon + ' Set ' + cls);
  }
  console.log(dungeon, '· Klassenausrüstung und Setchancen für alle Klassen geprüft.');
}
