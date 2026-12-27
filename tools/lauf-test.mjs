// Laufen mit gehaltener linker Maustaste. Aufruf bei laufendem Testserver (DEV=1): node tools/lauf-test.mjs 8091
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const [port = 8091] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 800, height: 560 } });
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && /Bildfehler/.test(m.text()) && errs.push(m.text()));
  await page.addInitScript(() => { localStorage.setItem('wh-gfx', 'niedrig'); localStorage.setItem('wh-gfx-manual', '1'); });
  await page.goto(`http://localhost:${port}/client/`); await page.waitForSelector('#l-name', { state: 'visible' });
  await page.fill('#l-name', 'Lauf' + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 7)); await page.fill('#l-pass', 'test12345'); await page.click('#login-form button[type=submit]');
  await page.waitForSelector('#create', { state: 'visible', timeout: 30000 }); await page.click('#c-go');
  await page.waitForFunction(() => window.__game?.me && window.__game?.data, null, { timeout: 60000 });
  const chat = async (msg, w = 500) => { await page.evaluate((msg) => window.__game.send({ t: 'chat', msg }), msg); await sleep(w); };
  await page.evaluate(() => window.__game.send({ t: 'prolog', a: 'skip' })); await page.waitForFunction(() => window.__game.map?.id === 'welt', null, { timeout: 60000 });
  await page.waitForFunction(() => { window.__game.cinema.end(); return window.__game.isAlive(); });
  const at = () => page.evaluate(() => { const g = window.__game; return { x: g.px, z: g.pz, moving: !!g.me.moving, path: !!g.path, target: g.target?.id, map: g.map.id }; });
  const tp = async (x, z) => { await page.mouse.up(); await chat(`/tp ${x} ${z}`, 900); };
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // Bildpunkt über einem Ort, damit der Test unabhängig vom Kamerawinkel bleibt
  const over = (dx, dz) => page.evaluate(async ([dx, dz]) => { const { toScreen } = await import('./render/entity.js'), g = window.__game, x = g.px + dx, z = g.pz + dz; return toScreen(g.s3d.camera, x, g.heightAt(x, z), z); }, [dx, dz]);
  // große freie Fläche ohne Monster in der Nähe suchen
  const free = await page.evaluate(() => { const g = window.__game, m = g.map; for (let z = 200; z < 300; z += 3) for (let x = 100; x < 230; x += 3) { let ok = true; for (let a = -12; a <= 12 && ok; a += 2) for (let b = -12; b <= 12; b += 2) if (!m.walkable(x + a, z + b)) { ok = false; break; } if (ok) return [x, z]; } });
  assert(free, 'freie Fläche'); await tp(...free);

  // 1. Halten: läuft weiter, als der erste Klickpunkt entfernt war
  let s = await at(), [mx, my] = await over(4, 0);
  assert.equal(await page.evaluate(([x, y]) => window.__game.pick(x, y)?.k ?? null, [mx, my]), null, 'freier Boden');
  await page.mouse.move(mx, my); await page.mouse.down(); await sleep(1700); let e = await at();
  assert(e.moving && e.x - s.x > 5, `läuft ständig weiter (${(e.x - s.x).toFixed(1)} m)`);
  // 2. Richtungswechsel nur durch Mausbewegung
  s = e; [mx, my] = await over(-4, 0); await page.mouse.move(mx, my, { steps: 4 }); await sleep(1500); e = await at();
  assert(e.x < s.x - 3, 'folgt der Maus in die andere Richtung');
  // 3. Zeiger auf der Figur: stehen bleiben, danach Loslassen: bleibt stehen
  for (let i = 0; i < 3; i++) { [mx, my] = await over(0, 0); await page.mouse.move(mx, my); await sleep(500); } e = await at(); assert(!e.moving, 'steht unter dem Zeiger');
  await page.mouse.up(); await sleep(300); s = await at(); assert(far(s, e) < 0.3 && !s.path);
  // 4. Loslassen beim Laufen: geht noch bis zum letzten Punkt und bleibt dann stehen
  [mx, my] = await over(3, 0); await page.mouse.move(mx, my); await page.mouse.down(); await sleep(600); await page.mouse.up(); await sleep(2500); s = await at(); await sleep(400); e = await at();
  assert(!e.moving && far(s, e) < 0.05, 'hält nach dem Loslassen an');
  // 5. Kurzer Klick läuft wie bisher bis zum Punkt
  s = await at(); [mx, my] = await over(3, 0); await page.mouse.click(mx, my); await sleep(1800); e = await at();
  assert(Math.abs(e.x - s.x - 3) < 1 && !e.moving, `Klick läuft zum Punkt (${(e.x - s.x).toFixed(1)} m)`);
  console.log('Halten, Richtungswechsel, Stehenbleiben, Loslassen und kurzer Klick geprüft.');

  // 6. Fertigkeit im Laufen: der Zauber wird fertig, danach läuft die Figur von selbst weiter
  await tp(...free); await chat('/pfad feuer 1 0'); await chat('/level 30'); await chat('/puppen 1', 900);
  await page.evaluate(() => { const g = window.__game; window.__net = []; for (const t of ['cast', 'castx']) g.net.on(t, (m) => m.s === g.myId && window.__net.push(t)); });
  for (const d of [[-4, 2], [4, 2], [0, 3.5], [-4, -2], [4, -2]]) { [mx, my] = await over(...d); if (await page.evaluate(([x, y]) => !window.__game.pick(x, y) && document.elementFromPoint(x, y) === window.__game.s3d.canvas, [mx, my])) break; }
  await page.mouse.move(mx, my); await page.mouse.down(); await sleep(700);
  assert((await at()).moving, 'läuft vor dem Zauber ' + JSON.stringify([mx, my, await at(), await page.evaluate(() => [window.__game.hold, window.__game.intent?.kind, window.__game.isAlive(), window.__game.me?.st])])); await page.keyboard.press('1'); await sleep(3000);
  const cast = await page.evaluate(() => window.__net); s = await at(); await sleep(500); e = await at();
  assert.deepEqual(cast, ['cast'], 'Feuerball wird zu Ende gezaubert'); assert(far(s, e) > 0.8, 'läuft nach dem Zauber weiter');
  await page.mouse.up(); console.log('Zaubern bei gehaltener Maustaste geprüft.');

  // 7. Auf ein Monster gedrückt: nur anvisieren, kein Loslaufen. Wegziehen: folgt
  await sleep(400); await page.evaluate(() => { const g = window.__game; g.stopAttack(); g.setTarget(null); g.path = null; });
  const mob = await page.evaluate(async () => { const { toScreen } = await import('./render/entity.js'), g = window.__game; for (const e of g.ents.values()) if (e.k === 'm' && !e.dead) { const p = toScreen(g.s3d.camera, e.rx, e.headY() / 2 + g.heightAt(e.rx, e.rz), e.rz); if (p[0] > 60 && p[0] < 740 && p[1] > 90 && p[1] < 440 && g.pick(...p) === e && document.elementFromPoint(...p) === g.s3d.canvas) return [e.id, ...p]; } });
  assert(mob, 'Übungspuppe im Bild'); await sleep(500); s = await at();
  await page.mouse.move(mob[1], mob[2]); await page.mouse.down(); await sleep(800); e = await at();
  assert(e.target === mob[0] && far(s, e) < 0.3, 'Halten auf einem Monster visiert nur an');
  await page.mouse.move(mob[1] + (mob[1] > 400 ? -160 : 160), mob[2] + 40, { steps: 5 }); await sleep(900); assert(far(await at(), e) > 0.8, 'Wegziehen läuft los'); await page.mouse.up();
  console.log('Monster anvisieren und wegziehen geprüft.');

  // 8. Durch die Stadt: gegen Häuser halten, nie in einer Wand landen, nie weite Umwege
  await tp(158, 236); let worst = 0;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; await page.mouse.move(400 + Math.cos(a) * 190, 270 + Math.sin(a) * 150); await page.mouse.down(); await sleep(1300); await page.mouse.up();
    const r = await page.evaluate(() => { const g = window.__game, t = performance.now(); for (let k = 0; k < 20; k++) { g.hold = { at: 0, free: true, x: 0, y: 0 }; g.followMouse(); } const ms = (performance.now() - t) / 20; g.hold = null; return [g.map.walkable(g.px, g.pz), ms, g.map.id]; });
    assert(r[0], 'nie in einer Wand'); worst = Math.max(worst, r[1]); if (r[2] !== 'welt') break;
  }
  assert(worst < 6, `Wegsuche bleibt schnell (${worst.toFixed(1)} ms)`);
  assert.deepEqual(errs, []); console.log(`Hindernisse in der Stadt geprüft, höchstens ${worst.toFixed(1)} ms je Bild.`);
} finally { await browser.close(); }
