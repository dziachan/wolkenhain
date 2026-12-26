// Prüft die Registrierung im Spielkern mit getrenntem Testspeicher ohne Live-Verbindung.
import assert from 'node:assert/strict';
import { createCore } from '../server/core.js';

const accounts = new Map();
const key = name => name.toLowerCase();
const core = createCore({
  loadAccount: name => structuredClone(accounts.get(key(name))),
  createAccount: (name, pass) => ({ name, pass, char: null }),
  checkPass: (acc, pass) => acc.pass === pass,
  saveAccount: acc => accounts.set(key(acc.name), structuredClone(acc)),
}, { log() {} });

function connect(name, pass) {
  const events = [];
  const sock = { readyState: 1, send: data => events.push(JSON.parse(data)) };
  const send = msg => core.message(sock, JSON.stringify(msg));
  send({ t: 'auth', name, pass });
  return { events, create: () => send({ t: 'create', look: {} }), close: () => core.close(sock) };
}

const cancelled = connect('Nova', 'entwurf');
assert.equal(cancelled.events[0].t, 'needchar');
cancelled.close();
assert.equal(accounts.size, 0);
const first = connect('Nova', 'neu');
const second = connect('NOVA', 'anderes');
assert.equal(first.events[0].t, 'needchar');
assert.equal(second.events[0].t, 'needchar');
assert.equal(accounts.size, 0);
first.create();
assert.equal(accounts.size, 1);
assert.equal(accounts.get('nova').char.level, 1);
first.close();
second.create();
assert.equal(second.events.at(-1).t, 'autherr');
assert.equal(connect('Nova', 'entwurf').events[0].t, 'autherr');
const login = connect('Nova', 'neu');
assert.equal(login.events[0].t, 'ready');
login.close();
console.log('Abbruch, gleichzeitige Namenswahl, Speicherung und Wiederanmeldung bestanden.');

// ---------------------------------------------------------------- Mehrere Charaktere je Konto
const { G } = await import('../server/game.js');
const { accNames, MAX_CHARS, allChars } = await import('../server/chars.js');
const saves = new Map();
const store2 = {
  loadAccount: n => structuredClone(saves.get(key(n))),
  ownerOf: n => [...saves.values()].find(a => accNames(a).some(x => key(x) === key(n)))?.name || null,
  createAccount: (name, pass) => ({ name, pass, char: null }),
  checkPass: (acc, pass) => acc.pass === pass,
  saveAccount: acc => saves.set(key(acc.name), structuredClone(acc)),
};
const core2 = createCore(store2, { log() {} });
function open() {
  const events = [], sock = { readyState: 1, send: d => events.push(JSON.parse(d)) };
  return { events, sock, send: m => { core2.message(sock, JSON.stringify(m)); return events.at(-1); }, saw: t => events.findLast(e => e.t === t), close: () => core2.close(sock) };
}
const login2 = (name, pass = 'geheim') => { const s = open(); s.send({ t: 'auth', name, pass, sel: 1 }); return s; };

// Alter Spielstand: nur acc.char, kein alts
let s = open(); s.send({ t: 'auth', name: 'Alt', pass: 'geheim' }); s.send({ t: 'create', look: {} });
s.sock.player.c.gold = 777; s.sock.player.c.level = 22; s.close();
assert.equal(saves.get('alt').char.look.hs, 6);
saves.get('alt').char.look.hs = 3;  // Alter Spielstand mit Zöpfen
delete saves.get('alt').char.born; assert.equal(saves.get('alt').alts?.length || 0, 0);
s = login2('Alt');
assert.equal(s.events[0].t, 'chars'); assert.equal(s.events[0].list.length, 1);
assert.equal(s.events[0].list[0].name, 'Alt'); assert.equal(s.events[0].list[0].lvl, 22); assert.equal(s.events[0].list[0].look.hs, 6);

// Der Editor darf nur die Darstellung der eigenen Figur ändern.
const original = structuredClone(saves.get('alt').char);
const palette = s.events[0].opts.HAIR;
assert.equal(new Set(palette).size, 20);
for (const hc of palette) {
  const change = s.send({ t: 'appearance', name: 'Alt', look: { g: 'm', hs: 2, hc, gold: 0, weapon: 'fremd' } });
  assert.equal(change.list[0].look.hc, hc);
  assert.equal(change.list[0].look.hs, 6);
}
const saved = saves.get('alt').char;
assert.deepEqual(saved.look, { ...original.look, g: 'm', hs: 6, hc: palette.at(-1) });
assert.deepEqual({ ...saved, look: original.look }, original);
assert.equal(s.send({ t: 'appearance', name: 'Fremd', look: {} }).t, 'charerr');

// Zweite Figur mit eigenem Namen und eigenem Besitz
assert.equal(s.send({ t: 'create', name: 'x', look: {} }).t, 'charerr');
assert.equal(s.send({ t: 'create', name: 'ALT', look: {} }).t, 'charerr');
s.send({ t: 'create', name: 'Zweit', look: {} });
assert.equal(s.sock.player.name, 'Zweit'); assert.equal(s.sock.player.c.level, 1);
s.sock.player.c.gold = 5;
// Während eine Figur spielt, ist das Konto für andere Fenster gesperrt
assert.equal(login2('Alt').events[0].t, 'autherr'); assert.equal(login2('Zweit').events[0].t, 'autherr');
s.send({ t: 'tochars' });
const ticket = s.saw('ticket').id;
assert.equal(s.sock.player, null); assert.equal(G.byName.has('zweit'), false);
assert.deepEqual(allChars(saves.get('alt')).map(c => [c.name, c.gold]), [['Zweit', 5], ['Alt', 777]]);

// Fahrkarte gilt genau einmal, auch der Name der zweiten Figur öffnet das Konto
s = open(); assert.equal(s.send({ t: 'auth', ticket, sel: 1 }).t, 'chars');
assert.equal(open().send({ t: 'auth', ticket, sel: 1 }).t, 'autherr');
assert.equal(open().send({ t: 'auth', ticket: 'falsch', sel: 1 }).t, 'autherr');
assert.equal(login2('Zweit').events[0].list.length, 2);
assert.equal(login2('Zweit', 'fremd').events[0].msg, 'Falsches Passwort.');
assert.deepEqual(s.events[0].list.map(c => [c.name, c.last]), [['Alt', false], ['Zweit', true]]);

// Ein altes Auswahlfenster darf neueren Fortschritt nicht zurückdrehen
const stale = login2('Alt'), stale2 = login2('Alt');
s.send({ t: 'play', name: 'Alt' }); assert.equal(s.sock.player.c.gold, 777);
assert.equal(stale.send({ t: 'appearance', name: 'Alt', look: {} }).t, 'charerr');
assert.equal(stale.send({ t: 'play', name: 'Zweit' }).t, 'charerr');
assert.equal(stale.send({ t: 'delchar', name: 'Zweit', confirm: 'Zweit' }).t, 'charerr');
assert.equal(stale.send({ t: 'create', name: 'Dritt', look: {} }).t, 'charerr');
s.sock.player.c.gold = 900; s.close();
stale2.send({ t: 'play', name: 'Alt' }); assert.equal(stale2.sock.player.c.gold, 900); stale2.close();

// Namen sind über alle Konten eindeutig, Fremdes ist unerreichbar
s = open(); s.send({ t: 'auth', name: 'Anders', pass: 'pw1', sel: 1 });
assert.equal(s.send({ t: 'create', name: 'zweit', look: {} }).t, 'charerr');
assert.equal(s.send({ t: 'play', name: 'Alt' }).t, 'charerr'); assert.equal(saves.has('anders'), false);
s.send({ t: 'create', name: 'Neuling', look: {} }); assert.equal(s.sock.player.name, 'Neuling'); s.close();
s = login2('Anders', 'pw1'); assert.equal(s.send({ t: 'play', name: 'Alt' }).t, 'charerr'); assert.equal(s.send({ t: 'delchar', name: 'Alt', confirm: 'Alt' }).t, 'charerr');

// Löschen nur mit richtigem Namen, der Name bleibt beim Konto
s = login2('Alt');
assert.equal(s.send({ t: 'delchar', name: 'Zweit', confirm: 'falsch' }).t, 'charerr'); assert.equal(allChars(saves.get('alt')).length, 2);
assert.equal(s.send({ t: 'delchar', name: 'Zweit', confirm: 'zweit' }).list.length, 1);
assert.equal(login2('Anders', 'pw1').send({ t: 'create', name: 'Zweit', look: {} }).t, 'charerr');
s.send({ t: 'create', name: 'Zweit', look: {} }); assert.equal(s.sock.player.name, 'Zweit'); s.close();

// Obergrenze, und ein leeres Konto bleibt benutzbar
for (let i = allChars(saves.get('alt')).length; i < MAX_CHARS; i++) { s = login2('Alt'); s.send({ t: 'create', name: 'Figur' + 'abcdefgh'[i], look: {} }); s.close(); }
s = login2('Alt'); assert.equal(s.events[0].list.length, MAX_CHARS); assert.equal(s.send({ t: 'create', name: 'Zuviel', look: {} }).t, 'charerr');
for (const c of s.events[0].list) s.send({ t: 'delchar', name: c.name, confirm: c.name });
assert.equal(s.events.at(-1).list.length, 0); assert.equal(saves.get('alt').trash.length, 3);
s.send({ t: 'create', name: 'Alt', look: {} }); assert.equal(s.sock.player.name, 'Alt'); s.close();
console.log('Mehrere Charaktere: Anlegen, Wechseln, Löschen, Sperren und Namensschutz bestanden.');
