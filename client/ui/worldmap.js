// Große Karte (Taste M): gezeichnete Übersicht der Welt, der Inseln und der Dungeons.
// Zeigt dich, deine Gruppe (auch in anderen Karten: dann am Eingang), Aufträge, Orte und Eingänge.
// Der Untergrund entsteht einmal je Karte aus denselben Daten wie die 3D-Welt, alles Bewegliche liegt darüber.
import { getMap, instDef, REGIONS, PONDS, seaAt, zoneWeights, zoneAt, pavedAt, PATHS, ZONES, TOWN, LAKE, DUNGEONS } from '../../shared/maps.js';
import { findPath } from '../../shared/path.js';
import { NPCS } from '../../shared/data/npcs.js';
import { MOBS } from '../../shared/data/mobs.js';
import { CLASSES } from '../../shared/data/classes.js';
import { gi } from './glyphs.js';

const INK = '#4a2e1a', TAU = Math.PI * 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
// fester Zufall je Stelle, damit die Zeichnung immer gleich aussieht
const hash = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };

// ------------------------------------------------------------------ kleine Stempel (Bäume, Häuser …), Fuß bei (0, 0)
function blob(c, x, y, r, fill, line = 'rgba(40,30,20,.55)', w = 0.9) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } }
function poly(c, pts, fill, line = 'rgba(40,30,20,.6)', w = 0.9) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); } }
const round = (a, b, d) => (c) => { c.fillStyle = 'rgba(30,40,20,.22)'; c.beginPath(); c.ellipse(1.5, 0, 6, 2.4, 0, 0, TAU); c.fill(); c.fillStyle = '#7a5232'; c.fillRect(-1, -4, 2, 4); blob(c, 0, -8, 6, a); blob(c, -1.8, -9.6, 3, b, '', 0); if (d) blob(c, 2.4, -6.6, 1.1, d, '', 0); };
const STAMP = {
  tree: round('#5fae48', '#8fd066'), blossom: round('#f2a6c4', '#ffd3e2'),
  pine: (c) => { c.fillStyle = 'rgba(20,30,30,.25)'; c.beginPath(); c.ellipse(1.5, 0, 5, 2, 0, 0, TAU); c.fill(); poly(c, [[-5, -2], [0, -10], [5, -2]], '#2f7a4c'); poly(c, [[-4, -7], [0, -15], [4, -7]], '#46965c'); },
  deadtree: (c) => { c.strokeStyle = '#5d5560'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -8); c.moveTo(0, -4); c.lineTo(-3.5, -8); c.moveTo(0, -5.5); c.lineTo(3.5, -10); c.moveTo(0, -8); c.lineTo(-1.5, -11); c.stroke(); },
  rock: (c) => { poly(c, [[-4, 0], [-3, -4], [1, -5.5], [4.5, -2], [4, 0]], '#b9b3a4'); poly(c, [[-3, -4], [1, -5.5], [.4, -2.5]], '#dcd8ca', '', 0); },
  bigshroom: (c) => { c.fillStyle = '#fbeed6'; c.fillRect(-1.3, -5, 2.6, 5); c.beginPath(); c.arc(0, -5, 5, Math.PI, 0); c.closePath(); c.fillStyle = '#d8504a'; c.fill(); c.strokeStyle = 'rgba(40,20,20,.55)'; c.lineWidth = 0.9; c.stroke(); blob(c, -2, -7, 0.9, '#fff', '', 0); blob(c, 1.8, -7.6, 0.8, '#fff', '', 0); },
  crystal: (c) => poly(c, [[-2.2, 0], [-2.6, -5], [0, -9], [2.6, -5], [2.2, 0]], '#9fd8ff'),
  house: (c, roof) => { c.fillStyle = 'rgba(50,30,20,.25)'; c.fillRect(-7, -1.5, 17, 4); c.fillStyle = '#fbe9c8'; c.fillRect(-7, -8, 14, 9); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(-7, -8, 14, 9); c.fillStyle = '#8a5a34'; c.fillRect(-1.6, -4.4, 3.2, 5.4); poly(c, [[-9.5, -7], [-5.5, -14.5], [5.5, -14.5], [9.5, -7]], roof || '#d8604a', INK, 1); },
  windmill: (c) => { poly(c, [[-5, 1], [-3.4, -14], [3.4, -14], [5, 1]], '#fbe9c8', INK, 1); poly(c, [[-4.6, -13], [0, -19], [4.600, -13]], '#d8604a', INK, 1); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); for (const a of [0.5, 2.07]) { c.moveTo(-Math.cos(a) * 11, -14 - Math.sin(a) * 11); c.lineTo(Math.cos(a) * 11, -14 + Math.sin(a) * 11); } c.stroke(); blob(c, 0, -14, 1.6, INK, '', 0); },
  fountain: (c) => { blob(c, 0, 0, 6, '#d8d2c4', INK, 1); blob(c, 0, 0, 4, '#69c8f0', '', 0); blob(c, 0, -1, 1.4, '#fff', '', 0); },
  stall: (c) => { poly(c, [[-5, 0], [-5, -5], [5, -5], [5, 0]], '#c98a4c', INK, 0.8); poly(c, [[-6.5, -4], [-5, -8.5], [5, -8.5], [6.5, -4]], '#fff3dc', INK, 0.8); },
};
const crown = (col, dark) => (c) => { c.fillStyle = '#6a4a30'; c.fillRect(-1, -4, 2, 4); blob(c, 0, -7.5, 4.6, dark, INK, 0.8); blob(c, -0.8, -8.6, 3.2, col, '', 0); };
const cone = (col, cap) => (c) => { c.fillStyle = '#5a4236'; c.fillRect(-0.8, -3, 1.6, 3); poly(c, [[-4.4, -2.4], [0, -13], [4.4, -2.4]], col, INK, 0.8); if (cap) poly(c, [[-2.3, -7.5], [0, -13], [2.3, -7.5], [0, -6.4]], cap, '', 0); };
Object.assign(STAMP, {
  maple: crown('#f6a13a', '#d0602a'), birch: crown('#fbdc62', '#e0a838'), ancient: (c) => { c.scale(1.5, 1.5); crown('#4a9074', '#235448')(c); }, darkpine: cone('#2f6a5a'), willow: crown('#8a9460', '#5a6446'),
  snowpine: cone('#5c8c90', '#ffffff'), icepeak: (c) => { c.scale(2, 2); poly(c, [[-7, 0], [0, -13], [7, 0]], '#8ea2c4', INK, 0.6); poly(c, [[-3, -7.5], [0, -13], [3, -7.5], [1, -6], [-1, -8]], '#ffffff', '', 0); }, icecrystal: (c) => poly(c, [[-2, 0], [-2.4, -5], [0, -9], [2.4, -5], [2, 0]], '#bfe8ff'),
  mesa: (c) => { c.scale(1.4, 1.4); poly(c, [[-6, 0], [-4.8, -7], [4.8, -7], [6, 0]], '#cc6a44', INK, 0.8); c.fillStyle = '#eeb47a'; c.fillRect(-5.2, -4.8, 10.4, 1.4); c.fillRect(-4.8, -7, 9.6, 1.2); }, cactus: (c) => { c.strokeStyle = '#4c8c58'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -8); c.moveTo(0, -3); c.lineTo(3, -3); c.lineTo(3, -6); c.moveTo(0, -4); c.lineTo(-3, -4); c.lineTo(-3, -6.5); c.stroke(); },
  palm: (c) => { c.strokeStyle = '#9a7046'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.5, -5, 2, -8); c.stroke(); c.strokeStyle = '#3f9a56'; c.lineWidth = 1.7; for (const a of [-2.9, -2.2, -1.3, -0.6, 0.1]) { c.beginPath(); c.moveTo(2, -8); c.quadraticCurveTo(2 + Math.cos(a) * 4, -9 + Math.sin(a) * 3, 2 + Math.cos(a) * 6, -6.5 + Math.sin(a) * 2); c.stroke(); } },
  haybale: (c) => blob(c, 0, -2, 2.6, '#e8c25a', INK, 0.7), grave: (c) => { c.fillStyle = '#8c9298'; c.fillRect(-1.4, -5, 2.8, 5); c.fillRect(-2.8, -4, 5.6, 1.4); }, redrock: (c) => poly(c, [[-4, 0], [-3, -4], [1, -5.5], [4.5, -2], [4, 0]], '#c86a44'),
});
const SIZE = { redrock: 0.5, ancient: 0.8, tree: 0.86, pine: 0.8, blossom: 0.9, deadtree: 0.8, rock: 0.62, bigshroom: 0.95, crystal: 0.95 };

// ------------------------------------------------------------------ Untergrund
const PX = 6;   // Bildpunkte je Meter in der Vorlage
function paintWorld(map) {
  const { w, h } = map, [g, gc] = cnv(w, h), img = gc.createImageData(w, h), H = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = map.heightAt(i + 0.5, j + 0.5);
  const COL = { meadow: [168, 214, 112], forest: [74, 128, 104], hills: [226, 146, 100], moor: [128, 132, 104], autumn: [238, 190, 96], coast: [244, 226, 176], frost: [236, 244, 253] };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const z = zoneWeights(i + 0.5, j + 0.5), sea = seaAt(i + 0.5, j + 0.5); let c = [0, 0, 0];
    for (const k of REGIONS) c = c.map((v, q) => v + COL[k][q] * z[k]);
    if (sea > 0) c = mix([126, 214, 226], [54, 146, 200], Math.min(1, sea / 26)); else if (sea > -2) c = [255, 250, 232];
    if (pavedAt(i + 0.5, j + 0.5)) c = [226, 208, 166]; else if (Math.hypot(i - TOWN.x, j - TOWN.z) < 31) c = mix(c, [190, 220, 130], 0.7);
    const a = H[j * w + i], b = H[Math.max(0, j - 2) * w + Math.max(0, i - 2)], light = sea > 0 ? 1 : 1 + Math.max(-0.2, Math.min(0.16, (a - b) * 0.085)) + (hash(i, j) - 0.5) * 0.035;
    img.data.set([c[0] * light, c[1] * light, c[2] * light, 255], (j * w + i) * 4);
  }
  gc.putImageData(img, 0, 0);
  const [c, x] = cnv(w * PX, h * PX);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height);
  x.scale(PX, PX); x.lineCap = x.lineJoin = 'round';
  const line = (p) => { x.beginPath(); p.forEach(([a, b], i) => { if (!i) x.moveTo(a, b); else if (i < p.length - 1) x.quadraticCurveTo(a, b, (a + p[i + 1][0]) / 2, (b + p[i + 1][1]) / 2); else x.lineTo(a, b); }); x.stroke(); };
  for (const [col, wd] of [['rgba(110,74,40,.55)', 5], ['#ecd3a0', 3.8]]) { x.strokeStyle = col; x.lineWidth = wd; PATHS.forEach(line); }
  for (const [r, col] of [[LAKE.r + 2.2, '#f3dfac'], [LAKE.r + 0.6, '#5fbfe6'], [LAKE.r - 4, '#46a6d8']]) blob(x, LAKE.x, LAKE.z, r, col, 'rgba(60,50,30,.5)', r > LAKE.r + 1 ? 0.5 : 0);
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 0.6; for (const [a, b] of [[-6, -5], [5, 2], [-3, 7], [6, -8]]) { x.beginPath(); x.moveTo(LAKE.x + a - 2, LAKE.z + b); x.quadraticCurveTo(LAKE.x + a, LAKE.z + b - 1.4, LAKE.x + a + 2, LAKE.z + b); x.stroke(); }
  for (const p of PONDS) blob(x, p.x, p.z, p.r, p.ice ? '#a9dcf4' : '#4e6460', p.ice ? 'rgba(255,255,255,.9)' : 'rgba(40,44,36,.5)', 0.8);
  // Kulisse von hinten nach vorn stempeln; der Wald wird ausgedünnt, damit man die Karte noch lesen kann
  const list = map.decor.filter((d) => STAMP[d.t] && (d.t !== 'tree' && d.t !== 'pine' && d.t !== 'deadtree' && d.t !== 'rock' && d.t !== 'redrock' && d.t !== 'palm' && d.t !== 'snowpine' || hash(d.x, d.z) < (d.t === 'rock' || d.t === 'redrock' ? 0.4 : 0.75))).sort((a, b) => a.z - b.z);
  const cache = {}, U = 4;
  list.forEach((d) => {
    const key = d.t + (d.roof || ''), s = 0.36 * (SIZE[d.t] || 1) * (0.85 + hash(d.z, d.x) * 0.35);
    if (!cache[key]) { const [k, kc] = cnv(30 * U, 30 * U); kc.scale(U, U); kc.translate(15, 24); STAMP[d.t](kc, d.roof); cache[key] = k; }
    x.drawImage(cache[key], d.x - 15 * s, d.z - 24 * s, 30 * s, 30 * s);
  });
  clouds(x, w, h, 7);
  return c;
}
// Wolkenkranz: hier endet das Tal
function clouds(x, w, h, deep) {
  const puff = (a, b, r, k) => blob(x, a, b, r, k ? '#ffffff' : '#dcebf7', '', 0), n = Math.round(w / 5);
  for (const k of [0, 1]) for (let i = 0; i <= n; i++) for (const [a, b] of [[i / n * w, 0], [i / n * w, h], [0, i / n * h], [w, i / n * h]]) {
    const r = deep * (0.6 + hash(i + a, b + k) * 0.75), o = k * -deep * 0.32, cx = a === 0 ? o : a === w ? w - o : a, cz = b === 0 ? o : b === h ? h - o : b; puff(cx, cz, r, k);
  }
}
const THEME = {   // Boden, Rand, Fels ringsum
  cave: ['#c9a886', '#f0d9b4', '#4b3946'], crypt: ['#b3a9cc', '#dcd4ee', '#2f2745'], temple: ['#7fd2cb', '#d2f6ec', '#17465a'], ice: ['#dbeefb', '#ffffff', '#41608c'],
  prolog: ['#dcb98a', '#f4deb6', '#47704b'], sky: ['#a9d78a', '#d9f2b4', '#8fc8ee'],
};
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
function paintArea(map) {
  const { w, h } = map, [m, mc] = cnv(w, h), img = mc.createImageData(w, h), shut = map.doorOpen;
  if (map.doors) map.doorOpen = new Set(map.doors.map((_, i) => i));   // Tore zeichnet die Karte selbst
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) img.data.set([255, 255, 255, map.walkableCell(i, j) ? 255 : 0], (j * w + i) * 4);
  if (map.doors) map.doorOpen = shut;
  mc.putImageData(img, 0, 0);
  const [c, x] = cnv(w * PX, h * PX); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.filter = 'blur(2px)'; x.drawImage(m, 0, 0, c.width, c.height); x.filter = 'none';
  const T = THEME[map.sky ? 'sky' : map.def?.prolog ? 'prolog' : map.theme] || THEME.crypt, [floor, rim, rock] = T.map(rgb), out = x.getImageData(0, 0, c.width, c.height), D = out.data, W = c.width;
  const src = new Uint8Array(W * c.height); for (let i = 0; i < src.length; i++) src[i] = D[i * 4 + 3];
  let lo = 1e9, hi = -1e9; const ground = map.groundAt, hs = ground && new Float32Array(w * h);
  if (hs) for (let i = 0; i < hs.length; i++) if (map.grid[i] === 1) { hs[i] = ground(i % w + 0.5, Math.floor(i / w) + 0.5); lo = Math.min(lo, hs[i]); hi = Math.max(hi, hs[i]); }
  const drop = map.sky ? 16 : 7;   // Kante unter dem Boden: Inseln schweben hoch, Höhlenwände sind niedrig
  for (let j = 0; j < c.height; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, a = src[k]; let col;
    if (a > 118) {
      col = a < 190 ? rim : floor;
      if (hs && hi > lo) { const y = hs[Math.min(h - 1, Math.floor(j / PX)) * w + Math.min(w - 1, Math.floor(i / PX))]; col = mix(col, rock, 0.36 * (1 - (y - lo) / (hi - lo))); }
      const n = (hash(i >> 2, j >> 2) - 0.5) * 9; col = col.map((v) => v + n);
    } else {
      const up = j >= drop ? src[k - drop * W] : 0;
      col = up > 118 ? mix(floor, map.sky ? [120, 92, 70] : rock, map.sky ? 0.75 : 0.55) : mix(rock, map.sky ? [255, 255, 255] : [0, 0, 0], map.sky ? hash(i >> 5, j >> 4) * 0.08 : a > 8 ? 0.2 : hash(i >> 3, j >> 3) * 0.08);
    }
    D[k * 4] = col[0]; D[k * 4 + 1] = col[1]; D[k * 4 + 2] = col[2]; D[k * 4 + 3] = 255;
  }
  x.putImageData(out, 0, 0); x.scale(PX, PX);
  if (map.sky) clouds(x, w, h, 5);
  return c;
}
const PAINT = new Map();
const picture = (map) => { if (!PAINT.has(map.id)) PAINT.set(map.id, map.id === 'welt' ? paintWorld(map) : paintArea(map)); return PAINT.get(map.id); };

// ------------------------------------------------------------------ Fenster
const LABELS = [['forest', 66, 186], ['hills', 372, 184], ['moor', 66, 58], ['meadow', 76, 268], ['autumn', 166, 158], ['coast', 262, 384], ['frost', 330, 40]];
// Totenkopf für Elite-Gegner, auch in der kleinen Karte
export function skull(c, x, y, r) {
  c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.lineJoin = 'round';
  c.beginPath(); c.arc(0, -2, 8.5, 2.5, 0.64 + TAU); c.lineTo(5, 9); c.lineTo(-5, 9); c.closePath();
  c.fillStyle = '#fff6e6'; c.fill(); c.strokeStyle = '#6a1524'; c.lineWidth = 2.6; c.stroke();
  c.fillStyle = '#6a1524'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 3.5, -1.5, 2.4, 0, TAU); c.fill(); }
  c.beginPath(); c.moveTo(0, 2); c.lineTo(-1.5, 4.6); c.lineTo(1.5, 4.6); c.fill(); c.restore();
}

export class WorldMap {
  constructor(hud) { this.hud = hud; this.g = hud.g; this.pos = new Map(); this.t = 0; }
  get open() { return !!this.hud.wins.map; }
  show() {
    const w = this.hud.window('map', `${gi('karte')} Karte`, 0, 0); this.w = w; w.classList.add('map-window');
    const b = w.querySelector('.wbody');
    b.innerHTML = `<div class="map-view"><canvas></canvas><div class="map-tabs"></div><div class="map-tools"><button data-z="1.5" title="Näher heran">+</button><button data-z="0.667" title="Weiter weg">−</button><button data-me="1" title="Auf mich zentrieren">${gi('ziel')}</button></div><div class="map-hint">Klicken: hinlaufen · Ziehen: verschieben · Mausrad: Zoom</div></div><div class="map-side"><div class="map-group"></div><div class="map-legend"></div></div>`;
    this.cv = b.querySelector('canvas'); this.side = b.querySelector('.map-group'); this.sideKey = ''; this.flag = null;
    b.querySelector('.map-tools').addEventListener('click', (e) => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.me) this.center(); else this.zoomAt(Number(t.dataset.z)); });
    w.style.left = Math.max(0, (innerWidth - w.offsetWidth) / 2) + 'px'; w.style.top = Math.max(0, (innerHeight - w.offsetHeight) / 2) + 'px';
    this.bind(); this.view(this.g.map.id); this.group(); this.draw(0);
  }
  mapChanged() { if (this.open) { this.flag = null; this.view(this.g.map.id); } }
  view(id) {
    this.id = id; this.map = id === this.g.map.id ? this.g.map : getMap(id); this.img = picture(this.map);
    const tabs = this.w.querySelector('.map-tabs'), here = this.g.map; tabs.innerHTML = '';
    if (here.id !== 'welt') for (const [k, name] of [[here.id, here.name], ['welt', 'Wolkenhain-Tal']]) { const t = document.createElement('button'); t.textContent = name; t.className = k === id ? 'on' : ''; t.onclick = () => this.view(k); tabs.appendChild(t); }
    this.w.querySelector('.map-legend').innerHTML = this.legend();
    this.resize(); const m = this.map; this.k = this.min; this.cx = m.w / 2; this.cz = m.h / 2; this.clamp();
  }
  legend() {
    const row = (c, t) => `<span><i style="background:${c}"></i>${t}</span>`;
    return this.id === 'welt' ? row('#6a4a9a', 'Dungeon') + row('#1fb4d8', 'Aufwind') + row('#c98af0', 'Sehenswürdigkeit') + row('#ffdb46', 'Neuer Auftrag') + row('#78ffad', 'Auftrag abgeben') + `<span>${gi('schaedel')} Elite-Gegner</span>` : row('#ff8a3a', 'Gegner in Sicht') + (this.map.sky ? row('#1fb4d8', 'Aufwind') : row('#6a4a9a', 'Ausgang')) + (this.map.doors && this.map.def.weg !== 'finsternis' ? row('#ff5a4a', 'Geschlossenes Tor') : '');
  }
  resize() {
    const r = this.cv.parentNode.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return;
    this.d = d; this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d);
    const pad = this.map.id === 'welt' ? 0 : Math.min(34, this.H * 0.12);   // Dungeons beginnen ganz unten: Platz für den Namen lassen
    this.min = Math.max(0.2, Math.min(this.W / this.map.w, (this.H - pad) / this.map.h)); this.max = 16;
  }
  clamp() {
    this.k = Math.max(this.min, Math.min(this.max, this.k)); const a = this.W / this.k / 2, b = this.H / this.k / 2, { w, h } = this.map;
    this.cx = a * 2 >= w ? w / 2 : Math.max(a, Math.min(w - a, this.cx)); this.cz = b * 2 >= h ? h / 2 : Math.max(b, Math.min(h - b, this.cz));
  }
  sx(x) { return (x - this.cx) * this.k + this.W / 2; }
  sy(z) { return (z - this.cz) * this.k + this.H / 2; }
  zoomAt(f, mx = this.W / 2, my = this.H / 2) { const x = (mx - this.W / 2) / this.k + this.cx, z = (my - this.H / 2) / this.k + this.cz; this.k = Math.max(this.min, Math.min(this.max, this.k * f)); this.cx = x - (mx - this.W / 2) / this.k; this.cz = z - (my - this.H / 2) / this.k; this.clamp(); this.draw(0); }
  center(p = this.place({ id: this.g.myId })) { if (!p) return; this.k = Math.max(this.k, this.min * 2.6); this.cx = p.x; this.cz = p.z; this.clamp(); this.draw(0); }
  bind() {
    const cv = this.cv, pts = new Map(); let moved = 0, gap = 0;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * this.W / r.width, (e.clientY - r.top) * this.H / r.height]; };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, ...at(e)); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; gap = 0; });
    cv.addEventListener('pointermove', (e) => {
      const q = at(e), o = pts.get(e.pointerId); this.mouse = q; if (!o) { cv.classList.toggle('hot', !!this.hit(q)); return; }
      pts.set(e.pointerId, q);
      if (pts.size === 2) { const [a, b] = [...pts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (gap) this.zoomAt(n / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = n; return; }
      moved += Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]); if (moved < 5) return;
      this.cx -= (q[0] - o[0]) / this.k; this.cz -= (q[1] - o[1]) / this.k; this.clamp(); this.draw(0);
    });
    const up = (e) => { const had = pts.delete(e.pointerId); if (had && e.type === 'pointerup' && !pts.size && moved < 5 && e.button === 0) this.click(at(e)); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { this.mouse = null; });
  }
  hit([mx, my]) { return (this.marks || []).find((m) => Math.hypot(this.sx(m.x) - mx, this.sy(m.z) - my) < 15); }
  click(q) {
    const m = this.hit(q), x = m ? m.x : (q[0] - this.W / 2) / this.k + this.cx, z = m ? m.z : (q[1] - this.H / 2) / this.k + this.cz;
    this.walk(x, z);
  }
  walk(x, z) {
    const g = this.g; if (!g.isAlive()) return;
    if (this.id !== g.map.id) return this.hud.note('Dafür musst du erst auf diese Karte wechseln.');
    [x, z] = g.map.nearestWalkable(x, z);
    // im dunklen Labyrinth verrät die Karte keine Wege durch unerforschte Gänge
    const fog = g.world?.wege?.fog; if (fog && fog.getContext('2d').getImageData(Math.floor(x), Math.floor(z), 1, 1).data[3] > 200) return this.hud.note('Dort ist es noch dunkel. Erkunde den Weg zuerst.');
    const route = findPath(g.map, g.px, g.pz, x, z, 60000);
    if (!route?.length) return this.hud.note('Dorthin gibt es gerade keinen Weg.');
    g.stopAttack(); g.setTarget(null); g.intent = null; g.path = route; g.pathGoal = [x, z]; this.flag = { x, z, route }; g.sound.play('click', 0.6); this.draw(0);
  }
  // Wo steht jemand auf der gezeigten Karte? away = eigentlich woanders, steht nur stellvertretend am Eingang
  place(m) {
    const g = this.g, me = m.id === g.myId, map = me ? g.map.id : m.map, own = g.party?.m.find((q) => q.id === g.myId);
    if (map === this.id && (me || map === 'welt' || m.iid === own?.iid)) { const e = me ? { rx: g.px, rz: g.pz, f: g.me?.f } : g.ents.get(m.id); return e ? { x: e.rx, z: e.rz, f: e.f } : { x: m.x, z: m.z, f: m.f }; }
    if (this.id !== 'welt') return null;
    const E = map === 'himmel' || map === 'wal' ? getMap('welt').lifts[0] : instDef(map)?.entrance;
    return E ? { x: E.x, z: E.z, away: true } : null;
  }
  smooth(m, dt) {   // Fernmeldungen kommen einmal je Sekunde, dazwischen gleitet der Punkt
    const p = this.place(m); if (!p) { this.pos.delete(m.id); return null; }
    const o = this.pos.get(m.id); if (!o || o.view !== this.id || Math.hypot(o.x - p.x, o.z - p.z) > 25) { this.pos.set(m.id, { ...p, view: this.id }); return p; }
    const k = Math.min(1, dt * 3.5); o.x += (p.x - o.x) * k; o.z += (p.z - o.z) * k; o.f = p.f; o.away = p.away; return o;
  }
  where(m) {
    const map = m.id === this.g.myId ? this.g.map.id : m.map; if (map === 'welt') return ZONES[zoneAt(m.x, m.z)]?.name || 'Wolkenhain-Tal';
    try { return getMap(map).name; } catch { return 'Unterwegs'; }
  }
  group() {
    if (!this.open) return;
    const g = this.g, P = g.party, me = { id: g.myId, name: g.me?.name || 'Du', cls: g.data?.cls, lvl: g.data?.lvl ?? g.data?.level, x: g.px, z: g.pz };
    const list = P ? P.m : [me];
    const html = `<h4>${P ? `Deine Gruppe <small>${list.length} von 5</small>` : 'Du'}</h4>` + list.map((m) => {
      const self = m.id === g.myId, near = !self && m.map === g.map.id && (m.map === 'welt' || m.iid === list.find((q) => q.id === g.myId)?.iid), C = CLASSES[m.cls] || {};
      return `<button data-id="${m.id}" class="${m.dead ? 'dead' : ''}"><i style="background:${C.color || '#9aa'}">${esc(m.name[0] || '?')}</i><span><b>${self ? 'Du' : esc(m.name)}</b> <small>Lv ${m.lvl ?? ''} ${C.name || ''}</small><em>${m.dead ? 'Gefallen · ' : ''}${esc(this.where(self ? { ...m, x: g.px, z: g.pz } : m))}${near ? ` · ${Math.round(Math.hypot(m.x - g.px, m.z - g.pz))} m` : ''}</em>${m.mhp ? `<u><s style="width:${Math.round(m.hp / m.mhp * 100)}%"></s></u>` : ''}</span></button>`;
    }).join('') + (P ? '<p>Auf einen Namen klicken: Karte springt dorthin.</p>' : '<p>Bist du in einer Gruppe, siehst du hier und auf der Karte, wo alle gerade sind.</p>');
    if (html === this.sideKey) return; this.sideKey = html; this.side.innerHTML = html;
    this.side.onclick = (e) => { const id = Number(e.target.closest('button')?.dataset.id); if (!id) return; const m = id === g.myId ? { id } : g.party?.m.find((q) => q.id === id); if (!m) return; let p = this.place(m); if (!p && this.id !== 'welt') { this.view('welt'); p = this.place(m); } if (p) this.center(p); };
  }
  frame(dt) { if (!this.open) return; this.t += dt; if (this.t < 0.05) return; const t = this.t; this.t = 0; const r = this.cv.parentNode.getBoundingClientRect(); if (Math.abs(r.width - this.W) > 1 || Math.abs(r.height - this.H) > 1) { this.resize(); this.clamp(); } this.draw(t); if ((this.gt = (this.gt || 0) + t) > 0.5) { this.gt = 0; this.group(); } }

  // ---------------------------------------------------------------- Zeichnen
  draw(dt) {
    const c = this.cv.getContext('2d'), { k, map, g } = this, now = performance.now() / 1000, here = this.id === g.map.id, W = this.W, H = this.H; if (!W) return;
    c.setTransform(this.d, 0, 0, this.d, 0, 0); c.fillStyle = map.id === 'welt' ? '#cfe4f4' : THEME[map.sky ? 'sky' : map.def?.prolog ? 'prolog' : map.theme]?.[2] || '#2f2745'; c.fillRect(0, 0, W, H);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(this.img, this.sx(0), this.sy(0), map.w * k, map.h * k);
    const fog = here && g.world?.wege?.fog; if (fog) c.drawImage(fog, this.sx(0), this.sy(0), map.w * k, map.h * k);
    c.textAlign = 'center'; c.lineJoin = 'round'; this.marks = [];
    const z = k / this.min, text = (s, x, y, size, col, line = '#fff8ea', wd = 4, a = 1) => { c.globalAlpha = a; c.font = `800 ${size}px 'Arial Rounded MT Bold', Nunito, 'Trebuchet MS', sans-serif`; c.strokeStyle = line; c.lineWidth = wd; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); c.globalAlpha = 1; };
    const boxes = [], free = (x, y, w, h) => { if (boxes.some((b) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1])) return false; boxes.push([x, y, w, h]); return true; };
    const tag = (s, x, y, size, col, must) => { c.font = `800 ${size}px 'Arial Rounded MT Bold', Nunito, 'Trebuchet MS', sans-serif`; const w = c.measureText(s).width + 6; if (free(x - w / 2, y - size, w, size + 3) || must) text(s, x, y, size, col); };
    // Gruppe zuerst einplanen, damit Ortsnamen ihr ausweichen. Wer woanders ist, steht neben dem Eingang.
    const spots = []; for (const m of g.party?.m || []) if (m.id !== g.myId) { const p = this.smooth(m, dt); if (p) spots.push({ m, p, x: this.sx(p.x), y: this.sy(p.z) }); }
    const me = this.place({ id: g.myId }), used = [];
    if (me) { me.sx = this.sx(me.x); me.sy = this.sy(me.z); if (me.away) me.sx -= 40; used.push({ x: me.sx, y: me.sy }); free(me.sx - 14, me.sy - 14, 28, 44); }
    for (const s of spots) {
      s.ox = s.x; s.oy = s.y; if (s.p.away) { s.x += s.x > W - 130 ? -44 : 44; s.y -= 6; } const bx = s.x, by = s.y;
      for (let i = 0; i < 14 && used.some((u) => Math.abs(u.x - s.x) < 46 && Math.abs(u.y - s.y) < 40); i++) { const a = i * 0.9 - 0.4, r = 34 + i * 4; s.x = bx + Math.cos(a) * r; s.y = by + Math.sin(a) * r; }
      used.push(s); free(s.x - 32, s.y - 20, 64, s.p.away ? 62 : 49);
    }
    // Weg zum Ziel
    const guide = this.hud.guide, trail = (r, col, dash) => { if (!r?.length) return; c.beginPath(); c.moveTo(this.sx(g.px), this.sy(g.pz)); for (const [a, b] of r) c.lineTo(this.sx(a), this.sy(b)); c.setLineDash(dash); c.lineCap = 'round'; c.strokeStyle = '#5a3418'; c.lineWidth = 5; c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke(); c.setLineDash([]); };
    if (here && !fog) trail(guide.route, '#ffe98a', [1, 8]);
    if (this.flag && (!here || g.path !== this.flag.route)) this.flag = null;
    if (this.flag) trail(g.path, '#ffffff', [9, 7]);
    if (map.doors && here && !fog) for (const [i, D] of map.doors.entries()) if (!map.doorOpen?.has(i)) { const [a, b, e, f] = D.r; c.fillStyle = '#ff5a4a'; c.strokeStyle = '#5a1410'; c.lineWidth = 1.5; const w = Math.max(5, (e - a) * k), h = Math.max(5, (f - b) * k); c.fillRect(this.sx((a + e) / 2) - w / 2, this.sy((b + f) / 2) - h / 2, w, h); c.strokeRect(this.sx((a + e) / 2) - w / 2, this.sy((b + f) / 2) - h / 2, w, h); }
    if (map.id === 'welt') this.places(c, z, text, tag); else for (const l of map.landmarks || []) tag(l.name, this.sx(l.x), this.sy(l.z), 14, INK);
    for (const l of map.lifts || []) this.lift(c, this.sx(l.x), this.sy(l.z), now);
    // Elite-Gegner: Totenkopf mit Namen, damit man weiß, wo die besten Waffen warten
    for (const s of map.spawns) { const M = MOBS[s.mob]; if (!M?.skull) continue; const x = this.sx(s.x), y = this.sy(s.z), hov = this.mouse && Math.hypot(x - this.mouse[0], y - this.mouse[1]) < 16; skull(c, x, y, 9); this.marks.push({ x: s.x, z: s.z }); if (hov) { text(M.name, x, y + 24, 13, '#8a1f2e'); text(`Elite · Stufe ${M.lvl}${M.wants ? ` · Waffe für ${CLASSES[M.wants].name}` : ` · Set`}`, x, y + 38, 11, '#5a3a1e', '#fff8ea', 3); } else if (z > 1.4) tag(M.name.split(',')[0], x, y + 23, 12, '#8a1f2e'); }
    // Reviere: beim Heranzoomen steht dran, was dort lebt
    if (z > 1.9) for (const s of map.spawns) { const M = MOBS[s.mob]; if (M && !M.rare && !M.boss && s.n > 1) tag(`${M.name} · ${M.lvl}`, this.sx(s.x), this.sy(s.z), 11.5, '#7a3a1a'); }
    if (here) for (const e of g.ents.values()) {
      if (e.k !== 'm' || e.dead || e.def.skull || (fog && Math.hypot(e.rx - g.px, e.rz - g.pz) > 10) || (z < 1.5 && !e.def.boss && map.id === 'welt')) continue;
      blob(c, this.sx(e.rx), this.sy(e.rz), e.def.boss ? 7 : 3, e.def.boss ? '#ff3a6a' : e.def.aggro ? '#ff8a3a' : '#ffd84a', '#4a1a10', 1.2);
    }
    for (const s of map.npcs) {
      const N = NPCS[s.npc], x = this.sx(s.x), y = this.sy(s.z), mark = here && this.hud.npcMarks?.[s.npc]; if (N?.kind === 'portal' && !N.dungeon) { this.gate(c, x, y, '#6a4a9a'); this.marks.push({ x: s.x, z: s.z }); tag('Ausgang', x, y + 24, 12, INK); }
      if (mark) { blob(c, x, y, 5, mark === '?' ? '#78ffad' : '#ffdb46', '#533319', 1.8); this.marks.push({ x: s.x, z: s.z }); }
      if (z > 3.2 && N && N.kind !== 'gather' && N.kind !== 'portal') tag(N.name, x, y + 14, 11, '#2a5a8a');
    }
    const ev = this.hud.eventTarget; if (here && ev) { c.save(); c.translate(this.sx(ev.x), this.sy(ev.z)); c.scale(1.6 + Math.sin(now * 5) * 0.2, 1.6 + Math.sin(now * 5) * 0.2); c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3 : 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffe066'; c.fill(); c.strokeStyle = '#7a4a10'; c.lineWidth = 1.2; c.stroke(); c.restore(); this.marks.push(ev); }
    const wh = map.id === 'welt' && here && g.world?.whalePosition; if (wh) { blob(c, this.sx(wh.x), this.sy(wh.z), 9, '#244480', '#fff', 2); blob(c, this.sx(wh.x), this.sy(wh.z), 4, '#83fff2', '', 0); tag('Wolkenwal', this.sx(wh.x), this.sy(wh.z) + 23, 13, '#244480', true); }
    if (here && guide.goal) this.pin(c, this.sx(guide.goal.x), this.sy(guide.goal.z), '#ffcf3a', now);
    if (this.flag) this.pin(c, this.sx(this.flag.x), this.sy(this.flag.z), '#ffffff', now);
    // stehen mehrere am selben Fleck, rücken die Bilder auseinander und eine Linie zeigt den echten Ort
    for (const s of spots) if (Math.hypot(s.ox - s.x, s.oy - s.y) > 3) { for (const [col, wd] of [['#2a1a10', 4.5], ['#fff', 2.2]]) { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); c.moveTo(s.ox, s.oy); c.lineTo(s.x, s.y); c.stroke(); } blob(c, s.ox, s.oy, 3.2, '#fff', '#2a1a10', 1.4); }
    for (const s of spots) this.member(c, s, now, text);
    if (me) this.self(c, me.sx, me.sy, me.away ? null : me.f, now, text);
    this.rose(c, W - 40, H - 42);
  }
  places(c, z, text, tag) {
    if (z < 3.4) { const s = Math.min(26, 13 + this.min * 5.5); for (const [id, x, y] of LABELS) { text(ZONES[id].name, this.sx(x), this.sy(y), s, '#5a3a1e', 'rgba(255,248,234,.85)', 5, 0.95); text(ZONES[id].lvl, this.sx(x), this.sy(y) + s * 0.85, s * 0.58, '#8a5a30', 'rgba(255,248,234,.85)', 4, 0.95); } text(ZONES.town.name, this.sx(TOWN.x), this.sy(TOWN.z + 33) + 14, s * 0.92, '#b0402e', '#fff8ea', 5); }
    for (const D of Object.values(DUNGEONS)) { const E = D.entrance, x = this.sx(E.x), y = this.sy(E.z); this.gate(c, x, y - 4, '#6a4a9a'); this.marks.push({ x: E.x, z: E.z }); tag(D.name, x, y + 24, 13, '#4a2a7a', !this.g.party); if (z > 1.4) text('Stufe ' + D.rec, x, y + 37, 11, '#7a5aa8', '#fff8ea', 3); }
    for (const l of this.map.landmarks) { const x = this.sx(l.x), y = this.sy(l.z), a = this.mouse && Math.hypot(x - this.mouse[0], y - this.mouse[1]) < 14; poly(c, [[x, y - 7], [x + 6, y], [x, y + 7], [x - 6, y]], '#d8a8ff', '#3a1a5a', 1.6); this.marks.push({ x: l.x, z: l.z }); if (a) text(l.name, x, y + 20, 13, '#5a2a7a'); else if (z > 1.4) tag(l.name, x, y + 20, 12, '#5a2a7a'); }
  }
  gate(c, x, y, col) { c.beginPath(); c.moveTo(x - 9, y + 10); c.lineTo(x - 9, y - 2); c.arc(x, y - 2, 9, Math.PI, 0); c.lineTo(x + 9, y + 10); c.closePath(); c.fillStyle = '#e8ddc8'; c.fill(); c.strokeStyle = '#2a1840'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(x - 5, y + 9.500); c.lineTo(x - 5, y); c.arc(x, y - 1, 5, Math.PI, 0); c.lineTo(x + 5, y + 9.500); c.closePath(); c.fillStyle = col; c.fill(); }
  lift(c, x, y, now) { blob(c, x, y, 6.5, '#1fb4d8', '#fff', 1.6); c.strokeStyle = '#fff'; c.lineWidth = 1.7; c.beginPath(); c.arc(x, y, 3.2, now * 3, now * 3 + 4.4); c.stroke(); }
  pin(c, x, y, col, now) { const b = Math.abs(Math.sin(now * 2.6)) * 4; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y, 5, 2.2, 0, 0, TAU); c.fill(); y -= b; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 4, y - 7, x - 9, y - 10, x - 9, y - 16); c.arc(x, y - 16, 9, Math.PI, 0); c.bezierCurveTo(x + 9, y - 10, x + 4, y - 7, x, y); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); blob(c, x, y - 16, 3.6, '#d8445a', INK, 1.4); }
  member(c, { m, p, x, y }, now, text) {
    const col = m.dead ? '#8a8f98' : CLASSES[m.cls]?.color || '#9aa';
    if (!p.away) this.marks.push({ x: p.x, z: p.z, m });
    if (p.f !== undefined && !m.dead) { c.save(); c.translate(x, y); c.rotate(Math.PI - p.f); poly(c, [[-5, -11], [0, -18], [5, -11]], col, '#fff', 1.6); c.restore(); }
    const r = 11 + (m.dead ? Math.sin(now * 5) * 1.5 : 0); blob(c, x, y, r + 1.5, '#2a1a10', '', 0); blob(c, x, y, r, '#fff', '', 0); blob(c, x, y, r - 2.5, col, '', 0);
    c.fillStyle = '#fff'; c.strokeStyle = 'rgba(30,20,10,.65)'; c.lineWidth = 2.5; c.font = '900 12px sans-serif'; c.strokeText(m.dead ? '✕' : m.name[0].toUpperCase(), x, y + 4.4); c.fillText(m.dead ? '✕' : m.name[0].toUpperCase(), x, y + 4.4);
    text(m.name, x, y + 26, 13, m.dead ? '#8a2a2a' : '#1d6b3a', '#ffffff', 4.5); if (p.away) text(this.where(m), x, y + 39, 11, '#4a2a7a', '#ffffff', 3.5);
    if (m.mhp && !m.dead) { c.fillStyle = '#2a1a10'; c.fillRect(x - 13, y - 19 - (p.f !== undefined ? 4 : 0), 26, 5); c.fillStyle = m.hp / m.mhp < 0.35 ? '#ff4d4d' : '#5ad06a'; c.fillRect(x - 12, y - 18 - (p.f !== undefined ? 4 : 0), 24 * m.hp / m.mhp, 3); }
  }
  self(c, x, y, f, now, text) {
    const q = (now * 0.8) % 1; c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - q)})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 10 + q * 20, 0, TAU); c.stroke();
    if (f === null || f === undefined) blob(c, x, y, 8, '#ff5a3a', '#fff', 2.5); else { c.save(); c.translate(x, y); c.rotate(Math.PI - f); c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 10); c.lineTo(0, 4.5); c.lineTo(-10, 10); c.closePath(); c.strokeStyle = '#2a1810'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#ff5a3a'; c.fill(); c.restore(); }
    text('Du', x, y + 27, 13, '#c03a1a', '#ffffff', 4.5);
  }
  rose(c, x, y) { blob(c, x, y, 21, 'rgba(255,248,234,.88)', INK, 2); poly(c, [[x, y - 17], [x + 5, y], [x - 5, y]], '#d8445a', INK, 1.2); poly(c, [[x, y + 17], [x + 5, y], [x - 5, y]], '#fff', INK, 1.2); c.fillStyle = INK; c.font = '900 10px sans-serif'; c.fillText('N', x + 11, y - 7); }
}
