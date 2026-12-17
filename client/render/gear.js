// Ausrüstung der 3D-Figur: Frisuren, Hüte, Rüstungen, Stiefel, Armschienen, Waffen, Schild.
// Alles aus Grundformen im Toon-Look. Maße in Modell-Metern in der Ruhepose (Figur blickt nach +Z).
// Teile für den Kopf hängen am Kopf-Knochen und werden mit ihm (Chibi-Kopf ×1,45) skaliert.
import * as THREE from 'three';
import { part, geo, shadeHex } from './toon.js';

export const HC = new THREE.Vector3(0, 1.7, -0.012);   // Kopfmitte
export const HR = 0.218;                                // Kopfradius
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = '#f2c94c', SILVER = '#dfe6ee', DARK = '#241c2c';

// ------------------------------------------------------------------ Grundformen
function spike(color, p, dir, len, r, o) {
  const g = geo('cone' + r.toFixed(3) + len.toFixed(3), () => new THREE.ConeGeometry(r, len, 8, 1));
  const m = part(g, color, o);
  const d = dir.clone().normalize();
  m.quaternion.setFromUnitVectors(UP, d);
  m.position.copy(p).addScaledVector(d, len * 0.5);
  return m;
}
function sphere(color, p, r, sx = 1, sy = 1, sz = 1, o) {
  const m = part(geo('sph' + r.toFixed(3), () => new THREE.SphereGeometry(r, 18, 12)), color, o);
  m.position.copy(p); m.scale.set(sx, sy, sz);
  return m;
}
function box(color, w, h, d, p, o) {
  const m = part(geo(`box${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), color, o);
  m.position.copy(p);
  return m;
}
function onHead(theta, phi, k = 1) {
  // theta: 0 = Scheitel, PI/2 = Äquator; phi: 0 = vorne (+Z), PI/2 = links (+X)
  return V(Math.sin(theta) * Math.sin(phi) * HR * k, Math.cos(theta) * HR * k, Math.sin(theta) * Math.cos(phi) * HR * k).add(HC);
}
// Teil so drehen, dass seine lokale +Y-Achse in Richtung dir zeigt
function aim(m, dir) { m.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); return m; }
// Zylinder von a nach b
function rod(color, a, b, r0, r1 = r0, o) {
  const len = a.distanceTo(b);
  const g = geo(`rod${r0}|${r1}|${len.toFixed(3)}`, () => new THREE.CylinderGeometry(r1, r0, len, 12));
  const m = part(g, color, o);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  return aim(m, b.clone().sub(a));
}

// ------------------------------------------------------------------ Anime-Strähne
// Flache, gebogene, spitz zulaufende Strähne. Wurzel im Nullpunkt, wächst nach -Y,
// biegt sich nach +Z (curl) und seitlich nach +X (side). Breite entlang X, Dicke entlang Z.
function lockGeo(len, w, th, curl, side) {
  const key = `lock${len.toFixed(3)}|${w.toFixed(3)}|${th.toFixed(3)}|${curl.toFixed(2)}|${side.toFixed(2)}`;
  return geo(key, () => {
    const SEG = 12, RAD = 10;
    const pos = [], idx = [];
    const P = (s) => V(side * len * s * s, -len * s, curl * len * s * s);
    const T = (s) => V(2 * side * len * s, -len, 2 * curl * len * s).normalize();
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG;
      const c = P(s), t = T(s);
      let n = V(1, 0, 0); n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();
      const b = t.clone().cross(n).normalize();
      const k = Math.pow(1 - s, 0.85) * (1 + Math.sin(s * Math.PI) * 0.15);
      for (let j = 0; j < RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        const p = c.clone().addScaledVector(n, Math.cos(a) * w * k).addScaledVector(b, Math.sin(a) * th * k);
        pos.push(p.x, p.y, p.z);
      }
    }
    pos.push(0, 0.002, 0);
    const top = (SEG + 1) * RAD;
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
      const a = i * RAD + j, b2 = i * RAD + (j + 1) % RAD, c = a + RAD, d = b2 + RAD;
      idx.push(a, c, b2, b2, c, d);
    }
    for (let j = 0; j < RAD; j++) idx.push(top, j, (j + 1) % RAD);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}
// Strähne an root, wächst Richtung dir, Biegung zur Seite out
function lock(color, root, dir, out, len, w, th = w * 0.4, curl = 0.25, side = 0, o) {
  const m = part(lockGeo(len, w, th, curl, side), color, { ow: 0.006, ...o });
  const y = dir.clone().normalize().negate();
  const z = out.clone().sub(y.clone().multiplyScalar(out.dot(y))).normalize();
  const x = y.clone().cross(z).normalize();
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.position.copy(root);
  return m;
}
const outward = (p) => p.clone().sub(HC).normalize();

// ------------------------------------------------------------------ Frisuren
// zone: cap (Schädelhaube), top (ragt nach oben), bang (Pony), side (seitlich), back (hinten)
export const HAIR_STYLES_3D = ['Rebell', 'Bob', 'Lang', 'Zöpfe', 'Zopf', 'Wild'];

const Z = (m, zone) => { m.userData.zone = zone; return m; };

function hairCap(c, k = 1.07, len = 0.62, tilt = -0.5) {
  const g = geo('hcap' + k + len, () => new THREE.SphereGeometry(HR * k, 32, 18, 0, Math.PI * 2, 0, Math.PI * len));
  const m = part(g, c, { double: true, ow: 0.006 });
  m.position.copy(HC);
  m.rotation.x = tilt;          // Stirn frei, hinten tiefer
  return Z(m, 'cap');
}
// Pony: breite Strähnen fallen über den Haaransatz bis kurz über die Augen
function bangs(c, dark, n, len, spread, w, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : i / (n - 1) - 0.5;
    const phi = f * spread;
    const root = onHead(o.th ?? 0.72, phi, 1.1);
    const ow = outward(root);
    const dir = V(0, -1, 0).addScaledVector(ow, 0.42).add(V(f * (o.part || 0), 0, 0));
    const jag = o.jag ? ((i * 7) % 3 - 1) * o.jag : 0;
    const l = len * (1 - Math.abs(f) * (o.taper ?? 0.2)) + jag;
    out.push(Z(lock(i % 2 && o.alt ? dark : c, root, dir, ow, l, w, w * 0.42, o.curl ?? -0.05, -Math.sign(f) * (o.flare ?? 0.08)), 'bang'));
  }
  return out;
}
// Seitliche Strähnen vor den Ohren, rahmen das Gesicht
function sideLocks(c, len, w, curl = -0.15, th = 1.05) {
  return [1, -1].map((s) => {
    const root = onHead(th, s * 1.15, 1.08);
    const ow = outward(root);
    return Z(lock(c, root, V(0, -1, 0.12).addScaledVector(ow, 0.45), ow, len, w, w * 0.45, curl, 0), 'side');
  });
}
// Vorhang aus Strähnen rund um Seiten und Hinterkopf
function curtain(c, dark, n, len, w, o = {}) {
  const out = [];
  const a0 = o.from ?? 1.25, a1 = Math.PI * 2 - a0;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const phi = a0 + (a1 - a0) * t;
    const root = onHead(o.th ?? 0.95, phi, 1.08);
    const back = Math.cos(phi) < -0.2;
    const l = len * (back ? o.backMul ?? 1 : 1) * (1 + ((i * 11) % 3 - 1) * 0.06);
    const ow = outward(root);
    const dir = V(0, -1, 0).addScaledVector(ow, o.spread ?? 0.55);
    out.push(Z(lock(i % 2 ? dark : c, root, dir, ow, l, w, w * 0.42, o.curl ?? -0.3, 0), back ? 'back' : 'side'));
  }
  return out;
}
// Strähnen vom Wirbel über den Oberkopf (gibt der Haube Struktur)
function crownLocks(c, dark, n = 9, o = {}) {
  const out = [];
  const whorl = onHead(o.wt ?? 0.25, o.wp ?? Math.PI, 1.06);
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2;
    const target = onHead(0.95, phi, 1.09);
    const dir = target.clone().sub(whorl);
    const len = dir.length() * 1.05;
    out.push(Z(lock(i % 2 ? dark : c, whorl, dir, outward(whorl).add(dir.clone().normalize().multiplyScalar(0.2)), len, o.w ?? 0.1, 0.025, -0.55, 0), 'top'));
  }
  return out;
}
// große, nach hinten gestrichene Stacheln
function sweep(c, dark, list) {
  return list.map(([th, ph, len, w, up], i) => {
    const root = onHead(th, ph, 1.0);
    const o = outward(root);
    const dir = V(Math.sin(ph) * 0.5, up, -1).add(o.clone().multiplyScalar(0.4)).normalize();
    return Z(lock(i % 3 === 2 ? dark : c, root, dir, V(0, 1, 0).add(o.clone().multiplyScalar(0.5)), len, w, w * 0.55, 0.35, 0), 'top');
  });
}

export function buildHair(hs, c, cover = 'none') {
  const dark = shadeHex(c, -0.18);
  const out = [];
  switch (hs) {
    case 0: { // Rebell: nach hinten gestrichene Stacheln, zackiger Pony
      out.push(hairCap(c));
      out.push(...sweep(c, dark, [[0.35, 0, 0.3, 0.1, 0.55], [0.45, 0.6, 0.3, 0.09, 0.35], [0.45, -0.6, 0.3, 0.09, 0.35], [0.65, 1.3, 0.26, 0.085, 0.1], [0.65, -1.3, 0.26, 0.085, 0.1],
        [0.2, 2.2, 0.3, 0.09, 0.4], [0.2, -2.2, 0.3, 0.09, 0.4], [0.5, 2.6, 0.28, 0.09, 0.05], [0.5, -2.6, 0.28, 0.09, 0.05], [0.8, Math.PI, 0.26, 0.1, -0.35], [0.3, Math.PI, 0.3, 0.1, 0.3]]));
      out.push(...bangs(c, dark, 7, 0.23, 2.1, 0.085, { jag: 0.04, flare: 0.22, curl: -0.05, alt: true }));
      out.push(...sideLocks(c, 0.2, 0.05, -0.2));
      out.push(...curtain(dark, dark, 6, 0.15, 0.08, { from: 2.1, th: 1.05, curl: 0.1, spread: 0.6 }));
      break;
    }
    case 1: { // Bob: gerader Pony, kinnlang, Spitzen nach innen
      out.push(hairCap(c, 1.08), ...crownLocks(c, dark, 10));
      out.push(...bangs(c, dark, 9, 0.21, 2.4, 0.075, { flare: 0.02, curl: -0.1, taper: 0.05, alt: true }));
      out.push(...curtain(c, dark, 13, 0.27, 0.09, { from: 1.05, th: 0.85, curl: -0.55, spread: 0.6 }));
      break;
    }
    case 2: { // Lang: offen über den Rücken, lange Strähnen rahmen das Gesicht
      out.push(hairCap(c, 1.08), ...crownLocks(c, dark, 10, { wp: 0.4, wt: 0.3 }));
      out.push(...bangs(c, dark, 7, 0.23, 2.2, 0.085, { flare: 0.14, curl: -0.08, alt: true, jag: 0.02 }));
      out.push(...sideLocks(c, 0.42, 0.06, -0.05));
      out.push(...curtain(c, dark, 12, 0.5, 0.13, { from: 1.4, th: 0.85, curl: -0.42, spread: 0.6, backMul: 1.1 }));
      break;
    }
    case 3: { // Zöpfe: zwei lange Zöpfe mit Schleifen
      out.push(hairCap(c, 1.08), ...crownLocks(c, dark, 10));
      out.push(...bangs(c, dark, 7, 0.21, 2.2, 0.08, { flare: 0.1, alt: true }), ...sideLocks(c, 0.22, 0.055));
      out.push(...curtain(c, dark, 6, 0.13, 0.08, { from: 2.2, th: 1.0, spread: 0.6 }));
      for (const s of [1, -1]) {
        const root = onHead(1.0, s * 2.05, 1.12);
        out.push(Z(lock(c, root, V(s * 0.55, -0.35, -0.3), V(0, -1, 0), 0.6, 0.11, 0.08, 0.75, 0), 'side'));
        out.push(Z(lock(dark, root.clone().add(V(s * 0.01, -0.01, -0.03)), V(s * 0.6, -0.25, -0.4), V(0, -1, 0), 0.5, 0.075, 0.055, 0.85, 0), 'side'));
        const bow = new THREE.Group();
        bow.position.copy(root);
        for (const k of [1, -1]) { const w = sphere('#e0245e', V(k * 0.05, 0, 0), 0.045, 1.4, 0.8, 0.45); w.rotation.z = k * 0.45; bow.add(w); }
        bow.add(sphere('#ff6a8a', V(0, 0, 0), 0.025));
        bow.lookAt(bow.position.clone().add(V(s, 0.3, -0.2)));
        out.push(Z(bow, 'side'));
      }
      break;
    }
    case 4: { // Zopf: hoher Pferdeschwanz
      out.push(hairCap(c, 1.08), ...crownLocks(c, dark, 9, { wt: 0.5 }));
      out.push(...bangs(c, dark, 7, 0.22, 2.1, 0.085, { flare: 0.2, curl: -0.08, alt: true, jag: 0.025 }), ...sideLocks(c, 0.26, 0.055));
      out.push(...curtain(c, dark, 6, 0.12, 0.08, { from: 2.2, th: 1.0, spread: 0.6 }));
      const root = cover === 'full' ? onHead(1.15, Math.PI, 1.06) : onHead(0.55, Math.PI, 1.06);   // unter Hüten tief gebunden
      out.push(Z(lock(c, root, V(0, -0.25, -1), V(0, -1, 0.2), 0.55, 0.12, 0.11, 0.9, 0), 'back'));
      out.push(Z(lock(dark, root.clone().add(V(0.04, -0.01, 0)), V(0.12, -0.3, -1), V(0.1, -1, 0.2), 0.46, 0.08, 0.07, 1.0, 0.04), 'back'));
      out.push(Z(lock(dark, root.clone().add(V(-0.04, -0.01, 0)), V(-0.12, -0.3, -1), V(-0.1, -1, 0.2), 0.44, 0.08, 0.07, 1.0, -0.04), 'back'));
      const tie = part(geo('ponytie', () => new THREE.TorusGeometry(0.05, 0.02, 8, 16)), '#2b2b3a');
      tie.position.copy(root).add(V(0, 0.005, -0.03)); tie.rotation.x = 1.3;
      out.push(Z(tie, 'back'));
      break;
    }
    case 5: { // Wild: zerzauste Lagen in alle Richtungen
      out.push(hairCap(c, 1.08));
      for (let i = 0; i < 16; i++) {
        const th = 0.25 + (i % 4) * 0.25, ph = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
        if (Math.cos(ph) > 0.5 && th > 0.5) continue;
        const root = onHead(th, ph, 1.02);
        const o = outward(root);
        out.push(Z(lock(i % 3 ? c : dark, root, o.clone().add(V(0, -1.3, -0.3)), o, 0.15 + (i % 3) * 0.03, 0.085, 0.04, 0.3, (i % 2 ? 1 : -1) * 0.12), th < 0.55 ? 'top' : Math.cos(ph) < 0 ? 'back' : 'side'));
      }
      out.push(...bangs(c, dark, 7, 0.22, 2.2, 0.085, { flare: 0.32, curl: -0.1, jag: 0.04, alt: true }));
      out.push(...sideLocks(c, 0.2, 0.055, 0.25));
      break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ Hüte
// Wie viel Haar der Hut verdeckt: full = alles oben weg, top = nur Stacheln weg, none = Haar bleibt
export function hatCover(H) {
  if (!H) return 'none';
  if (['helm', 'beanie', 'wizard', 'mushroom', 'cap', 'straw', 'feather'].includes(H.h)) return 'full';
  if (['crown', 'bonecrown'].includes(H.h)) return 'top';
  return 'none';
}

export function buildHat(H) {
  if (!H) return [];
  const c = H.c, c2 = H.c2 || '#ffffff';
  const top = HC.y + HR;
  const out = [];
  const cap = (k, len, col, tilt = -0.3) => { const m = part(geo('hatcap' + k + len, () => new THREE.SphereGeometry(HR * k, 32, 16, 0, Math.PI * 2, 0, Math.PI * len)), col, { double: true }); m.position.copy(HC); m.rotation.x = tilt; return m; };
  const disk = (r, h, col, y, z = HC.z, seg = 32) => { const m = part(geo('disk' + r + h + seg, () => new THREE.CylinderGeometry(r, r, h, seg)), col); m.position.set(0, y, z); return m; };
  const band = (r, t, col, y, rx = Math.PI / 2 - 0.3) => { const m = part(geo('band' + r + t, () => new THREE.TorusGeometry(r, t, 8, 36)), col); m.position.set(0, y, HC.z); m.rotation.x = rx; return m; };
  const gem = (col, p, r = 0.03) => sphere(col, p, r, 1, 1.3, 0.6, { emissive: col });
  switch (H.h) {
    case 'beanie': out.push(cap(1.2, 0.5, c), band(HR * 1.16, 0.04, shadeHex(c, -0.25), HC.y + 0.05), sphere(c2, V(0, top + 0.07, HC.z - 0.04), 0.075)); break;
    case 'straw': { const b = disk(0.44, 0.022, c, HC.y + 0.1); b.rotation.x = -0.15; out.push(b, disk(0.25, 0.17, c, HC.y + 0.19), disk(0.255, 0.05, c2, HC.y + 0.13)); break; }
    case 'cap': { out.push(cap(1.18, 0.46, c)); const v = part(geo('visor', () => new THREE.CylinderGeometry(0.18, 0.18, 0.02, 24, 1, false, -Math.PI / 2, Math.PI)), shadeHex(c, -0.25)); v.position.set(0, HC.y + 0.07, HC.z + 0.18); v.rotation.x = 0.15; out.push(v, sphere(c2, V(0, top + 0.03, HC.z - 0.05), 0.03)); break; }
    case 'helm': { // Ritterhelm mit Kamm und Wangenschutz
      out.push(cap(1.22, 0.52, c, -0.22), band(HR * 1.2, 0.03, GOLD, HC.y + 0.02));
      // Helmbusch als Strähnen nach hinten, Visier-Spitze vorn, Hörner seitlich
      for (let k = 0; k < 5; k++) out.push(lock(c2, V(0, top + 0.02, HC.z + 0.06 - k * 0.05), V(0, 0.5 - k * 0.15, -1), V(0, 1, 0), 0.2 + k * 0.02, 0.04, 0.03, 0.6, 0));
      out.push(spike(c, V(0, HC.y + 0.12, HC.z + HR * 1.18), V(0, -0.4, 1), 0.07, 0.03));
      for (const s of [1, -1]) out.push(lock(SILVER, V(s * HR * 1.05, HC.y + 0.12, HC.z), V(s, 0.4, -0.3), V(0, 1, 0), 0.16, 0.035, 0.03, 0.8, 0));
      break;
    }
    case 'wizard': { // großer, geknickter Zauberhut
      const b = disk(0.42, 0.022, shadeHex(c, -0.15), HC.y + 0.12); b.rotation.x = -0.18;
      const cone1 = part(geo('wiz1', () => new THREE.CylinderGeometry(0.12, 0.23, 0.36, 24)), c); cone1.position.set(0, HC.y + 0.31, HC.z - 0.04); cone1.rotation.x = -0.2;
      const cone2 = part(geo('wiz2', () => new THREE.ConeGeometry(0.12, 0.34, 20)), c); cone2.position.set(0, HC.y + 0.58, HC.z - 0.18); cone2.rotation.x = -0.9;
      out.push(b, cone1, cone2, disk(0.232, 0.06, c2, HC.y + 0.16), gem(c2, V(0, HC.y + 0.17, HC.z + 0.23), 0.035));
      break;
    }
    case 'feather': { const b = disk(0.32, 0.022, shadeHex(c, -0.15), HC.y + 0.12); b.rotation.x = -0.15; out.push(b, disk(0.25, 0.15, c, HC.y + 0.2)); out.push(lock(c2, V(0.13, HC.y + 0.22, HC.z - 0.05), V(0.2, 1, -0.9), V(0.5, 0, 0), 0.42, 0.05, 0.012, 0.5, 0)); break; }
    case 'circlet': out.push(band(HR * 1.1, 0.014, c, HC.y + 0.11, Math.PI / 2 - 0.38), gem(c2, V(0, HC.y + 0.15, HC.z + HR * 1.08), 0.032)); for (const s of [1, -1]) out.push(lock(c, V(s * 0.06, HC.y + 0.16, HC.z + HR * 1.02), V(s, 0.6, 0), V(0, 0, 1), 0.08, 0.015, 0.008, -0.4, 0)); break;
    case 'flower': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(sphere(i % 2 ? c : '#ffffff', V(Math.sin(a) * HR * 1.12, HC.y + 0.12 - Math.cos(a) * 0.05, HC.z + Math.cos(a) * HR * 1.12), 0.042, 1, 0.6, 1)); } break;
    case 'bunny': for (const s of [1, -1]) { const e = lock(c, V(s * 0.09, top + 0.0, HC.z - 0.02), V(s * 0.15, 1, -0.1), V(0, 0, 1), 0.32, 0.055, 0.03, -0.2, 0); out.push(e, lock(c2, V(s * 0.09, top + 0.03, HC.z - 0.0), V(s * 0.15, 1, -0.1), V(0, 0, 1), 0.25, 0.03, 0.035, -0.2, 0, { outline: false })); } break;
    case 'cat': for (const s of [1, -1]) { out.push(spike(c, onHead(0.5, s * 0.85, 1.05), V(s * 0.45, 1, 0), 0.16, 0.075), spike(c2, onHead(0.5, s * 0.85, 1.08), V(s * 0.45, 1, 0.1), 0.1, 0.04, { outline: false })); } break;
    case 'mushroom': { out.push(cap(1.55, 0.48, c, -0.15)); for (const [th, ph] of [[0.2, 0], [0.5, 1], [0.5, -1], [0.55, 2.4], [0.55, -2.4], [0.35, Math.PI]]) out.push(sphere(c2, onHead(th, ph, 1.53), 0.045, 1, 0.5, 1)); break; }
    case 'crown': case 'bonecrown': {
      const bone = H.h === 'bonecrown';
      const y0 = top + 0.04;
      const r = part(geo('crownring', () => new THREE.CylinderGeometry(0.16, 0.15, 0.08, 24, 1, true)), c, { double: true });
      r.position.set(0, y0, HC.z - 0.03); r.rotation.x = -0.15; out.push(r);
      const n = bone ? 7 : 5;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push(spike(c, V(Math.sin(a) * 0.15, y0 + 0.03, HC.z - 0.03 + Math.cos(a) * 0.15), V(Math.sin(a) * (bone ? 0.25 : 0.05), 1, Math.cos(a) * (bone ? 0.25 : 0.05)), bone ? 0.16 : 0.1, 0.03)); }
      out.push(gem(c2, V(0, y0, HC.z + 0.155), 0.03));
      break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ Rüstungen
// Rumpf als Drehkörper: [Höhe, Radius], hinten etwas flacher
function lathe(key, profile, col, zScale = 0.82, zOff = -0.01, o = {}) {
  const g = geo('lathe' + key, () => new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(r, y)), 28));
  const m = part(g, col, { double: true, ...o });
  m.scale.set(1, 1, zScale);
  m.position.z = zOff;
  return m;
}
const TORSO = [[0.98, 0.172], [1.06, 0.155], [1.15, 0.155], [1.25, 0.178], [1.33, 0.182], [1.39, 0.15], [1.44, 0.08]];
const trim = (col, y, r, t = 0.012, zs = 0.84) => { const m = part(geo(`trim${r}|${t}`, () => new THREE.TorusGeometry(r, t, 6, 32)), col, { ow: 0.004 }); m.rotation.x = Math.PI / 2; m.scale.set(1, zs, 1); m.position.set(0, y, -0.01); return m; };
const belt = (col, buckle, y = 0.99, r = 0.176) => [trim(col, y, r, 0.026), box(buckle, 0.07, 0.06, 0.02, V(0, y, r * 0.84 + 0.02)), box(shadeHex(buckle, -0.3), 0.035, 0.03, 0.02, V(0, y, r * 0.84 + 0.03), { outline: false })];
// Rock/Schöße: offener Kegelstumpf, optional vorne geschlitzt
function skirt(key, y0, y1, r0, r1, col, open = 0) {
  // open: Schlitz vorne (Bogenmaß), damit die Beine beim Laufen frei bleiben
  const g = geo('skirt' + key + open, () => new THREE.CylinderGeometry(r0, r1, y0 - y1, 28, 1, true, open / 2, Math.PI * 2 - open));
  const m = part(g, col, { double: true });
  m.position.set(0, (y0 + y1) / 2, -0.01); m.scale.z = 0.86;
  return m;
}
// Schulterpanzer, optional mit Stacheln und Lagen
function pauldron(s, col, size, o = {}) {
  const g = new THREE.Group();
  const base = V(s * 0.2, 1.37, -0.035);
  const layers = o.layers || 1;
  for (let i = 0; i < layers; i++) {
    const m = part(geo('pauld', () => new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), i ? shadeHex(col, -0.12 * i) : col, { double: true, ow: 0.006 });
    m.scale.set(size * (1 - i * 0.12), size * 0.75, size * 1.05);
    m.position.copy(base).add(V(s * i * 0.035, -i * 0.05, 0));
    m.rotation.z = -s * (0.35 + i * 0.25);
    g.add(m);
  }
  if (o.trim) { const t = part(geo('pauld', () => new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), o.trim, { double: true, ow: 0.005 }); t.scale.set(size * 1.06, size * 0.7, size * 1.1); t.position.copy(base).add(V(0, -0.012, 0)); t.rotation.z = -s * 0.35; g.add(t); }
  if (o.spikes) for (let k = 0; k < o.spikes; k++) {
    const a = -0.6 + (k / Math.max(1, o.spikes - 1)) * 1.2;
    g.add(spike(o.spikeCol || SILVER, base.clone().add(V(s * size * 0.3, size * 0.55, a * size * 0.6)), V(s * 0.8, 1, a * 0.4), size * 0.9, size * 0.18));
  }
  if (o.gem) g.add(sphere(o.gem, base.clone().add(V(s * size * 0.75, size * 0.15, size * 0.35)), size * 0.18, 1, 1, 0.6, { emissive: o.gem }));
  return g;
}
// Hoher Kragen (öffnet sich nach oben)
function collar(col, h = 0.12, flare = 0.05, o = {}) {
  const g = geo(`collar${h}|${flare}|${o.open || 0}`, () => new THREE.CylinderGeometry(0.11 + flare, 0.1, h, 24, 1, true, o.open ? Math.PI * 0.35 : 0, o.open ? Math.PI * 1.3 : Math.PI * 2));
  const m = part(g, col, { double: true, ow: 0.005 });
  m.position.set(0, 1.42 + h / 2, -0.025);
  return m;
}
// Umhang mit gezacktem Saum
function cape(col, inner, len = 1.0, flare = 0.34) {
  const g = geo(`cape${len}|${flare}`, () => {
    const c = new THREE.CylinderGeometry(0.2, flare, len, 20, 6, true, Math.PI * 0.6, Math.PI * 0.8);
    const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -len / 2 + 0.001) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + (Math.abs(Math.sin(a * 6)) * 0.09)); }
    c.computeVertexNormals();
    return c;
  });
  const m = part(g, col, { double: true, ow: 0.006 });
  m.position.set(0, 1.4 - len / 2, -0.075);
  return m;
}
// Armschiene: an LeftForeArm/RightForeArm (Modellraum, Ruhepose)
function bracer(s, col, trimCol, big) {
  const g = new THREE.Group();
  const a = V(s * 0.33, 1.09, -0.035), b = V(s * 0.43, 0.985, -0.005);
  g.add(rod(col, a, b, big ? 0.07 : 0.062, big ? 0.06 : 0.054));
  if (trimCol) { g.add(rod(trimCol, a.clone().lerp(b, -0.05), a.clone().lerp(b, 0.12), big ? 0.074 : 0.065)); g.add(rod(trimCol, a.clone().lerp(b, 0.88), a.clone().lerp(b, 1.03), big ? 0.064 : 0.058)); }
  if (big) g.add(spike(trimCol || SILVER, a.clone().lerp(b, 0.4).add(V(s * 0.05, 0.04, -0.03)), V(s * 0.6, 0.6, -0.6), 0.1, 0.025));
  return g;
}
// weiter Glockenärmel am Unterarm
function bellSleeve(s, col, trimCol) {
  const a = V(s * 0.3, 1.12, -0.04), b = V(s * 0.45, 0.96, 0.0);
  const g = new THREE.Group();
  const len = a.distanceTo(b);
  const m = part(geo('bell' + len.toFixed(3), () => new THREE.CylinderGeometry(0.12, 0.07, len, 18, 1, true)), col, { double: true, ow: 0.005 });
  m.position.copy(a).add(b).multiplyScalar(0.5);
  aim(m, b.clone().sub(a).negate());
  g.add(m);
  const t = part(geo('belltrim', () => new THREE.TorusGeometry(0.12, 0.01, 6, 24)), trimCol, { ow: 0.003 });
  t.position.copy(b).add(b.clone().sub(a).normalize().multiplyScalar(-0.005));
  t.quaternion.setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize());
  g.add(t);
  return g;
}
// Stiefel: Schaft an LeftLeg/RightLeg, Fuß an LeftFoot/RightFoot
export function buildBoots(F, cls) {
  const out = { LeftLeg: [], RightLeg: [], LeftFoot: [], RightFoot: [] };
  if (!F) return out;
  const c = F.c || '#5a3a24', c2 = F.c2 || shadeHex(c, 0.25);
  const heavy = cls === 'krieger';
  for (const s of [1, -1]) {
    const k = s > 0 ? 'Left' : 'Right';
    const knee = V(s * 0.148, 0.5, 0.0), ankle = V(s * 0.198, 0.13, -0.04);
    out[k + 'Leg'].push(rod(c, knee, ankle, heavy ? 0.105 : 0.098, 0.088));
    out[k + 'Leg'].push(rod(c2, knee.clone().add(V(0, 0.015, 0)), knee.clone().add(V(0, -0.025, 0)), heavy ? 0.115 : 0.104));
    if (heavy) out[k + 'Leg'].push(sphere(SILVER, V(s * 0.15, 0.53, 0.06), 0.055, 1, 1, 0.7));
    const foot = sphere(c, V(s * 0.205, 0.065, 0.05), 0.1, 0.85, 0.72, 1.75);
    out[k + 'Foot'].push(foot);
    out[k + 'Foot'].push(box(shadeHex(c, -0.4), 0.15, 0.02, 0.3, V(s * 0.205, 0.01, 0.06), { ow: 0.004 }));
  }
  return out;
}

export function buildArmor(B, out, cls) {
  // out: { Spine1, Spine2, Hips, LeftArm, RightArm, LeftForeArm, RightForeArm }
  if (!B) return;
  const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
  const acc = B.t || (['plate', 'vestment', 'robe'].includes(B.s) ? GOLD : shadeHex(c2, -0.15));
  const S1 = out.Spine1, S2 = out.Spine2, H = out.Hips;
  switch (B.s) {
    case 'shirt': {   // Vagabund: Tunika, Strickgürtel, langer Schal
      S1.push(lathe('tunic', TORSO.slice(0, 6), c));
      S1.push(...belt('#6b4226', '#c9a46a'));
      H.push(skirt('tunic', 1.0, 0.76, 0.178, 0.22, c, 0.5));
      const scarf = B.scarf || '#c0392b';
      S2.push(part(geo('scarfring', () => new THREE.TorusGeometry(0.115, 0.04, 8, 20)), scarf, { ow: 0.005 }));
      S2[S2.length - 1].position.set(0, 1.42, -0.02); S2[S2.length - 1].rotation.x = Math.PI / 2 + 0.15;
      out.scarf = lock(scarf, V(0.06, 1.41, -0.12), V(0.25, -0.2, -1), V(0, -1, 0), 0.45, 0.06, 0.014, 0.9, 0.15);
      S2.push(out.scarf);
      break;
    }
    case 'vest': {   // Lederweste mit Kreuzgurt und einer Schulterplatte
      S1.push(lathe('vest', TORSO.slice(0, 6), c), ...belt(shadeHex(c, -0.35), '#c9a46a'));
      const strap = box(shadeHex(c, -0.4), 0.035, 0.5, 0.02, V(0, 1.2, 0.155)); strap.rotation.z = 0.7; S1.push(strap);
      out.LeftArm.push(pauldron(1, shadeHex(c, -0.1), 0.085, { trim: '#c9a46a' }));
      out.LeftForeArm.push(bracer(1, shadeHex(c, -0.2), '#c9a46a'));
      out.RightForeArm.push(bracer(-1, shadeHex(c, -0.2), '#c9a46a'));
      break;
    }
    case 'jacket': {   // langer Mantel: hoher Kragen, geteilte Schöße, Schnallen
      S1.push(lathe('torso', TORSO, c));
      for (const y of [1.08, 1.18, 1.28]) S1.push(box(acc, 0.05, 0.025, 0.02, V(0.03, y, 0.15)));
      S1.push(...belt(shadeHex(c2, -0.5), SILVER));
      S2.push(collar(c2, 0.11, 0.06, { open: true }));
      H.push(skirt('coat', 1.0, 0.42, 0.18, 0.28, c, 0.7));
      H.push(trim(c2, 0.43, 0.275, 0.014));
      out.LeftArm.push(pauldron(1, c, 0.08, { trim: c2 })); out.RightArm.push(pauldron(-1, c, 0.08, { trim: c2 }));
      out.LeftForeArm.push(bracer(1, shadeHex(c, -0.25), c2)); out.RightForeArm.push(bracer(-1, shadeHex(c, -0.25), c2));
      break;
    }
    case 'plate': {   // schwere Platte: gezackte Schulterpanzer, Brustplatte mit Juwel, Tasset
      S1.push(lathe('plate', TORSO, c));
      S1.push(lathe('breast', [[1.12, 0.168], [1.22, 0.19], [1.32, 0.194], [1.38, 0.165]], shadeHex(c, 0.1), 0.9, 0.0));
      S1.push(trim(acc, 1.12, 0.168, 0.013), trim(acc, 1.38, 0.165, 0.012));
      S1.push(sphere(c2, V(0, 1.27, 0.185), 0.035, 1, 1.2, 0.5, { emissive: c2 }));
      S1.push(...belt(DARK, acc, 1.0, 0.18));
      S2.push(collar(shadeHex(c, -0.15), 0.08, 0.035));
      for (const k of [-1, 0, 1]) { const f = box(shadeHex(c, -0.08), 0.13, 0.22, 0.03, V(k * 0.13, 0.86, 0.15 - Math.abs(k) * 0.03)); f.rotation.y = k * 0.5; f.rotation.x = -0.15; H.push(f); }
      H.push(skirt('plateback', 1.0, 0.68, 0.185, 0.24, shadeHex(c, -0.15), 1.2));
      const tab = box(c2, 0.12, 0.5, 0.015, V(0, 0.78, 0.17)); tab.rotation.x = -0.06; H.push(tab);
      out.LeftArm.push(pauldron(1, c, 0.12, { layers: 3, trim: acc, spikes: 3 })); out.RightArm.push(pauldron(-1, c, 0.12, { layers: 3, trim: acc, spikes: 3 }));
      out.LeftForeArm.push(bracer(1, c, acc, true)); out.RightForeArm.push(bracer(-1, c, acc, true));
      break;
    }
    case 'robe': {   // Magier: Robe mit Schulterkragen, Schärpe und schwebendem Runenstein
      S1.push(lathe('torso', TORSO, c), trim(acc, 1.38, 0.165, 0.012));
      S1.push(...belt(c2, acc, 1.02));
      const sash = box(c2, 0.06, 0.45, 0.012, V(0.08, 0.8, 0.19)); sash.rotation.z = 0.12; H.push(sash);
      S2.push(collar(shadeHex(c, -0.2), 0.16, 0.09, { open: true }));
      S2.push(lathe('mantle', [[1.42, 0.13], [1.35, 0.21], [1.26, 0.25]], shadeHex(c, -0.15), 0.9, -0.02));
      S2.push(trim(acc, 1.26, 0.25, 0.012, 0.9));
      H.push(skirt('robe', 1.0, 0.04, 0.18, 0.38, c, 0.35), trim(acc, 0.06, 0.375, 0.016));
      for (const s of [1, -1]) { const sl = bellSleeve(s, c, acc); (s > 0 ? out.LeftForeArm : out.RightForeArm).push(sl); }
      break;
    }
    case 'leather': {   // Waldläufer: Lederharnisch, Halbumhang, Köcher, Armschienen
      S1.push(lathe('torso', TORSO, c), lathe('chest', [[1.08, 0.163], [1.2, 0.17], [1.33, 0.186], [1.37, 0.165]], c2, 0.87));
      const strap = box('#5a3a22', 0.04, 0.55, 0.02, V(0, 1.2, 0.165)); strap.rotation.z = -0.65; S1.push(strap);
      S1.push(...belt('#5a3a22', '#c9a46a'));
      H.push(skirt('flaps', 1.0, 0.7, 0.18, 0.24, c, 0.9));
      const quiver = new THREE.Group();
      quiver.add(rod('#6b4226', V(0.1, 0.95, -0.2), V(-0.12, 1.42, -0.2), 0.055, 0.06));
      for (let k = 0; k < 4; k++) quiver.add(spike(k % 2 ? '#e8e0d0' : '#c0392b', V(-0.11 + k * 0.015, 1.42, -0.2 + (k - 1.5) * 0.02), V(-0.42, 1, 0), 0.1, 0.022));
      S2.push(quiver);
      out.LeftArm.push(pauldron(1, c2, 0.09, { trim: '#c9a46a' }));
      out.LeftForeArm.push(bracer(1, c2, '#c9a46a')); out.RightForeArm.push(bracer(-1, c2, '#c9a46a'));
      break;
    }
    case 'vestment': {   // Priester: lange Robe, goldene Stola, Flügel-Schultern
      S1.push(lathe('torso', TORSO, c), trim(acc, 1.38, 0.165, 0.012));
      S1.push(...belt(acc, '#ffffff', 1.02));
      S2.push(collar(c, 0.13, 0.07, { open: true }));
      H.push(skirt('robe', 1.0, 0.04, 0.18, 0.38, c, 0.35), trim(acc, 0.06, 0.375, 0.018), trim(acc, 0.2, 0.36, 0.01));
      for (const s of [1, -1]) { const st = box(acc, 0.055, 0.95, 0.012, V(s * 0.07, 0.95, 0.19)); st.rotation.x = -0.1; S1.push(st); }
      S1.push(sphere('#7fe9ff', V(0, 1.3, 0.165), 0.035, 1, 1.2, 0.5, { emissive: '#7fe9ff' }));
      for (const s of [1, -1]) {
        const w = new THREE.Group();
        for (let k = 0; k < 3; k++) w.add(lock('#ffffff', V(s * 0.25, 1.4 - k * 0.03, -0.06), V(s * 0.6, 0.6 - k * 0.5, -0.4), V(0, 1, 0), 0.16 - k * 0.025, 0.035, 0.012, -0.4, 0));
        (s > 0 ? out.LeftArm : out.RightArm).push(w);
      }
      break;
    }
  }
  if (B.deco) setDeco(B.deco, out, c, c2);
  if (B.cape) {
    const m = cape(B.cape, c2, B.s === 'plate' ? 1.05 : 0.95, B.s === 'plate' ? 0.38 : 0.34);
    S2.push(m);
    out.cape = m;
  }
}

// Set-Verzierungen: jedes Set erkennt man an eigenen Teilen
function setDeco(d, out, c, c2) {
  const S1 = out.Spine1, S2 = out.Spine2, LA = out.LeftArm, RA = out.RightArm;
  const both = (fn) => { LA.push(fn(1)); RA.push(fn(-1)); };
  switch (d) {
    case 'puschel':   // Flauschbommel an Schultern und Kragen
      both((s) => { const g = new THREE.Group(); for (let k = 0; k < 5; k++) g.add(sphere('#fff6dc', V(s * (0.17 + (k % 2) * 0.05), 1.39 + (k % 3) * 0.02, -0.06 + k * 0.025), 0.045)); return g; });
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; S2.push(sphere(k % 2 ? '#ffe38a' : '#fff6dc', V(Math.sin(a) * 0.12, 1.43, -0.02 + Math.cos(a) * 0.1), 0.04)); }
      break;
    case 'wolf':      // Pelzkragen aus Strähnen, Reißzahn-Kette
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const root = V(Math.sin(a) * 0.15, 1.44, -0.02 + Math.cos(a) * 0.12); S2.push(lock(k % 2 ? '#c9d0dc' : '#8e9bb0', root, V(Math.sin(a) * 0.8, -0.6, Math.cos(a) * 0.8), V(0, 1, 0), 0.12, 0.05, 0.02, 0.4, 0)); }
      for (let k = -2; k <= 2; k++) S1.push(spike('#f6f0d8', V(k * 0.04, 1.3 - Math.abs(k) * 0.015, 0.17), V(0, -1, 0.15), 0.06, 0.014));
      break;
    case 'sporen':    // Pilzhüte auf den Schultern, schwebende Sporen
      both((s) => { const g = new THREE.Group(); const cap = part(geo('dcap', () => new THREE.SphereGeometry(0.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), c, { ow: 0.005 }); cap.position.set(s * 0.21, 1.42, -0.03); g.add(cap); for (const [x, z] of [[0.03, 0.03], [-0.03, -0.02], [0, -0.05]]) g.add(sphere(c2, V(s * 0.21 + x, 1.47, -0.03 + z), 0.014, 1, 0.5, 1, { outline: false })); return g; });
      for (let k = 0; k < 4; k++) S2.push(sphere('#e0c8ff', V(Math.sin(k * 1.7) * 0.3, 1.2 + k * 0.08, Math.cos(k * 1.7) * 0.25), 0.02, 1, 1, 1, { emissive: '#c08cff', outline: false }));
      break;
    case 'kiesel':    // Steinplatten und glühender Kristall
      both((s) => { const g = new THREE.Group(); const r = part(geo('dstone', () => new THREE.DodecahedronGeometry(0.075, 0)), '#8a8278', { ow: 0.005 }); r.position.set(s * 0.21, 1.4, -0.03); r.scale.set(1.2, 0.8, 1.1); g.add(r); g.add(spike('#ff8a4a', V(s * 0.23, 1.44, -0.03), V(s * 0.4, 1, 0), 0.1, 0.025, { emissive: '#ff6a2a' })); return g; });
      S1.push(sphere('#ff8a4a', V(0, 1.27, 0.175), 0.03, 1, 1.3, 0.5, { emissive: '#ff6a2a' }));
      break;
    case 'irrlicht':  // schwebende Irrlichter um die Schultern
      both((s) => { const g = new THREE.Group(); for (let k = 0; k < 3; k++) g.add(sphere('#9fffe8', V(s * (0.28 + k * 0.03), 1.45 + k * 0.06, -0.08 + k * 0.06), 0.025, 1, 1, 1, { emissive: '#9fffe8', outline: false })); return g; });
      S2.push(trim('#9fffe8', 1.46, 0.13, 0.008));
      break;
    case 'sturm':     // Blitzkristalle auf dem Rücken
      for (const [x, ang, len] of [[0.08, 0.35, 0.3], [-0.08, -0.35, 0.3], [0, 0, 0.38], [0.15, 0.7, 0.22], [-0.15, -0.7, 0.22]]) S2.push(spike(c2, V(x, 1.3, -0.15), V(Math.sin(ang), 1, -0.5), len, 0.035, { emissive: c2 }));
      both((s) => spike(c2, V(s * 0.24, 1.42, -0.03), V(s * 0.6, 0.8, -0.2), 0.14, 0.03, { emissive: c2 }));
      break;
    case 'nachtfels': // Knochendornen und Totenkopf-Schnalle
      both((s) => { const g = new THREE.Group(); for (let k = 0; k < 3; k++) g.add(spike('#ece6d4', V(s * (0.19 + k * 0.035), 1.41, -0.08 + k * 0.05), V(s * 0.7, 1, -0.2), 0.13, 0.025)); return g; });
      S1.push(sphere('#ece6d4', V(0, 1.0, 0.19), 0.04, 1, 0.9, 0.6));
      for (const sx of [-1, 1]) S1.push(sphere('#b06aff', V(sx * 0.014, 1.005, 0.215), 0.008, 1, 1, 1, { emissive: '#b06aff', outline: false }));
      break;
  }
}

// ------------------------------------------------------------------ Waffen
// Griff im Nullpunkt, Klinge entlang +Y. Jede Waffe hat ihre eigene Form (look.st).
function blade(len, w0, w1, curve = 0, th = 0.012) {
  // flache Klinge mit Schneide auf beiden Seiten, optional gebogen
  const key = `blade${len.toFixed(2)}|${w0}|${w1}|${curve}|${th}`;
  return geo(key, () => {
    const sh = new THREE.Shape();
    const N = 8;
    const pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([w0 + (w1 - w0) * t, t * len]); }
    sh.moveTo(-w0, 0);
    for (const [w, y] of pts) sh.lineTo(-w + curve * (y / len) ** 2 * len, y);
    sh.lineTo(curve * len, len + w1 * 2.5);
    for (const [w, y] of pts.slice().reverse()) sh.lineTo(w + curve * (y / len) ** 2 * len, y);
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * 0.6, bevelSize: Math.min(w0, w1) * 0.35, bevelSegments: 1 });
    g.translate(0, 0, -th / 2);
    return g;
  });
}
function flat(shapeFn, key, th = 0.02, bevel = 0.006) {
  return geo(key, () => {
    const sh = new THREE.Shape();
    shapeFn(sh);
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
    g.translate(0, 0, -th / 2);
    return g;
  });
}

export function buildWeapon(W) {
  if (!W) return null;
  const s = W.size || 1;
  const c = W.c, c2 = W.c2 || '#7a5232';
  const g = new THREE.Group();
  const glow = W.glow;
  const em = glow ? { emissive: glow } : {};
  const add = (m) => { g.add(m); return m; };
  const P = (geom, col, x, y, z, o) => { const m = part(geom, col, o); m.position.set(x, y, z); return add(m); };
  const grip = (len = 0.17, col = shadeHex(c2, -0.3)) => {
    P(geo('grip' + len, () => new THREE.CylinderGeometry(0.019, 0.021, len, 10)), col, 0, 0, 0);
    for (let k = 0; k < 3; k++) P(geo('wrap', () => new THREE.TorusGeometry(0.021, 0.006, 4, 12)), shadeHex(col, 0.25), 0, -len / 2 + 0.03 + k * (len - 0.06) / 2, 0, { outline: false }).rotation.x = Math.PI / 2;
  };
  const gem = (col, x, y, z, r = 0.025) => P(geo('gem' + r, () => new THREE.OctahedronGeometry(r, 0)), col, x, y, z, { emissive: col });
  switch (W.st || W.w) {
    // ---------------- Schwerter
    case 'short': {   // Kurzschwert: breite Klinge, schlichte Parierstange
      grip(0.15); P(geo('pomS', () => new THREE.SphereGeometry(0.03, 12, 8)), c2, 0, -0.09, 0);
      P(geo('guardS', () => new THREE.BoxGeometry(0.16, 0.03, 0.045)), c2, 0, 0.085, 0);
      P(blade(0.46 * s, 0.045, 0.036), c, 0, 0.1, 0);
      break;
    }
    case 'broad': case 'sword': {   // Eisenschwert: lange Klinge, Hohlkehle, gebogene Parierstange
      grip(); P(geo('pomB', () => new THREE.OctahedronGeometry(0.035, 0)), c2, 0, -0.1, 0);
      const gd = P(flat((sh) => { sh.moveTo(-0.12, 0.01); sh.quadraticCurveTo(-0.06, -0.025, 0, -0.015); sh.quadraticCurveTo(0.06, -0.025, 0.12, 0.01); sh.lineTo(0.1, 0.035); sh.quadraticCurveTo(0, 0.01, -0.1, 0.035); }, 'guardB', 0.04), c2, 0, 0.09, 0);
      P(blade(0.66 * s, 0.05, 0.04), c, 0, 0.1, 0);
      gem(c2, 0, 0.09, 0.03, 0.022);
      P(geo('fuller' + s, () => new THREE.BoxGeometry(0.012, 0.42 * s, 0.03)), shadeHex(c, -0.25), 0, 0.1 + 0.25 * s, 0, { outline: false });
      void gd;
      break;
    }
    case 'thorn': {   // Dornenklinge: gezackte grüne Klinge mit Ranken
      grip(0.17, '#3a2a4a');
      P(flat((sh) => { sh.moveTo(-0.1, 0); sh.lineTo(-0.13, 0.05); sh.lineTo(-0.05, 0.03); sh.lineTo(0, 0.06); sh.lineTo(0.05, 0.03); sh.lineTo(0.13, 0.05); sh.lineTo(0.1, 0); }, 'guardT', 0.035), c2, 0, 0.075, 0);
      P(flat((sh) => { const L = 0.62 * s; sh.moveTo(-0.035, 0); for (let i = 1; i <= 6; i++) { const y = (i / 6) * L * 0.9; sh.lineTo(-0.035 - (i % 2 ? 0.03 : 0), y); } sh.lineTo(0, L); for (let i = 6; i >= 1; i--) { const y = (i / 6) * L * 0.9 - 0.04; sh.lineTo(0.035 + (i % 2 ? 0 : 0.03), y); } sh.lineTo(0.035, 0); }, 'thornblade' + s, 0.016), c, 0, 0.1, 0, em);
      gem(glow || '#b8ff7a', 0, 0.075, 0.025);
      break;
    }
    case 'knight': {   // Ritterschwert: breite Klinge, große Kreuzparier, Rubin
      grip(0.2); P(geo('pomK', () => new THREE.SphereGeometry(0.035, 12, 8)), GOLD, 0, -0.12, 0);
      P(flat((sh) => { sh.moveTo(-0.17, -0.015); sh.lineTo(-0.2, 0.03); sh.lineTo(-0.04, 0.025); sh.lineTo(0, 0.05); sh.lineTo(0.04, 0.025); sh.lineTo(0.2, 0.03); sh.lineTo(0.17, -0.015); }, 'guardK', 0.045), GOLD, 0, 0.1, 0);
      gem(c2, 0, 0.11, 0.03, 0.03);
      P(blade(0.74 * s, 0.062, 0.048), c, 0, 0.12, 0);
      for (const k of [1, -1]) P(flat((sh) => { sh.moveTo(0, 0); sh.quadraticCurveTo(0.06, 0.06, 0.02, 0.14); sh.quadraticCurveTo(0.03, 0.05, -0.02, 0.02); }, 'kwing', 0.02), GOLD, k * 0.15, 0.12, 0).scale.x = k;
      P(geo('fullerK', () => new THREE.BoxGeometry(0.014, 0.5, 0.034)), GOLD, 0, 0.42, 0, { outline: false });
      break;
    }
    case 'rune': {   // Runenklinge: dunkle Klinge mit leuchtenden Runen, Flügel-Parier
      grip(0.18, '#1c2440');
      P(flat((sh) => { sh.moveTo(0, 0); sh.quadraticCurveTo(-0.1, 0.0, -0.2, 0.09); sh.quadraticCurveTo(-0.1, 0.03, 0, 0.05); sh.quadraticCurveTo(0.1, 0.03, 0.2, 0.09); sh.quadraticCurveTo(0.1, 0, 0, 0); }, 'guardR', 0.035), c2, 0, 0.08, 0);
      P(blade(0.76 * s, 0.055, 0.03, 0, 0.016), '#2a3048', 0, 0.12, 0);
      for (const k of [1, -1]) P(geo('rspike', () => new THREE.ConeGeometry(0.015, 0.1, 5)), c2, k * 0.22, 0.17, 0).rotation.z = -k * 0.5;
      for (let k = 0; k < 5; k++) P(geo('runeK', () => new THREE.BoxGeometry(0.03, 0.035, 0.036)), glow || c, 0, 0.22 + k * 0.12 * s, 0, { outline: false, emissive: glow || c }).rotation.z = k % 2 ? 0.785 : 0;
      gem(glow || c, 0, -0.11, 0, 0.03);
      break;
    }
    case 'dragon': {   // Drachenzahn: geschwungene Riesenklinge, Zähne, glühender Kern
      grip(0.22, '#3a1010');
      P(flat((sh) => { sh.moveTo(-0.06, 0); sh.lineTo(-0.16, -0.06); sh.lineTo(-0.1, 0.05); sh.lineTo(0, 0.06); sh.lineTo(0.1, 0.05); sh.lineTo(0.16, -0.06); sh.lineTo(0.06, 0); }, 'guardD', 0.05), c2, 0, 0.12, 0);
      P(blade(0.82 * s, 0.075, 0.05, 0.1, 0.02), c, 0, 0.14, 0, em);
      for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.15; const tooth = P(geo('dtooth', () => new THREE.ConeGeometry(0.025, 0.09, 4)), '#3a1010', -0.075 + 0.1 * t * t * 0.82, 0.14 + t * 0.82 * s, 0); tooth.rotation.z = 1.2; tooth.scale.z = 0.4; }
      P(geo('dcore', () => new THREE.BoxGeometry(0.02, 0.55, 0.026)), glow || '#ff7a3a', 0.02, 0.48, 0, { outline: false, emissive: glow || '#ff7a3a' });
      for (const k of [1, -1]) P(geo('dhorn', () => new THREE.ConeGeometry(0.02, 0.12, 6)), '#f3ead0', k * 0.13, 0.17, 0).rotation.z = -k * 0.6;
      break;
    }
    case 'club': {   // Knüppel mit Nägeln
      P(geo('clubC', () => new THREE.CylinderGeometry(0.065, 0.026, 0.55, 10)), c, 0, 0.2, 0);
      P(geo('clubwrap', () => new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8)), c2, 0, -0.03, 0);
      for (let k = 0; k < 5; k++) { const a = k * 1.3; const n = P(geo('nail', () => new THREE.ConeGeometry(0.012, 0.05, 5)), '#c8ccd2', Math.cos(a) * 0.055, 0.35 + (k % 2) * 0.08, Math.sin(a) * 0.055); n.rotation.z = -Math.cos(a) * 1.5; n.rotation.x = Math.sin(a) * 1.5; }
      break;
    }
    // ---------------- Stäbe
    case 'apprentice': case 'staff': {   // Lehrlingsstab: Holz, Kristall in Astgabel
      P(geo('staffW', () => new THREE.CylinderGeometry(0.02, 0.024, 1.5, 8)), c, 0, 0.25, 0);
      for (const k of [1, -1]) P(geo('fork', () => new THREE.CylinderGeometry(0.012, 0.018, 0.22, 6)), c, k * 0.045, 1.06, 0).rotation.z = -k * 0.35;
      gem(c2, 0, 1.1, 0, 0.065);
      P(geo('swrap', () => new THREE.CylinderGeometry(0.027, 0.027, 0.1, 8)), shadeHex(c, -0.3), 0, 0.05, 0);
      break;
    }
    case 'moon': {   // Mondstab: silberner Stab, Mondsichel um eine Kugel
      P(geo('staffM', () => new THREE.CylinderGeometry(0.018, 0.022, 1.45, 10)), c, 0, 0.22, 0);
      const moon = P(flat((sh) => { sh.absarc(0, 0, 0.17, 0.2, Math.PI * 2 - 0.2, false); sh.absarc(0.06, 0, 0.13, Math.PI * 2 - 0.35, 0.35, true); }, 'moon', 0.025), c, 0, 1.1, 0);
      moon.rotation.z = Math.PI / 2;
      P(geo('morb', () => new THREE.SphereGeometry(0.06, 16, 12)), c2, 0, 1.12, 0, { emissive: glow || c2 });
      for (const y of [0.85, 0.2]) P(geo('mring', () => new THREE.TorusGeometry(0.03, 0.009, 6, 16)), c2, 0, y, 0).rotation.x = Math.PI / 2;
      break;
    }
    case 'star': {   // Sternenstab: dunkler Schaft, großer Stern, kreisende Splitter
      P(geo('staffSt', () => new THREE.CylinderGeometry(0.02, 0.026, 1.5, 10)), c, 0, 0.25, 0);
      P(flat((sh) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.06 : 0.15; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } }, 'star', 0.035), c2, 0, 1.12, 0, { emissive: glow || c2 });
      P(geo('starring', () => new THREE.TorusGeometry(0.19, 0.01, 6, 32)), shadeHex(c2, -0.2), 0, 1.12, 0, { emissive: glow || c2 });
      for (let k = 0; k < 3; k++) gem(glow || c2, Math.cos(k * 2.1) * 0.25, 1.05 + k * 0.08, Math.sin(k * 2.1) * 0.08, 0.025);
      break;
    }
    // ---------------- Bögen (Griff im Nullpunkt, Wurfarme nach ±Y, Sehne bei +X)
    case 'hunt': case 'bow': {
      bowLimbs(g, c, c2, 0.55, 0.3, 0.03);
      break;
    }
    case 'elf': {   // Elfenbogen: weit geschwungen, Blätter an den Enden
      bowLimbs(g, c, c2, 0.62, 0.38, 0.028, (tip, k) => { const l = lock('#7cc95a', tip, V(-0.2, k, 0), V(1, 0, 0), 0.14, 0.04, 0.01, 0.4, 0); g.add(l); });
      break;
    }
    case 'storm': {   // Sturmbogen: kantige Flügelarme, Blitz-Kristalle
      bowLimbs(g, c, c2, 0.6, 0.34, 0.034, (tip, k) => { g.add(spike(c2, tip, V(-0.6, k, 0), 0.16, 0.03, { emissive: glow || c2 })); });
      for (const k of [1, -1]) { const w = part(flat((sh) => { sh.moveTo(0, 0); sh.lineTo(-0.12, k * 0.08); sh.lineTo(-0.05, k * 0.03); sh.lineTo(-0.14, k * 0.16); sh.lineTo(0, k * 0.06); }, 'stormwing' + k, 0.015), shadeHex(c, 0.2)); w.position.set(-0.05, k * 0.12, 0); g.add(w); }
      gem(glow || c2, -0.04, 0, 0, 0.03);
      break;
    }
    // ---------------- Zepter
    case 'prayer': case 'scepter': {
      P(geo('scepP', () => new THREE.CylinderGeometry(0.018, 0.022, 0.55, 10)), c, 0, 0.12, 0);
      P(geo('sorb', () => new THREE.SphereGeometry(0.055, 14, 10)), c2, 0, 0.45, 0, { emissive: glow || c2 });
      for (const k of [1, -1]) P(geo('swing', () => new THREE.ConeGeometry(0.03, 0.14, 6)), shadeHex(c, 0.1), k * 0.075, 0.43, 0).rotation.z = -k * 1.1;
      break;
    }
    case 'light': {   // Lichtzepter: Ring mit Kreuz und Strahlen
      P(geo('scepL', () => new THREE.CylinderGeometry(0.018, 0.024, 0.6, 10)), c, 0, 0.14, 0);
      P(geo('lring', () => new THREE.TorusGeometry(0.1, 0.014, 8, 28)), GOLD, 0, 0.55, 0);
      P(geo('lcross1', () => new THREE.BoxGeometry(0.03, 0.2, 0.03)), c2, 0, 0.55, 0, { emissive: glow || c2 });
      P(geo('lcross2', () => new THREE.BoxGeometry(0.14, 0.03, 0.03)), c2, 0, 0.58, 0, { emissive: glow || c2 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const r = P(geo('ray', () => new THREE.ConeGeometry(0.012, 0.07, 4)), GOLD, Math.sin(a) * 0.14, 0.55 + Math.cos(a) * 0.14, 0); r.rotation.z = -a; }
      break;
    }
    case 'sun': {   // Sonnenzepter: flammende Sonnenscheibe
      P(geo('scepSu', () => new THREE.CylinderGeometry(0.02, 0.026, 0.65, 10)), shadeHex(c, -0.1), 0, 0.15, 0);
      P(geo('sdisk', () => new THREE.CylinderGeometry(0.09, 0.09, 0.03, 24)), c, 0, 0.6, 0, { emissive: glow || c }).rotation.x = Math.PI / 2;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const f = lock(k % 2 ? c2 : c, V(Math.sin(a) * 0.09, 0.6 + Math.cos(a) * 0.09, 0), V(Math.sin(a), Math.cos(a), 0), V(0, 0, 1), k % 2 ? 0.1 : 0.15, 0.03, 0.01, 0, 0.3, { emissive: glow || c }); g.add(f); }
      gem(c2, 0, 0.6, 0.03, 0.035);
      break;
    }
  }
  g.userData.w = W.w;
  return g;
}

// Bogenarme: zwei gebogene Arme (um den Griff gespiegelt), Sehne, Griff
function bowLimbs(g, c, c2, half, depth, r, tipFn) {
  for (const k of [1, -1]) {
    const curve = new THREE.QuadraticBezierCurve3(V(0, 0.06 * k, 0), V(-depth * 0.15, half * 0.55 * k, 0), V(depth * 0.45, half * k, 0));
    const tg = geo(`bowlimb${half}|${depth}|${r}|${k}`, () => new THREE.TubeGeometry(curve, 16, r, 6, false));
    const m = part(tg, c, { ow: 0.006 });
    g.add(m);
    const tip = V(depth * 0.45, half * k, 0);
    g.add(sphere(c2, tip, r * 1.3));
    if (tipFn) tipFn(tip, k);
  }
  const str = part(geo(`bowstr${half}|${depth}`, () => new THREE.CylinderGeometry(0.004, 0.004, half * 2, 4)), '#f6f0e0', { outline: false });
  str.position.set(depth * 0.45, 0, 0);
  g.add(str);
  const gr = part(geo('bowgrip2', () => new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10)), c2);
  g.add(gr);
}

export function buildShield(c, c2) {
  const g = new THREE.Group();
  const s = part(flat((sh) => { sh.moveTo(0, 0.26); sh.quadraticCurveTo(0.22, 0.26, 0.2, 0.08); sh.quadraticCurveTo(0.18, -0.18, 0, -0.3); sh.quadraticCurveTo(-0.18, -0.18, -0.2, 0.08); sh.quadraticCurveTo(-0.22, 0.26, 0, 0.26); }, 'kshield', 0.04, 0.01), c);
  g.add(s);
  const rim = part(flat((sh) => { sh.moveTo(0, 0.29); sh.quadraticCurveTo(0.25, 0.29, 0.23, 0.08); sh.quadraticCurveTo(0.21, -0.2, 0, -0.34); sh.quadraticCurveTo(-0.21, -0.2, -0.23, 0.08); sh.quadraticCurveTo(-0.25, 0.29, 0, 0.29); const h = new THREE.Path(); h.moveTo(0, 0.26); h.quadraticCurveTo(-0.22, 0.26, -0.2, 0.08); h.quadraticCurveTo(-0.18, -0.18, 0, -0.3); h.quadraticCurveTo(0.18, -0.18, 0.2, 0.08); h.quadraticCurveTo(0.22, 0.26, 0, 0.26); sh.holes.push(h); }, 'kshieldrim', 0.05, 0.008), GOLD);
  g.add(rim);
  const emb = part(flat((sh) => { sh.moveTo(0, 0.16); sh.lineTo(0.05, 0.02); sh.lineTo(0.12, 0.0); sh.lineTo(0.05, -0.04); sh.lineTo(0, -0.2); sh.lineTo(-0.05, -0.04); sh.lineTo(-0.12, 0); sh.lineTo(-0.05, 0.02); }, 'kemblem', 0.02, 0.004), c2);
  emb.position.z = 0.03;
  g.add(emb);
  // am linken Unterarm, Vorderseite nach außen (+X)
  g.rotation.y = Math.PI / 2;
  g.position.set(0.47, 1.05, -0.02);
  g.rotation.z = 0.0;
  return g;
}
