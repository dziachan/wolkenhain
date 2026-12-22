// Pfade: jede Klasse hat drei Spielweisen. Ein Pfad besteht aus EINEM Hauptskill, der sich im Kampf von selbst
// wiederholt und mit dem Spieler wächst:
//   Stufe 15 Grundform → 18 große Form → 21 Entscheidung (Form A oder B) → 25 Entscheidung (Vertiefung) → 29 Meisterschaft.
// Meisterschaft: jeder n-te Einsatz wird zur Meisterform (riesig, eigener Effekt).
// Der Hauptskill hat für alle die Kennung „haupt“; was er tut, ergibt sich aus Pfad und Entscheidungen.
import { SC_NAMES } from './skills.js';

export const MAIN = 'haupt';
export const PATH_LEVEL = 15;
export const MAIN_MAX = 10;                       // mit Fertigkeitspunkten ausbaubar, je +4 % Schaden
export const NODE_LEVELS = [15, 18, 21, 25, 29];
export const pathChangeCost = (level) => level * 60;   // erster Pfad gratis, Wechsel kostet; Formen wechselt man frei

const P = {};
const path = (id, o) => { P[id] = { id, ...o }; };

// ------------------------------------------------------------------ Krieger
path('waechter', {
  cls: 'krieger', name: 'Wächter', role: 'Beschützer', icon: { k: 'shield', c: '#8fc0ff' }, sc: { vit: 1.2 },
  desc: 'Du stehst vorn. Jeder Schlag bindet Gegner an dich und macht dich härter.',
  base: { name: 'Schildschlag', type: 'melee', cd: 1.4, dmg: 1.9, threat: 3, stunC: 0.15, stun: 0.8, look: 'k_schildschlag',
    text: 'Ein Hieb mit dem Schild, der Gegner auf dich zieht und manchmal betäubt.' },
  big: { name: 'Donnerschild', dmgX: 1.15, splash: 2.8, splashF: 0.6, text: 'Die Wucht trifft auch Gegner daneben.' },
  forms: [
    { name: 'Bebenschild', type: 'aoeSelf', radius: 4.4, cd: 1.5, dmgX: 0.85, splash: 0, slow: 0.35, slowDur: 2, look: 'k_erdstoss', icon: 'quake', text: 'Du rammst den Schild in den Boden: alle ringsum werden getroffen, verlangsamt und greifen dich an.' },
    { name: 'Vergeltung', dmgX: 1.1, ward: 0.035, icon: 'wall', text: 'Jeder Treffer legt einen Schutzschild um dich, der sich aufschichtet. Fast nicht totzukriegen.' },
  ],
  mods: [
    { name: 'Eisenhaut', guard: 0.15, icon: 'barrier', text: 'Im Kampf nimmst du 15 % weniger Schaden.' },
    { name: 'Lebenspakt', leech: 7, icon: 'heart', text: '7 % deines Schadens heilen dich.' },
  ],
  master: { name: 'Titanenfall', nth: 5, dmgX: 2.4, radius: 6, stunC: 1, stun: 1.4, text: 'Jeder 5. Schlag erschüttert alles im Umkreis und betäubt.' },
});
path('henker', {
  cls: 'krieger', name: 'Henker', role: 'Ein Schlag, ein Tod', icon: { k: 'slash', c: '#ff5a3a' }, sc: { str: 1.1 },
  desc: 'Langsam und vernichtend. Du suchst dir ein Ziel und spaltest es.',
  base: { name: 'Spaltschlag', type: 'melee', cd: 2.4, dmg: 3.5, critAdd: 5, look: 'k_spalter', text: 'Ein weit ausgeholter Schlag von oben.' },
  big: { name: 'Schädelspalter', dmgX: 1.18, text: 'Schwerer, härter, lauter.' },
  forms: [
    { name: 'Hinrichtung', exec: 0.9, icon: 'taunt', text: 'Gegner unter 35 % Leben erleiden fast doppelten Schaden. Boss-Killer.' },
    { name: 'Erdspalter', type: 'line', range: 8.5, width: 2.8, dmgX: 0.82, look: 'spalt', icon: 'quake', text: 'Der Schlag reißt den Boden auf und trifft alle in einer Linie vor dir.' },
  ],
  mods: [
    { name: 'Blutdurst', leech: 9, icon: 'heart', text: '9 % deines Schadens heilen dich.' },
    { name: 'Rohe Gewalt', critAdd: 18, icon: 'aim', text: '+18 % Krit auf den Hauptskill.' },
  ],
  master: { name: 'Weltenspalter', nth: 4, dmgX: 2.3, splash: 4, splashF: 0.7, radius: 4, text: 'Jeder 4. Schlag lässt eine riesige Klinge vom Himmel fallen.' },
});
path('klingentanz', {
  cls: 'krieger', name: 'Klingentanz', role: 'Viele auf einmal', icon: { k: 'whirl', c: '#ffb03a' }, sc: { str: 0.7, dex: 0.5 },
  desc: 'Mitten hinein. Je mehr Gegner um dich stehen, desto besser.',
  base: { name: 'Rundumschlag', type: 'aoeSelf', radius: 3.8, cd: 1.15, dmg: 1.4, look: 'k_klingensturm', text: 'Ein Hieb im Kreis, der alle in der Nähe trifft.' },
  big: { name: 'Klingenkreis', radius: 4.5, dmgX: 1.08, text: 'Größerer Kreis, schärfere Klinge.' },
  forms: [
    { name: 'Klingensturm', cd: 0.5, dmgX: 0.46, look: 'wirbel', icon: 'whirl', text: 'Du hörst nicht mehr auf, dich zu drehen. Dauerschaden, auch im Laufen.' },
    { name: 'Sogschnitt', cd: 1.7, dmgX: 1.5, pull: 7.5, icon: 'circle', text: 'Reißt Gegner aus 7 m zu dir heran und schneidet dann alle auf einmal.' },
  ],
  mods: [
    { name: 'Tiefe Wunden', dot: 0.16, dotDur: 5, icon: 'rain', text: 'Getroffene bluten 5 Sek. lang.' },
    { name: 'Kampfgier', leech: 4, icon: 'heart', text: '4 % des Schadens an jedem Gegner heilen dich.' },
  ],
  master: { name: 'Orkan', nth: 7, dmgX: 2.1, radius: 7, pull: 7, text: 'Jeder 7. Hieb wird zum Orkan, der alles einsaugt.' },
});

// ------------------------------------------------------------------ Faustkämpfer
path('himmelsfaust', {
  cls: 'faust', name: 'Himmelsfaust', role: 'Alles in einen Schlag', icon: { k: 'shout', c: '#ff5a2a' }, sc: { str: 1.0, int: 0.8 },
  desc: 'Du sammelst Kraft mit normalen Schlägen und entlädst dein ganzes Mana in einem einzigen Treffer.',
  base: { name: 'Kraftfaust', type: 'melee', cd: 5, dmg: 3.7, dump: 0.5, dumpF: 0.026, gain: 0.05, look: 'f_haken', text: 'Verbraucht die Hälfte deines Manas. Je mehr Mana, desto härter. Normale Schläge füllen es auf.' },
  big: { name: 'Donnerfaust', dmgX: 1.15, splash: 2.6, splashF: 0.4, text: 'Der Einschlag trifft auch die Umgebung.' },
  forms: [
    { name: 'Asuras Zorn', cd: 9, dump: 1, dumpF: 0.032, dmgX: 1.2, look: 'asura', icon: 'light', text: 'Verbraucht dein GESAMTES Mana für einen gewaltigen Schlag. Die höchste Zahl im Spiel.' },
    { name: 'Dreischlag', cd: 4.2, dump: 0.35, hits: 3, dmgX: 0.46, icon: 'slash', text: 'Drei Schläge in einem Atemzug, jeder kann einzeln critten.' },
  ],
  mods: [
    { name: 'Erster Schlag', opener: 0.8, icon: 'eye', text: '+80 % Schaden gegen Ziele mit über 90 % Leben.' },
    { name: 'Druckpunkt', critAdd: 30, icon: 'aim', text: '+30 % Krit auf den Hauptskill.' },
  ],
  master: { name: 'Himmelsbruch', nth: 3, dmgX: 1.6, splash: 5, splashF: 0.6, radius: 5, stunC: 1, stun: 1.2, text: 'Jeder 3. Schlag bricht den Himmel auf und reißt alle ringsum mit.' },
});
path('beben', {
  cls: 'faust', name: 'Erderschütterer', role: 'Umhauen und platt machen', icon: { k: 'quake', c: '#e0a050' }, sc: { str: 0.8, vit: 0.6 },
  desc: 'Zieh sie zusammen und hau sie alle auf einmal um.',
  base: { name: 'Bebenfaust', type: 'aoeSelf', radius: 3.9, cd: 1.35, dmg: 2.1, stunC: 0.2, stun: 0.6, look: 'f_beben', text: 'Beide Fäuste in den Boden: trifft alle und haut manche um.' },
  big: { name: 'Erdrutsch', radius: 4.6, dmgX: 1.15, text: 'Weiterer Umkreis, mehr Wucht.' },
  forms: [
    { name: 'Nachbeben', waves: 2, dmgX: 0.58, radius: 5, icon: 'rain', text: 'Der Boden bebt ein zweites Mal nach.' },
    { name: 'Hochschleudern', cd: 1.7, dmgX: 1.25, stunC: 0.65, stun: 1.0, icon: 'leap', text: 'Schleudert Gegner in die Luft. Sie kommen kaum noch zum Zug.' },
  ],
  mods: [
    { name: 'Steinhaut', guard: 0.14, icon: 'wall', text: 'Im Kampf nimmst du 14 % weniger Schaden.' },
    { name: 'Wucht der Menge', crowd: 0.09, icon: 'circle', text: '+9 % Schaden je getroffenem Gegner.' },
  ],
  master: { name: 'Kontinentalschlag', nth: 5, dmgX: 2, radius: 7.5, stunC: 1, stun: 1.5, text: 'Jeder 5. Schlag bricht die Erde in weitem Umkreis auf.' },
});
path('sturm', {
  cls: 'faust', name: 'Sturmfaust', role: 'Schneller als das Auge', icon: { k: 'whirl', c: '#ffe05a' }, sc: { dex: 0.45 },
  desc: 'Kein großer Skill, nur Fäuste. Du versetzt dich in Rage und prügelst immer schneller.',
  base: { name: 'Sturmhaltung', type: 'stance', cd: 10, dur: 12, aspd: 0.2, critAdd: 8, look: 'f_rausch', text: 'Hält dich dauerhaft im Rausch: 20 % schnellere Schläge, +8 % Krit.' },
  big: { name: 'Sturmrausch', aspd: 0.28, critAdd: 12, text: '28 % schneller, +12 % Krit.' },
  forms: [
    { name: 'Tausend Fäuste', twice: 0.33, icon: 'slash', text: '33 % Chance, dass jeder Schlag doppelt trifft.' },
    { name: 'Nervenpunkt', every: 6, everyF: 2.2, stunC: 1, stun: 1.0, icon: 'taunt', text: 'Jeder 6. Schlag trifft mit 220 % und betäubt.' },
  ],
  mods: [
    { name: 'Tödliche Präzision', critDmg: 0.3, icon: 'aim', text: 'Kritische Treffer machen 30 % mehr Schaden.' },
    { name: 'Adrenalin', leech: 5, icon: 'heart', text: '5 % deines Schadens heilen dich.' },
  ],
  master: { name: 'Hundert-Hiebe-Sturm', nth: 14, burst: 6, burstF: 0.38, radius: 4, text: 'Jeder 14. Schlag entfesselt sechs Hiebe auf alle ringsum.' },
});

// ------------------------------------------------------------------ Magier
path('feuer', {
  cls: 'magier', name: 'Feuer', role: 'Brennen lassen', icon: { k: 'fire', c: '#ff6a2a' }, sc: { int: 1.0 }, magic: true,
  desc: 'Explosionen, Flächenbrand, Meteore. Feuer kennt keine Einzelziele.',
  base: { name: 'Feuerball', type: 'target', range: 12, cast: 0.8, cd: 0.5, dmg: 1.6, splash: 1.8, splashF: 0.4, proj: 'fire', look: 'm_feuerball', text: 'Ein Feuerball, der beim Aufprall platzt.' },
  big: { name: 'Großer Feuerball', dmgX: 1.15, splash: 2.8, splashF: 0.65, size: 1.7, text: 'Doppelt so groß, die Explosion trifft die ganze Gruppe.' },
  forms: [
    { name: 'Flammenwerfer', type: 'cone', range: 7.5, arc: 0.55, cast: 0, cd: 0.4, dmgX: 0.27, splash: 0, proj: null, look: 'flammen', icon: 'fire', text: 'Ein Dauerstrahl aus Feuer. Alles vor dir brennt, solange du willst.' },
    { name: 'Meteor', type: 'ground', range: 12, radius: 4, cast: 1.2, cd: 0.6, delay: 0.6, dmgX: 1.2, splash: 0, proj: null, look: 'meteor', icon: 'meteor', text: 'Du holst Meteore vom Himmel. Langsam, riesig, vernichtend.' },
  ],
  mods: [
    { name: 'Verbrannte Erde', zone: { dur: 4, r: 2.6, f: 0.22 }, icon: 'circle', text: 'Der Boden brennt 4 Sek. weiter und verletzt alle, die darin stehen.' },
    { name: 'Weißglut', dot: 0.2, dotDur: 4, icon: 'light', text: 'Getroffene brennen 4 Sek. lang nach.' },
  ],
  master: { name: 'Sonnensturz', nth: 5, nthForm: [12, 4], dmgX: 2.1, radius: 6.5, look: 'sonne', text: 'Regelmäßig stürzt eine kleine Sonne auf dein Ziel.' },
});
path('frost', {
  cls: 'magier', name: 'Frost', role: 'Bremsen und zerbrechen', icon: { k: 'frost', c: '#8fe0ff' }, sc: { int: 0.8, vit: 0.4 }, magic: true,
  desc: 'Nichts erreicht dich. Du bremst, frierst ein und zerschlägst das Eis.',
  base: { name: 'Eissplitter', type: 'target', range: 12, cast: 0.6, cd: 0.5, dmg: 1.3, slow: 0.3, slowDur: 3, proj: 'frost', look: 'eis', text: 'Ein Splitter, der das Ziel verlangsamt.' },
  big: { name: 'Eisspeer', type: 'line', range: 12, width: 1.8, dmgX: 1.12, slow: 0.4, proj: null, look: 'speer', text: 'Der Speer durchbohrt alle in einer Linie.' },
  forms: [
    { name: 'Blizzard', type: 'ground', radius: 4.6, cast: 0.9, cd: 0.6, waves: 3, waveMs: 420, dmgX: 0.42, slow: 0.5, look: 'blizzard', icon: 'rain', text: 'Ein Schneesturm auf ein Gebiet. Wer hineinläuft, kommt kaum wieder heraus.' },
    { name: 'Eislanze', type: 'target', cast: 1.0, dmgX: 1.3, shatter: 0.5, look: 'lanze', proj: 'frost', size: 1.8, icon: 'aim', text: 'Eine einzige große Lanze: +50 % gegen verlangsamte oder eingefrorene Gegner.' },
  ],
  mods: [
    { name: 'Permafrost', freeze: 0.22, icon: 'frost', text: '22 % Chance, Gegner 1,5 Sek. einzufrieren (nicht bei Bossen).' },
    { name: 'Frostpanzer', guard: 0.16, icon: 'barrier', text: 'Im Kampf nimmst du 16 % weniger Schaden.' },
  ],
  master: { name: 'Eiszeit', nth: 6, dmgX: 2.3, radius: 7, freeze: 1, look: 'eiszeit', text: 'Jeder 6. Zauber lässt alles im weiten Umkreis gefrieren.' },
});
path('blitz', {
  cls: 'magier', name: 'Blitz', role: 'Schnell und überall', icon: { k: 'bolt', c: '#ffee5a' }, sc: { int: 0.7, dex: 0.6 }, magic: true,
  desc: 'Keine Zauberzeit, kein Stillstand. Blitze springen von Gegner zu Gegner.',
  base: { name: 'Blitzschlag', type: 'target', range: 11, cd: 0.9, dmg: 1.08, chain: 1, chainF: 0.6, look: 'm_kettenblitz', text: 'Sofort gewirkt, springt auf einen weiteren Gegner.' },
  big: { name: 'Kettenblitz', chain: 3, chainF: 0.7, dmgX: 1.12, text: 'Springt auf bis zu drei weitere Gegner.' },
  forms: [
    { name: 'Gewitter', type: 'aoeSelf', radius: 7, pick: 6, chain: 0, cd: 0.8, dmgX: 0.72, look: 'gewitter', icon: 'rain', text: 'Über dir hängt eine Gewitterwolke: Blitze treffen bis zu 6 Gegner um dich, auch im Laufen.' },
    { name: 'Dauerstrahl', chain: 0, cd: 0.35, dmgX: 0.26, ramp: 0.1, rampMax: 12, look: 'strahl', icon: 'light', text: 'Ein Strahl auf ein Ziel, der mit jedem Treffer 10 % stärker wird, bis auf über das Doppelte.' },
  ],
  mods: [
    { name: 'Statik', stunC: 0.12, stun: 0.8, critAdd: 8, icon: 'taunt', text: '12 % Chance zu betäuben, +8 % Krit.' },
    { name: 'Entladung', splash: 2.4, splashF: 0.4, icon: 'circle', text: 'Jeder Treffer schlägt auf Gegner daneben über.' },
  ],
  master: { name: 'Zorn des Himmels', nth: 8, nthForm: [8, 16], dmgX: 3, radius: 6, look: 'zorn', stunC: 1, stun: 1, text: 'Regelmäßig schlägt ein gewaltiger Blitz in dein Ziel ein.' },
});

// ------------------------------------------------------------------ Waldläufer
path('scharf', {
  cls: 'waldlaeufer', name: 'Scharfschütze', role: 'Ein Ziel, aus der Ferne', icon: { k: 'aim', c: '#ffd45a' }, sc: { dex: 1.2 },
  desc: 'Größte Reichweite, höchste Krits. Tot, bevor er bei dir ist.',
  base: { name: 'Gezielter Schuss', type: 'target', range: 14.5, cast: 0.7, cd: 0.5, dmg: 2.2, critAdd: 10, proj: 'arrow2', look: 'w_gezielt', text: 'Ein ruhiger, präziser Schuss.' },
  big: { name: 'Durchschuss', type: 'line', range: 14.5, width: 1.6, dmgX: 1.12, look: 'durchschuss', text: 'Der Pfeil durchschlägt alles auf seinem Weg.' },
  forms: [
    { name: 'Kopfschuss', type: 'target', cast: 1.3, dmgX: 1.2, critAdd: 25, exec: 0.5, look: 'kopfschuss', proj: 'arrow2', size: 1.6, icon: 'eye', text: 'Lange zielen, dann ein Schuss mit riesiger Krit-Chance. Stark gegen Angeschlagene.' },
    { name: 'Schnellfeuer', type: 'target', cast: 0, cd: 0.5, dmgX: 0.36, look: 'schnell', proj: 'arrow2', icon: 'slash', text: 'Pfeil um Pfeil ohne Pause, auch im Laufen.' },
  ],
  mods: [
    { name: 'Adlerblick', far: 0.35, icon: 'leap', text: 'Bis zu +35 % Schaden, je weiter das Ziel weg ist.' },
    { name: 'Beutezeichen', ramp: 0.05, rampMax: 8, icon: 'taunt', text: 'Jeder Treffer aufs selbe Ziel macht den nächsten 5 % stärker (bis +40 %).' },
  ],
  master: { name: 'Sternenpfeil', nth: 5, nthForm: [4, 12], dmgX: 2.6, splash: 3.5, splashF: 0.6, radius: 3.5, look: 'stern', text: 'Regelmäßig wird dein Schuss zu einem fallenden Stern.' },
});
path('gift', {
  cls: 'waldlaeufer', name: 'Giftjäger', role: 'Langsam sterben lassen', icon: { k: 'poison', c: '#8fe35a' }, sc: { int: 0.8, dex: 0.5 },
  desc: 'Du vergiftest einen nach dem anderen und schaust zu, wie sie umfallen.',
  base: { name: 'Giftpfeil', type: 'target', range: 13, cd: 0.8, dmg: 0.6, dot: 0.27, dotDur: 6, stacks: 5, proj: 'arrowp', look: 'w_gift', text: 'Gift, das sich bis zu 5-mal aufschichtet.' },
  big: { name: 'Giftwolke', splash: 2.8, splashF: 0.6, dmgX: 1.1, dotX: 1.15, text: 'Platzt beim Treffer und vergiftet alle daneben.' },
  forms: [
    { name: 'Seuche', spread: 5, dotX: 1.15, icon: 'circle', text: 'Stirbt ein Vergifteter, springt sein Gift auf alle in der Nähe.' },
    { name: 'Nervengift', detonate: 1.5, stacks: 5, icon: 'meteor', text: 'Beim 5. Stapel platzt das Gift auf einen Schlag.' },
  ],
  mods: [
    { name: 'Lähmung', slow: 0.4, slowDur: 3, icon: 'frost', text: 'Vergiftete laufen 40 % langsamer.' },
    { name: 'Blutegel', dotLeech: 14, icon: 'heart', text: '14 % des Giftschadens heilen dich.' },
  ],
  master: { name: 'Schlangenregen', nth: 7, dmgX: 2.5, radius: 5.5, splash: 5.5, splashF: 1, look: 'schlange', text: 'Jeder 7. Pfeil lässt Giftschlangen auf ein Gebiet regnen.' },
});
path('pfeilsturm', {
  cls: 'waldlaeufer', name: 'Pfeilsturm', role: 'Alles eindecken', icon: { k: 'rain', c: '#ffe0a0' }, sc: { dex: 0.8, str: 0.4 },
  desc: 'Warum ein Pfeil, wenn es zehn sein können?',
  base: { name: 'Fächerschuss', type: 'cone', range: 10, arc: 0.42, pick: 5, cd: 0.9, dmg: 1.5, look: 'faecher', text: 'Fünf Pfeile im Fächer.' },
  big: { name: 'Pfeilwand', arc: 0.6, pick: 9, dmgX: 1.12, text: 'Neun Pfeile, breiterer Fächer.' },
  forms: [
    { name: 'Pfeilregen', type: 'ground', range: 13, radius: 4.6, pick: 0, waves: 3, waveMs: 300, cast: 0.4, cd: 0.7, dmgX: 0.4, look: 'rain', icon: 'rain', text: 'Es regnet Pfeile auf ein Gebiet, drei Wellen hintereinander.' },
    { name: 'Rundumschuss', type: 'aoeSelf', radius: 7.5, pick: 12, cd: 0.85, dmgX: 0.9, look: 'rundum', icon: 'whirl', text: 'Pfeile in alle Richtungen, auch im Laufen. Zieh sie hinter dir her.' },
  ],
  mods: [
    { name: 'Brandpfeile', dot: 0.15, dotDur: 4, icon: 'fire', text: 'Getroffene brennen 4 Sek. lang.' },
    { name: 'Schwere Spitzen', slow: 0.35, slowDur: 2.5, critAdd: 8, icon: 'rock', text: 'Verlangsamt um 35 % und +8 % Krit.' },
  ],
  master: { name: 'Himmel voller Pfeile', nth: 6, dmgX: 2, radius: 7, look: 'pfeilhimmel', text: 'Jeder 6. Schuss verdunkelt den Himmel mit Pfeilen.' },
});

// ------------------------------------------------------------------ Priester
path('richter', {
  cls: 'priester', name: 'Lichtrichter', role: 'Licht als Waffe', icon: { k: 'light', c: '#fff0a0' }, sc: { int: 1.0 }, magic: true,
  desc: 'Der Himmel schlägt für dich zu. Ein Priester, der nicht heilt, sondern urteilt.',
  base: { name: 'Heiliges Licht', type: 'target', range: 11, cast: 0.5, cd: 0.5, dmg: 1.35, look: 'p_licht', text: 'Ein Lichtstrahl von oben.' },
  big: { name: 'Lichtsäule', splash: 2.4, splashF: 0.6, dmgX: 1.12, text: 'Der Strahl wird zur Säule und trifft die Umgebung.' },
  forms: [
    { name: 'Himmelsgericht', type: 'ground', radius: 4, cast: 0.9, cd: 0.6, delay: 0.3, dmgX: 1.08, splash: 0, look: 'gericht', icon: 'bless', text: 'Mehrere Säulen schlagen auf ein ganzes Gebiet ein.' },
    { name: 'Lichtlanze', type: 'line', range: 12, width: 2, cast: 0, cd: 0.8, dmgX: 0.66, splash: 0, look: 'lichtlanze', icon: 'aim', text: 'Ein waagrechter Strahl, sofort gewirkt, der alles durchdringt.' },
  ],
  mods: [
    { name: 'Gnade', mend: 0.35, mendN: 1, icon: 'heal', text: '35 % deines Schadens heilen den am stärksten verletzten Verbündeten.' },
    { name: 'Blendung', critAdd: 14, slow: 0.25, slowDur: 2, icon: 'eye', text: '+14 % Krit, Getroffene werden langsamer.' },
  ],
  master: { name: 'Jüngster Tag', nth: 6, dmgX: 2.6, radius: 6, look: 'juengster', text: 'Jeder 6. Zauber öffnet den Himmel.' },
});
path('quell', {
  cls: 'priester', name: 'Lebensquell', role: 'Heiler', icon: { k: 'heal', c: '#7dffa0' }, sc: { int: 1.0 }, magic: true,
  desc: 'Du hältst alle am Leben und machst nebenbei Schaden. Der Skill sucht sich selbst, wer Hilfe braucht.',
  base: { name: 'Lebensstrahl', type: 'target', range: 12, cd: 1.1, dmg: 0.95, care: 1.15, careN: 1, look: 'leben', noTarget: true, text: 'Trifft einen Gegner und heilt zugleich den am stärksten Verletzten. Geht auch ohne Gegner.' },
  big: { name: 'Lebensflut', care: 1.35, careN: 2, dmgX: 1.1, text: 'Heilt zwei Verbündete gleichzeitig, stärker.' },
  forms: [
    { name: 'Lebenskette', careN: 5, care: 1.15, chain: 2, chainF: 0.6, icon: 'circle', text: 'Springt durch die ganze Gruppe und durch drei Gegner.' },
    { name: 'Schutzengel', careN: 1, care: 2.0, careWard: 0.06, icon: 'bless', text: 'Eine starke Heilung für einen, die ihm zusätzlich einen Schutzschild gibt. Ideal für den Tank.' },
  ],
  mods: [
    { name: 'Nachklang', regen: 0.3, icon: 'heart', text: 'Geheilte regenerieren noch 4 Sek. lang weiter.' },
    { name: 'Zornige Gnade', dmgX: 1.4, icon: 'light', text: '40 % mehr Schaden, damit du auch allein gut vorankommst.' },
  ],
  master: { name: 'Wunder', nth: 7, dmgX: 1.8, miracle: 0.22, radius: 10, look: 'wunder', text: 'Jeder 7. Zauber heilt die ganze Gruppe um 22 % des Lebens.' },
});
path('kampf', {
  cls: 'priester', name: 'Kampfpriester', role: 'Beten und draufhauen', icon: { k: 'bless', c: '#ffc04a' }, sc: { str: 0.9, dex: 0.4 }, magic: true,
  desc: 'Deine normalen Treffer sind gesegnet. Der Schadenspriester für Auto-Angriffe.',
  base: { name: 'Heiliger Zorn', type: 'stance', cd: 10, dur: 12, aspd: 0.18, bonus: 0.35, critAdd: 5, look: 'p_segen', text: 'Hält dich gesegnet: 18 % schneller, jeder Treffer macht 35 % mehr Schaden als Licht.' },
  big: { name: 'Flammender Zorn', aspd: 0.24, bonus: 0.45, critAdd: 8, text: '24 % schneller, 45 % mehr Lichtschaden, +8 % Krit.' },
  forms: [
    { name: 'Lichtsplitter', autoSplash: 2.8, autoSplashF: 0.55, icon: 'circle', text: 'Jeder Treffer zersplittert und verletzt alle daneben.' },
    { name: 'Urteil', every: 5, everyF: 2.6, stunC: 1, stun: 0.8, icon: 'taunt', text: 'Jeder 5. Treffer ist ein Urteil: 260 % Schaden und Betäubung.' },
  ],
  mods: [
    { name: 'Blutgebet', leech: 7, icon: 'heart', text: '7 % deines Schadens heilen dich.' },
    { name: 'Märtyrer', guard: 0.12, critDmg: 0.25, icon: 'wall', text: '12 % weniger Schaden, Krits 25 % stärker.' },
  ],
  master: { name: 'Engelsschar', nth: 12, burst: 5, burstF: 1.0, radius: 5, look: 'engel', text: 'Jeder 12. Treffer ruft fünf Engelsklingen herab.' },
});

export const PATHS = P;
export const pathsFor = (cls) => Object.values(P).filter((p) => p.cls === cls);

function apply(def, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'dmgX') def.dmg = (def.dmg || 0) * v;
    else if (k === 'dotX') def.dot = (def.dot || 0) * v;
    else if (k === 'critAdd') def.critAdd = (def.critAdd || 0) + v;
    else if (['text', 'nth', 'nthForm'].includes(k)) continue;
    else def[k] = v;
  }
}

// Ausbaustand als kurzer Text, z. B. „feuer.3.a.b“ – so wissen andere Spieler, welcher Effekt zu sehen ist
export function pathCode(c) {
  const b = c.build;
  if (!b || !P[b.path] || P[b.path].cls !== c.cls) return null;
  const n = NODE_LEVELS.filter((l) => c.level >= l).length;
  if (!n) return null;
  return `${b.path}.${n}.${b.form ?? '-'}.${b.mod ?? '-'}`;
}
const cache = new Map();
// Fertiger Hauptskill aus dem Ausbaustand. ult = Meisterform
export function mainDef(code, ult = false) {
  if (!code) return null;
  const key = code + (ult ? '!' : '');
  if (cache.has(key)) return cache.get(key);
  const [id, ns, fs, ms] = code.split('.');
  const p = P[id], n = +ns;
  if (!p) return null;
  const def = { id: MAIN, cls: p.cls, path: id, max: MAIN_MAX, cast: 0, range: 0, sc: p.sc, magic: !!p.magic, mp: [0, 0], icon: { ...p.icon }, stage: n, size: 1 };
  apply(def, p.base);
  if (n >= 2) apply(def, p.big);
  const f = n >= 3 && fs !== '-' ? p.forms[+fs] : null;
  if (f) { const { icon, ...rest } = f; apply(def, rest); def.icon.k = icon; def.form = +fs; }
  if (n >= 4 && ms !== '-') { const { name, icon, ...rest } = p.mods[+ms]; void name; void icon; apply(def, rest); def.mod = +ms; }
  if (n >= 5) def.nth = p.master.nthForm && def.form !== undefined ? p.master.nthForm[def.form] : p.master.nth;
  if (ult) { apply(def, p.master); def.ult = true; def.look = p.master.look || 'meister'; }
  def.desc = () => mainText(def);
  cache.set(key, def);
  return def;
}
export const mainFor = (c, ult) => mainDef(pathCode(c), ult);
export const mainLevelMul = (lv) => 1 + 0.04 * (Math.max(1, lv) - 1);

const pc = (v) => Math.round(v * 100) + ' %';
function mainText(d) {
  const p = P[d.path];
  const parts = [d.form !== undefined ? p.forms[d.form].text : d.stage >= 2 ? p.big.text : p.base.text];
  if (d.mod !== undefined) parts.push(p.mods[d.mod].text);
  if (d.nth) parts.push(p.master.text);
  return parts.join(' ');
}
// Zahlenzeile für die Oberfläche
export function mainNumbers(d, lv) {
  const m = mainLevelMul(lv), out = [];
  if (d.type === 'stance') out.push(`Tempo +${pc(d.aspd)}`);
  else out.push(`${pc(d.dmg * m)}${d.hits > 1 ? ` × ${d.hits}` : d.waves > 1 ? ` × ${d.waves}` : ''} Schaden`, `alle ${(Math.max(0.35, d.cd) + d.cast).toFixed(1).replace('.', ',')} s`);
  if (d.radius && d.type !== 'melee' && d.type !== 'target') out.push(`${d.radius} m Umkreis`);
  if (d.dot) out.push(`${pc(d.dot * m)} pro Sek. für ${d.dotDur} s`);
  if (d.care) out.push(`heilt ${pc(d.care * m)}`);
  if (d.critAdd) out.push(`+${d.critAdd} % Krit`);
  return out.join(' · ');
}
export const mainScale = (d) => Object.entries(d.sc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${SC_NAMES[k]} ${'★'.repeat(v >= 0.9 ? 3 : v >= 0.6 ? 2 : 1)}`).join(' · ');
// Reichweite, in der sich der Hauptskill lohnt (Client läuft bis dahin, Server prüft damit)
export function mainReach(d, weaponRange) {
  switch (d.type) {
    case 'target': case 'ground': return d.range;
    case 'cone': case 'line': return d.range * 0.88;
    case 'aoeSelf': return Math.max(weaponRange > 5 ? 0 : 1.6, d.radius * 0.62);
    default: return weaponRange;
  }
}
