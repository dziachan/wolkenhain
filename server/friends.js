// Freundesliste und private Nachrichten (Messenger).
// Freunde werden per Anfrage hinzugefügt (beide müssen online sein), die Liste steht im Spielstand (c.friends).
// Nachrichten an Freunde, die gerade offline sind, werden zugestellt, sobald sie sich einloggen (solange der Server läuft).
import { account, blocked, ignores } from './social.js';
import { G } from './game.js';
import { ZONES, zoneAt } from '../shared/maps.js';

const requests = new Map();   // fid -> { from: Player, to: Player, at }
const mail = new Map();       // name (klein) -> [{ from, msg, ts }]
let nextFid = 1;
const MAX_FRIENDS = 50;

const lc = (s) => String(s || '').toLowerCase();
const list = (p) => (p.c.friends ||= []);
const isFriend = (p, name) => list(p).some((n) => lc(n) === lc(name));

function info(name) {
  const o = G.byName.get(lc(name));
  if (!o) return { name, on: 0 };
  const where = o.inst?.dungeon ? o.inst.dungeon.def?.name || 'Dungeon' : ZONES[zoneAt(o.x, o.z)]?.name || 'Wildnis';
  return { name: o.name, on: 1, lvl: o.c.level, cls: o.c.cls, zone: where };
}

export function sendList(p) {
  const l = list(p).map(name => {
    const other = G.byName.get(lc(name));
    return other && blocked(p, other) ? { name, on: 0 } : info(name);
  });
  const key = JSON.stringify(l);
  if (key === p.friendKey) return;
  p.friendKey = key;
  p.send({ t: 'friends', list: l });
}

function notifyFriendsOf(p, text) {
  for (const o of G.players.values()) {
    if (o === p || !isFriend(o, p.name) || blocked(p, o)) continue;
    sendList(o);
    if (text) o.send({ t: 'note', msg: text, kind: 'friend' });
  }
}

export function onLogin(p) {
  p.friendKey = null;
  sendList(p);
  notifyFriendsOf(p, `🟢 ${p.name} ist jetzt online.`);
  const box = mail.get(lc(p.name));
  if (box) { for (const m of box) if (!ignores(p, m.key) && isFriend(p, m.from)) p.send({ t: 'pm', from: m.from, msg: m.msg, ts: m.ts, late: 1 }); mail.delete(lc(p.name)); }
}

export function onLogout(p) {
  notifyFriendsOf(p, null);
  for (const [fid, r] of requests) if (r.from === p || r.to === p) requests.delete(fid);
}

// regelmäßig: Stufe/Ort der Freunde aktuell halten (es wird nur bei Änderungen gesendet)
export function tick() {
  for (const p of G.players.values()) if (p.c.friends?.length) sendList(p);
}

export function action(p, m) {
  switch (m.a) {
    case 'add': {
      const o = G.byName.get(lc(m.name));
      if (!o || blocked(p, o)) return p.send({ t: 'err', msg: `${m.name || 'Der Spieler'} ist nicht online.` });
      if (o === p) return p.send({ t: 'err', msg: 'Dich selbst kannst du nicht hinzufügen.' });
      if (isFriend(p, o.name)) return p.send({ t: 'err', msg: `${o.name} ist schon in deiner Freundesliste.` });
      if (list(p).length >= MAX_FRIENDS) return p.send({ t: 'err', msg: 'Deine Freundesliste ist voll.' });
      const fid = nextFid++;
      requests.set(fid, { from: p, to: o, at: G.now });
      o.send({ t: 'freq', from: p.name, fid });
      p.send({ t: 'note', msg: `Freundschaftsanfrage an ${o.name} gesendet.`, kind: 'friend' });
      return;
    }
    case 'accept': case 'decline': {
      const r = requests.get(m.fid | 0);
      if (!r || r.to !== p) return;
      requests.delete(m.fid | 0);
      if (blocked(p, r.from)) return;
      if (m.a === 'decline') { r.from.send({ t: 'note', msg: `${p.name} hat deine Freundschaftsanfrage abgelehnt.`, kind: 'friend' }); return; }
      if (!G.players.has(r.from.id)) return p.send({ t: 'err', msg: 'Der Spieler ist nicht mehr online.' });
      if (list(p).length >= MAX_FRIENDS || list(r.from).length >= MAX_FRIENDS) return;
      if (!isFriend(p, r.from.name)) list(p).push(r.from.name);
      if (!isFriend(r.from, p.name)) list(r.from).push(p.name);
      p.dirtyMe = r.from.dirtyMe = true;
      sendList(p); sendList(r.from);
      p.send({ t: 'note', msg: `${r.from.name} ist jetzt dein Freund!`, kind: 'friend' });
      r.from.send({ t: 'note', msg: `${p.name} ist jetzt dein Freund!`, kind: 'friend' });
      return;
    }
    case 'remove': {
      p.c.friends = list(p).filter((n) => lc(n) !== lc(m.name));
      const o = G.byName.get(lc(m.name));
      if (o) { o.c.friends = list(o).filter((n) => lc(n) !== lc(p.name)); sendList(o); }
      sendList(p);
      return;
    }
    case 'list': p.friendKey = null; sendList(p); return;
  }
}

// Private Nachricht an einen Freund
export function pm(p, m) {
  const msg = String(m.msg || '').trim().slice(0, 300);
  if (!msg || !m.to) return;
  if (!isFriend(p, m.to)) return p.send({ t: 'err', msg: 'Nachrichten gehen nur an Freunde.' });
  const ts = Date.now();
  const o = G.byName.get(lc(m.to));
  const name = list(p).find((n) => lc(n) === lc(m.to));
  if (o && (blocked(p, o) || !isFriend(o, p.name))) return p.send({ t: 'err', msg: 'Nicht erreichbar.' });
  if (o) o.send({ t: 'pm', from: p.name, msg, ts });
  else {
    const box = mail.get(lc(name)) || [];
    box.push({ key: account(p), from: p.name, msg, ts });
    mail.set(lc(name), box.slice(-30));
  }
  p.send({ t: 'pm', to: name, msg, ts, self: 1, off: o ? 0 : 1 });
}
