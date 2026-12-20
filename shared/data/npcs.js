// NPCs, Läden und (kleine, optionale) Aufträge.

import { COSTUMES } from './costumes.js';

export const NPCS = {
  yuna: {
    name: 'Yuna', title: 'Kostüme', kind: 'chibi', boutique: true,
    look: { hs: 3, hc: '#462536', ec: '#844da4', sk: '#ffe0c8', g: 'f', ...COSTUMES.festival.look },
  },
  bruno: {
    name: 'Schmied Bruno', title: 'Waffen & Rüstungen', kind: 'chibi',
    look: { hs: 0, hc: '#5a3a24', ec: '#5a3a24', sk: '#f2c9a0', g: 'm',
      body: { s: 'vest', c: '#6b4a30', c2: '#d9c3a0' }, head: { h: 'cap', c: '#4a3424', c2: '#c9a46a' }, feet: { c: '#3a2a1a' },
      weapon: { w: 'sword', c: '#dfe6ee', c2: '#6b4a30', size: 0.9 } },
    // Nur Grundausrüstung bis Stufe 10 – alles Bessere gibt es nur als Beute
    shop: ['holzknueppel', 'kurzschwert', 'eisenschwert', 'leinenhemd', 'lederweste', 'wanderjacke', 'funkelstein'],
    refine: true,
    greet: 'Ha! Ein neues Gesicht. Gute Klingen, feste Rüstungen — alles hier geschmiedet!',
  },
  mira: {
    name: 'Schneiderin Mira', title: 'Hüte, Schuhe & Ringe', kind: 'chibi',
    look: { hs: 3, hc: '#ff8fb1', ec: '#3fa7ff', sk: '#ffe0c8', g: 'f',
      body: { s: 'robe', c: '#ffd3e2', c2: '#ffffff' }, head: { h: 'flower', c: '#ff6a9a', c2: '#ffe066' }, feet: { c: '#b06a8a' } },
    shop: ['puschelmuetze', 'strohhut', 'lederkappe', 'sandalen', 'lederstiefel', 'kupferring'],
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
      body: { s: 'vestment', c: '#4a3d8f', c2: '#ffd700', cape: '#2e2560', tier: 3 }, head: { h: 'circlet', c: '#ffd700', c2: '#c08cff' }, feet: { c: '#2e2560' },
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
      body: { s: 'plate', c: '#b8c2cc', c2: '#2e5fa8', tier: 2 }, head: { h: 'helm', c: '#bcc6d0', c2: '#2e5fa8' }, feet: { c: '#5a6570' },
      weapon: { w: 'sword', c: '#eef4fb', c2: '#2e5fa8', size: 1 } },
    greet: 'Nördlich liegt das Nebelmoor. Geh da erst hin, wenn du stark genug bist! Die Gruft dort... brr.',
  },
  hanni: {
    name: 'Stallmeisterin Hanni', title: 'Reittiere', kind: 'chibi', stable: true,
    look: { hs: 4, hc: '#c0392b', ec: '#4fb36a', sk: '#f7d2b0', g: 'f',
      body: { s: 'leather', c: '#8a5a32', c2: '#f3e2b0' }, head: { h: 'straw', c: '#f3cf66', c2: '#c0392b' }, feet: { c: '#5a3a24' } },
    greet: 'Na, du siehst aus, als wärst du schon viel zu Fuß unterwegs gewesen!',
  },
  g_kraut: { name: 'Leuchtkraut', title: 'Sammeln', kind: 'gather', gather: 'kraut' },
  g_waldpilz: { name: 'Waldpilz', title: 'Sammeln', kind: 'gather', gather: 'waldpilz' },
  g_glitzer: { name: 'Glitzerkristall', title: 'Sammeln', kind: 'gather', gather: 'glitzer' },
  g_moorlicht: { name: 'Moorlicht', title: 'Sammeln', kind: 'gather', gather: 'moorlicht' },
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
  { id: 'stadt', name: 'Wolkenhain (Stadt)', map: 'welt', x: 160, z: 234.5 },
  { id: 'wald', name: 'Flüsterwald · Wurzelhöhle', map: 'welt', x: 48, z: 116 },
  { id: 'huegel', name: 'Kieselhügel', map: 'welt', x: 240, z: 179 },
  { id: 'moor', name: 'Nebelmoor · Gruft', map: 'welt', x: 160, z: 40 },
];

// Aufträge: bewusst klein. Die echte Belohnung ist das Leveln selbst.
// Typen: kill (Monster besiegen), bring (Beute abgeben), gather (in der Welt sammeln),
//        explore (einen Ort finden), deliver (mit jemandem sprechen).
// giver = wer den Auftrag vergibt und annimmt (Standard: Tobi), after = vorheriger Auftrag.
export const QUESTS = {
  // ---- Sonnenwiesen ----
  q_brief: { name: 'Post für die Meisterin', lvl: 1, type: 'deliver', to: 'elara', xp: 30, gold: 20, items: [['trank_klein', 2]],
    text: 'Kannst du diesen Brief zu Meisterin Elara bringen? Sie steht am Platz. Ich trau mich nicht, sie guckt immer so streng.',
    done: 'Ein Brief von Tobi? Wie aufmerksam. Danke dir, kleiner Bote!' },
  q_puschel: { name: 'Flauschige Plage', lvl: 1, kill: 'puschel', n: 8, xp: 50, gold: 30, items: [['trank_klein', 3]],
    text: 'Die Puschel fressen meinen Gemüsegarten leer! Verscheuch mir 8 Stück, ja?' },
  q_flaum: { name: 'Kuschelkissen', lvl: 2, giver: 'mira', type: 'bring', item: 'puschelflaum', n: 6, xp: 70, gold: 60, items: [['puschelmuetze', 1]],
    text: 'Ich nähe die flauschigsten Kissen der Welt! Dafür brauche ich 6 Puschelflaum. Puschel lassen ihn fallen.',
    done: 'Sooo weich! Hier, nimm diese Mütze – passt perfekt zu dir.' },
  q_pilz: { name: 'Hüpfende Hüte', lvl: 2, kill: 'huepfpilz', n: 8, xp: 80, gold: 40, items: [['mana_klein', 2]],
    text: 'Hüpfpilze überall auf den Wiesen. Besieg 8 davon!' },
  q_kraut: { name: 'Leuchtkraut', lvl: 3, giver: 'lotte', type: 'gather', gather: 'kraut', n: 5, xp: 110, gold: 50, items: [['trank_klein', 6]],
    text: 'Für meine Heiltränke brauche ich Leuchtkraut. Es wächst auf den Sonnenwiesen und glitzert ein bisschen. Pflück mir 5!',
    done: 'Wunderbar frisch! Davon braue ich gleich eine neue Ladung – ein paar sind für dich.' },
  q_see: { name: 'Späher am See', lvl: 4, giver: 'wache', type: 'explore', at: { x: 241.6, z: 272, r: 21 }, where: 'den Glitzersee östlich der Stadt', xp: 120, gold: 40, items: [['heimkehr', 1]],
    text: 'Am See im Osten sollen seltsame Lichter gesehen worden sein. Lauf hin und sieh nach, dann erstatte mir Bericht!',
    done: 'Nur Glühwürmchen, sagst du? Gut. Ein Späher mit klarem Blick – das gefällt mir.' },
  // ---- Flüsterwald ----
  q_hase: { name: 'Gehörnte Hasen', lvl: 5, kill: 'hornhase', n: 10, xp: 250, gold: 80, items: [['trank_klein', 5]],
    text: 'Hornhasen im Flüsterwald stechen Wanderer in die Waden. Erledige 10.' },
  q_pilzsuppe: { name: 'Pilzsuppe', lvl: 6, giver: 'lotte', type: 'gather', gather: 'waldpilz', n: 6, xp: 300, gold: 90, items: [['trank', 3]],
    text: 'Heute gibt es Pilzsuppe! Im Flüsterwald wachsen dicke braune Waldpilze. Sammle 6 – aber keine Hüpfpilze, die hüpfen aus dem Topf.',
    done: 'Riecht das gut! Komm später vorbei, dann gibt es einen Teller.' },
  q_wurzel: { name: 'Wurzelwerk', lvl: 7, kill: 'wurzelwicht', n: 10, xp: 420, gold: 120, items: [['heimkehr', 2]],
    text: 'Die Wurzelwichte werden immer frecher. 10 Stück, dann ist Ruhe.' },
  q_holz: { name: 'Gutes Holz', lvl: 7, giver: 'bruno', type: 'bring', item: 'wurzelholz', n: 8, xp: 380, gold: 100, items: [['funkelstein', 2]],
    text: 'Für Griffe brauche ich zähes Wurzelholz. Die Wurzelwichte im Wald haben welches. Bring mir 8 Stück!',
    done: 'Prima Holz! Hier, zwei Funkelsteine. Damit kann ich dir was veredeln.' },
  q_spuren: { name: 'Spuren im Wald', lvl: 8, giver: 'wache', type: 'explore', at: { x: 48, z: 114, r: 10 }, where: 'den Höhleneingang im Westen des Flüsterwalds', after: 'q_see', xp: 450, gold: 80, items: [['trank', 2]],
    text: 'Aus dem Flüsterwald kommen Pilzsporen bis in die Stadt. Irgendwo im Westen soll eine Höhle sein. Find den Eingang!',
    done: 'Eine Höhle voller Pilze... da steckt bestimmt der Pilzkönig dahinter. Sag Tobi Bescheid!' },
  q_wolf: { name: 'Wolfsgeheul', lvl: 9, kill: 'waldwolf', n: 10, xp: 700, gold: 160, items: [['trank', 3]],
    text: 'Nachts heulen die Waldwölfe. Pass auf, die greifen sofort an! Besieg 10.' },
  q_pelz: { name: 'Warme Mäntel', lvl: 9, giver: 'mira', type: 'bring', item: 'wolfspelz', n: 6, xp: 600, gold: 200, items: [['funkelstein', 1]],
    text: 'Der Winter kommt bestimmt! Für warme Mäntel brauche ich 6 Wolfspelze.',
    done: 'Kuschelig! Die Wache bekommt die ersten Mäntel. Danke!' },
  q_hoehle: { name: 'Der Pilzkönig', lvl: 10, kill: 'pilzkoenig', n: 1, after: 'q_spuren', xp: 1500, gold: 300, items: [['trank', 5], ['funkelstein', 2]],
    text: 'Die Wache sagt, in der Wurzelhöhle haust der Pilzkönig Morchel. Nimm Freunde mit!' },
  // ---- Kieselhügel ----
  q_glitzer: { name: 'Glitzersteine', lvl: 11, giver: 'bruno', type: 'gather', gather: 'glitzer', n: 6, xp: 900, gold: 200, items: [['funkelstein', 3]],
    text: 'In den Kieselhügeln stecken Glitzerkristalle im Fels. Brich mir 6 heraus – daraus schleife ich Funkelsteine.',
    done: 'Feine Ware! Drei Funkelsteine für dich, frisch geschliffen.' },
  q_kobold: { name: 'Koboldbande', lvl: 12, kill: 'kobold', n: 12, xp: 1300, gold: 240, items: [['trank', 4]],
    text: 'Kobolde in den Kieselhügeln überfallen Händler. Zeig ihnen, wo der Hammer hängt — 12 Stück.' },
  q_zahn: { name: 'Koboldzähne', lvl: 13, giver: 'lotte', type: 'bring', item: 'koboldzahn', n: 8, xp: 1400, gold: 300, items: [['mana', 4]],
    text: 'Gemahlener Koboldzahn macht Manatränke stärker. Frag nicht. Bring mir 8.',
    done: 'Perfekt! Die nächsten Manatränke werden knallen.' },
  q_bereit: { name: 'Bereit für die Wahl', lvl: 14, type: 'deliver', to: 'elara', xp: 800, gold: 150, items: [['trank', 3]],
    text: 'Bald bist du Stufe 15! Geh zu Meisterin Elara und frag sie, welche Klasse zu dir passt.',
    done: 'Du kommst gut voran. Bei Stufe 15 wählst du deinen Weg. Überleg dir gut, ob du lieber vorne stehst, zauberst, schießt oder heilst.' },
  // ---- Nebelmoor ----
  q_moorweg: { name: 'Der Weg ins Moor', lvl: 15, giver: 'wache', type: 'explore', at: { x: 160, z: 36, r: 10 }, where: 'das Tor der Gruft von Nachtfels im Norden', after: 'q_spuren', xp: 1800, gold: 250, items: [['trank_gross', 2]],
    text: 'Im Norden, mitten im Nebelmoor, liegt die Gruft von Nachtfels. Find das Tor, aber geh noch nicht hinein!',
    done: 'Du warst am Tor? Dann ist es wahr... der Knochenkönig erwacht. Wir brauchen Helden.' },
  q_geist: { name: 'Lichter im Moor', lvl: 16, kill: 'moorgeist', n: 12, xp: 2600, gold: 400, items: [['mana', 4]],
    text: 'Moorgeister locken Reisende vom Weg. Erlöse 12 von ihnen.' },
  q_moorlicht: { name: 'Moorlichter', lvl: 17, giver: 'lotte', type: 'gather', gather: 'moorlicht', n: 6, xp: 2800, gold: 400, items: [['trank_gross', 4]],
    text: 'Im Nebelmoor blühen Moorlichter. Ihr Leuchten heilt besser als alles andere. Sammle 6, aber pass auf die Geister auf!',
    done: 'Sie leuchten noch! Daraus werden meine besten Tränke.' },
  q_gruft: { name: 'Der Knochenkönig', lvl: 18, kill: 'knochenkoenig', n: 1, after: 'q_moorweg', xp: 6000, gold: 900, items: [['trank_gross', 5], ['funkelstein', 4]],
    text: 'Unter Nachtfels erwacht der Knochenkönig Varkh. Das schafft niemand allein!' },
};

// Sammelstellen in der Welt (werden in maps.js verteilt)
export const GATHER = {
  kraut: { name: 'Leuchtkraut', zone: 'meadow', n: 10, minZ: 118 },
  waldpilz: { name: 'Waldpilz', zone: 'forest', n: 10 },
  glitzer: { name: 'Glitzerkristall', zone: 'hills', n: 9 },
  moorlicht: { name: 'Moorlicht', zone: 'moor', n: 9 },
};

export const questType = (q) => q.type || 'kill';
export const questGiver = (q) => q.giver || 'tobi';
// Aktueller Fortschritt (bring zählt das Inventar)
export function questCount(q, val, inv) {
  if (questType(q) === 'bring') {
    let n = 0;
    for (const s of inv || []) if (s && s.id === q.item) n += s.n || 1;
    return Math.min(n, q.n);
  }
  return Math.min(val | 0, q.n || 1);
}
export const questNeed = (q) => q.n || 1;
export function questAvailable(q, id, c) {
  return !c.quests.done[id] && c.quests.active[id] === undefined && q.lvl <= c.level && (!q.after || c.quests.done[q.after]);
}
