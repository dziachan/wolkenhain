// Filmstreifen der Fertigkeiten (Entwicklerserver nötig): node tools/move-shots.mjs <port> <ordner> [fx] id …
// Mit „fx“ samt Effekten und Gegner. Die Uhr der Seite steht still, die Bilder zeigen exakt die genannten Millisekunden
// (negativ = während der Zauberzeit). Form, Zusatz und Meister: feuer1@1.0.0 = Meteor (pathCode ohne den Weg).
// Normale Fernschüsse: schuss-arrow, schuss-magic, schuss-holy.
import { chromium } from 'playwright';
const [port, out, ...list] = process.argv.slice(2);
const fx = list[0] === 'fx' ? !!list.shift() : false;
const WEAPON = { himmelsfaust: 'drachenfaeuste', beben: 'drachenfaeuste', sturm: 'drachenfaeuste', waechter: process.env.WAFFE || 'runenklinge', henker: process.env.WAFFE || 'zweihaender', klingentanz: process.env.WAFFE || 'runenklinge', kampf: process.env.WAFFE || 'sonnenzepter',
  feuer: 'sternenstab', frost: 'sternenstab', toten: 'sternenstab', scharf: 'sturmbogen', baer: 'sturmbogen', pfeilsturm: 'sturmbogen', richter: 'sonnenzepter', quell: 'sonnenzepter', 'schuss-arrow': 'sturmbogen', 'schuss-magic': 'sternenstab', 'schuss-holy': 'sonnenzepter' };
const CLS = { himmelsfaust: 'faust', beben: 'faust', sturm: 'faust', kampf: 'priester', feuer: 'magier', frost: 'magier', toten: 'magier', scharf: 'waldlaeufer', baer: 'waldlaeufer', pfeilsturm: 'waldlaeufer', richter: 'priester', quell: 'priester', 'schuss-arrow': 'waldlaeufer', 'schuss-magic': 'magier', 'schuss-holy': 'priester' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 940, height: 700 } });
const errs = new Set();
page.on('console', (m) => { if (m.type() === 'error') errs.add(m.text()); });
page.on('pageerror', (e) => errs.add(e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
await page.goto(`http://localhost:${port}/client/_moves.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
for (const entry of list) {
  const [id, ext] = entry.split('@'), p = id.replace(/\d$/, ''), n = +id.slice(-1), code = ext && `${p}.${ext}`;
  const { at, cast, end, far } = await page.evaluate(async ([id, c]) => { const m = await import('../shared/data/paths.js'), d = m.KIT[id] && m.kitDef(id, c || '') || {}; return { at: m.KIT[id] ? m.hitAt(d) : 0, cast: d.cast * 1000 || 0, end: (d.waves || 1) * (d.waveMs || 0), far: d.proj ? 260 : 0 }; }, [id, code]);
  const ranged = CLS[p] && CLS[p] !== 'faust' && p !== 'kampf';
  const T = at ? [0.35, 0.8, 1].map((k) => at * k).concat(at + 80, at + 180, at + 320, at + 520, at + 800) : [120, 240, 400, 560, 720, 900, 1100, 1300];
  if (id.startsWith('schuss-')) T.splice(0, 9, 200, 260, 320, 380, 440, 500, 560, 700);
  else if (ranged) { T.length = 0; T.push(...(cast ? [-cast * 0.6, -10] : [at * 0.35, at * 0.75]), at, at + 90, at + 90 + far, at + 260 + far, at + (end ? end * 0.6 : 480) + far, at + (end || 0) + 900 + far); }
  if (/toten4/.test(id)) T.splice(0, 9, 200, 420, 900, 1500, 2300, 2900, 3050, 3250, 3700);
  if (/klingentanz4|beben4|klingentanz3|klingentanz5|sturm4/.test(id)) T.splice(3, 5, at + 200, at + 480, at + 720, at + 1100, at + 1500);
  await page.evaluate(([id, c, w, T, o]) => window.strip(id, c, w, T, o), [id, CLS[p] || 'krieger', WEAPON[p], [...new Set(T.map(Math.round))].sort((a, b) => a - b), { fx, code, stk: +process.env.STK || 0, ziel: ranged ? (/2$/.test(id) && !/quell2|frost2/.test(id) ? 5 : 6) * (fx ? 1 : 0.4) : undefined, size: fx ? 340 : 260, cols: fx ? 4 : undefined, dist: fx ? (ranged ? (n === 5 ? 25 : 19) : n === 5 ? 20 : 15) : 11, crop: fx ? 1 : 0.8, body: p === 'kampf' || ranged ? 'leinenhemd' : undefined }]);
  await page.locator('#out').screenshot({ path: `${out}/${entry}.png` });
}
console.log([...errs].slice(0, 10).join('\n') || 'keine Fehler');
await browser.close();
