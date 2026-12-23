// Besondere Effekte auf Ausrüstung, Talenten und Sets (Build-Bausteine).
// Werte addieren sich; der Server wertet sie im Kampf aus (server/combat.js).
// Obergrenzen über alle Teile, Sets und Talente zusammen. Ohne Grenze kam die Krit-Explosion auf 235 % und machte 80 % des Gruppenschadens aus.
export const EFFECT_MAX = { boom: 60 };
export const EFFECTS = {
  ls: { name: 'Lebensraub', text: (v) => `${v} % des Schadens heilen dich`, roll: [2, 4] },
  gift: { name: 'Gift', text: (v) => `Treffer vergiften: 4 s lang jede Sekunde Schaden in Höhe von ${v} % deines Geschicks`, roll: [40, 80] },
  boom: { name: 'Krit-Explosion', text: (v) => `Krits explodieren: ${v} % Schaden an Gegnern ringsum (insgesamt höchstens ${EFFECT_MAX.boom} %)`, roll: [20, 40] },
  rush: { name: 'Tempo-Rausch', text: (v) => `Nach jedem Kill +${v} % Angriffstempo (5 s, bis 3×)`, roll: [6, 10] },
  thorns: { name: 'Dornen', text: (v) => `Angreifer erleiden ${v} % des Schadens`, roll: [16, 30] },
  mana: { name: 'Manaraub', text: (v) => `+${v} Mana bei jedem Treffer`, roll: [2, 4] },
  exec: { name: 'Henker', text: (v) => `+${v} % Schaden gegen Gegner unter 30 % Leben`, roll: [16, 30] },
  chain: { name: 'Kettenblitz', text: (v) => `${v} % Chance: Blitz springt auf 2 weitere Gegner`, roll: [8, 14] },
};
export const EFFECT_KEYS = Object.keys(EFFECTS);
export const effectText = (k, v) => (EFFECTS[k] ? `${EFFECTS[k].name}: ${EFFECTS[k].text(v)}` : `${k} ${v}`);

// Talente: ab Stufe 8, 16 und 24 je eine Wahl aus drei. Umlernen bei Meisterin Elara.
export const TALENT_TIERS = [
  { lvl: 8, opts: [
    { id: 'scharf', name: 'Scharfe Klinge', desc: '+6 % Krit-Chance', crit: 6 },
    { id: 'wucht', name: 'Wucht', desc: '+10 % Angriff und Magie', dmgPct: 10 },
    { id: 'zaeh', name: 'Zähigkeit', desc: '+16 % Leben, +10 % Verteidigung', hpPct: 16, defPct: 10 },
  ] },
  { lvl: 16, opts: [
    { id: 'blutdurst', name: 'Blutdurst', desc: 'Lebensraub 4 %', fx: { ls: 4 } },
    { id: 'raserei', name: 'Raserei', desc: 'Tempo-Rausch 10 % nach jedem Kill', fx: { rush: 10 } },
    { id: 'zerschmettern', name: 'Zerschmettern', desc: 'Krit-Explosion 36 %, +20 % Krit-Schaden', fx: { boom: 36 }, critdmg: 20 },
  ] },
  { lvl: 24, opts: [
    { id: 'henker', name: 'Henker', desc: '+36 % Schaden gegen schwache Gegner, +6 % Krit', fx: { exec: 36 }, crit: 6 },
    { id: 'sturmseele', name: 'Sturmseele', desc: 'Kettenblitz 20 %, Manaraub 2', fx: { chain: 20, mana: 2 } },
    { id: 'dornenpanzer', name: 'Dornenpanzer', desc: 'Dornen 36 %, +16 % Verteidigung', fx: { thorns: 36 }, defPct: 16 },
  ] },
];
export const TALENTS = {};
TALENT_TIERS.forEach((t, i) => t.opts.forEach((o) => { TALENTS[o.id] = { ...o, tier: i }; }));
export const talentRespecCost = (lvl) => lvl * 120;
