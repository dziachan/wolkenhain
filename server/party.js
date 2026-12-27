// Gruppen (bis zu 5 Spieler): Einladen, Beitreten, Verlassen, Gruppen-Infos.
import { G, sysMsg, notice } from './game.js';
import { blocked } from './social.js';
import { PARTY_MAX } from '../shared/constants.js';

let NEXT_PARTY = 1;

export class Party {
  constructor(leader) {
    this.id = NEXT_PARTY++;
    this.leader = leader;
    this.members = [leader];
    this.dungeons = {};
    this.dirty = true;
    G.parties.set(this.id, this);
  }
}

export function partyInfo(party) {
  return {
    t: 'pty', id: party.id, leader: party.leader.id,
    m: party.members.map((m) => ({
      id: m.id, name: m.name, cls: m.c.cls, lvl: m.c.level,
      hp: Math.round(m.hp), mhp: m.s.maxHp, mp: Math.round(m.mp), mmp: m.s.maxMp,
      bear: m.bear?.inst ? [Math.round(m.bear.hp), m.bear.s.maxHp, m.bear.id] : undefined, map: m.inst ? m.inst.mapId : '', dead: m.dead ? 1 : 0,
      // für die große Karte: Ort, Blickrichtung und Instanz (zwei Gruppenmitglieder können in verschiedenen Dungeons derselben Art sein)
      x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10, f: Math.round((m.f || 0) * 100) / 100, iid: m.inst ? m.inst.id : 0,
    })),
  };
}

export function sendParty(party) {
  const msg = partyInfo(party);
  for (const m of party.members) m.send(msg);
  party.dirty = false;
}

export function invite(p, name) {
  const t = G.byName.get(String(name || '').toLowerCase());
  if (!t || blocked(p, t)) return sysMsg(p, `Spieler "${name}" ist nicht online.`);
  if (t === p) return sysMsg(p, 'Du kannst dich nicht selbst einladen.');
  if (t.party) return sysMsg(p, `${t.name} ist bereits in einer Gruppe.`);
  if (p.party && p.party.leader !== p) return sysMsg(p, 'Nur der Gruppenleiter kann einladen.');
  if (p.party && p.party.members.length >= PARTY_MAX) return sysMsg(p, 'Die Gruppe ist voll (max. 5).');
  t.invites = t.invites || new Map();
  t.invites.set(p.id, Date.now() + 60000);
  t.send({ t: 'pinv', from: p.name, fid: p.id });
  sysMsg(p, `Einladung an ${t.name} gesendet.`);
}

export function accept(p, fid) {
  const exp = p.invites?.get(fid);
  p.invites?.delete(fid);
  const leader = G.players.get(fid);
  if (!exp || exp < Date.now() || !leader || blocked(p, leader)) return sysMsg(p, 'Die Einladung ist abgelaufen.');
  if (p.party) return sysMsg(p, 'Du bist bereits in einer Gruppe.');
  let party = leader.party;
  if (!party) {
    party = new Party(leader);
    leader.party = party;
    leader.version++;
  }
  if (party.members.length >= PARTY_MAX) return sysMsg(p, 'Die Gruppe ist voll.');
  party.members.push(p);
  p.party = party;
  p.version++;
  for (const m of party.members) notice(m, `${p.name} ist der Gruppe beigetreten.`, 'party');
  sendParty(party);
}

export function decline(p, fid) {
  p.invites?.delete(fid);
  const leader = G.players.get(fid);
  if (leader) sysMsg(leader, `${p.name} hat die Einladung abgelehnt.`);
}

export function leave(p, kicked = false) {
  const party = p.party;
  if (!party) return;
  party.members = party.members.filter((m) => m !== p);
  p.party = null;
  p.version++;
  p.send({ t: 'pty', id: 0, m: [] });
  sysMsg(p, kicked ? 'Du wurdest aus der Gruppe entfernt.' : 'Du hast die Gruppe verlassen.');
  if (party.members.length <= 1) {
    for (const m of party.members) {
      m.party = null;
      m.version++;
      m.send({ t: 'pty', id: 0, m: [] });
      sysMsg(m, 'Die Gruppe wurde aufgelöst.');
    }
    G.parties.delete(party.id);
    return;
  }
  if (party.leader === p) party.leader = party.members[0];
  for (const m of party.members) sysMsg(m, `${p.name} hat die Gruppe verlassen.`);
  sendParty(party);
}

export function kick(p, name) {
  if (!p.party || p.party.leader !== p) return sysMsg(p, 'Nur der Gruppenleiter kann Mitglieder entfernen.');
  const t = p.party.members.find((m) => m.name.toLowerCase() === String(name).toLowerCase());
  if (!t || t === p) return;
  leave(t, true);
}

export function partyChat(p, msg) {
  if (!p.party) return sysMsg(p, 'Du bist in keiner Gruppe.');
  for (const m of p.party.members) if (!blocked(p, m)) m.send({ t: 'chat', ch: 'party', from: p.name, msg });
}
