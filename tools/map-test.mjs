// Große Karte (Taste M) mit echter Gruppe (Entwicklerserver nötig): node tools/map-test.mjs <port> [welt|dungeon] [bildordner]
// Ein Browser-Spieler und vier Bots: nah, weit weg, im Dungeon, auf den Inseln. Prüft Orte, Klick zum Laufen, Zoom, Tasten.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { Bot, sleep } from './bot.mjs';
const [port = 8091, teil = '', out] = process.argv.slice(2);   // beide Teile können gleichzeitig laufen
const rnd = () => Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 800 } });
await page.addInitScript(() => { localStorage.setItem('wh-gfx', 'niedrig'); localStorage.setItem('wh-gfx-manual', '1'); });
const errs = new Set(), shot = (n) => out && page.screenshot({ path: `${out}/${n}.png` });
page.on('pageerror', (e) => errs.add(e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
await page.goto(`http://localhost:${port}/client/`);
await page.waitForSelector('#l-name', { state: 'visible' });
const name = 'Karte' + rnd();
await page.fill('#l-name', name); await page.fill('#l-pass', 'test1234'); await page.click('button[type=submit]');
await page.waitForSelector('#create', { state: 'visible', timeout: 9000 }); await page.click('#c-go');
await page.waitForFunction(() => window.__game?.me && window.__game?.data, null, { timeout: 25000 });
const send = (m) => page.evaluate((v) => window.__game.send(v), m), cmd = (msg) => send({ t: 'chat', msg });
const J = (fn, a) => page.evaluate(fn, a);
await send({ t: 'prolog', a: 'skip' }); await sleep(1500); await cmd('/level 30'); await cmd('/zeit 12'); await cmd('/wetter klar'); await cmd('/pfad feuer 1 0'); await cmd('/tp 160 236');
const lift = async (s, tp) => { tp('/tp 160 212'); await sleep(900); s({ t: 'lift' }); };

const bots = [];
for (const [n, weg] of [['Lena', 'scharf'], ['Tom', 'waechter'], ['Ida', 'richter'], ['Max', 'sturm']]) {
  const b = new Bot(n + rnd(), { port }); await b.connect(); await sleep(150);
  b.send({ t: 'prolog', a: 'skip' }); await sleep(500); b.chat('/level 28'); b.chat('/pfad ' + weg + ' 0 0');
  await send({ t: 'party', a: 'invite', name: b.name }); await sleep(300); b.send({ t: 'party', a: 'accept', fid: b.lastInvite.fid }); bots.push(b);
}
const [near, far, deep, sky] = bots;
near.chat('/tp 170 240'); far.chat('/tp 120 70'); deep.chat('/dungeon gruft'); await lift((m) => sky.send(m), (c) => sky.chat(c)); await sleep(2600);
const party = await J(() => window.__game.party.m);
assert.equal(party.length, 5);
const of = (b) => party.find((m) => m.name === b.name);
assert.ok(Math.hypot(of(far).x - 120, of(far).z - 70) < 6, 'fernes Mitglied hat keinen Ort'); assert.equal(of(deep).map, 'gruft');
assert.equal(await J((id) => window.__game.ents.has(id), of(far).id), false, 'das ferne Mitglied sollte außer Sicht sein');

if (teil !== 'dungeon') {
assert.equal(of(sky).map, 'himmel');
await page.keyboard.press('m'); await sleep(900);
assert.ok(await page.isVisible('.map-window'), 'M öffnet keine Karte'); await shot('welt');
const place = (m) => J((m) => window.__game.hud.worldMap.place(m), m);
assert.ok(!(await place(of(far))).away); assert.ok(Math.abs((await place(of(far))).x - 120) < 6);
const door = await place(of(deep)); assert.ok(door.away && Math.abs(door.x - 160) < 3 && door.z < 50, "Dungeon-Mitglied steht nicht am Eingang");
const list = await page.textContent('.map-group'); for (const s of ['Nebelmoor', 'Gruft von Nachtfels', '5 von 5']) assert.ok(list.includes(s), `„${s}“ fehlt in der Liste: ${list}`);

// Wer weit weg läuft, wandert auch auf der Karte
far.chat('/tp 240 90'); await sleep(2400); assert.ok(Math.abs((await place({ ...(await J((id) => window.__game.party.m.find((m) => m.id === id), of(far).id)) })).x - 240) < 6);
// Klick auf ein Mitglied springt hin, Mausrad zoomt, Klick auf den Boden läuft los
await page.click(`.map-group button[data-id="${of(far).id}"]`); await sleep(300); await shot('mitglied');
assert.ok(await J(() => Math.abs(window.__game.hud.worldMap.cx - 240) < 12));
await page.click('.map-tools [data-me]'); await sleep(200); const box = await page.locator('.map-view canvas').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -200); await sleep(300); await shot('nah');
const to = await J(() => { const w = window.__game.hud.worldMap; return [w.sx(180), w.sy(262), window.__game.px, window.__game.pz]; });
await page.mouse.click(box.x + to[0], box.y + to[1]); await sleep(1800);
assert.ok(await J((o) => window.__game.path?.length && Math.hypot(window.__game.px - o[2], window.__game.pz - o[3]) > 2, to), 'Klick auf die Karte läuft nicht los'); await shot('lauf');
await page.keyboard.press('Escape'); assert.equal(await page.isVisible('.map-window'), false); await page.keyboard.press('m'); await page.keyboard.press('m'); assert.equal(await page.isVisible('.map-window'), false, 'zweites M schließt nicht');
// Musik liegt jetzt auf U
const was = await J(() => window.__game.sound.musicOn ?? null); await page.keyboard.press('u'); if (was !== null) assert.notEqual(await J(() => window.__game.sound.musicOn), was); await page.keyboard.press('u');

// Über den Aufwind auf die Inseln: dort steht auch das Mitglied, das schon oben ist
await J(() => window.__game.hud.close('map')); await sleep(300); await lift(send, cmd); await page.waitForFunction(() => window.__game.map?.id === 'himmel', null, { timeout: 15000 }); await sleep(1800);
await page.keyboard.press('m'); await sleep(500); assert.ok(!(await place((await J((id) => window.__game.party.m.find((m) => m.id === id), of(sky).id)))).away); await shot('himmel');
}
if (teil !== 'welt') {
// Im Dungeon: eigener Plan, Reiter zurück zur Welt; das Mitglied in derselben Instanz steht drin
for (const id of ['gruft', 'wurzelhoehle', 'korallentempel', 'frostzitadelle']) {
  await cmd('/dungeon ' + id); await page.waitForFunction((i) => window.__game.map?.id === i, id, { timeout: 15000 }); await sleep(1500); await J(() => { const h = window.__game.hud; if (!h.wins.map) h.toggle('map'); }); await sleep(400);
  assert.equal(await page.locator('.map-tabs button').count(), 2); await shot(id);
  if (id === 'gruft') { const p = await J((n) => { const g = window.__game, m = g.party.m.find((q) => q.name === n), me = g.party.m.find((q) => q.id === g.myId); return { same: m.iid === me.iid, p: g.hud.worldMap.place(m) }; }, deep.name); assert.equal(!!p.p, p.same); console.log('gleiche Instanz:', p.same); }
}
await page.click('.map-tabs button:nth-child(2)'); await sleep(400); assert.ok((await J(() => window.__game.hud.worldMap.place({ id: window.__game.myId }))).away); await shot('von-innen');
await page.setViewportSize({ width: 390, height: 780 }); await sleep(500); await J(() => { const h = window.__game.hud; h.close('map'); h.toggle('map'); }); await sleep(500); await shot('handy');
const fits = await J(() => { const r = document.querySelector('.map-window').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }); assert.ok(fits, 'Karte passt nicht aufs Handy');
await page.setViewportSize({ width: 844, height: 390 }); await J(() => { const h = window.__game.hud; h.close('map'); h.toggle('map'); }); await sleep(500); await shot('quer');
}
console.log([...errs].join('\n') || 'Karten-Test bestanden, keine Fehler');
await browser.close(); process.exit(errs.size ? 1 : 0);
