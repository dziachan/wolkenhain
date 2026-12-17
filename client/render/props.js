// Low-Poly-Requisiten mit Vertexfarben (knubbelige Bäume, lila Felsen, Zäune, Möbel …).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../shared/rng.js';

const tmpC = new THREE.Color();

// Teilgeometrie: Farbe (mit Höhenverlauf) + Transformation
function part(geo, color, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, grad = 0.25, jitter = 0, seed = 1, dark = null } = {}) {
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
  const g = mergeGeometries(parts, false);
  g.computeVertexNormals();
  return g;
}

const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sph = (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs);

// ------------------------------------------------------------ Natur
const TREE_GREENS = [['#5cbf48', '#2f7a2a'], ['#76d24f', '#3a8a2e'], ['#4fae44', '#286a2a']];
export function treeGeo(v = 0) {
  const [c, d] = TREE_GREENS[v % 3];
  return merge([
    part(cyl(0.22, 0.34, 1.8, 7), '#8a5a32', { y: 0.9, dark: '#5a3a1e' }),
    part(cyl(0.08, 0.12, 0.9, 5), '#8a5a32', { x: 0.35, y: 1.6, rz: -0.7 }),
    part(ico(1.45, 1), c, { y: 2.65, jitter: 0.25, seed: 3 + v, dark: d }),
    part(ico(1.05, 1), c, { x: 0.95, y: 2.2, z: 0.35, jitter: 0.2, seed: 5 + v, dark: d }),
    part(ico(1.1, 1), c, { x: -0.85, y: 2.3, z: -0.25, jitter: 0.2, seed: 7 + v, dark: d }),
    part(ico(0.95, 1), c, { x: 0.15, y: 3.45, z: 0.1, jitter: 0.18, seed: 9 + v, dark: d }),
    part(ico(0.85, 1), c, { x: -0.2, y: 2.4, z: 0.95, jitter: 0.15, seed: 11 + v, dark: d }),
  ]);
}
export function pineGeo(v = 0) {
  const c = ['#3f9a52', '#348a4a', '#4aa85a'][v % 3];
  return merge([
    part(cyl(0.18, 0.26, 1.2, 6), '#7a4a2a', { y: 0.6 }),
    part(cone(1.5, 1.9, 8), c, { y: 1.9, dark: '#1f5a32' }),
    part(cone(1.15, 1.7, 8), c, { y: 2.9, dark: '#24603a' }),
    part(cone(0.8, 1.5, 8), c, { y: 3.8, dark: '#2a6a40' }),
  ]);
}
export function blossomGeo() {
  return merge([
    part(cyl(0.22, 0.34, 1.9, 7), '#7a4a3a', { y: 0.95, dark: '#4a2a1e' }),
    part(ico(1.5, 1), '#ffc2dc', { y: 2.7, jitter: 0.25, seed: 13, dark: '#e0789e' }),
    part(ico(1.1, 1), '#ffd6e8', { x: 1, y: 2.3, z: 0.3, jitter: 0.2, seed: 14, dark: '#e0789e' }),
    part(ico(1.1, 1), '#ffb3d0', { x: -0.9, y: 2.4, z: -0.3, jitter: 0.2, seed: 15, dark: '#d8608a' }),
    part(ico(0.9, 1), '#ffe0ee', { y: 3.5, jitter: 0.18, seed: 16, dark: '#e0789e' }),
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
    part(ico(0.6, 1), '#5fbf48', { y: 0.45, jitter: 0.12, seed: 40 + v, dark: '#2f7a2a' }),
    part(ico(0.45, 1), '#6fcf4a', { x: 0.5, y: 0.35, z: 0.1, jitter: 0.1, seed: 41 + v, dark: '#2f7a2a' }),
    part(ico(0.42, 1), '#58b544', { x: -0.45, y: 0.33, z: -0.1, jitter: 0.1, seed: 42 + v, dark: '#2f7a2a' }),
  ];
  if (v !== 1) for (const [x, y, z] of [[0.2, 0.9, 0.35], [-0.3, 0.7, 0.4], [0.6, 0.6, 0.35], [-0.1, 0.8, -0.4]]) parts.push(part(ico(0.08, 0), v === 2 ? '#ffe066' : '#ff4d5a', { x, y, z }));
  return merge(parts);
}
export function bigShroomGeo(v = 0) {
  const cap = ['#e2524a', '#5aa8e8', '#b47ae0'][v % 3];
  const parts = [
    part(cyl(0.28, 0.36, 1.4, 8), '#fff1d8', { y: 0.7, dark: '#d8c2a0' }),
    part(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap, { y: 1.3, sy: 0.75, dark: null }),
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
    part(cyl(0.07, 0.1, 2.6, 6), '#3a4a5a', { y: 1.3 }),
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
  const parts = [part(cyl(1.2, 1.3, 0.35, 12), '#a89a86', { y: 0.17 }), part(cyl(1.05, 1.05, 0.1, 12), '#6a4a2a', { y: 0.36 })];
  const r = mulberry32(70 + v);
  const cols = ['#ff5a7a', '#ffe066', '#ff9ac0', '#c8a0ff', '#ffffff'];
  for (let k = 0; k < 14; k++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.85;
    parts.push(part(cyl(0.02, 0.02, 0.35, 3), '#4a8a3a', { x: Math.cos(a) * d, y: 0.55, z: Math.sin(a) * d }));
    parts.push(part(ico(0.13, 0), cols[k % 5], { x: Math.cos(a) * d, y: 0.75, z: Math.sin(a) * d, grad: 0 }));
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
  for (let k = 0; k < 6; k++) parts.push(part(box(0.44, 0.06, 1.5), k % 2 ? '#fff6e6' : stripe, { x: -1.1 + 0.22 + k * 0.44, y: 2.15, z: 0.05, rx: 0.25, grad: 0 }));
  for (let k = 0; k < 5; k++) parts.push(part(sph(0.13, 6, 4), ['#ff5a4a', '#ffe066', '#8fe35a', '#ff9a3a', '#c8a0ff'][k], { x: -0.8 + k * 0.4, y: 1.0, z: 0.1 }));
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
  parts.push(part(ico(0.8, 1), '#4fae44', { x: -3, y: 4, z: 0.4, jitter: 0.2, seed: 140, dark: '#2f6a2a' }));
  parts.push(part(ico(0.7, 1), '#5fbf48', { x: 2.6, y: 4.3, z: 0.3, jitter: 0.2, seed: 141, dark: '#2f6a2a' }));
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
export function makeHouse(h, textures) {
  const g = new THREE.Group();
  const H = 3.2;
  const wallMat = (front) => new THREE.MeshLambertMaterial({ map: front ? textures.front : textures.side });
  const mats = [wallMat(false), wallMat(false), new THREE.MeshLambertMaterial({ color: '#7a4a2a' }), new THREE.MeshLambertMaterial({ color: '#7a4a2a' }), wallMat(true), wallMat(false)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(h.w, H, h.d), mats);
  body.position.y = H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Satteldach (Prisma) mit Überstand
  const rw = h.w + 0.9, rd = h.d + 1.0, rh = 2.4;
  const shape = new THREE.Shape();
  shape.moveTo(-rd / 2, 0);
  shape.lineTo(0, rh);
  shape.lineTo(rd / 2, 0);
  shape.lineTo(-rd / 2, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: rw, bevelEnabled: false });
  roofGeo.translate(0, 0, -rw / 2);
  roofGeo.rotateY(Math.PI / 2);
  // UVs für Ziegel neu setzen
  const uv = roofGeo.attributes.uv;
  const p = roofGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.5, (p.getY(i) + Math.abs(p.getZ(i))) * 0.5);
  const roof = new THREE.Mesh(roofGeo, [new THREE.MeshLambertMaterial({ map: textures.roof }), new THREE.MeshLambertMaterial({ map: textures.roof })]);
  roof.position.y = H;
  roof.castShadow = true;
  g.add(roof);
  // Giebelfüllung
  const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: '#fbe9cf', side: THREE.DoubleSide }));
  for (const s of [-1, 1]) {
    const m = gable.clone();
    m.rotation.y = Math.PI / 2;
    m.position.set(s * (h.w / 2), H, 0);
    m.scale.set(h.d / rd, 0.92, 1);
    g.add(m);
  }
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), new THREE.MeshLambertMaterial({ color: '#a89a86' }));
  chim.position.set(h.w * 0.25, H + 1.9, -h.d * 0.15);
  chim.castShadow = true;
  g.add(chim);
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.rot;
  return g;
}

export const PROP_BUILDERS = {
  tree: treeGeo, pine: pineGeo, blossom: blossomGeo, deadtree: deadTreeGeo, rock: rockGeo, bush: bushGeo,
  bigshroom: bigShroomGeo, reed: reedGeo, stalagmite: stalagmiteGeo, pebbles: pebblesGeo, bones: bonesGeo,
  fence: fenceGeo, lamp: lampGeo, barrel: barrelGeo, crate: crateGeo, bench: benchGeo, anvil: anvilGeo,
  flowerbed: flowerbedGeo, stall: stallGeo, sign: signGeo, ruin: ruinGeo, pillar: pillarGeo, candles: candlesGeo,
};
