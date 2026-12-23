// Inhalt der Dungeontruhen. Auch der Tooltip („Fundort“) liest hier nach, damit er immer stimmt.
// set = Set dieses Dungeons, cls = Klassenausrüstung, pool = freie Teile, rare = sehr selten
export const CHEST_LOOT = {
  wurzelhoehle: {
    set: 'sporen', cls: {}, pool: [], rare: ['pilzkrone'],
    extra: [['koenigsspore', 1], ['trank', 3]], gold: [140, 240], minR: 1, luck: 0.7,
  },
  gruft: {
    cls: {
      krieger: ['drachenzahn', 'ritterruestung', 'drachenschlaechter'], faust: ['drachenfaeuste', 'meistergi'], magier: ['sternenstab', 'sternenrobe'],
      waldlaeufer: ['sturmbogen', 'waldmantel'], priester: ['sonnenzepter', 'lichtornat'], vagabund: ['schattenmantel'],
    },
    set: 'nachtfels', pool: ['goldring'], rare: [],
    extra: [['seelenkristall', 1], ['trank_gross', 3]], gold: [450, 750], minR: 2, luck: 1,
  },
  korallentempel: {
    set: 'koralle',
    cls: {
      krieger: ['runenklinge', 'flammenklinge', 'ritterruestung'], faust: ['tigerfaeuste', 'meistergi'], magier: ['mondstab', 'sternenrobe'],
      waldlaeufer: ['elfenbogen', 'waldmantel'], priester: ['lichtzepter', 'lichtornat'],
    },
    pool: ['eisenstiefel', 'goldring'], rare: [],
    extra: [['gezeitenperle', 1], ['trank', 4]], gold: [240, 380], minR: 1, luck: 0.85,
  },
  frostzitadelle: {
    set: 'frost',
    cls: {
      krieger: ['drachenzahn', 'drachenschlaechter'], faust: ['drachenfaeuste'], magier: ['sternenstab'],
      waldlaeufer: ['sturmbogen'], priester: ['sonnenzepter'],
    },
    pool: ['goldring'], rare: [],
    extra: [['frostherz', 1], ['trank_gross', 4]], gold: [750, 1150], minR: 2, luck: 1.25,
  },
};

// Schwere Version (Stufe 30): dasselbe Set als Ur-Set, bessere Beigaben
export const HARD_LEVEL = 30;
const TOP = { krieger: ['drachenzahn', 'drachenschlaechter', 'ritterruestung'], faust: ['drachenfaeuste', 'meistergi'], magier: ['sternenstab', 'sternenrobe'], waldlaeufer: ['sturmbogen', 'waldmantel'], priester: ['sonnenzepter', 'lichtornat'] };
export const HARD_LOOT = Object.fromEntries(Object.entries(CHEST_LOOT).map(([id, L]) => [id, {
  set: 'ur_' + L.set, cls: TOP, pool: ['goldring'], rare: [], extra: [[L.extra[0][0], 2], ['trank_gross', 5], ['funkelstein', 4], ['schutzrolle', 1]], gold: [1100, 1600], minR: 2, luck: 1.5,
}]));
