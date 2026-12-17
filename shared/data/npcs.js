// NPCs, Läden und (kleine, optionale) Aufträge.

export const NPCS = {
  bruno: {
    name: 'Schmied Bruno', title: 'Waffen & Rüstungen', kind: 'chibi',
    look: { hs: 0, hc: '#5a3a24', ec: '#5a3a24', sk: '#f2c9a0', g: 'm',
      body: { s: 'vest', c: '#6b4a30', c2: '#d9c3a0' }, head: { h: 'cap', c: '#4a3424', c2: '#c9a46a' }, feet: { c: '#3a2a1a' },
      weapon: { w: 'sword', c: '#dfe6ee', c2: '#6b4a30', size: 0.9 } },
    shop: ['holzknueppel', 'kurzschwert', 'eisenschwert', 'ritterschwert', 'lehrlingsstab', 'jagdbogen', 'gebetszepter',
      'leinenhemd', 'lederweste', 'wanderjacke', 'kettenhemd', 'lehrlingsrobe', 'jaegerweste', 'novizenornat', 'funkelstein'],
    refine: true,
    greet: 'Ha! Ein neues Gesicht. Gute Klingen, feste Rüstungen — alles hier geschmiedet!',
  },
  mira: {
    name: 'Schneiderin Mira', title: 'Hüte, Schuhe & Ringe', kind: 'chibi',
    look: { hs: 3, hc: '#ff8fb1', ec: '#3fa7ff', sk: '#ffe0c8', g: 'f',
      body: { s: 'robe', c: '#ffd3e2', c2: '#ffffff' }, head: { h: 'flower', c: '#ff6a9a', c2: '#ffe066' }, feet: { c: '#b06a8a' } },
    shop: ['puschelmuetze', 'strohhut', 'lederkappe', 'eisenhelm', 'zaubererhut', 'federhut', 'heiligenreif',
      'sandalen', 'lederstiefel', 'wanderstiefel', 'kupferring'],
    greet: 'Hallöchen! Ein neuer Hut macht jeden Abenteurer gleich viel stärker. Wirklich!',
  },
  lotte: {
    name: 'Krämerin Lotte', title: 'Tränke & Rollen', kind: 'chibi',
    look: { hs: 1, hc: '#f3cf66', ec: '#4fb36a', sk: '#ffe6cc', g: 'f',
      body: { s: 'shirt', c: '#7fc8a0', c2: '#ffffff' }, head: { h: 'beanie', c: '#4f9a7a', c2: '#ffffff' }, feet: { c: '#6b4226' } },
    shop: ['trank_klein', 'trank', 'trank_gross', 'mana_klein', 'mana', 'heimkehr', 'schutzrolle'],
    greet: 'Tränke, frisch gebraut! Ohne Heiltränke würde ich nicht mal zu den Puscheln gehen.',
  },
  elara: {
    name: 'Meisterin Elara', title: 'Klassenmeisterin', kind: 'chibi', classMaster: true,
    look: { hs: 2, hc: '#e8ecff', ec: '#9a6cff', sk: '#fff0e6', g: 'f',
      body: { s: 'vestment', c: '#4a3d8f', c2: '#ffd700', cape: '#2e2560' }, head: { h: 'circlet', c: '#ffd700', c2: '#c08cff' }, feet: { c: '#2e2560' },
      weapon: { w: 'staff', c: '#e8e8f5', c2: '#c08cff', glow: '#e0c8ff' } },
    greet: 'Jeder Weg beginnt als Vagabund. Komm zu mir, wenn du Stufe 15 erreicht hast — dann wählst du deine Bestimmung.',
  },
  tobi: {
    name: 'Tobi', title: 'Aufträge', kind: 'chibi', quests: true,
    look: { hs: 4, hc: '#ff9a3a', ec: '#3a7aff', sk: '#f7d2b0', g: 'm',
      body: { s: 'jacket', c: '#3f8fd6', c2: '#ffe9b0' }, head: { h: 'straw', c: '#f3cf66', c2: '#3f8fd6' }, feet: { c: '#5a3a24' } },
    greet: 'Ich hab immer was zu tun für dich! Reich wird man davon nicht... aber ein paar Münzen gibt\'s.',
  },
  wache: {
    name: 'Wache Konrad', title: 'Stadtwache', kind: 'chibi',
    look: { hs: 0, hc: '#2a2a2a', ec: '#5a3a24', sk: '#e8b890', g: 'm',
      body: { s: 'plate', c: '#b8c2cc', c2: '#2e5fa8' }, head: { h: 'helm', c: '#bcc6d0', c2: '#2e5fa8' }, feet: { c: '#5a6570' },
      weapon: { w: 'sword', c: '#eef4fb', c2: '#2e5fa8', size: 1 } },
    greet: 'Nördlich liegt das Nebelmoor. Geh da erst hin, wenn du stark genug bist! Die Gruft dort... brr.',
  },
  hanni: {
    name: 'Stallmeisterin Hanni', title: 'Reittiere', kind: 'chibi', stable: true,
    look: { hs: 4, hc: '#c0392b', ec: '#4fb36a', sk: '#f7d2b0', g: 'f',
      body: { s: 'leather', c: '#8a5a32', c2: '#f3e2b0' }, head: { h: 'straw', c: '#f3cf66', c2: '#c0392b' }, feet: { c: '#5a3a24' } },
    greet: 'Na, du siehst aus, als wärst du schon viel zu Fuß unterwegs gewesen!',
  },
  kristall: {
    name: 'Teleport-Kristall', title: 'Reisen', kind: 'crystal', teleport: true,
    greet: 'Der Kristall summt leise. Wohin möchtest du reisen?',
  },
  hoehlenportal: {
    name: 'Wurzelhöhle', title: 'Dungeon · Stufe 10–14', kind: 'portal', dungeon: 'wurzelhoehle',
  },
  gruftportal: {
    name: 'Gruft von Nachtfels', title: 'Dungeon · Stufe 18–24', kind: 'portal', dungeon: 'gruft',
  },
  ausgang: {
    name: 'Ausgang', title: 'Zurück in die Oberwelt', kind: 'portal', exit: true,
  },
};

export const TELEPORTS = [
  { id: 'stadt', name: 'Wolkenhain (Stadt)', map: 'welt', x: 100, z: 146 },
  { id: 'wald', name: 'Flüsterwald · Wurzelhöhle', map: 'welt', x: 30, z: 76 },
  { id: 'huegel', name: 'Kieselhügel', map: 'welt', x: 150, z: 112 },
  { id: 'moor', name: 'Nebelmoor · Gruft', map: 'welt', x: 100, z: 30 },
];

// Aufträge: bewusst klein. Die echte Belohnung ist das Leveln selbst.
export const QUESTS = {
  q_puschel: { name: 'Flauschige Plage', lvl: 1, kill: 'puschel', n: 8, xp: 50, gold: 30, items: [['trank_klein', 3]],
    text: 'Die Puschel fressen meinen Gemüsegarten leer! Verscheuch mir 8 Stück, ja?' },
  q_pilz: { name: 'Hüpfende Hüte', lvl: 2, kill: 'huepfpilz', n: 8, xp: 80, gold: 40, items: [['mana_klein', 2]],
    text: 'Hüpfpilze überall auf den Wiesen. Besieg 8 davon!' },
  q_hase: { name: 'Gehörnte Hasen', lvl: 5, kill: 'hornhase', n: 10, xp: 250, gold: 80, items: [['trank_klein', 5]],
    text: 'Hornhasen im Flüsterwald stechen Wanderer in die Waden. Erledige 10.' },
  q_wurzel: { name: 'Wurzelwerk', lvl: 7, kill: 'wurzelwicht', n: 10, xp: 420, gold: 120, items: [['heimkehr', 2]],
    text: 'Die Wurzelwichte werden immer frecher. 10 Stück, dann ist Ruhe.' },
  q_wolf: { name: 'Wolfsgeheul', lvl: 9, kill: 'waldwolf', n: 10, xp: 700, gold: 160, items: [['trank', 3]],
    text: 'Nachts heulen die Waldwölfe. Pass auf, die greifen sofort an! Besieg 10.' },
  q_hoehle: { name: 'Der Pilzkönig', lvl: 10, kill: 'pilzkoenig', n: 1, xp: 1500, gold: 300, items: [['trank', 5]],
    text: 'In der Wurzelhöhle im Flüsterwald haust der Pilzkönig Morchel. Nimm Freunde mit!' },
  q_kobold: { name: 'Koboldbande', lvl: 12, kill: 'kobold', n: 12, xp: 1300, gold: 240, items: [['trank', 4]],
    text: 'Kobolde in den Kieselhügeln überfallen Händler. Zeig ihnen, wo der Hammer hängt — 12 Stück.' },
  q_geist: { name: 'Lichter im Moor', lvl: 16, kill: 'moorgeist', n: 12, xp: 2600, gold: 400, items: [['mana', 4]],
    text: 'Moorgeister locken Reisende vom Weg. Erlöse 12 von ihnen.' },
  q_gruft: { name: 'Der Knochenkönig', lvl: 18, kill: 'knochenkoenig', n: 1, xp: 6000, gold: 900, items: [['trank_gross', 5]],
    text: 'Unter Nachtfels erwacht der Knochenkönig Varkh. Das schafft niemand allein!' },
};
