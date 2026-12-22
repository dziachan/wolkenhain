// Filmstreifen der Nahkampf-Bewegungen (Entwicklerserver nötig): node tools/move-shots.mjs <port> <ordner> [fx] id …
// Mit „fx“ samt Effekten und Gegner. Die Uhr der Seite steht still, die Bilder zeigen exakt die genannten Millisekunden.
import { chromium } from 'playwright';
const [port, out, ...list] = process.argv.slice(2);
const fx = list[0] === 'fx' ? !!list.shift() : false;
const WEAPON = { himmelsfaust: 'drachenfaeuste', beben: 'drachenfaeuste', sturm: 'drachenfaeuste', waechter: process.env.WAFFE || 'runenklinge', henker: process.env.WAFFE || 'zweihaender', klingentanz: process.env.WAFFE || 'runenklinge', kampf: process.env.WAFFE || 'sonnenzepter' };
const CLS = { himmelsfaust: 'faust', beben: 'faust', sturm: 'faust', kampf: 'priester' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 700, height: 700 } });
const errs = new Set();
page.on('console', (m) => { if (m.type() === 'error') errs.add(m.text()); });
page.on('pageerror', (e) => errs.add(e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
await page.goto(`http://localhost:${port}/client/_moves.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
for (const id of list) {
  const p = id.replace(/\d$/, ''), n = +id.slice(-1);
  const at = await page.evaluate(async (id) => (await import('../shared/data/paths.js')).KIT[id]?.at || 0, id);
  const T = at ? [0.35, 0.8, 1].map((k) => at * k).concat(at + 80, at + 180, at + 320, at + 520, at + 800) : [120, 240, 400, 560, 720, 900, 1100, 1300];
  if (/klingentanz4|beben4|klingentanz3|klingentanz5|sturm4/.test(id)) T.splice(3, 5, at + 200, at + 480, at + 720, at + 1100, at + 1500);
  await page.evaluate(([id, c, w, T, o]) => window.strip(id, c, w, T, o), [id, CLS[p] || 'krieger', WEAPON[p], T.map(Math.round), { fx, dist: fx ? (n === 5 ? 20 : 15) : 11, crop: fx ? 1 : 0.8, body: p === 'kampf' ? 'leinenhemd' : undefined }]);
  await page.locator('#out').screenshot({ path: `${out}/${id}.png` });
}
console.log([...errs].slice(0, 10).join('\n') || 'keine Fehler');
await browser.close();
