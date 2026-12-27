// Boss-Auftritt und Finale für die ganze Gruppe: ein Bot zieht den Boss, ein Mitspieler klickt wild, einer steht weit weg.
// Aufruf bei laufendem Testserver: node tools/cinema-test.mjs 8091
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { Bot } from './bot.mjs';
const [port = 8091, out] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const join = async (tag) => {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 560, height: 360 } }), name = tag + Math.random().toString(36).slice(2, 8).replace(/\d/g, 'x');
  page.on('pageerror', (e) => errs.push(tag + ': ' + e.message));
  await page.addInitScript(() => { localStorage.setItem('wh-gfx', 'niedrig'); localStorage.setItem('wh-gfx-manual', '1'); });
  await page.goto(`http://localhost:${port}/client/`); await page.waitForSelector('#l-name', { state: 'visible' });
  await page.fill('#l-name', name); await page.fill('#l-pass', 'test1234'); await page.click('button[type=submit]');
  await page.waitForSelector('#create', { state: 'visible', timeout: 30000 }); await page.click('#c-go');
  await page.waitForFunction(() => window.__game?.me && window.__game?.data, null, { timeout: 60000 });
  const send = (m) => page.evaluate((m) => window.__game.send(m), m);
  await send({ t: 'prolog', a: 'skip' }); await page.waitForFunction(() => window.__game.map?.id === 'welt', null, { timeout: 60000 });
  await send({ t: 'chat', msg: '/level 30' });
  await page.evaluate(() => {   // jede Szene mitschreiben: Dauer und Kamera
    const c = window.__game.cinema, play = c.play.bind(c), end = c.end.bind(c); window.__cine = []; c.end();
    c.play = (o) => { play(o); window.__cine.push({ soll: o.ms, von: performance.now(), hp: window.__game.vit[0] }); };
    c.end = () => { const s = window.__cine.at(-1); if (c.shot && s) s.ist = performance.now() - s.von; end(); };
  });
  return { page, name, send, cine: () => page.evaluate(() => window.__cine) };
};
const zieher = new Bot('zieher' + Math.random().toString(36).slice(2, 8).replace(/\d/g, 'x'), { port });
await zieher.connect(); zieher.send({ t: 'prolog', a: 'skip' }); await sleep(300); zieher.chat('/level 30');
const [B, C] = await Promise.all(['Klicker', 'Ferner'].map(join));
for (const p of [B, C]) {
  zieher.send({ t: 'party', a: 'invite', name: p.name }); await sleep(500);
  await p.send({ t: 'party', a: 'accept', fid: await p.page.evaluate((n) => [...window.__game.ents.values()].find((e) => e.name === n)?.id, zieher.name) }); await sleep(400);
}
for (const p of [B, C]) assert.equal(await p.page.evaluate(() => window.__game.party?.m.length), 3, 'Gruppe unvollständig');
zieher.chat('/dungeon gruft'); await sleep(300);
for (const p of [B, C]) { await p.send({ t: 'chat', msg: '/dungeon gruft' }); await p.page.waitForFunction(() => window.__game.map?.id === 'gruft', null, { timeout: 20000 }); }
await sleep(800);
const pflege = setInterval(() => zieher.chat('/heal'), 350);   // sonst fällt er, und der Kampf wird zurückgesetzt
zieher.chat('/boss'); await sleep(400);
const b = [...zieher.ents.values()].find((e) => JSON.stringify(e).includes('knochenkoenig')), far = await C.page.evaluate(() => ({ x: window.__game.px, z: window.__game.pz }));
assert.ok(b && Math.hypot(b.x - far.x, b.z - far.z) > 44, 'der dritte Spieler sollte außer Sicht stehen');
const clicks = (async () => { for (let k = 0; k < 14; k++) { await B.page.mouse.click(120 + (k * 37) % 160, 70 + (k * 53) % 100); await B.page.keyboard.press('Space'); await sleep(150); } })();
await clicks;
for (const p of [B, C]) await p.page.waitForFunction(() => window.__cine[0]?.ist, null, { timeout: 9000 }).catch(() => {});

for (const p of [B, C]) {
  const [s] = await p.cine();
  assert.ok(s, p.name + ' sieht keinen Boss-Auftritt'); assert.ok(s.ist > s.soll * 0.8, `${p.name}: Auftritt nach ${Math.round(s.ist)} von ${s.soll} ms abgebrochen`);
}
const finale = C.page.waitForFunction(() => {   // absichtlich überspringen geht weiterhin
  if (!window.__cine[1] || performance.now() - window.__cine[1].von < 1000) return false;
  const k = document.querySelector('.cine-skip'), ok = getComputedStyle(k).display !== 'none'; k.click(); return ok;
}, null, { timeout: 12000 });
zieher.chat('/boss 0'); clearInterval(pflege); await finale;
if (out) await B.page.screenshot({ path: `${out}/finale.png` });
for (const p of [B, C]) await p.page.waitForFunction(() => window.__cine[1]?.ist, null, { timeout: 12000 }).catch(() => {});
for (const p of [B, C]) { const s = (await p.cine())[1]; assert.ok(s, p.name + ' sieht kein Finale'); if (p !== C) assert.ok(s.ist > s.soll * 0.8, p.name + ': Finale abgebrochen'); }
assert.ok((await C.cine())[1].ist < 2600, 'Knopf überspringt nicht');
assert.deepEqual(errs, []);
console.log('Auftritt und Finale: auch wer klickt oder weit weg steht, sieht beides, Klicks brechen nichts ab, der Knopf überspringt.');
await browser.close(); process.exit();
