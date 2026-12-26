// Low-Poly-Requisiten mit Vertexfarben (knubbelige Bäume, lila Felsen, Zäune, Möbel …).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/rng.js';
import { shade } from './paint.js';

const tmpC = new THREE.Color();

// Teilgeometrie: Farbe (mit Höhenverlauf) + Transformation
function part(geo, color, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, grad = 0.25, jitter = 0, seed = 1, dark = null, smooth = false } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (jitter) {
    const r = mulberry32(seed);
    const p = g.attributes.position;
    const map = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!map.has(k)) map.set(k, [(r() - 0.5) * jitter, (r() - 0.5) * jitter, (r() - 0.5) * jitter]);
      const d = map.get(k);
      p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
    }
  }
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  g.applyMatrix4(m);
  // Normalen: runde Teile (Laub) weich schattiert, Kanten (Holz, Stein) facettiert
  if (smooth) {
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g = mergeVertices(g, 1e-3);
    g.computeVertexNormals();
    g = g.toNonIndexed();
  } else g.computeVertexNormals();
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const base = new THREE.Color(color);
  const low = dark ? new THREE.Color(dark) : base.clone().multiplyScalar(1 - grad);
  const high = base.clone().lerp(new THREE.Color('#ffffff'), grad * 0.5);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const h = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bb.min.y) / h;
    tmpC.copy(low).lerp(high, t);
    col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

function merge(parts) {
  return mergeGeometries(parts, false);
}

const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs);

// Dieselben Bauteile und Farbverläufe für Häuser und städtische Sonderbauten.
export { part, merge, box, cyl, ico, cone, sph, beam, potParts, archGeo };

// ------------------------------------------------------------ Natur
const TREE_GREENS = [['#88bc56', '#296258'], ['#acbe5c', '#377653'], ['#60ab63', '#20544e']];
export function treeGeo(v = 0, pal = TREE_GREENS[v % 3]) {
  // runder Anime-Baum: geschwungener Stamm mit Wurzeln, Krone aus weichen Laubbällen
  const [c, d] = pal;
  const leaf = (r, x, y, z, k) => part(ico(r, 2), c, { x, y, z, sy: .86, jitter: .14, seed: k + v, dark: d, smooth: true, grad: 0.32 });
  return merge([
    part(cyl(0.2, 0.36, 2.0, 9), '#8a5a32', { y: 1.0, dark: '#5a3a1e', rz: 0.04 }),
    part(cyl(0.06, 0.16, 0.7, 6), '#7a4e2a', { x: 0.3, y: 0.15, z: 0.1, rz: -1.1, dark: '#5a3a1e' }),
    part(cyl(0.06, 0.16, 0.7, 6), '#7a4e2a', { x: -0.25, y: 0.15, z: -0.2, rz: 1.1, ry: 0.6, dark: '#5a3a1e' }),
    part(cyl(0.07, 0.12, 0.9, 6), '#8a5a32', { x: 0.4, y: 1.8, rz: -0.75 }),
    leaf(1.25, 0, 2.75, 0, 3),
    leaf(0.95, 0.95, 2.35, 0.3, 5),
    leaf(0.95, -0.9, 2.4, -0.2, 7),
    leaf(0.85, 0.2, 3.55, 0.1, 9),
    leaf(0.8, -0.25, 2.45, 0.9, 11),
    leaf(0.75, 0.35, 2.5, -0.85, 13),
    leaf(0.6, 0.85, 3.2, -0.2, 15),
    leaf(.62, -.88, 3.04, .36, 16),
    leaf(.58, .86, 2.92, .74, 17),
    leaf(.46, -.42, 3.42, -.52, 18),
  ]);
}
export function pineGeo(v = 0) {
  const c = ['#4a7e50', '#3e7048', '#568a56'][v % 3];
  return merge([
    part(cyl(0.16, 0.26, 1.2, 8), '#7a4a2a', { y: 0.6, dark: '#4a2a1a' }),
    part(cone(1.55, 1.8, 14), c, { y: 1.9, dark: '#1f5a32', smooth: true }),
    part(cone(1.2, 1.6, 14), c, { y: 2.85, dark: '#24603a', smooth: true }),
    part(cone(0.85, 1.4, 14), c, { y: 3.75, dark: '#2a6a40', smooth: true }),
    part(cone(0.45, 0.8, 12), c, { y: 4.5, dark: '#2a6a40', smooth: true }),
  ]);
}
export function blossomGeo() {
  const leaf = (r, col, x, y, z, k, dk) => part(ico(r, 3), col, { x, y, z, jitter: 0.05, seed: k, dark: dk, smooth: true, grad: 0.3 });
  return merge([
    part(cyl(0.2, 0.34, 2.0, 9), '#7a4a3a', { y: 1.0, dark: '#4a2a1e' }),
    part(cyl(0.07, 0.12, 0.9, 6), '#7a4a3a', { x: -0.4, y: 1.85, rz: 0.75 }),
    leaf(1.3, '#efc4c8', 0, 2.8, 0, 13, '#c88890'),
    leaf(1.0, '#f4d6d4', 1.0, 2.4, 0.3, 14, '#c88890'),
    leaf(1.0, '#e6b0b8', -0.9, 2.5, -0.3, 15, '#b87480'),
    leaf(0.85, '#f8e2dc', 0.1, 3.6, 0, 16, '#c88890'),
    leaf(0.75, '#ecc6c8', -0.2, 2.5, 0.9, 17, '#b87480'),
  ]);
}
export function deadTreeGeo(v = 0) {
  return merge([
    part(cyl(0.16, 0.34, 2.6, 6), '#6a5a6a', { y: 1.3, rz: 0.08, dark: '#3a2e3a' }),
    part(cyl(0.06, 0.12, 1.4, 5), '#6a5a6a', { x: 0.45, y: 2.3, rz: -0.9 }),
    part(cyl(0.05, 0.1, 1.1, 5), '#6a5a6a', { x: -0.4, y: 2.0, rz: 0.9 }),
    part(cyl(0.04, 0.08, 0.9, 5), '#6a5a6a', { x: 0.1, y: 2.9, z: 0.3, rx: 0.6 }),
  ]);
}
export function rockGeo(v = 0) {
  const c = ['#9a93b5', '#8a86a8', '#a7a0bd'][v % 3];
  return merge([
    part(new THREE.DodecahedronGeometry(0.8, 0), c, { y: 0.35, sx: 1.25, sy: 0.85, jitter: 0.25, seed: 20 + v, dark: '#5f5878' }),
    part(new THREE.DodecahedronGeometry(0.45, 0), c, { x: 0.7, y: 0.18, z: 0.3, jitter: 0.15, seed: 30 + v, dark: '#5f5878' }),
  ]);
}
export function bushGeo(v = 0) {
  const parts = [
    part(ico(0.6, 3), '#6a9a4c', { y: 0.45, jitter: 0.04, seed: 40 + v, dark: '#34582e', smooth: true }),
    part(ico(0.45, 3), '#7aa654', { x: 0.5, y: 0.35, z: 0.1, jitter: 0.04, seed: 41 + v, dark: '#34582e', smooth: true }),
    part(ico(0.42, 3), '#5e8e48', { x: -0.45, y: 0.33, z: -0.1, jitter: 0.04, seed: 42 + v, dark: '#34582e', smooth: true }),
  ];
  if (v !== 1) for (const [x, y, z] of [[0.2, 0.9, 0.35], [-0.3, 0.7, 0.4], [0.6, 0.6, 0.35], [-0.1, 0.8, -0.4]]) parts.push(part(ico(0.08, 2), v === 2 ? '#ffe066' : '#ff4d5a', { x, y, z, smooth: true }));
  return merge(parts);
}
export function bigShroomGeo(v = 0) {
  const cap = ['#e2524a', '#5aa8e8', '#b47ae0'][v % 3];
  const parts = [
    part(cyl(0.28, 0.36, 1.4, 8), '#fff1d8', { y: 0.7, dark: '#d8c2a0' }),
    part(new THREE.SphereGeometry(1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap, { y: 1.3, sy: 0.75, dark: null, smooth: true }),
    part(cyl(1.1, 1.1, 0.08, 12), '#f0dcc0', { y: 1.3 }),
  ];
  for (const [a, r, s] of [[0.3, 0.6, 0.16], [2.1, 0.7, 0.14], [3.8, 0.55, 0.18], [5.2, 0.3, 0.12], [1.2, 0.2, 0.13]])
    parts.push(part(sph(s, 6, 4), '#ffffff', { x: Math.cos(a) * r, y: 1.3 + Math.sqrt(Math.max(0, 1 - (r / 1.1) ** 2)) * 0.82, z: Math.sin(a) * r, sy: 0.5 }));
  return merge(parts);
}
export function reedGeo() {
  const parts = [];
  const r = mulberry32(50);
  for (let k = 0; k < 6; k++) parts.push(part(cone(0.06, 1 + r() * 0.8, 4), '#5a7a4a', { x: (r() - 0.5) * 0.6, y: 0.5, z: (r() - 0.5) * 0.6, rz: (r() - 0.5) * 0.3 }));
  return merge(parts);
}
export function stalagmiteGeo() {
  return merge([part(cone(0.35, 1.4, 6), '#7a6a5a', { y: 0.7, jitter: 0.08, seed: 60, dark: '#4a3a30' }), part(cone(0.18, 0.7, 5), '#7a6a5a', { x: 0.35, y: 0.35, z: 0.1 })]);
}
export function pebblesGeo() {
  return merge([part(new THREE.DodecahedronGeometry(0.18, 0), '#8a7a6a', { y: 0.08 }), part(new THREE.DodecahedronGeometry(0.12, 0), '#9a8a7a', { x: 0.25, y: 0.06, z: 0.1 }), part(new THREE.DodecahedronGeometry(0.1, 0), '#7a6a5a', { x: -0.15, y: 0.05, z: 0.2 })]);
}
export function bonesGeo() {
  return merge([
    part(cyl(0.05, 0.05, 0.6, 5), '#efe6d0', { y: 0.05, rz: Math.PI / 2, ry: 0.4 }),
    part(cyl(0.05, 0.05, 0.5, 5), '#efe6d0', { x: 0.2, y: 0.05, z: 0.2, rz: Math.PI / 2, ry: -0.8 }),
    part(sph(0.18, 8, 6), '#f4ecd8', { x: -0.25, y: 0.15, z: 0.05, sy: 0.85 }),
  ]);
}

// ------------------------------------------------------------ Stadt
export function fenceGeo() {
  return merge([
    part(box(0.16, 1.0, 0.16), '#a8723f', { x: -0.7, y: 0.5, dark: '#6a4220' }),
    part(box(0.16, 1.0, 0.16), '#a8723f', { x: 0.7, y: 0.5, dark: '#6a4220' }),
    part(box(1.6, 0.12, 0.08), '#c08a4f', { y: 0.75 }),
    part(box(1.6, 0.12, 0.08), '#c08a4f', { y: 0.4 }),
  ]);
}
export function lampGeo() {
  return merge([
    part(cyl(0.074, 0.14, 2.65, 8), '#1f5062', { y: 1.32 }),
    part(cyl(.185, .19, .16), '#e4a344', { y: .64 }),
    part(cyl(.27, .14, .19), '#e4a344', { y: 2.48 }),
    part(cyl(.24, .26, .12), '#e4a344', { y: 2.98 }),
    part(ico(.12), '#f9c98b', { y: 3.43, sy: 1.7 }),
    ...[-1, 1].flatMap(s => [
      part(box(.51, .92, .055), '#1f7284', { x: s * .37, y: 1.871 }),
      part(box(.366, .366, .05), '#edd078', { x: s * .37, y: 1.427, rz: .785 }),
      part(box(.244, .244, .068), '#ffe9a7', { x: s * .37, y: 1.835, rz: .785 }),
      part(box(.162, .162, .08), '#40cec5', { x: s * .37, y: 1.835, rz: .785 }),
      part(box(.68, .067, .077), '#e4a344', { x: s * .364, y: 2.353 }),
    ]),
    part(cyl(0.2, 0.26, 0.15, 6), '#3a4a5a', { y: 0.07 }),
    part(box(0.36, 0.42, 0.36), '#ffe9a0', { y: 2.75, grad: 0 }),
    part(cone(0.32, 0.3, 4), '#2a6a7a', { y: 3.1, ry: Math.PI / 4 }),
  ]);
}
export function fountainGeo() {
  const parts = [
    part(cyl(3.1, 3.3, 0.7, 20), '#cfc4b0', { y: 0.35, dark: '#a0947c' }),
    part(cyl(2.7, 2.7, 0.2, 20), '#5fb8e8', { y: 0.62, grad: 0 }),
    part(cyl(0.45, 0.6, 1.6, 10), '#d8cdb8', { y: 1.2 }),
    part(cyl(1.3, 0.5, 0.35, 14), '#d8cdb8', { y: 2.0 }),
    part(cyl(1.15, 1.15, 0.1, 14), '#7fd0ff', { y: 2.16, grad: 0 }),
    part(cyl(0.12, 0.2, 0.6, 8), '#d8cdb8', { y: 2.45 }),
    part(sph(0.22, 8, 6), '#ffe066', { y: 2.85 }),
  ];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; parts.push(part(box(0.5, 0.25, 0.35), '#bfb39c', { x: Math.cos(a) * 3.15, y: 0.78, z: Math.sin(a) * 3.15, ry: -a })); }
  return merge(parts);
}
export function windmillBodyGeo() {
  return merge([
    part(cyl(1.6, 2.3, 6, 10), '#f4ead4', { y: 3, dark: '#cdbf9f' }),
    part(cone(2.2, 2.4, 10), '#d0453b', { y: 7.2, dark: '#8a2a24' }),
    part(box(0.9, 1.5, 0.2), '#8a5226', { y: 0.75, z: 2.1, rx: -0.12 }),
    part(box(0.7, 0.7, 0.2), '#5fa8e0', { y: 3.8, z: 1.8, rx: -0.12 }),
  ]);
}
export function windmillBladesGeo() {
  const parts = [part(cyl(0.25, 0.25, 0.5, 8), '#6a4a2a', { rx: Math.PI / 2 })];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    parts.push(part(box(0.18, 3.6, 0.08), '#8a5a32', { x: Math.sin(a) * 1.8, y: Math.cos(a) * 1.8, rz: -a }));
    parts.push(part(box(0.9, 2.8, 0.04), '#fff6e6', { x: Math.sin(a) * 2.1 + Math.cos(a) * 0.5, y: Math.cos(a) * 2.1 - Math.sin(a) * 0.5, z: 0.06, rz: -a, grad: 0.1 }));
  }
  return merge(parts);
}
export function barrelGeo() {
  return merge([
    part(cyl(0.42, 0.42, 0.95, 10), '#b07a48', { y: 0.48, dark: '#7a4a2a' }),
    part(cyl(0.44, 0.44, 0.08, 10), '#5a5a5a', { y: 0.2 }),
    part(cyl(0.44, 0.44, 0.08, 10), '#5a5a5a', { y: 0.76 }),
  ]);
}
export function crateGeo() {
  return merge([part(box(0.8, 0.8, 0.8), '#c89a5a', { y: 0.4, dark: '#8a5a2a' }), part(box(0.84, 0.1, 0.84), '#8a5a2a', { y: 0.8 })]);
}
export function benchGeo() {
  return merge([
    part(box(1.8, 0.1, 0.5), '#b07a48', { y: 0.5 }),
    part(box(1.8, 0.4, 0.08), '#b07a48', { y: 0.8, z: -0.22 }),
    part(box(0.1, 0.5, 0.4), '#4a4a4a', { x: -0.75, y: 0.25 }),
    part(box(0.1, 0.5, 0.4), '#4a4a4a', { x: 0.75, y: 0.25 }),
  ]);
}
export function anvilGeo() {
  return merge([
    part(box(0.5, 0.5, 0.5), '#6a4a2a', { y: 0.25 }),
    part(box(0.9, 0.3, 0.4), '#5a6470', { y: 0.65, dark: '#3a4048' }),
    part(cone(0.2, 0.4, 4), '#5a6470', { x: -0.6, y: 0.68, rz: Math.PI / 2 }),
  ]);
}
export function flowerbedGeo(v = 0) {
  // Miniatur-Kirschbaum mit Papierlaternen in den beiden vorhandenen Pflanzkübeln.
  const parts = [
    part(cyl(1.2, 1.31, .35, 12), '#9a7b67', { y: .17 }),
    part(cyl(1.24, 1.21, .16, 12), '#f6d69d', { y: .38 }),
    part(cyl(1.09, 1.09, .1, 12), '#466c58', { y: .46 }),
    part(cyl(.123, .26, 2.65), '#884150', { y: 1.72, rz: -.095, dark: '#4c2440' }),
    beam([0, 1.92, 0], [-1.12, 3.19, .03], .098, '#713946'),
    beam([.087, 2.08, 0], [.98, 3.31, .55], .126, '#713946'),
  ];
  const r = mulberry32(70 + v);
  const cols = ['#fa5c7e', '#ffe475', '#ffafcc', '#c8a0ff', '#ffffff'];
  for (let k = 0; k < 19; k++) {
    const a = k * 2.4, d = Math.sqrt((k + 1) / 19) * .96;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    parts.push(part(ico(.29, 0), '#77b056', { x, y: .56, z, dark: '#245352', sy: .7 }));
    parts.push(part(ico(.135, 0), cols[k % 5], { x, y: .715 + r() * .099, z, grad: .24, sy: .76 }));
  }
  for (let k = 0; k < 10; k++) {
    const a = k * 2.4, d = Math.sqrt(k / 10) * 1.61;
    parts.push(part(ico(1.04 - .04 * k, 1), ['#ffc1cd', '#ffe4d7', '#fa9fb8'][k % 3],
      { x: d * Math.cos(a), y: 4.12 - d * .51, z: d * Math.sin(a), dark: '#ac537b', sy: .79, smooth: true, jitter: .12 }));
    // Kleine helle Blüten am Rand der Krone.
    for (let j = 0; j < 5; j++) {
      const t = a + (j - 2) * .63;
      parts.push(part(ico(.184, 0), j % 2 ? '#ffa7b5' : '#fff1e0', {
        x: d * Math.cos(a) + .624 * Math.cos(t), y: 4.34 - d * .51 + Math.sin(j * 3.8) * .19,
        z: d * Math.sin(a) + .624 * Math.sin(t), sy: .76 }));
    }
    if (k < 5 || k % 2 === 0) continue;
    const x = d * Math.cos(a), y = 2.19 + k % 3 * .19, z = d * Math.sin(a);
    parts.push(part(cyl(.017, .017, 1), '#723540', { x, y: y + .5, z }),
      part(sph(.22, 8, 6), '#ffad76', { x, y, z, sy: 1.26, dark: '#d83f5c' }),
      part(cyl(.027, .059, .24, 6), '#f0b746', { x, y: y - .36, z }),
      ...[-.256, .256].map(dy => part(cyl(.11, .11, .075), '#763d43', { x, y: y + dy, z })));
  }
  return merge(parts);
}
export function stallGeo(v = 0) {
  const stripe = ['#e85d5d', '#4f8fd6'][v % 2];
  const parts = [
    part(box(2.4, 0.9, 1.0), '#b07a48', { y: 0.45, dark: '#7a4a2a' }),
    part(box(0.1, 2.2, 0.1), '#8a5a32', { x: -1.1, y: 1.1, z: -0.45 }),
    part(box(0.1, 2.2, 0.1), '#8a5a32', { x: 1.1, y: 1.1, z: -0.45 }),
    part(box(0.1, 2.0, 0.1), '#8a5a32', { x: -1.1, y: 1.0, z: 0.45 }),
    part(box(0.1, 2.0, 0.1), '#8a5a32', { x: 1.1, y: 1.0, z: 0.45 }),
  ];
  // Markise mit abgerundetem Saum und drei leicht zum Weg geneigten Obstkisten.
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .38, color = i % 2 ? '#fff1cb' : stripe;
    parts.push(part(box(.38, .08, 1.53), color, { x, y: 2.243, z: -.13, rx: .28, grad: .08 }));
    parts.push(part(cyl(.19, .19, .091, 10), color, { x, y: 2.03, z: .604, rx: Math.PI / 2 }));
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * .773;
    parts.push(part(box(.75, .27, .834), '#944831', { x, y: .935, z: .55, rx: .3 }),
      part(box(.755, .102, .084), '#fac471', { x, y: .99, z: .957 }));
    for (let j = 0; j < 6; j++) {
      const col = ['#e84353', '#f79832', '#b3d350', '#865199'][(i + v) % 4];
      parts.push(part(ico(.141, 0), col, { x: x + (j % 3 - 1) * .223, y: j < 3 ? 1.12 : 1.21, z: j < 3 ? .788 : .51 }));
    }
  }
  return merge(parts);
}
export function signGeo() {
  return merge([part(box(0.12, 1.6, 0.12), '#8a5a32', { y: 0.8 }), part(box(1.2, 0.45, 0.08), '#c89a5a', { y: 1.4, x: 0.3 }), part(box(1.0, 0.4, 0.08), '#c89a5a', { y: 0.9, x: -0.25, ry: 0.3 })]);
}
export function ruinGeo(v = 0) {
  const parts = [
    part(cyl(0.55, 0.62, 2.2 - v * 0.5, 8), '#a8a4b8', { y: 1.1 - v * 0.25, jitter: 0.06, seed: 80 + v, dark: '#6a6680' }),
    part(box(1.4, 0.35, 1.4), '#9a96aa', { y: 0.17 }),
    part(box(0.9, 0.5, 0.6), '#a8a4b8', { x: 1.1, y: 0.25, z: 0.5, ry: 0.5, rz: 0.2 }),
  ];
  return merge(parts);
}
export function pillarGeo() {
  return merge([
    part(box(1.5, 0.4, 1.5), '#6a6280', { y: 0.2 }),
    part(cyl(0.6, 0.65, 3.6, 10), '#7a7290', { y: 2.2, dark: '#4a4460' }),
    part(box(1.5, 0.4, 1.5), '#6a6280', { y: 4.2 }),
  ]);
}
export function caveEntranceGeo() {
  const parts = [];
  const r = mulberry32(90);
  for (let k = 0; k < 14; k++) {
    const a = Math.PI * (k / 13);
    const x = -Math.cos(a) * 4.2, y = Math.sin(a) * 3.6;
    parts.push(part(new THREE.DodecahedronGeometry(1.1 + r() * 0.6, 0), '#8a8098', { x, y: y + 0.2, z: r() * 0.6, jitter: 0.3, seed: 91 + k, dark: '#4a4458' }));
  }
  for (let k = 0; k < 8; k++) parts.push(part(new THREE.DodecahedronGeometry(1.6 + r() * 0.8, 0), '#7a7090', { x: (r() - 0.5) * 9, y: 1, z: -2.5 - r() * 2, jitter: 0.4, seed: 120 + k, dark: '#3a3448' }));
  parts.push(part(ico(0.8, 3), '#4fae44', { x: -3, y: 4, z: 0.4, jitter: 0.05, seed: 140, dark: '#2f6a2a', smooth: true }));
  parts.push(part(ico(0.7, 3), '#6a9a4c', { x: 2.6, y: 4.3, z: 0.3, jitter: 0.05, seed: 141, dark: '#2f6a2a', smooth: true }));
  return merge(parts);
}
export function cryptGateGeo() {
  return merge([
    part(box(1.6, 6, 1.6), '#6a6280', { x: -3.6, y: 3, dark: '#3a3448' }),
    part(box(1.6, 6, 1.6), '#6a6280', { x: 3.6, y: 3, dark: '#3a3448' }),
    part(box(9.2, 1.4, 2), '#5a5270', { y: 6.6 }),
    part(cone(1.0, 1.6, 4), '#4a4260', { x: -3.6, y: 8, ry: Math.PI / 4 }),
    part(cone(1.0, 1.6, 4), '#4a4260', { x: 3.6, y: 8, ry: Math.PI / 4 }),
    part(sph(0.7, 8, 6), '#e8e0cc', { y: 7.6 }),
    part(box(7.4, 0.3, 2.6), '#5a5270', { y: 0.15, z: 1.4 }),
    part(box(6.6, 0.3, 1.6), '#625a78', { y: 0.45, z: 0.9 }),
    part(box(8, 5, 1), '#2a2438', { y: 2.5, z: -1.2 }),
  ]);
}
export function candlesGeo() {
  return merge([
    part(cyl(0.06, 0.06, 0.35, 6), '#f4ecd8', { y: 0.17 }),
    part(cyl(0.05, 0.05, 0.25, 6), '#f4ecd8', { x: 0.15, y: 0.12, z: 0.1 }),
    part(cyl(0.05, 0.05, 0.45, 6), '#f4ecd8', { x: -0.12, y: 0.22, z: 0.12 }),
  ]);
}
export function brazierGeo() {
  return merge([
    part(cyl(0.12, 0.2, 1.2, 6), '#3a3448', { y: 0.6 }),
    part(cyl(0.55, 0.3, 0.4, 8), '#4a4260', { y: 1.35 }),
  ]);
}
export function crystalClusterGeo() {
  const parts = [];
  const r = mulberry32(150);
  for (let k = 0; k < 5; k++) {
    parts.push(part(new THREE.OctahedronGeometry(0.35, 0), '#ffffff', { x: (r() - 0.5) * 0.8, y: 0.5 + r() * 0.3, z: (r() - 0.5) * 0.8, sy: 2.2 + r(), rz: (r() - 0.5) * 0.6, rx: (r() - 0.5) * 0.6, grad: 0.3 }));
  }
  return merge(parts);
}

// Ein Haus aus Wandkörper + Dach als Gruppe
// ------------------------------------------------------------ Ghibli-Häuser
// Verputzte Häuser mit 1–3 Etagen, Rundbogenfenstern, Läden, Blumenkästen, Balkon, Terrasse,
// Turm, Ranken und Terrakottadach. Drei Meshes: Putz (Textur), Dach (Ziegeltextur), Details (Vertexfarben).
export const FLOOR_H = 2.7;
const STONE = '#f4ecd8', WOOD = '#8a5e3c', WOOD_D = '#5a3c26', IRON = '#3d3836';
const SHUTTERS = ['#5fae8c', '#4f90c8', '#9cc05a', '#e07e5a', '#6aa8d8', '#e8b84a'];
const FLOWERS = ['#ee4e4e', '#ff8ab0', '#fff8ec', '#ffa040', '#cc7ae0'];
const LEAF = ['#6aa84e', '#58984a', '#82b85a'];

function archShape(w, h, y0 = 0, path = false) {
  const s = path ? new THREE.Path() : new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, y0); s.lineTo(r, y0); s.lineTo(r, y0 + h - r);
  s.absarc(0, y0 + h - r, r, 0, Math.PI, false);
  s.lineTo(-r, y0);
  return s;
}
const archCache = new Map();
function archGeo(w, h, depth, ring = 0) {
  const k = `${w}|${h}|${depth}|${ring}`;
  if (!archCache.has(k)) {
    let shape;
    if (ring) { shape = archShape(w + ring * 2, h + ring * 2, -ring); shape.holes.push(archShape(w, h, 0, true)); }
    else shape = archShape(w, h);
    archCache.set(k, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }));
  }
  return archCache.get(k);
}
// Planare UVs (Weltmaßstab), damit Putz und Ziegel überall gleich groß sind
function planarUV(g, s = 0.25) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay > ax && ay > az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax > az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function stuccoBox(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  g.deleteAttribute('uv');
  return planarUV(g);
}
// Walmdach (bei quadratischem Grundriss Zeltdach); Ziegel laufen die Schräge hinab.
// Liefert Geometrie und die Grat-/Firstlinien für die Firstziegel.
function hipRoof(x0, x1, z0, z1, y, rh, ov) {
  const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov;
  const Wx = X1 - X0, Wz = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const alongX = Wx >= Wz, half = Math.min(Wx, Wz) / 2;
  const R0 = alongX ? [X0 + half, y + rh, cz] : [cx, y + rh, Z0 + half];
  const R1 = alongX ? [X1 - half, y + rh, cz] : [cx, y + rh, Z1 - half];
  const A = [X0, y, Z0], B = [X1, y, Z0], C = [X1, y, Z1], D = [X0, y, Z1];
  const pos = [], uvs = [];
  const slopeF = (run) => Math.hypot(run, rh) / Math.max(0.01, run);
  const tri = (a, b, c, e0, e1, sf) => {
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
    const list = uz * vx - ux * vz >= 0 ? [a, b, c] : [a, c, b];
    const ex = e1[0] - e0[0], ez = e1[2] - e0[2], el = Math.hypot(ex, ez) || 1;
    for (const q of list) {
      pos.push(q[0], q[1], q[2]);
      const dx = q[0] - e0[0], dz = q[2] - e0[2];
      uvs.push(((dx * ex + dz * ez) / el) * 0.5, (Math.abs(dx * ez - dz * ex) / el) * sf * 0.5);
    }
  };
  const sides = alongX
    ? [[D, C, R1, R0, Wz / 2], [B, A, R0, R1, Wz / 2], [A, D, R0, null, half], [C, B, R1, null, half]]
    : [[A, D, R1, R0, Wx / 2], [C, B, R0, R1, Wx / 2], [D, C, R1, null, half], [B, A, R0, null, half]];
  for (const [e0, e1, p, q, run] of sides) {
    const sf = slopeF(run);
    tri(e0, e1, p, e0, e1, sf);
    if (q) tri(e0, p, q, e0, e1, sf);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  const near = (c) => (Math.hypot(c[0] - R0[0], c[2] - R0[2]) < Math.hypot(c[0] - R1[0], c[2] - R1[2]) ? R0 : R1);
  const lines = [[R0, R1], ...[A, B, C, D].map((c) => [c, near(c)])];
  return { g, lines };
}
// Rundstab zwischen zwei Punkten (Firstziegel, Grate)
function beam(a, b, r, color) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const L = va.distanceTo(vb);
  if (L < 0.05) return null;
  const g = cyl(r, r, L, 6);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return part(g, color, { grad: 0.1 });
}

// Topfpflanze (auch als eigenes Requisit 'pot'): Terrakotta-Topf mit Geranien, Lavendel oder Zitronenbäumchen
function potParts(v, x = 0, y = 0, z = 0, s = 1, seed = 1) {
  const r = mulberry32(seed * 13 + v);
  const out = [
    part(cyl(0.3 * s, 0.22 * s, 0.42 * s, 10), '#c0704a', { x, y: y + 0.21 * s, z, dark: '#8a4a32' }),
    part(cyl(0.33 * s, 0.33 * s, 0.07 * s, 10), '#cf805a', { x, y: y + 0.42 * s, z }),
  ];
  if (v === 2) {
    out.push(part(cyl(0.035 * s, 0.05 * s, 0.7 * s, 5), WOOD, { x, y: y + 0.75 * s, z }));
    out.push(part(ico(0.42 * s, 1), '#5f8a48', { x, y: y + 1.25 * s, z, jitter: 0.1 * s, seed, smooth: true, dark: '#3e6436' }));
    for (let k = 0; k < 5; k++) { const a = r() * 6.28; out.push(part(sph(0.07 * s, 6, 4), '#e8c64a', { x: x + Math.cos(a) * 0.36 * s, y: y + (1.1 + r() * 0.35) * s, z: z + Math.sin(a) * 0.36 * s, grad: 0.1 })); }
  } else {
    out.push(part(ico(0.3 * s, 1), v ? '#6a8a5a' : LEAF[seed % 3], { x, y: y + 0.6 * s, z, sy: v ? 1.3 : 0.8, jitter: 0.08 * s, seed, smooth: true }));
    const col = v ? '#9a86c8' : FLOWERS[seed % 3];
    for (let k = 0; k < 7; k++) {
      const a = r() * 6.28, d = r() * 0.24 * s;
      out.push(part(ico(v ? 0.055 * s : 0.085 * s, 0), col, { x: x + Math.cos(a) * d, y: y + (v ? 0.75 + r() * 0.3 : 0.72 + r() * 0.12) * s, z: z + Math.sin(a) * d, grad: 0.1 }));
    }
  }
  return out;
}
export function potGeo(v = 0) { return merge(potParts(v % 3, 0, 0, 0, 1.2, 3 + v)); }

export function makeHouse(h, mats) {
  const rnd = mulberry32(1000 + h.v * 37);
  const n = h.floors || 1;
  const walls = [], roofs = [], det = [];
  const lamps = [];
  const shutter = SHUTTERS[h.v % SHUTTERS.length];
  // Etagen-Grundrisse: obere Etagen teils schmaler (Terrasse daneben)
  const rects = [{ x0: -h.w / 2, x1: h.w / 2, z0: -h.d / 2, z1: h.d / 2 }];
  for (let i = 1; i < n; i++) {
    const p = rects[i - 1], pw = p.x1 - p.x0;
    if (!h.shop && pw > 4.2 && rnd() < 0.55) {
      const nw = Math.max(3.4, pw * (0.62 + rnd() * 0.2));
      rects.push(rnd() < 0.5 ? { ...p, x1: p.x0 + nw } : { ...p, x0: p.x1 - nw });
    } else rects.push({ ...p });
  }
  const M = new THREE.Matrix4();
  const wallM = (cx, cz, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(cx, 0, cz);
  const put = (list, Mw) => { for (const g of list) { g.applyMatrix4(Mw); det.push(g); } };

  const windowAt = (Mw, x, yb, w = 0.78, hh = 1.2, opts = {}) => {
    const L = [];
    L.push(part(archGeo(w, hh, 0.1, 0.12), STONE, { x, y: yb, grad: 0.15 }));
    L.push(part(archGeo(w, hh, 0.03), '#8ab4d8', { x, y: yb, z: 0.005, dark: '#4a6488' }));
    L.push(part(box(0.05, hh - 0.05, 0.03), WOOD_D, { x, y: yb + hh / 2, z: 0.04 }));
    L.push(part(box(w, 0.05, 0.03), WOOD_D, { x, y: yb + hh * 0.58, z: 0.04 }));
    if (opts.shutters ?? rnd() < 0.55) {
      for (const s of [-1, 1]) {
        const sx = x + s * (w / 2 + 0.12 + w * 0.26);
        L.push(part(box(w * 0.5, hh * 0.92, 0.05), shutter, { x: sx, y: yb + hh * 0.46, z: 0.03 }));
        for (let k = 1; k < 4; k++) L.push(part(box(w * 0.42, 0.035, 0.02), shade(shutter, -0.25), { x: sx, y: yb + hh * 0.92 * (k / 4), z: 0.06 }));
      }
    }
    if (opts.box ?? rnd() < 0.5) {
      L.push(part(box(w + 0.34, 0.2, 0.28), '#a85a3c', { x, y: yb - 0.22, z: 0.16, dark: '#7a3c28' }));
      for (let k = 0; k < 7; k++) {
        const fx = x - (w + 0.2) / 2 + ((w + 0.2) * k) / 6;
        L.push(part(ico(0.13, 0), LEAF[k % 3], { x: fx, y: yb - 0.08, z: 0.18 + rnd() * 0.06 }));
        if (k % 2 === 0) L.push(part(ico(0.085, 0), FLOWERS[(h.v + k) % FLOWERS.length], { x: fx + 0.04, y: yb + 0.04, z: 0.22, grad: 0.1 }));
      }
    }
    put(L, Mw);
  };
  const doorAt = (Mw, x) => {
    const L = [];
    L.push(part(archGeo(1.1, 2.05, 0.12, 0.16), STONE, { x, y: 0, grad: 0.15 }));
    L.push(part(archGeo(1.1, 2.05, 0.06), WOOD, { x, y: 0, z: 0.005, dark: WOOD_D }));
    for (const dx of [-0.28, 0, 0.28]) L.push(part(box(0.03, 1.9, 0.02), WOOD_D, { x: x + dx, y: 0.95, z: 0.07 }));
    L.push(part(sph(0.055, 6, 4), '#c9a24a', { x: x + 0.32, y: 1.0, z: 0.09 }));
    L.push(part(box(1.7, 0.2, 0.6), '#b8aa90', { x, y: 0.0, z: 0.3 }));
    // Wandlaterne
    L.push(part(box(0.05, 0.05, 0.32), IRON, { x: x + 0.95, y: 2.3, z: 0.16 }));
    L.push(part(box(0.2, 0.28, 0.2), '#ffe2a0', { x: x + 0.95, y: 2.12, z: 0.34, grad: 0 }));
    L.push(part(cone(0.18, 0.16, 4), IRON, { x: x + 0.95, y: 2.34, z: 0.34, ry: Math.PI / 4 }));
    lamps.push(new THREE.Vector3(x + 0.95, 2.12, 0.34).applyMatrix4(Mw));
    if (h.awning && !h.shop) {
      const N = 7, AW = 1.9;
      for (let k = 0; k < N; k++) L.push(part(box(AW / N, 0.04, 0.95), k % 2 ? '#efe6d2' : h.awning, { x: x - AW / 2 + (AW / N) * (k + 0.5), y: 2.62, z: 0.46, rx: 0.38, grad: 0.08 }));
      for (let k = 0; k < N; k++) L.push(part(box(AW / N - 0.02, 0.16, 0.02), k % 2 ? '#efe6d2' : h.awning, { x: x - AW / 2 + (AW / N) * (k + 0.5), y: 2.37, z: 0.92, grad: 0.08 }));
    }
    put(L, Mw);
  };
  const vinesAt = (Mw, x, top, dir) => {
    const L = [];
    const r = mulberry32(h.v * 7 + 3);
    for (let y = 0.2; y < top; y += 0.32) {
      const spread = 0.25 + (y / top) * 0.9;
      L.push(part(ico(0.28 + r() * 0.2, 1), LEAF[Math.floor(r() * 3)], { x: x + dir * r() * spread, y, z: 0.14 + r() * 0.12, jitter: 0.1, seed: Math.floor(y * 10) + h.v, smooth: true, dark: '#33522e' }));
      if (r() < 0.4) L.push(part(ico(0.13, 0), r() < 0.6 ? '#c2648c' : '#d88aa8', { x: x + dir * r() * spread, y: y + 0.1, z: 0.36, grad: 0.1 }));
    }
    // überhängender Ast oben entlang der Wand
    for (let k = 0; k < 7; k++) {
      L.push(part(ico(0.3 + r() * 0.15, 1), LEAF[k % 3], { x: x + dir * (0.4 + k * 0.32), y: top - 0.1 - r() * 0.4 - k * 0.06, z: 0.16 + r() * 0.1, jitter: 0.1, seed: 50 + k + h.v, smooth: true, dark: '#33522e' }));
      if (k % 2) L.push(part(ico(0.12, 0), '#c2648c', { x: x + dir * (0.4 + k * 0.32), y: top - 0.25 - k * 0.06, z: 0.4, grad: 0.1 }));
    }
    put(L, Mw);
  };

  // Sockel
  det.push(part(box(h.w + 0.12, 1.0, h.d + 0.12), '#d8ccb2', { y: -0.25, dark: '#b0a28a' }));
  for (let i = 0; i < n; i++) {
    const R = rects[i], y0 = i * FLOOR_H, W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
    const ybot = i === 0 ? -0.7 : y0;
    walls.push(stuccoBox(W, FLOOR_H + (y0 - ybot), D, cx, (ybot + y0 + FLOOR_H) / 2, cz));
    // Gesims zwischen den Etagen
    if (i > 0) det.push(part(box(rects[i - 1].x1 - rects[i - 1].x0 + 0.16, 0.16, rects[i - 1].z1 - rects[i - 1].z0 + 0.16), STONE, { x: (rects[i - 1].x0 + rects[i - 1].x1) / 2, y: y0, z: (rects[i - 1].z0 + rects[i - 1].z1) / 2 }));
    // Terrasse auf dem frei gewordenen Stück der Etage darunter
    if (i > 0 && (R.x0 > rects[i - 1].x0 + 0.1 || R.x1 < rects[i - 1].x1 - 0.1)) {
      const P = rects[i - 1];
      const tx0 = R.x0 > P.x0 + 0.1 ? P.x0 : R.x1, tx1 = R.x0 > P.x0 + 0.1 ? R.x0 : P.x1, tw = tx1 - tx0, tcx = (tx0 + tx1) / 2;
      const outer = R.x0 > P.x0 + 0.1 ? P.x0 : P.x1;
      det.push(part(box(tw, 0.06, D - 0.2), '#e09070', { x: tcx, y: y0 + 0.11, z: cz, grad: 0.05 }));
      walls.push(stuccoBox(tw, 0.55, 0.2, tcx, y0 + 0.36, P.z1 - 0.1), stuccoBox(tw, 0.55, 0.2, tcx, y0 + 0.36, P.z0 + 0.1), stuccoBox(0.2, 0.55, D, outer + (outer === P.x0 ? 0.1 : -0.1), y0 + 0.36, cz));
      det.push(part(box(tw + 0.06, 0.07, 0.3), STONE, { x: tcx, y: y0 + 0.66, z: P.z1 - 0.1 }), part(box(tw + 0.06, 0.07, 0.3), STONE, { x: tcx, y: y0 + 0.66, z: P.z0 + 0.1 }));
      det.push(part(box(0.3, 0.07, D), STONE, { x: outer + (outer === P.x0 ? 0.1 : -0.1), y: y0 + 0.66, z: cz }));
      det.push(...potParts(rnd() < 0.5 ? 2 : 0, tcx - tw * 0.2, y0 + 0.14, cz + D * 0.25, 1.1, h.v + i));
      det.push(...potParts(Math.floor(rnd() * 2), tcx + tw * 0.2, y0 + 0.14, cz - D * 0.2, 1, h.v + i + 5));
      // Pergola mit Weinlaub
      if (rnd() < 0.6) {
        for (const [px, pz] of [[tx0 + 0.3, R.z0 + 0.4], [tx1 - 0.3, R.z0 + 0.4], [tx0 + 0.3, R.z1 - 0.4], [tx1 - 0.3, R.z1 - 0.4]])
          det.push(part(box(0.12, 2.2, 0.12), WOOD, { x: px, y: y0 + 1.2, z: pz }));
        for (let k = 0; k < 5; k++) det.push(part(box(tw - 0.3, 0.08, 0.1), WOOD, { x: tcx, y: y0 + 2.3, z: R.z0 + 0.4 + ((D - 0.8) * k) / 4 }));
        const vr = mulberry32(h.v * 11 + i);
        for (let k = 0; k < 9; k++) det.push(part(ico(0.35 + vr() * 0.2, 1), LEAF[k % 3], { x: tx0 + 0.3 + vr() * (tw - 0.6), y: y0 + 2.4, z: R.z0 + 0.4 + vr() * (D - 0.8), sy: 0.55, jitter: 0.1, seed: 70 + k, smooth: true }));
      }
    }
    // Fassaden: vorne (+Z), hinten, rechts, links
    const faces = [
      { len: W, M: wallM(cx, R.z1, 0), front: true },
      { len: W, M: wallM(cx, R.z0, Math.PI) },
      { len: D, M: wallM(R.x1, cz, Math.PI / 2) },
      { len: D, M: wallM(R.x0, cz, -Math.PI / 2) },
    ];
    for (const f of faces) {
      const nWin = Math.max(1, Math.floor(f.len / 2.2));
      const doorX = f.front && i === 0 ? (h.v % 3 === 0 ? 0 : (h.v % 2 ? -1 : 1) * Math.min(1.1, f.len / 2 - 1.2)) : null;
      if (doorX !== null) doorAt(f.M, doorX);
      const balcony = f.front && i === 1 && h.balcony;
      const balX = balcony ? (nWin > 1 ? -f.len / 2 + f.len * (0.5 + Math.floor(nWin / 2)) / nWin : 0) : null;
      for (let k = 0; k < nWin; k++) {
        const x = -f.len / 2 + (f.len * (k + 0.5)) / nWin;
        if (doorX !== null && Math.abs(x - doorX) < 1.35) continue;
        if (balX !== null && Math.abs(x - balX) < 0.5) continue;
        windowAt(f.M, x, y0 + 0.95);
      }
      if (balX !== null) {
        const L = [];
        L.push(part(archGeo(0.92, 2.0, 0.1, 0.12), STONE, { x: balX, y: y0 + 0.05, grad: 0.15 }));
        L.push(part(archGeo(0.92, 2.0, 0.03), '#8ab4d8', { x: balX, y: y0 + 0.05, z: 0.005, dark: '#4a6488' }));
        L.push(part(box(0.05, 1.95, 0.03), WOOD_D, { x: balX, y: y0 + 1.05, z: 0.04 }));
        L.push(part(box(2.1, 0.14, 0.9), STONE, { x: balX, y: y0 - 0.02, z: 0.45 }));
        for (const s of [-0.7, 0.7]) L.push(part(box(0.14, 0.4, 0.6), STONE, { x: balX + s, y: y0 - 0.28, z: 0.3, rx: 0.5 }));
        for (let k = 0; k <= 9; k++) L.push(part(box(0.04, 0.8, 0.04), IRON, { x: balX - 1.0 + k * 0.222, y: y0 + 0.45, z: 0.86 }));
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) L.push(part(box(0.04, 0.8, 0.04), IRON, { x: balX + s * 1.0, y: y0 + 0.45, z: 0.1 + k * 0.28 }));
        L.push(part(box(2.08, 0.05, 0.05), IRON, { x: balX, y: y0 + 0.86, z: 0.86 }));
        for (const s of [-1, 1]) L.push(part(box(0.05, 0.05, 0.85), IRON, { x: balX + s * 1.0, y: y0 + 0.86, z: 0.45 }));
        L.push(...potParts(0, balX - 0.65, y0 + 0.05, 0.55, 0.8, h.v + 2));
        L.push(...potParts(1, balX + 0.65, y0 + 0.05, 0.55, 0.8, h.v + 4));
        // Blumen hängen über das Geländer
        for (let k = 0; k < 6; k++) L.push(part(ico(0.16, 0), k % 2 ? LEAF[k % 3] : FLOWERS[(h.v + k) % 5], { x: balX - 0.9 + k * 0.36, y: y0 + 0.78, z: 0.92, grad: 0.1 }));
        put(L, f.M);
      }
      if (f.front && h.vines && i === 0) vinesAt(f.M, (h.v % 2 ? 1 : -1) * (f.len / 2 - 0.1), Math.min(n, 2) * FLOOR_H - 0.3, h.v % 2 ? -1 : 1);
    }
  }
  // Dach auf der obersten Etage
  const T = rects[n - 1], top = n * FLOOR_H;
  const TW = T.x1 - T.x0, TD = T.z1 - T.z0, tcx = (T.x0 + T.x1) / 2, tcz = (T.z0 + T.z1) / 2;
  const ov = 0.45, rh = Math.min(TW, TD) * 0.26;
  det.push(part(box(TW + 0.2, 0.16, TD + 0.2), STONE, { x: tcx, y: top - 0.08, z: tcz }));
  const roofDark = shade(h.roof || '#b8583a', -0.35), roofCap = shade(h.roof || '#b8583a', -0.12);
  const roofMain = hipRoof(T.x0, T.x1, T.z0, T.z1, top, rh, ov);
  roofs.push(roofMain.g);
  for (const [a, b] of roofMain.lines) { const bm = beam([a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.1, roofCap); if (bm) det.push(bm); }
  det.push(part(box(TW + ov * 2 + 0.04, 0.14, 0.14), roofDark, { x: tcx, y: top - 0.04, z: T.z1 + ov }));
  det.push(part(box(TW + ov * 2 + 0.04, 0.14, 0.14), roofDark, { x: tcx, y: top - 0.04, z: T.z0 - ov }));
  det.push(part(box(0.14, 0.14, TD + ov * 2), roofDark, { x: T.x1 + ov, y: top - 0.04, z: tcz }));
  det.push(part(box(0.14, 0.14, TD + ov * 2), roofDark, { x: T.x0 - ov, y: top - 0.04, z: tcz }));
  for (let x = T.x0 + 0.3; x < T.x1; x += 0.6) for (const s of [-1, 1]) det.push(part(box(0.09, 0.09, ov), WOOD, { x, y: top - 0.16, z: s > 0 ? T.z1 + ov / 2 : T.z0 - ov / 2 }));
  // Schornstein mit Rauchquelle
  const chx = tcx + (TW >= TD ? TW * 0.22 : 0) * (h.v % 2 ? 1 : -1), chz = tcz - (TW >= TD ? TD * 0.12 : TD * 0.2);
  walls.push(stuccoBox(0.55, rh + 1.0, 0.55, chx, top + (rh + 1.0) / 2, chz));
  det.push(part(box(0.75, 0.1, 0.75), STONE, { x: chx, y: top + rh + 1.05, z: chz }));
  det.push(part(box(0.35, 0.2, 0.35), roofDark, { x: chx, y: top + rh + 1.2, z: chz }));
  const chimney = new THREE.Vector3(chx, top + rh + 1.35, chz);
  // Turm an einer hinteren Ecke
  if (h.tower) {
    const ts = 2.4, side = h.v % 2 ? -1 : 1;
    const R0 = rects[0];
    const tx = side > 0 ? R0.x1 - ts / 2 + 0.35 : R0.x0 + ts / 2 - 0.35, tz = R0.z0 + ts / 2 - 0.35;
    const th = top + FLOOR_H * 0.95;
    walls.push(stuccoBox(ts, th + 0.7, ts, tx, (th - 0.7) / 2, tz));
    det.push(part(box(ts + 0.16, 0.16, ts + 0.16), STONE, { x: tx, y: th - 0.08, z: tz }));
    const tr = hipRoof(tx - ts / 2, tx + ts / 2, tz - ts / 2, tz + ts / 2, th, ts * 0.62, 0.3);
    roofs.push(tr.g);
    for (const [a, b] of tr.lines) { const bm = beam([a[0], a[1] + 0.04, a[2]], [b[0], b[1] + 0.04, b[2]], 0.08, roofCap); if (bm) det.push(bm); }
    for (const [ry, ox, oz] of [[0, 0, ts / 2], [Math.PI, 0, -ts / 2], [Math.PI / 2, ts / 2, 0], [-Math.PI / 2, -ts / 2, 0]])
      windowAt(wallM(tx + ox, tz + oz, ry), 0, th - 1.55, 0.55, 0.95, { shutters: false, box: false });
    det.push(part(sph(0.1, 6, 4), '#c9a24a', { x: tx, y: th + ts * 0.62 + 0.08, z: tz }));
  }
  const g = new THREE.Group();
  const add = (geos, mat, shadow = true) => {
    if (!geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos, false), mat);
    m.castShadow = shadow; m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(walls, mats.wall);
  add(roofs, mats.roof);
  const d = add(det, mats.detail);
  if (d) d.userData.olw = 0.022;
  g.userData.chimney = chimney;
  g.userData.lamps = lamps;
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.rot;
  return g;
}

export const PROP_BUILDERS = {
  tree: treeGeo, pine: pineGeo, blossom: blossomGeo, deadtree: deadTreeGeo, rock: rockGeo, bush: bushGeo,
  bigshroom: bigShroomGeo, reed: reedGeo, stalagmite: stalagmiteGeo, pebbles: pebblesGeo, bones: bonesGeo,
  fence: fenceGeo, lamp: lampGeo, barrel: barrelGeo, crate: crateGeo, bench: benchGeo, anvil: anvilGeo,
  flowerbed: flowerbedGeo, stall: stallGeo, pot: potGeo, sign: signGeo, ruin: ruinGeo, pillar: pillarGeo, candles: candlesGeo,
};

// ------------------------------------------------------------ Sehenswürdigkeiten
// Große Einzelstücke, die man schon von weitem sieht. Leuchtende Teile (Kristalle, Feuer, Runen) setzt world.js dazu.
const leafBall = (r, c, x, y, z, k, d) => part(ico(r, 2), c, { x, y, z, jitter: r * 0.08, seed: k, dark: d, smooth: true, grad: 0.3 });
export function landmarkGeo(t) {
  const P = [];
  const rnd = mulberry32(t.length * 97);
  switch (t) {
    case 'giantTree': {   // Weltenbaum: riesiger Stamm mit Wurzeln, Krone aus Laubbergen, Schaukel
      P.push(part(cyl(1.6, 2.6, 11, 12), '#7a5232', { y: 5.5, dark: '#4a3018' }));
      for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; P.push(part(cone(0.9, 4, 7), '#6a4628', { x: Math.cos(a) * 2.4, y: 0.8, z: Math.sin(a) * 2.4, rx: Math.sin(a) * 1.2, rz: -Math.cos(a) * 1.2, dark: '#3a2414' })); }
      for (const [a, l, y] of [[0.5, 5, 9], [2.6, 4.5, 10], [4.4, 5, 8.5]]) P.push(part(cyl(0.35, 0.7, l, 7), '#7a5232', { x: Math.cos(a) * l * 0.4, y: y + 1, z: Math.sin(a) * l * 0.4, rx: Math.sin(a) * 1.0, rz: -Math.cos(a) * 1.0 }));
      for (const [r, x, y, z] of [[5, 0, 14, 0], [4, 4, 12.5, 1.5], [4, -4, 12.8, -1], [3.6, 1, 13, -4], [3.6, -1.5, 12.5, 4], [3, 3, 16, -1], [3, -3, 15.5, 2]]) P.push(leafBall(r, '#6aa84e', x, y, z, x * 10 + z, '#2f5a30'));
      for (let k = 0; k < 24; k++) { const a = rnd() * 6.28, d = 3 + rnd() * 3; P.push(part(ico(0.28, 1), '#ff8ab8', { x: Math.cos(a) * d, y: 10.5 + rnd() * 2, z: Math.sin(a) * d, grad: 0.1 })); }
      for (const s of [-1, 1]) P.push(part(cyl(0.03, 0.03, 4.2, 4), '#d8c8a0', { x: 3.6 + s * 0.5, y: 7.6, z: 0.8 }));
      P.push(part(box(1.4, 0.12, 0.5), '#a87a48', { x: 3.6, y: 5.5, z: 0.8 }));
      break;
    }
    case 'stoneCircle': {   // Steinkreis: acht Menhire, Decksteine, Altar
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28, h = 3 + rnd() * 1.4; P.push(part(box(1.1, h, 0.7), '#9a96a8', { x: Math.cos(a) * 5, y: h / 2, z: Math.sin(a) * 5, ry: -a, jitter: 0.25, seed: k, dark: '#5a5668' })); }
      for (let k = 0; k < 8; k += 2) { const a = (k / 8 + 1 / 16) * 6.28; P.push(part(box(2.4, 0.5, 0.8), '#a8a4b4', { x: Math.cos(a) * 5, y: 4.3, z: Math.sin(a) * 5, ry: -a + Math.PI / 2, jitter: 0.15, seed: 20 + k })); }
      P.push(part(cyl(1.1, 1.3, 0.8, 8), '#8a8698', { y: 0.4 }));
      break;
    }
    case 'airship': {   // abgestürztes Luftschiff: schiefer Rumpf, gebrochener Mast, eingesunkener Ballon, Kisten
      P.push(part(new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#8a5a32', { y: 1.6, sx: 3.2, sz: 1.1, rz: 0.18, dark: '#5a3a1e' }));
      P.push(part(box(12, 0.25, 4.4), '#a87a48', { y: 1.55, rz: 0.18 }));
      for (let k = -2; k <= 2; k++) P.push(part(box(0.15, 0.6, 4.6), '#6a4224', { x: k * 2.2, y: 1.9 + k * 0.4, rz: 0.18 }));
      P.push(part(cyl(0.18, 0.24, 5, 6), '#7a5232', { x: -1, y: 4, rz: 0.6 }));
      P.push(part(cyl(0.16, 0.2, 2.5, 6), '#7a5232', { x: 3.6, y: 0.6, z: 2.4, rz: 1.4 }));
      P.push(part(new THREE.SphereGeometry(4.5, 14, 10), '#e8c070', { x: 6.5, y: 1.4, z: -1.5, sy: 0.35, rz: -0.25, dark: '#b88a40' }));
      for (let k = 0; k < 6; k++) P.push(part(box(0.15, 0.1, 3), '#c84a3a', { x: 3 + k * 1.4, y: 2.2 - k * 0.15, z: -1.5, rz: -0.25 }));
      for (let k = 0; k < 5; k++) P.push(part(box(0.8, 0.8, 0.8), '#c89a5a', { x: -5 + rnd() * 4, y: 0.4, z: 3 + rnd() * 2, ry: rnd() * 3, dark: '#8a5a2a' }));
      for (let k = 0; k < 3; k++) P.push(part(box(0.25, 2, 0.08), '#5a4a3a', { x: -5.5, y: 2.2, z: 0, rx: (k / 3) * 6.28, rz: 1.57 }));
      break;
    }
    case 'shrine': {   // Waldschrein: Steintreppe, rotes Tor, kleiner Schrein, Steinlaternen
      for (let k = 0; k < 4; k++) P.push(part(box(4 - k * 0.4, 0.3, 1.2), '#9a9aa0', { y: 0.15 + k * 0.3, z: -k * 1.0 }));
      for (const s of [-1, 1]) P.push(part(cyl(0.22, 0.26, 4.4, 8), '#c8483a', { x: s * 1.8, y: 2.2, z: 1.6 }));
      P.push(part(box(5, 0.35, 0.5), '#c8483a', { y: 4.3, z: 1.6 }), part(box(5.6, 0.3, 0.6), '#3a2a2a', { y: 4.6, z: 1.6 }), part(box(4, 0.25, 0.35), '#c8483a', { y: 3.6, z: 1.6 }));
      P.push(part(box(2.6, 2, 2.2), '#a86a3a', { y: 2.2, z: -4.2 }), part(cone(2.4, 1.4, 4), '#3a5a4a', { y: 3.9, z: -4.2, ry: Math.PI / 4 }));
      for (const s of [-1, 1]) { P.push(part(cyl(0.18, 0.3, 1.2, 6), '#8a8a90', { x: s * 2.4, y: 0.6, z: 0.2 }), part(box(0.6, 0.5, 0.6), '#9a9aa0', { x: s * 2.4, y: 1.45, z: 0.2 }), part(cone(0.55, 0.4, 4), '#7a7a80', { x: s * 2.4, y: 1.9, z: 0.2, ry: Math.PI / 4 })); }
      for (let k = 0; k < 8; k++) P.push(leafBall(0.5 + rnd() * 0.3, '#5a8a4a', -3 + rnd() * 6, 0.3, -6 + rnd() * 8, k + 300, '#2a4a24'));
      break;
    }
    case 'mushgrove': {   // Riesenpilze
      for (const [x, z, h, r, c] of [[0, 0, 6, 3.2, '#d84a5a'], [4, 2, 4.2, 2.2, '#e8a040'], [-3.5, 2.5, 3.6, 2, '#a86ad8'], [1.5, -3.5, 3, 1.6, '#d84a5a']]) {
        P.push(part(cyl(r * 0.22, r * 0.3, h, 10), '#f4ecd8', { x, y: h / 2, z, dark: '#c8b898' }));
        P.push(part(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, { x, y: h - 0.2, z, sy: 0.6, dark: shade(c, -0.4) }));
        for (let k = 0; k < 7; k++) { const a = rnd() * 6.28, d = rnd() * r * 0.7; P.push(part(ico(r * 0.12, 1), '#fff6e6', { x: x + Math.cos(a) * d, y: h - 0.2 + r * 0.5, z: z + Math.sin(a) * d })); }
      }
      break;
    }
    case 'goblinCamp': {   // Koboldlager: Zelte, Feuerstelle, Fahnen, Totem
      for (const [a, c] of [[0.3, '#b84a3a'], [2.4, '#8a6a3a'], [4.3, '#6a7a3a']]) {
        const x = Math.cos(a) * 4.5, z = Math.sin(a) * 4.5;
        P.push(part(cone(1.8, 2.6, 6), c, { x, y: 1.3, z, dark: shade(c, -0.4) }));
        P.push(part(cyl(0.05, 0.05, 3.2, 4), '#4a3020', { x, y: 1.6, z }));
      }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; P.push(part(new THREE.DodecahedronGeometry(0.28, 0), '#7a7268', { x: Math.cos(a) * 0.9, y: 0.15, z: Math.sin(a) * 0.9 })); }
      for (let k = 0; k < 3; k++) P.push(part(cyl(0.1, 0.12, 1.4, 5), '#5a3a20', { y: 0.2, rz: 1.4, ry: k * 1.05 }));
      for (const [x, z] of [[-2, -5.5], [5.6, 1.5]]) { P.push(part(cyl(0.07, 0.07, 4, 4), '#4a3020', { x, y: 2, z }), part(box(1.2, 0.9, 0.04), '#c8a030', { x: x + 0.6, y: 3.4, z })); }
      P.push(part(cyl(0.3, 0.35, 3.2, 6), '#7a5a3a', { x: -4.8, y: 1.6, z: 0.8 }), part(box(0.9, 0.7, 0.7), '#c84a3a', { x: -4.8, y: 3, z: 0.8 }));
      break;
    }
    case 'dragonBones': {   // Drachengrab: Wirbelsäule, Rippenbögen, Schädel mit Hörnern
      const bone = '#ece2c8', bd = '#b8a888';
      for (let k = 0; k < 14; k++) { const x = -7 + k * 1.1, y = 1 + Math.sin(k / 13 * Math.PI) * 1.5; P.push(part(box(0.7, 0.6, 0.6), bone, { x, y, dark: bd })); }
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) {
        const g = new THREE.TorusGeometry(2.2 - Math.abs(k - 3) * 0.2, 0.14, 5, 10, Math.PI * 0.62);
        P.push(part(g, bone, { x: -4 + k * 1.2, y: 0.4, z: 0, ry: Math.PI / 2, rz: s > 0 ? 0.3 : Math.PI - 0.3, dark: bd }));
      }
      P.push(part(box(2.4, 1.4, 1.6), bone, { x: 8.2, y: 1.2, rz: -0.2, dark: bd }), part(box(1.8, 0.5, 1.3), bone, { x: 8.6, y: 0.4, rz: 0.15 }));
      for (const s of [-1, 1]) P.push(part(cone(0.3, 2.2, 6), bone, { x: 7.6, y: 2.6, z: s * 0.6, rz: 0.9, rx: s * 0.3 }));
      for (let k = 0; k < 6; k++) P.push(part(box(0.4, 0.3, 0.3), bone, { x: -8 - k * 0.8, y: 0.3, z: Math.sin(k) * 0.6 }));
      break;
    }
    case 'ruinedTower': {   // eingestürzter Magierturm: halber Turm, Mauerreste, Trümmer
      const st = '#8a8094', sd = '#4a4458';
      P.push(part(new THREE.CylinderGeometry(3, 3.4, 9, 12, 1, true, 0, Math.PI * 1.3), st, { y: 4.5, dark: sd }));
      P.push(part(new THREE.CylinderGeometry(2.6, 3, 9, 12, 1, true, 0, Math.PI * 1.3), shade(st, -0.25), { y: 4.5 }));
      P.push(part(new THREE.CylinderGeometry(3.1, 3.1, 0.6, 12, 1, false, 0, Math.PI * 1.3), shade(st, 0.1), { y: 9 }));
      for (let k = 0; k < 14; k++) P.push(part(box(0.8 + rnd(), 0.5 + rnd() * 0.6, 0.8 + rnd()), st, { x: -2 + rnd() * 9, y: 0.3, z: -4 + rnd() * 8, ry: rnd() * 3, jitter: 0.15, seed: k + 400, dark: sd }));
      P.push(part(box(0.6, 2.2, 3), st, { x: 5, y: 1.1, z: 2, dark: sd }));
      break;
    }
    case 'witchHut': {   // Hexenhütte auf Stelzen, schiefes Dach, Leiter, Kessel, Kürbisse
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) P.push(part(cyl(0.15, 0.2, 2.6, 5), '#4a3a2a', { x, y: 1.3, z }));
      P.push(part(box(4, 0.25, 4), '#5a4a38', { y: 2.6 }), part(box(3.4, 2.4, 3.2), '#6a5a48', { y: 3.9, rz: 0.04, dark: '#3a2e24' }));
      P.push(part(cone(3.2, 3, 5), '#3a4a3a', { y: 6.4, rz: 0.2, ry: 0.3, dark: '#1a2a1a' }), part(cone(0.6, 1.4, 5), '#3a4a3a', { x: 0.7, y: 8.2, rz: 0.7 }));
      for (let k = 0; k < 6; k++) P.push(part(box(0.9, 0.06, 0.12), '#7a5a3a', { x: 2.2, y: 0.3 + k * 0.42, z: 0.4, rz: -0.35 }));
      P.push(part(new THREE.SphereGeometry(0.8, 10, 6, 0, Math.PI * 2, Math.PI / 2.4, Math.PI / 1.8), '#2a2a2e', { x: 3.6, y: 0.75, z: -1.6 }));
      for (const [x, z] of [[-3, 2.4], [-3.6, 1.2], [3, 2.6]]) P.push(part(ico(0.45, 1), '#e8822a', { x, y: 0.4, z, sy: 0.8, smooth: true }));
      break;
    }
    case 'jetty': {   // Fischersteg mit Boot und Laterne (zeigt in +Z aufs Wasser)
      for (let k = 0; k < 12; k++) P.push(part(box(2.2, 0.15, 0.55), k % 2 ? '#a87a48' : '#9a6c3c', { y: 0.35, z: k * 0.6, dark: '#6a4a28' }));
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) P.push(part(cyl(0.1, 0.12, 1.6, 5), '#6a4a28', { x: s * 1.05, y: -0.2, z: k * 2.2 }));
      P.push(part(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#8a5a32', { x: 2.4, y: 0.2, z: 5.5, sx: 0.8, sz: 2.2, dark: '#5a3a1e' }));
      // Boden, Sitzbänke und ein eingelegtes Ruder über der Wasserlinie
      P.push(part(cyl(1,1,.09,12), '#854931', { x:2.4, y:.08, z:5.5, sx:.77, sz:2.14, grad:.05 }));
      for (let i=-3; i<=3; i++) {
        const seat = Math.abs(i) === 2;
        P.push(part(box(seat ? 1.31 : 1.45*Math.sqrt(1-i*i/13),.08,.48), seat ? '#e5a564' : '#a96338',
          { x:2.4, y:seat ? .26 : .13, z:5.5+i*.53, dark:'#71412b' }));
      }
      P.push(part(box(.09,.08,3.15),'#eeca82',{x:2.38,y:.36,z:5.47,ry:.26}),
        part(box(.3,.08,.54),'#eda954',{x:2.76,y:.37,z:6.9,ry:.26}));
      P.push(part(cyl(0.06, 0.06, 2, 4), '#3a3a3a', { x: 1, y: 1.4, z: 6.8 }), part(box(0.3, 0.4, 0.3), '#ffe9a0', { x: 1, y: 2.5, z: 6.8, grad: 0 }));
      break;
    }
    case 'crystalSpire': break;   // eigenes Leuchtmaterial (world.js)
  }
  return P.length ? merge(P) : null;
}
// Kristallnadeln (eigenes, leuchtendes Material)
export function crystalSpireGeo() {
  const P = [];
  const rnd = mulberry32(77);
  for (let k = 0; k < 11; k++) {
    const a = rnd() * 6.28, d = k ? 1 + rnd() * 3.5 : 0, h = k ? 3 + rnd() * 5 : 9;
    const g = new THREE.CylinderGeometry(0, 0.6 + h * 0.08, h, 6);
    P.push(part(g, k % 3 ? '#9ae8ff' : '#c8a0ff', { x: Math.cos(a) * d, y: h / 2 - 0.3, z: Math.sin(a) * d, rx: (rnd() - 0.5) * 0.6, rz: (rnd() - 0.5) * 0.6, grad: 0.4 }));
  }
  return merge(P);
}

// Seerosen und Schilf in einem einzigen Mesh. Im Westen bleibt Platz für den Steg.
export function lakePlantsGeo(rnd) {
  const parts = [];
  for (const a of [.18, .99, 1.48, 2.48, 2.86, 3.59, 4.17, 5.06, 5.64]) {
    const x = Math.cos(a), z = Math.sin(a);
    for (let j = 0; j < 6; j++) {
      const d = 12.9 + rnd() * 1.8, b = a + .061 * (j - 3);
      const px = Math.cos(b)*d, pz = Math.sin(b)*d, r = .22 + rnd()*.26;
      parts.push(part(new THREE.CircleGeometry(r, 10, j, 5.85), j%2 ? '#6dba53' : '#419c65',
        { x: px, z: pz, y: .052, rx: -Math.PI/2, grad: .18 }));
      if (j === 1 || j === 4) {
        for (let i=0; i<7; i++) {
          const t = i*Math.PI*2/7;
          parts.push(part(ico(.12, 0), '#fff4f1', { x: px+.13*Math.cos(t), y:.155, z:pz+.13*Math.sin(t), sy:1.55, ry:-t, rz:-.97, dark:'#ee5699' }));
        }
        parts.push(part(ico(.11,0), '#ffbf32', { x:px, y:.2, z:pz }));
      }
    }
    for (let k=0; k<18; k++) {
      const side = (rnd()-.5)*3, d=15.32+rnd()*.66;
      const px=x*d-side*z, pz=z*d+side*x, h=.36+rnd()*.9;
      parts.push(part(cone(.073,h+.32,4), '#bbd349', { x:px, y:h/2-.16, z:pz, rz:rnd()-.5, dark:'#387954' }));
      if(k%5===0) parts.push(part(cyl(.05,.06,.33,6),'#a6592e',{x:px,z:pz,y:h, dark:'#623324'}));
    }
  }
  return merge(parts);
}

// ------------------------------------------------------------ Korallentempel und Frostzitadelle
// Verzweigte Koralle (Fächer aus schrägen Ästen mit Kugelspitzen)
export function coralGeo(v = 0) {
  const r = mulberry32(300 + v), parts = [];
  const col = ['#ff7a6a', '#ff9ad0', '#ffb05a'][v % 3];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + r(), tilt = 0.25 + r() * 0.45, h = 0.6 + r() * 0.6;
    const x = Math.sin(a) * Math.sin(tilt) * h * 0.5, z = Math.cos(a) * Math.sin(tilt) * h * 0.5;
    parts.push(part(cyl(0.04, 0.08, h, 5), col, { x, y: h * 0.45, z, rx: Math.cos(a) * tilt, rz: -Math.sin(a) * tilt }));
    parts.push(part(sph(0.09, 6, 5), shade(col, 0.25), { x: x * 2, y: h * 0.92, z: z * 2 }));
  }
  parts.push(part(ico(0.22, 0), shade(col, -0.2), { y: 0.1, sy: 0.6 }));
  return merge(parts);
}
// Seetang: lange, schmale, gebogene Blätter
export function seaweedGeo() {
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7, h = 1.2 + k * 0.25;
    parts.push(part(cone(0.09, h, 4), k % 2 ? '#2fa06a' : '#4fc08a', { x: Math.cos(a) * 0.15, y: h / 2, z: Math.sin(a) * 0.15, rz: (k - 1.5) * 0.12, rx: Math.sin(a) * 0.15, dark: '#145a3a' }));
  }
  return merge(parts);
}
export function shellsGeo() {
  return merge([
    part(sph(0.16, 8, 4), '#ffe8f0', { y: 0.05, sy: 0.35, rz: 0.2 }),
    part(cone(0.1, 0.25, 6), '#ffd0b0', { x: 0.25, y: 0.05, z: 0.08, rz: Math.PI / 2 }),
    part(sph(0.06, 6, 5), '#ffffff', { x: -0.18, y: 0.06, z: 0.12 }),
  ]);
}
export function iceSpikeGeo() {
  return merge([
    part(cone(0.32, 1.6, 5), '#cfeaff', { y: 0.8, jitter: 0.06, seed: 70, dark: '#7fb8e8' }),
    part(cone(0.18, 0.9, 5), '#e8f6ff', { x: 0.3, y: 0.42, z: 0.12, rz: -0.25, dark: '#8fc8f0' }),
    part(cone(0.14, 0.7, 5), '#e8f6ff', { x: -0.25, y: 0.33, z: -0.1, rz: 0.3, dark: '#8fc8f0' }),
  ]);
}
// Eiszapfen hängen an der Wandkrone (Spitze nach unten)
export function icicleGeo() {
  return merge([0, 1, 2].map((k) => part(cone(0.1 - k * 0.015, 0.9 - k * 0.2, 5), '#e8f6ff', { x: (k - 1) * 0.22, y: 2.6 - (0.9 - k * 0.2) / 2, rx: Math.PI, dark: '#9fd0f5' })));
}
export function snowdriftGeo() {
  return merge([
    part(sph(0.5, 10, 6), '#f4faff', { y: 0, sy: 0.3, sx: 1.4, smooth: true, dark: '#c8e0f0' }),
    part(sph(0.3, 8, 6), '#ffffff', { x: 0.4, y: 0.02, z: 0.15, sy: 0.35, smooth: true, dark: '#d0e4f2' }),
  ]);
}
// Tempelsäule mit Korallenbewuchs, Eissäule (für Pfeiler in den neuen Dungeons)
export function templePillarGeo() {
  return merge([
    part(box(1.6, 0.4, 1.6), '#d8c8a0', { y: 0.2, dark: '#9a8a68' }),
    part(cyl(0.6, 0.66, 3.6, 12), '#e8dcb8', { y: 2.2, dark: '#a89870' }),
    part(box(1.6, 0.4, 1.6), '#d8c8a0', { y: 4.2 }),
    part(sph(0.3, 6, 5), '#ff7a6a', { x: 0.55, y: 1.0, z: 0.3 }), part(sph(0.22, 6, 5), '#ff9ad0', { x: -0.5, y: 2.6, z: 0.35 }),
    part(cone(0.08, 0.6, 4), '#2fa06a', { x: 0.65, y: 0.4, z: -0.3 }),
  ]);
}
export function icePillarGeo() {
  return merge([
    part(box(1.6, 0.5, 1.6), '#9fc0d8', { y: 0.25, dark: '#6a8aa8' }),
    part(cyl(0.55, 0.7, 3.6, 6), '#cfeaff', { y: 2.3, dark: '#8fbce0', jitter: 0.05, seed: 44 }),
    part(new THREE.OctahedronGeometry(0.55, 0), '#e8f6ff', { y: 4.6, sy: 1.6 }),
  ]);
}
// Eingang Korallentempel: Säulentor aus hellem Stein, mit Korallen bewachsen, Muschelgiebel
export function templeGateGeo() {
  const parts = [
    part(cyl(0.7, 0.8, 5.6, 10), '#e8dcb8', { x: -3.4, y: 2.8, dark: '#a89870' }),
    part(cyl(0.7, 0.8, 5.6, 10), '#e8dcb8', { x: 3.4, y: 2.8, dark: '#a89870' }),
    part(box(8.6, 1.0, 1.8), '#d8c8a0', { y: 6.0 }),
    part(new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#ffd0c0', { y: 6.5, sz: 0.4, dark: '#e8a090' }),
    part(box(7.6, 0.3, 3), '#d0c09a', { y: 0.15, z: 1.2 }),
    part(box(7, 4.8, 1), '#0e3040', { y: 2.4, z: -1.0 }),
  ];
  const r = mulberry32(310);
  for (let k = 0; k < 9; k++) parts.push(part(sph(0.25 + r() * 0.2, 6, 5), ['#ff7a6a', '#ff9ad0', '#ffb05a'][k % 3], { x: (r() < 0.5 ? -1 : 1) * (3.2 + r() * 0.8), y: r() * 5, z: 0.5 + r() * 0.3 }));
  for (let k = 0; k < 6; k++) parts.push(part(cone(0.1, 1.2 + r(), 4), '#2fa06a', { x: (r() - 0.5) * 8, y: 0.6, z: 1 + r() * 1.5, rz: (r() - 0.5) * 0.4 }));
  return merge(parts);
}
// Eingang Frostzitadelle: schwere Eistürme mit Zinnen und Eisspitzen
export function frostGateGeo() {
  const parts = [
    part(box(2.2, 7.5, 2.2), '#b8d4ea', { x: -4, y: 3.75, dark: '#6f90b0' }),
    part(box(2.2, 7.5, 2.2), '#b8d4ea', { x: 4, y: 3.75, dark: '#6f90b0' }),
    part(box(10.4, 1.6, 2.4), '#a8c8e0', { y: 7.4 }),
    part(box(6, 5.6, 1), '#10202e', { y: 2.8, z: -1.0 }),
    part(box(8.6, 0.35, 3.2), '#c8dcec', { y: 0.17, z: 1.3 }),
  ];
  for (const x of [-4.6, -3.4, 3.4, 4.6]) parts.push(part(box(0.6, 0.8, 0.6), '#b8d4ea', { x, y: 7.9 }));
  for (const [x, h] of [[-4, 3], [4, 3], [0, 2.2], [-2, 1.4], [2, 1.4]]) parts.push(part(cone(0.45, h, 5), '#e8f6ff', { x, y: 8.2 + h / 2, dark: '#9fd0f5' }));
  for (const x of [-2.6, -1.6, -0.6, 0.6, 1.6, 2.6]) parts.push(part(cone(0.12, 0.7, 4), '#e8f6ff', { x, y: 6.25, z: 1.0, rx: Math.PI }));
  return merge(parts);
}
