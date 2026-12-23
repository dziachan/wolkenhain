// Inventar-Hilfen und Gegenstands-Erzeugung (Seltenheit, Zusatzwerte).
import { ITEMS, bonusPool, even } from '../shared/data/items.js';
import { EFFECTS, EFFECT_KEYS } from '../shared/data/effects.js';
import { INVENTORY_SIZE } from '../shared/constants.js';

export function isEquip(def) {
  return def && ['weapon', 'head', 'body', 'feet', 'ring'].includes(def.slot);
}

export function addItem(c, item) {
  const def = ITEMS[item.id];
  if (!def) return false;
  if (def.stack) {
    let n = item.n || 1;
    for (const s of c.inv) {
      if (s && s.id === item.id && s.n < def.stack) {
        const add = Math.min(n, def.stack - s.n);
        s.n += add;
        n -= add;
        if (n <= 0) return true;
      }
    }
    while (n > 0) {
      const i = c.inv.indexOf(null);
      if (i < 0) return false;
      const add = Math.min(n, def.stack);
      c.inv[i] = { id: item.id, n: add };
      n -= add;
    }
    return true;
  }
  const i = c.inv.indexOf(null);
  if (i < 0) return false;
  c.inv[i] = { id: item.id, r: item.r || 0, ...(item.u ? { u: item.u } : {}), ...(item.b && Object.keys(item.b).length ? { b: item.b } : {}), ...(item.e ? { e: item.e } : {}) };
  if (c.found) c.found[item.id] = 1;   // für Sammlung und Erfolge
  return true;
}

export function freeSlots(c) {
  return c.inv.filter((s) => !s).length;
}

export function countItem(c, id) {
  let n = 0;
  for (const s of c.inv) if (s && s.id === id) n += s.n || 1;
  return n;
}

export function removeItem(c, id, n = 1) {
  for (let i = INVENTORY_SIZE - 1; i >= 0 && n > 0; i--) {
    const s = c.inv[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(n, s.n || 1);
    if (s.n) s.n -= take;
    n -= take;
    if (!s.n || s.n <= 0) c.inv[i] = null;
  }
  return n <= 0;
}

export function rollRarity(luck = 0) {
  const u = Math.random();
  if (u < 0.008 + luck * 0.03) return 3;
  if (u < 0.05 + luck * 0.12) return 2;
  if (u < 0.22 + luck * 0.2) return 1;
  return 0;
}

export function rollBonus(def, r) {
  const n = [0, 1, 2, 3][r] || 0;
  const b = {};
  const pool = bonusPool(def);
  for (let k = 0; k < n && pool.length; k++) {
    const stat = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const L = def.lvl;
    let v;
    if (stat === 'hp') v = 10 + Math.round(L * 3 * (0.7 + Math.random() * 0.6));
    else if (stat === 'mp') v = 8 + Math.round(L * 2 * (0.7 + Math.random() * 0.6));
    else if (stat === 'crit') v = 1 + Math.floor(Math.random() * 3);
    else if (stat === 'def') v = 1 + Math.round(L / 4 + Math.random() * 2);
    else if (stat === 'critdmg') v = 5 + Math.floor(Math.random() * 6) + Math.floor(L / 3);
    else if (stat === 'aspd') v = 2 + Math.floor(Math.random() * 3) + Math.floor(L / 8);
    else if (stat === 'atk' || stat === 'matk') v = 2 + Math.round(L * 0.6 * (0.7 + Math.random() * 0.6));
    else v = 1 + Math.floor(L / 7 + Math.random() * 2);
    b[stat] = Math.max(2, even(v));
  }
  return b;
}

// Alte Stücke behalten ihre Zusatzwerte, ungerade Zahlen werden zugunsten des Spielers aufgerundet.
export function evenItem(it) {
  for (const o of [it?.b, it?.e]) for (const k in o || {}) if (o[k] % 2) o[k] = 2 * Math.ceil(o[k] / 2);
  return it;
}

export function makeItem(id, luck = 0, minRarity = 0) {
  const def = ITEMS[id];
  if (!def) return null;
  if (isEquip(def)) {
    if (def.uniq) return { id, r: 4, b: {} };
    const r = Math.max(minRarity, rollRarity(luck));
    const it = { id, r, b: rollBonus(def, r) };
    // Seltene und epische Ausrüstung kann einen besonderen Effekt tragen
    if (r === 3 || (r === 2 && Math.random() < 0.4)) {
      const k = EFFECT_KEYS[Math.floor(Math.random() * EFFECT_KEYS.length)];
      const [a, b] = EFFECTS[k].roll;
      it.e = { [k]: even(a + Math.random() * (b - a)) };
    }
    return it;
  }
  return { id, n: 1 };
}

export function sellPrice(item) {
  const def = ITEMS[item.id];
  if (!def) return 0;
  if (def.slot === 'etc') return def.sell ?? def.price;
  if (def.slot === 'use') return Math.max(1, Math.floor(def.price * 0.25));
  return Math.max(1, Math.floor(def.price * 0.3 * (1 + (item.r || 0) * 0.6) * (1 + (item.u | 0) * 0.25)));
}
