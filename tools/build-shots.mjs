// Bilder aller Hauptskills im Spiel (Entwicklerserver nötig): node tools/build-shots.mjs <port> <ordner> <x,z> pfad.form.mod[!] …
// „!“ löst zusätzlich die Meisterform aus.
import { chromium } from 'playwright';
const [port, out, spot, ...list] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const TP = '/tp ' + spot.replace(',', ' ');
const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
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
await cmd('/level 30'); await cmd('/zeit 12'); await cmd('/wetter klar'); await cmd(TP); await sleep(900);
await page.addStyleTag({ content: '.chat, .questlog, .notes, .zone-title, .toast, .tracker, .minimap { display: none !important }' });
await page.mouse.move(450, 300); for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -200);
for (const e of list) {
  const [id, f, m] = e.replace('!', '').split('.');
  await cmd(TP); await cmd(`/pfad ${id} ${f} ${m}`); await cmd('/puppen 5'); await sleep(700);
  await page.evaluate(() => { const g = window.__game; g.stopAttack(); const t = [...g.ents.values()].filter((e) => e.k === 'm' && !e.dead).sort((a, b) => Math.hypot(a.rx - g.px, a.rz - g.pz) - Math.hypot(b.rx - g.px, b.rz - g.pz))[0]; if (t) g.attack(t); window.__ult = 0; if (!g.__w) { g.__w = 1; const o = g.onMain.bind(g); g.onMain = (m, s) => { if (m.v.endsWith('!')) window.__ult = performance.now(); else window.__hit = performance.now(); o(m, s); }; } window.__hit = 0; });
  await page.waitForFunction(() => window.__hit && performance.now() - window.__hit > 260, null, { timeout: 9000 }).catch(() => errs.add('kein Einsatz: ' + e));
  await page.screenshot({ path: `${out}/${id}-${f}${m}.png` });
  if (e.endsWith('!')) { await page.waitForFunction(() => window.__ult && performance.now() - window.__ult > 560, null, { timeout: 20000 }).catch(() => errs.add('keine Meisterform: ' + e)); await page.screenshot({ path: `${out}/${id}-${f}${m}-m.png` }); }
}
console.log([...errs].slice(0, 12).join('\n') || 'keine Fehler');
await browser.close();
