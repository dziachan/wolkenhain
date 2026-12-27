// Prolog „Die Sturmnacht“: Einstiegsabenteuer neuer Figuren. Karte, Schritte und die geborgte Kraft der Ahnen.
// Ablauf in server/prolog.js, Bild und Anzeige in client/render/prolog.js.
import { fbm, smoothstep } from './rng.js';

export const PROLOG = 'sturmnacht';
export const bend = (z) => 24 + 5.5 * Math.sin(z / 21);   // Mitte der Straße
const at = (z, dx = 0) => [bend(z) + dx, z];

// Lichtungen entlang der Straße: Mitte z, Radius
const FELD = [[138, 9], [112, 10], [84, 10], [57, 13], [27, 15]];
export const STEINE_Z = 57, ARENA_Z = 27, TOR_Z = 9;
function half(z) {
  let r = 5.2 + Math.sin(z * 0.7) * 0.5 + Math.sin(z * 0.31 + 2) * 0.6;
  for (const [cz, cr] of FELD) { const d = Math.abs(z - cz); if (d < cr) r = Math.max(r, Math.sqrt(cr * cr - d * d)); }
  return z < 13 ? 4.2 : r;
}
// Abstand zum begehbaren Rand: negativ = auf dem Weg
export const edge = (x, z) => Math.abs(x - bend(z)) - half(z);
function height(x, z) {
  const e = edge(x, z), n = fbm(x / 10, z / 10, 5, 3) - 0.5;
  const bank = smoothstep(-0.5, 7, e);
  return n * 0.9 + bank * (2.6 + fbm(x / 7, z / 7, 9, 2) * 3.2) + smoothstep(30, 8, z) * 1.6;
}

export const AHNEN = {   // Ahnensteine: je Klasse eine geborgte Gestalt
  krieger: { name: 'Ahne der Krieger', c: '#ff8a5a', path: 'klingentanz', gear: ['drachenschlaechter', 'ritterruestung', 'eisenhelm'], stats: { str: 34, vit: 24, dex: 10, int: 0 }, line: 'Mein Schwert ist dein Schwert. Mitten hinein!' },
  faust: { name: 'Ahne der Fäuste', c: '#ffb03a', path: 'sturm', gear: ['drachenfaeuste', 'meistergi'], stats: { str: 34, vit: 24, dex: 10, int: 0 }, line: 'Sei schneller als der Sturm. Schlag zu!' },
  magier: { name: 'Ahnin der Magie', c: '#8f9cff', path: 'feuer', gear: ['sternenstab', 'sternenrobe', 'zaubererhut'], stats: { str: 0, vit: 24, dex: 10, int: 34 }, line: 'Der Regen löscht dieses Feuer nicht. Heute Nacht gehört es dir.' },
  waldlaeufer: { name: 'Ahnin der Jagd', c: '#8fe06a', path: 'pfeilsturm', gear: ['sturmbogen', 'waldmantel', 'federhut'], stats: { str: 0, vit: 24, dex: 44, int: 0 }, line: 'Lass Pfeile regnen, dichter als dieser Regen.' },
  priester: { name: 'Ahne des Lichts', c: '#ffe98a', path: 'richter', gear: ['sonnenzepter', 'lichtornat', 'heiligenreif'], stats: { str: 0, vit: 28, dex: 0, int: 40 }, line: 'Auch in der schwärzesten Nacht trägst du das Licht.' },
};
const STONES = Object.keys(AHNEN).map((cls, i) => { const a = (-64 + i * 32) * Math.PI / 180; return { cls, x: bend(STEINE_Z) + Math.sin(a) * 8.6, z: STEINE_Z + 1 - Math.cos(a) * 8.6 }; });

// Schritte: title/text zeigt die Anzeige, say spricht Konrad, goal = Lichtsäule, n = wie viele besiegt werden müssen
export const SCHRITTE = [
  { id: 'wach', title: 'Steh auf!', text: 'Klicke auf den Boden oder halte die linke Maustaste, um zu laufen. Komm zu Konrad.', goal: at(125), start: at(139),
    say: 'He! Du lebst! Auf die Beine, der Sturm hat die Karawane zerrissen. Komm her zu mir!' },
  { id: 'kampf', title: 'Verjage die Frischlinge', text: 'Doppelklicke ein Tier (oder Rechtsklick). Deine Figur greift dann von selbst weiter an.', goal: at(111), n: 3, start: at(125),
    say: 'Sturmfrischlinge! Der Donner hat sie toll gemacht. Nimm deinen Knüppel und hau drauf!' },
  { id: 'kiste', title: 'Brich die Kiste auf', text: 'Doppelklicke die Kiste neben dem Wagen.', goal: at(98, 1.5), start: at(104),
    say: 'Gut gemacht! Da vorn liegt Ware aus der Schmiede. Der Händler hat bestimmt nichts dagegen.' },
  { id: 'anlegen', title: 'Leg das Schwert an', text: 'Neue Beute landet im Inventar (I). Bessere Teile tragen einen grünen Pfeil.', goal: null, start: at(98),
    say: 'Eine echte Karawanenklinge! Wirf den Knüppel weg und nimm sie in die Hand.' },
  { id: 'hieb', title: 'Nutze deinen Hieb', text: 'Drück 1 oder tippe auf das erste Feld der Leiste. Fertigkeiten treffen härter als normale Schläge.', goal: at(83), n: 5, start: at(94),
    say: 'Noch mehr von ihnen! Zeig ihnen deinen kräftigen Hieb.' },
  { id: 'steine', title: 'Berühre einen Ahnenstein', text: 'Fünf Ahnen, fünf Kampfstile. Wähle, wessen Kraft du dir leihst.', goal: at(STEINE_Z), start: at(68),
    say: 'Hörst du das? Eine ganze Rotte … Das schaffen wir nie! Die alten Steine – sie leuchten. Leg deine Hand auf einen!' },
  { id: 'rotte', title: 'Halte die Rotte auf', text: 'Fünf neue Fertigkeiten! Drück 1 bis 5 oder tippe auf die Leiste. Ein anderer Stein leiht dir einen anderen Kampfstil.', goal: null, n: 20, start: at(60),
    say: 'Bei allen Wolken … DU leuchtest! Da kommen sie. Mäh sie nieder!' },
  { id: 'boss', title: 'Stell Donnerhauer', text: 'Nutze alle fünf Fertigkeiten, die fünfte ist die stärkste. Weich seinem Ansturm zur Seite aus!', goal: at(ARENA_Z + 4), n: 1, start: at(46),
    say: 'Das war nur seine Brut. Er steht zwischen uns und dem Stadttor. Solange die Kraft noch da ist: Hol ihn dir!' },
  { id: 'tor', title: 'Geh nach Wolkenhain', text: 'Öffne die Kiste und geh durch das Stadttor.', goal: at(TOR_Z + 2), start: at(24),
    say: 'Der Sturm ist vorbei. Die Kraft war nur geborgt, aber merk dir, wie sie sich angefühlt hat. Komm, ich bring dich heim.' },
];
export const stepNo = (id) => SCHRITTE.findIndex((s) => s.id === id);

export const PROLOG_DEF = {
  name: 'Die Sturmnacht', theme: 'nacht', prolog: true, minLevel: 1, rec: '1', boss: 'gewitterkeiler', w: 48, h: 150,
  start: at(139), packs: [], lights: [], height, walk: (x, z) => edge(x, z) < 0 && z > 7 && z < 146,
  stones: STONES,
  kiste: at(98, 1.5),
  // Wagen: x, z, Drehung, Art (kippt = umgestürzt, brennt = in Flammen), Radius der Sperre
  wagons: [[...at(140, -5.4), 0.5, 'kippt', 2], [...at(115, 6.2), -0.7, 'brennt', 2], [...at(101, -3.4), 2.3, 'kippt', 1.8]],
  rocks: [[...at(30, -13.2), 1.7], [...at(22, 12.4), 1.9], [...at(38, 10.4), 1.5], [...at(17, -9.6), 1.5], [...at(66, -9), 1.3], [...at(90, 8.2), 1.2]],
  arena: [bend(ARENA_Z), ARENA_Z, 15, 15],
};
