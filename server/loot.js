// Gemeinsame Monsterbeute und persönliche Ausrüstungswahl in Dungeontruhen.
import { ITEMS, fitsClass } from '../shared/data/items.js';
import { SET_OF } from '../shared/data/sets.js';
import { CLASSES } from '../shared/data/classes.js';
import { isEquip } from './inventory.js';

export const GEAR_CHANCE = 0.025;
const CLASS_BIAS = 0.60;
const CHEST_CLASS_CHANCE = 0.40;
const regular = d => isEquip(d) && !d.uniq && d.id !== 'walreif' && !d.fest && !SET_OF[d.id];
const gear = Object.values(ITEMS).filter(regular);
const highest = Math.max(...gear.map(d => d.lvl));
const pick = (items, random) => items[Math.floor(random() * items.length)];

// Zuerst eine Klasse wählen. Eine größere Zahl von Waffen im Katalog
// soll weder Krieger noch Gruppen mit mehrfach derselben Klasse bevorzugen.
export function worldGear(level, players, random = Math.random) {
  // Auch oberhalb der letzten regulären Ausrüstungsstufe bleibt Beute möglich.
  const floor = Math.min(level - 6, highest);
  const pool = gear.filter(d => d.lvl >= floor && d.lvl <= level + 1);
  const free = pool.filter(d => !d.cls);
  const classes = [...new Set(pool.flatMap(d => d.cls || []))];
  if (players.length && random() < CLASS_BIAS) {
    const present = [...new Set(players.map(p => p.c.cls))];
    const cls = pick(present, random);
    // Vor der Klassenwahl besteht ein Großteil der Ausrüstung aus freien Teilen.
    const matching = pool.filter(d => fitsClass(d, cls) && (d.cls || cls === 'vagabund'));
    if (matching.length) return pick(matching, random);
    if (free.length) return pick(free, random);
    // Auf hohen Stufen gibt es für Vagabunden nur noch ältere, freie Teile.
    const usable = gear.filter(d => !d.cls && d.lvl <= level + 1);
    const best = Math.max(...usable.map(d => d.lvl));
    if (usable.length) return pick(usable.filter(d => d.lvl === best), random);
  }
  // Im offenen Anteil bleibt die bisherige Gewichtung freier Teile erhalten.
  if (!classes.length || random() < free.length / pool.length) return pick(free, random);
  const cls = pick(classes, random);
  return pick(pool.filter(d => d.cls?.includes(cls)), random);
}

export function chestGear(table, cls, random = Math.random) {
  const personal = table.cls[cls] || [];
  const roll = random();
  if (roll < CHEST_CLASS_CHANCE) {
    const matching = personal.filter(id => regular(ITEMS[id]) && ITEMS[id].cls?.includes(cls));
    // Wurzelhöhle und Vagabunden haben keine eigene reguläre Dungeonserie.
    const fallback = CLASSES[cls].starter || ['eisenschwert'];
    return pick(matching.length ? matching : fallback, random);
  }
  // Bisherige Chance je neutralem Teil beibehalten, auch für den Seelenring
  // und den Schattenmantel. Kein zusätzlicher Setwurf im Klassenanteil.
  const previous = [...personal, ...table.pool];
  const neutral = previous.filter(id => !ITEMS[id].cls);
  if (neutral.length && roll < CHEST_CLASS_CHANCE + 0.30 * neutral.length / previous.length) {
    return pick(neutral, random);
  }
  return null;
}
