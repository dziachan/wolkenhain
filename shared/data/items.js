// Item-Datenbank. look = Darstellung am Chibi-Sprite, icon = Inventar-Symbol.

const I = {};
function W(id, name, lvl, wtype, stats, look, price, extra = {}) {
  I[id] = { id, name, slot: 'weapon', lvl, wtype, stats, look: { w: wtype, ...look }, price, ...extra };
}
function A(id, slot, name, lvl, stats, look, price, extra = {}) {
  I[id] = { id, name, slot, lvl, stats, look, price, ...extra };
}
function U(id, name, lvl, use, icon, price, desc) {
  I[id] = { id, name, slot: 'use', lvl, use, icon, price, stack: 99, desc };
}
function E(id, name, icon, price) {
  I[id] = { id, name, slot: 'etc', lvl: 1, icon, price, stack: 99, desc: 'Kann beim Händler verkauft werden.' };
}

const VAGABUND = ['vagabund'], KRIEGER = ['krieger'], MAGIER = ['magier'], WALD = ['waldlaeufer'], PRIEST = ['priester'], FAUST = ['faust'];

// ---------- Waffen ----------
W('holzknueppel', 'Holzknüppel', 1, 'club', { atk: 7 }, { c: '#a8733f', c2: '#6e4422' }, 20, { cls: VAGABUND });
W('karawanenklinge', 'Karawanenklinge', 1, 'sword', { atk: 12 }, { c: '#dfeaf6', c2: '#2e6fa8', size: 0.9, glow: '#9fd8ff' }, 60, { cls: VAGABUND, fest: true });   // aus dem Prolog, fällt nirgends sonst
W('kurzschwert', 'Kurzschwert', 5, 'sword', { atk: 15 }, { c: '#d9e2ea', c2: '#8a5a2b', size: 0.82 }, 180, { cls: VAGABUND });
W('eisenschwert', 'Eisenschwert', 10, 'sword', { atk: 25 }, { c: '#eef4fb', c2: '#4a6fa5', size: 1 }, 650, { cls: VAGABUND });
W('dornenklinge', 'Dornenklinge', 12, 'sword', { atk: 33, crit: 3 }, { c: '#9be36b', c2: '#5a3a80', size: 1.05, glow: '#b8ff7a' }, 900, { cls: VAGABUND });
W('ritterschwert', 'Ritterschwert', 15, 'sword', { atk: 38, hp: 40 }, { c: '#f2f6fa', c2: '#c0392b', size: 1.1 }, 1400, { cls: KRIEGER });
W('runenklinge', 'Runenklinge', 20, 'sword', { atk: 52, hp: 80 }, { c: '#bfe6ff', c2: '#2e5fa8', size: 1.18, glow: '#7fd4ff' }, 3200, { cls: KRIEGER });
W('drachenzahn', 'Drachenzahn', 22, 'sword', { atk: 68, hp: 150, str: 4 }, { c: '#ffb36b', c2: '#7a1f1f', size: 1.3, glow: '#ff7a3a' }, 6000, { cls: KRIEGER });
W('schlachtaxt', 'Schlachtaxt', 18, 'sword', { atk: 50, str: 3 }, { c: '#8a96a4', c2: '#c0392b', size: 1.2 }, 2400, { cls: KRIEGER });
// Großschwerter: zweihändig, langsamer, viel mehr Schaden – Krieger als Schadensverteiler statt Tank
W('zweihaender', 'Zweihänder', 15, 'greatsword', { atk: 52, str: 2 }, { c: '#e0e6ee', c2: '#6a4a2a', size: 1.0 }, 1600, { cls: KRIEGER });
W('flammenklinge', 'Flammen-Großschwert', 20, 'greatsword', { atk: 74, crit: 4 }, { c: '#ffb36b', c2: '#7a1f1f', glow: '#ff7a3a', size: 1.05 }, 3600, { cls: KRIEGER });
W('drachenschlaechter', 'Drachenschlächter', 22, 'greatsword', { atk: 94, str: 5, critdmg: 15 }, { c: '#2a1a1a', c2: '#c0303a', glow: '#ff3a3a', size: 1.12 }, 6500, { cls: KRIEGER });
// Schlagringe für Faustkämpfer (an beiden Händen)
W('eisenfaeuste', 'Eisenfäuste', 15, 'knuckle', { atk: 33, aspd: 4 }, { c: '#c72a33', c2: '#373438' }, 1400, { cls: FAUST });
W('tigerfaeuste', 'Tigerpranken', 20, 'knuckle', { atk: 47, crit: 4, aspd: 4 }, { c: '#cfdeef', c2: '#b51023', glow: '#ffcb52', st: 'kclaw' }, 3200, { cls: FAUST });
W('drachenfaeuste', 'Drachenfäuste', 22, 'knuckle', { atk: 61, str: 4, aspd: 6 }, { c: '#821057', c2: '#f7e3ae', glow: '#5affef', st: 'kdragon' }, 6000, { cls: FAUST });
W('lehrlingsstab', 'Lehrlingsstab', 15, 'staff', { matk: 42, mp: 30 }, { c: '#8b5a2b', c2: '#ff7a3a' }, 1400, { cls: MAGIER });
W('mondstab', 'Mondstab', 20, 'staff', { matk: 58, mp: 60 }, { c: '#e8e8f5', c2: '#9ad1ff', glow: '#bfe4ff' }, 3200, { cls: MAGIER });
W('sternenstab', 'Sternenstab', 22, 'staff', { matk: 78, int: 5 }, { c: '#3b2a6b', c2: '#ffe066', glow: '#fff3a0' }, 6000, { cls: MAGIER });
W('jagdbogen', 'Jagdbogen', 15, 'bow', { atk: 36, dex: 2 }, { c: '#9b6b3d', c2: '#e8d7b0' }, 1400, { cls: WALD });
W('elfenbogen', 'Elfenbogen', 20, 'bow', { atk: 50, dex: 4 }, { c: '#e8f5e0', c2: '#5fbf5a', glow: '#b6ffb0' }, 3200, { cls: WALD });
W('sturmbogen', 'Sturmbogen', 22, 'bow', { atk: 66, crit: 5 }, { c: '#341935', c2: '#d91d38', glow: '#ff7952' }, 6000, { cls: WALD });
W('gebetszepter', 'Gebetszepter', 15, 'scepter', { matk: 36, heal: 10 }, { c: '#b4c9e5', c2: '#ff7232', glow: '#ffed91' }, 1400, { cls: PRIEST });
W('lichtzepter', 'Lichtzepter', 20, 'scepter', { matk: 50, heal: 22 }, { c: '#432742', c2: '#ed5ca4', glow: '#ff9bea' }, 3200, { cls: PRIEST });
W('sonnenzepter', 'Sonnenzepter', 22, 'scepter', { matk: 66, heal: 38 }, { c: '#2b968e', c2: '#dc308a', glow: '#92fff2' }, 6000, { cls: PRIEST });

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
A('leinenhemd', 'body', 'Leinenhemd', 1, { def: 3 }, { s: 'shirt', c: '#efe2c4', c2: '#8a6a45' }, 20);
A('karawanenweste', 'body', 'Karawanenweste', 3, { def: 6, hp: 20 }, { s: 'leather', c: '#2e6fa8', c2: '#f0d8a0' }, 90, { fest: true });
A('lederweste', 'body', 'Lederweste', 5, { def: 8, hp: 15 }, { s: 'vest', c: '#b07a48', c2: '#f2e6c8' }, 160);
A('wanderjacke', 'body', 'Wanderjacke', 10, { def: 15, hp: 30 }, { s: 'jacket', c: '#283463', c2: '#b82845', cut: 'mariner' }, 600);
A('sporenmantel', 'body', 'Sporenmantel', 12, { def: 20, hp: 50, vit: 2 }, { cut: 'sporen', s: 'jacket', c: '#8a5fc0', c2: '#efe0ff', deco: 'sporen' }, 900);
A('kettenhemd', 'body', 'Kettenhemd', 15, { def: 28, hp: 60 }, { s: 'plate', c: '#b8c2cc', c2: '#c0392b' }, 1400, { cls: KRIEGER });
A('ritterruestung', 'body', 'Ritterrüstung', 20, { def: 42, hp: 110 }, { s: 'plate', c: '#dde4ec', c2: '#2e5fa8', cape: '#2e5fa8' }, 3200, { cls: KRIEGER });
A('lehrlingsrobe', 'body', 'Lehrlingsrobe', 15, { def: 15, mp: 40, int: 2 }, { s: 'robe', c: '#5566e0', c2: '#f5d76e' }, 1400, { cls: MAGIER });
A('sternenrobe', 'body', 'Sternenrobe', 20, { def: 24, mp: 80, int: 4 }, { s: 'robe', c: '#2c2f7a', c2: '#ffd86b', cape: '#1d1f52' }, 3200, { cls: MAGIER });
A('kampfanzug', 'body', 'Kampfanzug', 15, { def: 20, hp: 50, str: 2 }, { s: 'gi', c: '#e8e0d0', c2: '#c0303a' }, 1400, { cls: FAUST });
A('meistergi', 'body', 'Meister-Gi', 20, { def: 32, hp: 100, str: 3, dex: 3 }, { s: 'gi', c: '#2a2a3a', c2: '#ffb020' }, 3200, { cls: FAUST });
A('jaegerweste', 'body', 'Jägerweste', 15, { def: 22, dex: 2 }, { s: 'leather', c: '#5a8a42', c2: '#d4ad74' }, 1400, { cls: WALD });
A('waldmantel', 'body', 'Waldmantel', 20, { def: 32, dex: 4 }, { s: 'leather', c: '#2f6b3f', c2: '#e0c07f', cape: '#3d7b32' }, 3200, { cls: WALD });
A('novizenornat', 'body', 'Novizenornat', 15, { def: 18, mp: 40, heal: 5 }, { s: 'vestment', c: '#ffffff', c2: '#d9a52a' }, 1400, { cls: PRIEST });
A('lichtornat', 'body', 'Lichtornat', 20, { def: 28, mp: 80, heal: 12 }, { s: 'vestment', c: '#fff8e8', c2: '#e6b422', cape: '#f4f0ff' }, 3200, { cls: PRIEST });
A('schattenmantel', 'body', 'Schattenmantel', 22, { def: 46, hp: 160, vit: 3 }, { cut: 'nachtfels', s: 'jacket', c: '#352a52', c2: '#c08cff', deco: 'nachtfels' }, 5500);

// ---------- Kopf ----------
A('puschelmuetze', 'head', 'Puschelmütze', 1, { def: 1 }, { h: 'beanie', c: '#ee6a86', c2: '#ffffff' }, 30);
A('strohhut', 'head', 'Strohhut', 5, { def: 3 }, { h: 'straw', c: '#f3cf66', c2: '#d0453b' }, 150);
A('hasenohren', 'head', 'Hasenohren', 5, { def: 2, dex: 2 }, { h: 'bunny', c: '#ffffff', c2: '#ffb3c6' }, 400);
A('lederkappe', 'head', 'Lederkappe', 10, { def: 6 }, { h: 'cap', c: '#9e2543', c2: '#f6cc73' }, 520);
A('myzelhut', 'head', 'Myzelhut', 12, { def: 9, hp: 30 }, { h: 'mushroom', c: '#de4a4a', c2: '#fff6e8' }, 800);
A('katzenohren', 'head', 'Katzenohren', 12, { def: 4, crit: 3 }, { h: 'cat', c: '#3a2a22', c2: '#ffb3c6' }, 800);
A('pilzkrone', 'head', 'Krone des Pilzkönigs', 13, { def: 12, hp: 60, str: 1, vit: 1, dex: 1, int: 1 }, { h: 'crown', c: '#f5c542', c2: '#de4a4a' }, 1500);
A('eisenhelm', 'head', 'Eisenhelm', 15, { def: 12, hp: 30 }, { h: 'helm', c: '#bcc6d0', c2: '#c0392b' }, 1200, { cls: KRIEGER });
A('zaubererhut', 'head', 'Zaubererhut', 15, { def: 6, int: 3 }, { h: 'wizard', c: '#3d43a8', c2: '#ffd700' }, 1200, { cls: MAGIER });
A('federhut', 'head', 'Federhut', 15, { def: 8, dex: 3 }, { h: 'feather', c: '#3f7a35', c2: '#e74c3c' }, 1200, { cls: WALD });
A('heiligenreif', 'head', 'Heiligenreif', 15, { def: 7, heal: 6 }, { h: 'circlet', c: '#ffd700', c2: '#7fe9ff' }, 1200, { cls: PRIEST });
A('knochenkrone', 'head', 'Knochenkrone', 22, { def: 20, hp: 90, str: 3, vit: 3, dex: 3, int: 3 }, { h: 'bonecrown', c: '#ece6d4', c2: '#9b4dd6' }, 5000);

// ---------- Schuhe ----------
A('sandalen', 'feet', 'Sandalen', 1, { def: 1 }, { c: '#a8763f' }, 20);
A('lederstiefel', 'feet', 'Lederstiefel', 8, { def: 4 }, { c: '#6b4226' }, 260);
A('wanderstiefel', 'feet', 'Wanderstiefel', 14, { def: 8, dex: 1 }, { c: '#a9223c', c2: '#f4cd76' }, 900);
A('wurzelstiefel', 'feet', 'Wurzelstiefel', 12, { def: 9, dex: 2 }, { c: '#5d7a3a' }, 800);
A('eisenstiefel', 'feet', 'Eisenstiefel', 20, { def: 14, hp: 40 }, { c: '#9aa5b0' }, 2400);
A('schattenstiefel', 'feet', 'Schattenstiefel', 22, { def: 16, dex: 3 }, { cut: 'nachtfels', c: '#3b2a55' }, 4500);

// ---------- Ringe ----------
A('walreif','ring','Reif des Wolkenwals',28,{crit:4,hp:180,dex:4,int:4,str:4},{c:'#57deff'},7800);
A('kupferring', 'ring', 'Kupferring', 5, { str: 1, dex: 1 }, { c: '#d08a4a' }, 300);
A('pilzring', 'ring', 'Sporenring', 12, { int: 3, mp: 40 }, { c: '#b07ad6' }, 900);
A('silberring', 'ring', 'Silberring', 12, { str: 2, vit: 2, dex: 2, int: 2 }, { c: '#dfe6ee' }, 1100);
A('goldring', 'ring', 'Goldring', 20, { crit: 3, hp: 80 }, { c: '#ffd45a' }, 2600);
A('seelenring', 'ring', 'Seelenring', 22, { str: 4, vit: 4, dex: 4, int: 4 }, { c: '#9b4dd6' }, 5000);

// ---------- Set-Teile (nur als Beute) ----------
const SETD = 'Set-Teil. Nur als Beute zu finden.';
A('puschelkapuze', 'head', 'Puschelkapuze', 3, { def: 2, hp: 10 }, { h: 'beanie', c: '#ffd84a', c2: '#ffffff' }, 90, { desc: SETD });
A('flauschweste', 'body', 'Flauschweste', 3, { def: 5, hp: 15 }, { cut: 'puschel', s: 'vest', c: '#ffe38a', c2: '#fff6dc', deco: 'puschel' }, 120, { desc: SETD });
A('puschelpantoffeln', 'feet', 'Puschelpantoffeln', 3, { def: 2, dex: 1 }, { c: '#ffd84a' }, 80, { desc: SETD });
A('wolfsmaske', 'head', 'Wolfsmaske', 8, { def: 5, dex: 1 }, { h: 'cat', c: '#8e9bb0', c2: '#f1efe8' }, 380, { desc: SETD });
A('wolfsmantel', 'body', 'Wolfsmantel', 8, { def: 12, hp: 30 }, { cut: 'wolf', s: 'leather', c: '#8e9bb0', c2: '#f1efe8', deco: 'wolf' }, 480, { desc: SETD });
A('wolfsstiefel', 'feet', 'Wolfsstiefel', 8, { def: 4, dex: 1 }, { cut: 'wolf', c: '#6a7488' }, 320, { desc: SETD });
A('wolfszahnring', 'ring', 'Wolfszahnring', 8, { str: 1, dex: 2 }, { c: '#f1efe8' }, 400, { desc: SETD });
A('irrlichthaube', 'head', 'Irrlichthaube', 16, { def: 11, int: 2, dex: 2 }, { h: 'circlet', c: '#7fe0d0', c2: '#e6fffb' }, 1600, { desc: SETD });
A('nebelgewand', 'body', 'Nebelgewand', 16, { def: 26, hp: 70, mp: 40 }, { cut: 'irrlicht', s: 'robe', c: '#3f8a86', c2: '#b8fff4', deco: 'irrlicht' }, 2000, { desc: SETD });
A('irrlichtsohlen', 'feet', 'Irrlichtsohlen', 16, { def: 9, dex: 2 }, { c: '#5ab0a8' }, 1400, { desc: SETD });
A('irrlichtring', 'ring', 'Irrlichtring', 16, { str: 2, int: 3, crit: 1 }, { c: '#7fe0d0' }, 1700, { desc: SETD });

// Kieselräuber (Kieselhügel) und Sturmläufer (Nebelmoor)
A('kieselhaube', 'head', 'Kieselhaube', 12, { def: 9, hp: 30 }, { h: 'cap', c: '#a39a8e', c2: '#e07a4f' }, 900, { desc: SETD });
A('kieselweste', 'body', 'Kieselweste', 12, { def: 20, hp: 45 }, { cut: 'kiesel', s: 'leather', c: '#8a8278', c2: '#e07a4f', deco: 'kiesel' }, 1000, { desc: SETD });
A('kieselstiefel', 'feet', 'Kieselstiefel', 12, { def: 8, dex: 2 }, { c: '#7a7268', c2: '#e07a4f' }, 800, { desc: SETD });
A('kieselreif', 'ring', 'Kieselreif', 12, { str: 2, vit: 2, crit: 1 }, { c: '#e07a4f' }, 900, { desc: SETD });
A('sturmhelm', 'head', 'Sturmhelm', 19, { def: 15, hp: 60, dex: 2 }, { h: 'helm', c: '#2e3a5a', c2: '#7fd4ff' }, 2200, { desc: SETD });
A('sturmharnisch', 'body', 'Sturmharnisch', 19, { def: 34, hp: 100 }, { cut: 'sturm', s: 'jacket', c: '#2e3a5a', c2: '#7fd4ff', deco: 'sturm' }, 2600, { desc: SETD });
A('sturmstiefel', 'feet', 'Sturmstiefel', 19, { def: 12, dex: 3 }, { cut: 'sturm', c: '#2e3a5a', c2: '#7fd4ff' }, 1900, { desc: SETD });
A('sturmring', 'ring', 'Sturmring', 19, { dex: 3, int: 3, crit: 2 }, { c: '#7fd4ff' }, 2100, { desc: SETD });
// Korallentempel: Gezeitenwacht
A('korallenkrone', 'head', 'Korallenkrone', 15, { def: 12, hp: 45, int: 2 }, { h: 'coral', c: '#ff8a7a', c2: '#7fffe0' }, 1500, { desc: SETD });
A('gezeitenpanzer', 'body', 'Gezeitenpanzer', 15, { def: 28, hp: 80, vit: 2 }, { cut: 'koralle', s: 'jacket', c: '#237f8f', c2: '#ff9a8a', deco: 'koralle' }, 1800, { desc: SETD });
A('perlensohlen', 'feet', 'Perlensohlen', 15, { def: 10, dex: 2, hp: 20 }, { cut: 'koralle', c: '#237f8f', c2: '#ffe8f0' }, 1300, { desc: SETD });
A('perlenring', 'ring', 'Perlenring', 15, { str: 2, int: 2, dex: 2, crit: 1 }, { c: '#ffe8f0' }, 1500, { desc: SETD });
// Frostzitadelle: Ewiger Frost
A('eiskrone', 'head', 'Eiskrone', 26, { def: 26, hp: 120, str: 3, int: 3 }, { h: 'icecrown', c: '#d8f2ff', c2: '#5fb0ff' }, 7000, { desc: SETD });
A('frostpanzer', 'body', 'Frostpanzer', 26, { def: 58, hp: 200, vit: 4 }, { cut: 'frost', s: 'jacket', c: '#e4f4ff', c2: '#3f7fd0', deco: 'frost' }, 8000, { desc: SETD });
A('froststiefel', 'feet', 'Froststiefel', 26, { def: 21, dex: 4, hp: 40 }, { cut: 'frost', c: '#cfe6f7', c2: '#3f7fd0' }, 6000, { desc: SETD });
A('frostsiegel', 'ring', 'Frostsiegel', 26, { str: 5, vit: 5, dex: 5, int: 5, crit: 2 }, { c: '#8fd8ff' }, 7000, { desc: SETD });

// ---------- Legendäre Unikate (nur von seltenen Monstern, Champions und Bossen) ----------
function L(id, slot, name, lvl, stats, look, fx, extra = {}) {
  I[id] = { id, name, slot, lvl, stats, look: slot === 'weapon' ? { ...look } : look, fx, uniq: true, price: lvl * 300, ...extra };
  if (slot === 'weapon') I[id].wtype = look.w;
}
L('koenigsflaum', 'head', 'Krone des Flauschkönigs', 4, { def: 4, hp: 50, crit: 3 }, { h: 'crown', c: '#ffe38a', c2: '#ff8fb1' }, { ls: 3 }, { lore: 'Weich wie eine Wolke, eitel wie ein König.' });
L('borkenherz', 'body', 'Borkenherz', 8, { def: 18, hp: 70, vit: 3 }, { s: 'leather', c: '#6b4a2a', c2: '#7cc95a', cape: '#3d6b2a', deco: 'sporen' }, { thorns: 25 }, { lore: 'Die Rinde der Alten Borke. Wer zuschlägt, splittert.' });
L('graufang', 'weapon', 'Graufangs Biss', 11, { atk: 34, crit: 4 }, { w: 'sword', st: 'fang', c: '#cfd6e0', c2: '#4a4a5a', glow: '#bfe0ff', size: 1.1 }, { rush: 8, exec: 20 }, { cls: VAGABUND, lore: 'Ein Reißzahn, so lang wie ein Unterarm.' });
L('fuerstenring', 'ring', 'Ring des Kieselfürsten', 13, { str: 3, dex: 3, critdmg: 25 }, { c: '#ff7a4a' }, { boom: 30 }, { lore: 'Funkt, wenn man ihn gegen Stein schlägt. Und gegen Köpfe.' });
L('morchelhut', 'head', 'Morchels Kronhut', 14, { def: 14, hp: 90, str: 3, int: 3 }, { h: 'mushroom', c: '#d94848', c2: '#ffe066' }, { ls: 4, rush: 6 }, { lore: 'Riecht nach Waldboden und Macht.' });
L('irrlichtstab', 'weapon', 'Irrlichtstab', 19, { matk: 86, mp: 80, int: 4 }, { w: 'staff', st: 'wisp', c: '#7fe0d0', c2: '#e9fffb', glow: '#9fffe8' }, { mana: 3, chain: 15 }, { cls: ['magier'], lore: 'Die Irrlichtmutter lebt darin weiter.' });
L('wolkenreisser', 'weapon', 'Wolkenreißer', 20, { atk: 76, dex: 6 }, { w: 'bow', st: 'cloud', c: '#e8f4ff', c2: '#5ab4ff', glow: '#bfe8ff' }, { chain: 20, rush: 6 }, { cls: ['waldlaeufer'], lore: 'Jeder Schuss zerreißt den Himmel.' });
L('morgenroete', 'weapon', 'Morgenröte', 20, { matk: 80, heal: 40 }, { w: 'scepter', st: 'dawn', c: '#af6526', c2: '#b31335', glow: '#ff926b' }, { ls: 3, mana: 3 }, { cls: ['priester'], lore: 'Leuchtet auch in der tiefsten Gruft.' });
L('varkhklinge', 'weapon', 'Varkhs Seelenklinge', 23, { atk: 94, crit: 8 }, { w: 'sword', st: 'soul', c: '#c08cff', c2: '#3a1f5a', glow: '#d39bff', size: 1.0 }, { ls: 6, boom: 35 }, { cls: KRIEGER, lore: 'Der Knochenkönig wollte sie nie hergeben.' });
L('wurzelspalter', 'weapon', 'Wurzelspalter', 15, { atk: 42, str: 4 }, { w: 'sword', st: 'axe', c: '#8a1a1a', c2: '#ffd26b', glow: '#ff8a4a', size: 1.25 }, { boom: 30, rush: 6 }, { cls: KRIEGER, lore: 'Morchels Axt. Spaltet Wurzeln, Panzer und Ausreden.' });
L('blutmondsense', 'weapon', 'Blutmond-Sense', 23, { atk: 84, crit: 6, critdmg: 12 }, { w: 'sword', st: 'scythe', c: '#7a0e1a', c2: '#ff3a4a', glow: '#ff4a5a', size: 1.3 }, { ls: 5, exec: 25 }, { cls: KRIEGER, lore: 'Varkhs zweite Waffe. Mäht Knochen wie Weizen.' });
L('kettenschaedel', 'weapon', 'Kettenschädel', 24, { atk: 78, aspd: 6, crit: 4 }, { w: 'knuckle', st: 'kskull', c: '#ffeadc', c2: '#382c42', glow: '#ff472c' }, { ls: 4, exec: 20 }, { cls: FAUST, lore: 'Varkhs Ketten rasseln bei jedem Schlag.' });
L('golemfaust', 'weapon', 'Golemfaust', 24, { atk: 106, hp: 120 }, { w: 'club', st: 'golem', c: '#8d8a80', c2: '#6fd3ff', glow: '#6fd3ff' }, { boom: 50, exec: 25 }, { cls: KRIEGER, lore: 'Herausgebrochen aus dem Uralten Golem. Schwer. Sehr schwer.' });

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
export const BONUS_POOL = ['str', 'vit', 'dex', 'int', 'hp', 'mp', 'crit', 'def', 'aspd', 'critdmg', 'atk', 'matk'];

// Waffen brauchen immer eine ausdrückliche Freigabe. Ungebundene Rüstung bleibt universell.
export function fitsClass(def, cls) {
  return !!def && (def.cls ? def.cls.includes(cls) : def.slot !== 'weapon');
}

export function canUseItem(def, char) {
  return fitsClass(def, char.cls) && (def.lvl || 1) <= char.level;
}
