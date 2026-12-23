// Erfolge mit Titeln. Zähler liegen im Charakter: c.kills (Monster-ID → Anzahl, dazu _total, _champ, _maxu, _set), c.found (Gegenstände).
import { ITEMS } from './items.js';
import { MOBS } from './mobs.js';

const rareIds = Object.keys(MOBS).filter((k) => MOBS[k].rare && !MOBS[k].skull);
const eliteIds = Object.keys(MOBS).filter((k) => MOBS[k].skull);
const k = (c, id) => c.kills?.[id] || 0;
const uniqFound = (c) => Object.keys(c.found || {}).filter((id) => ITEMS[id]?.uniq).length;

export const ACHIEVEMENTS = [
  { id: 'puschel100', name: 'Puschelplage', desc: '100 Puschel besiegt', title: 'Puschelschreck', goal: 100, stat: (c) => k(c, 'puschel') },
  { id: 'kills500', name: 'Fleißiger Jäger', desc: '500 Monster besiegt', title: 'Jäger', goal: 500, stat: (c) => k(c, '_total') },
  { id: 'kills2500', name: 'Unermüdlich', desc: '2500 Monster besiegt', title: 'Der Unermüdliche', goal: 2500, stat: (c) => k(c, '_total') },
  { id: 'champ10', name: 'Championjäger', desc: '10 Champions besiegt', title: 'Championjäger', goal: 10, stat: (c) => k(c, '_champ') },
  { id: 'champ100', name: 'Schrecken der Champions', desc: '100 Champions besiegt', title: 'Championschreck', goal: 100, stat: (c) => k(c, '_champ') },
  { id: 'rare3', name: 'Trophäenjäger', desc: '3 verschiedene seltene Monster besiegt', title: 'Trophäenjäger', goal: 3, stat: (c) => rareIds.filter((id) => k(c, id)).length },
  { id: 'rare6', name: 'Legende der Wildnis', desc: `Alle ${rareIds.length} seltenen Monster besiegt`, title: 'Legende der Wildnis', goal: rareIds.length, stat: (c) => rareIds.filter((id) => k(c, id)).length },
  { id: 'elite1', name: 'Totenkopfjäger', desc: 'Einen Elite-Gegner besiegt', title: 'Totenkopfjäger', goal: 1, stat: (c) => eliteIds.filter((id) => k(c, id)).length },
  { id: 'elite6', name: 'Schrecken der Elite', desc: `Alle ${eliteIds.length} Elite-Gegner besiegt`, title: 'Schrecken der Elite', goal: eliteIds.length, stat: (c) => eliteIds.filter((id) => k(c, id)).length },
  { id: 'uniq1', name: 'Legendärer Fund', desc: 'Ein legendäres Unikat gefunden', title: 'Glückspilz', goal: 1, stat: uniqFound },
  { id: 'uniq5', name: 'Schatzjäger', desc: '5 verschiedene Unikate gefunden', title: 'Schatzjäger', goal: 5, stat: uniqFound },
  { id: 'set1', name: 'Wie aus einem Guss', desc: 'Ein Set vollständig angelegt', title: 'Modebewusst', goal: 1, stat: (c) => k(c, '_set') },
  { id: 'refine7', name: 'Funkenschmied', desc: 'Einen Gegenstand auf +7 veredelt', title: 'Funkenschmied', goal: 7, stat: (c) => k(c, '_maxu') },
  { id: 'refine10', name: 'Legende der Esse', desc: 'Einen Gegenstand auf +10 veredelt', title: 'Meisterschmied', goal: 10, stat: (c) => k(c, '_maxu') },
  { id: 'lvl15', name: 'Bestimmung', desc: 'Stufe 15 erreicht', title: 'Abenteurer', goal: 15, stat: (c) => c.level },
  { id: 'lvl30', name: 'Gipfelstürmer', desc: 'Stufe 30 erreicht', title: 'Held von Wolkenhain', goal: 30, stat: (c) => c.level },
  { id: 'kings', name: 'Königsbezwinger', desc: 'Pilzkönig und Knochenkönig besiegt', title: 'Königsbezwinger', goal: 2, stat: (c) => (k(c, 'pilzkoenig') ? 1 : 0) + (k(c, 'knochenkoenig') ? 1 : 0) },
];
export const ACH = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
