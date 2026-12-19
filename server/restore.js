// Einmalige Wiedergutmachung für Spielstände, die verloren gingen, als der Online-Server noch keinen
// dauerhaften Speicher hatte. Wird beim nächsten Login genau einmal angewendet (c.restored).
import { makeItem, addItem } from './inventory.js';

const WOLF_KIT = [['eisenschwert', 2, 3], ['wolfsmaske', 1, 2], ['wolfsmantel', 2, 2], ['wolfsstiefel', 1, 2], ['wolfszahnring', 1, 0]];
const RESTORE = {
  aquantor: { key: 'v1', level: 11, gold: 2000, items: WOLF_KIT, potions: 15 },
  tsarianastasya: { key: 'v1', level: 11, gold: 2000, items: WOLF_KIT, potions: 15 },
  // Testkonto auf Wunsch auf Stufe 30
  testacc: { key: 'lvl30', level: 30, gold: 0, items: [], potions: 0 },
  testi: { key: 'lvl15', level: 15, gold: 0, items: [], potions: 0 },
};

export function applyRestore(p) {
  const R = RESTORE[p.name.toLowerCase()];
  if (!R || String(p.c.restored || '').split(',').includes(R.key)) return null;
  const c = p.c;
  if (c.level < R.level) { c.level = R.level; c.xp = 0; }
  if (R.gold) c.gold = (c.gold || 0) + R.gold;
  for (const [id, minR, up] of R.items) {
    const it = makeItem(id, 0, minR);
    if (!it) continue;
    if (up) it.u = up;
    addItem(c, it);
  }
  if (R.potions) addItem(c, { id: 'trank', n: R.potions });
  c.restored = [c.restored, R.key].filter(Boolean).join(',');
  p.recalc();
  p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  p.version++;
  if (!R.items.length) return `Stufe ${R.level} gesetzt.`;
  return `Wiederhergestellt: Stufe ${R.level}, ${R.gold} Gold, Wolfs-Ausrüstung (+Eisenschwert) und ${R.potions} Heiltränke im Inventar. Sorry für den verlorenen Fortschritt!`;
}
