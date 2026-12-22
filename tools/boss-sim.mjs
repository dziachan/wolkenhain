// Schnelle Simulation der Endbosskämpfe ohne Browser und ohne echte Wartezeit:
// zwei Spieler (werden ständig geheilt), der Boss verliert gleichmäßig Leben, damit alle Phasen kommen.
// Prüft, dass jede Mechanik ohne Fehler auslöst, das Tor sich schließt und nach dem Sieg wieder öffnet.
// Aufruf: node tools/boss-sim.mjs [dungeon …]
import assert from 'node:assert/strict';
let NOW = Date.now();
Date.now = () => NOW;
const { G } = await import('../server/game.js');
G.dev = true;
const { createCore } = await import('../server/core.js');
const { DUNGEONS } = await import('../shared/maps.js');
const errors = [];
const origErr = console.error;
console.error = (...a) => { errors.push(a.map(String).join(' ')); origErr(...a); };
const accounts = new Map();
const core = createCore({
  loadAccount: (n) => structuredClone(accounts.get(n.toLowerCase())),
  createAccount: (name, pass) => ({ name, pass, char: null }),
  checkPass: (a, p) => a.pass === p,
  saveAccount: (a) => accounts.set(a.name.toLowerCase(), structuredClone(a)),
}, { log() {} });
function connect(name) {
  const events = [];
  const sock = { readyState: 1, send: (d) => events.push(JSON.parse(d)) };
  const send = (m) => core.message(sock, JSON.stringify(m));
  send({ t: 'auth', name, pass: 'test123' });
  send({ t: 'create', look: {} });
  return { sock, events, send, chat: (msg) => send({ t: 'chat', msg }) };
}
const step = (ms) => { for (let t = 0; t < ms; t += 50) { NOW += 50; core.tick(); } };

const list = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DUNGEONS);
for (const id of list) {
  const D = DUNGEONS[id];
  const [bossId, bx, bz] = D.packs.at(-1)[0];
  const a = connect('Sim' + id.slice(0, 5) + 'a'), b = connect('Sim' + id.slice(0, 5) + 'b');
  for (const x of [a, b]) x.chat('/level ' + (D.minLevel + 3));
  a.send({ t: 'party', a: 'invite', name: 'Sim' + id.slice(0, 5) + 'b' });
  const inv = b.events.filter((e) => e.t === 'pinv').pop();
  if (inv) b.send({ t: 'party', a: 'accept', fid: inv.fid });
  a.chat('/dungeon ' + id); b.chat('/dungeon ' + id);
  const pa = a.sock.player, pb = b.sock.player;
  if (!pa) { console.log(a.events.slice(0, 4)); process.exit(1); }
  const inst = pa.inst;
  assert.equal(pb.inst, inst, id + ': beide in derselben Instanz');
  // alle Gruppen außer dem Boss sofort besiegen → Tore offen
  for (const m of inst.mobs.values()) if (m.def.id !== bossId) { m.hp = 0; m.dead = true; inst.onMobKilled?.(m, pa); }
  inst.updateDoors();
  assert.ok(!inst.map.doorOpen.has(0), id + ': beide Schalter fehlen');
  [pa.x,pa.z]=inst.map.trial.pads[0];
  step(250);
  assert.ok(!inst.map.doorOpen.has(0), id + ': ein Schalter reicht nicht');
  [pb.x,pb.z]=inst.map.trial.pads[1];
  step(250);
  const allOpen = inst.map.doors.every((_, i) => inst.map.doorOpen.has(i));
  assert.ok(allOpen, id + ': alle Tore offen, nachdem die Gruppen besiegt sind');
  for (const [p, dx] of [[pa, -1.2], [pb, 1.2]]) { p.x = bx + dx; p.z = bz + 2.2; }
  const boss = [...inst.mobs.values()].find((m) => m.def.id === bossId);
  for (const p of [pa, pb]) { p.s.maxHp = 1e9; p.hp = 1e9; }
  for (const x of [a, b]) x.send({ t: 'atk', id: boss.id });
  step(2000);
  const sealed = inst.map.doors.filter((d) => d.seal).every((d) => !inst.map.doorOpen.has(inst.map.doors.indexOf(d)));
  assert.ok(sealed, id + ': Bossraum ist während des Kampfes verschlossen');
  const kinds = new Set();
  let shield = false, deaths = 0;
  // 4 Minuten Kampf: Boss verliert gleichmäßig Leben, Spieler werden geheilt
  for (let s = 0; s < 240 && !boss.dead; s++) {
    step(1000);
    for (const p of [pa, pb]) { if (p.dead) deaths++; p.s.maxHp = 1e9; p.hp = 1e9; p.x = bx + (p === pa ? -1.2 : 1.2); p.z = bz + 2.2; }
    if (boss.shields?.some((c) => !c.dead)) { shield = true; if (s % 6 === 5) for (const c of boss.shields) { c.hp = 0; c.dead = true; inst.onMobKilled?.(c, pa); } }
    else boss.hp = Math.max(1, boss.hp - boss.maxHp * 0.0042);
    if (process.env.DBG && s % 5 === 0) console.log(s, Math.round(boss.hp), boss.maxHp, boss.dead, boss.threat.size, pa.hp, pa.dead);
  }
  for (const e of a.events) if (e.t === 'tele') kinds.add(e.sh);
  const shouts = [...new Set(a.events.filter((e) => e.t === 'shout').map((e) => e.msg))];
  const enr = a.events.find((e) => e.t === 'bossinfo' && e.left > 0);
  // Sieg
  a.chat('/toeten');
  pa.target = boss.id; a.chat('/toeten');
  step(4000);   // Zeitlupe, dann fällt die Truhe
  const reopened = inst.map.doors.every((_, i) => inst.map.doorOpen.has(i));
  console.log(`${D.name}: Markierungen ${[...kinds].join(',')} · Schildphase ${shield ? 'ja' : 'nein'} · Raserei-Anzeige ${enr ? Math.round(enr.left / 1000) + ' s' : 'fehlt'} · Boss-LP am Ende ${Math.round(boss.hp / boss.maxHp * 100)} % · Tore nach Sieg ${reopened ? 'offen' : 'ZU'} · Truhe ${inst.chests.size}`);
  console.log('   Rufe: ' + shouts.join(' | '));
  for (const k of ['soak', 'mark', 'stack']) if (!['wurzelhoehle'].includes(id) || k !== 'stack') assert.ok(kinds.has(k) || (id === 'wurzelhoehle' && k === 'stack'), `${id}: Mechanik ${k} kam nicht`);
  assert.ok(shield, id + ': Schildphase kam nicht');
  assert.ok(enr, id + ': Raserei-Anzeige fehlt');
  assert.ok(boss.dead && reopened, id + ': nach dem Sieg sind die Tore nicht offen');
  assert.ok(inst.chests.size > 0, id + ': keine Truhe');
  assert.ok(a.events.some((e) => e.t === 'boss' && e.ev === 'intro') && a.events.some((e) => e.t === 'boss' && e.ev === 'phase'), id + ': Vorstellung oder zweite Phase fehlt');
  const rooms = a.events.filter((e) => e.t === 'room');
  assert.ok(rooms[0]?.k && rooms.at(-1).k === null, id + ': Raum verwandelt sich nicht oder bleibt nach dem Sieg');
  console.log(`   Raum: ${rooms[0].k}, ${rooms.length - 1} Wechsel`);
  core.close(a.sock); core.close(b.sock);
}
assert.equal(errors.length, 0, 'Fehler im Server: ' + errors.slice(0, 3).join(' / '));
console.log('Bosskämpfe ohne Fehler durchgespielt.');
process.exit(0);
