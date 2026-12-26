// Aussehen der sieben Regionen: Pflanzen, Felsen, Wahrzeichen, Gras und Luft (Licht, Nebel, Farbstimmung).
// Wo etwas steht, entscheidet shared/nature.js.
import * as THREE from 'three';
import { mulberry32 } from '../../shared/rng.js';
import { part, merge, box, cyl, ico, cone, sph, treeGeo, rockGeo } from './props.js';

const TAU = Math.PI * 2;
const dode = (r) => new THREE.DodecahedronGeometry(r, 0);
const leaf = (r, c, d, x, y, z, k, sy = 0.8) => part(ico(r, r > 1.15 ? 2 : 1), c, { x, y, z, sy, jitter: r * 0.14, seed: k, dark: d, smooth: true, grad: 0.3 });
// Ast oder Stamm von a nach b
function limb(a, b, r0, r1, c, dark, seg = 7) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return part(cyl(r1, r0, L, seg), c, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rx: e.x, ry: e.y, rz: e.z, dark });
}

// ------------------------------------------------------------ Flüsterwald
function ancientGeo(v) {   // uralter Riese: gedrehter Stamm, Brettwurzeln, hohe Krone, Moos und Ranken
  const r = mulberry32(700 + v), P = [], bark = ['#5a4a44', '#4e4440', '#62504a'][v], bd = '#241d22', lean = (v - 1) * 0.5;
  P.push(limb([0, -0.2, 0], [lean * 0.4, 3.4, 0.2], 1.45, 0.95, bark, bd, 9), limb([lean * 0.4, 3.2, 0.2], [lean, 7.2, -0.1], 0.98, 0.62, bark, '#3a3034', 9));
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + r() * 0.4, l = 1.9 + r() * 1.1; P.push(limb([Math.cos(a) * 0.7, 1.4 + r() * 0.6, Math.sin(a) * 0.7], [Math.cos(a) * l, -0.15, Math.sin(a) * l], 0.42, 0.16, bark, bd, 6)); }
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU + v, l = 2 + r() * 1.1, y = 7.6 + r() * 1.4, x = lean + Math.cos(a) * l, z = Math.sin(a) * l;
    P.push(limb([lean * 0.8, 5.6 + r(), 0], [x, y, z], 0.34, 0.16, bark, bd, 6));
    { const c = ['#1c4c3c', '#17403e', '#275638'][(k + v) % 3]; for (const [q, ox, oy, oz] of [[1.25, 0, 0.4, 0], [0.85, 0.9, 0.1, 0.5], [0.8, -0.7, 0.2, -0.7], [0.7, 0.1, 0.95, 0.4]]) P.push(leaf(q + r() * 0.2, c, '#0c2426', x + ox, y + oy, z + oz, k * 7 + v + q * 9, 0.6)); }
    for (let q = 0; q < 2; q++) P.push(part(cone(0.07, 1.6 + r() * 1.6, 4), '#5a9068', { x: x + r() - 0.5, y: y - 1, z: z + r() - 0.5, rx: Math.PI, dark: '#24483c' }));
  }
  P.push(leaf(1.3, '#25593f', '#0c2626', lean, 9.4, 0, 90 + v, 0.6), leaf(0.8, '#31683f', '#103028', lean + 0.7, 9.9, 0.5, 93 + v, 0.6));
  P.push(leaf(0.75, '#6a9c4e', '#2c5030', 0.65, 1.1, 0.75, 60 + v, 0.5), leaf(0.6, '#5f9448', '#2c5030', -0.8, 2.2, 0.4, 61 + v, 0.5));
  P.push(part(sph(0.45, 10, 5), '#ffb86a', { x: 1.0, y: 2.3, z: 0.7, sy: 0.3, dark: '#a8602a', smooth: true }), part(sph(0.34, 10, 5), '#ffc880', { x: 0.95, y: 2.8, z: 0.45, sy: 0.3, dark: '#a8602a', smooth: true }));
  return merge(P);
}
function darkPineGeo(v) {   // hohe, schmale Tanne mit nacktem Unterstamm
  const c = ['#2f5f52', '#2a564e', '#386654'][v], P = [part(cyl(0.14, 0.28, 3, 7), '#4a3a36', { y: 1.5, dark: '#241c20' })];
  for (let k = 0; k < 5; k++) P.push(part(cone(1.35 - k * 0.24, 1.5, 9), c, { y: 2.5 + k * 0.92, jitter: 0.12, seed: k + v * 9, dark: '#12302e', smooth: true }));
  return merge(P);
}
function fernGeo(v) {
  const r = mulberry32(760 + v), P = [], c = ['#4f9a5a', '#3f8a5e', '#64a852'][v];
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + r() * 0.4, l = 0.7 + r() * 0.35; P.push(part(cone(0.17, l, 4), c, { x: Math.cos(a) * l * 0.4, y: 0.3, z: Math.sin(a) * l * 0.4, sz: 0.5, rx: Math.sin(a) * 1.05, rz: -Math.cos(a) * 1.05, dark: '#1f4a3a' })); }
  return merge(P);
}
function logGeo(v) {
  const P = [part(cyl(0.42, 0.5, 3.2, 9), '#5c4a40', { y: 0.42, rz: Math.PI / 2, dark: '#2a2024' }), part(cyl(0.34, 0.34, 0.06, 9), '#d8b88a', { x: 1.62, y: 0.42, rz: Math.PI / 2 }), leaf(0.75, '#6aa04e', '#2f5a34', -0.5, 0.72, 0, 5 + v, 0.35), leaf(0.5, '#5f9448', '#2f5a34', 0.7, 0.75, 0.1, 6 + v, 0.35)];
  for (const [x, z] of [[0.2, 0.45], [0.55, 0.5], [-1, 0.42]]) P.push(part(cyl(0.05, 0.06, 0.25, 5), '#fff1d8', { x, y: 0.62, z }), part(sph(0.16, 8, 5), '#e8784a', { x, y: 0.75, z, sy: 0.6, smooth: true }));
  return merge(P);
}
const mossRockGeo = (v) => merge([part(dode(0.85), ['#6c7478', '#626a72', '#747a78'][v], { y: 0.38, sx: 1.25, sy: 0.9, jitter: 0.25, seed: 80 + v, dark: '#363c46' }), leaf(0.72, '#6a9c50', '#355a38', -0.05, 0.85, 0, 81 + v, 0.32), part(dode(0.42), '#6c7478', { x: 0.85, y: 0.18, z: 0.35, jitter: 0.12, seed: 83 + v, dark: '#363c46' })]);

// ------------------------------------------------------------ Goldhain
const MAPLE = [['#f0922e', '#a8421e'], ['#e4572e', '#8a2a24'], ['#f6bf3c', '#b8701e']];
function birchGeo(v) {
  const c = ['#f8d048', '#f2b038', '#fbe070'][v], P = [part(cyl(0.12, 0.2, 3.6, 8), '#f6f0e4', { y: 1.8, dark: '#cfc6b8', rz: 0.04 })];
  for (let k = 0; k < 6; k++) P.push(part(box(0.2, 0.05, 0.12), '#4a4442', { x: 0.05 - k * 0.015, y: 0.5 + k * 0.48, z: 0.1, ry: k }));
  for (const [r, x, y, z] of [[0.95, 0, 3.5, 0], [0.75, 0.5, 2.9, 0.2], [0.72, -0.5, 3.0, -0.2], [0.7, 0.1, 4.4, 0], [0.5, -0.1, 2.7, 0.55]]) P.push(leaf(r, c, '#c07a20', x, y, z, k0(x, y) + v, 1.1));
  return merge(P);
}
const k0 = (x, y) => Math.round(x * 10 + y * 7) + 20;
const hayGeo = () => merge([part(cyl(0.85, 0.85, 1.3, 16), '#e8c25a', { y: 0.85, rz: Math.PI / 2, dark: '#b0802e' }), ...[-0.35, 0.35].map((x) => part(cyl(0.875, 0.875, 0.08, 16), '#a8682e', { x, y: 0.85, rz: Math.PI / 2 })), ...[-1, 1].flatMap((s) => [0.6, 0.35].map((r, i) => part(cyl(r, r, 0.03, 14), i ? '#e8c25a' : '#c8963a', { x: s * (0.66 + i * 0.015), y: 0.85, rz: Math.PI / 2 })))]);
function pumpkinGeo(v) {
  const P = [], one = (x, z, s) => { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; P.push(part(sph(0.3 * s, 8, 6), '#f08a2a', { x: x + Math.cos(a) * 0.17 * s, y: 0.28 * s, z: z + Math.sin(a) * 0.17 * s, sy: 0.95, dark: '#b04e18', smooth: true })); } P.push(part(cyl(0.04, 0.07, 0.22 * s, 5), '#5a7a38', { x, y: 0.62 * s, z, rz: 0.3 })); };
  one(0, 0, 1.2); if (v !== 1) one(0.85, 0.35, 0.8); if (v === 2) one(-0.6, 0.6, 0.6);
  return merge(P);
}
function leafPileGeo(v) {
  const r = mulberry32(780 + v), P = [part(cone(0.95, 0.34, 9), '#c8702c', { y: 0.15, smooth: true, dark: '#9a4a20' })];
  for (let k = 0; k < 54; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.6; P.push(part(box(0.22, 0.02, 0.15), ['#f0a030', '#e4572e', '#f6c84a', '#b8481e'][k % 4], { x: Math.cos(a) * d, y: d < 0.9 ? 0.34 * (1 - d / 0.95) + 0.05 : 0.04, z: Math.sin(a) * d, ry: a * 3, rx: (r() - 0.5) * 0.7, grad: 0.1 })); }
  return merge(P);
}

// ------------------------------------------------------------ Kieselhügel (roter Canyon)
const STRATA = ['#b0502f', '#dc8448', '#c4643a', '#eeb47a', '#b8562f', '#e29a5c'];
function mesaGeo(v) {   // Tafelberg aus farbigen Gesteinsbändern
  const r = mulberry32(800 + v), P = [], n = [5, 7, 4][v], R = [3.2, 2.2, 3.8][v]; let y = -0.4;
  for (let k = 0; k < n; k++) {
    const h = 0.8 + r() * 0.75, w = R * (1 - k * (v === 1 ? 0.07 : 0.09)) * (k % 2 ? 0.93 : 1.03);
    P.push(part(cyl(w * 0.96, w, h, 10), STRATA[(k + v) % 6], { x: (r() - 0.5) * 0.35, y: y + h / 2, z: (r() - 0.5) * 0.35, ry: r(), jitter: 0.3, seed: k + v * 20, grad: 0.16 })); y += h * 0.95;
  }
  P.push(part(cyl(R * 0.55, R * 0.62, 0.14, 9), '#c8a850', { y: y + 0.03, jitter: 0.1, dark: '#98803a' }));
  for (let k = 0; k < 6; k++) { const a = r() * TAU; P.push(part(dode(0.35 + r() * 0.5), STRATA[k % 4], { x: Math.cos(a) * (R + 0.2), y: 0.15, z: Math.sin(a) * (R + 0.2), jitter: 0.15, seed: k + 50 })); }
  return merge(P);
}
function redRockGeo(v) {
  const c = STRATA[v], P = [part(dode(0.8), c, { y: 0.4, sx: 1.2, sy: v === 1 ? 1.8 : 0.9, jitter: 0.28, seed: 90 + v, dark: '#7a3424' }), part(dode(0.45), STRATA[v + 1], { x: 0.75, y: 0.2, z: 0.3, jitter: 0.15, seed: 93 + v, dark: '#7a3424' })];
  if (v === 2) P.push(part(cyl(0.75, 0.5, 0.45, 8), '#eeb47a', { y: 1.25, jitter: 0.15, seed: 97, dark: '#b0502f' }));
  return merge(P);
}
function cactusGeo(v) {
  const c = '#5a9a5e', d = '#2c5e48', P = [part(cyl(0.24, 0.27, 1.7, 9), c, { y: 0.85, dark: d }), part(sph(0.24, 9, 6), c, { y: 1.7, smooth: true, dark: '#4a8a54' })];
  for (const [s, y, h] of v === 0 ? [[1, 0.7, 0.7], [-1, 1, 0.5]] : v === 1 ? [[1, 0.9, 0.6]] : [[-1, 0.6, 0.8], [1, 1.05, 0.4]]) P.push(part(cyl(0.13, 0.13, 0.45, 7), c, { x: s * 0.36, y, rz: Math.PI / 2, dark: d }), part(cyl(0.14, 0.14, h, 7), c, { x: s * 0.56, y: y + h / 2, dark: d }), part(sph(0.14, 7, 5), c, { x: s * 0.56, y: y + h, smooth: true }));
  P.push(part(ico(0.14, 1), '#ff6aa0', { y: 1.97, sy: 0.7 }), part(ico(0.06, 1), '#ffe066', { y: 2.06 }));
  return merge(P);
}
function dryBushGeo(v) {
  const r = mulberry32(820 + v), P = [];
  for (let k = 0; k < 12; k++) { const a = r() * TAU, t = 0.4 + r() * 0.6; P.push(part(cone(0.05, 0.7 + r() * 0.4, 4), ['#d8a848', '#c08a3a', '#e8c468'][k % 3], { x: Math.cos(a) * 0.25, y: 0.32, z: Math.sin(a) * 0.25, rx: Math.sin(a) * t, rz: -Math.cos(a) * t, dark: '#8a5a2a' })); }
  return merge(P);
}

// ------------------------------------------------------------ Nebelmoor
function willowGeo(v) {   // Trauerweide mit herabhängenden Flechten
  const r = mulberry32(840 + v), P = [], b = '#4c4448', d = '#201c24', s = v === 1 ? -1 : 1;
  P.push(limb([0, -0.1, 0], [s * 0.6, 2, 0.1], 0.6, 0.4, b, d, 8), limb([s * 0.6, 1.9, 0.1], [-s * 0.1, 3.8, 0], 0.42, 0.24, b, d, 7));
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; P.push(limb([Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3], [Math.cos(a) * 1.2, -0.1, Math.sin(a) * 1.2], 0.2, 0.08, b, d, 5)); }
  P.push(leaf(1.35, '#38452a', '#161f1a', 0, 4.5, 0, 88 + v, 0.55), leaf(0.9, '#455030', '#1e281c', 0.5, 5, -0.3, 89 + v, 0.6));
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU, l = 1.3 + r() * 0.8, x = Math.cos(a) * l, z = Math.sin(a) * l, y = 4 + r() * 0.5;
    P.push(limb([0, 3.4, 0], [x, y, z], 0.16, 0.07, b, d, 5), leaf(1.0, ['#3e4a2a', '#34442e', '#4a502e'][k % 3], '#1e2a22', x, y + 0.1, z, k + v * 8, 0.55));
    for (let q = 0; q < 3; q++) { const h = 1.4 + r() * 1.5; P.push(part(cone(0.12, h, 4), ['#66743e', '#52643c'][q % 2], { x: x * 1.15 + (r() - 0.5) * 0.8, y: y - h / 2, z: z * 1.15 + (r() - 0.5) * 0.8, rx: Math.PI, sz: 0.5, dark: '#34443a' })); }
  }
  return merge(P);
}
function graveGeo(v) {
  const st = '#7c8288', d = '#3a4048', P = [part(box(1, 0.16, 1.7), '#4c4a40', { y: 0.05, z: 0.7, jitter: 0.1, seed: v })];
  if (v === 0) P.push(part(box(0.75, 0.9, 0.2), st, { y: 0.5, rz: 0.12, rx: -0.1, dark: d }), part(cyl(0.375, 0.375, 0.2, 14), st, { y: 0.93, x: -0.05, rx: Math.PI / 2 - 0.1, dark: d }));
  else if (v === 1) P.push(part(box(0.22, 1.5, 0.2), st, { y: 0.75, rz: -0.14, dark: d }), part(box(0.85, 0.22, 0.2), st, { x: 0.05, y: 1.05, rz: -0.14 }));
  else P.push(part(box(0.7, 0.55, 0.22), st, { y: 0.25, rz: -0.2, jitter: 0.12, seed: 4, dark: d }), part(box(0.5, 0.35, 0.2), st, { x: 0.6, y: 0.1, z: 0.5, rx: 1.4, jitter: 0.1, seed: 5, dark: d }));
  P.push(leaf(0.3, '#6a7a48', '#34443a', 0.3, 0.1, 0.1, v, 0.4), part(cyl(0.06, 0.06, 0.2, 6), '#e8e0c8', { x: -0.4, y: 0.18, z: 0.35 }));
  return merge(P);
}
function lilyGeo(v) {
  const r = mulberry32(860 + v), P = [];
  for (let k = 0; k < 4 + v; k++) P.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 12, 1, false, 0.3 + k, 5.6), ['#5c8a4a', '#4a7a48'][k % 2], { x: (r() - 0.5) * 1.8, z: (r() - 0.5) * 1.8, sx: 0.6 + r() * 0.6, sz: 0.6 + r() * 0.6 }));
  if (v !== 1) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; P.push(part(cone(0.09, 0.3, 4), '#e8b8e8', { x: Math.cos(a) * 0.1, y: 0.14, z: Math.sin(a) * 0.1, rx: Math.sin(a) * 0.6, rz: -Math.cos(a) * 0.6, dark: '#b070c0' })); }
  return merge(P);
}

// ------------------------------------------------------------ Frostgipfel
const SNOW = '#f2f8ff', SNOWD = '#a9c4e4';
function snowPineGeo(v) {   // Tanne, deren Äste der Schnee herunterdrückt
  const c = ['#6a9a98', '#5e8c94', '#74a09c'][v], P = [part(cyl(0.16, 0.26, 1.2, 8), '#5e4840', { y: 0.6, dark: '#382a2c' })];
  for (const [r, h, y] of [[1.55, 1.5, 1.7], [1.2, 1.35, 2.6], [0.85, 1.2, 3.45], [0.48, 0.9, 4.2]]) P.push(part(cone(r, h, 11), c, { y, dark: '#4a7888', smooth: true, jitter: 0.1, seed: v + 3 }), part(cone(r * 0.97, h * 0.86, 9), SNOW, { y: y + h * 0.13, dark: '#b9d2ea', smooth: true, jitter: 0.34, seed: v + 5 + r * 10 }));
  return merge(P);
}
const snowRockGeo = (v) => merge([part(dode(0.85), ['#7e8eaa', '#7484a2', '#8896b0'][v], { y: 0.4, sx: 1.25, sy: 1, jitter: 0.26, seed: 70 + v, dark: '#465270' }), leaf(0.78, SNOW, SNOWD, 0, 0.98, 0, 71 + v, 0.34), part(dode(0.45), '#7e8eaa', { x: 0.85, y: 0.2, z: 0.3, jitter: 0.14, seed: 73 + v, dark: '#465270' }), leaf(0.36, SNOW, SNOWD, 0.85, 0.5, 0.3, 74 + v, 0.35)]);
const snowManGeo = () => merge([part(sph(0.62, 14, 10), SNOW, { y: 0.5, smooth: true, dark: SNOWD }), part(sph(0.44, 14, 10), SNOW, { y: 1.3, smooth: true, dark: SNOWD }), part(sph(0.31, 12, 9), SNOW, { y: 1.9, smooth: true, dark: SNOWD }), part(cone(0.06, 0.36, 6), '#f08a2a', { y: 1.9, z: 0.42, rx: Math.PI / 2 }), ...[-1, 1].flatMap((s) => [part(ico(0.045, 1), '#2a2a34', { x: s * 0.11, y: 2, z: 0.27 }), limb([s * 0.35, 1.4, 0], [s * 1, 1.75, 0.1], 0.04, 0.025, '#5e4840', '#382a2c', 5)]), part(cyl(0.33, 0.33, 0.12, 12), '#d8483e', { y: 1.65 }), part(box(0.14, 0.5, 0.06), '#d8483e', { x: 0.18, y: 1.4, z: 0.38, rx: -0.2 }), part(cyl(0.36, 0.36, 0.05, 12), '#3a3a4e', { y: 2.12 }), part(cyl(0.22, 0.24, 0.36, 12), '#3a3a4e', { y: 2.3 })]);
function icePeakGeo(v) {   // Berggipfel am Rand der Welt
  const P = [part(cone(5, 11, 7), '#7888a8', { y: 4.5, jitter: 1.3, seed: 40 + v, dark: '#465474' }), part(cone(2.7, 5.4, 7), SNOW, { y: 8.1, jitter: 0.6, seed: 44 + v, dark: SNOWD }), part(cone(3, 6.5, 6), '#8494b2', { x: 3.4, y: 2.6, z: 1, jitter: 0.8, seed: 47 + v, dark: '#465474' }), part(cone(1.5, 3, 6), SNOW, { x: 3.4, y: 4.7, z: 1, jitter: 0.3, seed: 49 + v, dark: SNOWD })];
  return merge(P);
}
export function iceCrystalGeo(n = 6, H = 1.9, spread = 0.5, seed = 5) {   // sechseckige Eisnadeln (eigenes, leuchtendes Material)
  const r = mulberry32(880 + seed), P = [];
  for (let k = 0; k < n; k++) {
    const a = k * 2.4, d = k ? spread * (0.5 + r()) : 0, h = k ? H * (0.4 + r() * 0.45) : H, w = 0.1 + h * 0.1, t = d * 0.35 / Math.max(0.3, spread);
    const o = { x: Math.cos(a) * d, z: Math.sin(a) * d, rx: Math.sin(a) * t, rz: -Math.cos(a) * t, ry: a, dark: '#6fb0ea', grad: 0.4 }, top = [Math.sin(-o.rz) * h * 0.55, Math.sin(o.rx) * h * 0.55];
    P.push(part(cyl(w * 0.9, w, h, 6), '#d2efff', { ...o, y: h / 2 }), part(cone(w * 0.9, w * 2.2, 6), '#ffffff', { ...o, x: o.x + top[0], z: o.z + top[1], y: h + w * 0.9, dark: '#bfe4ff' }));
  }
  return merge(P);
}

// ------------------------------------------------------------ Perlenküste
function palmGeo(v) {
  const r = mulberry32(900 + v), P = [], s = [1.1, -0.8, 0.4][v], at = (t) => [s * t * t * 1.4, t * 4.2, (v - 1) * 0.4 * t * t];
  for (let k = 0; k < 7; k++) P.push(limb(at(k / 7), at((k + 1.12) / 7), 0.26 - k * 0.018, 0.2 - k * 0.012, k % 2 ? '#b48a58' : '#a07646', '#6a4a2e', 8));
  const [tx, ty, tz] = at(1);
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * TAU + r() * 0.3, c = ['#56b45c', '#6cc458', '#48a05e'][k % 3], dx = Math.cos(a), dz = Math.sin(a), up = 0.3 + (k % 2) * 0.25;
    const p1 = [tx + dx * 1.1, ty + up, tz + dz * 1.1], p2 = [tx + dx * 2.1, ty + up - 0.35, tz + dz * 2.1], p3 = [tx + dx * 2.7, ty + up - 1.1, tz + dz * 2.7];
    for (const [A, B, w0, w1] of [[[tx, ty, tz], p1, 0.14, 0.34], [p1, p2, 0.34, 0.26], [p2, p3, 0.26, 0.03]]) {
      // flaches, breites Blattstück
      const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) * 1.06, h = Math.hypot(B[0] - A[0], B[2] - A[2]);
      const g = new THREE.CylinderGeometry(w1, w0, L, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.16); g.rotateX(Math.PI / 2 - Math.atan2(B[1] - A[1], h)); g.rotateY(Math.PI / 2 - a);
      P.push(part(g, c, { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, z: (A[2] + B[2]) / 2, dark: '#2a7050', grad: 0.18 }));
    }
  }
  for (const a of [0.4, 2.5, 4.4]) P.push(part(sph(0.17, 8, 6), '#8a5a34', { x: tx + Math.cos(a) * 0.22, y: ty - 0.12, z: tz + Math.sin(a) * 0.22, smooth: true }));
  return merge(P);
}
const beachRockGeo = (v) => merge([part(dode(0.8), ['#c8b8a4', '#b4a8a0', '#d2c2a8'][v], { y: 0.32, sx: 1.3, sy: 0.75, jitter: 0.22, seed: 60 + v, dark: '#7c7278' }), part(dode(0.45), '#c8b8a4', { x: -0.8, y: 0.16, z: 0.35, jitter: 0.12, seed: 63 + v, dark: '#7c7278' }), leaf(0.4, '#5aa08a', '#2c6a62', 0.4, 0.2, 0.6, 64 + v, 0.4)]);
function shellGeo(v) {
  const r = mulberry32(920 + v), P = [];
  for (let k = 0; k < 5; k++) { const x = (r() - 0.5) * 1.8, z = (r() - 0.5) * 1.8, a = r() * TAU; if (k % 2) for (let q = 0; q < 5; q++) { const b = a + q / 5 * TAU; P.push(part(cone(0.07, 0.3, 4), '#ff8a5a', { x: x + Math.cos(b) * 0.12, y: 0.05, z: z + Math.sin(b) * 0.12, rx: Math.sin(b) * 1.5, rz: -Math.cos(b) * 1.5 })); } else P.push(part(sph(0.16, 8, 5), ['#ffd8c8', '#fff4e0', '#f6b8c8'][k % 3], { x, y: 0.04, z, sy: 0.5, ry: a, sx: 1.2 })); }
  return merge(P);
}
const driftGeo = () => merge([limb([-1.4, 0.14, 0], [1.2, 0.3, 0.2], 0.2, 0.12, '#cbb9a0', '#8a7a68'), limb([0.2, 0.2, 0.1], [0.9, 0.95, -0.4], 0.1, 0.04, '#cbb9a0', '#8a7a68', 5), limb([-0.6, 0.2, 0], [-0.9, 0.6, 0.5], 0.08, 0.03, '#cbb9a0', '#8a7a68', 5)]);
function parasolGeo(v) {
  const P = [part(cyl(0.05, 0.05, 2.5, 6), '#f4ead4', { y: 1.25 }), part(box(0.9, 0.05, 1.8), v % 2 ? '#5ac0d8' : '#f6a04a', { x: 1.3, y: 0.06, z: 0.2 }), part(box(0.9, 0.06, 0.4), '#fff6e6', { x: 1.3, y: 0.1, z: -0.5 }), part(ico(0.22, 2), '#ff5a5a', { x: -0.9, y: 0.22, z: 0.8, smooth: true, dark: '#fff6e6' })];
  for (let k = 0; k < 8; k++) P.push(part(new THREE.ConeGeometry(1.5, 0.6, 3, 1, false, k / 8 * TAU, TAU / 8), k % 2 ? '#fff6e6' : v % 2 ? '#3aa8c8' : '#f0605a', { y: 2.4, grad: 0.12 }));
  return merge(P);
}
function boatGeo() {
  const hull = new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2);
  return merge([part(hull, '#d8605a', { y: 0.55, sx: 0.8, sz: 2, sy: 0.6, rz: 0.22, dark: '#8a3034' }), part(cyl(1, 1, 0.08, 14), '#e8c890', { y: 0.5, sx: 0.74, sz: 1.9, rz: 0.22 }), ...[-0.7, 0.5].map((z) => part(box(1.4, 0.08, 0.35), '#a87a48', { y: 0.6, z, rz: 0.22 })), limb([-0.4, 0.75, -1.6], [0.9, 0.5, 1.4], 0.04, 0.05, '#c89a5a', '#8a5a2a', 5), part(box(0.35, 0.06, 0.6), '#c89a5a', { x: 0.95, y: 0.48, z: 1.6 })]);
}

// Alle Arten: Form je Variante. shadow: wirft Schatten, vary: Helligkeit schwankt leicht
export const PLANTS = {
  ancient: { geo: ancientGeo, shadow: true, vary: 0.14 }, darkpine: { geo: darkPineGeo, shadow: true, vary: 0.16 }, fern: { geo: fernGeo, vary: 0.2 }, log: { geo: logGeo, shadow: true }, mossrock: { geo: mossRockGeo, shadow: true, vary: 0.1 },
  maple: { geo: (v) => treeGeo(v, MAPLE[v]), shadow: true, vary: 0.14 }, birch: { geo: birchGeo, shadow: true, vary: 0.1 }, haybale: { geo: hayGeo, shadow: true }, pumpkin: { geo: pumpkinGeo, shadow: true }, leafpile: { geo: leafPileGeo },
  mesa: { geo: mesaGeo, shadow: true, vary: 0.1 }, redrock: { geo: redRockGeo, shadow: true, vary: 0.14 }, cactus: { geo: cactusGeo, shadow: true, vary: 0.1 }, drybush: { geo: dryBushGeo, vary: 0.16 },
  willow: { geo: willowGeo, shadow: true, vary: 0.14 }, grave: { geo: graveGeo, shadow: true }, lily: { geo: lilyGeo },
  snowpine: { geo: snowPineGeo, shadow: true, vary: 0.06 }, snowrock: { geo: snowRockGeo, shadow: true, vary: 0.06 }, snowman: { geo: snowManGeo, shadow: true }, icepeak: { geo: icePeakGeo, shadow: true, vary: 0.06 },
  palm: { geo: palmGeo, shadow: true, vary: 0.12 }, beachrock: { geo: beachRockGeo, shadow: true, vary: 0.1 }, shells: { geo: shellGeo }, driftwood: { geo: driftGeo, shadow: true }, parasol: { geo: parasolGeo, shadow: true }, boat: { geo: boatGeo, shadow: true },
};

// ------------------------------------------------------------ Wahrzeichen
export function regionLandmark(t) {
  const P = [], r = mulberry32(t.length * 131);
  if (t === 'greatMaple') {   // riesiger Ahorn mit weiter Krone, Schaukel und Laternen
    P.push(limb([0, -0.3, 0], [0.5, 5, 0], 1.6, 1, '#7a4e3a', '#432820', 11));
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; P.push(limb([Math.cos(a) * 0.9, 1.2, Math.sin(a) * 0.9], [Math.cos(a) * 3, -0.2, Math.sin(a) * 3], 0.45, 0.14, '#7a4e3a', '#432820', 6)); }
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, x = Math.cos(a) * 3.8, z = Math.sin(a) * 3.8, y = 8 + (k % 3) * 0.7; P.push(limb([0.4, 4.6, 0], [x, y, z], 0.5, 0.2, '#7a4e3a', '#432820', 7), leaf(2.5, MAPLE[k % 3][0], MAPLE[k % 3][1], x, y + 0.9, z, k + 7, 0.72)); }
    P.push(leaf(3.2, '#f6b03a', '#b8501e', 0, 11, 0, 31, 0.75));
    for (const [a, h] of [[0.6, 2.2], [2.2, 1.5], [3.7, 2.6], [5.2, 1.8]]) { const x = Math.cos(a) * 3.4, z = Math.sin(a) * 3.4; P.push(part(cyl(0.02, 0.02, h, 4), '#5a3a2a', { x, y: 8 - h / 2, z }), part(cyl(0.24, 0.24, 0.5, 8), '#ffd27a', { x, y: 7.8 - h, z, grad: 0 }), part(cone(0.32, 0.22, 8), '#b8402e', { x, y: 8.16 - h, z })); }
    for (let k = 0; k < 70; k++) { const a = r() * TAU, d = 1.8 + r() * 5.5; P.push(part(box(0.28, 0.02, 0.2), ['#f0a030', '#e4572e', '#f6c84a'][k % 3], { x: Math.cos(a) * d, y: 0.1, z: Math.sin(a) * d, ry: a * 5, grad: 0.1 })); }
  } else if (t === 'heartTree') {   // hohler Urbaum, in dessen Stamm ein Licht schlägt
    const b = '#574a50', d = '#1e1a22';
    for (let k = 0; k < 11; k++) { if (k === 3) continue; const a = k / 11 * TAU - 0.15, x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5; P.push(limb([x * 1.35, -0.3, z * 1.35], [x * 0.75, 6.2, z * 0.75], 0.95, 0.6, b, d, 7), limb([x * 1.2, 0.8, z * 1.2], [x * 2.1, -0.2, z * 2.1], 0.55, 0.15, b, d, 6)); }
    P.push(part(cyl(1.7, 2.1, 2.2, 10), b, { y: 6.9, jitter: 0.3, seed: 4, dark: d }));
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2, l = 4 + r(), x = Math.cos(a) * l, z = Math.sin(a) * l, y = 9.4 + r() * 1.4; P.push(limb([Math.cos(a), 7.2, Math.sin(a)], [x, y, z], 0.55, 0.2, b, d, 6), leaf(2.1, ['#2f7a68', '#3a8a6a', '#2a6a68'][k % 3], '#0f2c30', x, y + 0.5, z, k + 60, 0.55)); for (let q = 0; q < 3; q++) P.push(part(cone(0.08, 3 + r() * 2, 4), '#5fb890', { x: x + r() * 2 - 1, y: y - 1.8, z: z + r() * 2 - 1, rx: Math.PI, dark: '#1f5048' })); }
  } else if (t === 'chapel') {   // halb versunkene, schiefe Kapelle mit Glockenturm
    const s = '#7a7f86', d = '#30363e', o = { rz: 0.09, dark: d };
    P.push(part(box(0.5, 3.6, 8), s, { x: -2.6, y: 1.2, ...o, jitter: 0.12, seed: 1 }), part(box(0.5, 2, 8), s, { x: 2.6, y: 0.8, ...o, jitter: 0.2, seed: 2 }), part(box(5.4, 5, 0.5), s, { y: 1.8, z: -4, ...o, jitter: 0.12, seed: 3 }));
    for (const z of [-2.2, 0.3, 2.6]) P.push(part(box(0.6, 1.5, 0.7), '#ffd27a', { x: -2.62, y: 1.5, z, rz: 0.09, grad: 0 }));
    P.push(part(box(0.3, 3.8, 7.6), '#3c4a4a', { x: -1.5, y: 3.8, rz: -0.75, dark: '#20292c' }), limb([1.8, 2.4, 0.5], [-0.6, 4.7, 0.5], 0.14, 0.14, '#4a3a34', '#241c1c', 5), limb([1.9, 2.3, 3], [-0.6, 4.7, 3], 0.14, 0.14, '#4a3a34', '#241c1c', 5));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(box(0.5, 9, 0.5), s, { x: -1.6 + sx * 1.1, y: 3.6, z: 5 + sz * 1.1, rz: 0.09, dark: d }));
    P.push(part(box(2.8, 3.4, 2.8), s, { x: -1.5, y: 1.2, z: 5, ...o }), part(cone(2.3, 3.4, 4), '#3c4a4a', { x: -2.1, y: 9.4, z: 5, ry: Math.PI / 4, rz: 0.09, dark: '#20292c' }), part(cyl(0.3, 0.65, 0.9, 10), '#c8963a', { x: -1.9, y: 6.3, z: 5, dark: '#7a5420' }), part(box(0.14, 1.5, 0.14), '#c8963a', { x: -2.4, y: 11.7, z: 5, rz: 0.09 }), part(box(0.8, 0.14, 0.14), '#c8963a', { x: -2.4, y: 11.9, z: 5, rz: 0.09 }));
    for (let k = 0; k < 9; k++) P.push(leaf(0.5 + r() * 0.4, '#66784a', '#2c3a30', (r() - 0.5) * 7, 0.1, (r() - 0.5) * 10, k + 90, 0.45));
  } else if (t === 'rockArch') {   // natürliches Felsentor über der Straße
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) P.push(part(cyl(1.75 - k * 0.1, 1.95 - k * 0.1, 1.5, 9), STRATA[k % 6], { x: sx * (6 - k * 0.18), y: 0.5 + k * 1.35, jitter: 0.35, seed: k + sx * 9 + 20, grad: 0.16 }));
    for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; P.push(part(dode(1.75), STRATA[(k + 1) % 6], { x: Math.cos(a) * 5, y: 6.6 + Math.sin(a) * 2.4, sy: 0.95, jitter: 0.45, seed: k + 40, dark: '#8a3c28' })); }
    for (let k = 0; k < 9; k++) P.push(part(dode(0.4 + r() * 0.5), STRATA[k % 5], { x: (k % 2 ? 1 : -1) * (6 + r() * 2), y: 0.2, z: (r() - 0.5) * 5, jitter: 0.2, seed: k }));
    for (let k = -3; k <= 3; k++) P.push(part(cone(0.22, 0.6, 3), ['#58b8c8', '#f6c84a', '#e4572e'][(k + 3) % 3], { x: k * 0.95, y: 6.15 - (9 - k * k) * 0.09, z: 0.9, rx: Math.PI, sz: 0.15 }));
  } else if (t === 'lighthouse') {
    for (let k = 0; k < 6; k++) P.push(part(cyl(1.75 - k * 0.14, 1.89 - k * 0.14, 1.9, 16), k % 2 ? '#e4574e' : '#fff8ea', { y: 1.6 + k * 1.9, grad: 0.1 }));
    P.push(part(cyl(2.7, 3.1, 1, 12), '#a8a0a0', { y: 0.3, jitter: 0.15, dark: '#6a6470' }), part(cyl(1.6, 1.6, 0.25, 16), '#4a5a70', { y: 12.7 }), part(cyl(0.8, 0.8, 1.6, 10), '#ffeaa0', { y: 13.6, grad: 0 }), part(cone(1.35, 1.3, 12), '#e4574e', { y: 15.1, dark: '#9a2e34' }), part(sph(0.2, 8, 6), '#ffd45a', { y: 15.9 }), part(box(1, 1.8, 0.3), '#7a4a2e', { y: 1.6, z: 1.8 }));
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; P.push(part(cyl(0.05, 0.05, 0.8, 4), '#4a5a70', { x: Math.cos(a) * 1.5, y: 13.2, z: Math.sin(a) * 1.5 })); }
    P.push(part(new THREE.TorusGeometry(1.5, 0.05, 4, 20), '#4a5a70', { y: 13.6, rx: Math.PI / 2 }));
    for (const y of [4.8, 8.6]) P.push(part(box(0.5, 0.8, 0.2), '#5ab0d0', { y, z: 1.62 - y * 0.04 }));
    for (let k = 0; k < 9; k++) { const a = r() * TAU; P.push(part(dode(0.6 + r() * 0.6), '#a8a0a0', { x: Math.cos(a) * 3.8, y: 0.2, z: Math.sin(a) * 3.8, jitter: 0.2, seed: k, dark: '#6a6470' })); }
  } else if (t === 'wreck') {   // gestrandetes Segelschiff, aufgebrochener Rumpf
    const w = '#7a5640', d = '#3c2a26';
    P.push(part(box(11, 0.5, 0.6), w, { y: 0.1, rz: 0.06, dark: d }));
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const x = -4.8 + k * 1.2, w2 = Math.sin((k + 1.2) / 10.4 * Math.PI) * 2.6, h = 2.2 + (k < 4 ? 1.3 : 0) - (s > 0 && k > 4 ? 1.2 : 0); P.push(limb([x, 0.2, s * 0.2], [x, 1.1, s * w2], 0.17, 0.15, w, d, 5), limb([x, 1.1, s * w2], [x - 0.2, 1.1 + h, s * w2 * 1.1], 0.15, 0.1, w, d, 5)); }
    for (let j = 0; j < 5; j++) for (let k = 0; k < 4 + (j < 3 ? 2 : 0); k++) { const f = (q) => Math.sin((q + 1.2) / 10.4 * Math.PI) * 2.6 * (1 + j * 0.03) + 0.12; P.push(limb([-4.8 + k * 1.2, 0.9 + j * 0.62, -f(k)], [-3.6 + k * 1.2, 0.9 + j * 0.62, -f(k + 1)], 0.27, 0.27, j % 2 ? '#8c6448' : '#9c7252', d, 4)); }
    P.push(limb([-1, 0.4, 0], [-2.4, 9, 0.8], 0.3, 0.16, w, d, 8), limb([-4, 6.4, 0.2], [0, 7.4, 1.2], 0.1, 0.1, w, d, 5), limb([3, 0.5, 0.4], [6.8, 1.2, 3], 0.26, 0.2, w, d, 7), limb([-5.6, 3, 0], [-9, 4.6, 0], 0.22, 0.08, w, d, 6));
    const sail = new THREE.PlaneGeometry(3.6, 3.2, 5, 4), q = sail.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.cos(q.getX(i) * 0.8) * 0.6 + (q.getY(i) < -1 ? Math.sin(q.getX(i) * 7) * 0.3 : 0));
    P.push(part(sail, '#f2e6cc', { x: -2, y: 5, z: 0.7, rz: 0.2 }), part(sail.clone().rotateY(Math.PI), '#e2d2b0', { x: -2, y: 5, z: 0.68, rz: 0.2 }));
    for (const [x, z] of [[4, -3], [5.4, -2], [2.4, 3.8]]) P.push(part(cyl(0.45, 0.45, 1, 10), '#a87448', { x, y: 0.4, z, rx: x > 5 ? 1.5 : 0, dark: '#6a4428' }));
    P.push(part(box(1.3, 0.7, 0.8), '#9a6234', { x: 6.4, y: 0.35, z: -0.6, ry: 0.5 }), part(box(1.36, 0.14, 0.86), '#f0c050', { x: 6.4, y: 0.62, z: -0.6, ry: 0.5 }));
  } else if (t === 'pier') {   // lange Landungsbrücke ins Meer
    for (let k = 0; k < 44; k++) P.push(part(box(3, 0.16, 0.62), k % 3 ? '#b88a58' : '#a67a4a', { y: 0.12 + ((k * 7) % 5) * 0.008, z: k * 0.68, dark: '#7a5432' }));
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) P.push(part(cyl(0.15, 0.18, 4, 7), '#7a5432', { x: s * 1.45, y: -1, z: k * 3.7, dark: '#40302a' }), part(cyl(0.2, 0.2, 0.12, 7), '#fff6e6', { x: s * 1.45, y: 1.03, z: k * 3.7 }));
    for (const z of [11, 29]) for (const s of [-1, 1]) P.push(part(cyl(0.06, 0.08, 2.4, 6), '#4a5a70', { x: s * 1.4, y: 1.8, z }), part(box(0.32, 0.42, 0.32), '#ffeaa0', { x: s * 1.4, y: 3.1, z, grad: 0 }), part(cone(0.32, 0.25, 4), '#4a5a70', { x: s * 1.4, y: 3.43, z, ry: Math.PI / 4 }));
    P.push(part(cyl(0.4, 0.4, 0.8, 10), '#a87448', { x: 0.8, y: 0.6, z: 28 }), part(box(0.8, 0.7, 0.8), '#c89a5a', { x: -0.8, y: 0.55, z: 27, ry: 0.3 }));
  }
  return P.length ? merge(P) : null;
}
export const iceThroneGeo = () => merge([iceCrystalGeo(16, 8.5, 3, 9), part(cyl(4.4, 5, 0.5, 9), '#dff2ff', { y: 0.1, jitter: 0.3, seed: 3, dark: '#8fc4ee' })]);

// ------------------------------------------------------------ Gras je Region: Farben unten, Mitte, Spitze, helle Spitze, Halmbreite
export const GRASS = {
  meadow: ['#5c9a40', '#8cc052', '#cce07c', '#f0e698', 4], autumn: ['#9a6a28', '#d89a3a', '#f4cc64', '#fff0a8', 2.6], forest: ['#1f4a3c', '#35705a', '#5a9a78', '#86c8a0', 4.4],
  hills: ['#94602c', '#c88c44', '#eac070', '#f6dc9c', 2.4], moor: ['#3a4434', '#5e6a42', '#8c9058', '#a89468', 3], frost: ['#6c86a0', '#a4bcd4', '#e6f2ff', '#ffffff', 2.8], coast: ['#6c9a50', '#a6c468', '#e0e09a', '#f8f0c0', 2.6],
};
// Halme je Quadratmeter-Los: wie viele der möglichen Stellen bewachsen sind, Größe
export const GRASS_AMOUNT = { meadow: [1, 1], autumn: [1, 1.25], forest: [0.6, 1.1], hills: [0.2, 0.85], moor: [0.55, 1.1], frost: [0.1, 0.75], coast: [0.35, 1] };

// ------------------------------------------------------------ Luft: Himmel, Nebel, Licht und Farbe je Region (tagsüber volle Wirkung)
// haze: ständiger Dunst 0–1 · hemi/sun: Helligkeit · sat/tint: Farbstimmung · see: Radius der Durchsicht
const A = (sky, fog, sunC, haze, hemi, sun, sat, tint, see = 3) => ({ sky: new THREE.Color(sky), fog: new THREE.Color(fog), sunC: new THREE.Color(sunC), haze, hemi, sun, sat, tint, see });
export const AIR = {
  meadow: A('#bfe2f2', '#e2eedc', '#fff2d4', 0, 1, 1, 1.06, [1, 1, 1]),
  coast: A('#8fdcf6', '#cdf0f4', '#fff6dc', 0, 1.02, 1.02, 1.05, [0.99, 1.01, 1.03]),
  autumn: A('#ffdcae', '#ffe2b8', '#ffd090', 0.05, 0.98, 1.08, 1.0, [1.03, 0.99, 0.94]),
  forest: A('#4e8a86', '#3f7472', '#c8f0c8', 0.3, 0.62, 0.62, 0.98, [0.86, 1.0, 0.98], 5),
  hills: A('#ffc890', '#f6bd8a', '#ffd8a4', 0.05, 0.94, 1.06, 0.95, [1.02, 0.99, 0.94]),
  moor: A('#8a9a86', '#82917c', '#d8e0b0', 0.42, 0.66, 0.5, 0.74, [0.93, 1.0, 0.9], 4),
  frost: A('#cfe4ff', '#dcebff', '#eef4ff', 0.12, 0.9, 0.82, 0.94, [0.95, 1.0, 1.07]),
};
