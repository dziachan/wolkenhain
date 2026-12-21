// Fertigkeiten. Werte als [Basis, proStufe] → wert(lv) = Basis + proStufe*(lv-1).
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
sk('k_schildschlag', {
  sc: { vit: 2.0 },
  name: 'Schildschlag', cls: 'krieger', req: 15, type: 'melee', cd: 6, mp: [8, 2],
  dmg: [1.5, 0.2], threat: 3, stun: 1.0, fx: 'slash', icon: { k: 'shield', c: '#9ec5ff' },
  desc: (v) => `Schlägt mit dem Schild zu: ${pct(v.dmg)} Schaden, betäubt 1 Sek., dreifache Bedrohung.`,
});
sk('k_erdstoss', {
  sc: { vit: 1.6 },
  name: 'Erdstoß', cls: 'krieger', req: 17, type: 'aoeSelf', radius: 4.2, cd: 10, mp: [14, 2],
  dmg: [1.25, 0.15], threat: 2.6, slow: 0.4, slowDur: 3, fx: 'quake', icon: { k: 'quake', c: '#d6a05a' },
  desc: (v) => `Stampft auf: ${pct(v.dmg)} Schaden an allen Gegnern in der Nähe, verlangsamt und erzeugt viel Bedrohung.`,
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

// Großschwert-Fertigkeiten (Schaden statt Bedrohung)
sk('k_klingensturm', {
  sc: { str: 1.2 },
  name: 'Klingensturm', cls: 'krieger', req: 18, type: 'aoeSelf', radius: 4.4, cd: 9, mp: [16, 2],
  dmg: [2.0, 0.28], fx: 'whirl', icon: { k: 'whirl', c: '#ff7a3a' },
  desc: (v) => `Wirbelt mit der Klinge herum: ${pct(v.dmg)} Schaden an allen Gegnern im Umkreis. Mit Großschwert die stärkste Flächenattacke.`,
});
sk('k_spalter', {
  sc: { str: 1.5 },
  name: 'Spaltschlag', cls: 'krieger', req: 21, type: 'melee', cd: 7, mp: [12, 2],
  dmg: [3.0, 0.38], fx: 'slash', icon: { k: 'slash', c: '#ff5a3a' },
  desc: (v) => `Ein vernichtender Schlag von oben: ${pct(v.dmg)} Schaden.`,
});

// ---------- Faustkämpfer ----------
sk('f_serie', {
  sc: { dex: 1.8 },
  name: 'Schlagserie', cls: 'faust', req: 15, type: 'melee', cd: 4, mp: [7, 1],
  dmg: [2.0, 0.26], fx: 'slash', icon: { k: 'slash', c: '#ff8a3a' },
  desc: (v) => `Eine blitzschnelle Serie von Faustschlägen: ${pct(v.dmg)} Schaden.`,
});
sk('f_haken', {
  sc: { str: 1.4 },
  name: 'Aufwärtshaken', cls: 'faust', req: 15, type: 'melee', cd: 8, mp: [9, 1],
  dmg: [1.7, 0.22], stun: 1.3, fx: 'slash', icon: { k: 'shield', c: '#ffcf5a' },
  desc: (v) => `Schleudert den Gegner mit einem Haken hoch: ${pct(v.dmg)} Schaden und 1,3 Sek. betäubt.`,
});
sk('f_beben', {
  sc: { str: 1.2, vit: 0.6 },
  name: 'Bebenfaust', cls: 'faust', req: 17, type: 'aoeSelf', radius: 3.8, cd: 9, mp: [14, 2],
  dmg: [1.45, 0.18], slow: 0.35, slowDur: 2.5, fx: 'quake', icon: { k: 'quake', c: '#ff9a4a' },
  desc: (v) => `Schlägt mit beiden Fäusten auf den Boden: ${pct(v.dmg)} Schaden im Umkreis und verlangsamt.`,
});
sk('f_rausch', {
  name: 'Kampfrausch', cls: 'faust', req: 20, type: 'self', cd: 40, mp: [12, 1],
  buff: { dur: 15, atkPct: [0.12, 0.03], crit: [8, 2] }, fx: 'buff', icon: { k: 'shout', c: '#ff5a3a' },
  desc: (v) => `15 Sek. lang ${pct(v.buff.atkPct)} mehr Angriff und +${v.buff.crit} % Krit.`,
});
sk('f_tornado', {
  sc: { dex: 1.2 },
  name: 'Wirbelfaust', cls: 'faust', req: 23, type: 'aoeSelf', radius: 4.6, cd: 12, mp: [20, 2],
  dmg: [2.2, 0.3], fx: 'whirl', icon: { k: 'whirl', c: '#ffb020' },
  desc: (v) => `Dreht sich wie ein Tornado mit ausgestreckten Fäusten: ${pct(v.dmg)} Schaden an allen Gegnern ringsum.`,
});

// ---------- Magier ----------
sk('m_feuerball', {
  sc: { int: 1.2 },
  name: 'Feuerball', cls: 'magier', req: 15, type: 'target', range: 12, cast: 1.1, cd: 2.5, mp: [10, 2],
  dmg: [2.1, 0.3], magic: true, proj: 'fire', icon: { k: 'fire', c: '#ff6a2a' },
  desc: (v) => `Schleudert einen Feuerball für ${pct(v.dmg)} Magieschaden.`,
});
sk('m_frostnova', {
  sc: { int: 0.8, vit: 0.8 },
  name: 'Frostnova', cls: 'magier', req: 15, type: 'aoeSelf', radius: 4.6, cd: 12, mp: [16, 2],
  dmg: [1.0, 0.15], magic: true, slow: 0.55, slowDur: 4, fx: 'frost', icon: { k: 'frost', c: '#8fd8ff' },
  desc: (v) => `Eisige Welle: ${pct(v.dmg)} Magieschaden in der Nähe, Gegner werden 4 Sek. stark verlangsamt.`,
});
sk('m_kettenblitz', {
  sc: { dex: 1.6 },
  name: 'Kettenblitz', cls: 'magier', req: 18, type: 'target', range: 11, cd: 6, mp: [18, 3],
  dmg: [1.5, 0.2], magic: true, chain: 2, proj: 'bolt', icon: { k: 'bolt', c: '#fff06a' },
  desc: (v) => `Ein Blitz für ${pct(v.dmg)} Magieschaden, der auf 2 weitere Gegner überspringt.`,
});
sk('m_manaschild', {
  name: 'Manaschild', cls: 'magier', req: 20, type: 'self', cd: 30, mp: [25, 2],
  buff: { dur: 12, shieldPct: [0.25, 0.05] }, fx: 'buff', icon: { k: 'barrier', c: '#9a8cff' },
  desc: (v) => `Ein Schild, der Schaden in Höhe von ${pct(v.buff.shieldPct)} deines Lebens absorbiert.`,
});
sk('m_meteor', {
  sc: { int: 1.4 },
  name: 'Meteorschauer', cls: 'magier', req: 22, type: 'ground', range: 12, radius: 4.2, cast: 1.4, cd: 14, mp: [30, 4],
  dmg: [3.0, 0.4], magic: true, delay: 0.9, fx: 'meteor', icon: { k: 'meteor', c: '#ff8a2a' },
  desc: (v) => `Lässt einen Meteor auf ein Gebiet fallen: ${pct(v.dmg)} Magieschaden an allen Gegnern darin.`,
});

// ---------- Waldläufer ----------
sk('w_gezielt', {
  sc: { dex: 1.8 },
  name: 'Gezielter Schuss', cls: 'waldlaeufer', req: 15, type: 'target', range: 14, cast: 0.7, cd: 4, mp: [8, 2],
  dmg: [2.2, 0.3], proj: 'arrow2', icon: { k: 'aim', c: '#ffd45a' },
  desc: (v) => `Ein präziser Schuss für ${pct(v.dmg)} Schaden.`,
});
sk('w_gift', {
  sc: { int: 1.6 },
  name: 'Giftpfeil', cls: 'waldlaeufer', req: 15, type: 'target', range: 13, cd: 9, mp: [10, 2],
  dmg: [0.8, 0.1], dot: [0.35, 0.06], dotDur: 6, proj: 'poison', icon: { k: 'poison', c: '#8fe35a' },
  desc: (v) => `${pct(v.dmg)} Schaden und Gift: 6 Sek. lang ${pct(v.dot)} Schaden pro Sekunde.`,
});
sk('w_hagel', {
  sc: { int: 1.2, dex: 0.6 },
  name: 'Pfeilhagel', cls: 'waldlaeufer', req: 18, type: 'ground', range: 13, radius: 4, cd: 12, mp: [20, 3],
  dmg: [0.8, 0.1], waves: 3, fx: 'rain', icon: { k: 'rain', c: '#e8d7b0' },
  desc: (v) => `3 Pfeilwellen auf ein Gebiet, je ${pct(v.dmg)} Schaden.`,
});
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

// ---------- Priester ----------
sk('p_heilung', {
  sc: { int: 1.0 },
  name: 'Heilung', cls: 'priester', req: 15, type: 'ally', range: 12, cast: 1.0, cd: 1.5, mp: [12, 2],
  heal: [1.9, 0.25], fx: 'heal', icon: { k: 'heal', c: '#7dff9a' },
  desc: (v) => `Heilt einen Verbündeten um ${pct(v.heal)} deiner Magie (+ Heilkraft).`,
});
sk('p_licht', {
  sc: { str: 1.2, int: 0.8 },
  name: 'Heiliges Licht', cls: 'priester', req: 15, type: 'target', range: 11, cd: 3, mp: [8, 2],
  dmg: [1.8, 0.25], magic: true, proj: 'holy', icon: { k: 'light', c: '#fff2a0' },
  desc: (v) => `Ein Strahl aus Licht für ${pct(v.dmg)} Magieschaden.`,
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
