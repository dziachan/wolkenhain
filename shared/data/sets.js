// Ausrüstungs-Sets: nur als Beute zu finden (nie im Laden). Ab 2 Teilen gibt es Boni.
// Boni: crit (Krit. %), aspd (Angriffstempo %), dmgPct (Angriff und Magie %), atk, matk, hp, mp, def, str/vit/dex/int
import { EFFECTS, effectText } from './effects.js';
export const SET_COLOR = '#5fe05a';

export const SETS = {
  puschel: {
    name: 'Flauschiger Puschel', lvl: 3,
    items: ['puschelkapuze', 'flauschweste', 'puschelpantoffeln'],
    bonus: { 2: { crit: 3 }, 3: { aspd: 8, hp: 30, ls: 2 } },
  },
  wolf: {
    name: 'Wolfsjäger', lvl: 8,
    items: ['wolfsmaske', 'wolfsmantel', 'wolfsstiefel', 'wolfszahnring'],
    bonus: { 2: { atk: 6, matk: 6 }, 3: { crit: 5 }, 4: { aspd: 10, dmgPct: 5, rush: 8 } },
  },
  sporen: {
    name: 'Sporenkönig', lvl: 12,
    items: ['myzelhut', 'sporenmantel', 'wurzelstiefel', 'pilzring', 'dornenklinge'],
    bonus: { 2: { crit: 4, hp: 60 }, 3: { dmgPct: 8 }, 4: { aspd: 12 }, 5: { crit: 6, atk: 15, matk: 15, boom: 30 } },
  },
  irrlicht: {
    name: 'Irrlicht', lvl: 16,
    items: ['irrlichthaube', 'nebelgewand', 'irrlichtsohlen', 'irrlichtring'],
    bonus: { 2: { atk: 12, matk: 12 }, 3: { crit: 6 }, 4: { aspd: 12, dmgPct: 8, mana: 3, chain: 10 } },
  },
  kiesel: {
    name: 'Kieselräuber', lvl: 12,
    items: ['kieselhaube', 'kieselweste', 'kieselstiefel', 'kieselreif'],
    bonus: { 2: { def: 15, hp: 80 }, 3: { critdmg: 20 }, 4: { aspd: 10, dmgPct: 6, boom: 20 } },
  },
  sturm: {
    name: 'Sturmläufer', lvl: 19,
    items: ['sturmhelm', 'sturmharnisch', 'sturmstiefel', 'sturmring'],
    bonus: { 2: { aspd: 8 }, 3: { crit: 7, critdmg: 15 }, 4: { chain: 18, dmgPct: 8 } },
  },
  koralle: {
    name: 'Gezeitenwacht', lvl: 15,
    items: ['korallenkrone', 'gezeitenpanzer', 'perlensohlen', 'perlenring'],
    bonus: { 2: { hp: 90, def: 10 }, 3: { crit: 5, ls: 2 }, 4: { aspd: 12, dmgPct: 9, mana: 3 } },
  },
  frost: {
    name: 'Ewiger Frost', lvl: 26,
    items: ['eiskrone', 'frostpanzer', 'froststiefel', 'frostsiegel'],
    bonus: { 2: { atk: 20, matk: 20, hp: 120 }, 3: { crit: 7, critdmg: 25 }, 4: { aspd: 15, dmgPct: 14, chain: 15 } },
  },
  nachtfels: {
    name: 'Schatten von Nachtfels', lvl: 22,
    items: ['knochenkrone', 'schattenmantel', 'schattenstiefel', 'seelenring'],
    bonus: { 2: { crit: 5, hp: 100 }, 3: { dmgPct: 12 }, 4: { aspd: 15, crit: 5, ls: 4 } },
  },
};

// Für jedes Teil: zu welchem Set es gehört
export const SET_OF = {};
for (const [id, S] of Object.entries(SETS)) for (const it of S.items) SET_OF[it] = id;

// Angelegte Teile je Set zählen
export function setCounts(equip) {
  const n = {};
  for (const inst of Object.values(equip || {})) {
    const s = inst && SET_OF[inst.id];
    if (s) n[s] = (n[s] || 0) + 1;
  }
  return n;
}

// Alle aktiven Boni zusammengerechnet
export function setBonusTotal(equip) {
  const out = {};
  for (const [s, n] of Object.entries(setCounts(equip))) {
    for (const [tier, b] of Object.entries(SETS[s].bonus)) {
      if (n < +tier) continue;
      for (const [k, v] of Object.entries(b)) out[k] = (out[k] || 0) + v;
    }
  }
  return out;
}

export const BONUS_NAMES = {
  crit: (v) => `+${v} % Kritisch`, critdmg: (v) => `+${v} % Krit-Schaden`, aspd: (v) => `+${v} % Angriffstempo`, dmgPct: (v) => `+${v} % Angriff & Magie`,
  atk: (v) => `+${v} Angriff`, matk: (v) => `+${v} Magie`, hp: (v) => `+${v} Leben`, mp: (v) => `+${v} Mana`, def: (v) => `+${v} Verteidigung`,
  str: (v) => `+${v} Stärke`, vit: (v) => `+${v} Ausdauer`, dex: (v) => `+${v} Geschick`, int: (v) => `+${v} Intelligenz`,
};
export const bonusText = (b) => Object.entries(b).map(([k, v]) => (BONUS_NAMES[k] ? BONUS_NAMES[k](v) : EFFECTS[k] ? effectText(k, v) : `${k} +${v}`)).join(', ');
// Farbe der Set-Aura (komplettes Set)
export const SET_AURA = { puschel: '#ffe066', wolf: '#bfd0e8', sporen: '#c08cff', kiesel: '#ff8a4a', irrlicht: '#7fe0d0', sturm: '#7fd4ff', nachtfels: '#b06aff' };
// Welches Set ist komplett angelegt?
export function completeSet(equip) {
  const n = setCounts(equip);
  for (const [s, k] of Object.entries(n)) if (k >= SETS[s].items.length) return s;
  return null;
}
