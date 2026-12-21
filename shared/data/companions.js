// Begleiter: kleine Wesen, die hinter dir herschweben und Beute einsammeln.
// Die Figuren sind vorerst Platzhalter aus Grundformen (client/render/companion.js).
export const PET_LEVEL = 5;        // ab Stufe 5 bei Stallmeisterin Hanni
export const PET_PRICE = 1500;     // der erste ist geschenkt, jeder weitere kostet Gold
export const PET_RANGE = 9;        // so weit um dich herum sammelt der Begleiter (Meter)

export const PETS = {
  woelkchen: { name: 'Wölkchen', icon: '☁️', c: '#ffffff', c2: '#9fd8ff', shape: 'cloud', desc: 'Ein flauschiges Wölkchen mit Knopfaugen.' },
  funkenfee: { name: 'Funkenfee', icon: '✨', c: '#ffd45a', c2: '#ff8a3a', shape: 'spark', desc: 'Eine summende Lichtkugel mit Libellenflügeln.' },
  moosling: { name: 'Moosling', icon: '🌱', c: '#7cc95a', c2: '#3f8a3a', shape: 'moss', desc: 'Ein runder Mooskobold mit Blattschopf.' },
};

// Was der Begleiter einsammeln soll (Einstellung pro Charakter)
export const PET_CATEGORIES = [
  ['gear', 'Ausrüstung'],
  ['set', 'Set-Teile und Unikate'],
  ['use', 'Tränke und Rollen'],
  ['etc', 'Plunder und Material'],
  ['stone', 'Funkelsteine und Schutzrollen'],
];
export const PET_RARITY = ['alle', 'ab Ungewöhnlich', 'ab Selten', 'ab Episch'];
export const PET_FILTER_DEFAULT = { gear: true, minR: 0, set: true, use: true, etc: true, stone: true };

const GEAR = ['weapon', 'head', 'body', 'feet', 'ring'];
export function petCategory(item, ITEMS, SET_OF) {
  const d = ITEMS[item.id];
  if (!d) return null;
  if (item.id === 'funkelstein' || item.id === 'schutzrolle') return 'stone';
  if (GEAR.includes(d.slot)) return SET_OF[item.id] || d.uniq || item.r === 4 ? 'set' : 'gear';
  if (d.slot === 'use') return 'use';
  return 'etc';
}
export function petWants(filter, item, ITEMS, SET_OF) {
  const f = { ...PET_FILTER_DEFAULT, ...(filter || {}) };
  const cat = petCategory(item, ITEMS, SET_OF);
  if (!cat || !f[cat]) return false;
  if (cat === 'gear' && (item.r || 0) < (f.minR || 0)) return false;
  return true;
}
