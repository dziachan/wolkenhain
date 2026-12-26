// Greift einen eigenen, frischen Server ohne Testmodus an: Abstürze, Passwort-Raten, Spam, Verbindungen, beschädigte Spielstände.
// Aufruf: node tools/security-test.mjs [port]
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { Bot, sleep } from './bot.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 8177;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'wh-sicher-')), base = `http://127.0.0.1:${port}`;
let child, log = '';
async function start(env = {}) {
  child = spawn('node', ['server/index.js'], { cwd: ROOT, env: { ...process.env, DEV: '', PORT: port, DATA_DIR: DATA, ...env } });
  child.stderr.on('data', (d) => { log += d; }); child.stdout.on('data', () => {});
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/health'); return; } catch { await sleep(100); } }
  throw new Error('Server startet nicht: ' + log);
}
const stop = () => new Promise((r) => { child.once('exit', r); child.kill(); });
const raw = (p) => new Promise((r) => { let b = ''; const s = net.connect(port, '127.0.0.1', () => s.write(`GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); s.on('data', (d) => { b += d; }); s.on('close', () => r(b)); s.on('error', () => r('')); });
const ws = (headers = {}) => new Promise((r) => { const s = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers }); s.got = []; s.on('open', () => r(s)); s.on('error', () => r(null)); s.on('message', (d) => { const m = JSON.parse(d); if (m.t !== 's') s.got.push(m); }); });
const ask = async (s, m, n = 1) => { const at = s.got.length; s.send(JSON.stringify(m)); for (let i = 0; i < 200 && s.got.length < at + n; i++) await sleep(15); return s.got[at]; };
const ok = (t) => console.log('✓ ' + t);
const alive = async () => assert.equal(await (await fetch(base + '/health')).text(), 'ok');

try {
  await start();
  for (const p of ['/%', '/client/%00', '/client/%00.mp3', '/client/%E0%A4%A', '/client/..%2f..%2fpackage.json', '/client/../../package.json', '/data/', '/client', '/client/render']) {
    assert.match(await raw(p), /^HTTP\/1\.1 40[04]/, p);
    await alive();
  }
  ok('Kaputte und fremde Adressen werden abgewiesen, der Server läuft weiter');
  const page = await fetch(base + '/client/');
  assert.match(page.headers.get('content-security-policy'), /script-src 'self' 'sha256-/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  const glb = await fetch(base + '/assets/models/reittiere/hase.glb');
  assert.equal((await glb.arrayBuffer()).byteLength, fs.statSync(path.join(ROOT, 'assets/models/reittiere/hase.glb')).size);
  const mp3 = fs.readdirSync(path.join(ROOT, 'assets'), { recursive: true }).find((f) => f.endsWith('.mp3'));
  const part = await fetch(`${base}/assets/${mp3.split(path.sep).map(encodeURIComponent).join('/')}`, { headers: { Range: 'bytes=0-99' } });
  assert.equal(part.status, 206); assert.equal((await part.arrayBuffer()).byteLength, 100);
  ok('Schutzangaben für den Browser, Modelle und Musikstücke vollständig');

  assert.equal(await ws({ Origin: 'https://fremd.example' }), null);
  let s = await ws({ Origin: base }); assert(s);
  assert.match((await ask(s, { t: 'auth', name: 'Neuling', pass: 'kurz7' })).msg, /mindestens 8/);
  for (const pass of ['12345678', 'Passwort1', 'aaaaaaaaa', 'meinNeuling']) assert.match((await ask(s, { t: 'auth', name: 'Neuling', pass })).msg, /zu leicht/, pass);
  s.close();
  ok('Fremde Seiten kommen nicht hinein, neue Konten brauchen ein brauchbares Passwort');

  const A = new Bot('Opfer', { port }), B = new Bot('Stoerer', { port });
  await A.connect(); await B.connect();
  // Raten: 200 Versuche auf einmal über mehrere Verbindungen, das Spiel darf nicht hängen
  const many = await Promise.all(Array.from({ length: 10 }, () => ws()));
  const t0 = Date.now(); let worst = 0;
  const guess = Promise.all(many.map(async (c) => { for (let i = 0; i < 20; i++) await ask(c, { t: 'auth', name: 'Opfer', pass: 'falsch' + i }); }));
  let busy = true; guess.then(() => { busy = false; });
  while (busy) { const t = Date.now(); await fetch(base + '/health'); worst = Math.max(worst, Date.now() - t); await sleep(20); }
  const msgs = many.flatMap((c) => c.got.map((m) => m.msg)), tried = msgs.filter((m) => m === 'Falsches Passwort.').length;
  assert.equal(msgs.length, 200); assert(tried <= 9, 'geprüft: ' + tried); assert(msgs.some((m) => /Zu viele Versuche/.test(m))); assert(worst < 500, 'Hänger ' + worst);
  many.forEach((c) => c.close());
  ok(`Passwort-Raten: ${tried} von 200 geprüft, längster Hänger ${worst} ms (${Date.now() - t0} ms)`);

  let at = A.events.length;
  for (let i = 0; i < 100; i++) B.chat('/r Spam ' + i);
  for (let i = 0; i < 100; i++) B.send({ t: 'party', a: 'invite', name: 'Opfer' });
  await sleep(800);
  const seen = A.events.slice(at), spam = seen.filter((m) => m.t === 'chat' && /Spam/.test(m.msg)).length, inv = seen.filter((m) => m.t === 'pinv').length;
  assert(spam > 0 && spam < 10 && inv < 10, `Spam ${spam}, Einladungen ${inv}`);
  await sleep(3500);
  at = A.events.length; B.chat('/r Normal'); await sleep(300);
  assert(A.events.slice(at).some((m) => m.msg === 'Normal'));
  ok(`Spam gebremst (${spam} von 100 Nachrichten, ${inv} Einladungen), normales Schreiben geht danach weiter`);

  for (const m of ['null', '[]', '{"t":"__proto__"}', '{"t":"mv","x":1e999,"z":0}', '{"t":"skill","k":"constructor"}', '{"t":"friend","a":"add","name":{"toString":1}}', '{"t":"npcact","a":"mount_get","m":"constructor"}', '{"t":"auth"}']) B.ws.send(m);
  await sleep(200); await alive();
  let closed = false; B.ws.on('close', () => { closed = true; });
  for (let i = 0; i < 3000; i++) B.send({ t: 'ping', ts: i });
  await sleep(800); assert(closed); await alive();
  ok('Unsinnige Nachrichten schaden nicht, Dauerfluter fliegen raus');

  const lot = (await Promise.all(Array.from({ length: 40 }, () => ws()))).filter(Boolean);
  assert(lot.length < 20, 'offen: ' + lot.length); lot.forEach((c) => c.close());
  ok(`Verbindungen je Anschluss begrenzt (${lot.length + 1})`);

  A.ws.close(); await sleep(300); await stop();
  // Sicherung und beschädigte Datei
  const safe = path.join(DATA, 'sicherung'), file = path.join(DATA, 'accounts', 'opfer.json');
  const day = fs.readdirSync(safe)[0]; assert.match(day, /^\d{4}-\d\d-\d\d$/);
  const real = fs.readFileSync(file, 'utf8');
  fs.rmSync(path.join(safe, day), { recursive: true });
  for (let d = 10; d < 19; d++) fs.mkdirSync(path.join(safe, '2020-01-' + d));
  await start(); await sleep(400);
  assert.equal(fs.readdirSync(safe).length, 7); assert.equal(fs.readFileSync(path.join(safe, day, 'opfer.json'), 'utf8'), real);
  await stop(); fs.writeFileSync(file, '{"kaputt'); await start();
  s = await ws(); const back = await ask(s, { t: 'auth', name: 'Opfer', pass: 'spielprobe7', sel: 1 });
  assert.equal(back.t, 'chars', JSON.stringify(back)); assert.equal(back.list[0].name, 'Opfer'); s.close();
  await stop(); fs.writeFileSync(file, '{"kaputt'); for (const d of fs.readdirSync(safe)) fs.rmSync(path.join(safe, d), { recursive: true }); fs.mkdirSync(path.join(safe, day)); await start();
  s = await ws(); assert.equal((await ask(s, { t: 'auth', name: 'Opfer', pass: 'ganzneu99' })).t, 'autherr'); assert.equal(fs.readFileSync(file, 'utf8'), '{"kaputt'); s.close();
  ok('Tägliche Sicherung, 7 Tage behalten, beschädigter Spielstand wird zurückgeholt und nie überschrieben');
  // Hinter dem Vorserver zählt die echte Adresse
  await stop(); await start({ RAILWAY_ENVIRONMENT: 'probe', RAILWAY_VOLUME_MOUNT_PATH: DATA });
  const from = (ip) => Promise.all(Array.from({ length: 25 }, () => ws(ip ? { 'x-real-ip': ip } : {})));
  const [x, y, z] = [await from('203.0.113.5'), await from('2001:db8::1'), await from('')].map((l) => l.filter(Boolean).length);
  assert.deepEqual([x, y, z], [20, 20, 25]);
  ok('Grenzen gelten je echter Besucheradresse, ohne Angabe wird niemand ausgesperrt');
  console.log('\nSicherheitstest bestanden.');
} catch (e) { console.error(e, '\n' + log.slice(-1500)); process.exitCode = 1; } finally { child.kill(); fs.rmSync(DATA, { recursive: true, force: true }); setTimeout(() => process.exit(), 200); }
