// Prüft die englische Fassung. Aufruf: node tools/sprache-test.mjs [port]   (mit Port: zusätzlich im Browser, Server mit DEV=1)
//  1. Wörterbuch: gleiche Platzhalter auf beiden Seiten, nichts leer, keine deutschen Reste
//  2. alle Daten (Gegenstände, Skills, Quests, Figuren, Klassen, Wege …) und typische Sätze des Servers
//  3. Browser: Flaggen unter dem Anmeldefenster, Umschalten hin und zurück, gemerkte Wahl, Spielerchat bleibt unberührt
globalThis.localStorage ??= { getItem() {}, setItem() {} };
globalThis.document ??= { documentElement: { nodeType: 0 }, querySelectorAll: () => [] };
const { EN } = await import('../client/sprache/en.js'), I = await import('../client/i18n.js');
let bad = 0;
const ok = (name, v, info = '') => { if (!v) bad++; console.log(`${v ? '✔' : '✘'} ${name}${v || !info ? '' : ' – ' + info}`); };
const GERMAN = /\b(und|der|das|dem|den|von|mit|für|ein|eine|dein|dich|nicht|auf|aus|Stufe|Schaden|Sek|gegen|wird|sind|ist)\b|[äöüßÄÖÜ]/;
const slots = (s) => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]))].sort().join();
const list = Object.entries(EN);
ok('Wörterbuch vollständig ausgefüllt', list.every(([, e]) => typeof e === 'string' && e.trim()));
const surplus = list.filter(([d, e]) => slots(e).split(',').some((k) => k && !slots(d).split(',').includes(k)));
ok('Platzhalter gibt es alle im Original', !surplus.length, surplus.slice(0, 5).map((x) => x[0]).join(' | '));
const rest = list.filter(([, e]) => GERMAN.test(e.replace(/\{[^}]*\}/g, '')));
ok('keine deutschen Reste im Englischen', !rest.length, rest.slice(0, 8).map((x) => x[1]).join(' | '));

await I.setLang('en');
const left = [], see = (s) => { const t = I.tr(s); if (GERMAN.test(t)) left.push(t); };
const walk = (o, k, d = 0) => { if (d > 7 || !o) return; if (typeof o === 'string') { if (/^(name|title|text|desc|greet|play|role|done|place|hint|quote|say|sub|master|lore)$/.test(k)) see(o); } else if (typeof o === 'object') for (const [a, b] of Object.entries(o)) walk(b, Array.isArray(o) ? k : a, d + 1); };
for (const f of ['items', 'skills', 'paths', 'npcs', 'sets', 'mobs', 'mounts', 'achievements', 'classes', 'effects']) { const M = await import(`../shared/data/${f}.js`); for (const [k, v] of Object.entries(M)) walk(v, k); if (M.EFFECTS) for (const e of Object.values(M.EFFECTS)) if (typeof e.text === 'function') see(e.text(20)); }
ok('alle Spieldaten übersetzt', !left.length, `${left.length}: ` + [...new Set(left)].slice(0, 12).join(' | '));
for (const [de, en] of [
  ['Ada hat Knochenkönig Varkh in der Gruft von Nachtfels (Schwer) besiegt!', 'Ada defeated Bone King Varkh in the Crypt of Nachtfels (Hard)!'],
  ['Ada, Bo haben Knochenkönig Varkh in der Gruft von Nachtfels besiegt!', 'Ada, Bo defeated Bone King Varkh in the Crypt of Nachtfels!'],
  ['Nach jedem Kill +8 % Angriffstempo (5 s, bis 3×)', 'After each kill +8% attack speed (5 s, up to 3×)'],
  ['+1.400 XP', '+1,400 XP'], ['90,090', '90,090'], ['3,6 m', '3.6 m'],
]) ok(de, I.tr(de) === en, I.tr(de));

const port = process.argv[2];
if (port) {
  const { createRequire } = await import('node:module'), { execSync } = await import('node:child_process');
  const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const url = `http://localhost:${port}/client/`, open = async (loc) => { const p = await (await b.newContext({ locale: loc, viewport: { width: 800, height: 600 } })).newPage(); p.on('pageerror', (e) => ok('Seitenfehler', false, e.message)); await p.goto(url); await p.waitForSelector('.lang-pick button'); return p; };
    const title = (p, t) => p.waitForFunction((t) => document.querySelector('#login-form').innerText.includes(t), t, { timeout: 8000 }).then(() => true, () => false);
    const p = await open('de-DE');
    ok('deutscher Browser: Deutsch', await title(p, 'Anmelden'));
    const [w, f] = await p.evaluate(() => ['#login-form', '.lang-pick'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()));
    ok('Flaggen direkt unter dem Anmeldefenster', f.top >= w.bottom && f.top - w.bottom < 40 && f.bottom <= 600);
    await p.click('[data-lang=en]'); ok('Flagge schaltet auf Englisch', await title(p, 'Log In'));
    await p.reload(); ok('Wahl bleibt gemerkt', await title(p, 'Log In'));
    await p.click('[data-lang=de]'); ok('und zurück auf Deutsch', await title(p, 'Anmelden'));
    const q = await open('fr-FR'); ok('andere Browser: Englisch', await title(q, 'Log In'));
    await q.addInitScript(() => { localStorage.setItem('wh-gfx', 'niedrig'); localStorage.setItem('wh-gfx-manual', '1'); }); await q.reload();
    await q.fill('#l-name', 'Lang' + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 7)); await q.fill('#l-pass', 'test12345'); await q.click('#login-form button[type=submit]');
    await q.waitForSelector('#create', { state: 'visible', timeout: 20000 }); await q.click('#c-go');
    await q.waitForFunction(() => window.__game?.me && window.__game?.data, null, { timeout: 40000 });
    await q.evaluate(() => window.__game.send({ t: 'chat', msg: 'Stufe' }));
    const chat = await q.waitForFunction(() => [...document.querySelectorAll('[translate="no"]')].some((e) => /\bStufe\b/.test(e.textContent)), null, { timeout: 8000 }).then(() => true, () => false);
    ok('Spielerchat bleibt, wie er geschrieben wurde', chat);
  } finally { await b.close(); }
}
console.log(bad ? `${bad} Fehler` : 'Sprache: alles bestanden'); process.exit(bad ? 1 : 0);
