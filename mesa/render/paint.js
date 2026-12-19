// Kleine Zeichen-Helfer für prozedurale Sprites.

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
// amt > 0 aufhellen, < 0 abdunkeln
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  if (amt >= 0) return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  return rgbToHex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}
export function circ(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
}
export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
export function fill(ctx, c) {
  ctx.fillStyle = c;
  ctx.fill();
}
export function stroke(ctx, c, w) {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.stroke();
}
export function vgrad(ctx, y0, y1, c0, c1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}
export function rgrad(ctx, x, y, r, c0, c1, x1 = x, y1 = y) {
  const g = ctx.createRadialGradient(x1, y1, 0, x, y, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Dunkle Umrandung wie bei handgezeichneten Sprites: Silhouette in 8 Richtungen versetzen.
const tmpCache = new Map();
function tmpFor(w, h, k) {
  const key = w + 'x' + h + k;
  if (!tmpCache.has(key)) tmpCache.set(key, makeCanvas(w, h));
  return tmpCache.get(key);
}
export function outline(src, width = 2.2, color = '#2a1810') {
  const w = src.width, h = src.height;
  const sil = tmpFor(w, h, 's');
  const sctx = sil.getContext('2d');
  sctx.clearRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(src, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = color;
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  const out = makeCanvas(w, h);
  const o = out.getContext('2d');
  const d = width, dd = width * 0.72;
  for (const [x, y] of [[d, 0], [-d, 0], [0, d], [0, -d], [dd, dd], [-dd, dd], [dd, -dd], [-dd, -dd]]) o.drawImage(sil, x, y);
  o.drawImage(src, 0, 0);
  return out;
}

export class LRU {
  constructor(max) { this.max = max; this.m = new Map(); }
  get(k) {
    const v = this.m.get(k);
    if (v !== undefined) { this.m.delete(k); this.m.set(k, v); }
    return v;
  }
  set(k, v) {
    this.m.set(k, v);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value);
  }
}
