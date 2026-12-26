// Balance-Formeln — einzige Quelle für Spielzahlen (Server rechnet, Client zeigt an).
import { ITEMS, WEAPON_TYPES, even } from './data/items.js';
import { CLASSES } from './data/classes.js';
import { RARITY, EQUIP_SLOTS, MAX_LEVEL } from './constants.js';
import { KIT, pathOf } from './data/paths.js';
import { REFINE_BONUS } from './data/refine.js';
import { setBonusTotal } from './data/sets.js';
import { EFFECTS, EFFECT_MAX, TALENTS } from './data/effects.js';

export const XP_RATE = 1.0;

export const mobXp = (L) => Math.round(5 * Math.pow(L, 1.35) + 5);
// Richtwerte in gleichstufigen Standardmonstern. Die Abschnitte zielen solo auf
// 10, 30, 60, 120, 210 und 300 Minuten. Ab Stufe 25 dauern die Kämpfe länger.
const LEVEL_KILLS = [
  10, 14, 18, 22,             // 1 → 5
  23, 24, 25, 27, 28,         // 5 → 10
  31, 34, 37, 41, 47,         // 10 → 15
  56, 67, 78, 87, 94,         // 15 → 20
  101, 107, 112, 115, 117,    // 20 → 25
  118, 118, 119, 119, 119,    // 25 → 30
];
export const killsToNext = (L) => LEVEL_KILLS[L - 1] ?? Infinity;
export const xpToNext = (L) => (L >= MAX_LEVEL ? Infinity : Math.round(mobXp(L) * killsToNext(L)));
export const mobHp = (L) => Math.round(32 + L * 15 + L * L * 0.65);
export const mobAtk = (L) => Math.round(6 + L * 4.2 + L * L * 0.12);
export const mobDef = (L) => Math.round(L * 2);

export const statPointsTotal = (level) => (level - 1) * 2;
export const skillPointsTotal = (level) => level; // Stufe 1 = 1 Punkt (steckt in Kräftiger Hieb)

export const BASE_STATS = { str: 5, vit: 5, dex: 5, int: 5 };

export function usedStatPoints(stats) {
  return stats.str + stats.vit + stats.dex + stats.int - 20;
}
export function freeStatPoints(c) {
  return statPointsTotal(c.level) - usedStatPoints(c.stats);
}
export function freeSkillPoints(c) {
  let used = 0;
  for (const [k, v] of Object.entries(c.skills || {})) used += KIT[k] ? v - 1 : v;   // Rang 1 der Weg-Fertigkeiten ist gratis
  return skillPointsTotal(c.level) - used;
}

export function itemStats(inst) {
  const d = ITEMS[inst.id];
  const out = {};
  if (!d || !d.stats) return out;
  const m = RARITY[inst.r || 0].mul * (1 + (REFINE_BONUS[inst.u | 0] || 0));
  for (const [k, v] of Object.entries(d.stats)) out[k] = even(v * m);
  for (const [k, v] of Object.entries(inst.b || {})) out[k] = (out[k] || 0) + v;
  return out;
}

export function mitigate(dmg, def) {
  return dmg * (60 / (60 + Math.max(0, def)));
}

// Abgeleitete Werte eines Charakters inkl. Ausrüstung und Buffs.
export function computeStats(c, buffs = []) {
  const cls = CLASSES[c.cls] || CLASSES.vagabund;
  const g = { atk: 0, matk: 0, def: 0, hp: 0, mp: 0, str: 0, vit: 0, dex: 0, int: 0, crit: 0, aspd: 0, heal: 0, critdmg: 0 };
  for (const slot of EQUIP_SLOTS) {
    const inst = c.equip?.[slot];
    if (!inst) continue;
    const s = itemStats(inst);
    for (const k in s) g[k] = (g[k] || 0) + s[k];
  }
  // Effekte (Lebensraub, Krit-Explosion …) von Ausrüstung, Sets und Talenten
  const fx = {};
  const addFx = (o) => { for (const k in o || {}) fx[k] = (fx[k] || 0) + o[k]; };
  for (const slot of EQUIP_SLOTS) { const inst = c.equip?.[slot]; if (inst) { addFx(ITEMS[inst.id]?.fx); addFx(inst.e); } }
  // Set-Boni (dmgPct wirkt wie ein Angriffs-/Magie-Buff)
  const setB = setBonusTotal(c.equip);
  for (const k in setB) {
    if (EFFECTS[k]) fx[k] = (fx[k] || 0) + setB[k];
    else if (k !== 'dmgPct') g[k] = (g[k] || 0) + setB[k];
  }
  // Talente
  let tDmg = 0, tHp = 0, tDef = 0;
  for (const id of Object.values(c.talents || {})) {
    const T = TALENTS[id];
    if (!T) continue;
    g.crit += T.crit || 0; g.critdmg += T.critdmg || 0;
    tDmg += T.dmgPct || 0; tHp += T.hpPct || 0; tDef += T.defPct || 0;
    addFx(T.fx);
  }
  for (const k in EFFECT_MAX) if (fx[k] > EFFECT_MAX[k]) fx[k] = EFFECT_MAX[k];
  const STR = c.stats.str + g.str, VIT = c.stats.vit + g.vit, DEX = c.stats.dex + g.dex, INT = c.stats.int + g.int;
  const L = c.level;
  const wdef = c.equip?.weapon ? ITEMS[c.equip.weapon.id] : null;
  const wtype = wdef ? wdef.wtype : 'fist';
  const W = WEAPON_TYPES[wtype];

  tHp += c.paragon || 0;   // Paragon: +1 % Leben und +1 % Schaden je Stufe
  let aspdB = 0;
  let atkPct = ((setB.dmgPct || 0) + tDmg + (c.paragon || 0)) / 100, defPct = tDef / 100, dmgTaken = 0, critB = 0;
  for (const b of buffs) {
    atkPct += b.atkPct || 0;
    defPct += b.defPct || 0;
    dmgTaken += b.dmgTaken || 0;
    critB += b.crit || 0;
    aspdB += b.aspd || 0;
  }

  const tank = pathOf(c)?.tank || {};   // Beschützer-Wege: mehr Leben, Verteidigung und Bedrohung
  const physMain = W.ranged && !W.magic ? DEX * 2 + STR * 0.5 : STR * 2 + DEX * 0.3;
  const out = {
    str: STR, vit: VIT, dex: DEX, int: INT,
    maxHp: even(((60 + L * 18 + VIT * 10) * cls.hpMul + g.hp) * (tank.hp || 1) * (1 + tHp / 100)),
    maxMp: even((30 + L * 6 + INT * 6) * cls.mpMul + g.mp),
    atk: even((g.atk + L + physMain) * (1 + atkPct)),
    matk: even((g.matk + L + INT * 2.5) * (1 + atkPct)),
    // Großschwert: zweihändig, kein Schild – weniger Verteidigung, dafür kein Tank-Bedrohungsbonus
    def: even((g.def + VIT + Math.floor(L / 2)) * (1 + defPct) * (wtype === 'greatsword' ? 0.8 : 1) * (tank.def || 1)),
    crit: Math.min(60, 3 + DEX * 0.3 + g.crit + critB),
    heal: g.heal,
    critDmg: 1.8 + ((g.critdmg || 0) + INT * (cls.intCrit || 0)) / 100,
    fx,
    interval: W.interval * (1 - Math.min(0.45, DEX * 0.008 + g.aspd / 100)) * (1 - Math.min(0.4, aspdB)),
    range: W.range,
    auto: cls.auto || 1,   // Kraft normaler Treffer
    cdMul: cls.auto ? 1 - 0.4 * (1 - (1 - Math.min(0.45, DEX * 0.008 + g.aspd / 100)) * (1 - Math.min(0.4, aspdB))) : 1,   // Zauberklassen: Tempo verkürzt Zauber- und Abklingzeit
    wtype,
    ranged: W.ranged,
    magic: W.magic,
    proj: W.proj || null,
    dmgTaken: Math.min(0.8, dmgTaken),
    threatMul: wtype === 'greatsword' ? Math.min(cls.threatMul, 1.1) : cls.threatMul * (tank.threat || 1),
    hitBonus: DEX,
  };
  return out;
}

// Trefferchance gegen ein Monster (in Prozent zu verfehlen)
export function missChance(attackerLevel, dex, targetLevel) {
  const m = 5 + (targetLevel - attackerLevel) * 3 - dex * 0.15;
  return Math.max(2, Math.min(45, m)) / 100;
}

export function mobStats(def) {
  const L = def.lvl;
  return {
    maxHp: Math.round(mobHp(L) * def.hpMul),
    atk: Math.round(mobAtk(L) * def.atkMul),
    def: Math.round(mobDef(L) * def.defMul),
    xp: Math.round(mobXp(L) * def.xpMul),
  };
}

// Erfahrungsfaktor je nach Stufenunterschied (Spieler - Monster)
export function levelDiffXp(playerLvl, mobLvl) {
  const d = playerLvl - mobLvl;
  if (d <= 2) return d < -5 ? 1.25 : 1;
  if (d <= 5) return 1 - (d - 2) * 0.15;
  return 0.2;
}

export function nameColorFor(playerLvl, mobLvl) {
  const d = mobLvl - playerLvl;
  if (d >= 5) return '#ff4d4d';
  if (d >= 3) return '#ff9a3a';
  if (d >= -2) return '#ffe066';
  if (d >= -6) return '#7dff7a';
  return '#b8b8b8';
}

// Geschätzter Schaden pro Sekunde (für Anzeige und Vergleich): normale Angriffe, bei Zauberklassen die Kraft ihrer Zauber
export function estimateDps(s) {
  const base = s.magic ? s.matk : s.atk;
  const crit = Math.min(60, s.crit) / 100;
  return (base * (1 + crit * (s.critDmg - 1)) * (1 + (s.fx?.boom || 0) / 100 * crit * 0.6)) / (s.auto < 1 ? s.cdMul : s.interval);
}
