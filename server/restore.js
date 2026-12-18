// Einmalige Wiedergutmachung für Spielstände, die verloren gingen, als der Online-Server noch keinen
// dauerhaften Speicher hatte. Wird beim nächsten Login genau einmal angewendet (c.restored).
import { makeItem, addItem } from './inventory.js';

const WOLF_KIT = [['eisenschwert', 2, 3], ['wolfsmaske', 1, 2], ['wolfsmantel', 2, 2], ['wolfsstiefel', 1, 2], ['wolfszahnring', 1, 0]];
const RESTORE = {
  aquantor: { level: 11, gold: 2000, items: WOLF_KIT, potions: 15 },
  tsarianastasya: { level: 11, gold: 2000, items: WOLF_KIT, potions: 15 },
};

export function applyRestore(p) {
  const R = RESTORE[p.name.toLowerCase()];
  if (!R || p.c.restored) return null;
  const c = p.c;
  if (c.level < R.level) { c.level = R.level; c.xp = 0; }
  c.gold = (c.gold || 0) + R.gold;
  for (const [id, minR, up] of R.items) {
    const it = makeItem(id, 0, minR);
    if (!it) continue;
    if (up) it.u = up;
    addItem(c, it);
  }
  addItem(c, { id: 'trank', n: R.potions });
  c.restored = 'v1';
  p.recalc();
  p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  p.version++;
  return `Wiederhergestellt: Stufe ${R.level}, ${R.gold} Gold, Wolfs-Ausrüstung (+Eisenschwert) und ${R.potions} Heiltränke im Inventar. Sorry für den verlorenen Fortschritt!`;
}
