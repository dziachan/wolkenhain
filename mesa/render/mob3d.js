// 3D-Monster aus Grundformen im Toon-Look (passend zur Spielerfigur).
// Blick nach +Z, Größe in Welt-Einheiten (wird mit def.scale skaliert).
// Animation prozedural: wippen, hüpfen oder Beine schwingen, Ausfallschritt beim Angriff,
// Aufblitzen und Rückstoß bei Treffern, Umkippen und Aufploppen beim Tod.
import * as THREE from 'three';
import { part, geo, toon } from './toon.js';

const OW = 0.04;
export const MOB_VIS = 1.3;   // Monster etwas größer darstellen, damit man sie gut erkennt
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const lighten = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();

function S(c, r, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) {
  const m = part(geo('ms' + r, () => new THREE.SphereGeometry(r, 18, 12)), c, { ow: OW, ...o });
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
function C(c, r0, r1, h, x, y, z, o = {}) {
  const m = part(geo(`mc${r0}|${r1}|${h}`, () => new THREE.CylinderGeometry(r0, r1, h, 12)), c, { ow: OW * 0.7, ...o });
  m.position.set(x, y, z);
  return m;
}
function K(c, r, h, x, y, z, o = {}) {
  const m = part(geo(`mk${r}|${h}`, () => new THREE.ConeGeometry(r, h, 10)), c, { ow: OW * 0.6, ...o });
  m.position.set(x, y, z);
  return m;
}
function Bx(c, w, h, d, x, y, z, o = {}) {
  const m = part(geo(`mb${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), c, { ow: OW, ...o });
  m.position.set(x, y, z);
  return m;
}
// Große Anime-Augen
function eyes(g, x, y, z, r = 0.09, angry = false, col = '#20161a') {
  for (const s of [-1, 1]) {
    g.add(S('#ffffff', r, s * x, y, z, 0.9, 1.15, 0.5, { outline: false }));
    g.add(S(col, r * 0.62, s * x, y - r * 0.1, z + r * 0.3, 1, 1.2, 0.5, { outline: false }));
    g.add(S('#ffffff', r * 0.24, s * x + r * 0.22, y + r * 0.32, z + r * 0.52, 1, 1, 1, { outline: false }));
    if (angry) { const b = Bx(shade(col, 1), r * 1.6, r * 0.28, r * 0.3, s * x, y + r * 1.05, z + r * 0.2, { outline: false }); b.rotation.z = s * 0.45; g.add(b); }
  }
}
function glowEyes(g, x, y, z, r, col) {
  for (const s of [-1, 1]) g.add(S(col, r, s * x, y, z, 1, 1, 0.5, { outline: false, emissive: col }));
}
// Bein mit Drehpunkt oben
function leg(c, x, y, z, len, r, foot) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  const l = C(c, r, r * 0.85, len, 0, -len / 2, 0);
  p.add(l);
  if (foot) p.add(S(foot, r * 1.2, 0, -len, r * 0.3, 1, 0.65, 1.3));
  return p;
}

// ------------------------------------------------------------------ Arten (Mesa: Wüstentiere im Low-Poly-Stil)
// Flache Schattierung, keine Umrisse, kräftige Farben. Die Werte der Monster bleiben, nur das Aussehen ist neu.
const LM = new Map();
function lmat(c, e) { const k = c + (e || ''); if (!LM.has(k)) LM.set(k, new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...(e ? { emissive: e, emissiveIntensity: 0.8 } : {}) })); return LM.get(k); }
const G = new Map();
const g_ = (k, f) => { if (!G.has(k)) G.set(k, f()); return G.get(k); };
const I = (r, d = 1) => g_('i' + r + d, () => new THREE.IcosahedronGeometry(r, d));
const BX = (w, h, d) => g_(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const CY = (a, b, h, n = 6) => g_(`c${a}|${b}|${h}|${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const CO = (r, h, n = 5) => g_(`k${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n));
function P(gm, c, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(gm, lmat(c, o.e));
  m.position.set(x, y, z);
  if (o.s) m.scale.set(...o.s);
  if (o.r) m.rotation.set(...o.r);
  m.castShadow = true;
  m.userData.noOutline = true;
  return m;
}
const mixc = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function lg(c, x, y, z, len, r, ph = 0, foot = null) {
  const p = new THREE.Group(); p.position.set(x, y, z);
  p.add(P(CY(r, r * 0.8, len), c, 0, -len / 2, 0));
  if (foot) p.add(P(BX(r * 2.2, r, r * 3), foot, 0, -len, r * 0.6));
  p.userData.ph = ph;
  return p;
}
function arm(c, x, y, z, len, r) { const p = new THREE.Group(); p.position.set(x, y, z); p.add(P(CY(r, r * 0.8, len), c, 0, -len / 2, 0)); return p; }
function glowEye(g, x, y, z, r, col) { for (const s of [-1, 1]) g.add(P(I(r, 0), col, s * x, y, z, { e: col })); }

const BUILD = {
  // Gürteltier-Kugel
  puff(def) {
    const c = mixc(def.c, '#c89a68', 0.55), b = new THREE.Group();
    b.add(P(I(0.5, 1), c, 0, 0.55, 0, { s: [1, 0.85, 1.25] }));
    for (let k = -2; k <= 2; k++) b.add(P(BX(0.95, 0.08, 0.1), mixc(c, '#5a3a22', 0.35), 0, 0.85 - Math.abs(k) * 0.08, k * 0.18, { r: [k * 0.25, 0, 0] }));
    const head = new THREE.Group(); head.position.set(0, 0.5, 0.6);
    head.add(P(CO(0.17, 0.4, 5), mixc(c, '#e8c8a0', 0.3), 0, 0, 0.12, { r: [Math.PI / 2, 0, 0] }));
    for (const s of [-1, 1]) head.add(P(CO(0.06, 0.18, 4), c, s * 0.1, 0.15, -0.05));
    glowEye(head, 0.08, 0.06, 0.08, 0.035, '#20140c');
    b.add(head);
    const legs = [[0.25, 0.3, 0], [-0.25, 0.3, Math.PI], [0.25, -0.3, Math.PI], [-0.25, -0.3, 0]].map(([x, z, ph]) => lg(mixc(c, '#3a2412', 0.4), x, 0.25, z, 0.25, 0.06, ph));
    legs.forEach((l) => b.add(l));
    return { body: b, gait: 'walk', legs, head, h: 1.1 };
  },
  // wandelnder Kaktus mit Blüte
  shroom(def) {
    const b = new THREE.Group(), g = '#4f9a4a';
    b.add(P(CY(0.34, 0.38, 1.1, 8), g, 0, 0.75, 0));
    b.add(P(I(0.34, 1), g, 0, 1.3, 0, { s: [1, 0.6, 1] }));
    for (let k = 0; k < 8; k++) b.add(P(BX(0.03, 1.0, 0.03), '#d8e8b0', Math.cos(k * 0.785) * 0.37, 0.8, Math.sin(k * 0.785) * 0.37));
    b.add(P(I(0.16, 0), def.c, 0, 1.55, 0, { e: def.glow }));
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.36, 0.95, 0); a.add(P(CY(0.12, 0.13, 0.35, 6), g, s * 0.16, 0, 0, { r: [0, 0, Math.PI / 2] })); a.add(P(CY(0.11, 0.12, 0.4, 6), g, s * 0.32, 0.2, 0)); b.add(a); return a; });
    glowEye(b, 0.12, 1.1, 0.33, 0.05, '#20140c');
    return { body: b, gait: 'hop', legs: [], arms, h: 1.7 };
  },
  // Agaven-Wesen
  sprout(def) {
    const b = new THREE.Group(), c = mixc(def.c, '#6a9a5a', 0.5);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; b.add(P(CO(0.12, 1.0, 4), k % 2 ? c : mixc(c, '#c8d870', 0.3), Math.cos(a) * 0.22, 0.6, Math.sin(a) * 0.22, { r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6] })); }
    b.add(P(I(0.28, 1), mixc(c, '#3a5a2a', 0.3), 0, 0.42, 0));
    glowEye(b, 0.1, 0.5, 0.24, 0.05, '#ffd23a');
    return { body: b, gait: 'hop', legs: [], h: 1.3 };
  },
  // Wolpertinger / Jackalope
  bunny(def) {
    const b = new THREE.Group(), c = mixc(def.c, '#c8a070', 0.5);
    b.add(P(I(0.34, 1), c, 0, 0.42, -0.05, { s: [1, 0.9, 1.2] }));
    const head = new THREE.Group(); head.position.set(0, 0.72, 0.3);
    head.add(P(I(0.2, 1), c, 0, 0, 0, { s: [1, 0.95, 1.15] }));
    for (const s of [-1, 1]) { head.add(P(CO(0.07, 0.42, 4), c, s * 0.1, 0.28, -0.05, { r: [-0.2, 0, -s * 0.2] })); head.add(P(CY(0.018, 0.025, 0.4, 4), '#e8dcc0', s * 0.06, 0.3, 0.06, { r: [0.4, 0, -s * 0.5] })); }
    glowEye(head, 0.09, 0.04, 0.16, 0.035, '#20140c');
    b.add(head);
    b.add(P(I(0.1, 0), '#f4ecd8', 0, 0.45, -0.45));
    return { body: b, gait: 'hop', legs: [], head, h: 1.1 };
  },
  // trockener Holzwächter
  stump(def) {
    const b = new THREE.Group(), w = mixc(def.c, '#8a6040', 0.4);
    b.add(P(CY(0.32, 0.42, 1.0, 7), w, 0, 0.75, 0));
    for (let k = 0; k < 5; k++) b.add(P(BX(0.04, 0.8, 0.04), mixc(w, '#3a2414', 0.4), Math.cos(k * 1.3) * 0.38, 0.75, Math.sin(k * 1.3) * 0.38));
    b.add(P(CO(0.33, 0.35, 7), mixc(w, '#c8a070', 0.3), 0, 1.4, 0));
    glowEye(b, 0.12, 1.0, 0.36, 0.05, def.glow || '#ffb020');
    const arms = [-1, 1].map((s) => { const a = arm(w, s * 0.4, 1.05, 0, 0.6, 0.07); a.add(P(CO(0.05, 0.25, 4), w, s * 0.05, -0.65, 0)); b.add(a); return a; });
    const legs = [-1, 1].map((s, i) => lg(w, s * 0.2, 0.3, 0, 0.3, 0.1, i * Math.PI));
    legs.forEach((l) => b.add(l));
    return { body: b, gait: 'walk', legs, arms, h: 1.6, glow: def.glow };
  },
  // Raptor (zweibeinige Echse)
  wolf(def) {
    const c = mixc('#c0392b', def.c, 0.25), b = new THREE.Group();
    b.add(P(I(0.32, 1), c, 0, 0.95, 0, { s: [0.85, 0.8, 1.6], r: [-0.15, 0, 0] }));
    b.add(P(I(0.22, 1), mixc(c, '#f0c890', 0.45), 0, 0.85, 0.15, { s: [0.75, 0.7, 1.3] }));
    const head = new THREE.Group(); head.position.set(0, 1.3, 0.55);
    head.add(P(BX(0.26, 0.24, 0.42), c, 0, 0, 0.1));
    head.add(P(BX(0.22, 0.08, 0.36), mixc(c, '#f0c890', 0.4), 0, -0.14, 0.12, { r: [0.2, 0, 0] }));
    for (const s of [-1, 1]) head.add(P(CO(0.04, 0.16, 4), '#e8dcc0', s * 0.08, 0.16, -0.05, { r: [-0.6, 0, 0] }));
    glowEye(head, 0.1, 0.05, 0.22, 0.03, def.glow || '#ffd23a');
    head.add(P(CY(0.09, 0.12, 0.35, 6), c, 0, -0.15, -0.2, { r: [0.9, 0, 0] }));
    b.add(head);
    const tail = new THREE.Group(); tail.position.set(0, 1.0, -0.45);
    tail.add(P(CO(0.17, 1.0, 6), c, 0, 0, -0.45, { r: [-Math.PI / 2 - 0.15, 0, 0] }));
    b.add(tail);
    for (const s of [-1, 1]) b.add(P(CY(0.03, 0.025, 0.25, 4), c, s * 0.16, 0.85, 0.35, { r: [0.8, 0, 0] }));
    const legs = [-1, 1].map((s, i) => { const l = lg(mixc(c, '#5a1a12', 0.25), s * 0.17, 0.85, -0.05, 0.85, 0.08, i * Math.PI, '#3a1a10'); return l; });
    legs.forEach((l) => b.add(l));
    return { body: b, gait: 'walk', legs, head, tail, h: 1.6, glow: def.glow };
  },
  // Skorpion
  crab(def) {
    const c = mixc(def.c, '#b8582a', 0.4), b = new THREE.Group();
    for (let k = 0; k < 3; k++) b.add(P(I(0.3 - k * 0.04, 1), k ? mixc(c, '#3a1a0a', 0.15) : c, 0, 0.4, 0.25 - k * 0.32, { s: [1.2, 0.55, 1] }));
    const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.6); b.add(tail);
    let prev = tail;
    for (let k = 0; k < 4; k++) { const seg = new THREE.Group(); seg.position.set(0, 0.18, -0.05); seg.rotation.x = 0.55; seg.add(P(I(0.12 - k * 0.012, 0), c, 0, 0.1, 0)); prev.add(seg); prev = seg; }
    prev.add(P(CO(0.06, 0.25, 4), def.glow || '#2a1408', 0, 0.28, 0.08, { r: [1.2, 0, 0], e: def.glow }));
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.3, 0.45, 0.45); a.add(P(CY(0.05, 0.05, 0.35, 5), c, s * 0.05, 0, 0.15, { r: [Math.PI / 2, 0, 0] })); a.add(P(BX(0.16, 0.12, 0.26), mixc(c, '#ffffff', 0.08), s * 0.05, 0, 0.42)); b.add(a); return a; });
    const legs = [];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const l = lg(mixc(c, '#3a1a0a', 0.3), s * 0.32, 0.4, 0.15 - k * 0.25, 0.42, 0.03, (k + (s > 0 ? 0 : 1)) * 1.2); l.rotation.z = s * 0.7; l.userData.side = true; legs.push(l); b.add(l); }
    return { body: b, gait: 'walk', legs, arms, tail, h: 1.0, glow: def.glow };
  },
  // Wüstenbandit
  goblin(def) {
    const c = mixc(def.c, '#7a9a4a', 0.4), cloth = '#c8a070', b = new THREE.Group();
    b.add(P(BX(0.36, 0.42, 0.24), cloth, 0, 0.75, 0));
    b.add(P(I(0.22, 1), c, 0, 1.15, 0.02, { s: [1, 0.95, 1] }));
    b.add(P(CY(0.24, 0.24, 0.12, 7), '#b83a2a', 0, 1.28, 0));
    b.add(P(BX(0.38, 0.12, 0.26), '#b83a2a', 0, 1.0, 0.02));
    for (const s of [-1, 1]) b.add(P(CO(0.06, 0.26, 4), c, s * 0.24, 1.18, 0, { r: [0, 0, -s * 1.3] }));
    glowEye(b, 0.08, 1.17, 0.2, 0.035, '#ffd23a');
    const arms = [-1, 1].map((s) => { const a = arm(c, s * 0.24, 0.92, 0, 0.42, 0.05); if (s > 0) a.add(P(BX(0.04, 0.35, 0.02), '#d8dee6', 0, -0.55, 0.05)); b.add(a); return a; });
    const legs = [-1, 1].map((s, i) => lg(mixc(cloth, '#3a2a1a', 0.3), s * 0.1, 0.55, 0, 0.5, 0.06, i * Math.PI, '#3a2414'));
    legs.forEach((l) => b.add(l));
    return { body: b, gait: 'walk', legs, arms, h: 1.45 };
  },
  // Skarabäus
  beetle(def) {
    const c = mixc(def.c, '#2a6a8a', 0.35), b = new THREE.Group();
    b.add(P(I(0.42, 1), c, 0, 0.45, -0.05, { s: [1, 0.6, 1.25], e: def.glow ? mixc(def.glow, '#000000', 0.6) : null }));
    b.add(P(BX(0.02, 0.3, 0.9), mixc(c, '#000000', 0.4), 0, 0.68, -0.05));
    b.add(P(I(0.18, 1), mixc(c, '#1a1a1a', 0.4), 0, 0.42, 0.5, { s: [1.2, 0.7, 1] }));
    for (const s of [-1, 1]) b.add(P(CO(0.03, 0.3, 4), '#1a1a1a', s * 0.1, 0.5, 0.7, { r: [1.1, 0, s * 0.3] }));
    const legs = [];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const l = lg('#1a1a1a', s * 0.36, 0.4, 0.25 - k * 0.25, 0.38, 0.025, (k + (s > 0 ? 0 : 1)) * 1.2); l.rotation.z = s * 0.8; l.userData.side = true; legs.push(l); b.add(l); }
    return { body: b, gait: 'walk', legs, h: 0.9, glow: def.glow };
  },
  // Staubteufel / Feuergeist
  wisp(def) {
    const col = def.glow || def.c, b = new THREE.Group();
    b.add(P(I(0.28, 1), col, 0, 0.9, 0, { e: col }));
    const tail = new THREE.Group(); tail.position.y = 0.9; b.add(tail);
    for (let k = 0; k < 6; k++) tail.add(P(CO(0.3 - k * 0.03, 0.5, 5), mixc(col, '#e8c890', 0.5), Math.cos(k * 1.1) * 0.15, -0.2 - k * 0.12, Math.sin(k * 1.1) * 0.15, { r: [Math.PI, k * 0.6, 0.3] }));
    glowEye(b, 0.1, 0.95, 0.24, 0.05, '#ffffff');
    return { body: b, gait: 'float', legs: [], tail, h: 1.4, glow: col };
  },
  // ausgebleichtes Skelett
  skeleton(def) {
    const bone = mixc(def.c, '#efe6d0', 0.5), b = new THREE.Group();
    for (let k = 0; k < 4; k++) b.add(P(BX(0.36 - k * 0.03, 0.04, 0.2), bone, 0, 0.85 + k * 0.1, 0));
    b.add(P(BX(0.05, 0.5, 0.05), bone, 0, 0.95, -0.08));
    b.add(P(I(0.2, 1), bone, 0, 1.38, 0.02, { s: [1, 1.05, 1.05] }));
    glowEye(b, 0.07, 1.38, 0.18, 0.04, def.glow || '#ff4a2a');
    if (def.armored) { b.add(P(BX(0.42, 0.36, 0.26), def.c2 || '#6a7a8a', 0, 1.0, 0)); b.add(P(I(0.22, 1), def.c2 || '#6a7a8a', 0, 1.45, 0, { s: [1, 0.7, 1] })); }
    const arms = [-1, 1].map((s) => { const a = arm(bone, s * 0.22, 1.18, 0, 0.55, 0.03); if (s > 0) a.add(P(BX(0.05, 0.6, 0.02), '#b8bcc4', 0, -0.75, 0.05)); b.add(a); return a; });
    const legs = [-1, 1].map((s, i) => lg(bone, s * 0.1, 0.75, 0, 0.72, 0.035, i * Math.PI, bone));
    legs.forEach((l) => b.add(l));
    return { body: b, gait: 'walk', legs, arms, h: 1.6, glow: def.glow };
  },
  // Sandstein-Golem
  golem(def) {
    const c = mixc(def.c, '#d89060', 0.6), b = new THREE.Group();
    b.add(P(BX(0.8, 0.7, 0.55), c, 0, 1.1, 0, { r: [0, 0.1, 0] }));
    b.add(P(BX(0.82, 0.08, 0.57), mixc(c, '#8a4a2a', 0.4), 0, 1.0, 0));
    b.add(P(BX(0.82, 0.08, 0.57), mixc(c, '#f0c890', 0.4), 0, 1.25, 0));
    b.add(P(BX(0.36, 0.3, 0.34), c, 0, 1.6, 0.05));
    glowEye(b, 0.09, 1.62, 0.23, 0.045, def.glow || '#6fd3ff');
    const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.52, 1.35, 0); a.add(P(BX(0.26, 0.6, 0.26), c, 0, -0.3, 0)); a.add(P(BX(0.32, 0.3, 0.32), mixc(c, '#8a4a2a', 0.3), 0, -0.7, 0)); b.add(a); return a; });
    const legs = [-1, 1].map((s, i) => { const l = new THREE.Group(); l.position.set(s * 0.22, 0.75, 0); l.add(P(BX(0.28, 0.75, 0.3), c, 0, -0.37, 0)); l.userData.ph = i * Math.PI; b.add(l); return l; });
    return { body: b, gait: 'walk', legs, arms, h: 1.9, glow: def.glow };
  },
  // Vogelspinne
  spider(def) {
    const c = mixc(def.c, '#4a2a1a', 0.4), b = new THREE.Group();
    b.add(P(I(0.36, 1), c, 0, 0.5, -0.3, { s: [1, 0.85, 1.1] }));
    b.add(P(I(0.24, 1), mixc(c, '#c8702a', 0.2), 0, 0.45, 0.15));
    glowEye(b, 0.07, 0.52, 0.36, 0.035, def.glow || '#ff3a2a');
    const legs = [];
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const l = lg(mixc(c, '#c8702a', 0.15), s * 0.22, 0.48, 0.25 - k * 0.15, 0.6, 0.035, (k + (s > 0 ? 0 : 1)) * 1.1); l.rotation.z = s * 1.0; l.userData.spider = true; legs.push(l); b.add(l); }
    return { body: b, gait: 'walk', legs, h: 1.0, glow: def.glow };
  },
  // Kaktuskönig
  shroomking(def) {
    const d = BUILD.shroom(def);
    d.body.scale.setScalar(1.25);
    d.body.add(P(CY(0.26, 0.3, 0.2, 6), '#ffd23a', 0, 1.72, 0, { e: '#a87a10' }));
    for (let k = 0; k < 6; k++) d.body.add(P(CO(0.05, 0.18, 4), '#ffd23a', Math.cos(k * 1.05) * 0.24, 1.88, Math.sin(k * 1.05) * 0.24, { e: '#a87a10' }));
    d.h = 2.4;
    return d;
  },
  // Skelettkönig mit Hörnern und Umhang
  boneking(def) {
    const d = BUILD.skeleton(def);
    for (const s of [-1, 1]) d.body.add(P(CO(0.06, 0.4, 5), '#3a2a40', s * 0.18, 1.6, 0, { r: [0, 0, -s * 0.7] }));
    d.body.add(P(BX(0.5, 0.9, 0.03), def.c2 || '#5a2a8a', 0, 0.85, -0.15));
    d.h = 2.0;
    return d;
  },
};

const WHITE = () => toon('#ffffff', { emissive: '#ffffff' });

export class Mob3D {
  constructor(def) {
    const d = (BUILD[def.kind] || BUILD.puff)(def);
    this.def = def;
    this.root = new THREE.Group();
    this.pivot = new THREE.Group();     // Rückstoß, Tod
    this.root.add(this.pivot);
    this.body = d.body;
    this.pivot.add(this.body);
    this.legs = d.legs || [];
    this.arms = d.arms || [];
    this.head = d.head; this.tail = d.tail;
    this.gait = d.gait;
    this.height = d.h;
    this.root.scale.setScalar((def.scale || 1) * MOB_VIS);
    this.meshes = [];
    this.body.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) { o.castShadow = true; o.userData.mat = o.material; this.meshes.push(o); } });
    this.t = Math.random() * 10;
    this.phase = 0;
    this.move = 0;
    this.kb = new THREE.Vector3();
    this.flashUntil = 0;
    this.flashing = false;
    this.deadT = -1;
    this.atkT = -1;
    this.squash = 0;
  }
  flash(ms = 90) { this.flashUntil = performance.now() + ms; }
  // Rückstoß in Weltrichtung (dx, dz)
  knock(dx, dz, k = 0.35) {
    const l = Math.hypot(dx, dz) || 1;
    this.kb.x += (dx / l) * k; this.kb.z += (dz / l) * k;
    this.squash = 1;
  }
  attack() { this.atkT = 0; }
  update(dt, anim, moving, yaw, now) {
    if (now < (this.freezeUntil || 0) && anim !== 'dead') dt = 0;
    this.t += dt;
    const t = this.t;
    // Aufblitzen: Material kurz auf Weiß
    const fl = now < this.flashUntil;
    if (fl !== this.flashing) {
      this.flashing = fl;
      const w = WHITE();
      for (const m of this.meshes) m.material = fl ? w : m.userData.mat;
    }
    // Tod: umkippen, kurz liegen, dann wegploppen
    if (anim === 'dead') {
      if (this.deadT < 0) this.deadT = 0;
      this.deadT += dt;
      const k = Math.min(1, this.deadT / 0.35);
      this.pivot.rotation.x = -k * Math.PI / 2 * 0.95;
      this.pivot.position.y = Math.sin(k * Math.PI) * 0.4;
      const pop = Math.max(0, this.deadT - 1.1);
      const s = pop > 0 ? Math.max(0.001, 1 - pop * 3) * (1 + Math.sin(Math.min(1, pop * 3) * Math.PI) * 0.3) : 1;
      this.pivot.scale.setScalar(s);
      this.root.rotation.y = yaw;
      return;
    }
    if (this.deadT >= 0) { this.deadT = -1; this.pivot.rotation.x = 0; this.pivot.position.y = 0; this.pivot.scale.setScalar(1); }
    this.root.rotation.y = yaw;
    // Rückstoß abklingen lassen (in Weltkoordinaten -> lokal über Gruppe der Entität)
    this.kb.multiplyScalar(Math.exp(-dt * 9));
    this.pivot.position.set(0, 0, 0);
    const c = Math.cos(-yaw), s = Math.sin(-yaw);
    this.pivot.position.x = this.kb.x * c - this.kb.z * s;
    this.pivot.position.z = this.kb.x * s + this.kb.z * c;
    this.move += ((moving ? 1 : 0) - this.move) * Math.min(1, dt * 8);
    const m = this.move;
    this.phase += dt * (this.gait === 'hop' ? 9 : 10) * m;
    const ph = this.phase;
    let y = 0, sq = 1;
    if (this.gait === 'hop') {
      const h = Math.max(0, Math.sin(ph));
      y = h * 0.35 * m;
      sq = 1 + (Math.sin(ph) < 0 ? -Math.sin(ph) * 0.12 * m : 0) - h * 0.05 * m;
      for (const l of this.legs) l.position.y = l.userData.y0 ?? (l.userData.y0 = l.position.y);
    } else if (this.gait === 'float') {
      y = 0.25 + Math.sin(t * 2) * 0.12;
      if (this.tail) this.tail.rotation.z = Math.sin(t * 3) * 0.3;
    } else {
      y = Math.abs(Math.sin(ph)) * 0.05 * m;
      for (const l of this.legs) {
        const p = ph + (l.userData.ph || 0);
        if (l.userData.spider) { l.rotation.x = Math.sin(p) * 0.4 * m; }
        else if (l.userData.side) { l.rotation.x = Math.sin(p) * 0.5 * m; }
        else l.rotation.x = Math.sin(p) * 0.7 * m;
      }
    }
    // Atmen im Stand
    sq *= 1 + Math.sin(t * 2.2) * 0.025 * (1 - m);
    // Angriff: Ausfallschritt nach vorn
    let lunge = 0;
    if (this.atkT >= 0) {
      this.atkT += dt;
      const k = this.atkT / 0.45;
      if (k >= 1) this.atkT = -1;
      else { lunge = Math.sin(k * Math.PI) * 0.35; sq *= 1 + Math.sin(k * Math.PI) * 0.12; }
    }
    for (const [i, a] of this.arms.entries()) {
      a.rotation.x = -Math.sin(ph + i * Math.PI) * 0.5 * m - (lunge > 0 ? lunge * 3.5 : 0) * (i === this.arms.length - 1 ? 1 : 0.4);
    }
    if (this.head) this.head.rotation.x = Math.sin(t * 1.7) * 0.05 + (lunge ? -lunge * 0.6 : 0);
    if (this.tail && this.gait !== 'float') this.tail.rotation.y = Math.sin(t * 6) * 0.35;
    // Getroffen: zusammenquetschen
    this.squash = Math.max(0, this.squash - dt * 6);
    const hs = this.squash;
    this.body.position.set(0, y, lunge);
    this.body.scale.set(1 + hs * 0.18, sq * (1 - hs * 0.22), 1 + hs * 0.18);
  }
}
