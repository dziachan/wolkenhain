// Prunkvolle Ausrüstung im NosTale-Stil: flache Silhouetten mit Metall-Rahmen und farbiger Einlage,
// mehrlagig extrudiert, optional gebogen. Alles in Modell-Metern.
import * as THREE from 'three';
import { part, geo, shadeHex, outlineMat } from './toon.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const GOLD = '#f2c14c', GOLD_D = '#b8862a', STEEL = '#d8dee6', DARKM = '#2a2430';

// ---------------------------------------------------------------- Polygone
// Linienzug aus Stützpunkten; Einträge [x, y] oder ['q', cx, cy, x, y] (quadratische Kurve)
export function poly(cmds, seg = 6) {
  const out = [];
  let last = null;
  for (const c of cmds) {
    if (c[0] === 'q') {
      const [, cx, cy, x, y] = c;
      for (let i = 1; i <= seg; i++) {
        const t = i / seg, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
        out.push([a * last[0] + b * cx + d * x, a * last[1] + b * cy + d * y]);
      }
      last = [x, y];
    } else { out.push([c[0], c[1]]); last = c; }
  }
  return out;
}
// an der y-Achse spiegeln: rechte Hälfte (von oben nach unten) -> ganze Form
export function mirror(half) {
  const right = half.map(([x, y]) => [x, y]);
  const left = half.slice().reverse().map(([x, y]) => [-x, y]);
  return dedupe([...right, ...left]);
}
// doppelte und geschlossene Punkte entfernen (sonst zerfällt der Versatz)
export function dedupe(P) {
  const out = [];
  for (const p of P) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5) out.push(p); }
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-5) out.pop();
  return out;
}
function area(P) { let a = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
// nach innen versetzen (Gehrung begrenzt, damit Spitzen nicht ausreißen)
export function inset(P, d) {
  P = dedupe(P);
  const ccw = area(P) > 0 ? 1 : -1;
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n];
    const e1 = [p1[0] - p0[0], p1[1] - p0[1]], e2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    // Innennormale (bei Gegenuhrzeigersinn links)
    const n1 = [-e1[1] / l1 * ccw, e1[0] / l1 * ccw], n2 = [-e2[1] / l2 * ccw, e2[0] / l2 * ccw];
    let bx = n1[0] + n2[0], by = n1[1] + n2[1];
    const bl = Math.hypot(bx, by) || 1;
    bx /= bl; by /= bl;
    const cos = Math.max(0.35, bx * n1[0] + by * n1[1]);
    const m = Math.min(d / cos, d * 2.2);
    out.push([p1[0] + bx * m, p1[1] + by * m]);
  }
  return out;
}
function shapeOf(P) {
  const s = new THREE.Shape();
  s.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]);
  s.closePath();
  return s;
}
function extrude(P, depth, bevel) {
  P = dedupe(P);
  const g = new THREE.ExtrudeGeometry(shapeOf(P), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// Geometrie um die Y-Achse biegen (für Platten, die sich um Körper oder Schulter legen)
// Dreiecke unterteilen (sonst bleiben die großen Deckflächen beim Biegen flach)
function subdivide(g, levels) {
  let src = g.index ? g.toNonIndexed() : g;
  let P = Array.from(src.attributes.position.array);
  for (let l = 0; l < levels; l++) {
    const out = [];
    for (let i = 0; i < P.length; i += 9) {
      const a = P.slice(i, i + 3), b = P.slice(i + 3, i + 6), c = P.slice(i + 6, i + 9);
      const ab = a.map((v, k) => (v + b[k]) / 2), bc = b.map((v, k) => (v + c[k]) / 2), ca = c.map((v, k) => (v + a[k]) / 2);
      out.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
    }
    P = out;
  }
  const n = new THREE.BufferGeometry();
  n.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return n;
}
export function bend(g, R) {
  if (!R) return g;
  g = subdivide(g, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = x / R, r = R - z;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), R - Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- Rahmen + Einlage
// P: Umriss; o.frame (Metall), o.fill (Einlage), o.rim (Zierlinie), o.depth, o.w (Rahmenbreite), o.bend, o.glow
export function framed(key, P, o = {}) {
  const g = new THREE.Group();
  const d = o.depth ?? 0.02, w = o.w ?? 0.012;
  const k = key + '|' + d + '|' + w + '|' + (o.bend || 0);
  const bev = Math.min(0.004, d * 0.2), D = d + bev * 2;   // Rahmen ist durch die Fase dicker
  const outer = geo('orn' + k + 'a', () => bend(extrude(P, d, bev), o.bend));
  const fm = part(outer, o.frame || GOLD, { outline: false });
  // Umriss über weiche Normalen, sonst reißt er an den Kanten auf
  const og = geo('orn' + k + 'o', () => { const c = new THREE.BufferGeometry(); c.setAttribute('position', outer.attributes.position.clone()); c.setIndex(outer.index ? outer.index.clone() : null); const m = mergeVertices(c, 1e-4); m.computeVertexNormals(); return m; });
  fm.add(new THREE.Mesh(og, outlineMat(o.ow ?? 0.006)));
  g.add(fm);
  if (o.fill) {
    const P1 = inset(P, w);
    const inner = geo('orn' + k + 'b', () => bend(extrude(P1, D + 0.006, 0), o.bend));
    g.add(part(inner, o.fill, { outline: false, emissive: o.glow || undefined }));
    if (o.rim) {
      const P2 = inset(P, w * 1.5);
      const rim = geo('orn' + k + 'c', () => bend(extrude(P2, D + 0.012, 0), o.bend));
      g.add(part(rim, o.rim, { outline: false, emissive: o.rimGlow || undefined }));
      const P3 = inset(P, w * 2.1);
      const core = geo('orn' + k + 'd', () => bend(extrude(P3, D + 0.018, 0), o.bend));
      g.add(part(core, o.fill, { outline: false, emissive: o.glow || undefined }));
    }
  }
  return g;
}
// geschliffener Edelstein (Oktaeder, leuchtend)
export function gem(col, r = 0.025, glow = true) {
  const m = part(geo('ogem' + r, () => new THREE.OctahedronGeometry(r, 0)), col, { ow: 0.003, emissive: glow ? col : undefined });
  m.scale.z = 0.6;
  return m;
}
// Fassung: Goldring um einen Edelstein
export function setGem(col, r = 0.025, frame = GOLD) {
  const g = new THREE.Group();
  const ring = part(geo('oset' + r, () => new THREE.TorusGeometry(r * 1.25, r * 0.35, 6, 16)), frame, { ow: 0.003 });
  g.add(ring, gem(col, r));
  return g;
}
export { shadeHex };
