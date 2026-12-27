// Screenshots des Clients per Playwright (Headless-Chromium mit SwiftShader-WebGL).
// Aufruf: node tools/shot.mjs <port> <ausgabeordner> [name] [befehle...]
import { chromium } from 'playwright';
const [port = '8093', out = '.', name = 'Tester' + Math.floor(Math.random() * 1000), ...cmds] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 760 } });
if (process.env.GFX) await page.addInitScript((q) => { localStorage.setItem('wh-gfx', q); localStorage.setItem('wh-gfx-manual', '1'); }, process.env.GFX);
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
await page.goto(`http://localhost:${port}/${process.env.Q || "?stadt"}`);
await sleep(600);
await page.screenshot({ path: `${out}/01-login.png` });
await page.fill('#l-name', name);
await page.fill('#l-pass', 'test1234');
await page.click('button[type=submit]');
await sleep(1200);
if (await page.isVisible('#create')) {
  await page.screenshot({ path: `${out}/02-create.png` });
  await page.click('#c-go');
}
await sleep(6000);
await page.screenshot({ path: `${out}/03-world.png` });
for (const c of cmds) {
  if (c.startsWith('wait:')) { await sleep(+c.slice(5)); continue; }
  if (c.startsWith('shot:')) { await page.screenshot({ path: `${out}/${c.slice(5)}.png` }); continue; }
  if (c.startsWith('wheel:')) { await page.mouse.move(640, 380); await page.mouse.wheel(0, +c.slice(6)); await sleep(600); continue; }
  if (c.startsWith('key:')) { await page.keyboard.press(c.slice(4)); await sleep(300); continue; }
  if (c.startsWith('hold:')) { const [k, ms] = c.slice(5).split('/'); await page.keyboard.down(k); await sleep(+ms); await page.keyboard.up(k); continue; }
  if (c.startsWith('click:')) { const [x, y] = c.slice(6).split(',').map(Number); await page.mouse.click(x, y); await sleep(200); continue; }
  if (c.startsWith('js:')) { const r = await page.evaluate(c.slice(3)); if (r !== undefined) console.log('js>', JSON.stringify(r)); continue; }
  // Chatbefehl
  await page.keyboard.press('Enter');
  await page.keyboard.type(c);
  await page.keyboard.press('Enter');
  await sleep(500);
}
console.log(errs.slice(0, 30).join('\n') || 'keine Konsolenfehler');
await browser.close();
