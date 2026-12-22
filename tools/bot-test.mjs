// Integrationstest: zwei Bots loggen ein, kämpfen, bilden eine Gruppe, betreten einen Dungeon
// und besiegen den Boss. Aufruf: node tools/bot-test.mjs [port]   (Server mit DEV=1 starten!)
import { Bot } from './bot.mjs';

const PORT = process.argv[2] || 8091;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

function assert(cond, msg) {
  if (!cond) { console.error('✗ FEHLER:', msg); process.exitCode = 1; } else log('✓', msg);
}

const stamp = Date.now() % 100000;
const a = new Bot('TestA' + stamp, { port: PORT }), b = new Bot('TestB' + stamp, { port: PORT });
await a.connect();
await b.connect();
await sleep(500);
assert(a.me && a.me.lvl === 1, 'Bot A eingeloggt, Stufe 1');
assert([...a.ents.values()].some((e) => e.k === 'n'), 'NPCs sichtbar');
assert([...a.ents.values()].some((e) => e.id !== a.me && e.k === 'p' && e.name === b.name), 'Bot B für A sichtbar');

// Zu den Puscheln laufen und einen besiegen
await a.walkTo(160, 276, 1);
await sleep(400);
let mob = a.nearestMob((e) => e.mob === 'puschel');
assert(!!mob, 'Puschel in Sichtweite');
const xp0 = a.me.xp;
const won = await a.fight(mob);
await sleep(400);
assert(won, 'Puschel besiegt');
assert(a.me.xp > xp0 || a.me.lvl > 1, `Erfahrung erhalten (${xp0} → ${a.me.xp})`);
const hits = a.events.filter((e) => e.t === 'h' && e.s === a.events.find((x) => x.t === 'welcome').you);
assert(hits.length > 0, `Treffer-Ereignisse empfangen (${hits.length})`);

// Gruppe
a.send({ t: 'party', a: 'invite', name: b.name });
await sleep(300);
assert(!!b.lastInvite, 'Einladung bei B angekommen');
b.send({ t: 'party', a: 'accept', fid: b.lastInvite.fid });
await sleep(1300);
const pty = b.events.filter((e) => e.t === 'pty').pop();
assert(pty && pty.m.length === 2, 'Gruppe mit 2 Mitgliedern');

// Hochstufen (DEV) und Dungeon
for (const bot of [a, b]) { bot.chat('/level 14'); bot.chat('/item eisenschwert'); bot.chat('/item trank 20'); }
await sleep(400);
for (const bot of [a, b]) {
  const i = bot.me.inv.findIndex((s) => s && s.id === 'eisenschwert');
  if (i >= 0) bot.send({ t: 'equip', slot: i });
  for (const k of ['str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'str', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'vit', 'dex', 'dex', 'dex', 'dex', 'dex', 'dex']) bot.send({ t: 'stat', k });
}
await sleep(300);
assert(a.me.lvl === 14, 'Stufe 14 gesetzt');
// Portal ansprechen (Teleport per Kristall)
const crystal = [...a.ents.values()].find((e) => e.npc === 'kristall');
for (const bot of [a, b]) {
  await bot.walkTo(167, 250, 1); await bot.walkTo(167, 233, 1);   // am Brunnen vorbei
  for (let k = 0; k < 6; k++) { await bot.walkTo(160, 231, 0.5); if (Math.hypot(bot.x - 160, bot.z - 231) < 3) break; }
  const cr = [...bot.ents.values()].find((e) => e.npc === 'kristall');
  bot.send({ t: 'npcact', id: cr.id, a: 'tp', dest: 'wald' });
}
await sleep(600);
assert(Math.abs(a.x - 48) < 2 && Math.abs(a.z - 116) < 2, 'Teleport zum Flüsterwald');
for (const bot of [a, b]) {
  let portal;
  for (let k = 0; k < 40 && !portal; k++) { portal = [...bot.ents.values()].find((e) => e.npc === 'hoehlenportal'); if (!portal) await sleep(100); }
  await bot.walkTo(portal.x, portal.z + 1.5, 0.3);
  bot.send({ t: 'npcact', id: portal.id, a: 'enter' });
  await sleep(500);
}
assert(a.map === 'wurzelhoehle' && b.map === 'wurzelhoehle', 'Beide in der Wurzelhöhle');
const instA = a.events.filter((e) => e.t === 'welcome').pop(), instB = b.events.filter((e) => e.t === 'welcome').pop();
await sleep(400);
assert([...a.ents.values()].some((e) => e.k === 'p' && e.name === b.name), 'Gleiche Instanz (B sichtbar für A)');

// Durch den Dungeon kämpfen: alle Monster bis zum Boss
const order = [[39, 88], [37, 65]];
let kills = 0;
for (const [x, z] of order) {
  await Promise.all([a.walkTo(x, z, 4), b.walkTo(x, z, 4)]);
  for (let rep = 0; rep < 12; rep++) {
    const m1 = a.nearestMob((e) => Math.hypot(e.x - x, e.z - z) < 14);
    if (!m1) break;
    b.send({ t: 'atk', id: m1.id });
    const ok = await Promise.race([a.fight(m1, 45000), b.fight(m1, 45000)]);
    if (ok) kills++;
    for (const bot of [a, b]) {
      if (bot.vit && bot.vit[0] < bot.vit[2] * 0.5) bot.send({ t: 'use', id: 'trank' });
      if (bot.events.some((e) => e.t === 'dead' && !e.handled)) {
        for (const e of bot.events) if (e.t === 'dead') e.handled = true;
        bot.send({ t: 'respawn' });
        await sleep(300);
        bot.chat('/heal');
      }
    }
  }
}
// Zwei Leuchtpilze anzünden
for (const [x, z] of [[36, 86], [40, 64]]) { await a.walkTo(x, z, 0.5); await sleep(400); }
const lit = a.events.filter((e) => e.t === 'weg').pop()?.lit || [];
assert(lit.length >= 2, `Leuchtpilze brennen (${lit.length})`);
// Endboss gezielt angehen
for (const bot of [a, b]) { bot.chat('/level 22'); bot.chat('/heal'); }
await sleep(300);
for (const bot of [a, b]) bot.chat('/boss');
await sleep(800);
await sleep(500);
const boss = a.nearestMob((e) => e.mob === 'pilzkoenig');
log('   Boss gefunden:', !!boss);
if (boss) {
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const e = a.ents.get(boss.id);
    if (!e || e.dead || (e.st & 2)) break;
    await Promise.all([a.fight(boss, 20000), b.fight(boss, 20000)]);
  }
}
// Falls zwei Bots den Boss nicht schaffen (für 5er-Gruppen ausgelegt): Dev-Abschluss, um Truhe & Abschluss zu prüfen
a.chat('/heal');
if (boss && !a.ents.get(boss.id) && !a.dclear) { a.chat('/tp 31 20'); await sleep(800); }
const bossLeft = boss && a.ents.get(boss.id);
if (bossLeft && !bossLeft.dead && !(bossLeft.st & 2)) {
  log('   Boss nach 2,5 Min. bei', bossLeft.hp, 'LP — Dev-Abschluss per /toeten');
  a.send({ t: 'atk', id: boss.id });
  await sleep(200);
  a.chat('/toeten');
  await sleep(800);
}
log('   Kills im Dungeon:', kills, 'Tode:', a.deaths || 0, b.deaths || 0, 'Ausweichen:', a.dodges || 0, b.dodges || 0);
const clear = a.dclear;
const teles = a.teles || 0;
log('   Boss-Rufe:', [...(a.shouts || [])].join(' | '));
assert(teles > 0, `Boss-Telegraphs empfangen (${teles})`);
assert(!!clear, 'Dungeon abgeschlossen (Boss besiegt)');
await sleep(4000);   // erst Zeitlupe, dann fällt die Truhe
const chest = [...a.ents.values()].find((e) => e.k === 'c');
assert(!!chest, 'Schatztruhe erschienen');
if (chest) {
  await a.walkTo(chest.x, chest.z, 1);
  a.send({ t: 'npc', id: chest.id });
  await sleep(400);
  const loot = a.loot;
  assert(loot && loot.items.length > 0, `Truhenbeute: ${loot ? loot.items.map((i) => i.id + (i.r ? '(r' + i.r + ')' : '')).join(', ') + ', ' + loot.gold + ' Gold' : '-'}`);
}
a.ws.close(); b.ws.close();
await sleep(300);
log(process.exitCode ? '\nEinige Tests fehlgeschlagen.' : '\nAlle Tests bestanden.');
process.exit();
