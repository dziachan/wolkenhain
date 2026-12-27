// Handel zwischen zwei Spielern: Anfrage → beide legen Gegenstände und Gold hinein → beide bestätigen →
// der Server tauscht alles auf einmal (oder gar nichts). Jede Änderung hebt die Bestätigungen wieder auf.
import { G, sysMsg } from './game.js';
import { blocked } from './social.js';
import { ITEMS } from '../shared/data/items.js';
import { INVENTORY_SIZE } from '../shared/constants.js';

const MAX_ITEMS = 8, RANGE = 15;
const trades = new Map();   // Spieler-ID -> Handel
let revision = 0;
const pending = new Map();  // Ziel-ID -> { from, at }

const near = (a, b) => a.inst && a.inst === b.inst && Math.hypot(a.x - b.x, a.z - b.z) <= RANGE;
const other = (T, p) => (T.a === p ? T.b : T.a);
const side = (T, p) => (T.a === p ? T.sa : T.sb);

function send(T) {
  for (const p of [T.a, T.b]) {
    const me = side(T, p), them = side(T, other(T, p));
    p.send({ t: 'trade', revision: T.revision, partner: other(T, p).name,
      mine: { items: me.slots.map((s) => ({ slot: s, it: p.c.inv[s] })), gold: me.gold, ok: me.ok },
      theirs: { items: them.slots.map((s) => other(T, p).c.inv[s]).filter(Boolean), gold: them.gold, ok: them.ok } });
  }
}
function close(T, msg) {
  trades.delete(T.a.id); trades.delete(T.b.id);
  for (const p of [T.a, T.b]) p.send({ t: 'trade', closed: true, msg });
}

export function request(p, name) {
  const t = name && G.byName.get(String(name).toLowerCase());
  if (!t || blocked(p, t)) return sysMsg(p, 'Spieler nicht gefunden.');
  if (t === p) return sysMsg(p, 'Mit dir selbst handeln geht nicht.');
  if (trades.has(p.id) || trades.has(t.id)) return sysMsg(p, 'Einer von euch handelt gerade schon.');
  if (!near(p, t)) return sysMsg(p, `${t.name} ist zu weit weg zum Handeln.`);
  pending.set(t.id, { from: p.id, at: G.now });
  t.send({ t: 'treq', from: p.name, fid: p.id });
  sysMsg(p, `Handelsanfrage an ${t.name} gesendet.`);
}

export function accept(p, fid) {
  const pq = pending.get(p.id);
  pending.delete(p.id);
  const a = G.players.get(fid);
  if (!pq || pq.from !== fid || !a || blocked(p, a) || G.now - pq.at > 60000) return sysMsg(p, 'Die Handelsanfrage ist abgelaufen.');
  if (trades.has(p.id) || trades.has(a.id)) return sysMsg(p, 'Einer von euch handelt gerade schon.');
  if (!near(p, a)) return sysMsg(p, `${a.name} ist zu weit weg zum Handeln.`);
  const T = { revision: ++revision, a, b: p, sa: { slots: [], snap: [], gold: 0, ok: false }, sb: { slots: [], snap: [], gold: 0, ok: false } };
  trades.set(a.id, T); trades.set(p.id, T);
  send(T);
}

export function decline(p, fid) {
  if (pending.get(p.id)?.from !== fid) return;
  pending.delete(p.id);
  const a = G.players.get(fid);
  if (a && !blocked(a, p)) sysMsg(a, `${p.name} möchte gerade nicht handeln.`);
}

export function cancel(p, why) {
  const T = trades.get(p.id);
  if (T) close(T, why || `${p.name} hat den Handel abgebrochen.`);
}

export function action(p, m) {
  if (m.a === 'req') return request(p, m.name);
  if (m.a === 'accept') return accept(p, m.fid);
  if (m.a === 'decline') return decline(p, m.fid);
  const T = trades.get(p.id);
  if (!T) return;
  if (blocked(T.a, T.b)) return cancel(p);
  if (m.a === 'cancel') return cancel(p);
  const S = side(T, p);
  if (m.a === 'ok') {
    if (m.revision !== T.revision) {
      sysMsg(p, 'Das Angebot hat sich geändert. Prüfe es bitte erneut.');
      return send(T);
    }
    S.ok = true;
    if (T.sa.ok && T.sb.ok) return execute(T);
    return send(T);
  }
  if (m.a === 'add') {
    const s = m.slot | 0, it = p.c.inv[s];
    if (s < 0 || s >= INVENTORY_SIZE || !it || S.slots.includes(s) || S.slots.length >= MAX_ITEMS) return;
    S.slots.push(s); S.snap.push(JSON.stringify(it));
  } else if (m.a === 'rm') {
    const i = S.slots.indexOf(m.slot | 0);
    if (i < 0) return;
    S.slots.splice(i, 1); S.snap.splice(i, 1);
  } else if (m.a === 'gold') {
    if (!Number.isSafeInteger(m.n)) return;
    S.gold = Math.max(0, Math.min(p.c.gold || 0, Math.floor(+m.n || 0)));
  } else return;
  T.revision = ++revision;
  T.sa.ok = T.sb.ok = false;   // jede Änderung muss neu bestätigt werden
  send(T);
}

// Alles prüfen, dann in einem Schritt tauschen
function execute(T) {
  const { a, b, sa, sb } = T;
  if (!near(a, b)) return close(T, 'Handel abgebrochen: ihr seid zu weit auseinander.');
  for (const [p, S] of [[a, sa], [b, sb]]) {
    if (S.slots.some((s, i) => JSON.stringify(p.c.inv[s]) !== S.snap[i])) return close(T, `Handel abgebrochen: ${p.name}s Angebot hat sich verändert.`);
    if ((p.c.gold || 0) < S.gold) return close(T, `Handel abgebrochen: ${p.name} hat nicht genug Gold.`);
  }
  const takeA = sa.slots.map((s) => a.c.inv[s]), takeB = sb.slots.map((s) => b.c.inv[s]);
  const freeAfter = (p, S, incoming) => p.c.inv.filter((x) => !x).length + S.slots.length - incoming.length;
  if (freeAfter(a, sa, takeB) < 0) return close(T, `Handel abgebrochen: ${a.name} hat nicht genug Platz im Inventar.`);
  if (freeAfter(b, sb, takeA) < 0) return close(T, `Handel abgebrochen: ${b.name} hat nicht genug Platz im Inventar.`);
  for (const s of sa.slots) a.c.inv[s] = null;
  for (const s of sb.slots) b.c.inv[s] = null;
  const put = (p, items) => { for (const it of items) { const i = p.c.inv.indexOf(null); p.c.inv[i] = it; if (p.c.found) p.c.found[it.id] = 1; } };
  put(a, takeB); put(b, takeA);
  a.c.gold = (a.c.gold || 0) - sa.gold + sb.gold;
  b.c.gold = (b.c.gold || 0) - sb.gold + sa.gold;
  a.dirtyMe = b.dirtyMe = true;
  const list = (items, gold) => [...items.map((it) => (ITEMS[it.id]?.name || it.id) + (it.n > 1 ? ' ×' + it.n : '') + (it.u ? ' +' + it.u : '')), ...(gold ? [gold + ' Gold'] : [])].join(', ') || 'nichts';
  close(T, null);
  sysMsg(a, `🤝 Handel abgeschlossen! Erhalten: ${list(takeB, sb.gold)}.`);
  sysMsg(b, `🤝 Handel abgeschlossen! Erhalten: ${list(takeA, sa.gold)}.`);
  if (G.save) { G.save(a); G.save(b); }
}
