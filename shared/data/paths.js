// Wege: jede Klasse hat drei Spielweisen. Ein Weg besteht aus FÜNF aktiven Fertigkeiten mit eigener Abklingzeit,
// die aufeinander aufbauen (vorbereiten → ausnutzen → Entfesselung), und einer Eigenart, die zufällig eine davon bereit macht.
//   Stufe 15: zwei Fertigkeiten · 17 · 19 · 23 (Entfesselung) · 21 und 25: Entscheidung, die einzelne Fertigkeiten verändert · 29 Meisterschaft.
// Wer angreift, schlägt von selbst weiter; die Fertigkeiten drückt der Spieler. Magier und Priester haben nur schwache normale Treffer (CLASSES.auto).
// Kennung einer Fertigkeit: Weg + Nummer, z. B. „feuer3“. Was sie genau tut, ergibt kitDef(id, pathCode(c)).
import { SC_NAMES } from './skills.js';

export const PATH_LEVEL = 15;
export const SKILL_LEVELS = [15, 15, 17, 19, 23];
export const FORM_LEVEL = 21, MOD_LEVEL = 25, MASTER_LEVEL = 29;
export const KIT_MAX = 5;                              // mit Fertigkeitspunkten ausbaubar, je +9 % Wirkung
export const pathChangeCost = (level) => level * 60;   // erster Weg gratis, Wechsel kostet; Entscheidungen wechselt man frei
export const kitMul = (lv) => 1 + 0.09 * (Math.max(1, lv) - 1);

// Zustände am Ziel, auf die andere Fertigkeiten reagieren (Feld vs = +x Schaden, eat = verbraucht Stapel)
export const STATES = {
  kalt: { name: 'verlangsamt', c: '#8fe0ff' }, starr: { name: 'betäubt oder eingefroren', c: '#ffe05a' },
  brand: { name: 'brennend', c: '#ff7a2a' }, blut: { name: 'blutend', c: '#ff4a5a' }, fluch: { name: 'verflucht', c: '#b07aff' },
  siegel: { name: 'mit Siegel', c: '#fff0a0' }, ziel: { name: 'markiert', c: '#ff9a3a' }, riss: { name: 'mit gebrochener Rüstung', c: '#ffb08a' },
  low: { name: 'unter 35 % Leben', c: '#ff5a4a' }, full: { name: 'über 90 % Leben', c: '#ffffff' }, schild: { name: 'dein Schutzschild', c: '#8fc0ff' },
};

const P = {}, K = {};
const path = (id, o) => {
  o.kit.forEach((s, i) => {
    s.id = id + (i + 1); s.path = id; s.cls = o.cls; s.no = i; s.req = SKILL_LEVELS[i]; s.ult = i === 4;
    K[s.id] = { cast: 0, range: 0, mp: s.ult ? 0.07 : s.cd >= 10 ? 0.04 : s.cd >= 6 ? 0.028 : 0.018, max: KIT_MAX, sc: o.sc, magic: !!o.magic, one: ['aoeSelf', 'line', 'cone', 'ground'].includes(s.type) ? o.one || 0 : 0, size: 1, dmg: 0, ...s, icon: { k: s.icon, c: s.c || o.icon.c } };
  });
  P[id] = { id, ...o, kit: o.kit.map((s) => s.id) };
};

// ------------------------------------------------------------------ Krieger
path('waechter', {
  cls: 'krieger', name: 'Wächter', role: 'Beschützer', icon: { k: 'shield', c: '#8fc0ff' }, sc: { vit: 1.2 }, pow: 1,
  desc: 'Du stehst vorn und baust Schutzschilde auf, um sie dem Gegner dann um die Ohren zu hauen.',
  play: 'Schildschlag gibt dir einen Schild, Vergeltung schlägt mit Schild viel härter zu.',
  kit: [
    { name: 'Schildschlag', type: 'melee', at: 200, cd: 5, dmg: 2.2, threat: 3, stun: 0.8, ward: 0.06, look: 'k_schildschlag', icon: 'shield', text: 'Betäubt kurz und legt einen Schutzschild um dich.' },
    { name: 'Schildwurf', type: 'hop', at: 260, range: 9, cd: 8, dmg: 1.7, taunt: 2, slow: 0.4, slowDur: 3, threat: 3, hop: { do: 'schild', n: 5, r: 7, ms: 140, ward: 0.02 }, look: 'k_schildwurf', icon: 'shield', c: '#ffd45a', text: 'Dein Schild fliegt von Gegner zu Gegner (bis zu 5) und kehrt zurück. Getroffene werden langsamer und greifen 2 Sek. lang nur dich an. Jeder Getroffene stärkt deinen Schutzschild.' },
    { name: 'Dornenpanzer', type: 'self', cd: 16, buff: { dur: 6, guard: 0.3, thorns: 0.7 }, look: 'panzer', icon: 'barrier', text: 'Du nimmst weniger Schaden, und wer dich schlägt, verletzt sich selbst.' },
    { name: 'Vergeltung', type: 'cone', at: 340, range: 6.5, arc: 0.9, cd: 10, dmg: 2.5, vs: { schild: 0.9 }, threat: 2, look: 'vergeltung', icon: 'wave', text: 'Eine Druckwelle nach vorn. Hält dein Schutzschild noch, trifft sie fast doppelt so hart.' },
    { name: 'Titanenfall', type: 'aoeSelf', at: 720, radius: 6.5, cd: 50, dmg: 5, stun: 2, ward: 0.25, threat: 3, look: 'ult', icon: 'rock', text: 'Du erschütterst alles im Umkreis, betäubst und bekommst einen gewaltigen Schild.' },
  ],
  forms: [
    { name: 'Bollwerk', icon: 'wall', text: 'Schildschlag gibt den doppelten Schild, Dornenpanzer hält 9 Sek.', set: { 1: { ward: 0.12 }, 3: { buff: { dur: 9 } } } },
    { name: 'Sturmramme', icon: 'dash', text: 'Schildschlag wird zum Ansturm: du rammst dein Ziel aus 9 m Entfernung und triffst alle daneben.', set: { 1: { type: 'dash', range: 9, splash: 2.8, splashF: 0.7, stun: 1.2 } } },
  ],
  mods: [
    { name: 'Lebenspakt', icon: 'heart', text: 'Schildwurf und Vergeltung heilen dich um 12 % ihres Schadens.', set: { 2: { leech: 12 }, 4: { leech: 12 } } },
    { name: 'Querschläger', icon: 'chain', text: 'Schildwurf springt auf bis zu acht Gegner und trifft 40 % härter.', set: { 2: { hop: { n: 8 }, dmgX: 1.4 } } },
  ],
  master: { name: 'Unverrückbar', text: 'Titanenfall ist nach 35 statt 50 Sek. wieder bereit.', set: { 5: { cd: 35 } } },
  proc: { on: 'hurt', ch: 0.16, k: 1, text: 'Wirst du getroffen, ist Schildschlag manchmal sofort bereit.' },
});
path('henker', {
  cls: 'krieger', name: 'Henker', role: 'Ein Ziel, ein Ende', icon: { k: 'slash', c: '#ff5a3a' }, sc: { str: 1.1 }, pow: 1.38,
  desc: 'Du brichst die Rüstung, lässt das Ziel bluten und wartest auf den Moment für die Hinrichtung.',
  play: 'Spaltschlag und Reißhieb bereiten vor. Unter 35 % Leben schlägt die Hinrichtung zu.',
  kit: [
    { name: 'Spaltschlag', type: 'melee', at: 320, cd: 5, dmg: 2.7, mark: { k: 'riss', max: 1, dur: 7, vuln: 0.12 }, look: 'k_spalter', icon: 'axe', text: 'Bricht die Rüstung: das Ziel erleidet 7 Sek. lang 12 % mehr Schaden von dir.' },
    { name: 'Reißhieb', type: 'melee', at: 220, cd: 8, dmg: 1.5, dot: 0.42, dotDur: 6, tag: 'blut', look: 'reiss', icon: 'blood', c: '#ff3a4a', text: 'Reißt eine tiefe Wunde, die 6 Sek. lang blutet.' },
    { name: 'Henkerssprung', type: 'dash', at: 420, range: 10, cd: 11, dmg: 2, stun: 1, look: 'sprung', icon: 'dash', text: 'Du springst aus 10 m Entfernung auf dein Ziel und betäubst es.' },
    { name: 'Hinrichtung', type: 'melee', at: 480, cd: 12, dmg: 3, vs: { low: 1.4, blut: 0.4 }, reset: 1, look: 'hinrichtung', icon: 'skull', c: '#d8303a', text: 'Verheerend gegen Gegner unter 35 % Leben, stärker gegen Blutende. Stirbt das Ziel, ist sie sofort wieder bereit.' },
    { name: 'Weltenspalter', type: 'melee', at: 720, cd: 45, dmg: 9, splash: 4, splashF: 0.6, radius: 4, look: 'ult', icon: 'meteor', text: 'Eine riesige Klinge fällt vom Himmel auf dein Ziel.' },
  ],
  forms: [
    { name: 'Scharfrichter', icon: 'skull', text: 'Hinrichtung trifft Angeschlagene mit mehr als dreifacher Wucht.', set: { 4: { vs: { low: 2.3 } } } },
    { name: 'Erdspalter', icon: 'quake', text: 'Spaltschlag reißt den Boden auf und trifft alle in einer 8 m langen Linie. Hinrichtung trifft auch Gegner daneben.', set: { 1: { type: 'line', range: 8.5, width: 2.8, look: 'spalt' }, 4: { splash: 3, splashF: 0.6 } } },
  ],
  mods: [
    { name: 'Blutdurst', icon: 'heart', text: 'Deine Blutungen heilen dich, die Hinrichtung ebenfalls.', set: { 2: { dotLeech: 70 }, 4: { leech: 15 } } },
    { name: 'Rohe Gewalt', icon: 'aim', text: '+15 % Krit auf alle Fertigkeiten.', set: { '*': { critAdd: 15 } } },
  ],
  master: { name: 'Fallbeil', text: 'Hinrichtung lädt 25 % schneller, Weltenspalter ist nach 34 Sek. bereit.', set: { 4: { cdX: 0.75 }, 5: { cd: 34 } } },
  proc: { on: 'crit', ch: 0.3, k: 1, text: 'Kritische Treffer machen Spaltschlag manchmal sofort bereit.' },
});
path('klingentanz', {
  cls: 'krieger', name: 'Klingentanz', role: 'Viele auf einmal', icon: { k: 'whirl', c: '#ffb03a' }, sc: { str: 0.7, dex: 0.5 }, pow: 1.02, one: 0.4,
  desc: 'Heranziehen, drehen, weiterdrehen. Je mehr Gegner um dich stehen, desto besser.',
  play: 'Mit dem Sogschnitt einsammeln, dann den Klingensturm mitten hinein.',
  kit: [
    { name: 'Klingenkreis', type: 'aoeSelf', at: 200, radius: 4.2, cd: 4.5, dmg: 1.6, look: 'k_klingensturm', icon: 'slash', text: 'Ein Hieb im Kreis, der alle um dich herum trifft.' },
    { name: 'Sogschnitt', type: 'aoeSelf', at: 360, radius: 4.4, pull: 8, cd: 10, dmg: 1.5, slow: 0.3, slowDur: 3, look: 'k_klingensturm', icon: 'magnet', c: '#ffd08a', text: 'Reißt Gegner aus 8 m Entfernung zu dir heran und schneidet dann alle auf einmal.' },
    { name: 'Klingenwurf', type: 'line', at: 200, range: 9.5, width: 2.4, waves: 2, waveMs: 480, cd: 7, dmg: 0.95, look: 'wurf', icon: 'spin', c: '#ffe0a0', text: 'Deine Klinge fliegt durch alle Gegner und kommt zurück: sie trifft zweimal.' },
    { name: 'Klingensturm', type: 'aoeSelf', at: 140, radius: 4.2, waves: 8, waveMs: 330, cd: 14, dmg: 0.52, look: 'wirbel', icon: 'whirl', text: 'Du drehst dich fast 3 Sek. lang und kannst dabei laufen.' },
    { name: 'Orkan', type: 'aoeSelf', at: 340, radius: 7, pull: 8, waves: 4, waveMs: 420, cd: 45, dmg: 1.5, look: 'ult', icon: 'wave', text: 'Ein Orkan aus Klingen saugt alles ein und schlägt viermal zu.' },
  ],
  forms: [
    { name: 'Endloser Tanz', icon: 'whirl', text: 'Klingensturm dauert fast 4 Sek.', set: { 4: { waves: 11 } } },
    { name: 'Tiefe Wunden', icon: 'blood', text: 'Klingenkreis und Klingenwurf lassen bluten. Sogschnitt trifft Blutende fast doppelt so hart.', set: { 1: { dot: 0.15, dotDur: 5, tag: 'blut' }, 3: { dot: 0.15, dotDur: 5, tag: 'blut' }, 2: { vs: { blut: 0.9 } } } },
  ],
  mods: [
    { name: 'Kampfgier', icon: 'heart', text: 'Klingenkreis und Klingensturm heilen dich um 5 % des Schadens an jedem Gegner.', set: { 1: { leech: 5 }, 4: { leech: 5 } } },
    { name: 'Scharfe Kante', icon: 'aim', text: '+14 % Krit auf alle Fertigkeiten.', set: { '*': { critAdd: 14 } } },
  ],
  master: { name: 'Auge des Sturms', text: 'Orkan ist nach 32, Klingensturm nach 11 Sek. wieder bereit.', set: { 5: { cd: 32 }, 4: { cd: 11 } } },
  proc: { on: 'auto', ch: 0.2, k: 1, text: 'Normale Treffer machen Klingenkreis manchmal sofort bereit.' },
});

// ------------------------------------------------------------------ Faustkämpfer
path('himmelsfaust', {
  cls: 'faust', name: 'Himmelsfaust', role: 'Alles in einen Schlag', icon: { k: 'fist', c: '#ff5a2a' }, sc: { str: 0.9, int: 0.6 }, pow: 1.44,
  desc: 'Du sammelst Kraft und entlädst sie in einem einzigen, riesigen Treffer.',
  play: 'Kinnhaken, Fokus, Asuras Zorn: in dieser Reihenfolge kommt die höchste Zahl im Spiel.',
  kit: [
    { name: 'Doppelschlag', type: 'melee', at: 150, cd: 4, hits: 2, dmg: 1.05, look: 'f_haken', icon: 'fist', text: 'Zwei schnelle, harte Schläge.' },
    { name: 'Kinnhaken', type: 'melee', at: 330, cd: 9, dmg: 2.1, stun: 1.4, look: 'kinnhaken', icon: 'uppercut', text: 'Hebt das Ziel aus den Schuhen und betäubt es.' },
    { name: 'Fokus', type: 'self', cd: 15, charge: 0.7, buff: { dur: 7, crit: 20 }, look: 'f_rausch', icon: 'sun', c: '#ffc04a', text: 'Du sammelst dich: deine nächste Fertigkeit trifft 70 % härter, dazu +20 % Krit für 7 Sek.' },
    { name: 'Asuras Zorn', type: 'melee', at: 620, cd: 15, dmg: 4.6, dump: 0.6, dumpF: 0.005, vs: { starr: 0.5 }, look: 'asura', icon: 'light', text: 'Legt den Großteil deines Manas in einen Schlag. +50 % gegen betäubte Ziele.' },
    { name: 'Himmelsbruch', type: 'melee', at: 760, cd: 45, dmg: 8.5, splash: 5, splashF: 0.6, radius: 5, stun: 1.2, look: 'ult', icon: 'meteor', text: 'Dein Schlag bricht den Himmel auf und reißt alle ringsum mit.' },
  ],
  forms: [
    { name: 'Alles oder nichts', icon: 'sun', text: 'Fokus verstärkt um 130 % statt 70 %.', set: { 3: { charge: 1.3 } } },
    { name: 'Dreischlag', icon: 'slash', text: 'Doppelschlag trifft dreimal. Asuras Zorn lädt ein Drittel schneller.', set: { 1: { hits: 3, dmgX: 0.8 }, 4: { cdX: 0.67, dmgX: 0.75 } } },
  ],
  mods: [
    { name: 'Erster Schlag', icon: 'eye', text: '+80 % Schaden gegen Ziele mit über 90 % Leben.', set: { '*': { vs: { full: 0.8 } } } },
    { name: 'Druckpunkt', icon: 'aim', text: '+25 % Krit auf Kinnhaken und Asuras Zorn.', set: { 2: { critAdd: 25 }, 4: { critAdd: 25 } } },
  ],
  master: { name: 'Ohne Grenzen', text: 'Himmelsbruch ist nach 32, Fokus nach 12 Sek. wieder bereit.', set: { 5: { cd: 32 }, 3: { cd: 12 } } },
  proc: { on: 'crit', ch: 0.3, k: 1, text: 'Kritische Treffer machen Doppelschlag manchmal sofort bereit.' },
});
path('beben', {
  cls: 'faust', name: 'Erderschütterer', role: 'Beschützer aus Fels', icon: { k: 'quake', c: '#e0a050' }, sc: { vit: 0.8, str: 0.5 }, pow: 1, one: 0.2,
  tank: { threat: 1.75, hp: 1.17, def: 1.25 }, stock: { k: 'platten', max: 5, guard: 0.05 },
  desc: 'Du stehst vorn und hältst alles auf. Jeder Treffer, den du einsteckst, wird zu einer Felsplatte, und die sprengst du den Gegnern um die Ohren.',
  play: 'Erdmagnet zieht alle auf dich. Lass sie zuhauen, bis die Platten kreisen, dann Nachbeben.',
  kit: [
    { name: 'Bebenfaust', type: 'aoeSelf', at: 360, radius: 4.4, cd: 5, dmg: 1.5, slow: 0.35, slowDur: 3, threat: 2.5, gain: 1, look: 'f_beben', icon: 'quake', text: 'Beide Fäuste in den Boden: trifft und verlangsamt alle ringsum und hebt eine Felsplatte aus der Erde.' },
    { name: 'Felswelle', type: 'line', at: 320, range: 9, width: 2.8, cd: 8, dmg: 1.7, stun: 0.9, threat: 2.5, gain: 1, look: 'spalt', icon: 'wave', c: '#d08a5a', text: 'Ein Riss jagt durch den Boden und wirft alle in der Linie um. Gibt eine Felsplatte.' },
    { name: 'Erdmagnet', type: 'aoeSelf', at: 380, radius: 4.8, pull: 9, cd: 12, dmg: 1, taunt: 3, threat: 2.5, gain: 1, look: 'magnet', icon: 'magnet', c: '#ffd08a', text: 'Reißt alle aus 9 m Entfernung an dich heran. Wer getroffen wird, greift 3 Sek. lang nur dich an, auch Bosse.' },
    { name: 'Nachbeben', type: 'aoeSelf', at: 260, radius: 5.2, waves: 3, waveMs: 600, cd: 10, dmg: 0.65, threat: 1.5, spend: { dmg: 0.25, heal: 0.03 }, look: 'nachbeben', icon: 'rock', text: 'Sprengt alle Felsplatten weg: Jede macht das Beben 25 % stärker und heilt dich um 3 % deines Lebens.' },
    { name: 'Kontinentalschlag', type: 'aoeSelf', at: 800, radius: 7.5, cd: 48, dmg: 4, stun: 2, taunt: 4, threat: 2, gain: 8, ward: 0.2, look: 'ult', icon: 'meteor', text: 'Bricht die Erde in weitem Umkreis auf, betäubt alles und gibt dir sofort alle Felsplatten und einen Schutzschild.' },
  ],
  forms: [
    { name: 'Dauerbeben', icon: 'rain', text: 'Nachbeben bebt fünfmal, und zwei Felsplatten bleiben dir danach.', set: { 4: { waves: 5, spend: { keep: 2 } } } },
    { name: 'Fels in der Brandung', icon: 'rock', text: 'Du trägst bis zu 8 Felsplatten statt 5.', stock: 8, set: {} },
  ],
  mods: [
    { name: 'Steinhaut', icon: 'wall', text: 'Bebenfaust und Erdmagnet geben dir einen Schutzschild.', set: { 1: { ward: 0.05 }, 3: { ward: 0.12 } } },
    { name: 'Echo der Erde', icon: 'barrier', text: 'Wer dich schlägt, verletzt sich an deinen Felsplatten: je mehr Platten, desto mehr.', thorns: 0.12, set: {} },
  ],
  master: { name: 'Plattentektonik', text: 'Kontinentalschlag ist nach 34, Erdmagnet nach 9 Sek. wieder bereit.', set: { 5: { cd: 34 }, 3: { cd: 9 } } },
  proc: { on: 'hurt', ch: 0.16, k: 2, text: 'Wirst du getroffen, ist Felswelle manchmal sofort bereit.' },
});
path('sturm', {
  cls: 'faust', name: 'Sturmfaust', role: 'Schneller als das Auge', icon: { k: 'whirl', c: '#5ae0ff' }, sc: { dex: 0.45 }, pow: 1.18,
  desc: 'Deine normalen Schläge sind die Waffe. Die Fertigkeiten machen sie schneller und schneller.',
  play: 'Sturmrausch an, Hundert Fäuste hinein, mit dem Sturmtritt zum nächsten Ziel.',
  kit: [
    { name: 'Sturmtritt', type: 'dash', at: 280, range: 8.5, cd: 6, dmg: 1.7, look: 'sprung', icon: 'dash', text: 'Du schießt auf dein Ziel zu und trittst es.' },
    { name: 'Wirbelkick', type: 'hop', at: 240, range: 5, cd: 7, dmg: 1.25, hop: { do: 'kick', n: 5, r: 6.5, ms: 130 }, look: 'kick', icon: 'spin', c: '#c8f0ff', text: 'Du wirbelst von Gegner zu Gegner, trittst bis zu fünf und landest wieder bei deinem Ziel. Steht es allein, trittst du es zweimal.' },
    { name: 'Sturmrausch', type: 'self', cd: 15, buff: { dur: 8, aspd: 0.32, crit: 10 }, look: 'f_rausch', icon: 'shout', text: '8 Sek. lang schlägst du 32 % schneller zu, +10 % Krit.' },
    { name: 'Hundert Fäuste', type: 'melee', at: 170, cd: 12, hits: 8, hitMs: 120, dmg: 0.48, look: 'hundert', icon: 'fist', text: 'Ein Hagel aus acht Schlägen in einer Sekunde. Jeder kann critten.' },
    { name: 'Sturmgeist', type: 'self', cd: 50, buff: { dur: 12, aspd: 0.3, twice: 1, autoSplash: 3, autoSplashF: 0.5 }, look: 'ult', icon: 'wings', text: '12 Sek. lang trifft jeder normale Schlag doppelt und verletzt alle daneben.' },
  ],
  forms: [
    { name: 'Tausend Fäuste', icon: 'fist', text: 'Hundert Fäuste schlägt zwölfmal zu.', set: { 4: { hits: 12, hitMs: 95 } } },
    { name: 'Nervenpunkt', icon: 'taunt', text: 'Im Sturmrausch trifft jeder 4. Schlag mit 230 % und betäubt.', set: { 3: { buff: { every: 4, everyF: 2.3, stun: 0.8 } } } },
  ],
  mods: [
    { name: 'Tödliche Präzision', icon: 'aim', text: 'Sturmrausch: +25 % Krit statt +10 %.', set: { 3: { buff: { crit: 25 } } } },
    { name: 'Adrenalin', icon: 'heart', text: 'Im Sturmrausch heilen dich normale Schläge um 10 % ihres Schadens.', set: { 3: { buff: { leech: 10 } } } },
  ],
  master: { name: 'Ohne Atem', text: 'Sturmrausch ist nach 12, Sturmgeist nach 36 Sek. wieder bereit.', set: { 3: { cd: 12 }, 5: { cd: 36 } } },
  proc: { on: 'auto', ch: 0.14, k: 2, text: 'Normale Treffer machen Wirbelkick manchmal sofort bereit.' },
});

// ------------------------------------------------------------------ Magier
path('feuer', {
  cls: 'magier', name: 'Feuer', role: 'Anzünden und sprengen', icon: { k: 'fire', c: '#ff6a2a' }, sc: { int: 1.0 }, magic: true, pow: 1.1,
  desc: 'Du setzt alles in Brand, und dann sprengst du die Brände.',
  play: 'Feuerball und Flammenwerfer stapeln Brand. Entzünden lässt alle Brände auf einmal explodieren.',
  kit: [
    { name: 'Feuerball', type: 'target', at: 120, range: 12, cast: 0.8, cd: 3, dmg: 1.8, splash: 2.6, splashF: 0.8, dot: 0.1, dotDur: 6, stacks: 3, tag: 'brand', proj: 'fire', look: 'm_feuerball', icon: 'fire', text: 'Platzt beim Aufprall und setzt Getroffene in Brand (bis zu 3 Stapel).' },
    { name: 'Flammenwerfer', type: 'cone', at: 140, range: 7.5, arc: 0.55, waves: 6, waveMs: 240, cd: 9, dmg: 0.32, dot: 0.1, dotDur: 6, stacks: 3, tag: 'brand', look: 'flammen', icon: 'wave', c: '#ffa03a', text: 'Ein Feuerstrahl von 1,5 Sek., der alles vor dir in Brand setzt. Du kannst dabei laufen.' },
    { name: 'Flammenteppich', type: 'ground', range: 12, radius: 3.6, delay: 0.4, cd: 13, dmg: 0.8, zone: { dur: 6, r: 3.6, f: 0.24 }, look: 'teppich', icon: 'circle', c: '#ff8a3a', text: 'Der Boden steht 6 Sek. lang in Flammen.' },
    { name: 'Entzünden', type: 'burst', at: 260, range: 13, cd: 10, dmg: 0.7, eat: 'brand', eatX: 0.75, look: 'zuenden', icon: 'sun', c: '#ffcf4a', text: 'Lässt jeden Brand in 13 m Umkreis explodieren. Je mehr Stapel, desto größer der Knall.' },
    { name: 'Sonnensturz', type: 'ground', range: 13, radius: 6.5, cast: 1.1, delay: 0.7, cd: 45, dmg: 7, dot: 0.1, dotDur: 6, stacks: 3, tag: 'brand', look: 'ult', icon: 'meteor', text: 'Eine kleine Sonne stürzt auf dein Ziel.' },
  ],
  forms: [
    { name: 'Flammenmeer', icon: 'wave', text: 'Flammenwerfer brennt fast doppelt so lang, der Flammenteppich 10 Sek.', set: { 2: { waves: 10 }, 3: { zone: { dur: 10 } } } },
    { name: 'Meteor', icon: 'meteor', text: 'Aus dem Flammenteppich wird ein Meteor: ein gewaltiger Einschlag statt brennendem Boden.', set: { 3: { name: 'Meteor', icon: 'meteor', cast: 0.7, delay: 0.6, radius: 4.2, cd: 11, dmg: 3, zone: null, dot: 0.1, dotDur: 6, stacks: 3, tag: 'brand', look: 'meteor', text: 'Holt einen Meteor vom Himmel, der alles in Brand setzt.' } } },
  ],
  mods: [
    { name: 'Weißglut', icon: 'light', text: 'Brand stapelt bis 5 statt 3.', set: { 1: { stacks: 5 }, 2: { stacks: 5 }, 3: { stacks: 5 }, 5: { stacks: 5 } } },
    { name: 'Kettenreaktion', icon: 'circle', text: 'Entzünden trifft auch Gegner neben den Brennenden und lädt 20 % schneller.', set: { 4: { splash: 3, splashF: 0.35, cdX: 0.8 } } },
  ],
  master: { name: 'Zweite Sonne', text: 'Sonnensturz ist nach 32 Sek. wieder bereit und setzt sofort alle Stapel.', set: { 5: { cd: 32, addStacks: 5 } } },
  proc: { on: 'cast', ch: 0.27, k: 1, text: 'Funkenflug: deine Zauber machen Feuerball manchmal sofort bereit, ohne Zauberzeit.' },
});
path('frost', {
  cls: 'magier', name: 'Frost', role: 'Einfrieren und zerbrechen', icon: { k: 'frost', c: '#8fe0ff' }, sc: { int: 0.8, vit: 0.4 }, magic: true, pow: 1.1,
  desc: 'Nichts erreicht dich. Du bremst, frierst ein und zerschlägst das Eis.',
  play: 'Frostnova friert ein, danach zerbrechen Eislanze und Zerschmettern das Eis.',
  kit: [
    { name: 'Eislanze', type: 'target', at: 120, range: 12, cast: 0.6, cd: 3, dmg: 2.3, slow: 0.4, slowDur: 4, vs: { starr: 0.6 }, proj: 'frost', look: 'lanze', icon: 'spear', text: 'Verlangsamt das Ziel. +60 % gegen Eingefrorene.' },
    { name: 'Frostnova', type: 'aoeSelf', at: 280, radius: 5.6, cd: 12, dmg: 1, freeze: 2, slow: 0.5, slowDur: 5, look: 'nova', icon: 'frost', text: 'Friert alle ringsum 2 Sek. lang ein.' },
    { name: 'Blizzard', type: 'ground', range: 12, radius: 4.8, delay: 0.4, waves: 5, waveMs: 600, cd: 13, dmg: 0.45, slow: 0.5, slowDur: 2, look: 'blizzard', icon: 'rain', text: 'Ein Schneesturm über einem Gebiet, der 3 Sek. lang tobt und alles ausbremst.' },
    { name: 'Zerschmettern', type: 'line', at: 240, range: 12, width: 2.2, cd: 9, dmg: 1.7, vs: { kalt: 0.5, starr: 0.6 }, look: 'speer', icon: 'slash', c: '#d8f4ff', text: 'Ein Eisspeer durch alle in der Linie. +50 % gegen Verlangsamte, noch einmal +60 % gegen Eingefrorene.' },
    { name: 'Eiszeit', type: 'ground', range: 12, radius: 7, delay: 0.7, cd: 48, dmg: 6, freeze: 3, slow: 0.6, slowDur: 6, look: 'ult', icon: 'barrier', text: 'Alles im weiten Umkreis gefriert für 3 Sek.' },
  ],
  forms: [
    { name: 'Permafrost', icon: 'rain', text: 'Blizzard tobt 5 Sek. lang und friert gelegentlich ein.', set: { 3: { waves: 8, freeze: 1.2, freezeC: 0.2 } } },
    { name: 'Splitterlanze', icon: 'spear', text: 'Eislanze zersplittert und trifft Gegner daneben. Zerschmettern trifft Verlangsamte doppelt so hart.', set: { 1: { splash: 2.6, splashF: 0.6 }, 4: { vs: { kalt: 1 } } } },
  ],
  mods: [
    { name: 'Frostpanzer', icon: 'wall', text: 'Frostnova und Zerschmettern geben dir einen Schutzschild.', set: { 2: { ward: 0.16 }, 4: { ward: 0.06 } } },
    { name: 'Gletscherkern', icon: 'frost', text: 'Frostnova reicht 7,5 m weit und lädt ein Viertel schneller.', set: { 2: { radius: 7.5, cdX: 0.75 } } },
  ],
  master: { name: 'Ewiges Eis', text: 'Eiszeit ist nach 34, Zerschmettern nach 7 Sek. wieder bereit.', set: { 5: { cd: 34 }, 4: { cd: 7 } } },
  proc: { on: 'cast', ch: 0.27, k: 1, text: 'Eisige Finger: deine Zauber machen Eislanze manchmal sofort bereit, ohne Zauberzeit.' },
});
path('toten', {
  cls: 'magier', name: 'Totenbeschwörer', role: 'Nimmt Leben, gibt Leben', icon: { k: 'skull', c: '#ff4a6a' }, sc: { int: 1.0 }, magic: true, pow: 0.78,
  stock: { k: 'seelen', max: 5 },
  desc: 'Du entziehst Gegnern das Leben und schenkst es deinen Verbündeten. Wenig eigener Schaden, dafür stirbt neben dir so schnell niemand.',
  play: 'Nehmen: Seelensog und Welkfluch sammeln Seelen. Mit Lebensentzug schwebst du empor und saugst alle ringsum aus. Geben: noch einmal drücken, und alles fließt in deine Gruppe.',
  kit: [
    { name: 'Seelensog', type: 'target', at: 260, range: 12, cd: 3, dmg: 1.5, drain: 0.75, gain: 1, look: 'seelensog', icon: 'ghost', text: 'Reißt dem Ziel Leben aus dem Leib und gibt 75 % des Schadens dem am stärksten Verletzten deiner Gruppe. Bindet eine Seele an dich.' },
    { name: 'Welkfluch', type: 'target', at: 320, range: 12, cd: 8, dmg: 0.7, splash: 3.2, splashF: 1, dot: 0.24, dotDur: 9, tag: 'fluch', dotDrain: 0.6, spread: 5, look: 'fluch', icon: 'skull', c: '#b07aff', text: 'Verflucht das Ziel und alle daneben. Der Fluch frisst 9 Sek. lang ihr Leben und heilt damit den Schwächsten. Stirbt ein Verfluchter, bekommst du seine Seele, und der Fluch springt weiter.' },
    { name: 'Knochenpanzer', type: 'self', at: 300, cd: 10, wardOne: 0.16, look: 'knochen', icon: 'bones', c: '#f0e8d0', text: 'Rippen aus Knochen schließen sich um einen Verbündeten und fangen den nächsten Schaden ab. Wählt dein Ziel oder den, der gerade am meisten einsteckt.' },
    { name: 'Lebensentzug', type: 'aoeSelf', at: 420, radius: 8, waves: 6, waveMs: 400, noTarget: true, cd: 14, dmg: 0.32, take: 0.3, hold: 6000, spend: { care: 0.16 }, look: 'entzug', icon: 'siphon', text: 'NEHMEN: Du schwebst empor und saugst allen bis 8 m das Leben aus. GEBEN: Drück noch einmal, und das gesammelte Leben strömt in deine ganze Gruppe, je Seele 16 % mehr. Wer schon gesund ist, bekommt einen kleinen Schild. Wartest du zu lange, kommt nur gut die Hälfte an. Ohne Gegner nimmst du dein eigenes Leben.' },
    { name: 'Heer der Toten', type: 'ground', range: 12, radius: 6.5, delay: 0.8, waves: 6, waveMs: 480, cd: 48, dmg: 0.95, slow: 0.5, slowDur: 1.5, tide: 0.06, gain: 5, look: 'ult', icon: 'hands', text: 'Hunderte Knochenhände greifen aus dem Boden. Mit jedem Griff heilen sie deine ganze Gruppe um 6 % des Lebens, und dein Seelenvorrat ist voll.' },
  ],
  forms: [
    { name: 'Seelenhirte', icon: 'heal', text: 'Seelensog heilt die drei am stärksten Verletzten, und du hältst bis zu 7 Seelen.', stock: 7, set: { 1: { drainN: 3 } } },
    { name: 'Schnitter', icon: 'axe', text: 'Seelensog trifft Verfluchte 25 % härter, Lebensentzug nimmt und gibt 25 % mehr.', set: { 1: { vs: { fluch: 0.25 } }, 4: { dmgX: 1.25, take: 0.375 } } },
  ],
  mods: [
    { name: 'Knochenwall', icon: 'wall', text: 'Knochenpanzer schützt zusätzlich die ganze Gruppe mit einem kleineren Schild.', set: { 3: { wardAll: 0.07 } } },
    { name: 'Blutmond', icon: 'eye', text: '+10 % Krit auf alles. Kritischer Lebensraub heilt genauso viel mehr.', set: { '*': { critAdd: 10 } } },
  ],
  master: { name: 'Herr der Gräber', text: 'Heer der Toten ist nach 34, Lebensentzug nach 11 Sek. wieder bereit.', set: { 5: { cd: 34 }, 4: { cd: 11 } } },
  proc: { on: 'cast', ch: 0.27, k: 1, text: 'Deine Zauber machen Seelensog manchmal sofort bereit.' },
});

// ------------------------------------------------------------------ Waldläufer
path('scharf', {
  cls: 'waldlaeufer', name: 'Scharfschütze', role: 'Ein Ziel, aus der Ferne', icon: { k: 'aim', c: '#ffd45a' }, sc: { dex: 1.2 }, pow: 1.0,
  desc: 'Markieren, zielen, Kopfschuss. Größte Reichweite, höchste Krits.',
  play: 'Beutezeichen setzen, dann Kopfschuss auf das markierte Ziel.',
  kit: [
    { name: 'Gezielter Schuss', type: 'target', at: 90, range: 14.5, cast: 0.5, cd: 4, dmg: 2.2, critAdd: 10, proj: 'arrow2', look: 'w_gezielt', icon: 'aim', text: 'Ein ruhiger Schuss mit hoher Krit-Chance.' },
    { name: 'Durchschuss', type: 'line', at: 380, range: 14.5, width: 1.7, cd: 8, dmg: 2, look: 'durchschuss', icon: 'spear', text: 'Der Pfeil durchschlägt alles auf seinem Weg.' },
    { name: 'Beutezeichen', type: 'target', at: 320, range: 14.5, cd: 14, dmg: 0.6, mark: { k: 'ziel', max: 1, dur: 9, vuln: 0.2 }, proj: 'arrow2', look: 'zeichen', icon: 'eye', c: '#ff9a3a', text: 'Markiert das Ziel: 9 Sek. lang erleidet es 20 % mehr Schaden von dir.' },
    { name: 'Kopfschuss', type: 'target', at: 90, range: 14.5, cast: 1, cd: 11, dmg: 3.8, critAdd: 25, vs: { ziel: 0.35, low: 0.4 }, proj: 'arrow2', look: 'kopfschuss', size: 1.6, icon: 'skull', text: 'Lange zielen, dann ein Schuss. Stärker gegen Markierte und gegen Angeschlagene.' },
    { name: 'Sternenpfeil', type: 'target', at: 640, range: 14.5, cd: 45, dmg: 9.5, splash: 3.8, splashF: 0.6, radius: 3.8, look: 'ult', icon: 'light', text: 'Dein Schuss wird zu einem fallenden Stern.' },
  ],
  forms: [
    { name: 'Adlerblick', icon: 'wings', text: 'Bis zu +40 % Schaden, je weiter das Ziel weg ist.', set: { '*': { far: 0.4 } } },
    { name: 'Schnellfeuer', icon: 'rain', text: 'Gezielter Schuss wird zu drei schnellen Pfeilen ohne Zielzeit, auch im Laufen.', set: { 1: { name: 'Schnellfeuer', cast: 0, at: 170, hits: 3, hitMs: 150, dmgX: 0.42, look: 'schnell' } } },
  ],
  mods: [
    { name: 'Blattschuss', icon: 'blood', text: 'Kopfschuss und Durchschuss lassen 6 Sek. lang bluten.', set: { 2: { dot: 0.2, dotDur: 6, tag: 'blut' }, 4: { dot: 0.45, dotDur: 6, tag: 'blut' } } },
    { name: 'Vogelfrei', icon: 'eye', text: 'Beutezeichen: +32 % Schaden für 13 Sek.', set: { 3: { mark: { dur: 13, vuln: 0.32 } } } },
  ],
  master: { name: 'Nachladen', text: 'Sternenpfeil ist nach 32, Kopfschuss nach 8 Sek. wieder bereit.', set: { 5: { cd: 32 }, 4: { cd: 8 } } },
  proc: { on: 'crit', ch: 0.25, k: 4, text: 'Kritische Treffer machen Kopfschuss manchmal sofort bereit, ganz ohne Zielzeit.' },
});
path('baer', {
  cls: 'waldlaeufer', name: 'Bärenhüter', role: 'Dein Bär ist der Beschützer', icon: { k: 'paw', c: '#e0a060' }, sc: { dex: 0.6, vit: 0.5 }, pow: 0.62,
  tank: { threat: 0.3 }, bear: true,
  desc: 'Brumm, ein dicker Bär, stellt sich vor dich und steckt alles ein. Du schießt aus sicherer Entfernung und passt auf ihn auf. Gut für den Einstieg.',
  play: 'Fass! schickt Brumm los, Urgebrüll holt alle auf ihn, der Honigpfeil hält ihn am Leben.',
  kit: [
    { name: 'Fass!', type: 'target', at: 240, range: 13, cd: 5, dmg: 1.1, proj: 'arrow2', bear: { do: 'fass', dmg: 1, taunt: 3, stun: 0.8 }, look: 'fass', icon: 'paw', text: 'Dein Pfeil zeigt Brumm das Ziel. Er springt los, wirft es um und wird 3 Sek. lang als Einziger angegriffen, auch von Bossen.' },
    { name: 'Urgebrüll', type: 'self', at: 340, cd: 12, bear: { do: 'ruf', r: 8, taunt: 4, guard: 0.3, dur: 6 }, look: 'gebruell', icon: 'shout', c: '#ffc070', text: 'Brumm richtet sich auf und brüllt: Alle bis 8 m um ihn greifen ihn an. 6 Sek. lang nimmt er 30 % weniger Schaden.' },
    { name: 'Honigpfeil', type: 'self', at: 300, cd: 8, bear: { do: 'honig', heal: 0.3, ward: 0.08 }, look: 'honig', icon: 'honey', c: '#ffcf4a', text: 'Ein Pfeil voller Honig: heilt Brumm um 30 % seines Lebens und gibt ihm einen Schutzschild. Schläft er gerade, wacht er 10 Sek. früher auf.' },
    { name: 'Gemeinsame Jagd', type: 'target', at: 300, range: 13, cd: 8, dmg: 1.7, dot: 0.2, dotDur: 6, tag: 'blut', proj: 'arrow2', bear: { do: 'pranke', dmg: 1.8, r: 3.8 }, look: 'jagd', icon: 'claw', c: '#ff9a5a', text: 'Ihr schlagt zusammen zu: dein Pfeil lässt das Ziel bluten, Brumms Pranken treffen alle um ihn herum.' },
    { name: 'Urbär', type: 'self', at: 600, cd: 50, bear: { do: 'ur', dur: 12, x: 1.9, guard: 0.35, heal: 0.5, dmg: 3, r: 6, stun: 1.5, taunt: 4 }, look: 'ult', icon: 'bear', text: 'Brumm wird 12 Sek. lang zum riesigen Urbären: Er stampft den Boden auf, heilt sich um die Hälfte, schlägt fast doppelt so hart zu und steckt 35 % mehr weg.' },
  ],
  forms: [
    { name: 'Dickes Fell', icon: 'wall', text: 'Brumm hat 25 % mehr Leben, und wer ihn schlägt, verletzt sich.', pet: { hp: 1.25, thorns: 0.35 }, set: {} },
    { name: 'Wildheit', icon: 'claw', text: 'Brumm schlägt 30 % härter zu, und seine normalen Hiebe treffen alle vor ihm voll.', pet: { dmg: 1.3, cleave: 1 }, set: {} },
  ],
  mods: [
    { name: 'Blutsbund', icon: 'heart', text: 'Brumm fängt 40 % des Schadens ab, den du bekommst, und 8 % deines Schadens heilen ihn.', pet: { bond: 0.4, feed: 0.08 }, set: {} },
    { name: 'Honigtopf', icon: 'circle', text: 'Der Honigpfeil heilt auch den am stärksten Verletzten deiner Gruppe und lädt ein Viertel schneller.', set: { 3: { cdX: 0.75, share: 0.22 } } },
  ],
  master: { name: 'Herr des Waldes', text: 'Urbär ist nach 35, Urgebrüll nach 9 Sek. wieder bereit.', set: { 5: { cd: 35 }, 2: { cd: 9 } } },
  proc: { on: 'auto', ch: 0.2, k: 1, text: 'Normale Treffer machen Fass! manchmal sofort bereit.' },
});
path('pfeilsturm', {
  cls: 'waldlaeufer', name: 'Pfeilsturm', role: 'Alles eindecken', icon: { k: 'rain', c: '#ffe0a0' }, sc: { dex: 0.8, str: 0.4 }, pow: 1.5, one: 0.1,
  desc: 'Warum ein Pfeil, wenn es zwanzig sein können?',
  play: 'Pfeilregen verlangsamt den Haufen, Fächerschuss hinein, und wer zu nah kommt, fliegt mit der Salve weg.',
  kit: [
    { name: 'Fächerschuss', type: 'cone', at: 260, range: 10, arc: 0.5, pick: 9, cd: 4, dmg: 1.4, look: 'faecher', icon: 'fan', text: 'Neun Pfeile im breiten Fächer.' },
    { name: 'Pfeilregen', type: 'ground', range: 13, radius: 4.8, delay: 0.45, waves: 4, waveMs: 380, cd: 10, dmg: 0.5, slow: 0.3, slowDur: 2.5, look: 'rain', icon: 'rain', text: 'Vier Wellen Pfeile gehen auf ein Gebiet nieder und verlangsamen.' },
    { name: 'Federleicht', type: 'self', cd: 15, buff: { dur: 7, aspd: 0.45, autoSplash: 3, autoSplashF: 0.75 }, look: 'feder', icon: 'wings', c: '#c8f0ff', text: '7 Sek. lang schießt du 45 % schneller, und jeder Pfeil zersplittert auf Gegner daneben.' },
    { name: 'Rückstoßsalve', type: 'aoeSelf', at: 260, radius: 6.5, push: 4, cd: 9, dmg: 1.5, look: 'rundum', icon: 'spin', text: 'Pfeile in alle Richtungen. Wer dir zu nahe kam, fliegt 4 m weit weg.' },
    { name: 'Himmel voller Pfeile', type: 'ground', range: 13, radius: 7, delay: 0.65, waves: 5, waveMs: 320, cd: 45, dmg: 1.25, look: 'ult', icon: 'cloud', text: 'So viele Pfeile, dass es dunkel wird.' },
  ],
  forms: [
    { name: 'Pfeilwand', icon: 'fan', text: 'Fächerschuss wird fast zum Halbkreis und trifft 25 % härter.', set: { 1: { arc: 1.1, pick: 20, dmgX: 1.25 } } },
    { name: 'Dauerregen', icon: 'rain', text: 'Pfeilregen dauert doppelt so lang.', set: { 2: { waves: 8 } } },
  ],
  mods: [
    { name: 'Brandpfeile', icon: 'fire', text: 'Fächerschuss, Pfeilregen und Salve lassen 4 Sek. lang brennen.', set: { 1: { dot: 0.13, dotDur: 4, tag: 'brand' }, 2: { dot: 0.13, dotDur: 4, tag: 'brand' }, 4: { dot: 0.13, dotDur: 4, tag: 'brand' } } },
    { name: 'Schwere Spitzen', icon: 'rock', text: 'Fächerschuss: +50 % gegen Verlangsamte. +8 % Krit auf alles.', set: { '*': { critAdd: 8 }, 1: { vs: { kalt: 0.5 } } } },
  ],
  master: { name: 'Ewiger Köcher', text: 'Himmel voller Pfeile ist nach 32, Federleicht nach 12 Sek. wieder bereit.', set: { 5: { cd: 32 }, 3: { cd: 12 } } },
  proc: { on: 'auto', ch: 0.18, k: 1, text: 'Normale Treffer machen Fächerschuss manchmal sofort bereit.' },
});

// ------------------------------------------------------------------ Priester
path('richter', {
  cls: 'priester', name: 'Lichtrichter', role: 'Heilt durch Angreifen', icon: { k: 'light', c: '#fff0a0' }, sc: { int: 1.0 }, magic: true, pow: 0.75,
  desc: 'Du kämpfst mitten in deiner Gruppe: Jeder deiner Lichttreffer heilt alle, die nah am Gegner stehen.',
  play: 'Bannkreis um dich legen, im Kreis kämpfen, drei Siegel sammeln und mit dem Urteil die ganze Gruppe schützen.',
  kit: [
    { name: 'Heiliges Licht', type: 'target', at: 120, range: 6, cast: 0.5, cd: 3, dmg: 2.3, bless: 0.25, blessR: 6.5, mark: { k: 'siegel', max: 3, dur: 10 }, look: 'p_licht', icon: 'light', text: 'Ein Strahl von oben, der ein Siegel setzt (bis zu 3). Heilt dich und alle Verbündeten bis 6,5 m um das Ziel.' },
    { name: 'Lichtlanze', type: 'line', at: 300, range: 8, width: 2.4, cd: 7, dmg: 1.5, bless: 0.25, blessR: 6.5, mark: { k: 'siegel', max: 3, dur: 10 }, look: 'lichtlanze', icon: 'spear', text: 'Durchdringt alle in der Linie und setzt bei jedem ein Siegel. Heilt Verbündete, die nah an den Getroffenen stehen.' },
    { name: 'Bannkreis', type: 'aoeSelf', at: 450, radius: 4.8, noTarget: true, cd: 13, dmg: 0.5, slow: 0.4, slowDur: 1.5, zone: { dur: 7, r: 4.8, f: 0.24, slow: 0.4, heal: 0.1, power: 0.2 }, look: 'bann', icon: 'circle', text: 'Du steckst 7 Sek. lang deine Kampfzone ab. Du und deine Gruppe richtet darin 20 % mehr Schaden an und werdet leicht geheilt, Gegner werden verletzt und gebremst.' },
    { name: 'Urteil', type: 'target', at: 420, range: 6, cd: 9, dmg: 1.4, eat: 'siegel', eatX: 0.6, sealN: 3, sealWard: 0.1, splash: 3.4, splashF: 0.65, look: 'gericht', icon: 'hammer', c: '#ffd45a', text: 'Verbraucht alle Siegel: je Siegel +60 % Schaden. Bei drei Siegeln bekommt deine ganze Gruppe einen Schutzschild.' },
    { name: 'Jüngster Tag', type: 'ground', range: 6, radius: 6.5, delay: 0.7, cd: 45, dmg: 7, blessAll: 0.3, look: 'ult', icon: 'sun', text: 'Der Himmel öffnet sich: vernichtet Gegner und heilt alle Verbündeten in der Fläche um 30 % ihres Lebens.' },
  ],
  forms: [
    { name: 'Himmelsgericht', icon: 'hammer', text: 'Urteil trifft ein viel größeres Gebiet mit voller Wucht, und sein Schild ist stärker.', set: { 4: { splash: 5, splashF: 1, sealWard: 0.15 } } },
    { name: 'Lichtflut', icon: 'light', text: 'Heiliges Licht ohne Zauberzeit, Lichtlanze lädt ein Drittel schneller.', set: { 1: { cast: 0 }, 2: { cdX: 0.67 } } },
  ],
  mods: [
    { name: 'Gnade', icon: 'heal', text: 'Heiliges Licht und Lichtlanze heilen viel stärker und bis 9 m weit. Auch das Urteil heilt.', set: { 1: { bless: 0.42, blessR: 9 }, 2: { bless: 0.42, blessR: 9 }, 4: { bless: 0.3, blessR: 9 } } },
    { name: 'Blendung', icon: 'eye', text: '+14 % Krit auf alles.', set: { '*': { critAdd: 14 } } },
  ],
  master: { name: 'Letzte Instanz', text: 'Jüngster Tag ist nach 32, Urteil nach 7 Sek. wieder bereit.', set: { 5: { cd: 32 }, 4: { cd: 7 } } },
  proc: { on: 'cast', ch: 0.27, k: 1, text: 'Deine Zauber machen Heiliges Licht manchmal sofort bereit, ohne Zauberzeit.' },
});
path('quell', {
  cls: 'priester', name: 'Lebensquell', role: 'Heiler', icon: { k: 'heal', c: '#7dffa0' }, sc: { int: 1.0 }, magic: true, pow: 1,
  desc: 'Du hältst alle am Leben und machst nebenbei Schaden.',
  play: 'Strahl für einen, Welle für alle, Engelsschild vor dem großen Angriff.',
  kit: [
    { name: 'Lebensstrahl', type: 'target', at: 200, range: 12, cd: 3, dmg: 2.2, care: 1.2, careN: 1, noTarget: true, look: 'leben', icon: 'heal', text: 'Trifft einen Gegner und heilt zugleich den am stärksten Verletzten. Geht auch ohne Gegner.' },
    { name: 'Heilende Welle', type: 'hop', at: 320, range: 12, cd: 8, dmg: 1.3, care: 1.3, noTarget: true, hop: { do: 'welle', n: 3, r: 8, ms: 150 }, look: 'welle', icon: 'wave', c: '#8affd0', text: 'Eine Woge springt abwechselnd zu den drei am stärksten Verletzten und zu Gegnern: Freunde heilt sie, Feinde trifft sie. Geht auch ohne Gegner.' },
    { name: 'Engelsschild', type: 'self', cd: 15, wardAll: 0.14, look: 'p_segen', icon: 'wings', c: '#ffe07a', text: 'Ein Schutzschild für die ganze Gruppe.' },
    { name: 'Lebensquelle', type: 'ground', range: 11, radius: 4.5, delay: 0.45, cd: 15, dmg: 0.4, noTarget: true, zone: { dur: 7, r: 4.5, f: 0.24, heal: 0.4 }, look: 'quelle', icon: 'circle', text: '7 Sek. lang sprudelt eine Quelle: Verbündete darin heilen, Gegner nehmen Schaden.' },
    { name: 'Wunder', type: 'aoeSelf', at: 500, radius: 9, cd: 60, dmg: 4.5, miracle: 0.4, noTarget: true, look: 'ult', icon: 'revive', text: 'Heilt die ganze Gruppe sofort um 40 % des Lebens und verbrennt Gegner ringsum.' },
  ],
  forms: [
    { name: 'Lebenskette', icon: 'chain', text: 'Lebensstrahl heilt drei Verbündete und springt auf zwei weitere Gegner.', set: { 1: { careN: 3, chain: 2, chainF: 0.7 } } },
    { name: 'Schutzengel', icon: 'bless', text: 'Lebensstrahl gibt dem Geheilten zusätzlich einen Schutzschild, Engelsschild ist deutlich stärker.', set: { 1: { careWard: 0.05 }, 3: { wardAll: 0.22 } } },
  ],
  mods: [
    { name: 'Nachklang', icon: 'heart', text: 'Wer geheilt wurde, regeneriert noch 4 Sek. lang weiter.', set: { 1: { regen: 0.4 }, 2: { regen: 0.4 } } },
    { name: 'Zornige Gnade', icon: 'light', text: '35 % mehr Schaden, damit du auch allein gut vorankommst.', set: { '*': { dmgX: 1.35 } } },
  ],
  master: { name: 'Unerschöpflich', text: 'Wunder ist nach 42, Engelsschild nach 11 Sek. wieder bereit.', set: { 5: { cd: 42 }, 3: { cd: 11 } } },
  proc: { on: 'cast', ch: 0.27, k: 2, text: 'Deine Zauber machen Heilende Welle manchmal sofort bereit.' },
});
path('kampf', {
  cls: 'priester', name: 'Kampfpriester', role: 'Beten und draufhauen', icon: { k: 'hammer', c: '#ffc04a' }, sc: { str: 0.9, dex: 0.4 }, magic: true, pow: 1,
  desc: 'Gesegnete Schläge, die dich heilen, und ein Hammer, der alles beendet.',
  play: 'Weihschlag setzt Siegel, der Richthammer verbraucht sie und betäubt.',
  kit: [
    { name: 'Weihschlag', type: 'melee', at: 200, cd: 4, dmg: 2.6, leech: 12, mark: { k: 'siegel', max: 3, dur: 10 }, look: 'weih', icon: 'slash', text: 'Ein gesegneter Schlag, der dich heilt und ein Siegel setzt (bis zu 3).' },
    { name: 'Lichtwirbel', type: 'aoeSelf', at: 220, radius: 4.4, cd: 7, dmg: 1.4, mark: { k: 'siegel', max: 3, dur: 10 }, look: 'lichtwirbel', icon: 'spin', c: '#fff0a0', text: 'Trifft alle ringsum und setzt bei jedem ein Siegel.' },
    { name: 'Heiliger Zorn', type: 'self', cd: 15, buff: { dur: 8, aspd: 0.3, atkPct: 0.3, ranked: 1 }, look: 'p_segen', icon: 'bless', text: '8 Sek. lang treffen alle deine Schläge und Fertigkeiten 30 % härter, und sie laden schneller.' },
    { name: 'Richthammer', type: 'melee', at: 440, cd: 10, dmg: 2.7, eat: 'siegel', eatX: 0.4, stun: 1.4, splash: 3, splashF: 0.5, look: 'hammer', icon: 'hammer', text: 'Ein Hammer aus Licht betäubt das Ziel und verbraucht Siegel: je Siegel +40 % Schaden.' },
    { name: 'Engelsgestalt', type: 'self', cd: 55, buff: { dur: 12, atkPct: 0.2, guard: 0.2, aspd: 0.2, autoSplash: 3.4, autoSplashF: 0.6 }, healPct: 0.35, look: 'ult', icon: 'wings', text: 'Heilt dich, 12 Sek. lang +20 % Angriff und Tempo, 20 % weniger Schaden, und jeder Schlag trifft auch alle daneben.' },
  ],
  forms: [
    { name: 'Lichtsplitter', icon: 'circle', text: 'Im Heiligen Zorn zersplittert jeder Schlag und trifft alle daneben.', set: { 3: { buff: { autoSplash: 3, autoSplashF: 0.6 } } } },
    { name: 'Hammerfest', icon: 'hammer', text: 'Richthammer lädt 30 % schneller und bekommt +65 % je Siegel.', set: { 4: { cdX: 0.7, eatX: 0.65 } } },
  ],
  mods: [
    { name: 'Blutgebet', icon: 'heart', text: 'Lichtwirbel und Richthammer heilen dich um 10 % ihres Schadens.', set: { 2: { leech: 10 }, 4: { leech: 10 } } },
    { name: 'Märtyrer', icon: 'wall', text: 'Heiliger Zorn: dazu 20 % weniger Schaden und +12 % Krit.', set: { 3: { buff: { guard: 0.2, crit: 12 } } } },
  ],
  master: { name: 'Erzengel', text: 'Engelsgestalt ist nach 40, Heiliger Zorn nach 12 Sek. wieder bereit.', set: { 5: { cd: 40 }, 3: { cd: 12 } } },
  proc: { on: 'cast', ch: 0.25, k: 1, text: 'Deine Fertigkeiten machen Weihschlag manchmal sofort bereit.' },
});

export const PATHS = P;
export const KIT = K;                                  // Grundform aller Weg-Fertigkeiten
// Zeitpunkt des Treffers in ms nach dem Auslösen: Server, Bewegung, Effekt und Klang richten sich alle danach
export const hitAt = (d) => d.at || (d.delay || 0) * 1000 || 160;
export const pathsFor = (cls) => Object.values(P).filter((p) => p.cls === cls);

function apply(def, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'dmgX') def.dmg *= v;
    else if (k === 'dotX') def.dot *= v;
    else if (k === 'cdX') def.cd = Math.round(def.cd * v * 10) / 10;
    else if (k === 'critAdd') def.critAdd = (def.critAdd || 0) + v;
    else if (k === 'icon') def.icon = { ...def.icon, k: v };
    else if (v && typeof v === 'object') def[k] = { ...def[k], ...v };   // buff, vs, zone, mark ergänzen
    else def[k] = v;
  }
}

// Stand als kurzer Text, z. B. „feuer.0.1.0“ (Weg, Form, Vertiefung, Meister) – so sehen andere Spieler den richtigen Effekt
export function pathCode(c) {
  const b = c.build;
  if (!b || !P[b.path] || P[b.path].cls !== c.cls || c.level < PATH_LEVEL) return null;
  return `${b.path}.${c.level >= FORM_LEVEL ? b.form ?? '-' : '-'}.${c.level >= MOD_LEVEL ? b.mod ?? '-' : '-'}.${c.level >= MASTER_LEVEL ? 1 : 0}`;
}
const cache = new Map();
// Fertige Weg-Fertigkeit mit allen Entscheidungen
export function kitDef(id, code) {
  const base = K[id];
  if (!base) return null;
  const [pid, f, m, g] = (code || '').split('.');
  if (pid !== base.path) return base;
  const key = id + '|' + code;
  if (cache.has(key)) return cache.get(key);
  const p = P[pid], def = { ...base, icon: { ...base.icon } };
  def.dmg *= p.pow;
  if (def.dot) def.dot *= p.pow;
  if (def.zone) def.zone = { ...def.zone, f: def.zone.f * p.pow };
  for (const o of [p.forms[f], p.mods[m], g === '1' ? p.master : null]) if (o) for (const n of ['*', base.no + 1]) if (o.set[n]) { apply(def, o.set[n]); if (n !== '*') def.plus = [...(def.plus || []), o.name]; }
  if (def.powX) { def.dmg *= def.powX; if (def.dot) def.dot *= def.powX; if (def.zone) def.zone = { ...def.zone, f: def.zone.f * def.powX }; }   // Meisterschaft: alles härter
  cache.set(key, def);
  return def;
}
// Was der gewählte Weg dauerhaft ändert: Beschützerwerte, Vorrat (Felsplatten, Seelen), Begleittier
export const pathOf = (c) => (pathCode(c) ? P[c.build.path] : null);
export const pathPick = (c) => { const p = pathOf(c); return p ? [c.level >= FORM_LEVEL && p.forms[c.build.form], c.level >= MOD_LEVEL && p.mods[c.build.mod]].filter(Boolean) : []; };
export const stockMax = (c) => { const p = pathOf(c); return p?.stock ? Math.max(p.stock.max, ...pathPick(c).map((o) => o.stock || 0)) : 0; };
export const STOCKS = { platten: { name: 'Felsplatten', c: '#e0a050' }, seelen: { name: 'Seelen', c: '#ff5a78' } };
export const kitFor = (c, id) => { const code = pathCode(c); return code && K[id] ? kitDef(id, code) : null; };
export const kitKnown = (c) => (pathCode(c) ? P[c.build.path].kit.filter((id) => c.level >= K[id].req) : []);

const pc = (v) => Math.round(v * 100) + ' %';
const de = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
// Zahlenzeile für die Oberfläche
export function kitNumbers(d, lv) {
  const m = kitMul(lv), out = [];
  if (d.dmg) out.push(`${pc(d.dmg * m)}${d.hits > 1 ? ` × ${d.hits}` : d.waves > 1 ? ` × ${d.waves}` : ''} Schaden`);
  if (d.dot) out.push(`${pc(d.dot * m)} pro Sek.${d.stacks > 1 ? ' je Stapel' : ''} für ${d.dotDur} s`);
  if (d.zone) out.push(`${pc(d.zone.f * m)} pro Sek. am Boden`);
  if (d.bear?.dmg) out.push(`Brumm ${pc(d.bear.dmg * m)}`);
  if (d.bear?.heal) out.push(`heilt Brumm um ${pc(d.bear.heal)}`);
  if (d.drain) out.push(`heilt ${pc(d.drain)} des Schadens`);
  if (d.wardOne) out.push(`Schild ${pc(d.wardOne * m)} des Lebens`);
  if (d.spend) out.push(`je ${d.spend.care ? 'Seele' : 'Platte'} +${pc(d.spend.care || d.spend.dmg)}`);
  if (d.take) out.push(`sammelt ${pc(d.take * m)} je Zug, bei mehr Gegnern bis doppelt so viel`);
  if (d.hop) out.push(`bis zu ${d.hop.n} ${d.hop.do === 'welle' ? 'Verbündete und Gegner' : 'Gegner'}`);
  if (d.care) out.push(`heilt ${pc(d.care * m)}`);
  if (d.bless) out.push(`heilt ${pc(d.bless)} des Schadens bis ${de(d.blessR)} m`);
  if (d.zone?.power) out.push(`+${pc(d.zone.power)} Schaden im Kreis`);
  if (d.sealWard) out.push(`Schild ${pc(d.sealWard * m)} bei ${d.sealN} Siegeln`);
  if (d.blessAll) out.push(`heilt ${pc(d.blessAll)} des Lebens`);
  if (d.ward) out.push(`Schild ${pc(d.ward)} deines Lebens`);
  if (d.wardAll) out.push(`Schild ${pc(d.wardAll * m)} des Lebens`);
  if (d.one) out.push(`+${pc(d.one)} gegen ein einzelnes Ziel`);
  if (d.critAdd) out.push(`+${d.critAdd} % Krit`);
  if (d.leech) out.push(`${d.leech} % Lebensraub`);
  return out.join(' · ');
}
const TYPES = { melee: () => 'Nahkampf', dash: (d) => `Sprung · ${d.range} m`, target: (d) => `Ziel · ${d.range} m`, line: (d) => `Linie · ${d.range} m`, cone: (d) => `Kegel · ${d.range} m`, hop: (d) => `Springt · ${d.range} m`, aoeSelf: (d) => `Umkreis · ${de(d.radius)} m`, ground: (d) => `Gebiet · ${de(d.radius)} m`, burst: (d) => `Umkreis · ${d.range} m`, self: (d) => (d.bear ? 'Dein Bär' : d.wardOne ? 'Verbündeter' : 'Selbst') };
export const kitType = (d) => `${TYPES[d.type](d)} · ${d.cast ? de(d.cast) + ' s Zauber' : 'sofort'} · ${de(d.cd)} s Abklingzeit`;
export const kitScale = (d) => Object.entries(d.sc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${SC_NAMES[k]} ${'★'.repeat(v >= 0.9 ? 3 : v >= 0.6 ? 2 : 1)}`).join(' · ');
// Auf welche Zustände wartet die Fertigkeit? (Leiste leuchtet, wenn das Ziel ihn hat)
export const kitWants = (d) => [...Object.keys(d.vs || {}).filter((k) => k !== 'full'), ...(d.eat ? [d.eat] : [])];
// Reichweite, bis zu der der Client herangeht (Server prüft mit etwas Spielraum)
export function kitReach(d, weaponRange) {
  switch (d.type) {
    case 'target': case 'ground': case 'dash': case 'burst': case 'hop': return d.range;
    case 'cone': case 'line': return d.range * 0.88;
    case 'aoeSelf': return d.pull || d.radius * 0.8;
    default: return weaponRange;
  }
}
