// Effekte der Nahkampf-Wege. Jeder Weg hat ein eigenes Element, damit man ihn auf einen Blick erkennt:
//   Himmelsfaust = Feuer und Riesenfäuste · Beben = Fels, Platten, Staub · Sturm = Wind, Blitze, Doppelgänger
//   Wächter = blaue Schildwände · Henker = Blutschnitte, Dunkelheit · Klingentanz = Wirbelwind, fliegende Klingen · Kampfpriester = Licht
// Spuren und Doppelgänger werden aus der echten Bewegung der Figur gewonnen (client/render/moves.js), Einschläge liegen bei d.at.
import * as THREE from 'three';
import { pavedAt, zoneAt } from '../../shared/maps.js';
import { TEX, V, later, snd, add, glowMat, H, pos, headOf, spikes, dome, bolt, beam, wings, icon, orbit, rise, feathers, bang, crescent, crack, dust, swirl, ctex } from './skillfx.js';

const TAU = Math.PI * 2;
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
export const X = {
  // Windstreifen für Wirbelstürme, waagrecht nahtlos
  streaks: () => ctex('m_streaks', 256, 128, (x) => {
    for (let k = 0; k < 26; k++) {
      const y = (k * 37) % 128, l = 60 + (k * 53) % 130, x0 = (k * 97) % 256, g = 0.35 + (k % 4) * 0.2;
      for (const o of [0, -256]) { const G = x.createLinearGradient(x0 + o, 0, x0 + o + l, 0); G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(0.75, `rgba(255,255,255,${g})`); G.addColorStop(1, 'rgba(255,255,255,0)'); x.strokeStyle = G; x.lineWidth = 2 + (k % 3) * 2.5; x.beginPath(); x.moveTo(x0 + o, y); x.lineTo(x0 + o + l, y - 7); x.stroke(); }
    }
  }),
  // zersprungenes Glas
  shatter: () => ctex('m_shatter', 512, 512, (x) => {
    let s = 9; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    x.translate(256, 256); x.lineCap = 'round';
    const rays = [...Array(15)].map((_, k) => k / 15 * TAU + r() * 0.3);
    const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
    for (const [w, c] of [[9, 'rgba(120,200,255,0.55)'], [3, '#ffffff']]) {
      x.strokeStyle = c; s = 21;
      rays.forEach((a, k) => { let q = a; x.lineWidth = w; x.beginPath(); x.moveTo(0, 0); for (let d = 30; d < 150 + (k % 3) * 45; d += 32) { q += (r() - 0.5) * 0.12; x.lineTo(...at(q, d)); } x.stroke(); });
      for (const d of [48, 96, 150]) rays.forEach((a, k) => { if (r() < 0.25) return; const b = rays[(k + 1) % 15] + (k === 14 ? TAU : 0); x.lineWidth = w * 0.7; x.beginPath(); x.moveTo(...at(a, d)); x.lineTo(...at(b, d * (0.9 + r() * 0.2))); x.stroke(); });
    }
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 70); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-256, -256, 512, 512);
  }),
  // drei Krallenrisse
  claw: () => ctex('m_claw', 256, 256, (x) => {
    for (const [w, c] of [[26, '#3a0008'], [17, '#e01830'], [6, '#ffe4dc']]) for (let k = 0; k < 3; k++) {
      const o = (k - 1) * 58, l = k === 1 ? 0 : 22;
      x.fillStyle = c; x.beginPath(); x.moveTo(196 + o * 0.7 - l, 14 + l); x.quadraticCurveTo(128 + o + w, 128 + w * 0.5, 60 + o * 0.7 + l, 242 - l); x.quadraticCurveTo(128 + o - w, 128 - w * 0.5, 196 + o * 0.7 - l, 14 + l); x.fill();
    }
  }),
  drop: () => ctex('m_drop', 32, 32, (x) => { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(16, 16, 14, 0, 7); x.fill(); }),
  // langer, spitz zulaufender Schnitt
  cut: () => ctex('m_cut', 512, 32, (x) => {
    for (const [h, c] of [[15, 'rgba(255,255,255,0.55)'], [6, '#ffffff']]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, 16); x.quadraticCurveTo(300, 16 - h, 512, 16); x.quadraticCurveTo(300, 16 + h, 0, 16); x.fill(); }
  }),
};

// Ringe, Runen und Spritzer in deckender Farbe: leuchtend würde Rot auf grünem Gras zu Gelb, und alle Wege sähen gleich aus
export const paint = (fx, fn) => { const n = fx.decals.length; fn(); for (const d of fx.decals.slice(n)) d.m.material.blending = THREE.NormalBlending; };
export const ring = (fx, ...a) => paint(fx, () => fx.ring(...a));
export const rune = (fx, ...a) => paint(fx, () => fx.rune(...a));
export const shock = (fx, x, z, c, r, n = 3, step = 90) => { for (let k = 0; k < n; k++) later(k * step, () => ring(fx, x, z, k % 2 ? '#ffffff' : c, 0.3, r * (1 + k * 0.35), 0.45 + k * 0.1, 0.15 + k * 0.03)); };
export function burst(fx, x, y, z, c, n = 10, sp = 3, size = 0.5, life = 0.5, up = 1) {
  n = Math.max(3, Math.round(n * fx.q));
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); fx.particle({ map: X.drop(), tint: c, normal: true, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (1.5 + Math.random() * 3), g: -12, s: size * (0.5 + Math.random() * 0.7), s1: 0.08, life: life * (0.7 + Math.random() * 0.6) }); }
}

// Halter für geliehene Formen: am Ende nur aushängen, nicht freigeben
export const hold = (fx, life, fn) => { const g = new THREE.Group(); return add(fx, g, life, (k, dt, d) => { fn(g, k, dt, d); if (k >= 1) g.clear(); }); };

// ------------------------------------------------------------------ Spuren aus der Bewegung
function reach(W) {   // Klingenspitze in den Maßen der Waffe
  if (W.userData.tip) return W.userData.tip;
  let y = 0.3; const inv = W.matrixWorld.clone().invert(), b = new THREE.Box3(), m = new THREE.Matrix4();
  W.traverse((o) => { if (!o.isMesh || !o.geometry) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); if (b.max.y < 3) y = Math.max(y, b.max.y); });
  return (W.userData.tip = y);
}
const LIMB = { rh: 'RightHand', lh: 'LeftHand', rf: 'RightFoot', lf: 'LeftFoot' };
export function edge(av, part, w) {
  if (part === 'w' && av.weapon) { const W = av.weapon; W.updateWorldMatrix(true, false); const t = reach(W); return [W.localToWorld(V(0, t * 1.12, 0)), W.localToWorld(V(0, t * 0.3, 0))]; }
  const b = av.bones['mixamorig' + (LIMB[part] || 'RightHand')]; b.updateWorldMatrix(true, false);
  const p = b.getWorldPosition(V()), up = b.parent.getWorldPosition(V()).sub(p).normalize();
  return [p.clone().addScaledVector(up, -w * 0.5), p.clone().addScaledVector(up, w)];
}
// Band durch eine laufende Punktefolge. sample(t) liefert [außen, innen] oder null
export function ribbon(fx, sample, { life = 0.6, keep = 0.16, c = '#ffffff', core = '#ffffff', a = 0.9, glow = false } = {}) {
  const N = 150, geo = new THREE.BufferGeometry(), P = new Float32Array(N * 9), C = new Float32Array(N * 12), idx = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < 2; j++) { const q = i * 3 + j; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 4));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 17;
  const S = [], c1 = new THREE.Color(c), c2 = new THREE.Color(core), v = V(), sp = (g, i, u) => { const p = (j) => S[Math.max(0, Math.min(S.length - 1, j))][g], a0 = p(i - 1), a1 = p(i), a2 = p(i + 1), a3 = p(i + 2), u2 = u * u, u3 = u2 * u; return v.set(0, 0, 0).addScaledVector(a0, -0.5 * u3 + u2 - 0.5 * u).addScaledVector(a1, 1.5 * u3 - 2.5 * u2 + 1).addScaledVector(a2, -1.5 * u3 + 2 * u2 + 0.5 * u).addScaledVector(a3, 0.5 * u3 - 0.5 * u2); };
  geo.setDrawRange(0, 0);
  add(fx, m, life + keep, (k, dt, d) => {
    if (k >= 1) return;
    const e = d.t < life ? sample(d.t) : null;
    if (e) S.push([...e, d.t]);
    while (S.length && d.t - S[0][2] > keep) S.shift();
    const sub = Math.max(1, Math.min(6, Math.floor((N - 1) / Math.max(1, S.length)))); let n = 0;
    for (let i = 0; i < S.length - 1 && n < N; i++) for (let q = 0; q < sub && n < N; q++) {
      const u = q / sub, f = Math.max(0, 1 - (d.t - (S[i][2] + (S[i + 1][2] - S[i][2]) * u)) / keep) ** 1.2;
      const o = sp(0, i, u).clone(), b = sp(1, i, u).clone();
      for (const [j, r, al, col] of [[0, 0, f * a, c2], [1, 0.28, f * a, c1], [2, 1, 0, c1]]) { const z = (n * 3 + j) * 3, w = (n * 3 + j) * 4; P[z] = o.x + (b.x - o.x) * r; P[z + 1] = o.y + (b.y - o.y) * r; P[z + 2] = o.z + (b.z - o.z) * r; C[w] = col.r; C[w + 1] = col.g; C[w + 2] = col.b; C[w + 3] = al; }
      n++;
    }
    geo.setDrawRange(0, Math.max(0, n - 1) * 12); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  });
}
// Spur einer Klinge, Hand oder eines Fußes zwischen zwei Zeitpunkten (ms)
export function trail(fx, src, part, { from = 0, to = 400, w = 0.32, ...o } = {}) {
  const av = src.avatar; if (!av) return;
  later(from, () => { if (src.avatar === av) ribbon(fx, () => (src.dead || src.avatar !== av ? null : edge(av, part, w)), { life: (to - from) / 1000, ...o }); });
}

// ------------------------------------------------------------------ Doppelgänger
export function spiritMat(c, a) {
  const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, transparent: true, depthWrite: false, opacity: a });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6);\n outgoingLight = mix(outgoingLight, vec3(1.0), rim * 0.55);\n diffuseColor.a *= 0.35 + rim * 0.9;\n#include <opaque_fragment>'); };
  return m;
}
// live = macht jede Bewegung mit, sonst eingefrorenes Nachbild. off = Versatz in Blickrichtung [rechts…links, hoch, vor]
export function spirit(fx, ent, { c = '#ffffff', life = 0.4, a = 0.6, scale = 1, off = [0, 0, 0], live = false, grow = 0, hands = false } = {}) {
  const av = ent.avatar; if (!av || (!live && fx.q < 0.5 && Math.random() < 0.5)) return;
  const mat = spiritMat(c, a), G = new THREE.Matrix4(), G2 = new THREE.Matrix4(), rigid = [], body = av.mesh.skeleton;
  av.root.updateWorldMatrix(true, true);
  let sk = body;
  if (!live) { sk = new THREE.Skeleton(body.bones, body.boneInverses); sk.update(); sk.update = () => {}; }
  const g = new THREE.Group();
  av.model.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || o.material?.side === THREE.BackSide || o.material?.blending === THREE.AdditiveBlending) return;
    let m;
    if (o.isSkinnedMesh) {
      m = new THREE.SkinnedMesh(o.geometry, mat); m.bindMode = 'detached'; m.skeleton = sk; m.bindMatrix.copy(o.bindMatrix); m.bindMatrixInverse.identity();
      m.matrixWorld = G; m.updateMatrixWorld = () => {};
    } else { m = new THREE.Mesh(o.geometry, mat); const w = o.matrixWorld.clone(); m.updateMatrixWorld = () => { m.matrixWorld.multiplyMatrices(G, live ? o.matrixWorld : w); }; rigid.push(m); }
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 16; g.add(m);
  });
  const place = (k) => {
    const s = scale * (1 + grow * k), y = ent.avYaw ?? ent.f ?? 0, sn = Math.sin(y), cs = Math.cos(y), p = pos(ent);
    if (place.p && !live) p.copy(place.p); else place.p = p.clone();
    G.makeTranslation(p.x + off[0] * cs + off[2] * sn, p.y + off[1], p.z - off[0] * sn + off[2] * cs).multiply(G2.makeScale(s, s, s)).multiply(G2.makeTranslation(-p.x, -p.y, -p.z));
    for (const m of rigid) m.updateMatrixWorld();
  };
  place(0);
  add(fx, g, life, (k) => {
    if (live && (ent.dead || ent.avatar !== av)) { g.visible = false; } else place(k);
    mat.opacity = a * (live ? Math.min(1, k * life * 8, (1 - k) * life * 4) : 1 - k);
    if (k >= 1) { g.clear(); mat.dispose(); if (!live) sk.dispose(); }
  });
}
export const ghosts = (fx, src, c, from, to, step = 45, o = {}) => { for (let t = from; t <= to; t += step / Math.max(0.5, fx.q)) later(t, () => { if (!src.dead) spirit(fx, src, { c, life: 0.32, a: 0.6, ...o }); }); };

// ------------------------------------------------------------------ Riesenfaust, Felsen, Schilde, Wirbel
let fistGeo = null;
function fist(c, stone = false) {
  fistGeo ||= { palm: new THREE.CapsuleGeometry(0.42, 0.34, 5, 12), fin: new THREE.CapsuleGeometry(0.16, 0.3, 4, 10), arm: new THREE.CylinderGeometry(0.36, 0.52, 1.1, 14, 1, true) };
  const g = new THREE.Group(), body = stone ? new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: '#2a1a0c', transparent: true }) : spiritMat(c, 1), rimM = new THREE.MeshBasicMaterial({ color: stone ? '#3a2412' : new THREE.Color(c).multiplyScalar(0.35), side: THREE.BackSide, transparent: true });
  const put = (geo, x, y, z, rx, rz, s = 1) => { for (const [m, k] of [[rimM, 1.12], [body, 1]]) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.scale.setScalar(s * k); g.add(o); } };
  put(fistGeo.palm, 0, 0, 0, 0, Math.PI / 2);
  for (let k = 0; k < 4; k++) put(fistGeo.fin, -0.48 + k * 0.32, 0.03, 0.4, 0.12, 0);
  put(fistGeo.fin, 0.1, -0.34, 0.42, 0, 1.2, 1.05);
  put(fistGeo.arm, 0, 0, -0.75, Math.PI / 2, 0);
  g.userData.mats = [body, rimM];
  return g;
}
// Faust fliegt von a nach b und zerplatzt dort
function fistShot(fx, a, b, { c = '#ff6a2a', size = 1, ms = 120, stay = 0.12, stone = false, onHit } = {}) {
  const f = fist(c, stone), life = ms / 1000 + stay;
  f.position.copy(a); f.lookAt(b);
  let done = false; const g = new THREE.Group(); g.add(f);
  add(fx, g, life, (k, dt, d) => {
    const u = Math.min(1, d.t * 1000 / ms), e = u * u; f.position.lerpVectors(a, b, e); f.scale.setScalar(size * (0.55 + 0.45 * u + (u >= 1 ? (d.t * 1000 - ms) / 900 : 0)));
    if (u >= 1 && !done) { done = true; onHit?.(); }
    const o = u < 1 ? 1 : 1 - (d.t - ms / 1000) / stay; for (const m of f.userData.mats) m.opacity = Math.max(0, o);
    if (k >= 1) { f.userData.mats.forEach((m) => m.dispose()); g.clear(); }
  });
}
// Druckring quer zur Schlagrichtung
export function airRing(fx, p, yaw, { r = 1.6, c = '#ffffff', life = 0.32, move = 1.5, delay = 0, w = 0.2 } = {}) {
  later(delay, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(1 - w, 1, 40), glowMat(c)); m.position.copy(p); m.rotation.y = yaw;
    add(fx, m, life, (k) => { const e = 1 - (1 - k) ** 3; m.scale.setScalar(0.2 + r * e); m.position.set(p.x + Math.sin(yaw) * move * e, p.y, p.z + Math.cos(yaw) * move * e); m.material.opacity = 1 - k; });
  });
}
// Oberseite einer Bodenplatte: passt zum Untergrund (Gras je Gebiet, Pflaster, Dungeonboden)
function turf(fx, x, z) {
  if (fx.game.map?.theme !== 'overworld') return '#a79c90';
  if (pavedAt(x, z)) return '#e0c99a';
  return { forest: '#5f9448', hills: '#9aa85a', moor: '#6f8058' }[zoneAt(x, z)] || '#7fa552';
}
// Bodenplatten kippen nach außen auf und versinken wieder
export function slabs(fx, x, z, { n = 9, r = 2.4, c = '#8f7350', h = 0.9, life = 1.3, dir = null, tilt = 0.75 } = {}) {
  n = Math.max(4, Math.round(n * (0.5 + fx.q / 2)));
  for (let k = 0; k < n; k++) {
    const a = dir ?? (k / n * TAU + rnd(0.15)), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, s = h * (0.75 + Math.random() * 0.5);
    const g = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(1.35 * s, 0.38 * s, 1.1 * s), new THREE.MeshLambertMaterial({ color: turf(fx, px, pz), flatShading: true })), rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72 * s, 0), new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    rock.scale.set(1.05, 0.8, 0.85); rock.position.y = -0.4 * s; g.add(top, rock); g.rotation.order = 'YXZ'; g.rotation.y = a + rnd(0.3); g.position.set(px, -5, pz);
    const y0 = H(fx, px, pz), t = tilt * (0.7 + Math.random() * 0.6);
    add(fx, g, life, (q) => { const u = q < 0.1 ? q / 0.1 : q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1, e = q < 0.1 ? 1 - (1 - u) ** 2 : u; g.position.y = y0 - 1.1 * s + e * 1.25 * s; g.rotation.x = t * e; });
  }
}
// aufrechte Schilde; move = Bewegung in Blickrichtung
function shieldWall(fx, x, z, yaw, { size = 2.4, move = 0, life = 0.5, c = '#a8d0ff', y = 0, grow = 0.3 } = {}) {
  const g = new THREE.Group();
  for (const [s, add2, o] of [[1, false, 0.95], [1.12, true, 0.5]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1), new THREE.MeshBasicMaterial({ map: TEX.shield(), color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: o, blending: add2 ? THREE.AdditiveBlending : THREE.NormalBlending })); m.scale.setScalar(s); m.userData.o = o; g.add(m); }
  g.rotation.y = yaw; const y0 = H(fx, x, z) + size * 0.5 + y;
  add(fx, g, life, (k) => { const e = 1 - (1 - k) ** 2, s = size * (k < 0.15 ? 0.5 + k / 0.3 : 1 + (k - 0.15) * grow); g.position.set(x + Math.sin(yaw) * move * e, y0, z + Math.cos(yaw) * move * e); g.scale.setScalar(s); for (const m of g.children) m.material.opacity = m.userData.o * (k > 0.55 ? (1 - k) / 0.45 : 1); });
}
export function tornado(fx, at, { r = 2, h = 4, c = '#c8f4ff', life = 1, base = 0.35, speed = 9 } = {}) {
  const g = new THREE.Group(), T = [];
  for (let k = 0; k < 3; k++) {
    const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(r * (base + (1 - base) * u ** 1.5) * (1 - k * 0.2) + 0.05, h * u)); }
    const t = X.streaks().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2 + k, 1.5); t.needsUpdate = true; T.push(t);
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshBasicMaterial({ map: t, color: k === 1 ? '#ffffff' : c, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: k === 2 ? THREE.AdditiveBlending : THREE.NormalBlending })); m.renderOrder = 15; g.add(m);
  }
  add(fx, g, life, (k, dt, d) => {
    const p = at.rx !== undefined ? pos(at) : at; g.position.copy(p);
    const a = Math.min(1, k * life * 7, (1 - k) * 3.5); g.scale.set(0.5 + a * 0.5, a, 0.5 + a * 0.5);
    T.forEach((t, i) => { t.offset.x = -d.t * speed / TAU * (1 + i * 0.35); t.offset.y = -d.t * 0.7; }); g.children.forEach((m, i) => { m.rotation.y = d.t * speed * 0.4 * (1 + i * 0.3); m.material.opacity = a * 0.85; });
    if (k >= 1) T.forEach((t) => t.dispose());
  });
}
// der Himmel zersplittert, Scherben fallen
export function skyBreak(fx, x, y, z, { c = '#ffd0a0', size = 11, life = 1.1 } = {}) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.shatter(), color: c, transparent: true, depthWrite: false, depthTest: false })); sp.position.set(x, y, z); sp.renderOrder = 22;
  add(fx, sp, life, (k) => { sp.scale.setScalar(size * (k < 0.08 ? k / 0.08 : 1 + (k - 0.08) * 0.12)); sp.material.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5; });
  const n = Math.round(22 * fx.q) + 6;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * TAU, d = Math.random() * size * 0.32, m = new THREE.Mesh(new THREE.CircleGeometry(0.2 + Math.random() * 0.4, 3), glowMat(k % 3 ? '#ffffff' : c)), vx = Math.cos(a) * (1 + Math.random() * 4), vz = Math.sin(a) * (1 + Math.random() * 4), y0 = y + rnd(1.5), w = rnd(9);
    m.scale.y = 0.5 + Math.random();
    add(fx, m, 0.9 + Math.random() * 0.5, (q, dt, D) => { m.position.set(x + Math.cos(a) * d + vx * D.t, Math.max(0.1, y0 + 2 * D.t - 9 * D.t * D.t), z + Math.sin(a) * d + vz * D.t); m.rotation.set(w * D.t, w * 0.7 * D.t, 0); m.material.opacity = 1 - q; });
  }
  snd(fx, 'ice', 1, x, z);
}
// Anime-Schnitt: eine einzige lange Linie quer durchs Bild
export function cut(fx, x, y, z, { ang = 0.2, len = 7, w = 0.7, c = '#ffffff', life = 0.4, delay = 0 } = {}) {
  later(delay, () => { for (const [col, s, o] of [[c, 2.1, 0.95], ['#ffffff', 0.9, 1]]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.cut(), color: col, transparent: true, depthWrite: false, depthTest: false, rotation: ang })); sp.position.set(x, y, z); sp.renderOrder = 23; add(fx, sp, life, (k) => { const e = Math.min(1, k / 0.16); sp.scale.set(len * (0.15 + 0.85 * e), w * s * (k < 0.16 ? 1 : 1 - (k - 0.16) / 0.84), 1); sp.material.opacity = o; }); } });
}
// Feuersäule als Schlange, die sich nach oben windet
export function coil(fx, x, y, z, { c = '#ff6a1a', r = 1, h = 6, life = 0.55, turns = 2.2, w = 0.8 } = {}) {
  for (const q of [0, Math.PI]) ribbon(fx, (t) => { const u = t / life, a = q + u * turns * TAU, R = r * (1 - u * 0.45); return [V(x + Math.cos(a) * R, y + u * h + w * 0.5, z + Math.sin(a) * R), V(x + Math.cos(a) * R * 0.8, y + u * h - w * 0.5, z + Math.sin(a) * R * 0.8)]; }, { life, keep: 0.3, c, core: '#fff0b0' });
}
export const flames = (fx, x, y, z, n, r, c = '#ff8a3a', vy = 4) => rise(fx, x, y, z, TEX.flame(), { n, r, size: 1.5, vy, life: 0.55, c, delay: 6 });
// Ziel fliegt kurz in die Luft (Bosse wackeln nur)
export function lift(e, h, ms) { if (e?.k === 'm') e.lift = { t: performance.now(), h: e.def?.boss ? Math.min(0.35, h * 0.2) : h, ms }; }
export function around(fx, x, z, r, fn) { for (const e of fx.game.ents.values()) if (e.k === 'm' && !e.dead && Math.hypot(e.rx - x, e.rz - z) < r) fn(e); }
// die eigene Waffe als Riese; wie(k) setzt Lage und Größe
function giantWeapon(fx, src, life, place, tint = null) {
  const W = src.avatar?.weapon; if (!W || src.avatar.wtype === 'knuckle') return null;
  const c = W.clone(true); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.setScalar(1); c.visible = true;
  if (tint) { const m = spiritMat(tint, 0.85); c.traverse((o) => { if (o.isMesh) o.material = m; }); }
  hold(fx, life, (g, k, dt, d) => place(g, k, d)).add(c);
  return c;
}

// ------------------------------------------------------------------ die Fertigkeiten. true = hier gezeichnet
export function meleeVfx(fx, d, src, dst, x, z, { me, yaw }) {
  const s = pos(src), y = s.y, at = d.at || 170, R = d.radius || 4, c = d.icon.c, q = fx.q;
  const ty = H(fx, x, z), th = dst ? (dst.ry || 0) + Math.min(1.3, headOf(dst) * 0.45) : ty + 1, T = V(x, th, z);
  const now = () => pos(src), fwd = (len, h = 0) => { const p = now(); return V(p.x + Math.sin(yaw) * len, p.y + h, p.z + Math.cos(yaw) * len); };
  const hit = (fn) => later(at, () => { if (!src.dead) fn(now()); });
  const ultCall = (col) => { fx.shout(src, d.name + '!', 'multi'); if (me) { fx.screenFlash(col, 0.2, 260); fx.game.sound.play('power', 0.8); } };
  switch (d.id) {
    // ================================================================ Himmelsfaust: Feuer
    case 'himmelsfaust1':
      for (let i = 0; i < d.hits; i++) {
        const l = i % 2 === 0, t = at + i * (d.hitMs || 150), last = i === d.hits - 1, sx = Math.cos(yaw) * (l ? 0.4 : -0.4), sz = -Math.sin(yaw) * (l ? 0.4 : -0.4);
        later(t - 70, () => fistShot(fx, fwd(0.5, 1.25).add(V(sx, 0, sz)), V(x + sx * 0.4, th + (l ? 0.15 : -0.1), z + sz * 0.4), { c: l ? '#ffa03a' : '#ff5a1a', size: last ? 1 : 0.8, ms: 80, onHit: () => { airRing(fx, V(x, th, z), yaw, { r: last ? 1.9 : 1.3, c: '#ffb060' }); fx.sparks(x, th, z, '#ffb03a', 9, 7); fx.shakeCam(last ? 0.35 : 0.2); } }));
      }
      if (d.splash) later(at + 160, () => shock(fx, x, z, '#ff9a3a', d.splash, 2, 60));
      return true;
    case 'himmelsfaust2':
      trail(fx, src, 'rh', { from: at - 60, to: at + 260, w: 0.55, c: '#ff5a10', core: '#fff0a0', keep: 0.24 });
      later(at - 180, () => ring(fx, s.x, s.z, '#ff8a3a', 2, 0.5, 0.18));
      hit(() => {
        coil(fx, x, ty, z, { c: '#ff5a10', r: 1.1, h: 6.5 });
        flames(fx, x, ty, z, 16, 0.6, '#ff7a2a', 9); ring(fx, x, z, '#ffb03a', 0.3, 2.4, 0.35);
        lift(dst, 1.9, 700); if (dst && d.stun) orbit(fx, dst, TEX.star4(), { n: 4, r: 0.6, life: d.stun, size: 0.45 });
        snd(fx, 'flame', 0.8, x, z); fx.shakeCam(0.6);
      });
      return true;
    case 'himmelsfaust3': {
      rune(fx, s.x, s.z, '#ffc04a', 2.2, 1.1);
      for (let k = 0; k < 26 * q + 6; k++) later(k * 20, () => { const a = Math.random() * TAU, r = 2.6 + Math.random(), p = now(); fx.particle({ map: TEX.star4(), tint: k % 2 ? '#ffd86a' : '#ff8a3a', x: p.x + Math.cos(a) * r, y: y + 0.3 + Math.random() * 2, z: p.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 3.2, vz: -Math.sin(a) * r * 3.2, s: 0.5, s1: 0.15, life: 0.3 }); });
      later(680, () => { if (src.dead) return; const p = now(); spirit(fx, src, { c: '#ffc04a', life: 0.55, a: 0.8, grow: 0.7 }); shock(fx, p.x, p.z, '#ffc04a', 3.6, 3, 60); flames(fx, p.x, y, p.z, 18, 0.9, '#ffb03a', 6); fx.shakeCam(0.4); });
      // die Fäuste brennen, bis die Kraft verflogen ist
      const av = src.avatar;
      if (av) for (let k = 0; k < 50 * q; k++) later(700 + k * 120 / q, () => { if (src.dead || src.avatar !== av) return; const p = edge(av, k % 2 ? 'rh' : 'lh', 0.2)[0]; fx.particle({ map: TEX.flame(), tint: '#ffb84a', x: p.x, y: p.y, z: p.z, vy: 1.6, s: 0.7, s1: 0.1, life: 0.4 }); });
      return true;
    }
    case 'himmelsfaust4':   // hinter dir erhebt sich ein roter Riese und schlägt mit
      spirit(fx, src, { c: '#ff2a1a', life: (at + 480) / 1000, a: 0.95, scale: 3.1, off: [0, 0, -1.5], live: true });
      if (me) fx.screenFlash('#3a0008', 0.42, at + 60);
      flames(fx, s.x, y, s.z, 22, 1.2, '#ff3a1a', 6);
      for (let k = 0; k < 3; k++) later(k * 150, () => ring(fx, s.x, s.z, '#ff3a2a', 3.4, 0.6, 0.24));
      later(at - 130, () => fistShot(fx, fwd(-1.4, 3.2), V(x, th + 0.3, z), { c: '#ff2a1a', size: 2.9, ms: 130, stay: 0.3 }));
      hit(() => {
        for (let k = 0; k < 4; k++) airRing(fx, V(x, th + 0.2, z), yaw, { r: 2 + k * 1.2, move: 1 + k * 2, c: k % 2 ? '#ffffff' : '#ff5a3a', delay: k * 45, life: 0.42 });
        for (let k = 1; k < 5; k++) later(k * 40, () => { const p = V(x + Math.sin(yaw) * k * 1.3, 0, z + Math.cos(yaw) * k * 1.3); flames(fx, p.x, H(fx, p.x, p.z), p.z, 6, 0.6, '#ff4a1a', 5); });
        crack(fx, x, z, { dir: yaw, len: 7, c: '#ff3a1a', life: 1.6 }); fx.flash(x, th, z, '#ff6a3a', 8, 0.3); snd(fx, 'boom', 1, x, z);
        if (me) fx.screenFlash('#ffd8b0', 0.4, 220); fx.shakeCam(1.6);
      });
      return true;
    case 'himmelsfaust5':
      ultCall('#ff7a2a'); rune(fx, x, z, '#ff7a2a', R, 1); shock(fx, s.x, s.z, '#ffd0a0', 3, 2, 60); dust(fx, s.x, s.z, { r: 1.2, n: 10, sp: 6 });
      later(at - 330, () => { skyBreak(fx, x, ty + 6.6, z, { c: '#ffc890' }); fx.shakeCam(0.7); });
      later(at - 210, () => fistShot(fx, V(x - Math.sin(yaw) * 2, ty + 13, z - Math.cos(yaw) * 2), V(x, ty + 1.2, z), { c: '#ff5a1a', size: 4.4, ms: 210, stay: 0.4 }));
      hit(() => {
        beam(fx, x, z, { c: '#ff7a1a', w: 2.2, life: 0.8 }); for (let k = 0; k < 5; k++) crack(fx, x, z, { dir: k * 1.256 + yaw, len: R * 1.2, c: '#ff6a1a' });
        shock(fx, x, z, '#ffb03a', R * 1.3, 4, 70); for (let k = 0; k < 8; k++) { const a = k * 0.785; later(k * 18, () => flames(fx, x + Math.cos(a) * R * 0.6, ty, z + Math.sin(a) * R * 0.6, 4, 0.5, '#ff7a2a', 6)); }
        around(fx, x, z, R, (e) => lift(e, 1.4, 600)); snd(fx, 'boom', 1, x, z); if (me) fx.screenFlash('#ffe0b0', 0.5, 300); fx.shakeCam(2);
      });
      return true;

    // ================================================================ Beben: Fels und Staub
    case 'beben1':
      hit((p) => { slabs(fx, p.x, p.z, { n: 9, r: R * 0.55, h: 0.85 }); crack(fx, p.x, p.z, { r: R * 0.8, c: '#e8b060', life: 1.4 }); dust(fx, p.x, p.z, { r: R * 0.5, n: 14, sp: 7, c: '#d8b88a' }); fx.debris(p.x, y + 0.2, p.z, 9, 7); around(fx, p.x, p.z, R, (e) => lift(e, 0.5, 320)); if (d.stun) shock(fx, p.x, p.z, '#fff2c0', R, 2, 60); fx.shakeCam(0.8); });
      return true;
    case 'beben2':
      trail(fx, src, 'rh', { from: at - 60, to: at + 170, w: 0.6, c: '#a8743a', core: '#ffe0a0', keep: 0.22 });
      later(at - 150, () => dust(fx, s.x - Math.sin(yaw) * 0.6, s.z - Math.cos(yaw) * 0.6, { r: 0.5, n: 5, sp: 3, c: '#c8a070' }));
      hit((p) => {
        crack(fx, p.x, p.z, { dir: yaw, len: d.range + 1.5, c: '#c89050', life: 1.6 });
        for (let k = 0; k < 7; k++) later(k * 42, () => { const l = 1 + k * (d.range - 0.5) / 6, px = p.x + Math.sin(yaw) * l, pz = p.z + Math.cos(yaw) * l; slabs(fx, px, pz, { n: 1, dir: yaw + (k % 2 ? 1.2 : -1.2), r: 0.55, h: 0.7 + k * 0.17, life: 0.95, tilt: 0.5 }); slabs(fx, px, pz, { n: 1, dir: yaw, r: 0.1, h: 0.8 + k * 0.16, life: 0.85, tilt: 0.9 }); dust(fx, px, pz, { r: 0.8, n: 4, sp: 3.5, c: '#d0ac80' }); around(fx, px, pz, 1.7, (e) => lift(e, 0.9, 380)); snd(fx, 'gravel', 0.5, px, pz); fx.shakeCam(0.4); });
      });
      return true;
    case 'beben3': {
      for (let k = 0; k < 14; k++) {
        const a = k * 0.449, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.4, 0), new THREE.MeshLambertMaterial({ color: k % 2 ? '#a07a50' : '#7a6248', flatShading: true }));
        add(fx, m, at / 1000, (u) => { const e = d.pull * (1 - u * u) + 0.7, w = a + u * 1.6; m.position.set(s.x + Math.sin(w) * e, y + 0.3 + Math.sin(u * 2.6) * 1.8, s.z + Math.cos(w) * e); m.rotation.set(u * 9, u * 7, 0); });
      }
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color: '#5a3418', transparent: true, opacity: 0.35, side: THREE.BackSide, depthWrite: false })), ringM = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), glowMat('#ffc870')); ringM.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m, ringM);
      add(fx, g, at / 1000, (u) => { g.position.set(s.x, y + 0.6, s.z); g.scale.setScalar(Math.max(0.3, d.pull * (1 - u * u))); });
      hit((p) => { for (let k = 0; k < 10; k++) { const a = k * 0.628; fx.particle({ map: TEX.star4(), tint: '#ffd890', x: p.x, y: y + 1, z: p.z, vx: Math.cos(a) * 6, vz: Math.sin(a) * 6, s: 0.8, s1: 0.1, life: 0.35 }); } slabs(fx, p.x, p.z, { n: 6, r: 1.5, h: 1.05, tilt: -0.5 }); dust(fx, p.x, p.z, { r: 2.2, n: 12, sp: 4, c: '#d8b88a' }); fx.shakeCam(0.8); });
      return true;
    }
    case 'beben4':
      for (let w = 0; w < d.waves; w++) later(at + w * d.waveMs, () => {
        if (src.dead) return;
        const p = now(), side = w % 2 ? 0.45 : -0.45, r = R * (0.4 + 0.6 * (w + 1) / d.waves);
        crack(fx, p.x + Math.cos(yaw) * side, p.z - Math.sin(yaw) * side, { r: r * 0.7, c: '#e8a040', life: 1.1 });
        spikes(fx, p.x, p.z, { n: 6 + w * 4, r0: r * 0.72, r1: r, c: '#8a6a4a', h: 1.2 + w * 0.6, life: 0.9 });
        const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 6, 40), new THREE.MeshLambertMaterial({ color: '#b08a5a', transparent: true })); m.rotation.x = Math.PI / 2; m.position.set(p.x, y + 0.1, p.z);
        add(fx, m, 0.4, (k) => { m.scale.set(0.5 + r * k, 0.5 + r * k, 1 + (1 - k) * 2.5); m.material.opacity = 1 - k; });   // Erdwelle rollt nach außen
        dust(fx, p.x, p.z, { r: r * 0.6, n: 8, sp: 5, c: '#d8b88a' }); around(fx, p.x, p.z, R, (e) => lift(e, 0.35 + w * 0.25, 300)); snd(fx, 'quake', 0.7 + w * 0.15, p.x, p.z); fx.shakeCam(0.5 + w * 0.25);
      });
      return true;
    case 'beben5':
      ultCall('#d8a060'); rune(fx, s.x, s.z, '#e0a050', R, 1); dust(fx, s.x, s.z, { r: 1.4, n: 10, sp: 6, c: '#d8b88a' });
      later(at - 260, () => { const p = now(); fistShot(fx, V(p.x, y + 15, p.z - 1), V(p.x + Math.sin(yaw) * 1.6, y + 1.6, p.z + Math.cos(yaw) * 1.6), { c: '#9a7a54', stone: true, size: 4.2, ms: 260, stay: 0.7 }); });
      hit((p) => {
        for (let k = 0; k < 7; k++) crack(fx, p.x, p.z, { dir: k * 0.898 + 0.2, len: R * 1.1, c: '#ffb050' });
        slabs(fx, p.x, p.z, { n: 9, r: 2.4, h: 1.25, life: 1.9 }); later(90, () => slabs(fx, p.x, p.z, { n: 13, r: R * 0.62, h: 1.7, life: 1.8 })); later(180, () => slabs(fx, p.x, p.z, { n: 16, r: R * 0.92, h: 1.2, life: 1.5 }));
        dust(fx, p.x, p.z, { r: R * 0.6, n: 26, sp: 10, size: 2, c: '#d0ac80' }); fx.debris(p.x, y + 0.3, p.z, 26, 12); around(fx, p.x, p.z, R, (e) => lift(e, 1.7, 700)); snd(fx, 'boom', 1, p.x, p.z); fx.shakeCam(2.2);
      });
      return true;

    // ================================================================ Sturm: Wind, Blitz, Doppelgänger
    case 'sturm1':
      ghosts(fx, src, '#6ae8ff', 60, at + 60, 40); trail(fx, src, 'rf', { from: 60, to: at + 120, w: 0.5, c: '#3ac8ff', core: '#ffffff', keep: 0.22 });
      for (let k = 0; k < 4; k++) later(70 + k * 45, () => airRing(fx, fwd(0.6, 1.1), yaw, { r: 1.1, move: -0.6, c: '#c8f8ff', life: 0.28, w: 0.1 }));
      hit(() => { for (let k = 0; k < 3; k++) airRing(fx, V(x, th, z), yaw, { r: 1.3 + k * 0.8, move: 1 + k, c: k % 2 ? '#ffffff' : '#5ae0ff', delay: k * 40 }); for (let k = 0; k < 4; k++) bolt(fx, V(x, th, z), V(x + rnd(2.2), ty + Math.random() * 2.2, z + rnd(2.2)), { c: '#8af0ff', w: 0.05, flicks: 1, life: 0.3 }); fx.shakeCam(0.45); });
      return true;
    case 'sturm2':
      trail(fx, src, 'rf', { from: at - 60, to: at + 500, w: 0.75, c: '#3ac8ff', core: '#ffffff', keep: 0.26 });
      later(at - 40, () => { tornado(fx, src, { r: R * 0.85, h: 3.2, c: '#9aeaff', life: 0.85, base: 0.6 }); ghosts(fx, src, '#9af0ff', 40, 380, 85, { a: 0.4 }); });
      hit((p) => { ring(fx, p.x, p.z, '#5ae0ff', 0.6, R, 0.35); dust(fx, p.x, p.z, { r: 1.6, n: 7, sp: 6 }); fx.shakeCam(0.3); });
      return true;
    case 'sturm3':
      for (const [o, t] of [[0.7, 60], [-0.7, 140]]) later(t, () => spirit(fx, src, { c: '#6ae8ff', life: 0.55, a: 0.6, off: [o, 0, 0.15], live: true }));
      for (let k = 0; k < 9; k++) later(k * 70, () => { const p = now(), a = Math.random() * TAU; bolt(fx, V(p.x + Math.cos(a) * 1.5, y + Math.random() * 0.4, p.z + Math.sin(a) * 1.5), V(p.x + rnd(0.4), y + 1 + Math.random(), p.z + rnd(0.4)), { c: '#8af0ff', w: 0.045, flicks: 1, life: 0.28 }); });
      later(700, () => { if (src.dead) return; const p = now(); shock(fx, p.x, p.z, '#5ae0ff', 3.4, 3, 55); tornado(fx, src, { r: 1.7, h: 3.4, c: '#8aeaff', life: 0.7, base: 0.7 }); snd(fx, 'thunder', 0.4, p.x, p.z); });
      return true;
    case 'sturm4': {   // zwei Doppelgänger prügeln mit
      const len = d.hits * d.hitMs;
      for (const o of [[1.25, 0, 0.35], [-1.25, 0, 0.35]]) spirit(fx, src, { c: '#5ae0ff', life: (at + len + 220) / 1000, a: 0.7, off: o, live: true });
      for (let k = 0; k < d.hits; k++) for (let j = 0; j < (q < 0.5 ? 1 : 3); j++) { const e = k === d.hits - 1; if (e && j) continue; later(at + k * d.hitMs - 60 + j * 38, () => fistShot(fx, fwd(0.6, 1.2).add(V(rnd(0.9), rnd(0.6), rnd(0.9))), e ? T : V(x + rnd(0.6), th + rnd(0.7), z + rnd(0.6)), { c: e ? '#3ac8ff' : j % 2 ? '#c8f8ff' : '#6ae0ff', size: e ? 1.9 : 0.42 + Math.random() * 0.2, ms: 70, stay: e ? 0.22 : 0.08, onHit: () => { if (!e) { if (!j) fx.sparks(x, th, z, '#d8fbff', 3, 6); return; } for (let i = 0; i < 3; i++) airRing(fx, T, yaw, { r: 1.8 + i, move: 1 + i * 1.5, c: '#8af0ff', delay: i * 45 }); fx.shakeCam(0.9); } })); }
      return true;
    }
    case 'sturm5':
      ultCall('#5ae0ff'); rune(fx, s.x, s.z, '#5ae0ff', 3.4, 1.4); tornado(fx, src, { r: 3.4, h: 8, c: '#8aeaff', life: 1.6 });
      later(200, () => spirit(fx, src, { c: '#4ad8ff', life: 1.5, a: 0.85, scale: 2.9, off: [0, 0, -1.2], live: true }));
      for (let k = 0; k < 8; k++) later(250 + k * 110, () => { const a = k * 2.4, px = s.x + Math.cos(a) * 3.4, pz = s.z + Math.sin(a) * 3.4, h = H(fx, px, pz); bolt(fx, V(px + rnd(2), h + 11, pz + rnd(2)), V(px, h + 0.1, pz), { c: '#8af0ff', w: 0.1, flicks: 2, life: 0.35 }); ring(fx, px, pz, '#8af0ff', 0.2, 1.4, 0.3); });
      later(1300, () => { if (src.dead) return; const p = now(); shock(fx, p.x, p.z, '#5ae0ff', 6, 4, 70); fx.shakeCam(1);
        // solange der Sturmgeist wirkt, schlägt ein Doppelgänger jeden Angriff mit
        spirit(fx, src, { c: '#5ae0ff', life: Math.max(1, (d.buff?.dur || 12) - 1.3), a: 0.55, off: [0.62, 0, -0.3], live: true }); });
      snd(fx, 'thunder', 0.8, s.x, s.z);
      return true;

    // ================================================================ Wächter: blaue Schilde
    case 'waechter1':
      if (d.type === 'dash') ghosts(fx, src, '#8fc0ff', 40, at, 45);
      hit(() => { const p = fwd(1); shieldWall(fx, p.x, p.z, yaw, { size: 2.3, move: 1.3, life: 0.34 }); airRing(fx, T, yaw, { r: 1.7, c: '#a8d0ff' }); fx.sparks(x, th, z, '#d8ecff', 14, 8); if (d.splash) ring(fx, x, z, c, 0.3, d.splash, 0.35); later(120, () => dome(fx, src, { r: 1.5, c: '#8fc0ff', life: 0.7 })); fx.shakeCam(0.4); });
      return true;
    case 'waechter2':
      later(at - 170, () => { for (let k = 0; k < 5; k++) { const a = k * 1.256; fx.particle({ map: TEX.star4(), tint: '#a8d8ff', x: s.x + Math.cos(a), y: y + 2.6, z: s.z + Math.sin(a), vy: -9, s: 0.8, s1: 0.3, life: 0.2 }); } });
      hit((p) => { crack(fx, p.x, p.z, { r: R * 0.75, c: '#8fd0ff', life: 1.4 }); for (let k = 0; k < 8; k++) { const a = k * 0.785 + yaw; later(k % 2 * 50, () => shieldWall(fx, p.x + Math.sin(a) * 1.4, p.z + Math.cos(a) * 1.4, a, { size: 1.5, move: R - 1.6, life: 0.6, grow: 0.1 })); } ring(fx, p.x, p.z, '#8fc0ff', 0.5, R, 0.45); snd(fx, 'metal', 0.7, p.x, p.z); fx.shakeCam(0.6); });
      return true;
    case 'waechter3':
      later(120, () => dome(fx, src, { r: 1.7, c: '#8fc0ff', life: 0.5 }));
      later(500, () => {   // Eisenstacheln fahren aus und kreisen, solange der Panzer hält
        if (src.dead) return;
        const g = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: '#c8d8ea', emissive: '#3a6ab0', emissiveIntensity: 0.6, transparent: true }), life = Math.max(1, (d.buff?.dur || 6) - 0.5);
        for (let k = 0; k < 9; k++) { const a = k * 0.698, m = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95, 5), steel); m.position.set(Math.sin(a) * 1.05, 0.9 + (k % 3) * 0.35, Math.cos(a) * 1.05); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.sin(a), 0.25, Math.cos(a)).normalize()); g.add(m); }
        add(fx, g, life, (k, dt, D) => { g.position.copy(pos(src)); g.rotation.y = D.t * 1.5; const e = Math.min(1, D.t * 7); g.scale.setScalar((0.2 + 0.8 * e) * (1 + Math.max(0, 0.18 - D.t) * 2.2)); steel.opacity = src.dead ? 0 : Math.min(1, (1 - k) * life * 2); });
        const p = now(); shock(fx, p.x, p.z, '#8fc0ff', 2.6, 2, 60); fx.sparks(p.x, y + 1, p.z, '#dff0ff', 14, 7); snd(fx, 'metal', 0.8, p.x, p.z);
      });
      return true;
    case 'waechter4':   // eine einzige riesige Schildwand schiebt alles vor sich her
      trail(fx, src, 'w', { from: 20, to: at, c: '#6aa8ff', keep: 0.14 });
      hit((p) => { const w = fwd(1.2); shieldWall(fx, w.x, w.z, yaw, { size: 4.6, move: d.range, life: 0.6, grow: 0.35 }); for (let k = 0; k < 5; k++) later(k * 45, () => { const l = 1.5 + k * d.range / 5; for (const o of [-0.7, 0.7]) { const px = p.x + Math.sin(yaw + o * 0.6) * l, pz = p.z + Math.cos(yaw + o * 0.6) * l; fx.particle({ map: TEX.wind(), tint: '#a8d8ff', x: px, y: y + 0.5, z: pz, vx: Math.sin(yaw) * 9, vz: Math.cos(yaw) * 9, s: 2, s1: 0.6, life: 0.35 }); } const o = V(p.x + Math.sin(yaw) * l, 0, p.z + Math.cos(yaw) * l); dust(fx, o.x, o.z, { r: 1.2, n: 4, sp: 4 }); }); snd(fx, 'metal', 0.9, p.x, p.z); fx.shakeCam(0.9); });
      return true;
    case 'waechter5':
      ultCall('#8fc0ff'); rune(fx, s.x, s.z, '#8fc0ff', R, 1); dust(fx, s.x, s.z, { r: 1.2, n: 8, sp: 5 });
      spirit(fx, src, { c: '#5a9aff', life: (at + 650) / 1000, a: 0.95, scale: 3.6, off: [0, 0, -0.6], live: true });
      hit((p) => { for (let w = 0; w < 2; w++) for (let k = 0; k < 8; k++) { const a = k * 0.785 + w * 0.39; later(w * 130, () => shieldWall(fx, p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2, a, { size: 2.4 + w * 0.8, move: R - 2, life: 0.75, grow: 0.15 })); } crack(fx, p.x, p.z, { r: R * 0.85, c: '#8fd0ff' }); shock(fx, p.x, p.z, '#a8d0ff', R, 4, 80); fx.debris(p.x, y + 0.3, p.z, 18, 9); around(fx, p.x, p.z, R, (e) => lift(e, 1.1, 500)); dome(fx, src, { r: 2.4, c: '#8fc0ff', life: 1.2 }); snd(fx, 'boom', 1, p.x, p.z); fx.shakeCam(1.9); });
      return true;

    // ================================================================ Henker: Blut und Dunkelheit
    case 'henker1':
      trail(fx, src, 'w', { from: at - 90, to: at + 70, c: '#c81a1a', core: '#ffd8c8', keep: 0.2 });
      hit(() => { cut(fx, x, th + 0.5, z, { ang: Math.PI / 2 - 0.12, len: 5.4, w: 0.8, c: '#ff3a2a' });
        for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.16 + Math.random() * 0.16), new THREE.MeshLambertMaterial({ color: '#aab4c4', emissive: '#30343c', flatShading: true })), a = Math.random() * TAU, v = 2 + Math.random() * 3; add(fx, m, 0.7, (u, dt, D) => { m.position.set(x + Math.cos(a) * v * D.t, Math.max(ty + 0.1, th + 4 * D.t - 11 * D.t * D.t), z + Math.sin(a) * v * D.t); m.rotation.set(D.t * 12, D.t * 9, 0); }); }   // die Rüstung splittert
        crack(fx, x - Math.sin(yaw), z - Math.cos(yaw), { dir: yaw, len: 3.6, c: '#ff4a3a', life: 1.1 }); snd(fx, 'metal', 0.8, x, z); fx.shakeCam(0.6); });
      return true;
    case 'henker2':
      trail(fx, src, 'w', { from: at - 70, to: at + 130, c: '#e01830', core: '#ffc8c8', keep: 0.18 });
      hit(() => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.claw(), transparent: true, depthWrite: false, depthTest: false })); sp.position.set(x, th + 0.2, z); sp.renderOrder = 22;
        add(fx, sp, 0.65, (k) => { sp.scale.setScalar(k < 0.12 ? 1.4 + k * 12 : 2.9); sp.material.opacity = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; });
        burst(fx, x, th, z, '#e01028', 18, 5.5, 0.6, 0.6); for (let k = 1; k < 5; k++) later(k * 260, () => { if (dst && !dst.dead) burst(fx, dst.rx, (dst.ry || 0) + 0.9, dst.rz, '#d01028', 4, 2, 0.4, 0.45); }); fx.shakeCam(0.3);
      });
      return true;
    case 'henker3':
      ghosts(fx, src, '#a01020', 60, at - 40, 60, { a: 0.7 }); trail(fx, src, 'w', { from: at - 130, to: at + 60, c: '#a80c1c', core: '#ffc0b0', keep: 0.22 });
      { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: '#180006', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, ty + 0.06, z); add(fx, m, at / 1000, (k) => { m.scale.setScalar(0.4 + k * 1.7); m.material.opacity = 0.2 + k * 0.4; }); }   // Schatten wächst über dem Opfer
      hit(() => { crack(fx, x, z, { r: 2.4, c: '#ff2a2a', life: 1.4 }); dust(fx, x, z, { r: 1.2, n: 11, sp: 7, c: '#b09090' }); shock(fx, x, z, '#d01828', 3, 2, 60); fx.debris(x, ty + 0.2, z, 8, 7); fx.shakeCam(0.9); });
      return true;
    case 'henker4':   // alles wird dunkel, ein Schnitt, Stille, dann Blut
      if (me) fx.screenFlash('#0a0004', 0.55, at + 120);
      if (dst) icon(fx, dst, TEX.excl(), { c: '#ff6a6a', size: 1.5, life: at / 1000 });
      trail(fx, src, 'w', { from: at - 60, to: at + 80, c: '#8a0010', core: '#ffffff', keep: 0.26 });
      hit(() => { cut(fx, x, th + 0.35, z, { ang: 0.1, len: 13, w: 0.75, c: '#ff1a2a', life: 0.5 }); fx.shakeCam(0.4); });
      later(at + 150, () => { burst(fx, x, th + 0.3, z, '#c00818', 40, 9, 0.8, 0.8, 1.6); bang(fx, x, th, z, { c: '#b00818', size: 3.6 }); ring(fx, x, z, '#ff2030', 0.4, d.splash || 3.4, 0.4); if (me) fx.screenFlash('#ff1020', 0.25, 200); snd(fx, 'crit', 1, x, z); fx.shakeCam(1.1); });
      return true;
    case 'henker5': {   // die eigene Klinge, zehnmal so groß
      ultCall('#ff3a2a'); rune(fx, x, z, '#ff3a2a', R, 1); if (me) fx.screenFlash('#200004', 0.35, at);
      const e = V(), gw = giantWeapon(fx, src, (at + 620) / 1000, (g, k, D) => { const t = D.t * 1000, p = now(), up = Math.min(1, t / 260), sw = Math.min(1, Math.max(0, (t - (at - 130)) / 130)), a = -0.35 * (1 - sw) + 1.5 * sw * sw, S = 8.5 * (0.2 + 0.8 * up) * (t > at + 350 ? Math.max(0.01, 1 - (t - at - 350) / 270) : 1); g.rotation.order = 'YXZ'; g.rotation.set(a, yaw, 0); e.set(p.x - Math.sin(yaw) * 0.6, y + 2.2 - sw * 1.6, p.z - Math.cos(yaw) * 0.6); g.position.copy(e); g.scale.setScalar(S); });
      if (!gw) later(at - 140, () => fistShot(fx, V(x, ty + 12, z), V(x, ty + 1, z), { c: '#ff2a1a', size: 4, ms: 140, stay: 0.4 }));
      later(80, () => flames(fx, s.x, y + 2, s.z, 16, 1, '#ff2a1a', 8));
      hit((p) => { crack(fx, p.x, p.z, { dir: yaw, len: 12, c: '#ff2a1a', life: 2.2 }); crack(fx, x, z, { r: R * 0.9, c: '#ff3a2a' }); for (let k = 1; k < 8; k++) later(k * 28, () => { const px = p.x + Math.sin(yaw) * k * 1.5, pz = p.z + Math.cos(yaw) * k * 1.5; flames(fx, px, H(fx, px, pz), pz, 5, 0.4, '#ff2a1a', 7); dust(fx, px, pz, { r: 0.7, n: 3, sp: 5, c: '#c0a0a0' }); }); cut(fx, x, th + 1.5, z, { ang: Math.PI / 2, len: 12, w: 1.4, c: '#ff2a1a', life: 0.5 }); around(fx, x, z, R, (m) => lift(m, 1.2, 520)); fx.debris(x, ty + 0.3, z, 22, 11); snd(fx, 'boom', 1, x, z); if (me) fx.screenFlash('#ffd0c0', 0.45, 240); fx.shakeCam(2.2); });
      return true;
    }

    // ================================================================ Klingentanz: Wirbelwind und fliegende Klingen
    case 'klingentanz1':
      trail(fx, src, 'w', { from: at - 60, to: at + 330, c: '#ffb020', core: '#fff8e0', keep: 0.22 });
      hit((p) => { crescent(fx, p.x, y + 0.95, p.z, { yaw: yaw + 1.6, tilt: 0.06, r: R, c: '#ffb83a', spin: 5.2, life: 0.4 }); ring(fx, p.x, p.z, '#ffd890', R * 0.6, R, 0.3); fx.shakeCam(0.25); });
      return true;
    case 'klingentanz2':
      for (let k = 0; k < 4; k++) later(k * 70, () => ring(fx, s.x, s.z, k % 2 ? '#ffffff' : '#ffe0a0', d.pull, 0.8, 0.3));
      swirl(fx, s.x, y + 0.5, s.z, { r: d.pull * 0.75, n: 16, speed: -12, c: '#fff2d0', life: 0.4 });
      later(at - 200, () => tornado(fx, src, { r: R * 0.8, h: 2.4, c: '#ffe8c0', life: 0.6, base: 1.2, speed: -14 }));
      trail(fx, src, 'w', { from: at - 60, to: at + 300, c: '#ffffff', core: '#ffe090', keep: 0.24 });
      hit((p) => { for (let k = 0; k < 3; k++) cut(fx, p.x + rnd(1.2), y + 0.7 + k * 0.35, p.z + rnd(1.2), { ang: [-0.25, 0.3, 0.02][k], len: R * 1.9, w: 0.4, c: '#ffd060', delay: k * 55, life: 0.3 }); fx.shakeCam(0.55); });
      return true;
    case 'klingentanz3': {   // die echte Waffe verlässt die Hand
      const av = src.avatar, W = av?.weapon, T2 = d.waveMs * d.waves / 1000 + 0.02, o = fwd(0.6, 1.15), far = V(s.x + Math.sin(yaw) * d.range, 0, s.z + Math.cos(yaw) * d.range);
      later(at, () => {
        const P = V(), step = (k) => { const u = Math.sin(Math.min(1, k) * Math.PI), h = k > 0.5 ? now() : s; return P.set(h.x + (far.x - h.x) * u, y + 1.15, h.z + (far.z - h.z) * u); };
        giantWeapon(fx, src, T2, (g, k, D) => { g.position.copy(step(k)); g.rotation.set(Math.PI / 2, 0, -D.t * 26, 'YXZ'); g.scale.setScalar(2.1); });
        if (W) { W.visible = false; later(T2 * 1000, () => { W.visible = true; }); }
        for (const f of [0, Math.PI]) ribbon(fx, (t) => { const p = step(t / T2).clone(), a = t * 26 + f; return [V(p.x + Math.sin(a) * 1.7, p.y, p.z + Math.cos(a) * 1.7), V(p.x + Math.sin(a) * 0.5, p.y, p.z + Math.cos(a) * 0.5)]; }, { life: T2, keep: 0.13, c: '#ffc040', core: '#ffffff' });
        void o;
      });
      later(at + T2 * 1000, () => { const p = now(); fx.particle({ map: TEX.star4(), tint: '#ffe9a0', x: p.x, y: y + 1.6, z: p.z, s: 0.8, s1: 3, life: 0.22 }); snd(fx, 'metal', 0.5, p.x, p.z); });
      return true;
    }
    case 'klingentanz4': {
      const len = d.waves * d.waveMs;
      trail(fx, src, 'w', { from: at - 80, to: at + len + 100, c: '#ffb020', core: '#fff8e0', keep: 0.2 });
      later(at - 40, () => tornado(fx, src, { r: R * 0.92, h: 2.9, c: '#ffdf9a', life: len / 1000 + 0.15, base: 0.75, speed: 13 }));
      for (let w = 0; w < d.waves; w++) later(at + w * d.waveMs, () => { if (src.dead) return; const p = now(); ring(fx, p.x, p.z, w % 2 ? '#ffffff' : '#ffc860', R * 0.5, R, 0.28); dust(fx, p.x, p.z, { r: 1.8, n: 4, sp: 6 }); if (w % 2) cut(fx, p.x + rnd(R * 0.5), y + 0.8 + rnd(0.4), p.z + rnd(R * 0.5), { ang: rnd(0.6), len: 3.6, w: 0.28, c: '#ffd870', life: 0.22 }); });
      return true;
    }
    case 'klingentanz5': {
      const len = d.waves * d.waveMs + 200;
      ultCall('#ffc860'); rune(fx, s.x, s.z, '#ffb03a', R, 1.4);
      trail(fx, src, 'w', { from: at - 40, to: at + len, c: '#ffc040', core: '#ffffff', keep: 0.2 });
      later(at - 150, () => { tornado(fx, src, { r: R * 0.95, h: 9.5, c: '#ffe0a0', life: len / 1000 + 0.2, base: 0.22, speed: 12 }); tornado(fx, src, { r: R * 0.55, h: 6, c: '#ffffff', life: len / 1000 + 0.1, base: 0.3, speed: 17 });
        for (let k = 0; k < (q < 0.5 ? 4 : 8); k++) giantWeapon(fx, src, len / 1000, (g, u, D) => { const p = now(), h = 0.12 + ((k * 0.37 + D.t * 0.22) % 0.8), a = k * 0.785 * 2 + D.t * (8 - h * 3), r = R * 0.95 * (0.22 + 0.78 * h ** 1.5); g.position.set(p.x + Math.sin(a) * r, y + 0.4 + h * 8, p.z + Math.cos(a) * r); g.rotation.set(1.35, a + 1.5, 0, 'YXZ'); g.scale.setScalar(1.9 * Math.min(1, D.t * 6, (1 - u) * 6)); }, '#ffd870'); });
      for (let w = 0; w < d.waves; w++) later(at + w * d.waveMs, () => { if (src.dead) return; const p = now(); ring(fx, p.x, p.z, '#ffffff', R, 1, 0.35); ring(fx, p.x, p.z, '#ffc860', 1, R, 0.4); dust(fx, p.x, p.z, { r: R * 0.6, n: 9, sp: 7 }); around(fx, p.x, p.z, R, (e) => lift(e, 0.8 + w * 0.15, 400)); snd(fx, 'swing', 1, p.x, p.z); fx.shakeCam(0.5); });
      later(at + len, () => { if (src.dead) return; const p = now(); for (let k = 0; k < 4; k++) cut(fx, p.x, y + 1.2, p.z, { ang: k * 0.785 + 0.2, len: R * 2.2, w: 0.7, c: '#ffc040', delay: k * 40 }); shock(fx, p.x, p.z, '#ffd890', R, 3, 60); fx.shakeCam(1.2); });
      return true;
    }

    // ================================================================ Kampfpriester: Licht
    case 'kampf1':
      trail(fx, src, 'w', { from: at - 70, to: at + 220, c: '#ffc83a', core: '#ffffff', keep: 0.2 });
      hit(() => { cut(fx, x, th + 0.3, z, { ang: Math.PI / 2, len: 4.4, w: 0.75, c: '#ffd050' }); cut(fx, x, th + 0.6, z, { ang: 0, len: 2.9, w: 0.75, c: '#ffd050', delay: 110 }); later(120, () => { fx.particle({ map: TEX.cross(), tint: '#fff0b0', x, y: th + 0.4, z, s: 1, s1: 3.2, life: 0.35 }); rise(fx, src.rx, y + 0.4, src.rz, TEX.plus(), { n: 4, r: 0.6, size: 0.4, vy: 1.8 }); }); fx.shakeCam(0.25); });
      return true;
    case 'kampf2':
      trail(fx, src, 'w', { from: at - 60, to: at + 520, c: '#ffd860', core: '#ffffff', keep: 0.3 });
      for (let k = 0; k < 8; k++) { const a0 = k * 0.785, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.cross(), color: '#ffe68a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); later(at - 60, () => add(fx, sp, 0.75, (u) => { const p = now(), a = a0 + u * 5, r = 0.6 + (R - 0.6) * Math.min(1, u * 1.6); sp.position.set(p.x + Math.cos(a) * r, y + 0.9, p.z + Math.sin(a) * r); sp.scale.setScalar(1.3 * (1 - u * 0.4)); sp.material.opacity = Math.min(1, (1 - u) * 3); })); }
      hit((p) => { rune(fx, p.x, p.z, '#ffe07a', R, 0.7); feathers(fx, p.x, y - 0.5, p.z, { n: 9, r: R * 0.6 }); fx.shakeCam(0.2); });
      return true;
    case 'kampf3':
      rune(fx, s.x, s.z, '#ffd860', 2.4, 1.2);
      later(540, () => { if (src.dead) return; const p = now(); beam(fx, p.x, p.z, { c: '#ffd860', w: 0.6, life: 0.7 }); wings(fx, src, { c: '#ffe07a', life: 1.1, size: 1.9 }); rise(fx, p.x, y, p.z, TEX.star4(), { n: 14, r: 1, size: 0.55, vy: 4, life: 0.6, normal: false, c: '#ffe07a', delay: 10 }); ring(fx, p.x, p.z, '#ffe07a', 0.4, 3, 0.4); });
      return true;
    case 'kampf4': {   // Lichthammer, groß wie ein Haus, schwingt mit
      const g = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#ffd45a', emissive: '#ffb020', emissiveIntensity: 0.75, transparent: true }), pale = new THREE.MeshLambertMaterial({ color: '#fff6d8', emissive: '#ffe9a0', emissiveIntensity: 0.6, transparent: true });
      const put = (geo, m, py, sx = 1) => { const o = new THREE.Mesh(geo, m); o.position.y = py; o.scale.x = sx; g.add(o); };
      put(new THREE.BoxGeometry(1.5, 1.3, 2.7), gold, 4); for (const o of [-1.45, 1.45]) { const e = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 0.35), pale); e.position.set(0, 4, o); g.add(e); } put(new THREE.CylinderGeometry(0.13, 0.16, 3.6, 10), pale, 1.8);
      g.rotation.order = 'YXZ';
      add(fx, g, (at + 420) / 1000, (k, dt, D) => { const t = D.t * 1000, p = now(), sw = Math.min(1, Math.max(0, (t - (at - 150)) / 150)), a = Math.min(1, t / 160) * (t > at + 160 ? Math.max(0, 1 - (t - at - 160) / 260) : 1); g.rotation.set(-0.75 + sw * sw * 2.2, yaw, 0); g.position.set(p.x - Math.sin(yaw) * 0.7, y + 1.4 - sw * 0.7, p.z - Math.cos(yaw) * 0.7); g.scale.setScalar(0.35 + 0.65 * Math.min(1, t / 200)); gold.opacity = pale.opacity = a; });
      hit(() => { crack(fx, x, z, { r: 2.4, c: '#ffd860', life: 1.4 }); for (let k = 0; k < 4; k++) { const a = yaw + k * Math.PI / 2; for (let j = 1; j < 4; j++) later(j * 45, () => beam(fx, x + Math.sin(a) * j * 0.95, z + Math.cos(a) * j * 0.95, { c: '#ffe07a', w: 0.22, h: 5, life: 0.4 })); } shock(fx, x, z, '#ffe07a', d.splash || 3, 3, 60); lift(dst, 0.7, 380); if (dst) orbit(fx, dst, TEX.star4(), { n: 4, r: 0.6, life: d.stun || 1, size: 0.4 }); snd(fx, 'holy', 0.8, x, z); fx.shakeCam(1.1); });
      return true;
    }
    case 'kampf5': {
      const dur = d.buff?.dur || 12;
      ultCall('#ffe07a'); rune(fx, s.x, s.z, '#ffe07a', 4, 1.4); beam(fx, s.x, s.z, { c: '#ffe07a', w: 1.6, life: 1.4 });
      later(450, () => { wings(fx, src, { c: '#fff0a0', life: dur - 0.4, size: 2.7 }); feathers(fx, s.x, y + 1, s.z, { n: 24, r: 3 }); shock(fx, s.x, s.z, '#ffe07a', 5, 4, 80);
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 36), glowMat('#ffe88a')); add(fx, h, dur - 0.4, (k, dt, D) => { const av = src.avatar?.bones.mixamorigHead; if (av) av.getWorldPosition(h.position); else h.position.copy(now()); h.position.y += 0.85 + Math.sin(D.t * 3) * 0.04; h.rotation.x = Math.PI / 2 - 0.15; h.material.opacity = src.dead ? 0 : Math.min(1, D.t * 4, (1 - k) * dur); }); });
      rise(fx, s.x, y, s.z, TEX.cross(), { n: 12, r: 1.8, size: 0.7, vy: 3, normal: false, c: '#ffe68a', delay: 60 }); snd(fx, 'holy', 1, s.x, s.z); fx.shakeCam(0.6);
      return true;
    }
  }
  return false;
}
