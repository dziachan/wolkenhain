// Wolkenhain Online — Spielserver (HTTP für den Client + WebSocket für das Spiel).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { G } from './game.js';
import { createCore } from './core.js';
import * as store from './store.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;

// ------------------------------------------------------------ Statische Dateien
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const ROUTES = [
  ['/vendor/', path.join(ROOT, 'vendor')],   // Three.js liegt im Repo (für GitHub Pages ohne Build)
  ['/assets/', path.join(ROOT, 'assets')],   // 3D-Modelle und Klänge
  ['/client/', path.join(ROOT, 'client')],
  ['/shared/', path.join(ROOT, 'shared')],
  ['/server/', path.join(ROOT, 'server')],
];
const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end(store.PERSISTENT ? 'ok' : 'ok · ACHTUNG: kein dauerhafter Speicher (Volume fehlt)'); return; }
  if (url === '/' || url === '/index.html') { res.writeHead(302, { Location: '/client/' }); res.end(); return; }
  if (url.endsWith('/')) url += 'index.html';
  for (const [prefix, dir] of ROUTES) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, url.slice(prefix.length)));
    if (!file.startsWith(dir)) break;
    if (file.endsWith('.mp3')) {   // Musik in Stücken: Safari spielt Audio nur mit Teilabrufen ab
      fs.stat(file, (err, st) => {
        if (err) { res.writeHead(404); res.end('Nicht gefunden'); return; }
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
        const a = m ? (m[1] ? +m[1] : Math.max(0, st.size - +m[2])) : 0, b = m && m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
        const head = { 'Content-Type': MIME['.mp3'], 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
        if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
        res.writeHead(m ? 206 : 200, { ...head, 'Content-Length': b - a + 1, ...(m ? { 'Content-Range': `bytes ${a}-${b}/${st.size}` } : {}) });
        const stream = fs.createReadStream(file, { start: a, end: b });
        stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy());
        stream.pipe(res);
      });
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
    return;
  }
  res.writeHead(404);
  res.end('Nicht gefunden');
});

// ------------------------------------------------------------ Spielwelt
G.dev = process.env.DEV === '1';
const core = createCore(store);
core.start();

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
wss.on('connection', (sock) => {
  sock.on('message', (data) => core.message(sock, data));
  sock.on('close', () => core.close(sock));
  sock.on('error', () => {});
});

function shutdown() {
  console.log('\nSpeichere alle Spieler…');
  core.saveAll();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n☁  Wolkenhain Online läuft!`);
  if (!store.PERSISTENT) console.log('   ACHTUNG: Kein Volume angehängt – Spielstände gehen beim nächsten Update verloren!');
  console.log(`   Lokal:     http://localhost:${PORT}`);
  for (const ip of ips) console.log(`   Im Netzwerk: http://${ip}:${PORT}`);
  if (G.dev) console.log('   DEV-Modus: /level, /gold, /item, /xp, /heal aktiv');
  console.log('');
});

