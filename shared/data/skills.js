// Unterstützende Fertigkeiten. Die Angriffe der Klassen stecken im Hauptskill (paths.js).
// Werte als [Basis, proStufe] → wert(lv) = Basis + proStufe*(lv-1).
// type: melee | target | ally | self | aoeSelf | ground | party

const S = {};
// sc: zusätzliche Wirkung je Statuspunkt (Stärke, Geschick, Intelligenz, Ausdauer). Dadurch lohnen sich
// verschiedene Builds pro Klasse, z. B. Faustkämpfer mit Geschick (Krit-Serien) oder Stärke (Umhauen),
// Priester mit Intelligenz (Heilung) oder Stärke (Kampfpriester), Krieger mit Ausdauer (Tank mit Schaden).
export const SC_NAMES = { str: 'Stärke', dex: 'Geschick', int: 'Intelligenz', vit: 'Ausdauer' };
export function scaleText(def) {
  if (!def.sc) return '';
  return Object.entries(def.sc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${SC_NAMES[k]} ${'★'.repeat(v >= 1.5 ? 3 : v >= 1 ? 2 : 1)}`).join(' · ');
}
function sk(id, o) {
  S[id] = { id, max: 5, cast: 0, range: 0, cd: 5, mp: [5, 1], ...o };
}

// ---------- Vagabund ----------
sk('v_hieb', {
  sc: { str: 1.0 },
  name: 'Kräftiger Hieb', cls: 'vagabund', req: 1, type: 'melee', cd: 5, mp: [5, 1],
  dmg: [1.7, 0.22], fx: 'slash', icon: { k: 'slash', c: '#ffcf5a' },
  desc: (v) => `Ein wuchtiger Schlag für ${pct(v.dmg)} Angriffsschaden.`,
});
sk('v_stein', {
  sc: { dex: 1.0 },
  name: 'Steinwurf', cls: 'vagabund', req: 3, type: 'target', range: 9, cd: 6, mp: [4, 1],
  dmg: [1.15, 0.15], proj: 'rock', icon: { k: 'rock', c: '#b9b2a6' },
  desc: (v) => `Wirft einen Stein auf ein Ziel in Reichweite für ${pct(v.dmg)} Schaden. Gut zum Anlocken.`,
});
sk('v_verschnaufen', {
  name: 'Verschnaufen', cls: 'vagabund', req: 5, type: 'self', cd: 30, mp: [6, 1],
  healPct: [0.18, 0.04], fx: 'heal', icon: { k: 'heart', c: '#ff7a8a' },
  desc: (v) => `Kurz durchatmen: heilt sofort ${pct(v.healPct)} deines maximalen Lebens.`,
});
sk('v_wirbel', {
  sc: { str: 0.8 },
  name: 'Wirbelschlag', cls: 'vagabund', req: 8, type: 'aoeSelf', radius: 3.3, cd: 9, mp: [10, 2],
  dmg: [1.2, 0.15], fx: 'whirl', icon: { k: 'whirl', c: '#ffe08a' },
  desc: (v) => `Dreht sich im Kreis und trifft alle Gegner in der Nähe für ${pct(v.dmg)} Schaden.`,
});
sk('v_mut', {
  name: 'Mutiger Ruf', cls: 'vagabund', req: 12, type: 'self', cd: 40, mp: [12, 2],
  buff: { dur: 20, atkPct: [0.1, 0.03] }, fx: 'buff', icon: { k: 'shout', c: '#ff9a4a' },
  desc: (v) => `Erhöht deinen Angriff 20 Sek. lang um ${pct(v.buff.atkPct)}.`,
});

// ---------- Krieger ----------
sk('k_spott', {
  name: 'Spott', cls: 'krieger', req: 15, type: 'target', range: 10, cd: 8, mp: [6, 0],
  taunt: [3, 0.5], fx: 'taunt', icon: { k: 'taunt', c: '#ff5a4a' },
  desc: (v) => `Zwingt das Ziel ${v.taunt.toFixed(1)} Sek. lang, dich anzugreifen, und erzeugt viel Bedrohung.`,
});
sk('k_bollwerk', {
  name: 'Bollwerk', cls: 'krieger', req: 20, type: 'self', cd: 30, mp: [10, 1],
  buff: { dur: 8, dmgTaken: [0.35, 0.05] }, fx: 'buff', icon: { k: 'wall', c: '#7fb0ff' },
  desc: (v) => `Verringert erlittenen Schaden 8 Sek. lang um ${pct(v.buff.dmgTaken)}.`,
});
sk('k_schrei', {
  name: 'Kriegsschrei', cls: 'krieger', req: 24, type: 'party', radius: 15, cd: 60, mp: [20, 2],
  buff: { dur: 60, atkPct: [0.12, 0.03] }, fx: 'buff', icon: { k: 'horn', c: '#ff8a3a' },
  desc: (v) => `Erhöht den Angriff der Gruppe 60 Sek. lang um ${pct(v.buff.atkPct)}.`,
});


// ---------- Faustkämpfer ----------
sk('f_rausch', {
  name: 'Kampfrausch', cls: 'faust', req: 20, type: 'self', cd: 40, mp: [12, 1],
  buff: { dur: 15, atkPct: [0.12, 0.03], crit: [8, 2] }, fx: 'buff', icon: { k: 'shout', c: '#ff5a3a' },
  desc: (v) => `15 Sek. lang ${pct(v.buff.atkPct)} mehr Angriff und +${v.buff.crit} % Krit.`,
});

sk('f_atem', {
  name: 'Innere Ruhe', cls: 'faust', req: 15, type: 'self', cd: 28, mp: [10, 1],
  healPct: [0.2, 0.04], fx: 'heal', icon: { k: 'heart', c: '#ffb06a' },
  desc: (v) => `Ein tiefer Atemzug heilt ${pct(v.healPct)} deines maximalen Lebens.`,
});
sk('f_konter', {
  name: 'Eisenkörper', cls: 'faust', req: 17, type: 'self', cd: 32, mp: [12, 1],
  buff: { dur: 7, dmgTaken: [0.3, 0.05] }, fx: 'buff', icon: { k: 'wall', c: '#e0b070' },
  desc: (v) => `Spannt alle Muskeln an: 7 Sek. lang ${pct(v.buff.dmgTaken)} weniger Schaden.`,
});

// ---------- Magier ----------
sk('m_klarheit', {
  name: 'Klarer Geist', cls: 'magier', req: 15, type: 'self', cd: 45, mp: [20, 2],
  buff: { dur: 15, atkPct: [0.14, 0.03], crit: [5, 1] }, fx: 'buff', icon: { k: 'eye', c: '#a0b0ff' },
  desc: (v) => `15 Sek. lang ${pct(v.buff.atkPct)} mehr Magie und +${v.buff.crit} % Krit.`,
});
sk('m_siphon', {
  name: 'Lebensfunke', cls: 'magier', req: 18, type: 'self', cd: 34, mp: [30, 3],
  healPct: [0.18, 0.04], fx: 'heal', icon: { k: 'heal', c: '#c0a0ff' },
  desc: (v) => `Wandelt Mana in Leben: heilt ${pct(v.healPct)} deines maximalen Lebens.`,
});
sk('m_manaschild', {
  name: 'Manaschild', cls: 'magier', req: 20, type: 'self', cd: 30, mp: [25, 2],
  buff: { dur: 12, shieldPct: [0.25, 0.05] }, fx: 'buff', icon: { k: 'barrier', c: '#9a8cff' },
  desc: (v) => `Ein Schild, der Schaden in Höhe von ${pct(v.buff.shieldPct)} deines Lebens absorbiert.`,
});

// ---------- Waldläufer ----------
sk('w_salto', {
  name: 'Rückwärtssalto', cls: 'waldlaeufer', req: 20, type: 'self', cd: 12, mp: [6, 0], leap: 6,
  fx: 'leap', icon: { k: 'leap', c: '#9fe0ff' },
  desc: () => `Springt 6 Schritte zurück — raus aus der Gefahr!`,
});
sk('w_adlerauge', {
  name: 'Adlerauge', cls: 'waldlaeufer', req: 24, type: 'self', cd: 45, mp: [15, 2],
  buff: { dur: 15, crit: [15, 3] }, fx: 'buff', icon: { k: 'eye', c: '#ffd45a' },
  desc: (v) => `Erhöht deine kritische Trefferchance 15 Sek. lang um ${v.buff.crit} %.`,
});

sk('w_kraeuter', {
  name: 'Heilkräuter', cls: 'waldlaeufer', req: 15, type: 'self', cd: 30, mp: [8, 1],
  healPct: [0.18, 0.04], fx: 'heal', icon: { k: 'heal', c: '#a8e07a' },
  desc: (v) => `Eine Handvoll Kräuter heilt ${pct(v.healPct)} deines maximalen Lebens.`,
});

// ---------- Priester ----------
sk('p_heilung', {
  sc: { int: 1.0 },
  name: 'Heilung', cls: 'priester', req: 15, type: 'ally', range: 12, cast: 1.0, cd: 1.5, mp: [12, 2],
  heal: [1.9, 0.25], fx: 'heal', icon: { k: 'heal', c: '#7dff9a' },
  desc: (v) => `Heilt einen Verbündeten um ${pct(v.heal)} deiner Magie (+ Heilkraft).`,
});
sk('p_segen', {
  name: 'Segen', cls: 'priester', req: 18, type: 'party', radius: 15, cd: 10, mp: [25, 2],
  buff: { dur: 120, atkPct: [0.1, 0.02], defPct: [0.1, 0.02] }, fx: 'buff', icon: { k: 'bless', c: '#ffe07a' },
  desc: (v) => `Segnet die Gruppe 2 Min. lang: +${pct(v.buff.atkPct)} Angriff/Magie und +${pct(v.buff.defPct)} Verteidigung.`,
});
sk('p_heilkreis', {
  sc: { int: 0.8 },
  name: 'Heilkreis', cls: 'priester', req: 20, type: 'party', radius: 9, cd: 8, mp: [28, 3],
  heal: [1.3, 0.18], fx: 'healcircle', icon: { k: 'circle', c: '#9affb8' },
  desc: (v) => `Heilt alle Gruppenmitglieder in der Nähe um ${pct(v.heal)} deiner Magie.`,
});
sk('p_wiederbeleben', {
  name: 'Wiederbelebung', cls: 'priester', req: 22, type: 'ally', range: 9, cast: 2.5, cd: 30, mp: [40, 0],
  revive: [0.4, 0.1], dead: true, fx: 'revive', icon: { k: 'revive', c: '#fff6c0' },
  desc: (v) => `Belebt einen gefallenen Verbündeten mit ${pct(v.revive)} Leben wieder.`,
});

function pct(v) { return Math.round(v * 100) + ' %'; }

// Werte einer Fertigkeit für eine bestimmte Stufe auflösen
export function skillValues(def, lv) {
  const r = (x) => (Array.isArray(x) ? x[0] + x[1] * (lv - 1) : x);
  const out = { mp: Math.round(r(def.mp)) };
  for (const k of ['dmg', 'healPct', 'taunt', 'heal', 'dot', 'revive']) if (def[k] !== undefined) out[k] = r(def[k]);
  if (def.buff) {
    out.buff = {};
    for (const [k, v] of Object.entries(def.buff)) out.buff[k] = r(v);
  }
  return out;
}

export function skillDesc(def, lv) {
  return def.desc(skillValues(def, Math.max(1, lv)));
}

export const SKILLS = S;

export function skillsForClass(cls) {
  return Object.values(S).filter((s) => s.cls === 'vagabund' || s.cls === cls);
}
