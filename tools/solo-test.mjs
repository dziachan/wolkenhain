// Balance-Test: Ein Bot spielt einen Dungeon allein wie ein echter Spieler (keine /heal-Cheats, nur Heiltränke),
// kämpft sich durch alle Monstergruppen bis zum Endboss.
// Aufruf: node tools/solo-test.mjs [port] [stufe] [dungeon]   (Server mit DEV=1 starten!)
import { Bot, sleep } from './bot.mjs';
import { getMap, DUNGEONS } from '../shared/maps.js';

const [PORT = 8091, LEVEL = 13, DUNGEON = 'wurzelhoehle'] = process.argv.slice(2);
const WEAPON = { wurzelhoehle: 'eisenschwert', gruft: 'eisenschwert' }[DUNGEON] || 'eisenschwert';
const LIMIT = 8 * 60 * 1000;

const bot = new Bot('Solo' + (Date.now() % 100000), { port: PORT, heal: 'potion' });
await bot.connect();
bot.chat('/level ' + LEVEL);
bot.chat('/item ' + WEAPON);
bot.chat('/item trank 25');
await sleep(500);
const wi = bot.me.inv.findIndex((s) => s && s.id === WEAPON);
if (wi >= 0) bot.send({ t: 'equip', slot: wi });
// Statuspunkte wie ein typischer Nahkämpfer: Stärke und Vitalität, etwas Geschick
const pts = bot.me.fsp || 0;
for (let k = 0; k < (bot.me.fkp || 0); k++) bot.send({ t: 'skup', k: 'v_hieb' });
for (let k = 0; k < pts; k++) bot.send({ t: 'stat', k: k % 5 < 2 ? 'str' : k % 5 < 4 ? 'vit' : 'dex' });
await sleep(300);
bot.chat('/dungeon ' + DUNGEON);
await sleep(800);
console.log(`Solo ${DUNGEON} auf Stufe ${bot.me.lvl}: ${bot.events.filter((e) => e.t === 'chat').pop()?.msg || ''}`);

const t0 = Date.now();
const packs = getMap(DUNGEON).packs;
const bossId = packs[packs.length - 1][0][0];
let kills = 0;
for (const pack of packs.slice(0, -1)) {
  const cx = pack.reduce((s, m) => s + m[1], 0) / pack.length, cz = pack.reduce((s, m) => s + m[2], 0) / pack.length;
  await bot.walkTo(cx, cz, 6);
  for (let rep = 0; rep < 12 && Date.now() - t0 < LIMIT; rep++) {
    const m = bot.nearestMob((e) => Math.hypot(e.x - cx, e.z - cz) < 16 && e.mob !== bossId);
    if (!m) break;
    if (await bot.fight(m, 60000)) kills++;
  }
}
// Wurzelhöhle: fehlende Leuchtpilze anzünden, damit sich die Dornen öffnen
for (const [x, z] of DUNGEONS[DUNGEON].shrooms || []) await bot.walkTo(x, z, 1.5);
const tPacks = Date.now() - t0;
const boss = await (async () => {
  const [, bx, bz] = packs[packs.length - 1][0];
  await bot.walkTo(bx, bz + 6, 2);
  await sleep(400);
  return bot.nearestMob((e) => e.mob === bossId);
})();
let minPct = 1, won = false;
const deaths0 = bot.deaths || 0;
if (boss) {
  const tb = Date.now();
  while (Date.now() - tb < 4 * 60 * 1000 && Date.now() - t0 < LIMIT) {
    const e = bot.ents.get(boss.id);
    if (!e || e.dead || (e.st & 2)) { won = true; break; }
    if (e.mhp) minPct = Math.min(minPct, e.hp / e.mhp);
    const before = bot.deaths || 0;
    await bot.fight(boss, 15000);
    const e2 = bot.ents.get(boss.id);
    if (e2 && e2.hp != null && e2.mhp) minPct = Math.min(minPct, e2.hp / e2.mhp);
    if ((bot.deaths || 0) > before) { await sleep(500); const [, bx, bz] = packs[packs.length - 1][0]; await bot.walkTo(bx, bz + 8, 2); }
  }
  won = won || !!bot.dclear;
}
const bossHit = bot.events.filter((e) => e.t === 'hp' && e.id === boss?.id).pop();
console.log(`  Monstergruppen: ${kills} Kills in ${(tPacks / 1000).toFixed(0)} s, Tode: ${deaths0}, Tränke bisher: ${bot.potions || 0}`);
console.log(`  Endboss: ${won ? 'BESIEGT' : 'nicht geschafft'} · Tode am Boss: ${(bot.deaths || 0) - deaths0} · niedrigste Boss-LP: ${Math.round(minPct * 100)} %${bossHit ? '' : ''}`);
console.log(`  Gesamtzeit: ${((Date.now() - t0) / 1000).toFixed(0)} s · Tränke: ${bot.potions || 0}`);
bot.ws.close();
await sleep(200);
process.exit(0);
