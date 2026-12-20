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
