// Ohne Live-Konten: node tools/xp-test.mjs
import assert from 'node:assert/strict';
import { newChar } from '../server/account.js';
import { createCore } from '../server/core.js';
import { Mob } from '../server/entities.js';
import { giveXp, killMob, paragonNeed } from '../server/combat.js';
import { invite, accept } from '../server/party.js';
import { mobXp, xpToNext } from '../shared/formulas.js';
import { MAX_LEVEL, PARTY_SHARE_RANGE } from '../shared/constants.js';

const saves = new Map();
const core = createCore({
  loadAccount: name => structuredClone(saves.get(name)),
  checkPass: () => true,
  saveAccount: acc => saves.set(acc.name, structuredClone(acc)),
}, { log() {} });

function login(name, level, xp = 0) {
  if (level) saves.set(name, { name, char: { ...newChar(name, {}), level, xp } });
  const events = [];
  const sock = { readyState: 1, send: data => events.push(JSON.parse(data)) };
  core.message(sock, JSON.stringify({ t: 'auth', name, pass: 'test' }));
  assert.ok(sock.player);
  return { sock, events, p: sock.player };
}

// Referenztempo aus der bisherigen 10-Stunden-Kurve (3813,5 Standardgegner).
// Reine Hochrechnung, tatsächliche Zeiten hängen von Kämpfen, Wegen und Quests ab.
const solo = login('Solo', 1);
const targets = { 5: 10, 10: 30, 15: 60, 20: 120, 25: 210, 30: 300 };
let kills = 0;
for (let l = 1; l < MAX_LEVEL; l++) {
  assert.ok(Number.isFinite(xpToNext(l)) && (!kills || xpToNext(l) > xpToNext(l - 1)));
  while (solo.p.level === l && kills < 3000) {
    giveXp(solo.p, mobXp(l));
    kills++;
  }
  assert.equal(solo.p.level, l + 1);
  if (targets[l + 1]) {
    const minutes = kills * 600 / 3813.5;
    console.log('Stufe', l + 1, '·', kills, 'Standardgegner · ca.', Math.round(minutes), 'Minuten');
    assert.ok(Math.abs(minutes / targets[l + 1] - 1) < 0.05);
  }
}
assert.equal(xpToNext(MAX_LEVEL), Infinity);
core.close(solo.sock);

// Laufende Spielstände dürfen beim Login keine EP verlieren oder doppelt erhalten.
const saved = login('ElaraTest', 14, xpToNext(14) + xpToNext(15) + 35);
assert.equal(saved.p.level, 16);
assert.equal(saved.p.c.xp, 35);
assert.ok(saved.events.some(e => e.t === 'note' && e.msg.includes('Klasse wählen')));
assert.ok(saved.events.some(e => e.t === 'note' && e.msg.includes('Talent')));
core.close(saved.sock);
const reloaded = login('ElaraTest');
assert.equal(reloaded.p.level, 16);
assert.equal(reloaded.p.c.xp, 35);
assert.ok(!reloaded.events.some(e => e.t === 'lvl'));
const cap = login('Gipfel', 29, xpToNext(29) + 75);
assert.equal(cap.p.level, MAX_LEVEL);
assert.equal(cap.p.c.xp, 0);
assert.equal(cap.p.c.pxp, 75);
giveXp(cap.p, paragonNeed(0) - 74);
assert.equal(cap.p.c.paragon, 1);
assert.equal(cap.p.c.pxp, 1);

// Echte Gruppen und Monsterbelohnungen. 300 EP sind durch 1 bis 5 teilbar.
const team = Array.from({ length: 5 }, (_, i) => login('Gruppe' + i, 20));
const leader = team[0].p;
function fight(expected, bonus) {
  const mob = new Mob('schattenwolf', leader.x, leader.z, leader.inst);
  mob.xp = 300;
  leader.multi = null;
  const before = team.map(({ p }) => p.c.xp);
  killMob(mob, leader);
  team.forEach(({ p, events }, i) => {
    assert.equal(p.c.xp - before[i], expected[i] || 0);
    if (!expected[i]) return;
    const gain = events.findLast(e => e.t === 'xp');
    assert.equal(gain.v, expected[i]);
    assert.equal(gain.partyExtra || 0, bonus);
  });
}
fight([300], 0);
for (let n = 2; n <= 5; n++) {
  const { p } = team[n - 1];
  invite(leader, p.name);
  accept(p, leader.id);
  const perPlayer = [0, 0, 195, 160, 143, 132][n];
  fight(Array(n).fill(perPlayer), perPlayer - 300 / n);
}
team[1].p.x = leader.x + PARTY_SHARE_RANGE;
team[1].p.z = leader.z;
team[2].p.dead = true;
team[3].p.x = leader.x + PARTY_SHARE_RANGE + 1;
team[4].p.inst = null;
fight([195, 195], 45);
team[1].p.dead = true;
fight([300], 0);
console.log('Spielstände, Klassenwechsel, Paragon und EP für 1–5 Spieler geprüft.');
