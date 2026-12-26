// Item-Datenbank. look = Darstellung am Chibi-Sprite, icon = Inventar-Symbol.

const I = {};
function W(id, name, lvl, wtype, stats, look, price, extra = {}) {
  I[id] = { id, name, slot: 'weapon', lvl, wtype, stats, look: { w: wtype, ...look }, price, ...extra };
}
// ---------- Werte ----------
// Jeder Platz hat eine Aufgabe: Waffe = Schaden, Rüstung (Kopf, Körper, Füße) = Leben und Verteidigung, Ring = Krit oder Tempo.
// Alle Werte sind gerade Zahlen. Rüstung wird aus der Stufe berechnet, dadurch ist höhere Stufe immer spürbar besser.
export const even = (v) => 2 * Math.round(v / 2);
const even2 = (v) => Math.max(2, even(v));
const PLACE = { body: { def: 1, hp: 1, mp: 3, attr: 5.5 }, head: { def: 0.42, hp: 0.5, mp: 1.5, attr: 7.5 }, feet: { def: 0.34, hp: 0.35, mp: 0, attr: 9 } };
// frei = jeder, sonst die Bauart einer Klasse mit ihrem Hauptwert
const ART = {
  frei: { def: 0.95, hp: 0.95 },
  schwer: { def: 1.2, hp: 1.15, main: 'str' },
  gi: { def: 1, hp: 1.1, main: 'str' },
  leder: { def: 1, hp: 1, main: 'dex' },
  robe: { def: 0.78, hp: 0.9, main: 'int', mp: 1 },
  ornat: { def: 0.88, hp: 0.95, main: 'int', mp: 1, heal: 1 },
};
export function armorStats(slot, lvl, art) {
  const [kind, mul = 1, extra] = Array.isArray(art) ? art : [art], P = PLACE[slot], K = ART[kind], s = {};
  s.def = even2((0.055 * lvl * lvl + 0.6 * lvl + 2) * P.def * K.def * mul);
  s.hp = even2((0.22 * lvl * lvl + 1.9 * lvl + 2) * P.hp * K.hp * mul);
  if (K.mp && P.mp) s.mp = even2(lvl * P.mp);
  if (K.main) s[K.main] = even2(lvl / P.attr);
  if (K.heal) s.heal = even2(lvl * P.def * 0.55);
  return { ...s, ...extra };
}
const statsOf = (slot, lvl, v) => (typeof v === 'string' || Array.isArray(v) ? armorStats(slot, lvl, v) : v);
function A(id, slot, name, lvl, art, look, price, extra = {}) {
  I[id] = { id, name, slot, lvl, stats: statsOf(slot, lvl, art), art, look, price, ...extra };
}
function U(id, name, lvl, use, icon, price, desc) {
  I[id] = { id, name, slot: 'use', lvl, use, icon, price, stack: 99, desc };
}
function E(id, name, icon, price) {
  I[id] = { id, name, slot: 'etc', lvl: 1, icon, price, stack: 99, desc: 'Kann beim Händler verkauft werden.' };
}

const VAGABUND = ['vagabund'], KRIEGER = ['krieger'], MAGIER = ['magier'], WALD = ['waldlaeufer'], PRIEST = ['priester'], FAUST = ['faust'];

// ---------- Waffen ----------
W('holzknueppel', 'Holzknüppel', 1, 'club', { atk: 8 }, { c: '#a8733f', c2: '#6e4422' }, 20, { cls: VAGABUND });
W('karawanenklinge', 'Karawanenklinge', 1, 'sword', { atk: 12 }, { c: '#dfeaf6', c2: '#2e6fa8', size: 0.9, glow: '#9fd8ff' }, 60, { cls: VAGABUND, fest: true });   // aus dem Prolog, fällt nirgends sonst
W('kurzschwert', 'Kurzschwert', 5, 'sword', { atk: 16 }, { c: '#d9e2ea', c2: '#8a5a2b', size: 0.82 }, 180, { cls: VAGABUND });
W('eisenschwert', 'Eisenschwert', 10, 'sword', { atk: 26 }, { c: '#eef4fb', c2: '#4a6fa5', size: 1 }, 650, { cls: VAGABUND });
W('dornenklinge', 'Dornenklinge', 12, 'sword', { atk: 34, str: 2, dex: 2 }, { c: '#9be36b', c2: '#5a3a80', size: 1.05, glow: '#b8ff7a' }, 900, { cls: VAGABUND });
W('ritterschwert', 'Ritterschwert', 15, 'sword', { atk: 40, str: 2 }, { c: '#f2f6fa', c2: '#c0392b', size: 1.1 }, 1400, { cls: KRIEGER });
W('runenklinge', 'Runenklinge', 20, 'sword', { atk: 54, str: 4 }, { c: '#bfe6ff', c2: '#2e5fa8', size: 1.18, glow: '#7fd4ff' }, 3200, { cls: KRIEGER });
W('drachenzahn', 'Drachenzahn', 22, 'sword', { atk: 68, str: 6 }, { c: '#ffb36b', c2: '#7a1f1f', size: 1.3, glow: '#ff7a3a' }, 6000, { cls: KRIEGER });
W('schlachtaxt', 'Schlachtaxt', 18, 'sword', { atk: 48, str: 4 }, { c: '#8a96a4', c2: '#c0392b', size: 1.2 }, 2400, { cls: KRIEGER });
// Großschwerter: zweihändig, langsamer, viel mehr Schaden – Krieger als Schadensverteiler statt Tank
W('zweihaender', 'Zweihänder', 15, 'greatsword', { atk: 52, str: 2 }, { c: '#e0e6ee', c2: '#6a4a2a', size: 1.0 }, 1600, { cls: KRIEGER });
W('flammenklinge', 'Flammen-Großschwert', 20, 'greatsword', { atk: 74, str: 4 }, { c: '#ffb36b', c2: '#7a1f1f', glow: '#ff7a3a', size: 1.05 }, 3600, { cls: KRIEGER });
W('drachenschlaechter', 'Drachenschlächter', 22, 'greatsword', { atk: 94, str: 6 }, { c: '#2a1a1a', c2: '#c0303a', glow: '#ff3a3a', size: 1.12 }, 6500, { cls: KRIEGER });
// Schlagringe für Faustkämpfer (an beiden Händen)
W('eisenfaeuste', 'Eisenfäuste', 15, 'knuckle', { atk: 34, str: 2 }, { c: '#c72a33', c2: '#373438' }, 1400, { cls: FAUST });
W('tigerfaeuste', 'Tigerpranken', 20, 'knuckle', { atk: 48, str: 4 }, { c: '#cfdeef', c2: '#b51023', glow: '#ffcb52', st: 'kclaw' }, 3200, { cls: FAUST });
W('drachenfaeuste', 'Drachenfäuste', 22, 'knuckle', { atk: 62, str: 6 }, { c: '#821057', c2: '#f7e3ae', glow: '#5affef', st: 'kdragon' }, 6000, { cls: FAUST });
W('lehrlingsstab', 'Lehrlingsstab', 15, 'staff', { matk: 42, int: 2 }, { c: '#8b5a2b', c2: '#ff7a3a' }, 1400, { cls: MAGIER });
W('mondstab', 'Mondstab', 20, 'staff', { matk: 60, int: 4 }, { c: '#e8e8f5', c2: '#9ad1ff', glow: '#bfe4ff' }, 3200, { cls: MAGIER });
W('sternenstab', 'Sternenstab', 22, 'staff', { matk: 80, int: 6 }, { c: '#3b2a6b', c2: '#ffe066', glow: '#fff3a0' }, 6000, { cls: MAGIER });
W('jagdbogen', 'Jagdbogen', 15, 'bow', { atk: 36, dex: 2 }, { c: '#9b6b3d', c2: '#e8d7b0' }, 1400, { cls: WALD });
W('elfenbogen', 'Elfenbogen', 20, 'bow', { atk: 52, dex: 4 }, { c: '#e8f5e0', c2: '#5fbf5a', glow: '#b6ffb0' }, 3200, { cls: WALD });
W('sturmbogen', 'Sturmbogen', 22, 'bow', { atk: 68, dex: 6 }, { c: '#341935', c2: '#d91d38', glow: '#ff7952' }, 6000, { cls: WALD });
W('gebetszepter', 'Gebetszepter', 15, 'scepter', { matk: 36, heal: 10, int: 2 }, { c: '#b4c9e5', c2: '#ff7232', glow: '#ffed91' }, 1400, { cls: PRIEST });
W('lichtzepter', 'Lichtzepter', 20, 'scepter', { matk: 52, heal: 20, int: 4 }, { c: '#432742', c2: '#ed5ca4', glow: '#ff9bea' }, 3200, { cls: PRIEST });
W('sonnenzepter', 'Sonnenzepter', 22, 'scepter', { matk: 68, heal: 36, int: 6 }, { c: '#2b968e', c2: '#dc308a', glow: '#92fff2' }, 6000, { cls: PRIEST });

// Eigene Form je Waffe für die 3D-Figur (client/render/gear.js)
const WEAPON_STYLE = {
  schlachtaxt: 'waraxe', kurzschwert: 'short', karawanenklinge: 'caravan', eisenschwert: 'broad', dornenklinge: 'thorn', ritterschwert: 'knight', runenklinge: 'rune', drachenzahn: 'dragon',
  lehrlingsstab: 'apprentice', mondstab: 'moon', sternenstab: 'star',
  jagdbogen: 'hunt', elfenbogen: 'elf', sturmbogen: 'storm',
  gebetszepter: 'prayer', lichtzepter: 'light', sonnenzepter: 'sun',
  zweihaender: 'great', flammenklinge: 'flame', drachenschlaechter: 'slayer',
};
for (const [id, st] of Object.entries(WEAPON_STYLE)) I[id].look.st = st;

// ---------- Rüstungen ----------
A('leinenhemd', 'body', 'Leinenhemd', 1, 'frei', { s: 'shirt', c: '#efe2c4', c2: '#8a6a45' }, 20);
A('karawanenweste', 'body', 'Karawanenweste', 3, 'frei', { s: 'leather', c: '#2e6fa8', c2: '#f0d8a0' }, 90, { fest: true });
A('lederweste', 'body', 'Lederweste', 5, 'frei', { s: 'vest', c: '#b07a48', c2: '#f2e6c8' }, 160);
A('wanderjacke', 'body', 'Wanderjacke', 10, 'frei', { s: 'jacket', c: '#283463', c2: '#b82845', cut: 'mariner' }, 600);
A('sporenmantel', 'body', 'Sporenmantel', 12, ['leder', 1.08], { cut: 'sporen', s: 'jacket', c: '#8a5fc0', c2: '#efe0ff', deco: 'sporen' }, 900);
A('kettenhemd', 'body', 'Kettenhemd', 15, 'schwer', { s: 'plate', c: '#b8c2cc', c2: '#c0392b' }, 1400, { cls: KRIEGER });
A('ritterruestung', 'body', 'Ritterrüstung', 20, 'schwer', { s: 'plate', c: '#dde4ec', c2: '#2e5fa8', cape: '#2e5fa8' }, 3200, { cls: KRIEGER });
A('lehrlingsrobe', 'body', 'Lehrlingsrobe', 15, 'robe', { s: 'robe', c: '#5566e0', c2: '#f5d76e' }, 1400, { cls: MAGIER });
A('sternenrobe', 'body', 'Sternenrobe', 20, 'robe', { s: 'robe', c: '#2c2f7a', c2: '#ffd86b', cape: '#1d1f52' }, 3200, { cls: MAGIER });
A('kampfanzug', 'body', 'Kampfanzug', 15, 'gi', { s: 'gi', c: '#e8e0d0', c2: '#c0303a' }, 1400, { cls: FAUST });
A('meistergi', 'body', 'Meister-Gi', 20, 'gi', { s: 'gi', c: '#2a2a3a', c2: '#ffb020' }, 3200, { cls: FAUST });
A('jaegerweste', 'body', 'Jägerweste', 15, 'leder', { s: 'leather', c: '#5a8a42', c2: '#d4ad74' }, 1400, { cls: WALD });
A('waldmantel', 'body', 'Waldmantel', 20, 'leder', { s: 'leather', c: '#2f6b3f', c2: '#e0c07f', cape: '#3d7b32' }, 3200, { cls: WALD });
A('novizenornat', 'body', 'Novizenornat', 15, 'ornat', { s: 'vestment', c: '#ffffff', c2: '#d9a52a' }, 1400, { cls: PRIEST });
A('lichtornat', 'body', 'Lichtornat', 20, 'ornat', { s: 'vestment', c: '#fff8e8', c2: '#e6b422', cape: '#f4f0ff' }, 3200, { cls: PRIEST });
A('schattenmantel', 'body', 'Schattenmantel', 22, ['schwer', 1.08], { cut: 'nachtfels', s: 'jacket', c: '#352a52', c2: '#c08cff', deco: 'nachtfels' }, 5500);

// ---------- Kopf ----------
A('puschelmuetze', 'head', 'Puschelmütze', 1, 'frei', { h: 'beanie', c: '#ee6a86', c2: '#ffffff' }, 30);
A('strohhut', 'head', 'Strohhut', 5, 'frei', { h: 'straw', c: '#f3cf66', c2: '#d0453b' }, 150);
A('hasenohren', 'head', 'Hasenohren', 5, ['frei', 0.8, { dex: 2 }], { h: 'bunny', c: '#ffffff', c2: '#ffb3c6' }, 400);
A('lederkappe', 'head', 'Lederkappe', 10, 'frei', { h: 'cap', c: '#9e2543', c2: '#f6cc73' }, 520);
A('myzelhut', 'head', 'Myzelhut', 12, ['leder', 1.08], { h: 'mushroom', c: '#de4a4a', c2: '#fff6e8' }, 800);
A('katzenohren', 'head', 'Katzenohren', 12, ['frei', 0.7, { dex: 4 }], { h: 'cat', c: '#3a2a22', c2: '#ffb3c6' }, 800);
A('pilzkrone', 'head', 'Krone des Pilzkönigs', 13, ['frei', 1.15, { str: 2, vit: 2, dex: 2, int: 2 }], { h: 'crown', c: '#f5c542', c2: '#de4a4a' }, 1500);
A('eisenhelm', 'head', 'Eisenhelm', 15, 'schwer', { h: 'helm', c: '#bcc6d0', c2: '#c0392b' }, 1200, { cls: KRIEGER });
A('zaubererhut', 'head', 'Zaubererhut', 15, 'robe', { h: 'wizard', c: '#3d43a8', c2: '#ffd700' }, 1200, { cls: MAGIER });
A('federhut', 'head', 'Federhut', 15, 'leder', { h: 'feather', c: '#3f7a35', c2: '#e74c3c' }, 1200, { cls: WALD });
A('heiligenreif', 'head', 'Heiligenreif', 15, 'ornat', { h: 'circlet', c: '#ffd700', c2: '#7fe9ff' }, 1200, { cls: PRIEST });
A('knochenkrone', 'head', 'Knochenkrone', 22, ['schwer', 1.08], { h: 'bonecrown', c: '#ece6d4', c2: '#9b4dd6' }, 5000);

// ---------- Schuhe ----------
A('sandalen', 'feet', 'Sandalen', 1, 'frei', { c: '#a8763f' }, 20);
A('lederstiefel', 'feet', 'Lederstiefel', 8, 'frei', { c: '#6b4226' }, 260);
A('wanderstiefel', 'feet', 'Wanderstiefel', 14, 'frei', { c: '#a9223c', c2: '#f4cd76' }, 900);
A('wurzelstiefel', 'feet', 'Wurzelstiefel', 12, ['leder', 1.08], { c: '#5d7a3a' }, 800);
A('eisenstiefel', 'feet', 'Eisenstiefel', 20, 'frei', { c: '#9aa5b0' }, 2400);
A('schattenstiefel', 'feet', 'Schattenstiefel', 22, ['schwer', 1.08], { cut: 'nachtfels', c: '#3b2a55' }, 4500);

// ---------- Ringe ----------
A('walreif', 'ring', 'Reif des Wolkenwals', 28, { crit: 6, aspd: 6, vit: 6 },{c:'#57deff'},7800);
A('kupferring', 'ring', 'Kupferring', 5, { crit: 2 }, { c: '#d08a4a' }, 300);
A('pilzring', 'ring', 'Sporenring', 12, { crit: 4, dex: 2 }, { c: '#b07ad6' }, 900);
A('silberring', 'ring', 'Silberring', 12, { aspd: 4 }, { c: '#dfe6ee' }, 1100);
A('goldring', 'ring', 'Goldring', 20, { crit: 6 }, { c: '#ffd45a' }, 2600);
A('seelenring', 'ring', 'Seelenring', 22, { aspd: 6, str: 6 }, { c: '#9b4dd6' }, 5000);

// ---------- Set-Teile (nur als Beute) ----------
const SETD = 'Set-Teil. Nur als Beute zu finden.';
A('puschelkapuze', 'head', 'Puschelkapuze', 3, ['frei', 1.08], { h: 'beanie', c: '#ffd84a', c2: '#ffffff' }, 90, { desc: SETD });
A('flauschweste', 'body', 'Flauschweste', 3, ['frei', 1.08], { cut: 'puschel', s: 'vest', c: '#ffe38a', c2: '#fff6dc', deco: 'puschel' }, 120, { desc: SETD });
A('puschelpantoffeln', 'feet', 'Puschelpantoffeln', 3, ['frei', 1.08], { c: '#ffd84a' }, 80, { desc: SETD });
A('wolfsmaske', 'head', 'Wolfsmaske', 8, ['frei', 1.08], { h: 'cat', c: '#8e9bb0', c2: '#f1efe8' }, 380, { desc: SETD });
A('wolfsmantel', 'body', 'Wolfsmantel', 8, ['frei', 1.08], { cut: 'wolf', s: 'leather', c: '#8e9bb0', c2: '#f1efe8', deco: 'wolf' }, 480, { desc: SETD });
A('wolfsstiefel', 'feet', 'Wolfsstiefel', 8, ['frei', 1.08], { cut: 'wolf', c: '#6a7488' }, 320, { desc: SETD });
A('wolfszahnring', 'ring', 'Wolfszahnring', 8, { crit: 2, aspd: 2 }, { c: '#f1efe8' }, 400, { desc: SETD });
A('irrlichthaube', 'head', 'Irrlichthaube', 16, ['frei', 1.08, { mp: 20 }], { h: 'circlet', c: '#7fe0d0', c2: '#e6fffb' }, 1600, { desc: SETD });
A('nebelgewand', 'body', 'Nebelgewand', 16, ['frei', 1.08, { mp: 40 }], { cut: 'irrlicht', s: 'robe', c: '#3f8a86', c2: '#b8fff4', deco: 'irrlicht' }, 2000, { desc: SETD });
A('irrlichtsohlen', 'feet', 'Irrlichtsohlen', 16, ['frei', 1.08], { c: '#5ab0a8' }, 1400, { desc: SETD });
A('irrlichtring', 'ring', 'Irrlichtring', 16, { aspd: 6 }, { c: '#7fe0d0' }, 1700, { desc: SETD });

// Kieselräuber (Kieselhügel) und Sturmläufer (Nebelmoor)
A('kieselhaube', 'head', 'Kieselhaube', 12, ['frei', 1.08], { h: 'cap', c: '#a39a8e', c2: '#e07a4f' }, 900, { desc: SETD });
A('kieselweste', 'body', 'Kieselweste', 12, ['frei', 1.08], { cut: 'kiesel', s: 'leather', c: '#8a8278', c2: '#e07a4f', deco: 'kiesel' }, 1000, { desc: SETD });
A('kieselstiefel', 'feet', 'Kieselstiefel', 12, ['frei', 1.08], { c: '#7a7268', c2: '#e07a4f' }, 800, { desc: SETD });
A('kieselreif', 'ring', 'Kieselreif', 12, { aspd: 4, vit: 2 }, { c: '#e07a4f' }, 900, { desc: SETD });
A('sturmhelm', 'head', 'Sturmhelm', 19, ['frei', 1.08], { h: 'helm', c: '#2e3a5a', c2: '#7fd4ff' }, 2200, { desc: SETD });
A('sturmharnisch', 'body', 'Sturmharnisch', 19, ['frei', 1.08], { cut: 'sturm', s: 'jacket', c: '#2e3a5a', c2: '#7fd4ff', deco: 'sturm' }, 2600, { desc: SETD });
A('sturmstiefel', 'feet', 'Sturmstiefel', 19, ['frei', 1.08], { cut: 'sturm', c: '#2e3a5a', c2: '#7fd4ff' }, 1900, { desc: SETD });
A('sturmring', 'ring', 'Sturmring', 19, { crit: 4, aspd: 4 }, { c: '#7fd4ff' }, 2100, { desc: SETD });
// Korallentempel: Gezeitenwacht
A('korallenkrone', 'head', 'Korallenkrone', 15, ['robe', 1.08], { h: 'coral', c: '#ff8a7a', c2: '#7fffe0' }, 1500, { desc: SETD });
A('gezeitenpanzer', 'body', 'Gezeitenpanzer', 15, ['robe', 1.08], { cut: 'koralle', s: 'jacket', c: '#237f8f', c2: '#ff9a8a', deco: 'koralle' }, 1800, { desc: SETD });
A('perlensohlen', 'feet', 'Perlensohlen', 15, ['robe', 1.08], { cut: 'koralle', c: '#237f8f', c2: '#ffe8f0' }, 1300, { desc: SETD });
A('perlenring', 'ring', 'Perlenring', 15, { crit: 4, int: 4 }, { c: '#ffe8f0' }, 1500, { desc: SETD });
// Frostzitadelle: Ewiger Frost
A('eiskrone', 'head', 'Eiskrone', 26, ['gi', 1.08], { h: 'icecrown', c: '#d8f2ff', c2: '#5fb0ff' }, 7000, { desc: SETD });
A('frostpanzer', 'body', 'Frostpanzer', 26, ['gi', 1.08], { cut: 'frost', s: 'jacket', c: '#e4f4ff', c2: '#3f7fd0', deco: 'frost' }, 8000, { desc: SETD });
A('froststiefel', 'feet', 'Froststiefel', 26, ['gi', 1.08], { cut: 'frost', c: '#cfe6f7', c2: '#3f7fd0' }, 6000, { desc: SETD });
A('frostsiegel', 'ring', 'Frostsiegel', 26, { aspd: 8, str: 6 }, { c: '#8fd8ff' }, 7000, { desc: SETD });

// Himmelswacht: Priester-Set aus den Himmelsgärten (Seraphel)
A('himmelskranz', 'head', 'Himmelskranz', 30, ['ornat', 1.08], { h: 'circlet', c: '#ffe9a0', c2: '#7fd4ff' }, 9000, { desc: SETD });
A('himmelsornat', 'body', 'Himmelsornat', 30, ['ornat', 1.08], { cut: 'vestment', s: 'vestment', c: '#fdfbff', c2: '#6fb8f0', deco: 'himmel' }, 9500, { desc: SETD });
A('himmelssohlen', 'feet', 'Himmelssohlen', 30, ['ornat', 1.08], { c: '#fdfbff', c2: '#6fb8f0' }, 8000, { desc: SETD });
A('himmelssiegel', 'ring', 'Himmelssiegel', 30, { aspd: 8, int: 8 }, { c: '#8fd4ff' }, 8500, { desc: SETD });

// Ur-Sets: dieselben vier Dungeon-Sets für Stufe 30, nur aus der schweren Version des jeweiligen Dungeons
export const UR = { sporen: ['myzelhut', 'sporenmantel', 'wurzelstiefel', 'pilzring'], koralle: ['korallenkrone', 'gezeitenpanzer', 'perlensohlen', 'perlenring'], nachtfels: ['knochenkrone', 'schattenmantel', 'schattenstiefel', 'seelenring'], frost: ['eiskrone', 'frostpanzer', 'froststiefel', 'frostsiegel'] };
const UR_RING = { pilzring: { crit: 8, dex: 8 }, perlenring: { crit: 8, int: 8 }, seelenring: { aspd: 8, str: 8 }, frostsiegel: { aspd: 10, str: 8 } };
// Eigene Farben je Ur-Set (Kopf, Körper, Füße, Ring). dye färbt Korallen, Pilze, Knochen und Eis um (client/render/dyes.js).
const UR_LOOK = {
  sporen: [{ c: '#3fc81f', c2: '#f0ffb0' }, { c: '#20242a', c2: '#7be03a', u: '#14181a', cape: '#10241a' }, { c: '#1c2622', c2: '#7be03a' }, { c: '#7be03a' }],
  koralle: [{ c: '#1a3fae', c2: '#cfe0ff' }, { c: '#1a3fae', c2: '#cfe0ff', u: '#0c1a4a', cape: '#0d1f66' }, { c: '#1a3fae', c2: '#cfe0ff' }, { c: '#cfe0ff' }],
  nachtfels: [{ c: '#ffc23a', c2: '#ff3a22' }, { c: '#8e0f1e', c2: '#ff4a2a', u: '#1c0c10', cape: '#6a0a16' }, { c: '#8e0f1e', c2: '#ffc23a' }, { c: '#ff3a22' }],
  frost: [{ c: '#232a78', c2: '#c08cff' }, { c: '#232a78', c2: '#c08cff', u: '#120f38', cape: '#2a1a78' }, { c: '#232a78', c2: '#c08cff' }, { c: '#c08cff' }],
};
for (const [set, list] of Object.entries(UR)) for (const [i, id] of list.entries()) {
  const d = I[id];
  A('ur_' + id, d.slot, 'Ur-' + d.name, 30, UR_RING[id] || [d.art[0], 1.08], { ...d.look, ...UR_LOOK[set][i], dye: 'ur_' + set }, 9000, { desc: SETD });
}

// ---------- Legendäre Unikate (nur von seltenen Monstern, Champions und Bossen) ----------
function L(id, slot, name, lvl, stats, look, fx, extra = {}) {
  I[id] = { id, name, slot, lvl, stats: statsOf(slot, lvl, stats), look: slot === 'weapon' ? { ...look } : look, fx, uniq: true, price: lvl * 300, ...extra };
  if (slot === 'weapon') I[id].wtype = look.w;
}
L('koenigsflaum', 'head', 'Krone des Flauschkönigs', 4, ['frei', 1.5], { h: 'crown', c: '#ffe38a', c2: '#ff8fb1' }, { ls: 4 }, { lore: 'Weich wie eine Wolke, eitel wie ein König.' });
L('borkenherz', 'body', 'Borkenherz', 8, ['frei', 1.5, { vit: 4 }], { s: 'leather', c: '#6b4a2a', c2: '#7cc95a', cape: '#3d6b2a', deco: 'sporen' }, { thorns: 26 }, { lore: 'Die Rinde der Alten Borke. Wer zuschlägt, splittert.' });
L('graufang', 'weapon', 'Graufangs Biss', 11, { atk: 34, str: 4 }, { w: 'sword', st: 'fang', c: '#cfd6e0', c2: '#4a4a5a', glow: '#bfe0ff', size: 1.1 }, { rush: 8, exec: 20 }, { cls: VAGABUND, lore: 'Ein Reißzahn, so lang wie ein Unterarm.' });
L('fuerstenring', 'ring', 'Ring des Kieselfürsten', 13, { crit: 4, critdmg: 20 }, { c: '#ff7a4a' }, { boom: 30 }, { lore: 'Funkt, wenn man ihn gegen Stein schlägt. Und gegen Köpfe.' });
L('morchelhut', 'head', 'Morchels Kronhut', 14, ['frei', 1.5, { str: 4, dex: 4, int: 4 }], { h: 'mushroom', c: '#d94848', c2: '#ffe066' }, { ls: 4, rush: 6 }, { lore: 'Riecht nach Waldboden und Macht.' });
L('irrlichtstab', 'weapon', 'Irrlichtstab', 19, { matk: 98, int: 8 }, { w: 'staff', st: 'wisp', c: '#7fe0d0', c2: '#e9fffb', glow: '#9fffe8' }, { mana: 4, chain: 16 }, { cls: ['magier'], lore: 'Die Irrlichtmutter lebt darin weiter.' });
L('wolkenreisser', 'weapon', 'Wolkenreißer', 20, { atk: 82, dex: 8 }, { w: 'bow', st: 'cloud', c: '#e8f4ff', c2: '#5ab4ff', glow: '#bfe8ff' }, { chain: 20, rush: 6 }, { cls: ['waldlaeufer'], lore: 'Jeder Schuss zerreißt den Himmel.' });
L('morgenroete', 'weapon', 'Morgenröte', 20, { matk: 82, heal: 40, int: 8 }, { w: 'scepter', st: 'dawn', c: '#af6526', c2: '#b31335', glow: '#ff926b' }, { ls: 4, mana: 4 }, { cls: ['priester'], lore: 'Leuchtet auch in der tiefsten Gruft.' });
L('varkhklinge', 'weapon', 'Varkhs Seelenklinge', 23, { atk: 94, str: 8 }, { w: 'sword', st: 'soul', c: '#c08cff', c2: '#3a1f5a', glow: '#d39bff', size: 1.0 }, { ls: 6, boom: 36 }, { cls: KRIEGER, lore: 'Der Knochenkönig wollte sie nie hergeben.' });
L('wurzelspalter', 'weapon', 'Wurzelspalter', 15, { atk: 42, str: 4 }, { w: 'sword', st: 'axe', c: '#8a1a1a', c2: '#ffd26b', glow: '#ff8a4a', size: 1.25 }, { boom: 30, rush: 6 }, { cls: KRIEGER, lore: 'Morchels Axt. Spaltet Wurzeln, Panzer und Ausreden.' });
L('blutmondsense', 'weapon', 'Blutmond-Sense', 23, { atk: 86, str: 6, critdmg: 16 }, { w: 'sword', st: 'scythe', c: '#7a0e1a', c2: '#ff3a4a', glow: '#ff4a5a', size: 1.3 }, { ls: 6, exec: 26 }, { cls: KRIEGER, lore: 'Varkhs zweite Waffe. Mäht Knochen wie Weizen.' });
L('kettenschaedel', 'weapon', 'Kettenschädel', 24, { atk: 80, str: 8 }, { w: 'knuckle', st: 'kskull', c: '#ffeadc', c2: '#382c42', glow: '#ff472c' }, { ls: 4, exec: 20 }, { cls: FAUST, lore: 'Varkhs Ketten rasseln bei jedem Schlag.' });
L('golemfaust', 'weapon', 'Golemfaust', 24, { atk: 106, str: 8 }, { w: 'club', st: 'golem', c: '#8d8a80', c2: '#6fd3ff', glow: '#6fd3ff' }, { boom: 50, exec: 26 }, { cls: KRIEGER, lore: 'Herausgebrochen aus dem Uralten Golem. Schwer. Sehr schwer.' });

// Elite-Waffen (Stufe 30): die beste Waffe jeder Klasse. Jede hat genau einen Träger in der offenen Welt (shared/data/mobs.js).
L('grabesschwur', 'weapon', 'Grabesschwur', 30, { atk: 112, str: 12 }, { w: 'sword', st: 'oath', c: '#d8c9a0', c2: '#2a8f7a', glow: '#6fffd2', size: 1.06 }, { ls: 6, boom: 36 }, { cls: KRIEGER, elite: 'aldric', lore: 'Aldric schwor, das Drachengrab zu hüten. Über den Tod hinaus.' });
L('titanenspalter', 'weapon', 'Titanenspalter', 30, { atk: 160, str: 12 }, { w: 'greatsword', st: 'titan', c: '#2c2f45', c2: '#e8b04a', glow: '#ffb648', size: 0.94 }, { exec: 30, boom: 36 }, { cls: KRIEGER, elite: 'aldric', lore: 'Zwei Männer trugen ihn ins Grab. Einer kam heraus.' });
L('grollfaeuste', 'weapon', 'Grollfäuste', 30, { atk: 98, str: 12 }, { w: 'knuckle', st: 'kquake', c: '#c9803a', c2: '#3a2a3a', glow: '#ffa53a' }, { ls: 6, exec: 30 }, { cls: FAUST, elite: 'grollmar', lore: 'Der Berg grollt nicht mehr. Du schon.' });
L('azurstab', 'weapon', 'Azuras Sternenherz', 30, { matk: 118, int: 12 }, { w: 'staff', st: 'azure', c: '#26306e', c2: '#7fc8ff', glow: '#8fe0ff' }, { chain: 14, exec: 30 }, { cls: MAGIER, elite: 'azura', lore: 'Ein Stern, der nie fiel. Er wurde gebeten.' });
L('mondsehne', 'weapon', 'Silkaras Mondsehne', 30, { atk: 110, dex: 12 }, { w: 'bow', st: 'moonweb', c: '#3a2a5a', c2: '#d8c8ff', glow: '#c9a0ff' }, { gift: 100, boom: 36 }, { cls: WALD, elite: 'silkara', lore: 'Gesponnen aus Mondlicht. Man hört nur das Ziel.' });
L('weltenlicht', 'weapon', 'Licht des Weltenbaums', 30, { matk: 112, heal: 64, int: 12 }, { w: 'scepter', st: 'worldtree', c: '#8a5a32', c2: '#7dff9a', glow: '#b6ff9a' }, { ls: 4, mana: 4 }, { cls: PRIEST, elite: 'morwurz', lore: 'Ein Zweig, der weiterwächst, solange jemand hofft.' });

// ---------- Verbrauchsgüter ----------
U('trank_klein', 'Kleiner Heiltrank', 1, { hp: 90 }, { k: 'potion', c: '#ff4d5e' }, 15, 'Stellt 90 Leben wieder her.');
U('trank', 'Heiltrank', 10, { hp: 260 }, { k: 'potion', c: '#ff2d4a', big: 1 }, 60, 'Stellt 260 Leben wieder her.');
U('trank_gross', 'Großer Heiltrank', 20, { hp: 620 }, { k: 'potion', c: '#e01f5a', big: 2 }, 160, 'Stellt 620 Leben wieder her.');
U('mana_klein', 'Kleiner Manatrank', 1, { mp: 50 }, { k: 'potion', c: '#3d8bff' }, 20, 'Stellt 50 Mana wieder her.');
U('mana', 'Manatrank', 12, { mp: 170 }, { k: 'potion', c: '#2a5bff', big: 1 }, 80, 'Stellt 170 Mana wieder her.');
U('heimkehr', 'Heimkehrrolle', 1, { home: 1 }, { k: 'scroll', c: '#f3e2b0', c2: '#5fb4ff' }, 40, 'Bringt dich zurück nach Wolkenhain.');

// ---------- Beute zum Verkaufen ----------
E('puschelflaum', 'Puschelflaum', { k: 'fluff', c: '#ffe38a' }, 3);
E('pilzsporen', 'Pilzsporen', { k: 'spore', c: '#e2524a' }, 4);
E('blattwerk', 'Zartes Blattwerk', { k: 'leaf', c: '#7cc95a' }, 6);
E('hasenfell', 'Hasenfell', { k: 'fur', c: '#f3ede3' }, 8);
E('wurzelholz', 'Wurzelholz', { k: 'wood', c: '#8a5a32' }, 10);
E('wolfspelz', 'Wolfspelz', { k: 'fur', c: '#8e9bb0' }, 14);
E('krabbenschale', 'Krabbenschale', { k: 'shell', c: '#e07a4f' }, 18);
E('koboldzahn', 'Koboldzahn', { k: 'tooth', c: '#f6f0d8' }, 22);
E('kaeferpanzer', 'Käferpanzer', { k: 'shell', c: '#ffd54a' }, 26);
E('geisteressenz', 'Geisteressenz', { k: 'essence', c: '#7fe0d0' }, 32);
E('knochensplitter', 'Knochensplitter', { k: 'bone', c: '#efe9da' }, 36);
E('schattenfell', 'Schattenfell', { k: 'fur', c: '#5a4a80' }, 42);
E('golemkern', 'Golemkern', { k: 'gem', c: '#6fd3ff' }, 50);
E('koenigsspore', 'Königsspore', { k: 'spore', c: '#f5c542' }, 150);
E('seelenkristall', 'Seelenkristall', { k: 'gem', c: '#c08cff' }, 320);
E('korallenast', 'Korallenast', { k: 'shell', c: '#ff8a7a' }, 30);
E('gezeitenperle', 'Gezeitenperle', { k: 'gem', c: '#ffe8f0' }, 220);
E('eissplitter', 'Eissplitter', { k: 'gem', c: '#bfe8ff' }, 55);
E('mondstaub', 'Mondstaub', { k: 'essence', c: '#bcd4ff' }, 45);
E('frostherz', 'Frostherz', { k: 'gem', c: '#5fb0ff' }, 480);

// ---------- Veredeln ----------
I.funkelstein = { id: 'funkelstein', name: 'Funkelstein', slot: 'etc', lvl: 1, icon: { k: 'gem', c: '#8fe8ff' }, price: 240, sell: 40, stack: 99,
  desc: 'Glitzert verdächtig. Schmied Bruno kann damit Ausrüstung veredeln (+1 bis +10).' };
I.schutzrolle = { id: 'schutzrolle', name: 'Schutzrolle', slot: 'etc', lvl: 1, icon: { k: 'scroll', c: '#ffe9a0', c2: '#ffb02e' }, price: 2400, sell: 300, stack: 99,
  desc: 'Schützt beim Veredeln vor dem Zurückfallen einer Stufe. Wird bei Misserfolg verbraucht.' };

export const ITEMS = I;

export const WEAPON_TYPES = {
  fist: { name: 'Faust', range: 1.9, interval: 0.9, ranged: false, magic: false },
  club: { name: 'Knüppel', range: 2.0, interval: 0.95, ranged: false, magic: false },
  sword: { name: 'Schwert', range: 2.1, interval: 0.85, ranged: false, magic: false },
  staff: { name: 'Stab', range: 10, interval: 1.2, ranged: true, magic: true, proj: 'magic' },
  bow: { name: 'Bogen', range: 12, interval: 1.0, ranged: true, magic: false, proj: 'arrow' },
  scepter: { name: 'Priesterstab', range: 9, interval: 1.1, ranged: true, magic: true, proj: 'holy' },
  greatsword: { name: 'Großschwert', range: 2.5, interval: 1.15, ranged: false, magic: false },
  knuckle: { name: 'Schlagring', range: 1.9, interval: 0.62, ranged: false, magic: false },
};

// Mögliche Zusatzwerte bei magischen/seltenen/epischen Gegenständen
// Jeder Platz würfelt nur, was zu seiner Aufgabe passt, Klassenausrüstung nur Werte, die ihre Klasse nutzt.
const CLASS_STATS = { krieger: ['str', 'vit', 'dex'], faust: ['str', 'vit', 'dex'], magier: ['int', 'dex', 'vit'], waldlaeufer: ['dex', 'str', 'int'], priester: ['int', 'str', 'vit'] };
export function bonusPool(def) {
  const own = def.cls?.length === 1 ? CLASS_STATS[def.cls[0]] : null, attrs = own || ['str', 'vit', 'dex', 'int'], magic = def.stats?.matk;
  if (def.slot === 'weapon') return [magic ? 'matk' : 'atk', 'critdmg', ...attrs.filter((k) => k !== 'vit')];
  if (def.slot === 'ring') return ['crit', 'aspd', 'critdmg', ...attrs];
  return ['hp', 'def', 'vit', ...(def.stats?.mp || !def.cls ? ['mp'] : []), ...attrs.filter((k) => k !== 'vit')];
}

// Waffen brauchen immer eine ausdrückliche Freigabe. Ungebundene Rüstung bleibt universell.
export function fitsClass(def, cls) {
  return !!def && (def.cls ? def.cls.includes(cls) : def.slot !== 'weapon');
}

export function canUseItem(def, char) {
  return fitsClass(def, char.cls) && (def.lvl || 1) <= char.level;
}
