// Monster-Datenbank. kind bestimmt, wie das Sprite gezeichnet wird.

const M = {};
function mob(id, name, lvl, kind, c, c2, opt = {}) {
  M[id] = {
    id, name, lvl, kind, c, c2,
    aggro: false, scale: 1, speed: 3.6, range: 1.6, interval: 1.9,
    hpMul: 1, atkMul: 1, defMul: 1, xpMul: 1,
    drops: [], gold: [lvl, lvl * 3], respawn: 8,
    ...opt,
  };
}

// Schatzkobold: taucht ab und zu bei Spielern auf, rennt weg, platzt vor Beute (Stufe passt sich an)
mob('schatzkobold', 'Schatzkobold', 1, 'goblin', '#ffd23a', '#8b5a2b', {
  flee: true, aggro: false, hpMul: 5, defMul: 0.5, speed: 5.0, xpMul: 3, gold: [0, 0], respawn: 0, glow: '#ffd23a', scale: 1.05, drops: [],
});

// ---------- Prolog „Die Sturmnacht“ (shared/prolog.js) ----------
// Die Stufen 20+ kämpfen gegen die geborgte Kraft der Ahnen: viel Leben, wenig Biss
mob('sturmfrischling', 'Sturmfrischling', 1, 'boar', '#6a5f8c', '#c9b8e8', { scale: 0.8, speed: 3.4, hpMul: 0.75, atkMul: 0.55, gold: [2, 5], respawn: 0, leash: 60 });
mob('blitzfrischling', 'Blitzfrischling', 20, 'boar', '#574b94', '#b8e8ff', { scale: 0.9, speed: 4.6, hpMul: 1.1, atkMul: 0.3, xpMul: 0, gold: [0, 0], respawn: 0, aggro: true, glow: '#7fd8ff' });
mob('sturmkeiler', 'Sturmkeiler', 21, 'boar', '#4a3f78', '#ffd98a', { scale: 1.5, speed: 4, hpMul: 3, atkMul: 0.5, xpMul: 0, gold: [0, 0], respawn: 0, aggro: true, leap: true, glow: '#ffe06a' });
mob('gewitterkeiler', 'Donnerhauer', 22, 'boar', '#3a3266', '#ffe06a', { boss: 'final', scale: 2.4, speed: 4.4, range: 2, interval: 2.2, hpMul: 64, atkMul: 0.6, xpMul: 0, gold: [0, 0], respawn: 0, aggro: true, glow: '#8fe0ff' });

// ---------- Oberwelt ----------
mob('puschel', 'Puschel', 1, 'puff', '#ffe38a', '#f7b84b', {
  speed: 3, hpMul: 0.9, atkMul: 0.8,
  drops: [['puschelflaum', 0.6], ['trank_klein', 0.08], ['puschelmuetze', 0.02], ['puschelkapuze', 0.012], ['flauschweste', 0.01], ['puschelpantoffeln', 0.012]],
});
mob('huepfpilz', 'Hüpfpilz', 2, 'shroom', '#e2524a', '#fff4e0', {
  drops: [['pilzsporen', 0.55], ['trank_klein', 0.08], ['sandalen', 0.03], ['puschelkapuze', 0.008], ['flauschweste', 0.008], ['puschelpantoffeln', 0.008]],
});
mob('blattling', 'Blattling', 4, 'sprout', '#7cc95a', '#f6e7b0', {
  drops: [['blattwerk', 0.5], ['lederweste', 0.025], ['mana_klein', 0.06], ['trank_klein', 0.06], ['flauschweste', 0.008], ['puschelpantoffeln', 0.008]],
});
mob('hornhase', 'Hornhase', 5, 'bunny', '#f3ede3', '#c58b5a', {
  speed: 4.2, leap: true, drops: [['hasenfell', 0.5], ['kurzschwert', 0.02], ['hasenohren', 0.012], ['strohhut', 0.02], ['wolfsstiefel', 0.006], ['wolfszahnring', 0.004]],
});
mob('wurzelwicht', 'Wurzelwicht', 7, 'stump', '#8a5a32', '#6aa84f', {
  hpMul: 1.15, speed: 3,
  drops: [['wurzelholz', 0.5], ['lederstiefel', 0.03], ['kupferring', 0.015], ['trank_klein', 0.08], ['wolfsmaske', 0.006], ['wolfsmantel', 0.005]],
});
mob('waldwolf', 'Waldwolf', 9, 'wolf', '#8e9bb0', '#f1efe8', {
  aggro: true, speed: 4.6, interval: 1.6, leap: true,
  drops: [['wolfspelz', 0.5], ['wanderjacke', 0.02], ['trank', 0.05], ['wolfsmaske', 0.012], ['wolfsmantel', 0.01], ['wolfsstiefel', 0.012], ['wolfszahnring', 0.008]],
});
mob('steinkrabbe', 'Steinkrabbe', 10, 'crab', '#e07a4f', '#a39a8e', {
  defMul: 1.6, hpMul: 1.1, speed: 3.2,
  drops: [['krabbenschale', 0.5], ['eisenschwert', 0.015], ['trank', 0.07]],
});
mob('kobold', 'Kobold', 12, 'goblin', '#79b04a', '#8b5a2b', {
  aggro: true, speed: 4.4, interval: 1.5, range: 6, ranged: 'rock',
  drops: [['koboldzahn', 0.5], ['lederkappe', 0.03], ['katzenohren', 0.01], ['silberring', 0.012]],
});
mob('funkenkaefer', 'Funkenkäfer', 14, 'beetle', '#2f4f6f', '#ffd54a', {
  speed: 3.4, defMul: 1.3,
  drops: [['kaeferpanzer', 0.5], ['wanderstiefel', 0.03], ['trank', 0.1], ['mana', 0.05]],
});
mob('moorgeist', 'Moorgeist', 16, 'wisp', '#7fe0d0', '#e9fffb', {
  range: 7, ranged: 'spirit', interval: 2.0, hpMul: 0.9,
  drops: [['geisteressenz', 0.5], ['mana', 0.1], ['lehrlingsstab', 0.01], ['jagdbogen', 0.01], ['ritterschwert', 0.01], ['gebetszepter', 0.01], ['irrlichthaube', 0.01], ['nebelgewand', 0.008], ['irrlichtsohlen', 0.01], ['irrlichtring', 0.006]],
});
mob('knochenwicht', 'Knochenwicht', 18, 'skeleton', '#efe9da', '#5a4a6a', {
  aggro: true, speed: 3.8,
  drops: [['knochensplitter', 0.5], ['trank', 0.1], ['eisenhelm', 0.01], ['zaubererhut', 0.01], ['federhut', 0.01], ['heiligenreif', 0.01], ['irrlichthaube', 0.006], ['irrlichtsohlen', 0.006]],
});
mob('schattenwolf', 'Schattenwolf', 20, 'wolf', '#4a3d6b', '#c9a0ff', {
  aggro: true, speed: 4.8, interval: 1.5, glow: '#d8b0ff', leap: true,
  drops: [['flammenklinge', 0.006], ['tigerfaeuste', 0.008], ['schattenfell', 0.5], ['goldring', 0.01], ['eisenstiefel', 0.02], ['trank_gross', 0.06], ['nebelgewand', 0.006], ['irrlichtring', 0.005]],
});
mob('steingolem', 'Steingolem', 23, 'golem', '#8d8a80', '#6fd3ff', {
  speed: 2.6, hpMul: 1.5, defMul: 1.4, interval: 2.4, atkMul: 1.25, scale: 1.25,
  drops: [['golemkern', 0.5], ['schlachtaxt', 0.006], ['flammenklinge', 0.006], ['tigerfaeuste', 0.006], ['runenklinge', 0.008], ['mondstab', 0.008], ['elfenbogen', 0.008], ['lichtzepter', 0.008], ['trank_gross', 0.1]],
});

// ---------- Dungeon 1: Wurzelhöhle ----------
mob('leuchtpilz', 'Leuchtpilz', 11, 'shroom', '#4fa3e0', '#e0f4ff', {
  aggro: true, elite: true, hpMul: 2.2, atkMul: 1.15, glow: '#8fd8ff', respawn: 0,
  drops: [['pilzsporen', 0.6], ['trank', 0.12], ['myzelhut', 0.012], ['pilzring', 0.008]],
});
mob('moosschaber', 'Moosschaber', 12, 'beetle', '#3f5f2a', '#9be36b', {
  aggro: true, elite: true, hpMul: 2.0, atkMul: 1.2, respawn: 0,
  drops: [['kaeferpanzer', 0.4], ['mana', 0.1], ['wurzelstiefel', 0.012], ['dornenklinge', 0.006]],
});
mob('wurzelwaechter', 'Wurzelwächter', 12, 'stump', '#5c3a1e', '#4f9a3a', {
  aggro: true, elite: true, hpMul: 2.8, atkMul: 1.25, scale: 1.3, speed: 3, respawn: 0,
  drops: [['wurzelholz', 0.7], ['wurzelstiefel', 0.05]],
});
mob('sporling', 'Sporling', 11, 'shroom', '#c9a0ff', '#f7ecff', {
  aggro: true, hpMul: 0.6, atkMul: 0.8, scale: 0.72, speed: 4.4, respawn: 0, xpMul: 0.3, gold: [0, 0],
});
mob('dornenmutter', 'Dornenmutter', 13, 'sprout', '#a04a7a', '#ffd0e8', {
  aggro: true, boss: 'mini', hpMul: 12, atkMul: 1.55, scale: 2.1, speed: 3, interval: 1.8, respawn: 0, xpMul: 6,
  gold: [80, 140], glow: '#ff8fd0',
  drops: [['sporenmantel', 0.08], ['pilzring', 0.06], ['koenigsspore', 0.5], ['trank', 0.6], ['myzelhut', 0.01], ['sporenmantel', 0.006]],
});
mob('pilzkoenig', 'Pilzkönig Morchel', 14, 'shroomking', '#d94848', '#fff3dc', {
  aggro: true, boss: 'final', hpMul: 140, atkMul: 1.3, defMul: 1.1, scale: 3.1, speed: 3.2, range: 2.6, interval: 2.0, respawn: 0,
  xpMul: 18, gold: [250, 400], glow: '#ffd26b',
  drops: [], // Persönliche Beute über die Schatztruhe
});

mob('kristallkoloss', 'Kristallkoloss', 13, 'golem', '#7fb8d8', '#c8f0ff', {
  aggro: true, boss: 'mini', armored: true, hpMul: 11, atkMul: 1.5, defMul: 1.3, scale: 1.9, speed: 2.8, interval: 2.0, respawn: 0, xpMul: 6,
  gold: [80, 140], glow: '#8fe8ff',
  drops: [['myzelhut', 0.06], ['wurzelstiefel', 0.06], ['koenigsspore', 0.4], ['trank', 0.6]],
});
// Wurzelpilz des Sporenkönigs: hält seinen Schild, steht still, muss zerstört werden
mob('sporenknolle', 'Wurzelpilz', 14, 'shroom', '#7a3fb0', '#e8c8ff', {
  static: true, aggro: false, hpMul: 2.4, atkMul: 0, scale: 1.4, respawn: 0, xpMul: 0, gold: [0, 0], glow: '#c08cff', drops: [],
});

// ---------- Dungeon 3: Korallentempel ----------
mob('tempelkrabbe', 'Tempelkrabbe', 15, 'crab', '#e8664f', '#ffd0b8', {
  aggro: true, elite: true, armored: true, hpMul: 2.3, atkMul: 1.2, defMul: 1.3, respawn: 0,
  drops: [['krabbenschale', 0.5], ['korallenast', 0.3], ['trank', 0.1], ['perlensohlen', 0.008]],
});
mob('muschelkaefer', 'Muschelkäfer', 14, 'beetle', '#2a8a9a', '#ffe8f0', {
  aggro: true, elite: true, hpMul: 2.0, atkMul: 1.2, speed: 4.2, respawn: 0,
  drops: [['korallenast', 0.4], ['mana', 0.1], ['perlenring', 0.006]],
});
mob('gezeitengeist', 'Gezeitengeist', 15, 'wisp', '#3fd0e0', '#e6fffb', {
  aggro: true, elite: true, hpMul: 1.8, atkMul: 1.25, range: 6, ranged: 'frost', interval: 2.0, respawn: 0, glow: '#7fffe0',
  drops: [['geisteressenz', 0.4], ['mana', 0.12], ['korallenkrone', 0.006]],
});
mob('korallenwaechter', 'Korallenwächter', 16, 'golem', '#ff8a7a', '#7fffe0', {
  aggro: true, elite: true, armored: true, hpMul: 3.0, atkMul: 1.3, defMul: 1.4, scale: 1.3, speed: 2.9, respawn: 0, glow: '#7fffe0',
  drops: [['korallenast', 0.6], ['trank', 0.12], ['gezeitenpanzer', 0.006]],
});
mob('flutling', 'Flutling', 15, 'puff', '#5fe0f0', '#e6fffb', {
  aggro: true, hpMul: 0.6, atkMul: 0.8, scale: 0.8, speed: 4.6, respawn: 0, xpMul: 0.3, gold: [0, 0],
});
mob('knacks', 'Panzerkrabbe Knacks', 16, 'crab', '#c8402f', '#ffe0c8', {
  aggro: true, boss: 'mini', armored: true, hpMul: 12, atkMul: 1.55, defMul: 1.4, scale: 2.2, speed: 3.2, interval: 1.9, respawn: 0, xpMul: 6,
  gold: [100, 170], glow: '#ff9a7a',
  drops: [['perlensohlen', 0.06], ['perlenring', 0.05], ['gezeitenperle', 0.4], ['trank', 0.6]],
});
mob('korallenkoloss', 'Korallenkoloss', 16, 'golem', '#ff7a6a', '#9fffe8', {
  aggro: true, boss: 'mini', armored: true, hpMul: 12.5, atkMul: 1.5, defMul: 1.35, scale: 2.1, speed: 2.8, interval: 2.0, respawn: 0, xpMul: 6,
  gold: [100, 170], glow: '#7fffe0',
  drops: [['korallenkrone', 0.06], ['gezeitenpanzer', 0.05], ['gezeitenperle', 0.4], ['trank', 0.6]],
});
mob('nerissa', 'Gezeitenkönigin Nerissa', 17, 'wisp', '#2fb8d0', '#ffe8f0', {
  aggro: true, boss: 'final', hpMul: 320, atkMul: 1.25, defMul: 1.15, scale: 3.3, speed: 3.3, range: 3.0, interval: 2.0, respawn: 0,
  xpMul: 19, gold: [380, 560], glow: '#7fffe0',
  drops: [],
});

// ---------- Dungeon 4: Frostzitadelle ----------
mob('frostwolf', 'Frostwolf', 25, 'wolf', '#dff2ff', '#5f9ad8', {
  aggro: true, elite: true, hpMul: 2.1, atkMul: 1.3, speed: 4.8, interval: 1.6, leap: true, respawn: 0, glow: '#bfe8ff',
  drops: [['wolfspelz', 0.5], ['eissplitter', 0.3], ['froststiefel', 0.005]],
});
mob('eisgeist', 'Eisgeist', 25, 'wisp', '#bfe8ff', '#ffffff', {
  aggro: true, elite: true, hpMul: 1.9, atkMul: 1.35, range: 7, ranged: 'frost', interval: 2.0, respawn: 0, glow: '#bfe8ff',
  drops: [['geisteressenz', 0.4], ['eissplitter', 0.3], ['mana', 0.12], ['eiskrone', 0.004]],
});
mob('frostskelett', 'Frostskelett', 26, 'skeleton', '#e6f4ff', '#3f7fd0', {
  aggro: true, elite: true, hpMul: 2.4, atkMul: 1.3, respawn: 0, glow: '#8fd8ff',
  drops: [['knochensplitter', 0.5], ['eissplitter', 0.3], ['trank_gross', 0.1], ['frostsiegel', 0.004]],
});
mob('eisgolem', 'Eisgolem', 26, 'golem', '#bfe0f5', '#5fb0ff', {
  aggro: true, elite: true, armored: true, hpMul: 3.2, atkMul: 1.35, defMul: 1.5, scale: 1.35, speed: 2.7, interval: 2.2, respawn: 0, glow: '#8fd8ff',
  drops: [['golemkern', 0.4], ['eissplitter', 0.5], ['trank_gross', 0.12], ['frostpanzer', 0.004]],
});
mob('frostwelpe', 'Frostwelpe', 26, 'wolf', '#f0f8ff', '#8fc8f0', {
  aggro: true, hpMul: 0.6, atkMul: 0.8, scale: 0.75, speed: 5.0, respawn: 0, xpMul: 0.3, gold: [0, 0],
});
mob('fenrik', 'Eiswolf Fenrik', 27, 'wolf', '#f4fbff', '#3f7fd0', {
  aggro: true, boss: 'mini', hpMul: 13, atkMul: 1.6, defMul: 1.2, scale: 2.3, speed: 4.4, interval: 1.6, leap: true, respawn: 0, xpMul: 6,
  gold: [200, 320], glow: '#bfe8ff',
  drops: [['froststiefel', 0.06], ['frostsiegel', 0.05], ['frostherz', 0.4], ['trank_gross', 0.6]],
});
mob('frostwaechter', 'Frostwächter', 27, 'golem', '#d8efff', '#3f7fd0', {
  aggro: true, boss: 'mini', armored: true, hpMul: 14, atkMul: 1.6, defMul: 1.4, scale: 2.2, speed: 2.8, interval: 2.1, respawn: 0, xpMul: 6,
  gold: [200, 320], glow: '#8fd8ff',
  drops: [['eiskrone', 0.05], ['frostpanzer', 0.05], ['frostherz', 0.4], ['trank_gross', 0.6]],
});
// Eisgrab des Frostkönigs: hier steckt ein Spieler drin, die Gruppe schlägt ihn frei
mob('eisgrab', 'Eisgrab', 28, 'ice', '#8fd8ff', '#ffffff', {
  static: true, aggro: false, hpMul: 1.6, atkMul: 0, scale: 1.3, respawn: 0, xpMul: 0, gold: [0, 0], glow: '#bfe8ff', drops: [],
});
mob('glazius', 'Frostkönig Glazius', 28, 'boneking', '#e4f4ff', '#3f7fd0', {
  aggro: true, boss: 'final', hpMul: 290, atkMul: 2.6, defMul: 1.3, scale: 3.4, speed: 3.4, range: 2.9, interval: 2.1, respawn: 0,
  xpMul: 22, gold: [800, 1200], glow: '#bfe8ff',
  drops: [],
});

// ---------- Dungeon 2: Gruft von Nachtfels ----------
mob('gruftwicht', 'Gruftwicht', 19, 'skeleton', '#e6dfcc', '#3a2f55', {
  aggro: true, elite: true, hpMul: 2.2, atkMul: 1.2, respawn: 0,
  drops: [['knochensplitter', 0.6], ['trank_gross', 0.08], ['schattenstiefel', 0.008], ['seelenring', 0.005]],
});
mob('gruftspinne', 'Gruftspinne', 20, 'spider', '#3b2f52', '#b06cff', {
  aggro: true, elite: true, hpMul: 1.9, atkMul: 1.3, speed: 4.6, respawn: 0, glow: '#d39bff',
  drops: [['schattenfell', 0.5], ['mana', 0.12]],
});
mob('geisterritter', 'Geisterritter', 21, 'skeleton', '#bfe4ff', '#2e5fa8', {
  aggro: true, elite: true, armored: true, hpMul: 3, atkMul: 1.3, defMul: 1.5, scale: 1.25, respawn: 0, glow: '#8fd8ff',
  drops: [['seelenkristall', 0.15], ['trank_gross', 0.15], ['schattenmantel', 0.008], ['knochenkrone', 0.003], ['schlachtaxt', 0.01]],
});
mob('knochenbrut', 'Knochenbrut', 20, 'skeleton', '#d9d2bf', '#6a3a8a', {
  aggro: true, hpMul: 0.6, atkMul: 0.8, scale: 0.78, speed: 4.4, respawn: 0, xpMul: 0.3, gold: [0, 0],
});
// Seelenträger: schlurft auf Varkh zu und heilt ihn, wenn ihn niemand aufhält
mob('seelentraeger', 'Seelenträger', 23, 'skeleton', '#d9d2bf', '#9b4dd6', {
  aggro: false, hpMul: 1.1, atkMul: 0.7, speed: 2.1, respawn: 0, xpMul: 0, gold: [0, 0], glow: '#c08cff', drops: [],
});
mob('ossar', 'Gruftwächter Ossar', 21, 'skeleton', '#ded5bd', '#7a1f3a', {
  aggro: true, boss: 'mini', armored: true, hpMul: 13, atkMul: 1.6, defMul: 1.3, scale: 2.0, speed: 3.2, respawn: 0,
  xpMul: 6, gold: [150, 260], glow: '#ff6a8a',
  drops: [['schattenstiefel', 0.08], ['goldring', 0.25], ['seelenkristall', 0.6], ['trank_gross', 0.6], ['schattenstiefel', 0.006]],
});
mob('schattenpriesterin', 'Schattenpriesterin Nyx', 21, 'wisp', '#5a3a8a', '#e0c8ff', {
  aggro: true, boss: 'mini', hpMul: 11, atkMul: 1.55, scale: 2.0, speed: 3.4, range: 6, ranged: 'shadow', interval: 1.9, respawn: 0, xpMul: 6,
  gold: [150, 260], glow: '#b06aff',
  drops: [['seelenring', 0.06], ['schattenstiefel', 0.06], ['seelenkristall', 0.6], ['trank_gross', 0.6]],
});
// Seelensiegel in den vier Flügeln der Gruft: brechen alle vier, wird Varkh sterblich
mob('seelensiegel', 'Seelensiegel', 20, 'wisp', '#c08cff', '#ffffff', {
  static: true, aggro: false, hpMul: 3.2, atkMul: 0, scale: 1.7, respawn: 0, xpMul: 0, gold: [0, 0], glow: '#c08cff', drops: [],
});
mob('knochenkoenig', 'Knochenkönig Varkh', 23, 'boneking', '#ece6d4', '#7d3fc0', {
  aggro: true, boss: 'final', hpMul: 300, atkMul: 3, defMul: 1.25, scale: 3.3, speed: 3.4, range: 2.8, interval: 2.1, respawn: 0,
  xpMul: 20, gold: [600, 900], glow: '#c08cff',
  drops: [],
});

// ---------- Seltene Monster: alle paar Minuten, mit Unikat-Chance ----------
const RARE = { rare: true, aggro: true, respawn: 360, xpMul: 12, atkMul: 1.5 };
mob('flauschbart', 'König Flauschbart', 4, 'puff', '#fff0a0', '#ffb84b', { ...RARE, scale: 2.0, hpMul: 9, gold: [40, 90], glow: '#ffe066',
  drops: [['koenigsflaum', 0.35], ['puschelkapuze', 0.1], ['flauschweste', 0.1], ['puschelpantoffeln', 0.1]] });
mob('altborke', 'Alte Borke', 8, 'stump', '#5c3a1e', '#7cc95a', { ...RARE, scale: 1.9, hpMul: 10, speed: 2.8, gold: [80, 150],
  drops: [['borkenherz', 0.35], ['wolfsmantel', 0.08], ['wolfsmaske', 0.08]] });
mob('graufang', 'Graufang', 11, 'wolf', '#6a7488', '#e8ecf4', { ...RARE, scale: 1.8, hpMul: 9, speed: 5, leap: true, gold: [120, 220], glow: '#bfe0ff',
  drops: [['graufang', 0.35], ['wolfszahnring', 0.12], ['wolfsstiefel', 0.12]] });
mob('kieselfuerst', 'Kieselfürst', 13, 'crab', '#ff7a4a', '#7a7268', { ...RARE, scale: 2.0, hpMul: 11, defMul: 1.8, gold: [150, 260],
  drops: [['fuerstenring', 0.35], ['kieselhaube', 0.1], ['kieselweste', 0.1], ['kieselstiefel', 0.1], ['kieselreif', 0.1]] });
mob('irrlichtmutter', 'Irrlichtmutter', 19, 'wisp', '#9fffe8', '#ffffff', { ...RARE, scale: 2.0, hpMul: 10, range: 7, ranged: 'spirit', interval: 1.6, gold: [250, 400], glow: '#9fffe8',
  drops: [['irrlichtstab', 0.25], ['wolkenreisser', 0.12], ['nebelgewand', 0.1], ['irrlichthaube', 0.1]] });
mob('golemherz', 'Uralter Golem', 25, 'golem', '#6a675e', '#ff7a3a', { ...RARE, scale: 2.2, hpMul: 12, speed: 2.6, gold: [400, 700], glow: '#ff7a3a',
  drops: [['golemfaust', 0.3], ['morgenroete', 0.15], ['sturmharnisch', 0.1], ['sturmhelm', 0.1]] });
// ---------- Elite-Gegner (Stufe 30): je Klasse einer, trägt ihre beste Waffe. Totenkopf auf der Karte (M). Greifen nicht von selbst an.
// place = Ortsangabe für „Fundort“ im Tooltip und auf der Karte
const ELITE = { rare: true, skull: true, aggro: false, respawn: 300, xpMul: 26, atkMul: 2.3, hpMul: 95, defMul: 1.3, gold: [500, 800] };
mob('aldric', 'Aldric, Hüter des Drachengrabs', 30, 'boneking', '#d8c9a0', '#2a8f7a', { ...ELITE, scale: 2.4, speed: 4, range: 2.6, interval: 2.0, glow: '#6fffd2', place: 'am Drachengrab im Goldhain', wants: 'krieger',
  drops: [['grabesschwur', 0.07], ['titanenspalter', 0.07]] });
mob('grollmar', 'Grollmar, der wandernde Berg', 30, 'golem', '#c9803a', '#ffb648', { ...ELITE, scale: 2.5, speed: 3.2, range: 2.8, interval: 2.3, atkMul: 2.6, glow: '#ffa53a', place: 'bei den Kristallnadeln in den Kieselhügeln', wants: 'faust',
  drops: [['grollfaeuste', 0.12]] });
mob('azura', 'Azura, Seele des Magierturms', 30, 'wisp', '#4a6adf', '#bfe8ff', { ...ELITE, scale: 2.4, range: 8, ranged: 'frost', interval: 1.8, atkMul: 1.2, glow: '#8fe0ff', place: 'am eingestürzten Magierturm im Nebelmoor', wants: 'magier',
  drops: [['azurstab', 0.12]] });
mob('silkara', 'Silkara, die Mondweberin', 30, 'spider', '#4a3570', '#d8c8ff', { ...ELITE, scale: 2.6, speed: 4.8, range: 2.4, interval: 1.7, atkMul: 1.15, glow: '#c9a0ff', place: 'im Osten des Flüsterwalds', wants: 'waldlaeufer',
  drops: [['mondsehne', 0.12]] });
mob('morwurz', 'Morwurz, der Schreinwächter', 30, 'stump', '#5a3f2a', '#7dff9a', { ...ELITE, scale: 2.7, speed: 2.8, range: 2.8, interval: 2.2, hpMul: 105, glow: '#9dff8a', place: 'beim vergessenen Waldschrein im Flüsterwald', wants: 'priester',
  drops: [['weltenlicht', 0.12]] });
mob('seraphel', 'Seraphel, gefallene Himmelswacht', 30, 'wisp', '#f4e6b8', '#7fc0ff', { ...ELITE, scale: 2.5, range: 7, ranged: 'spirit', interval: 1.9, glow: '#ffe9a0', place: 'am Himmelsaltar in den Himmelsgärten',
  drops: [['himmelskranz', 0.06], ['himmelsornat', 0.06], ['himmelssohlen', 0.06], ['himmelssiegel', 0.06]] });
// Boss-Unikate
M.pilzkoenig.drops.push(['morchelhut', 0.15]);
M.knochenkoenig.drops.push(['varkhklinge', 0.12], ['blutmondsense', 0.1], ['kettenschaedel', 0.1]);
M.pilzkoenig.drops.push(['wurzelspalter', 0.15]);

// Champions: zufällig verstärkte Monster in der Oberwelt (Vorsilbe, Aura, bessere Beute)
export const CHAMPS = {
  wuetend: { name: 'Wütender', hp: 3, atk: 1.6, interval: 0.7, color: '#ff4a3a' },
  riesig: { name: 'Riesiger', hp: 5, atk: 1.35, scale: 1.6, color: '#ffa53a' },
  golden: { name: 'Goldener', hp: 3, atk: 1.2, gold: 12, color: '#ffd23a' },
  flink: { name: 'Flinker', hp: 2.5, atk: 1.3, speed: 1.6, color: '#7fd4ff' },
};
// ---------- Nachtwesen: erscheinen nur nachts zwischen den Tieren eines Lagers, eine Stufe stärker als diese ----------
// Die Stufe stellt der Server je Lager ein (Variante „id_nStufe“); hier steht nur die Grundstufe.
const NIGHT = { night: true, respawn: 10, xpMul: 1.8 };
mob('mondpuschel', 'Mondpuschel', 3, 'puff', '#c8dcff', '#ffffff', { ...NIGHT, glow: '#9fc8ff', scale: 0.85, speed: 4.2,
  drops: [['mondstaub', 0.3], ['trank_klein', 0.1]] });
mob('irrwisch', 'Irrwisch', 8, 'wisp', '#b8ff8a', '#ffffff', { ...NIGHT, aggro: true, glow: '#c8ff8a', range: 6, ranged: 'spirit', interval: 2.0,
  drops: [['mondstaub', 0.35], ['mana', 0.1]] });
mob('sternkaefer', 'Sternkäfer', 13, 'beetle', '#2f3a7a', '#fff3a0', { ...NIGHT, aggro: true, glow: '#fff3a0',
  drops: [['mondstaub', 0.4], ['funkelstein', 0.02]] });
mob('nachtmahr', 'Nachtmahr', 19, 'wolf', '#2a1f3a', '#c08cff', { ...NIGHT, aggro: true, glow: '#c08cff', speed: 4.8, leap: true,
  drops: [['mondstaub', 0.45], ['trank_gross', 0.1]] });
// welches Nachtwesen in welchem Gebiet
export const NIGHT_MOBS = { meadow: 'mondpuschel', forest: 'irrwisch', hills: 'sternkaefer', moor: 'nachtmahr', autumn: 'mondpuschel', coast: 'mondpuschel', frost: 'nachtmahr' };

export const CHAMP_CHANCE = 0.025;   // seltener, seit man pro Stufe mehr Monster besiegt

mob('wolkenkind','Wolkenkind',20,'puff','#fff8ec','#6dbbfa',{scale:1.35,drops:[['trank_gross',.16],['goldring',.014]]});
mob('windwolf','Windwolf',23,'wolf','#84e4cf','#fff1dc',{speed:4.7,aggro:true,drops:[['sturmring',.025],['sturmstiefel',.025],['mana',.2]]});
mob('donnerhueter','Donnerhüter',26,'golem','#65478f','#ffc563',{scale:1.2,hpMul:1.3,drops:[['golemkern',.38],['funkelstein',.12]]});
mob('sterngeist','Sterngeist',29,'wisp','#75ccff','#fff3ae',{ranged:'spirit',range:7,scale:1.28,drops:[['schutzrolle',.016],['funkelstein',.14]]});
mob('brandgeist','Gischtgeist',27,'wisp','#2681ab','#befbff',{scale:1.35,drops:[['trank_gross',.32]]});
mob('orkan','Orkan, der Sturmfänger',30,'golem','#265990','#4cfedf',{boss:'world',scale:2.55,hpMul:55,atkMul:1.15,range:3,speed:3.1,respawn:0,xpMul:18,gold:[1700,2200],drops:[['schutzrolle',.8]]});
export const MOBS = M;
