// NPCs, Läden und (kleine, optionale) Aufträge.

import { COSTUMES } from './costumes.js';
import { AHNEN } from '../prolog.js';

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
  konrad: {   // Begleiter im Prolog
    name: 'Wache Konrad', title: 'Karawanenwache', kind: 'chibi',
    look: { hs: 0, hc: '#2a2a2a', ec: '#5a3a24', sk: '#e8b890', g: 'm',
      body: { s: 'plate', c: '#b8c2cc', c2: '#2e5fa8', tier: 2 }, head: { h: 'helm', c: '#bcc6d0', c2: '#2e5fa8' }, feet: { c: '#5a6570' },
      weapon: { w: 'sword', c: '#eef4fb', c2: '#2e5fa8', size: 1 } },
  },
  ...Object.fromEntries(Object.entries(AHNEN).map(([cls, a]) => ['stein_' + cls, { name: a.name, title: 'Stein berühren', kind: 'stein', ahne: cls }])),
  hanni: {
    name: 'Stallmeisterin Hanni', title: 'Reittiere', kind: 'chibi', stable: true,
    look: { hs: 4, hc: '#c0392b', ec: '#4fb36a', sk: '#f7d2b0', g: 'f',
      body: { s: 'leather', c: '#8a5a32', c2: '#f3e2b0' }, head: { h: 'straw', c: '#f3cf66', c2: '#c0392b' }, feet: { c: '#5a3a24' } },
    greet: 'Na, du siehst aus, als wärst du schon viel zu Fuß unterwegs gewesen!',
  },
  avia: { name:'Avia', title:'Hüterin der Aufwinde', kind:'chibi', quests:true,
    look:{hs:3,hc:'#b5edff',ec:'#3861ae',sk:'#ffe4d7',g:'f',body:{s:'vestment',c:'#4487b8',c2:'#ffdc8d',tier:3},head:{h:'circlet',c:'#fff094',c2:'#69edff'},feet:{c:'#344c7b'}},
    greet:'Willkommen im Windhafen! Die Brücke im Norden führt zur Sonnenterrasse. Am Aufwind im Süden geht es zurück ins Tal.' },
  g_windkelch: { name:'Windkelch', title:'Sammeln', kind:'gather', gather:'windkelch' },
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
  tempelportal: {
    name: 'Korallentempel', title: 'Dungeon · Stufe 14–18', kind: 'portal', dungeon: 'korallentempel',
  },
  frostportal: {
    name: 'Frostzitadelle', title: 'Dungeon · Stufe 25–30', kind: 'portal', dungeon: 'frostzitadelle',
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
  { id: 'kueste', name: 'Perlenküste · Korallentempel', map: 'welt', x: 330, z: 341 },
  { id: 'frost', name: 'Frostgipfel · Frostzitadelle', map: 'welt', x: 396, z: 76 },
];

// Aufträge in Wolkenhain und den umliegenden Gebieten.
// Typen: kill (Monster besiegen), bring (Beute abgeben), gather (in der Welt sammeln),
//        explore (einen Ort finden), deliver (mit jemandem sprechen).
// giver = wer den Auftrag vergibt und annimmt (Standard: Tobi), after = vorheriger Auftrag.
export const QUESTS = {
  q_kelch: { name:'Tau der Morgenluft', map:'himmel', giver:'avia', lvl:18, type:'gather', gather:'windkelch', n:4, xp:2900,gold:450,items:[['mana',5]],
    text:'Pflücke vier Windkelche im Hafen und an den Brücken. Ein Tropfen ihres Taus hält unser Leuchtfeuer am Leben.' },
  q_wolke: { name:'Ein Himmel voller Flusen', map:'himmel', giver:'avia', lvl:20, kill:'wolkenkind', n:6,xp:4200,gold:510,items:[['funkelstein',3]],
    text:'Vertreibe sechs Wolkenkinder von der Sonnenterrasse, bevor sie die Postsegel zerknabbern.' },
  q_wolf: { name:'Heulen im Westen', map:'himmel', giver:'avia', lvl:22, kill:'windwolf', n:7,xp:5300,gold:740,items:[['trank_gross',6]],
    text:'Sieben Windwölfe versperren den Weg zum Perlengarten. Mach die Westbrücke wieder sicher.' },
  q_donner: { name:'Der zornige Fels', map:'himmel', giver:'avia', lvl:25, kill:'donnerhueter', n:6,xp:8200,gold:920,items:[['schutzrolle',1]],
    text:'Die Donnerhüter im Osten sammeln Blitze. Besiege sechs von ihnen, bevor der Sturm losbricht.' },
  q_stern: { name:'Die letzte Sternwarte', map:'himmel', giver:'avia', lvl:26, type:'explore', at:{x:60,z:11,r:6},where:'die Sternwarte im Norden',xp:6100,gold:900,items:[['funkelstein',4]],
    text:'Steig zur höchsten Insel auf. Kann man vom alten Observatorium aus noch das Tal sehen?' },
  q_nachtlicht: { name:'Verirrte Sterne', map:'himmel', giver:'avia', lvl:28, after:'q_stern',kill:'sterngeist',n:9,xp:12500,gold:1450,items:[['schutzrolle',2]],
    text:'Befreie neun Sterngeister aus den Ruinen der Sternwarte. Ihre Lichter weisen dem Wal den Weg.' },
  // ---- Sonnenwiesen ----
  q_ahnen: { name: 'Das Leuchten der Ahnen', lvl: 1, giver: 'wache', type: 'deliver', to: 'elara', xp: 60, gold: 40, items: [['trank_klein', 3]],
    text: 'Vor der Stadt haben in der Sturmnacht die Ahnensteine geleuchtet! So etwas gab es seit hundert Jahren nicht. Erzähl das Meisterin Elara am Platz – sie weiß, was das heißt.',
    done: 'Die Ahnen haben dir geantwortet? Dann lag ihre Kraft nicht nur im Stein. Werde stark, und komm mit Stufe 15 wieder zu mir. Dann gehört sie dir für immer.' },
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
  q_tempel: { name: 'Die Gezeitenkönigin', lvl: 14, kill: 'nerissa', n: 1, after: 'q_hoehle', xp: 3200, gold: 520, items: [['trank', 6], ['funkelstein', 3]],
    text: 'Fischer an der Perlenküste sehen nachts ein türkises Leuchten unter dem Wasser. Dort liegt ein versunkener Tempel – und seine Königin duldet keine Gäste. Geh nicht allein!' },
  q_frost: { name: 'Der Frostkönig', lvl: 25, kill: 'glazius', n: 1, after: 'q_gruft', xp: 12000, gold: 1600, items: [['trank_gross', 6], ['funkelstein', 5]],
    text: 'Hoch oben in den Frostgipfeln, ganz im Nordosten, steht eine Festung aus ewigem Eis. Frostkönig Glazius lässt die Hügel erfrieren. Stellt eine starke Gruppe zusammen!' },
  // ---- Ab Stufe 24: Pass, Frost und Himmel ----
  q_pass: { name: 'Steine auf dem Pass', lvl: 24, giver: 'wache', kill: 'steingolem', n: 12, xp: 7600, gold: 980, items: [['trank_gross', 5]],
    text: 'Am Nordpass wandern die Felsen. Zwölf Steingolems weniger, und die Karawanen kommen wieder durch.' },
  q_decken: { name: 'Decken für den Winter', lvl: 24, giver: 'hanni', type: 'bring', item: 'schattenfell', n: 10, xp: 7000, gold: 940, items: [['funkelstein', 3]],
    text: 'Die Tiere frieren, seit der Nordwind dreht. Zehn Schattenfelle, und jedes Pferd bekommt eine Decke.',
    done: 'Riecht ein bisschen nach Moor. Aber warm! Danke dir von uns allen.' },
  q_atem: { name: 'Atem aus Eis', lvl: 25, giver: 'elara', type: 'explore', at: { x: 392, z: 67, r: 10 }, where: 'das Tor der Frostzitadelle in den Frostgipfeln', xp: 7800, gold: 900, items: [['mana', 6]],
    text: 'Der Schnee der Frostgipfel kriecht jeden Tag weiter ins Tal. Folge der Straße nach Nordosten und sag mir, woher sie kommt.',
    done: 'Eine ganze Festung aus Eis … Dann ist Glazius wirklich zurück.' },
  q_rudel: { name: 'Weiße Wölfe', lvl: 25, giver: 'wache', after: 'q_atem', kill: 'frostwolf', n: 8, xp: 9000, gold: 1100, items: [['trank_gross', 6]],
    text: 'Aus der Zitadelle kommen nachts Wölfe mit Augen wie Laternen. Jagt acht Frostwölfe, bevor sie die Höfe erreichen.' },
  q_eis: { name: 'Eis, das nicht schmilzt', lvl: 26, giver: 'lotte', type: 'bring', item: 'eissplitter', n: 8, xp: 9200, gold: 1150, items: [['mana', 8]],
    text: 'Mit Splittern aus der Frostzitadelle bleiben meine Tränke den ganzen Sommer kühl. Bring mir acht davon.',
    done: 'Kalt! Kalt! Kalt! Genau richtig.' },
  q_fenrik: { name: 'Der Leitwolf', lvl: 26, giver: 'hanni', after: 'q_rudel', kill: 'fenrik', n: 1, xp: 10400, gold: 1300, items: [['funkelstein', 4]],
    text: 'Solange Fenrik heult, traut sich keines meiner Tiere aus dem Stall. Er führt das Rudel in der Frostzitadelle.' },
  q_leuchtfeuer: { name: 'Kerne für das Leuchtfeuer', map: 'himmel', giver: 'avia', lvl: 26, type: 'bring', item: 'golemkern', n: 8, xp: 9400, gold: 1200, items: [['funkelstein', 4]],
    text: 'Das Leuchtfeuer flackert. Acht Golemkerne von den Donnerhütern im Osten, und es brennt wieder ein Jahr.',
    done: 'Sieh nur, man sieht es bis ins Tal!' },
  q_waechter: { name: 'Vier Siegel, ein Wächter', lvl: 27, giver: 'wache', kill: 'frostwaechter', n: 1, xp: 11000, gold: 1350, items: [['trank_gross', 8]],
    text: 'In der Zitadelle hält ein Frostwächter die Treppe zum Thron. Bringt ihn zu Fall.' },
  q_kreis: { name: 'Lichter für den Kreis', lvl: 27, giver: 'elara', type: 'gather', gather: 'moorlicht', n: 8, xp: 9600, gold: 1200, items: [['mana', 8]],
    text: 'Der alte Bannkreis am Magierturm wird schwächer. Pflück mir acht Moorlichter, ich muss ihn erneuern.',
    done: 'Noch hält er. Aber im Turm ist etwas erwacht, das ich nicht benennen kann.' },
  q_altar: { name: 'Der leere Altar', map: 'himmel', giver: 'avia', lvl: 27, type: 'explore', at: { x: 102, z: 24, r: 9 }, where: 'den Himmelsaltar nördlich vom Donnerfels', xp: 9200, gold: 1150, items: [['funkelstein', 3]],
    text: 'Nördlich vom Donnerfels stand einst eine Wächterin am Altar. Seit dem Sturm antwortet sie nicht mehr. Sieh nach ihr, aber halte Abstand.',
    done: 'Seraphel hat ihre Flügel verloren? Dann beschützt sie dort nichts mehr. Dann wartet sie nur noch.' },
  q_nest: { name: 'Das Nest im Westwind', map: 'himmel', giver: 'avia', lvl: 28, kill: 'windwolf', n: 14, xp: 10800, gold: 1400, items: [['trank_gross', 8]],
    text: 'Die Windwölfe haben im Perlengarten geworfen. Vierzehn sind zu viele für eine so kleine Insel.' },
  q_grab: { name: 'Wer wacht am Drachengrab?', lvl: 28, giver: 'elara', type: 'explore', at: { x: 212, z: 130, r: 11 }, where: 'die Ostseite des Drachengrabs', xp: 10200, gold: 1300, items: [['schutzrolle', 1]],
    text: 'Am Drachengrab geht nachts jemand auf und ab, der seit dreihundert Jahren tot ist. Schau aus der Ferne, wer es ist.',
    done: 'Aldric … Er hat geschworen, das Grab zu hüten. Niemand hat ihm gesagt, dass er aufhören darf.' },
  q_grollen: { name: 'Der Berg grollt', lvl: 29, giver: 'bruno', type: 'explore', at: { x: 300, z: 186, r: 11 }, where: 'die Kristallnadeln in den Kieselhügeln', xp: 10800, gold: 1400, items: [['funkelstein', 5]],
    text: 'Meine Ambosse zittern, wenn im Osten der Boden bebt. Irgendwas Großes läuft bei den Kristallnadeln herum. Sieh nach!',
    done: 'Ein Berg, der läuft?! Mit dem würde ich gern mal ein Wort reden. Oder du.' },
  q_sterne: { name: 'Sternenschauer', map: 'himmel', giver: 'avia', lvl: 29, after: 'q_nachtlicht', kill: 'sterngeist', n: 14, xp: 13500, gold: 1600, items: [['schutzrolle', 1], ['funkelstein', 3]],
    text: 'Heute Nacht fallen sie zu Dutzenden. Vierzehn Sterngeister musst du heimschicken, dann ist der Himmel wieder ruhig.' },
  // ---- Stufe 30: Elite-Gegner und schwere Dungeons ----
  q_aldric: { name: 'Ein Schwur geht zu Ende', lvl: 30, giver: 'elara', after: 'q_grab', kill: 'aldric', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Erlöse Aldric am Drachengrab. Sein Schwert und sein Spalter gehören in die Hände eines Kriegers, der noch lebt.' },
  q_grollmar: { name: 'Berge versetzen', lvl: 30, giver: 'bruno', after: 'q_grollen', kill: 'grollmar', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Grollmar trampelt mir noch die ganze Straße kaputt. Und seine Fäuste … aus denen ließe sich etwas machen!' },
  q_azura: { name: 'Die Seele im Turm', lvl: 30, giver: 'elara', after: 'q_kreis', kill: 'azura', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Sie war meine Lehrerin. Azura hat den Turm gehalten, bis nur noch ihre Seele übrig war. Bring sie zur Ruhe.' },
  q_silkara: { name: 'Fäden aus Mondlicht', lvl: 30, giver: 'mira', kill: 'silkara', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Im Osten des Flüsterwalds spannt etwas Netze zwischen die Bäume, die im Mondlicht singen. Schönere Seide habe ich nie gesehen. Leider wohnt jemand darin.' },
  q_morwurz: { name: 'Der Schrein vergisst nicht', lvl: 30, giver: 'lotte', kill: 'morwurz', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Der alte Wächter am Waldschrein lässt keinen Kräutersammler mehr durch. In ihm steckt ein Zweig vom Weltenbaum, und der tut ihm weh.' },
  q_seraphel: { name: 'Flügel aus Licht', map: 'himmel', giver: 'avia', lvl: 30, after: 'q_altar', kill: 'seraphel', n: 1, xp: 17000, gold: 2400, items: [['schutzrolle', 2]],
    text: 'Seraphel war die beste von uns. Ihr Gewand ist noch heil. Befrei sie, und trag es weiter.' },
  q_ur1: { name: 'Tiefer als die Wurzeln', lvl: 30, kill: 'pilzkoenig', hard: true, n: 1, xp: 19000, gold: 2600, items: [['schutzrolle', 1], ['funkelstein', 5]],
    text: 'Morchel ist wieder da, und er ist gewachsen! Betretet die Wurzelhöhle in der schweren Version und stutzt ihn zurecht.' },
  q_ur2: { name: 'Die zweite Flut', lvl: 30, after: 'q_ur1', kill: 'nerissa', hard: true, n: 1, xp: 19500, gold: 2700, items: [['schutzrolle', 1], ['funkelstein', 5]],
    text: 'Der Glitzersee steigt. Nerissa hat sich an ihre alte Kraft erinnert. Besiegt sie im schweren Korallentempel.' },
  q_ur3: { name: 'Varkhs letztes Wort', lvl: 30, after: 'q_ur2', kill: 'knochenkoenig', hard: true, n: 1, xp: 20000, gold: 2800, items: [['schutzrolle', 1], ['funkelstein', 6]],
    text: 'Knochenkönige sterben nicht gern. Varkh wartet in der schweren Gruft von Nachtfels auf euch.' },
  q_ur4: { name: 'Das Herz des Winters', lvl: 30, after: 'q_ur3', kill: 'glazius', hard: true, n: 1, xp: 21000, gold: 3000, items: [['schutzrolle', 2], ['funkelstein', 8]],
    text: 'Glazius hat alles Eis in sein Herz gezogen. Wenn ihr ihn in der schweren Frostzitadelle schlagt, bleibt der Frühling.' },
  // Briefe aus Wolkenhain und die verlorene Luftpost
  q_sattel: { name: 'Eine Naht für Hanni', lvl: 1, giver: 'mira', type: 'deliver', to: 'hanni', xp: 25, gold: 15, items: [['trank_klein', 1]],
    text: 'Der Sattelgurt ist wieder heil. Bring ihn Hanni beim Stall am Ostrand des Platzes.',
    done: 'Saubere Arbeit! Jetzt kann ich mit den Kleinen wieder ausreiten.' },
  q_amboss: { name: 'Brunos Frühstück', lvl: 1, giver: 'lotte', type: 'deliver', to: 'bruno', xp: 25, gold: 15, items: [['mana_klein', 1]],
    text: 'Bruno vergisst beim Schmieden das Essen. Trag ihm die warmen Brötchen hinüber.',
    done: 'Mohn und Honig, genau richtig! Da fällt mir ein, ich brauche noch Nieten für ein Luftschiff.' },
  q_wrack: { name: 'Die verschwundene Luftpost', lvl: 2, giver: 'bruno', type: 'explore', at: { x: 185, z: 215, r: 10 }, where: 'das Luftschiff nordöstlich des Platzes', xp: 65, gold: 40, items: [['heimkehr', 1]],
    text: 'Gestern Nacht kam das Postschiff viel zu tief über die Dächer. Such das Wrack hinter dem Nordtor.',
    done: 'Ein Postsack mit einem grünen Siegel? Den vermisst Hanni schon seit Tagen.' },
  q_luftpost: { name: 'Das grüne Siegel', lvl: 2, after: 'q_wrack', giver: 'bruno', type: 'deliver', to: 'hanni', xp: 45, gold: 30, items: [['trank_klein', 2]],
    text: 'Bring den geretteten Postsack zu Hanni. Sonst erfährt sie nie, wohin ihre Schwester verreist ist.',
    done: 'Ein Brief vom Weltenbaum! Ob sie dort wohl ihr Lager aufgeschlagen hat?' },
  q_baum: { name: 'Unter tausend Blättern', lvl: 3, after: 'q_luftpost', giver: 'hanni', type: 'explore', at: { x: 130, z: 290, r: 12 }, where: 'den Weltenbaum südwestlich der Stadt', xp: 105, gold: 65, items: [['funkelstein', 1]],
    text: 'Am Weltenbaum haben wir früher Bänder an die Wurzeln geknüpft. Sieh nach, ob dort noch eines flattert.',
    done: 'Ein blaues Band! Dann ist sie sicher auf den Wiesen angekommen.' },
  q_wind: { name: 'Das Flüstern im Stein', lvl: 4, giver: 'wache', after: 'q_see', type: 'explore', at: { x: 255, z: 300, r: 9 }, where: 'den Steinkreis südöstlich vom See', xp: 135, gold: 60, items: [['mana_klein', 3]],
    text: 'Südlich vom Glitzersee singen die Windsteine. Hör dir die Melodie im Steinkreis an.' },
  q_blatt: { name: 'Heu in Aufruhr', lvl: 4, giver: 'hanni', kill: 'blattling', n: 6, xp: 155, gold: 55, items: [['trank_klein', 4]],
    text: 'Die Blattlinge rascheln die ganze Nacht in den Heuballen. Vertreib sechs von ihnen.' },
  q_futter: { name: 'Samtweiche Sättel', lvl: 5, giver: 'mira', type: 'bring', item: 'hasenfell', n: 4, xp: 210, gold: 85, items: [['heimkehr', 2]],
    text: 'Hanni braucht Polster für die kleinen Sättel. Bring mir vier Hasenfelle von Hornhasen.' },
  q_schrein: { name: 'Der schweigende Schrein', lvl: 6, giver: 'elara', type: 'explore', at: { x: 35, z: 200, r: 9 }, where: 'den Waldschrein im Westen', xp: 290, gold: 90, items: [['mana', 3]],
    text: 'Die Glocken am alten Waldschrein sind verstummt. Suche zwischen den Bäumen nach ihrem Klang.' },
  q_krabbe: { name: 'Zangen am Wegesrand', lvl: 10, giver: 'wache', kill: 'steinkrabbe', n: 8, xp: 780, gold: 155, items: [['trank', 4]],
    text: 'Steinkrabben knacken die Räder der Händlerkarren. Mach den Weg für die nächste Karawane frei.' },
  q_dornen: { name: 'Wurzeln der Finsternis', lvl: 11, giver: 'elara', kill: 'dornenmutter', n: 1, xp: 1250, gold: 250, items: [['funkelstein', 2]],
    text: 'In der Wurzelhöhle hütet die Dornenmutter die Sporenkammer. Besiegt sie als Gruppe.' },
  q_lager: { name: 'Die rote Fahne', lvl: 12, giver: 'wache', after: 'q_krabbe', type: 'explore', at: { x: 268, z: 150, r: 10 }, where: 'das Koboldlager in den Kieselhügeln', xp: 1100, gold: 190, items: [['heimkehr', 2]],
    text: 'Die Karawane meldet rote Fahnen zwischen den Hügeln. Späh das Lager der Kobolde aus.' },
  q_panzer: { name: 'Funken für den Blasebalg', lvl: 14, giver: 'bruno', type: 'bring', item: 'kaeferpanzer', n: 5, xp: 1500, gold: 285, items: [['funkelstein', 2]],
    text: 'Die Schuppen der Funkenkäfer halten selbst meiner Esse stand. Bring mir fünf Käferpanzer.' },
  q_rippen: { name: 'Im Schatten der Drachen', lvl: 15, giver: 'elara', type: 'explore', at: { x: 200, z: 130, r: 10 }, where: 'das Drachengrab nördlich der Stadt', xp: 1800, gold: 275, items: [['trank_gross', 2]],
    text: 'Unter den alten Rippen ruht ein Funke Drachenfeuer. Suche das Drachengrab.' },
  q_nebel: { name: 'Ein Licht fürs Fenster', lvl: 16, giver: 'lotte', type: 'bring', item: 'geisteressenz', n: 5, xp: 2000, gold: 360, items: [['mana', 6]],
    text: 'Mit fünf Geisteressenzen der Moorgeister kann ich Weglaternen für die Nebelnächte brauen.' },
  q_knochen: { name: 'Klappernde Patrouille', lvl: 18, giver: 'wache', kill: 'knochenwicht', n: 9, xp: 3300, gold: 500, items: [['trank_gross', 4]],
    text: 'Eine Patrouille aus Knochenwichten zieht durchs Moor. Halt sie auf, bevor sie den Pass erreicht.' },
  q_hexenlicht: { name: 'Ein Haus ohne Schatten', lvl: 19, giver: 'lotte', after: 'q_nebel', type: 'explore', at: { x: 188, z: 40, r: 9 }, where: 'die Hütte der Moorhexe östlich der Gruft', xp: 3000, gold: 430, items: [['heimkehr', 3]],
    text: 'Eine meiner Laternen brennt am Haus der Moorhexe. Schau nach, ob das Licht noch grün ist.' },
  q_winter: { name: 'Ein Mantel aus Nacht', lvl: 20, giver: 'mira', type: 'bring', item: 'schattenfell', n: 5, xp: 4100, gold: 610, items: [['funkelstein', 3]],
    text: 'Die Wachen frieren auf dem Pass. Bring mir fünf Schattenfelle von Schattenwölfen.' },
  q_ossar: { name: 'Ossars letzte Wache', lvl: 21, giver: 'wache', kill: 'ossar', n: 1, xp: 5300, gold: 780, items: [['trank_gross', 6]],
    text: 'Ossar bewacht selbst im Tod die Gruft von Nachtfels. Brecht gemeinsam seinen Eid.' },
  q_turm: { name: 'Die schwebenden Steine', lvl: 22, giver: 'elara', after: 'q_rippen', type: 'explore', at: { x: 130, z: 30, r: 10 }, where: 'den eingestürzten Magierturm im Norden', xp: 4400, gold: 640, items: [['mana', 8]],
    text: 'Der Funke weist zum Turm im Moor. Finde heraus, warum die Trümmer über der Ruine schweben.' },
  q_kerne: { name: 'Das Herz der Schmiede', lvl: 23, giver: 'bruno', type: 'bring', item: 'golemkern', n: 5, xp: 6200, gold: 860, items: [['funkelstein', 4]],
    text: 'Fünf Golemkerne von Steingolems halten die Esse einen ganzen Winter warm.' },
  q_herz: { name: 'Der erste Funke', lvl: 25, giver: 'bruno', after: 'q_kerne', kill: 'golemherz', n: 1, xp: 9800, gold: 1400, items: [['schutzrolle', 1], ['funkelstein', 3]],
    text: 'Die Kerne schlagen im selben Takt. Sucht am Rand der Frostgipfel den Uralten Golem und legt ihn zur Ruhe.',
    done: 'Hörst du das? Die Esse summt das Lied der Windsteine. Diese Schutzrolle gehört dir.' },
};

// Aufträge geben doppelt so viel Erfahrung wie eingetragen: Sie sollen sich bei der längeren Levelkurve weiter lohnen.
export const QUEST_XP_MUL = 2;
for (const q of Object.values(QUESTS)) if (q.xp) q.xp = Math.round(q.xp * QUEST_XP_MUL);

// Sammelstellen in der Welt (werden in maps.js verteilt)
export const GATHER = {
  windkelch: { name:'Windkelch', zone:'sky', n:0 },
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
// Angeboten wird nur, was zur Stufe passt: höchstens drei Stufen unter dem Spieler. Angenommene Aufträge laufen immer weiter.
export const QUEST_BELOW = 3;
const tooOld = (q, c) => q.lvl < c.level - QUEST_BELOW;
// Ein Vorgänger, der längst zu leicht ist, versperrt den Nachfolger nicht
const freed = (id, c) => !id || c.quests.done[id] || (c.quests.active[id] === undefined && tooOld(QUESTS[id], c) && freed(QUESTS[id].after, c));
export function questAvailable(q, id, c) {
  return !c.quests.done[id] && c.quests.active[id] === undefined && q.lvl <= c.level && !tooOld(q, c) && !!freed(q.after, c);
}
