// Ausrüstungs-Sets: nur als Beute zu finden (nie im Laden). Ab 2 Teilen gibt es Boni.
// Boni: crit (Krit. %), aspd (Angriffstempo %), dmgPct (Angriff und Magie %), atk, matk, hp, mp, def, str/vit/dex/int
import { EFFECTS, effectText } from './effects.js';
import { UR } from './items.js';
export const SET_COLOR = '#5fe05a';

// Jedes Set steht für eine Spielweise, nie für eine Klasse: tragen darf es jeder und alle Boni wirken bei jedem. idea = ein Satz dazu im Tooltip
const S4 = (name, lvl, items, idea, bonus) => ({ name, lvl, items, idea, bonus });
export const SETS = {
  puschel: S4('Flauschiger Puschel', 3, ['puschelkapuze', 'flauschweste', 'puschelpantoffeln'], 'Weicher Start für jeden.',
    { 2: { crit: 4 }, 3: { aspd: 8, hp: 30, ls: 2 } }),
  wolf: S4('Wolfsjäger', 8, ['wolfsmaske', 'wolfsmantel', 'wolfsstiefel', 'wolfszahnring'], 'Tempo und Biss für jeden.',
    { 2: { atk: 6, matk: 6 }, 3: { crit: 6 }, 4: { aspd: 10, dmgPct: 6, rush: 8 } }),
  kiesel: S4('Kieselräuber', 12, ['kieselhaube', 'kieselweste', 'kieselstiefel', 'kieselreif'], 'Dicke Haut für jeden.',
    { 2: { def: 14, hp: 80 }, 3: { critdmg: 20 }, 4: { aspd: 10, dmgPct: 6, boom: 20 } }),
  irrlicht: S4('Irrlicht', 16, ['irrlichthaube', 'nebelgewand', 'irrlichtsohlen', 'irrlichtring'], 'Leuchtet für jeden, der gern viele Gegner trifft.',
    { 2: { atk: 12, matk: 12 }, 3: { crit: 6 }, 4: { aspd: 10, dmgPct: 6, mana: 2, chain: 10 } }),
  sturm: S4('Sturmläufer', 19, ['sturmhelm', 'sturmharnisch', 'sturmstiefel', 'sturmring'], 'Schnell und scharf für jeden.',
    { 2: { aspd: 8 }, 3: { crit: 6, critdmg: 16 }, 4: { chain: 16, dmgPct: 8 } }),
  // ---- Große Sets: je Dungeon eines, dazu die Himmelswacht von Seraphel
  sporen: S4('Sporenkönig', 12, ['myzelhut', 'sporenmantel', 'wurzelstiefel', 'pilzring'], 'Krit und Gift: Treffer wirken nach.',
    { 2: { dex: 4, crit: 4 }, 3: { dmgPct: 6, hp: 40 }, 4: { crit: 6, gift: 50 } }),
  koralle: S4('Gezeitenwacht', 15, ['korallenkrone', 'gezeitenpanzer', 'perlensohlen', 'perlenring'], 'Mana und Kettenblitz: stark gegen viele Gegner.',
    { 2: { int: 4, mp: 60 }, 3: { atk: 16, matk: 16, mana: 2 }, 4: { dmgPct: 10, chain: 12 } }),
  nachtfels: S4('Schatten von Nachtfels', 22, ['knochenkrone', 'schattenmantel', 'schattenstiefel', 'seelenring'], 'Leben und Verteidigung: hält am meisten aus.',
    { 2: { str: 6, hp: 120 }, 3: { def: 20, atk: 16, matk: 16 }, 4: { dmgPct: 12, hp: 160, crit: 6 } }),
  frost: S4('Ewiger Frost', 26, ['eiskrone', 'frostpanzer', 'froststiefel', 'frostsiegel'], 'Tempo und Lebensraub: schnell zuschlagen und dabei heilen.',
    { 2: { atk: 12, matk: 12, aspd: 6 }, 3: { ls: 4, crit: 8 }, 4: { aspd: 10, dmgPct: 14 } }),
  himmel: S4('Himmelswacht', 30, ['himmelskranz', 'himmelsornat', 'himmelssohlen', 'himmelssiegel'], 'Wucht und Heilung: starke Treffer, starke Heilung.',
    { 2: { int: 10, heal: 30 }, 3: { atk: 44, matk: 36, mp: 120 }, 4: { dmgPct: 22, critdmg: 24, heal: 40 } }),
  // ---- Dieselben Dungeon-Sets für Stufe 30 (schwere Dungeons)
  ur_sporen: S4('Ur-Sporenkönig', 30, UR.sporen.map((x) => 'ur_' + x), 'Krit und Gift: Treffer wirken nach.',
    { 2: { dex: 10, critdmg: 16 }, 3: { crit: 6, dmgPct: 8 }, 4: { dmgPct: 6, gift: 80 } }),
  ur_koralle: S4('Ur-Gezeitenwacht', 30, UR.koralle.map((x) => 'ur_' + x), 'Mana und Kettenblitz: stark gegen viele Gegner.',
    { 2: { int: 8, mp: 120 }, 3: { atk: 32, matk: 32, mana: 4 }, 4: { dmgPct: 14, chain: 20 } }),
  ur_nachtfels: S4('Ur-Schatten von Nachtfels', 30, UR.nachtfels.map((x) => 'ur_' + x), 'Leben und Verteidigung: hält am meisten aus.',
    { 2: { str: 12, hp: 200 }, 3: { def: 30, atk: 36, matk: 44 }, 4: { dmgPct: 22, hp: 260, crit: 10 } }),
  ur_frost: S4('Ur-Frost', 30, UR.frost.map((x) => 'ur_' + x), 'Tempo und Lebensraub: schnell zuschlagen und dabei heilen.',
    { 2: { atk: 24, matk: 24, aspd: 8 }, 3: { ls: 6, crit: 10 }, 4: { aspd: 10, dmgPct: 24 } }),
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
  heal: (v) => `+${v} Heilkraft`, str: (v) => `+${v} Stärke`, vit: (v) => `+${v} Ausdauer`, dex: (v) => `+${v} Geschick`, int: (v) => `+${v} Intelligenz`,
};
export const bonusText = (b) => Object.entries(b).map(([k, v]) => (BONUS_NAMES[k] ? BONUS_NAMES[k](v) : EFFECTS[k] ? effectText(k, v) : `${k} +${v}`)).join(', ');
// Farbe der Set-Aura (komplettes Set)
export const SET_AURA = { puschel: '#ffe066', wolf: '#bfd0e8', sporen: '#c08cff', kiesel: '#ff8a4a', irrlicht: '#7fe0d0', sturm: '#7fd4ff', koralle: '#7fffe0', nachtfels: '#b06aff', frost: '#bfe8ff', himmel: '#ffe9a0', ur_sporen: '#7dff3a', ur_koralle: '#7fb0ff', ur_nachtfels: '#ff4a2a', ur_frost: '#b86aff' };
// Welches Set ist komplett angelegt?
export function completeSet(equip) {
  const n = setCounts(equip);
  for (const [s, k] of Object.entries(n)) if (k >= SETS[s].items.length) return s;
  return null;
}
