// Bilder aller Weg-Fertigkeiten im Spiel (Entwicklerserver nötig): node tools/build-shots.mjs <port> <ordner> <x,z> weg.form.mod …
// Drückt nacheinander alle fünf Fertigkeiten über die echte Tastenleiste und fotografiert mitten im Effekt.
import { chromium } from 'playwright';
const [port, out, spot, ...list] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const TP = '/tp ' + spot.replace(',', ' ');
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 900, height: 620 } });
await page.addInitScript(() => { localStorage.setItem('wh-gfx', 'niedrig'); localStorage.setItem('wh-gfx-manual', '1'); });
const errs = new Set();
page.on('console', (m) => { if (m.type() === 'error') errs.add(m.text()); });
page.on('pageerror', (e) => errs.add(e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
await page.goto(`http://localhost:${port}/?stadt`);
await page.waitForSelector('#l-name');
await page.fill('#l-name', 'Bild' + Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x')); await page.fill('#l-pass', 'test1234'); await page.click('button[type=submit]');
await page.waitForSelector('#create', { state: 'visible', timeout: 9000 }); await page.click('#c-go');
await page.waitForFunction(() => window.__game?.me && window.__game?.data, null, { timeout: 25000 });
const cmd = (c) => page.evaluate((m) => window.__game.send({ t: 'chat', ch: 'say', msg: m }), c);
await page.evaluate(() => window.__game.send({ t: 'prolog', a: 'skip' })); await sleep(2500);
await cmd('/level 30'); await cmd('/zeit 12'); await cmd('/wetter klar'); await cmd(TP); await sleep(900);
await page.addStyleTag({ content: '.chat, .questlog, .notes, .zone-title, .toast, .tracker, .qtrack, .minimap, .tut, .tutorial, .toasts { display: none !important }' });
await page.mouse.move(450, 300); for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -200);
await page.evaluate(() => { const g = window.__game, o = g.onKit.bind(g); g.onKit = (m, s) => { if (s === g.me) window.__used = { k: m.k, t: performance.now() }; o(m, s); }; });
for (const e of list) {
  const [id, f = 0, m = 0] = e.split('.');
  await cmd(TP); await cmd(`/pfad ${id} ${f} ${m}`); await cmd('/puppen 5'); await sleep(700);
  if (list.indexOf(e) === 0 || process.env.FENSTER) { await page.evaluate(() => window.__game.hud.toggle?.('skills')); await sleep(500); await page.screenshot({ path: `${out}/${id}-fenster.png` }); await page.evaluate(() => window.__game.hud.toggle('skills')); await sleep(200); }
  for (const n of [1, 2, 3, 4, 5]) {
    const k = id + n;
    await cmd('/heal'); await page.evaluate((k) => { const g = window.__game; window.__used = null; const t = [...g.ents.values()].filter((e) => e.k === 'm' && !e.dead).sort((a, b) => Math.hypot(a.rx - g.px, a.rz - g.pz) - Math.hypot(b.rx - g.px, b.rz - g.pz))[0]; if (t && !g.target) g.setTarget(t); const i = g.data.hotbar.findIndex((v) => v?.s === k); if (i < 0) throw new Error(k + ' liegt nicht auf der Leiste'); g.useHotbar(i); }, k).catch((x) => errs.add(x.message.split('\n')[0]));
    await page.waitForFunction((k) => window.__used?.k === k && performance.now() - window.__used.t > (k.endsWith('5') ? 620 : 280), k, { timeout: 6000 }).catch(() => errs.add('kein Einsatz: ' + k));
    await page.screenshot({ path: `${out}/${id}-${n}.png` });
    await sleep(900);
  }
}
console.log([...errs].slice(0, 12).join('\n') || 'keine Fehler');
await browser.close();
