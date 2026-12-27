// Nur den eingegebenen Charakternamen zurückschicken. Kontonamen anderer Spieler bleiben privat.
import { G, sysMsg } from './game.js';
import { validName } from './account.js';
import { allow } from './guard.js';

const lc = name => name.toLowerCase();
export const account = p => lc(p.acc?.name || p.name);
export const ignores = (p, key) => p.acc?.blocked?.some(b => b.key === key);
export const blocked = (a, b) => ignores(a, account(b)) || ignores(b, account(a));

export function safety(p, m) {
  const name = typeof m.name === 'string' ? m.name.trim() : '';
  if (!validName(name)) return sysMsg(p, 'Bitte gib einen gültigen Charakternamen ein.');
  const list = p.acc.blocked ||= [];
  const match = list.find(b => lc(b.name) === lc(name));
  if (m.a === 'release') {
    if (!match) return sysMsg(p, 'Dieser Name steht nicht auf deiner Blockliste.');
    list.splice(list.indexOf(match), 1);
    sysMsg(p, name + ' ist wieder freigegeben.');
  } else {
    const target = G.byName.get(lc(name));
    const owner = target?.acc?.name || G.ownerOf?.(name);
    if (!owner || lc(owner) === account(p)) return sysMsg(p, 'Bitte wähle einen anderen Spieler.');
    if (m.a === 'report') {
      const reason = typeof m.reason === 'string' ? m.reason.trim().slice(0, 300) : '';
      if (!reason) return sysMsg(p, 'Bitte beschreibe den Vorfall.');
      if (!G.report) return sysMsg(p, 'Meldungen sind nur online möglich.');
      if (!allow(p, 'report')) return;
      try {
        G.report({ at: new Date().toISOString(), from: p.name, target: name, reason });
        sysMsg(p, 'Deine Meldung wurde zur Prüfung gespeichert.');
      } catch { sysMsg(p, 'Meldung konnte nicht gespeichert werden. Versuche es später erneut.'); }
      return;
    }
    if (m.a !== 'block') return;
    if (ignores(p, lc(owner))) return sysMsg(p, 'Bereits blockiert.');
    if (list.length >= 100) return sysMsg(p, 'Die Blockliste ist voll.');
    list.push({ name, key: lc(owner) });
    sysMsg(p, name + ' wurde blockiert. Die Sperre gilt für alle Charaktere beider Konten.');
  }
  G.save?.(p);
  p.send({ t: 'blocked', names: list.map(b => b.name) });
}
