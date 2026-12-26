// Einzelspieler-Modus: Der komplette Spielserver läuft hier im Browser-Tab.
// Wird benutzt auf GitHub Pages (kein Node-Server dort) oder mit ?lokal in der Adresse.
// Spielstände liegen im localStorage dieses Browsers.
import { createCore } from '../server/core.js';
import { G } from '../server/game.js';
import { applyRestore } from '../server/restore.js';
import { accNames } from '../server/chars.js';

const KEY = (name) => 'wh-acc:' + name.toLowerCase();

// Einfacher Hash: nur damit das Passwort nicht im Klartext im Browser liegt.
// (Keine echte Sicherheit nötig: alles liegt ohnehin lokal.)
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

const store = {
  applyRestore,
  loadAccount(name) {
    try { return JSON.parse(localStorage.getItem(KEY(name))); } catch { return null; }
  },
  ownerOf(name) {
    for (const acc of Object.values(exportSaves())) if (acc && accNames(acc).some((n) => n.toLowerCase() === name.toLowerCase())) return acc.name;
    return null;
  },
  // Der Spielkern endet mit dem Neuladen der Seite, die Fahrkarte für den Charakterwechsel muss es überstehen.
  tickets: {
    set(id, v) { sessionStorage.setItem('wh-ticket:' + id, JSON.stringify(v)); },
    get(id) { return JSON.parse(sessionStorage.getItem('wh-ticket:' + id) || 'null'); },
    delete(id) { sessionStorage.removeItem('wh-ticket:' + id); },
  },
  saveAccount(acc) { localStorage.setItem(KEY(acc.name), JSON.stringify(acc)); },
  loadBoard() { try { return JSON.parse(localStorage.getItem('wh-local-board') || 'null'); } catch { return null; } },
  saveBoard(d) { localStorage.setItem('wh-local-board', JSON.stringify(d)); },
  createAccount(name, pass) { return { name, pass: hash(pass), created: Date.now(), char: null, local: true }; },
  checkPass(acc, pass) { return !acc.local || acc.pass === hash(pass); },
};

let core = null;

// Verbindet einen Net-Client mit dem lokalen Spielkern.
export function connectLocal(onMessage) {
  if (!core) {
    if (/[?&]dev\b/.test(location.search)) G.dev = true;
    core = createCore(store, { log: () => {} });
    core.start();
    const save = () => core.saveAll();
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  }
  const sock = {
    readyState: 1,
    send(s) { queueMicrotask(() => onMessage(s)); },
  };
  return {
    send(s) { queueMicrotask(() => core.message(sock, s)); },
    close() { core.close(sock); },
  };
}

// Spielstand-Export/Import (z. B. um ihn von der Arbeit nach Hause mitzunehmen).
export function exportSaves() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith('wh-acc:')) out[k] = JSON.parse(localStorage.getItem(k));
  }
  return out;
}
export function importSaves(obj) {
  let n = 0;
  for (const [k, v] of Object.entries(obj || {})) {
    if (k.startsWith('wh-acc:') && v && typeof v.name === 'string') { localStorage.setItem(k, JSON.stringify(v)); n++; }
  }
  return n;
}
