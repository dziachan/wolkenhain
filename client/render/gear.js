// Ausrüstung der 3D-Figur: Frisuren, Hüte, Rüstungen, Stiefel, Armschienen, Waffen, Schild.
// Blender-Modelle und ergänzende Grundformen im Toon-Look. Maße in Modell-Metern in der Ruhepose (Figur blickt nach +Z).
// Teile für den Kopf hängen am Kopf-Knochen und werden mit ihm (Chibi-Kopf ×1,45) skaliert.
import { dye } from './dyes.js';
import * as THREE from 'three';
import { GRAD, outlineMat, part, geo, shadeHex } from './toon.js';
import { buildOrnateWeapon } from './weapons.js';
import { framed, poly, mirror, setGem, gem, STEEL, GOLD_D } from './ornate.js';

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

const Z = (m, zone) => { m.userData.zone = zone; return m; };

// Periodischer Verlauf über den Kopfumfang: Stützstellen [phi, wert] (phi 0 = vorne, PI = hinten)
function around(points) {
  const P = points.slice().sort((a, b) => a[0] - b[0]);
  return (phi) => {
    phi = ((phi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const pa = a[0], pb = i + 1 < P.length ? b[0] : b[0] + Math.PI * 2;
      const x = phi < pa ? phi + Math.PI * 2 : phi;
      if (x >= pa && x <= pb) { const t = (x - pa) / (pb - pa); const s = (1 - Math.cos(t * Math.PI)) / 2; return a[1] + (b[1] - a[1]) * s; }
    }
    return P[0][1];
  };
}
// Zacke: 0 zwischen den Spitzen, 1 an der Spitze
const tooth = (x, sharp) => Math.pow(1 - Math.abs(2 * (x - Math.floor(x)) - 1), sharp);

// Geschlossene Haarmasse (NosTale-Stil): liegt wie ein Helm am Kopf, Ränder gezackt.
// len(phi): wie weit die Haare reichen (bis 1,35 entlang der Kopfkugel, darüber hängen sie senkrecht),
// k(phi): Abstand vom Kopf, teeth: Zacken am Rand.
function hairShell(key, o) {
  return geo('hshell' + key, () => {
    const NP = 192, NV = 26, S0 = 1.32, TH = 0.03;
    const pos = [];
    const pt = (phi, s, inner) => {
      const R = HR * o.k(phi) - (inner ? TH : 0);
      const th = Math.min(s, S0);
      let x = Math.sin(th) * Math.sin(phi) * R, y = Math.cos(th) * R, z = Math.sin(th) * Math.cos(phi) * R;
      if (s > S0) {
        const ex = (s - S0) * HR, fl = 1 + ex * (o.flare ?? 0.6);
        x *= fl; z *= fl; y -= ex;
        if (o.curl && o.len(phi) - S0 > 0.15) { const c = Math.min(1, Math.max(0, (s - S0) / (o.len(phi) - S0) - 0.75) * 4); x *= 1 - c * o.curl; z *= 1 - c * o.curl; }
      }
      return [x + HC.x, y + HC.y, z + HC.z];
    };
    const T = o.teeth || [];
    const L = (phi) => {
      let l = o.len(phi);
      for (const t of T) l += t.amp(phi) * tooth(phi * t.n / (Math.PI * 2) + (t.off || 0), t.sharp || 1.3);
      return l;
    };
    for (const inner of [0, 1]) {
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        for (let i = 0; i < NP; i++) {
          const phi = (i / NP) * Math.PI * 2;
          const s = L(phi) * v;
          const p = pt(phi, s, inner && v < 0.97);
          pos.push(...p);
        }
      }
    }
    const idx = [];
    const ring = NP, half = (NV + 1) * NP;
    for (const [off, flip] of [[0, false], [half, true]]) {
      for (let j = 0; j < NV; j++) for (let i = 0; i < NP; i++) {
        const a = off + j * ring + i, b = off + j * ring + (i + 1) % NP, c = a + ring, d = b + ring;
        if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
    // Rand: außen und innen verbinden
    for (let i = 0; i < NP; i++) {
      const a = NV * ring + i, b = NV * ring + (i + 1) % NP, c = half + a, d = half + b;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}
const shell = (key, c, o, zone = 'cap') => Z(part(hairShell(key, o), c, { ow: 0.007 }), zone);
// Zwei Lagen: innen länger und dunkler, außen kürzer mit versetzten Zacken -> Tiefe wie bei Anime-Haaren
function layered(key, c, dark, o) {
  const outerK = (phi) => o.k(phi) + 0.035;
  const outerLen = (phi) => o.len(phi) - (o.step ?? 0.16) * (Math.cos(phi) > 0.5 ? 0.35 : 1);
  const outerTeeth = (o.teeth || []).map((t) => ({ ...t, off: (t.off || 0) + 0.5 }));
  return [shell(key + 'i', dark, o), shell(key + 'o', c, { ...o, k: outerK, len: outerLen, teeth: outerTeeth })];
}
// große Pony-Zacken vorne plus feine Zacken rundum
const bangTeeth = (front, rest, n = 15) => [
  { n, amp: around([[0, front], [0.9, front * 0.8], [1.6, rest], [Math.PI, rest], [Math.PI * 2 - 1.6, rest], [Math.PI * 2 - 0.9, front * 0.8]]), sharp: 1.25 },
  { n: 41, amp: () => 0.05, sharp: 1.6, off: 0.25 },
];
// dicke, spitze Strähne (für Zöpfe und Stacheln)
const chunk = (c, root, dir, out, len, w, th, curl = 0.3, side = 0) => lock(c, root, dir, out, len, w, th, curl, side, { ow: 0.007 });
// Front/Seite: Kopf ist vorne flacher, deshalb liegt das Haar dort enger an
const K = (front, side, back) => around([[0, front], [1.3, side], [Math.PI, back], [Math.PI * 2 - 1.3, side]]);

export function buildHair(hs, c, cover = 'none') {
  const dark = shadeHex(c, -0.2);
  const out = [];
  const amp = (v) => () => v;
  switch (hs) {
    case 0: { // Rebell: kurze, wilde Zacken, Stacheln nach hinten
      out.push(...layered('rebell', c, dark, {
        k: K(1.05, 1.08, 1.13), len: around([[0, 1.22], [0.9, 1.3], [1.5, 1.55], [Math.PI, 1.66], [Math.PI * 2 - 1.5, 1.55], [Math.PI * 2 - 0.9, 1.3]]),
        teeth: bangTeeth(0.55, 0.34, 11), flare: 0.9,
      }));
      for (const [th, ph, len, up] of [[0.35, 0.3, 0.26, 0.9], [0.35, -0.3, 0.26, 0.9], [0.55, 1.0, 0.26, 0.4], [0.55, -1.0, 0.26, 0.4], [0.45, 2.2, 0.3, 0.3], [0.45, -2.2, 0.3, 0.3], [0.4, Math.PI, 0.32, 0.25], [0.2, 2.8, 0.28, 0.6], [0.2, -2.8, 0.28, 0.6]]) {
        const root = onHead(th, ph, 0.98);
        const o = outward(root);
        out.push(Z(chunk(th < 0.4 && Math.cos(ph) > 0 ? c : dark, root, V(Math.sin(ph) * 0.4, up, -1).add(o.clone().multiplyScalar(0.5)), V(0, 1, 0).add(o), len, 0.1, 0.06, 0.35), 'top'));
      }
      break;
    }
    case 1: // Bob: gerader Pony, kinnlang, Spitzen nach innen
      out.push(...layered('bob', c, dark, {
        k: K(1.05, 1.1, 1.12), len: around([[0, 1.3], [0.85, 1.4], [1.25, 1.9], [Math.PI, 1.95], [Math.PI * 2 - 1.25, 1.9], [Math.PI * 2 - 0.85, 1.4]]),
        teeth: bangTeeth(0.22, 0.12, 19), flare: 0.35, curl: 0.25, step: 0.12,
      }));
      break;
    case 2: // Lang: über den Rücken, spitze Enden, Strähnen neben dem Gesicht
      out.push(...layered('lang', c, dark, {
        k: K(1.05, 1.08, 1.12), len: around([[0, 1.28], [0.8, 1.4], [1.05, 2.6], [Math.PI, 3.6], [Math.PI * 2 - 1.05, 2.6], [Math.PI * 2 - 0.8, 1.4]]),
        teeth: bangTeeth(0.45, 0.5, 13), flare: 0.18, step: 0.5,
      }));
      break;
    case 3: { // Zöpfe: kurz mit zwei dicken Zöpfen und Schleifen
      out.push(...layered('zoepfe', c, dark, {
        k: K(1.05, 1.08, 1.1), len: around([[0, 1.28], [0.85, 1.38], [1.3, 1.6], [Math.PI, 1.7], [Math.PI * 2 - 1.3, 1.6], [Math.PI * 2 - 0.85, 1.38]]),
        teeth: bangTeeth(0.45, 0.22, 13), flare: 0.5,
      }));
      for (const s of [1, -1]) {
        const root = onHead(0.95, s * 2.0, 1.1);
        out.push(Z(chunk(c, root, V(s * 0.6, -0.4, -0.25), V(0, -1, 0), 0.62, 0.13, 0.11, 0.7), 'side'));
        out.push(Z(chunk(dark, root.clone().add(V(s * 0.01, 0, -0.03)), V(s * 0.7, -0.3, -0.35), V(0, -1, 0), 0.5, 0.09, 0.07, 0.85), 'side'));
        const bow = new THREE.Group();
        bow.position.copy(root);
        for (const k of [1, -1]) { const w = sphere('#e0245e', V(k * 0.055, 0, 0), 0.05, 1.4, 0.8, 0.45); w.rotation.z = k * 0.45; bow.add(w); }
        bow.add(sphere('#ff6a8a', V(0, 0, 0), 0.028));
        bow.lookAt(bow.position.clone().add(V(s, 0.3, -0.2)));
        out.push(Z(bow, 'side'));
      }
      break;
    }
    case 4: { // Zopf: hoher Pferdeschwanz (unter Hüten tief gebunden)
      out.push(...layered('zopf', c, dark, {
        k: K(1.05, 1.06, 1.06), len: around([[0, 1.26], [0.9, 1.42], [1.4, 1.58], [Math.PI, 1.56], [Math.PI * 2 - 1.4, 1.58], [Math.PI * 2 - 0.9, 1.42]]),
        teeth: bangTeeth(0.52, 0.1, 11), flare: 0.4, step: 0.1,
      }));
      const root = cover === 'full' ? onHead(1.2, Math.PI, 1.05) : onHead(0.6, Math.PI, 1.07);
      out.push(Z(chunk(c, root, V(0, -0.25, -1), V(0, -1, 0.2), 0.62, 0.15, 0.13, 0.95), 'back'));
      out.push(Z(chunk(dark, root.clone().add(V(0.04, -0.01, 0)), V(0.12, -0.35, -1), V(0.1, -1, 0.2), 0.5, 0.1, 0.08, 1.0, 0.04), 'back'));
      out.push(Z(chunk(dark, root.clone().add(V(-0.04, -0.01, 0)), V(-0.12, -0.35, -1), V(-0.1, -1, 0.2), 0.48, 0.1, 0.08, 1.0, -0.04), 'back'));
      const tie = part(geo('ponytie2', () => new THREE.TorusGeometry(0.06, 0.022, 8, 16)), '#2b2b3a');
      tie.position.copy(root).add(V(0, 0.0, -0.03)); tie.lookAt(root.clone().add(V(0, -0.25, -1)));
      out.push(Z(tie, 'back'));
      break;
    }
    case 5: { // Wild: große, unregelmäßige Zacken in alle Richtungen
      out.push(...layered('wild', c, dark, {
        k: K(1.06, 1.12, 1.16), len: around([[0, 1.25], [0.9, 1.42], [1.5, 1.7], [Math.PI, 1.8], [Math.PI * 2 - 1.5, 1.7], [Math.PI * 2 - 0.9, 1.42]]),
        teeth: [{ n: 11, amp: around([[0, 0.4], [1.3, 0.48], [Math.PI, 0.55], [Math.PI * 2 - 1.3, 0.48]]), sharp: 1.0 }, { n: 31, amp: amp(0.1), sharp: 1.5, off: 0.3 }], flare: 1.3, step: 0.2,
      }));
      for (const [th, ph, len] of [[0.3, 0.5, 0.2], [0.3, -0.6, 0.2], [0.5, 1.8, 0.22], [0.5, -1.8, 0.22], [0.4, Math.PI, 0.24], [0.2, 2.6, 0.2]]) {
        const root = onHead(th, ph, 0.98), o = outward(root);
        out.push(Z(chunk(dark, root, o.clone().add(V(0, 0.2, -0.4)), V(0, 1, 0), len, 0.09, 0.05, 0.4), 'top'));
      }
      break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ Hüte
// Wie viel Haar der Hut verdeckt: full = alles oben weg, top = nur Stacheln weg, none = Haar bleibt
// Passform am Kopf der beiden Spielerfiguren. Die Teile sind für einen größeren Kopf gebaut und werden um die Kopfmitte
// verkleinert (k) und gesetzt (y hoch, z nach vorn). hair: 'full' = Frisur bleibt frei, sonst liegt sie unter dem Teil eng an.
const X_AXIS = new THREE.Vector3(1, 0, 0);
const FIT = {
  beanie: { k: 0.8, y: -0.07 }, cap: { k: 0.84, y: -0.075 }, helm: { k: 0.84, y: -0.075 }, bonecrown: { k: 0.84, y: -0.075 },
  mushroom: { k: 0.8, y: -0.075 }, straw: { k: 0.86, y: -0.115, tilt: -0.15 }, wizard: { k: 0.86, y: -0.115, tilt: -0.15 }, feather: { k: 0.84, y: -0.115, tilt: -0.15 },
  coral: { k: 0.71, y: -0.065, z: 0.01 }, icecrown: { k: 0.71, y: -0.065, z: 0.01 }, circlet: { k: 0.75, y: -0.08, z: 0.012 }, crown: { k: 1.2, y: -0.245, z: 0.012 },
  street: { k: 0.84, y: -0.075 }, elf: { k: 0.84, y: -0.075 }, panda: { k: 0.86, y: -0.075 }, hiphop: { k: 0.84, y: -0.075 },
  snowboard: { k: 0.84, y: -0.075 }, count: { k: 0.86, y: -0.09 }, countess: { k: 0.92, y: -0.03 },
  bunny: { k: 1, y: -0.04, hair: 'full' }, cat: { k: 1, y: 0.015, hair: 'full' }, festival: { k: 0.88, y: -0.02, hair: 'full' }, shinobi: { k: 0.9, y: 0, hair: 'full' },
};
export function hatCover(H) {
  return H && FIT[H.h] && FIT[H.h].hair !== 'full' ? 'full' : 'none';
}
export function buildHat(H) {
  const out = hatParts(H), F = H && FIT[H.h];
  if (F) for (const m of out) {
    m.position.sub(HC).multiplyScalar(F.k);
    if (F.tilt) { m.position.applyAxisAngle(X_AXIS, F.tilt); m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, F.tilt)); }   // Krempe, Krone und Band gemeinsam neigen
    m.position.add(HC);
    m.position.y += F.y; m.position.z += F.z || 0;
    m.scale.multiplyScalar(F.k);
  }
  return out;
}
// Haar unter dem Hut: Was durch die Innenseite stechen würde, wird bis knapp darunter zum Kopf gezogen, auch dicht unter dem Rand.
// toHat rechnet einen Punkt der Figur in Hutkoordinaten um. Das Ergebnis teilen sich alle Figuren mit gleicher Hutform.
const underHat = new Map();
export function tuckUnder(H, geom, toHat, headBone) {
  const key = H.h + '|' + geom.uuid;
  if (underHat.has(key)) return underHat.get(key);
  const hat = new THREE.Group(), ray = new THREE.Raycaster(), old = geom.attributes.position, pos = old.clone();
  for (const m of buildHat(H)) { const h = new THREE.Mesh(m.geometry, HIT); m.updateMatrix(); h.applyMatrix4(m.matrix); hat.add(h); }
  hat.updateMatrixWorld(true);
  const back = toHat.clone().invert(), mid = HC.clone().setY(HC.y - 0.06), p = new THREE.Vector3(), dir = new THREE.Vector3(), low = new THREE.Vector3();
  const reach = (q) => { ray.set(mid, dir.copy(q).sub(mid).normalize()); return ray.intersectObject(hat, true).find((h) => h.point.y > HC.y + 0.03 || Math.abs(h.face.normal.y) < 0.75)?.distance; };   // Hutboden und Krempe zählen nicht
  const { skinIndex, skinWeight } = geom.attributes;
  for (let i = 0; i < old.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === headBone) w += skinWeight.getComponent(i, k);
    if (w < 0.6) continue;
    p.fromBufferAttribute(old, i).applyMatrix4(toHat);
    if (p.y < mid.y) continue;
    const inside = reach(p), d = inside ?? reach(low.copy(p).setY(p.y + 0.035)), far = p.distanceTo(mid);
    if (d === undefined || far <= d - 0.018) continue;
    p.sub(mid).multiplyScalar(Math.max(inside === undefined ? 0.88 : 0.05, (d - 0.018) / far)).add(mid).applyMatrix4(back);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geom.attributes)) g.setAttribute(k, k === 'position' ? pos : a);
  g.setIndex(geom.index); g.boundingSphere = geom.boundingSphere; g.__keep = true;
  underHat.set(key, g);
  return g;
}
const HIT = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
// Kronen sind oben offen: Die Deckplatten im Reif fallen weg, das Haar füllt ihn.
function openRing(src) {
  return geo('offen:' + src.uuid, () => {
    const g = src.index ? src.toNonIndexed() : src.clone(), P = g.attributes.position, keep = [];
    const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0);
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      const long = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      n.crossVectors(b.sub(a), c.sub(a)).normalize();
      if (!(long > 0.1 && Math.abs(n.y) > 0.85)) keep.push(i, i + 1, i + 2);
    }
    g.setIndex(keep);
    return g;
  });
}
function hatParts(H) {
  if (!H) return [];
  if (ARMOR?.[H.h]?.Head) {
    const src = ARMOR[H.h].Head;
    const out = [tailored(H.h === 'coral' || H.h === 'icecrown' ? openRing(src) : src, H)];
    if (H.h === 'cap') out.push(sphere(GOLD, V(0, 1.962, HC.z - 0.004), 0.046, 1, 0.45, 1));   // Knopf schließt die Spitze der Kappe
    return out;
  }
  const c = H.c, c2 = H.c2 || '#ffffff';
  const top = HC.y + HR;
  const out = [];
  const cap = (k, len, col, tilt = -0.3) => { const m = part(geo('hatcap' + k + len, () => new THREE.SphereGeometry(HR * k, 32, 16, 0, Math.PI * 2, 0, Math.PI * len)), col, { double: true }); m.position.copy(HC); m.rotation.x = tilt; return m; };
  const disk = (r, h, col, y, z = HC.z, seg = 32) => { const m = part(geo('disk' + r + h + seg, () => new THREE.CylinderGeometry(r, r, h, seg)), col); m.position.set(0, y, z); return m; };
  const band = (r, t, col, y, rx = Math.PI / 2 - 0.3) => { const m = part(geo('band' + r + t, () => new THREE.TorusGeometry(r, t, 8, 36)), col); m.position.set(0, y, HC.z); m.rotation.x = rx; return m; };
  const gem = (col, p, r = 0.03) => sphere(col, p, r, 1, 1.3, 0.6, { emissive: col });
  switch (H.h) {
    case 'beanie': out.push(cap(1.2, 0.5, c), band(HR * 1.16, 0.04, shadeHex(c, -0.25), HC.y + 0.05), sphere(c2, V(0, top + 0.07, HC.z - 0.04), 0.075)); break;
    case 'straw': { const b = disk(0.44, 0.022, c, HC.y + 0.1); out.push(b, disk(0.25, 0.17, c, HC.y + 0.19), disk(0.255, 0.05, c2, HC.y + 0.13)); break; }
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
      const b = disk(0.42, 0.022, shadeHex(c, -0.15), HC.y + 0.12);
      const cone1 = part(geo('wiz1', () => new THREE.CylinderGeometry(0.12, 0.23, 0.36, 24)), c); cone1.position.set(0, HC.y + 0.31, HC.z);
      const cone2 = part(geo('wiz2', () => new THREE.ConeGeometry(0.12, 0.34, 20)), c); cone2.position.set(0, HC.y + 0.58, HC.z - 0.18); cone2.rotation.x = -0.75;
      out.push(b, cone1, cone2, disk(0.232, 0.06, c2, HC.y + 0.16), gem(c2, V(0, HC.y + 0.17, HC.z + 0.23), 0.035));
      break;
    }
    case 'feather': { const b = disk(0.32, 0.022, shadeHex(c, -0.15), HC.y + 0.12); out.push(b, disk(0.25, 0.15, c, HC.y + 0.2)); out.push(lock(c2, V(0.13, HC.y + 0.22, HC.z - 0.05), V(0.2, 1, -0.9), V(0.5, 0, 0), 0.42, 0.05, 0.012, 0.5, 0)); break; }
    case 'circlet': {
      const z = HC.z + 0.265;
      out.push(band(0.263, 0.012, c, HC.y + 0.095, Math.PI / 2 + 0.11), gem(c2, V(0, HC.y + 0.065, z), 0.03));
      for (const s of [1, -1]) out.push(lock(c, V(s * 0.018, HC.y + 0.065, z - 0.005), V(s, 0.8, -0.25), V(0, 0, 1), 0.084, 0.014, 0.007, -0.4, 0));
      break;
    }
    case 'flower': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(sphere(i % 2 ? c : '#ffffff', V(Math.sin(a) * HR * 1.12, HC.y + 0.12 - Math.cos(a) * 0.05, HC.z + Math.cos(a) * HR * 1.12), 0.042, 1, 0.6, 1)); } break;
    case 'bunny': for (const s of [1, -1]) { const e = lock(c, V(s * 0.09, top + 0.0, HC.z - 0.02), V(s * 0.15, 1, -0.1), V(0, 0, 1), 0.32, 0.055, 0.03, -0.2, 0); out.push(e, lock(c2, V(s * 0.09, top + 0.03, HC.z - 0.0), V(s * 0.15, 1, -0.1), V(0, 0, 1), 0.25, 0.03, 0.035, -0.2, 0, { outline: false })); } break;
    case 'cat': for (const s of [1, -1]) { out.push(spike(c, onHead(0.5, s * 0.85, 1.05), V(s * 0.45, 1, 0), 0.16, 0.075), spike(c2, onHead(0.5, s * 0.85, 1.08), V(s * 0.45, 1, 0.1), 0.1, 0.04, { outline: false })); } break;
    case 'mushroom': { out.push(cap(1.55, 0.48, c, -0.15)); for (const [th, ph] of [[0.2, 0], [0.5, 1], [0.5, -1], [0.55, 2.4], [0.55, -2.4], [0.35, Math.PI]]) out.push(sphere(c2, onHead(th, ph, 1.53), 0.045, 1, 0.5, 1)); break; }
    case 'coral': {   // Korallenkrone: Reif mit verzweigten Korallen und Perlen
      const y0 = top - 0.02;
      out.push(band(0.263, 0.012, c2, HC.y + 0.095, Math.PI / 2 + 0.11));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, px = Math.sin(a) * HR * 0.95, pz = HC.z + Math.cos(a) * HR * 0.95;
        const len = i % 2 ? 0.13 : 0.2;
        out.push(spike(c, V(px, y0, pz), V(Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5), len, 0.026));
        out.push(spike(c, V(px * 1.05, y0 + len * 0.5, pz + Math.cos(a) * 0.02), V(Math.sin(a + 0.8), 1, Math.cos(a + 0.8)), len * 0.55, 0.018));
        out.push(sphere(i % 2 ? '#ffe8f0' : c2, V(px * 1.25, y0 + len, HC.z + (pz - HC.z) * 1.25), 0.024, 1, 1, 1, { emissive: i % 2 ? '#ffffff' : c2, outline: false }));
      }
      out.push(gem(c2, V(0, HC.y + 0.065, HC.z + 0.265), 0.034));
      break;
    }
    case 'icecrown': {   // Eiskrone: hohe Eiszacken, in der Mitte die größte, leuchtend
      const y0 = top - 0.03;
      out.push(band(HR * 1.06, 0.022, c, HC.y + 0.11, Math.PI / 2 - 0.2));
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.32, px = Math.sin(a) * HR * 1.02, pz = HC.z + Math.cos(a) * HR * 1.02;
        const len = 0.26 - Math.abs(i) * 0.035;
        out.push(spike(i % 2 ? '#ffffff' : c, V(px, y0 - Math.abs(i) * 0.01, pz), V(Math.sin(a) * 0.25, 1, 0.15), len, 0.03, { emissive: c2 }));
      }
      for (const sx of [1, -1]) out.push(spike(c, V(sx * HR * 0.9, HC.y + 0.1, HC.z - 0.05), V(sx, 0.5, -0.4), 0.16, 0.03, { emissive: c2 }));
      out.push(gem(c2, V(0, HC.y + 0.11, HC.z + HR * 1.07), 0.042));
      break;
    }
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
export function buildBoots(F, cls, body) {
  const out = { LeftLeg: [], RightLeg: [], LeftFoot: [], RightFoot: [] };
  if (!F) return out;
  const c = F.c || '#5a3a24', c2 = F.c2 || shadeHex(c, 0.25);
  const heavy = cls === 'krieger';
  const model = ARMOR?.[F.cut] || ARMOR?.[heavy || F.tier >= 2 ? 'sabatons' : 'boots'];
  if (model) {
    // Bei niedrigen Schuhen bestimmt die Hose den Saum unterhalb des Knies.
    const cuff = model.Cuff && (ARMOR[body?.cut]?.Cuff || ARMOR.sock.Cuff);
    for (const side of ['Left', 'Right']) {
      const right = side === 'Right';
      out[side + 'Leg'].push(tailored(model.Leg, { c, c2, dye: F.dye }, right));
      out[side + 'Foot'].push(tailored(model.Foot, { c, c2, dye: F.dye }, right));
      if (cuff) out[side + 'Leg'].push(tailored(cuff, { c, c2, dye: body?.dye }, right));
    }
    return out;
  }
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
  ornBoots(F, out, F.tier || 0);
  return out;
}

// Blender-Bauteile in der A-Pose. Ein Grundschnitt kann mehrere Gegenstandsfarben tragen.
const fabric = Object.assign(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD }), { __keep: true });
function tailored(src, look, mirror = false) {
  const { c, c2, dye: name } = look;
  const g = geo('cloth:' + src.uuid + c + c2 + (name || ''), () => {
    const geom = new THREE.BufferGeometry().copy(src);
    const colors = geom.getAttribute('color');
    const main = new THREE.Color(c), trim = new THREE.Color(c2), fixed = new THREE.Color();
    // Nur die beiden Masken umfärben. Metall, Leder und Steine behalten ihre Farben, außer bei den Ur-Sets (dyes.js).
    for (let i = 0; i < colors.count; i++) {
      if (colors.getZ(i) !== 0) {
        if (name) { dye(name, fixed.fromBufferAttribute(colors, i)); colors.setXYZ(i, fixed.r, fixed.g, fixed.b); }
        continue;
      }
      const r = colors.getX(i), t = colors.getY(i);
      const color = r ? main : trim, k = r || t;
      colors.setXYZ(i, k * color.r, k * color.g, k * color.b);
    }
    return geom;
  });
  const piece = new THREE.Mesh(g, fabric);
  piece.castShadow = true;
  if (mirror) piece.scale.x = -1;
  piece.add(new THREE.Mesh(g, outlineMat(0.004)));
  return piece;
}
export function gripGlove(body) {
  const glove = ARMOR?.[body?.cut]?.Glove;
  if (glove) return tailored(glove, body);
  return ARMOR?.grip && tailored(ARMOR.grip.Glove, { c: DARK, c2: GOLD });
}
export function hasTailoredBoots() { return !!ARMOR?.boots; }

let ARMOR = null;
export function setArmorModels(m) { ARMOR = m; }
function shellOr(s, c, c2, metal, fallback) {
  const M = ARMOR && ARMOR[s];
  if (!M) return fallback();
  const out = [];
  for (const [role, col] of [['main', c], ['trim', c2], ['metal', metal]]) if (M[role]) out.push(part(M[role], col, { ow: 0.005 }));
  return out;
}

export function buildArmor(B, out, cls) {
  // out: { Spine1, Spine2, Hips, LeftArm, RightArm, LeftForeArm, RightForeArm }
  if (!B) return;
  const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
  const acc = B.t || (['plate', 'vestment', 'robe'].includes(B.s) ? GOLD : shadeHex(c2, -0.15));
  const S1 = out.Spine1, S2 = out.Spine2, H = out.Hips;
  const model = { ...ARMOR?.[B.s], ...ARMOR?.[B.cut] };
  if (model?.Spine1) {
    const look = { c, c2, dye: B.dye };
    S1.push(tailored(model.Spine1, look));
    // Flügel, hohe Kragen und geknotete Kordeln behalten ihre Form bei Kopf- und Armbewegungen.
    for (const [part, target] of [[model.Wings, S2], [model.Collar, S2], [model.Belt, H]]) {
      if (!part) continue;
      const piece = tailored(part, look);
      piece.userData.rigid = true;
      target.push(piece);
    }
    if (!model.Belt) H.push(tailored(model.Hips, look));
    for (const side of ['Left', 'Right']) {
      const right = side === 'Right';
      for (const bone of ['Arm', 'ForeArm', 'UpLeg']) {
        (out[side + bone] ||= []).push(tailored(model[bone], look, right));
      }
      const crest = ARMOR[B.deco]?.Crest || (B.tier >= 3 && model.Finery);
      if (crest) out[side + 'Arm'].push(tailored(crest, look, right));
    }
    if (B.cape) {
      // Drehpunkt am Kragen, damit die Befestigung beim Laufen an der Schulter bleibt.
      const cloth = new THREE.Group();
      const mesh = tailored(ARMOR.cape.Back, { c: B.cape, c2 });
      out.cape = new THREE.Group();
      out.cape.position.set(0, 1.36, -0.151);
      mesh.position.copy(out.cape.position).negate();
      cloth.add(mesh);
      out.cape.add(cloth);
      out.cape.userData.cloth = cloth;
      S2.push(out.cape);
    }
    // Ersatz für ältere, noch zwischengespeicherte Rüstungsdateien
    if (B.deco && !ARMOR[B.deco] && PROC_SETS.has(B.deco)) setSignature(B.deco, B, out, B.tier || 0, true);
    return;
  }
  switch (B.s) {
    case 'shirt': {   // Vagabund: Tunika, Strickgürtel, langer Schal
      S1.push(...shellOr('shirt', c, c2, GOLD, () => [lathe('tunic', TORSO.slice(0, 6), c)]));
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
      S1.push(...shellOr('vest', c, shadeHex(c2, -0.1), '#c9a46a', () => [lathe('vest', TORSO.slice(0, 6), c)]), ...belt(shadeHex(c, -0.35), '#c9a46a'));
      const strap = box(shadeHex(c, -0.4), 0.035, 0.5, 0.02, V(0, 1.2, 0.155)); strap.rotation.z = 0.7; S1.push(strap);
      out.LeftArm.push(pauldron(1, shadeHex(c, -0.1), 0.085, { trim: '#c9a46a' }));
      out.LeftForeArm.push(bracer(1, shadeHex(c, -0.2), '#c9a46a'));
      out.RightForeArm.push(bracer(-1, shadeHex(c, -0.2), '#c9a46a'));
      break;
    }
    case 'jacket': {   // langer Mantel: hoher Kragen, geteilte Schöße, Schnallen
      S1.push(...shellOr('jacket', c, c2, acc, () => [lathe('torso', TORSO, c), ...[1.08, 1.18, 1.28].map((y) => box(acc, 0.05, 0.025, 0.02, V(0.03, y, 0.15)))]));
      S1.push(...belt(shadeHex(c2, -0.5), SILVER));
      S2.push(collar(c2, 0.11, 0.06, { open: true }));
      H.push(skirt('coat', 1.0, 0.42, 0.18, 0.28, c, 0.7));
      H.push(trim(c2, 0.43, 0.275, 0.014));
      out.LeftArm.push(pauldron(1, c, 0.08, { trim: c2 })); out.RightArm.push(pauldron(-1, c, 0.08, { trim: c2 }));
      out.LeftForeArm.push(bracer(1, shadeHex(c, -0.25), c2)); out.RightForeArm.push(bracer(-1, shadeHex(c, -0.25), c2));
      break;
    }
    case 'plate': {   // schwere Platte: gezackte Schulterpanzer, Brustplatte mit Juwel, Tasset
      S1.push(...shellOr('plate', c, c2, acc, () => [lathe('plate', TORSO, c), lathe('breast', [[1.12, 0.168], [1.22, 0.19], [1.32, 0.194], [1.38, 0.165]], shadeHex(c, 0.1), 0.9, 0.0), trim(acc, 1.12, 0.168, 0.013), trim(acc, 1.38, 0.165, 0.012)]));
      S1.push(sphere(c2, V(0, 1.27, 0.2), 0.035, 1, 1.2, 0.5, { emissive: c2 }));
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
      S1.push(...shellOr('robe', c, acc, acc, () => [lathe('torso', TORSO, c), trim(acc, 1.38, 0.165, 0.012)]));
      S1.push(...belt(c2, acc, 1.02));
      const sash = box(c2, 0.06, 0.45, 0.012, V(0.08, 0.8, 0.19)); sash.rotation.z = 0.12; H.push(sash);
      S2.push(collar(shadeHex(c, -0.2), 0.16, 0.09, { open: true }));
      S2.push(lathe('mantle', [[1.42, 0.13], [1.35, 0.21], [1.26, 0.25]], shadeHex(c, -0.15), 0.9, -0.02));
      S2.push(trim(acc, 1.26, 0.25, 0.012, 0.9));
      H.push(skirt('robe', 1.0, 0.04, 0.18, 0.38, c, 0.35), trim(acc, 0.06, 0.375, 0.016));
      for (const s of [1, -1]) { const sl = bellSleeve(s, c, acc); (s > 0 ? out.LeftForeArm : out.RightForeArm).push(sl); }
      break;
    }
    case 'gi': {   // Faustkämpfer: Kampfanzug mit gekreuztem Kragen, dickem Gurt mit langen Enden, Bandagen, ein großer Schulterpanzer
      S1.push(...shellOr('gi', c, c2, GOLD, () => [lathe('torso', TORSO, c)]));
      for (const sx of [1, -1]) { const v = box(c2, 0.05, 0.34, 0.022, V(sx * 0.05, 1.25, 0.168)); v.rotation.z = sx * 0.5; v.rotation.x = -0.12; S1.push(v); }
      const obi = shadeHex(c, 0).toLowerCase() < '#666666' ? c2 : DARK;
      S1.push(trim(obi, 1.0, 0.186, 0.038));
      S1.push(box(obi, 0.09, 0.07, 0.04, V(0.05, 1.0, 0.18)));
      for (const [x, sd] of [[0.04, 0.12], [0.075, 0.3]]) S1.push(lock(obi, V(x, 0.98, 0.19), V(sd, -1, 0.2), V(0, 0, 1), 0.3, 0.055, 0.014, 0.15, 0));
      H.push(skirt('gi', 1.0, 0.82, 0.18, 0.22, c, 1.4));
      out.LeftArm.push(pauldron(1, c2, 0.17, { layers: 2, trim: GOLD, spikes: 2, spikeCol: GOLD }));
      for (const s of [1, -1]) (s > 0 ? out.LeftForeArm : out.RightForeArm).push(bracer(s, '#f4efe4', c2));
      break;
    }
    case 'leather': {   // Waldläufer: Lederharnisch, Halbumhang, Köcher, Armschienen
      S1.push(...shellOr('leather', c, c2, '#c9a46a', () => [lathe('torso', TORSO, c), lathe('chest', [[1.08, 0.163], [1.2, 0.17], [1.33, 0.186], [1.37, 0.165]], c2, 0.87)]));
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
      S1.push(...shellOr('vestment', c, acc, acc, () => [lathe('torso', TORSO, c), trim(acc, 1.38, 0.165, 0.012)]));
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
  // Verzierung: Sets haben ihre eigene Silhouette, Klassenrüstungen ihren eigenen Prunk, der Rest den allgemeinen
  if (B.deco) setSignature(B.deco, B, out, B.tier || 0);
  else if (B.tier && CLASS_ORN[B.s]) CLASS_ORN[B.s](B, out, B.tier);
  else if (B.tier) ornament(B, out, B.tier, cls);
  if (B.cape) {
    const len = B.s === 'plate' ? 1.05 : 0.95, fl = B.s === 'plate' ? 0.38 : 0.34;
    const m = cape(B.cape, c2, len, fl);
    // ab Prunkstufe 1: goldener Saum (Futter schaut unten heraus) und Wappen auf dem Rücken
    if (B.tier) {
      const lining = cape(B.tier >= 2 ? GOLD : shadeHex(B.cape, 0.35), c2, len + 0.05, fl - 0.008);
      lining.position.set(0, -0.025, 0.006);
      lining.scale.set(0.985, 1, 0.985);
      m.add(lining);
      if (B.tier >= 2) {
        const em = framed('capeemb', mirror(poly([[0, 0.13], [0.06, 0.08], [0.12, 0.12], [0.09, 0.0], [0.11, -0.06], [0.04, -0.05], [0, -0.14]])), { frame: GOLD, fill: c2, depth: 0.02, w: 0.01, glow: B.tier >= 3 ? c2 : undefined, bend: 0.3 });
        em.position.set(0, 0.12, -0.27);
        em.rotation.y = Math.PI;
        em.rotation.x = 0.12;
        m.add(em);
      }
    }
    S2.push(m);
    out.cape = m;
  }
}

// ------------------------------------------------------------------ Prunk-Rüstung (Stufe 1–3)
// Teile aus Rahmen+Einlage: Schulterpanzer, Brustplatte mit Emblem, Beinschienen-Platten, Armschienen, Kniepanzer.
const BASIS = (x, y, z) => new THREE.Matrix4().makeBasis(x, y, z);
// flache Platte (Form in XY) so ausrichten: Form-Oben -> up, Flächennormale -> face
function orient(obj, up, face) {
  const y = up.clone().normalize(), z = face.clone().normalize();
  const x = y.clone().cross(z).normalize();
  obj.quaternion.setFromRotationMatrix(BASIS(x, y, z.crossVectors(x, y)));
  return obj;
}
const SHIELD = mirror(poly([[0, 0.1], ['q', 0.1, 0.1, 0.12, 0.0], ['q', 0.1, -0.07, 0, -0.11]]));
const SHIELD_SPIKY = mirror(poly([[0, 0.11], [0.05, 0.1], [0.07, 0.16], [0.09, 0.08], [0.15, 0.1], [0.12, 0.0], [0.17, -0.04], [0.09, -0.07], [0, -0.12]]));
const CLAW = poly([[0, 0], [0.03, 0.05], [0.02, 0.18], [0.09, 0.07], [0.06, 0.0]]);

function ornPauldron(s, t, P) {
  const g = new THREE.Group();
  const base = V(s * 0.2, 1.39, -0.035);
  const layers = t >= 3 ? 3 : t >= 2 ? 2 : 1;
  for (let i = layers - 1; i >= 0; i--) {
    const sc = 1.25 - i * 0.18 + (t >= 3 ? 0.2 : 0);
    const plate = framed('pl' + (t >= 2 ? 'S' : 'R') + i, t >= 2 && i === 0 ? SHIELD_SPIKY : SHIELD, { frame: P.frame, fill: i === 0 ? P.fill : P.fill2, rim: t >= 2 && i === 0 ? P.rim : null, glow: P.glow, rimGlow: P.glow, depth: 0.022, w: 0.012, bend: 0.13 });
    plate.scale.setScalar(sc);
    const pos = base.clone().add(V(s * (0.02 + i * 0.03), -i * 0.045, 0));
    plate.position.copy(pos);
    orient(plate, V(s, -0.35 - i * 0.25, 0), V(s * (0.45 + i * 0.25), 1, 0));
    g.add(plate);
  }
  if (P.lion) {
    // Löwenkopf auf dem Schulterpanzer: Mähne aus Zacken, goldenes Gesicht, glühende Augen
    const lion = new THREE.Group();
    const mane = framed('lmane', poly(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = i % 2 ? 0.062 : 0.092; return [Math.cos(a) * r, Math.sin(a) * r * 1.05]; })), { frame: GOLD, fill: P.fill, rim: P.rim, depth: 0.02, w: 0.01, bend: 0.1 });
    lion.add(mane);
    const face = framed('lface', mirror(poly([[0, 0.052], [0.03, 0.05], [0.046, 0.022], [0.042, -0.012], ['q', 0.03, -0.05, 0, -0.06]])), { frame: GOLD_D, fill: '#e8b04a', depth: 0.03, w: 0.008 });
    face.position.z = 0.012; lion.add(face);
    for (const e of [1, -1]) { const ey = gem(P.gem, 0.011); ey.position.set(e * 0.019, 0.016, 0.05); lion.add(ey); }
    const nose = framed('lnose', mirror(poly([[0, 0.012], [0.016, 0.008], [0, -0.014]])), { frame: '#3a1a10', fill: '#5a2a18', depth: 0.02, w: 0.004 });
    nose.position.set(0, -0.012, 0.045); lion.add(nose);
    for (const e of [1, -1]) { const ear = framed('lear', mirror(poly([[0, 0.03], [0.02, 0.0], [0, -0.005]])), { frame: GOLD, fill: P.fill2, depth: 0.02, w: 0.006 }); ear.position.set(e * 0.04, 0.05, 0.02); ear.rotation.z = -e * 0.5; lion.add(ear); }
    lion.position.copy(base).add(V(s * 0.1, 0.0, 0.05));
    orient(lion, V(-s * 0.3, 0.5, 1), V(s * 0.55, 0.75, 0.35));
    lion.scale.setScalar(t >= 3 ? 1.6 : 1.3);
    g.add(lion);
  }
  const gm = setGem(P.gem, 0.022 + t * 0.004, P.frame);
  gm.position.copy(base).add(V(s * 0.07, 0.035 + t * 0.008, 0.0));
  orient(gm, V(0, 0, 1), V(s * 0.6, 1, 0));
  g.add(gm);
  if (t >= 2 && !P.lion) for (const [dz, len] of t >= 3 ? [[-0.07, 1.25], [0, 1.6], [0.07, 1.25]] : [[-0.05, 1], [0.05, 1]]) {
    const cl = framed('claw', CLAW, { frame: P.frame, fill: P.fill, depth: 0.018, w: 0.008 });
    cl.scale.setScalar(len);
    cl.position.copy(base).add(V(s * 0.08, 0.04, dz));
    orient(cl, V(s * 0.9, 0.9, dz * 4), V(0, 0, 1));
    cl.scale.x *= s;
    g.add(cl);
  }
  return g;
}
const BREAST = mirror(poly([[0, 0.17], [0.1, 0.16], ['q', 0.16, 0.12, 0.15, 0.02], [0.12, -0.08], [0.06, -0.15], [0, -0.17]]));
const EMBLEMS = {
  wing: mirror(poly([[0, 0.06], [0.03, 0.03], [0.1, 0.07], [0.08, 0.02], [0.11, 0.0], [0.06, -0.01], [0.03, -0.05], [0, -0.07]])),
  diamond: mirror(poly([[0, 0.07], [0.05, 0], [0, -0.07]])),
  crest: mirror(poly([[0, 0.07], [0.04, 0.06], [0.06, 0.08], [0.06, 0.0], ['q', 0.05, -0.05, 0, -0.08]])),
};
const TASSET = mirror(poly([[0, 0.05], [0.07, 0.05], [0.07, -0.08], [0.03, -0.14], [0, -0.16]]));
const TABARD = mirror(poly([[0, 0.04], [0.075, 0.04], [0.08, -0.22], [0.05, -0.3], [0, -0.36]]));
const TAIL = poly([[0, 0.04], [0.1, 0.04], [0.11, -0.24], [0.075, -0.4], [0.04, -0.31], [0, -0.33]]);
const FIN = poly([[0, 0], [0.04, 0.02], [0.12, 0.12], [0.06, 0.01], [0.05, -0.05], [0, -0.04]]);

export function ornament(B, out, t, cls) {
  const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
  const metal = B.s === 'robe' || B.s === 'vestment' || t >= 2 ? GOLD : B.s === 'leather' || B.s === 'vest' ? '#b8894a' : STEEL;
  const P = { frame: metal, fill: c, fill2: shadeHex(c, -0.25), rim: shadeHex(c, 0.35), emb: c2, gem: B.gem || (B.s === 'plate' ? '#e0303a' : c2), glow: t >= 3 ? c2 : undefined };
  if (B.s === 'plate' || B.s === 'leather' || B.s === 'jacket') { P.fill = t >= 2 ? c2 : c; P.fill2 = shadeHex(P.fill, -0.3); P.rim = shadeHex(P.fill, 0.4); P.emb = t >= 2 ? c : c2; }
  P.lion = B.lion || (t >= 3 && (B.s === 'plate' || B.s === 'jacket'));
  // Schulterpanzer ersetzen die einfachen
  out.LeftArm.length = 0; out.RightArm.length = 0;
  const big = B.s === 'plate' || B.s === 'jacket' || t >= 2;
  if (B.s !== 'vest' || t >= 2) for (const s of [1, -1]) (s > 0 ? out.LeftArm : out.RightArm).push(ornPauldron(s, big ? t : Math.min(t, 1), P));
  // Brustplatte mit Emblem (nicht bei Roben unter Stufe 2)
  if (B.s === 'plate' || B.s === 'leather' || B.s === 'jacket' || t >= 2) {
    const bp = framed('breast' + B.s, BREAST, { frame: metal, fill: B.s === 'plate' ? c : P.fill2, rim: t >= 2 ? (B.s === 'plate' ? P.fill : P.rim) : null, depth: 0.02, w: 0.011, bend: 0.21 });
    bp.position.set(0, 1.25, 0.15);
    bp.scale.set(t >= 3 ? 1.1 : 1, 1, 1);
    out.Spine1.push(bp);
    const em = framed('emb' + (t >= 3 ? 'wing' : t >= 2 ? 'crest' : 'diamond'), EMBLEMS[t >= 3 ? 'wing' : t >= 2 ? 'crest' : 'diamond'], { frame: GOLD, fill: P.emb, depth: 0.03, w: 0.008, glow: P.glow });
    em.position.set(0, 1.27, 0.19);
    em.scale.setScalar(t >= 3 ? 1.15 : 1.0);
    out.Spine1.push(em);
    const g2 = setGem(P.gem, 0.022, GOLD); g2.position.set(0, 1.27, 0.21); out.Spine1.push(g2);
  }
  // Beinplatten (Tassets) vorne und seitlich
  if (B.s === 'plate' || B.s === 'leather' || B.s === 'jacket' || t >= 2) {
    const n = t >= 3 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.55;
      const ts = framed('tasset', TASSET, { frame: metal, fill: i % 2 ? P.fill2 : P.fill, depth: 0.016, w: 0.01, bend: 0.25 });
      ts.position.set(Math.sin(a) * 0.2, 0.93, Math.cos(a) * 0.17 - 0.01);
      ts.rotation.y = a;
      ts.rotation.x = -0.12;
      ts.scale.setScalar(t >= 3 ? 1.25 : 1.1);
      out.Hips.push(ts);
    }
  }
  // Wappenrock vorne und (ohne Umhang) Rockschöße hinten: lange NosTale-Silhouette
  if (t >= 2 && (B.s === 'plate' || B.s === 'jacket' || B.s === 'leather')) {
    const tab = framed('tabard', TABARD, { frame: metal, fill: P.fill, rim: t >= 3 ? P.rim : null, glow: P.glow, rimGlow: P.glow, depth: 0.016, w: 0.012, bend: 0.22 });
    tab.position.set(0, 0.9, 0.165);
    tab.rotation.x = -0.1;
    out.Hips.push(tab);
    const te = setGem(P.gem, 0.02, GOLD); te.position.set(0, 0.86, 0.19); out.Hips.push(te);
    if (!B.cape) for (const s of [1, -1]) {
      const tl = framed('tail', TAIL, { frame: metal, fill: P.fill2, rim: t >= 3 ? P.fill : null, depth: 0.016, w: 0.011, bend: 0.18 });
      tl.position.set(s * 0.085, 0.93, -0.17);
      tl.rotation.set(0.16, Math.PI, 0);
      tl.scale.x = s;
      out.Hips.push(tl);
    }
  }
  // Armschienen mit Flosse
  for (const s of [1, -1]) {
    const arr = s > 0 ? out.LeftForeArm : out.RightForeArm;
    const fin = framed('fin', FIN, { frame: metal, fill: P.fill, depth: 0.016, w: 0.009 });
    fin.position.set(s * 0.39, 1.04, -0.04);
    orient(fin, V(s * 0.6, 0.6, -0.4), V(0, 0, 1));
    fin.scale.set(s * (t >= 3 ? 1.5 : 1.1), t >= 3 ? 1.5 : 1.1, 1);
    arr.push(fin);
  }
}
// Kniepanzer für Stiefel ab Stufe 1
export function ornBoots(F, out, t) {
  if (!t) return;
  const metal = t >= 2 ? GOLD : STEEL;
  for (const s of [1, -1]) {
    const k = s > 0 ? 'Left' : 'Right';
    const kp = framed('knee' + (t >= 2 ? 's' : 'r'), t >= 2 ? SHIELD_SPIKY : SHIELD, { frame: metal, fill: F.c2 || F.c, depth: 0.018, w: 0.011, bend: 0.1 });
    kp.scale.setScalar(t >= 3 ? 0.85 : 0.7);
    kp.position.set(s * 0.15, 0.53, 0.085);
    out[k + 'Leg'].push(kp);
    const cuff = framed('cuff', mirror(poly([[0, 0.03], [0.1, 0.035], [0.11, -0.02], [0, -0.03]])), { frame: metal, fill: F.c, depth: 0.014, bend: 0.1 });
    cuff.position.set(s * 0.18, 0.4, 0.09);
    out[k + 'Leg'].push(cuff);
  }
}

// ------------------------------------------------------------------ Klassen-Prunk (statt der allgemeinen Schildpanzer)
const LEAF = mirror(poly([[0, 0.13], ['q', 0.07, 0.08, 0.06, -0.02], ['q', 0.03, -0.09, 0, -0.12]]));
const WINGP = poly([[0, 0], [0.05, 0.05], ['q', 0.14, 0.1, 0.24, 0.06], [0.17, 0.02], [0.22, -0.02], [0.13, -0.03], [0.17, -0.08], [0.07, -0.05]]);
const STARTIP = mirror(poly([[0, 0.16], [0.03, 0.04], [0.035, 0.0], [0, -0.02]]));
const SUN = poly(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 0.05 : 0.085; return [Math.cos(a) * r, Math.sin(a) * r]; }));
const BOLT = poly([[0, 0], [0.05, 0.02], [0.08, 0.12], [0.1, 0.08], [0.2, 0.28], [0.12, 0.12], [0.1, 0.16], [0.07, 0.04]]);
const shoulderBase = (s) => V(s * 0.2, 1.39, -0.035);
// Gruppe um den Schulterpunkt vergrößern (kleine Figur: Teile müssen aus der Spielkamera gut zu sehen sein)
function grow(g, s, k) { const piv = new THREE.Group(), b = shoulderBase(s); piv.position.copy(b); g.position.sub(b); piv.add(g); piv.scale.setScalar(k); return piv; }
const CLASS_ORN = {
  // Faustkämpfer: zweiter, gezackter Panzer auf der linken Schulter, Gold am Kragen, Ki-Bänder auf dem Rücken
  gi(B, out, t) {
    const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
    const metal = t >= 2 ? GOLD : '#c9a46a';
    const plate = framed('giSh' + t, SHIELD_SPIKY, { frame: metal, fill: c2, rim: t >= 2 ? shadeHex(c2, 0.35) : null, depth: 0.022, w: 0.012, bend: 0.13, glow: t >= 3 ? c2 : undefined });
    plate.scale.setScalar(1.45 + t * 0.1); plate.position.copy(shoulderBase(1)).add(V(0.04, 0.02, 0));
    orient(plate, V(1, -0.45, 0), V(0.45, 1, 0)); out.LeftArm.push(plate);
    for (const sx of [1, -1]) { const v = box(metal, 0.016, 0.34, 0.026, V(sx * 0.072, 1.25, 0.17)); v.rotation.z = sx * 0.5; v.rotation.x = -0.12; out.Spine1.push(v); }
    const em = framed('giEm', SUN, { frame: metal, fill: c2, depth: 0.02, w: 0.008, glow: t >= 3 ? c2 : undefined }); em.position.set(0, 1.2, -0.19); em.rotation.y = Math.PI; out.Spine2.push(em);
    for (const [x, sd, len] of t >= 2 ? [[0.06, 0.3, 0.6], [-0.06, -0.3, 0.6], [0, 0, 0.75]] : [[0.05, 0.25, 0.5], [-0.05, -0.25, 0.5]]) out.Spine2.push(lock(t >= 3 ? '#ff7a2a' : c2, V(x, 1.4, -0.24), V(sd, -0.35, -1), V(0, 1, 0), len, 0.075, 0.016, -0.35, 0, t >= 3 ? { emissive: '#ff5a1a' } : undefined));
  },
  // Waldläufer: Blattschultern in Lagen, Kapuzenmantel, Federquasten am Gurt
  leather(B, out, t) {
    const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
    const metal = t >= 2 ? GOLD : '#b8894a';
    out.LeftArm.length = 0; out.RightArm.length = 0;
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const lf = framed('leafP', LEAF, { frame: metal, fill: i % 2 ? shadeHex(c, 0.15) : c, rim: t >= 3 ? '#b8ff7a' : null, rimGlow: t >= 3 ? '#b8ff7a' : undefined, depth: 0.018, w: 0.01, bend: 0.12 });
        lf.scale.setScalar(1.25 + t * 0.1 - i * 0.12);
        lf.position.copy(shoulderBase(s)).add(V(s * (0.03 + i * 0.03), -i * 0.04, -0.04 + i * 0.04));
        orient(lf, V(s, -0.3 - i * 0.35, -0.3 + i * 0.3), V(s * 0.5, 1, 0));
        g.add(lf);
      }
      (s > 0 ? out.LeftArm : out.RightArm).push(grow(g, s, 1.4));
    }
    out.Spine2.push(collar(shadeHex(c, -0.15), 0.16, 0.1, { open: true }));
    for (let k = 0; k < 3; k++) out.Hips.push(lock(k === 1 ? '#f4efe4' : c2, V(0.15 + k * 0.025, 0.98, 0.08 - k * 0.04), V(0.2, -1, 0), V(0, 0, 1), 0.2, 0.04, 0.01, 0.1, 0));
    if (t >= 2) for (const s of [1, -1]) { const tl = framed('leafT', LEAF, { frame: metal, fill: shadeHex(c, -0.2), depth: 0.016, w: 0.01, bend: 0.15 }); tl.scale.set(1.3, 2.4, 1); tl.position.set(s * 0.09, 0.78, -0.17); tl.rotation.set(0.15, Math.PI, s * 0.1); out.Hips.push(tl); }
  },
  // Priester: Heiligenschein, große Flügelschultern, Sonnenscheibe auf der Brust
  vestment(B, out, t) {
    const c2 = B.c2 || GOLD;
    const halo = part(geo('halo', () => new THREE.TorusGeometry(0.2, 0.014, 8, 40)), GOLD, { emissive: t >= 2 ? '#fff0a0' : undefined, ow: 0.004 });
    halo.position.set(0, 1.82, -0.25); out.Spine2.push(halo);
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      for (let i = 0; i < (t >= 2 ? 3 : 2); i++) {
        const w = framed('wingP', WINGP, { frame: GOLD, fill: i ? '#f4f0ff' : '#ffffff', rim: t >= 3 ? c2 : null, rimGlow: t >= 3 ? c2 : undefined, depth: 0.016, w: 0.009 });
        w.scale.set(s * (1.1 + t * 0.12 - i * 0.15), 1.1 + t * 0.12 - i * 0.15, 1);
        w.position.copy(shoulderBase(s)).add(V(s * 0.04, 0.03 - i * 0.05, -0.06 - i * 0.02));
        w.rotation.set(0, -s * 0.35, s * (0.25 - i * 0.35));
        g.add(w);
      }
      (s > 0 ? out.LeftArm : out.RightArm).push(grow(g, s, 1.35));
    }
    const sun = framed('sunP', SUN, { frame: GOLD, fill: c2, depth: 0.02, w: 0.01, glow: t >= 3 ? c2 : undefined }); sun.scale.setScalar(1.2); sun.position.set(0, 1.27, 0.18); out.Spine1.push(sun);
    const g2 = setGem('#7fe9ff', 0.024, GOLD); g2.position.set(0, 1.27, 0.205); out.Spine1.push(g2);
  },
  // Magier: hoher Sternenkragen, schwebende Runensteine, Zauberbuch an der Hüfte, Runenring
  robe(B, out, t) {
    const c = B.c, c2 = B.c2 || GOLD;
    for (let i = -2; i <= 2; i++) {
      const tip = framed('starTip', STARTIP, { frame: GOLD, fill: i % 2 ? shadeHex(c, -0.2) : c2, depth: 0.016, w: 0.008, glow: t >= 3 ? c2 : undefined });
      const a = i * 0.42;
      tip.position.set(Math.sin(a) * 0.15, 1.47, -0.03 - Math.cos(a) * 0.11);
      tip.rotation.set(-0.3 * Math.cos(a), a + Math.PI, 0);
      tip.scale.setScalar(1 + t * 0.12 - Math.abs(i) * 0.12);
      out.Spine2.push(tip);
    }
    for (const s of [1, -1]) out.Spine2.push(gem(c2, 0.035 + t * 0.006).translateX(s * 0.36).translateY(1.5 + (s > 0 ? 0.05 : -0.02)).translateZ(-0.05));
    const book = new THREE.Group();
    book.add(box(shadeHex(c, -0.35), 0.05, 0.16, 0.12, V(0, 0, 0)), box('#f4ecd8', 0.04, 0.14, 0.11, V(0.008, 0, 0), { outline: false }));
    for (const [y, z] of [[0.07, 0.05], [-0.07, 0.05], [0.07, -0.05], [-0.07, -0.05]]) book.add(box(GOLD, 0.056, 0.025, 0.025, V(0, y, z), { ow: 0.003 }));
    book.add(setGem(c2, 0.016, GOLD).translateX(-0.03));
    book.position.set(0.2, 0.92, 0.04); book.rotation.z = 0.15; out.Hips.push(book);
    if (t >= 2) { const ring = part(geo('runering', () => new THREE.TorusGeometry(0.36, 0.009, 6, 48)), c2, { emissive: c2, outline: false }); ring.rotation.x = Math.PI / 2 + 0.25; ring.position.set(0, 0.85, -0.02); out.Hips.push(ring); }
  },
};

// ------------------------------------------------------------------ Set-Silhouetten: jedes Set hat eigene, große Teile
const BONE = '#ece6d4';
function skull(p, r, eye, out) {
  const g = new THREE.Group(); g.position.copy(p);
  g.add(sphere(BONE, V(0, 0, 0), r, 1, 0.92, 1.05));
  g.add(box(BONE, r * 1.1, r * 0.45, r * 0.9, V(0, -r * 0.75, r * 0.15)));
  for (const e of [1, -1]) { g.add(sphere('#1a1020', V(e * r * 0.38, r * 0.05, r * 0.82), r * 0.26, 1, 1, 0.5, { outline: false })); g.add(sphere(eye, V(e * r * 0.38, r * 0.05, r * 0.95), r * 0.1, 1, 1, 1, { emissive: eye, outline: false })); }
  return g;
}
const PROC_SETS = new Set(['koralle', 'frost', 'himmel']);
function setSignature(d, B, out, t, keep = false) {
  const S1 = out.Spine1, S2 = out.Spine2 || (out.Spine2 = []), H = out.Hips, LA = out.LeftArm, RA = out.RightArm;
  const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
  // keep: Ärmel des Modells behalten und die Schulterteile nur dazulegen
  const sides = (fn, k = 1.45) => { if (!keep) { LA.length = 0; RA.length = 0; } LA.push(grow(fn(1), 1, k)); RA.push(grow(fn(-1), -1, k)); };
  const glow = t >= 3;
  switch (d) {
    case 'puschel': {   // dicker Flauschkragen, Flauschschultern, Bommelschwanz
      for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; S2.push(sphere(k % 2 ? '#ffe38a' : '#fff6dc', V(Math.sin(a) * 0.15, 1.44 + (k % 2) * 0.015, -0.02 + Math.cos(a) * 0.125), 0.058)); }
      sides((s) => { const g = new THREE.Group(); for (let k = 0; k < 7; k++) { const a = k * 0.9; g.add(sphere(k % 2 ? '#fff6dc' : '#ffe38a', shoulderBase(s).add(V(s * (0.04 + Math.cos(a) * 0.04), 0.02 + Math.sin(a) * 0.03, Math.sin(a * 1.7) * 0.05)), 0.055 + (k % 3) * 0.008)); } return g; });
      { const tail = new THREE.Group(); tail.userData.rigid = true; for (let k = 0; k < 5; k++) tail.add(sphere(k ? '#fff6dc' : '#ffe38a', V(Math.sin(k * 1.3) * (k ? 0.07 : 0), 0.95 + Math.cos(k * 1.3) * (k ? 0.06 : 0), -0.27), k ? 0.07 : 0.1)); H.push(tail); }
      for (const s of [1, -1]) { const g = new THREE.Group(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.add(sphere('#fff6dc', V(s * 0.43 + Math.cos(a) * 0.05, 0.99, Math.sin(a) * 0.05), 0.032)); } (s > 0 ? out.LeftForeArm : out.RightForeArm).push(g); }
      break;
    }
    case 'wolf': {      // Pelzmantel, Wolfskopf auf der Schulter, buschiger Schwanz
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; S2.push(lock(k % 3 ? '#8e9bb0' : '#e8ecf2', V(Math.sin(a) * 0.16, 1.45, -0.02 + Math.cos(a) * 0.13), V(Math.sin(a) * 0.8, -0.45, Math.cos(a) * 0.8), V(0, 1, 0), 0.27, 0.095, 0.026, 0.45, 0)); }
      sides((s) => {
        const g = new THREE.Group(), b = shoulderBase(s).add(V(s * 0.03, 0.04, 0.0));
        if (s > 0) {
          g.add(sphere('#8e9bb0', b, 0.1, 1, 0.85, 1.05));
          g.add(sphere('#c9d0dc', b.clone().add(V(0, -0.02, 0.1)), 0.055, 1, 0.75, 1.3));
          g.add(sphere('#2a2430', b.clone().add(V(0, 0.0, 0.17)), 0.018, 1, 1, 1, { outline: false }));
          for (const e of [1, -1]) { g.add(spike('#8e9bb0', b.clone().add(V(e * 0.05, 0.07, -0.02)), V(e * 0.3, 1, -0.2), 0.08, 0.03)); g.add(sphere('#ffd23a', b.clone().add(V(e * 0.04, 0.03, 0.085)), 0.014, 1, 1, 1, { emissive: '#ffb020', outline: false })); g.add(spike('#fffaf0', b.clone().add(V(e * 0.025, -0.06, 0.12)), V(0, -1, 0.3), 0.04, 0.009)); }
        } else for (let k = 0; k < 5; k++) g.add(lock(k % 2 ? '#e8ecf2' : '#8e9bb0', b.clone().add(V(0, 0.03, -0.06 + k * 0.03)), V(s, -0.3, 0), V(0, 1, 0), 0.14, 0.055, 0.02, 0.3, 0));
        return g;
      });
      { const tail = new THREE.Group(); tail.userData.rigid = true;   // fest an der Hüfte, nicht an die Beine gebunden
        tail.add(lock('#8e9bb0', V(0, 0.96, -0.2), V(0, -0.25, -1), V(0, 1, 0), 0.62, 0.15, 0.07, -0.8, 0), lock('#e8ecf2', V(0, 0.95, -0.24), V(0, -0.3, -1), V(0, 1, 0), 0.5, 0.08, 0.05, -0.9, 0)); H.push(tail); }
      for (let k = -2; k <= 2; k++) S1.push(spike('#f6f0d8', V(k * 0.04, 1.3 - Math.abs(k) * 0.015, 0.17), V(0, -1, 0.15), 0.07, 0.016));
      break;
    }
    case 'sporen': {    // Pilzhüte als Schulterpanzer, Pilzgruppe auf dem Rücken, leuchtende Sporen, Ranken
      const cap = (p, r, col) => { const g = new THREE.Group(); const m = part(geo('mcap', () => new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), col, { ow: 0.006 }); m.scale.set(r, r * 0.62, r); m.position.copy(p); g.add(m); for (let k = 0; k < 6; k++) { const a = k * 1.1, q = 0.35 + (k % 3) * 0.2; g.add(sphere('#fff6e8', p.clone().add(V(Math.cos(a) * r * q, r * 0.6 * Math.sqrt(1 - q * q * 0.8), Math.sin(a) * r * q)), r * 0.13, 1, 0.45, 1, { outline: false })); } return g; };
      sides((s) => { const g = cap(shoulderBase(s).add(V(s * 0.03, 0.02, 0)), 0.15, '#de4a4a'); return g; });
      for (const [x, y, r, h] of [[0.1, 1.62, 0.15, 0.3], [-0.12, 1.52, 0.11, 0.22], [0.0, 1.36, 0.09, 0.14]]) { S2.push(rod('#fff6e8', V(x * 0.6, y - h, -0.2), V(x, y, -0.3), 0.035, 0.045)); S2.push(cap(V(x, y, -0.3), r, x > 0 ? '#de4a4a' : c)); }
      for (let k = 0; k < 7; k++) S2.push(sphere('#e0c8ff', V(Math.sin(k * 1.7) * 0.32, 1.05 + k * 0.08, Math.cos(k * 1.7) * 0.27), 0.028 + (k % 3) * 0.008, 1, 1, 1, { emissive: '#c08cff', outline: false }));
      for (const [y, tilt] of [[1.08, 0.3], [1.3, -0.25]]) { const v = trim('#5d8a3a', y, 0.19, 0.012); v.rotation.x = Math.PI / 2 + tilt; S1.push(v); }
      break;
    }
    case 'kiesel': {    // Felsbrocken-Schultern mit glühenden Kristallen, Steinbrust, Kristalle aus dem Rücken
      const stone = (p, r, col = '#8a8278') => { const m = part(geo('kstone', () => new THREE.DodecahedronGeometry(1, 0)), col, { ow: 0.006 }); m.position.copy(p); m.scale.set(r * 1.15, r * 0.85, r); m.rotation.set(p.x * 9, p.y * 7, p.z * 5); return m; };
      const cry = '#ff8a4a';
      sides((s) => { const g = new THREE.Group(), b = shoulderBase(s); g.add(stone(b.clone().add(V(s * 0.03, 0.02, 0)), 0.12), stone(b.clone().add(V(s * 0.09, -0.04, 0.06)), 0.07, '#9a9288'), stone(b.clone().add(V(s * 0.07, -0.03, -0.07)), 0.075, '#7a7268')); for (const [dz, len] of [[0.02, 0.18], [-0.05, 0.12]]) g.add(spike(cry, b.clone().add(V(s * 0.06, 0.08, dz)), V(s * 0.5, 1, dz * 4), len, 0.035, { emissive: '#ff6a2a' })); return g; });
      const chest = stone(V(0, 1.25, 0.15), 0.13); chest.scale.z = 0.05; S1.push(chest);
      S1.push(sphere(cry, V(0, 1.26, 0.2), 0.04, 1, 1.3, 0.6, { emissive: '#ff6a2a' }));
      for (const [x, ang, len] of [[0.08, 0.45, 0.42], [-0.08, -0.5, 0.36], [0, 0.05, 0.52], [0.15, 0.9, 0.26], [-0.15, -0.9, 0.24]]) S2.push(spike(cry, V(x, 1.28, -0.22), V(Math.sin(ang), 1.3, -0.5), len, 0.06, { emissive: '#ff6a2a' }));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; H.push(stone(V(Math.sin(a) * 0.19, 1.0, Math.cos(a) * 0.16), 0.04, k % 2 ? '#9a9288' : '#7a7268')); }
      break;
    }
    case 'irrlicht': {  // hohe Geisterkapuze, schwebende Irrlichter, Geisterschals, Laterne
      S2.push(collar(shadeHex(c, -0.15), 0.2, 0.12, { open: true }));
      sides((s) => { const g = new THREE.Group(); for (let k = 0; k < 3; k++) g.add(sphere('#9fffe8', V(s * (0.3 + k * 0.045), 1.46 + k * 0.08, -0.1 + k * 0.07), 0.04 - k * 0.006, 1, 1, 1, { emissive: '#9fffe8', outline: false })); return g; });
      for (const s of [1, -1]) S2.push(lock('#9fffe8', V(s * 0.17, 1.44, -0.16), V(s * 0.45, -0.4, -1), V(0, 1, 0), 0.85, 0.1, 0.014, -0.5, s * 0.25, { emissive: '#4ad8c0' }));
      const lan = new THREE.Group();
      lan.add(rod('#2a3a3a', V(0, 0.07, 0), V(0, 0.12, 0), 0.008), box('#2a3a3a', 0.07, 0.012, 0.07, V(0, 0.06, 0)), box('#2a3a3a', 0.07, 0.012, 0.07, V(0, -0.06, 0)));
      lan.add(sphere('#bffff0', V(0, 0, 0), 0.045, 1, 1.2, 1, { emissive: '#9fffe8', outline: false }));
      lan.position.set(-0.22, 0.9, 0.06); H.push(lan);
      break;
    }
    case 'sturm': {     // Blitzklingen auf den Schultern, große Blitzflügel auf dem Rücken
      const metal = t >= 2 ? GOLD : STEEL;
      sides((s) => { const g = new THREE.Group(); for (let i = 0; i < 2; i++) { const b = framed('boltP', BOLT, { frame: metal, fill: c2, depth: 0.018, w: 0.01, glow: c2 }); b.scale.set(s * (1.1 - i * 0.25), 1.1 - i * 0.25, 1); b.position.copy(shoulderBase(s)).add(V(s * 0.02, 0.0 - i * 0.04, -0.03 + i * 0.06)); b.rotation.set(0, -s * 0.5, -s * (0.2 + i * 0.5)); g.add(b); } return g; });
      for (const s of [1, -1]) { const w = framed('boltW', BOLT, { frame: metal, fill: c2, rim: '#ffffff', rimGlow: glow ? '#ffffff' : undefined, depth: 0.02, w: 0.012, glow: c2 }); w.scale.set(s * 3.0, 3.0, 1); w.position.set(s * 0.05, 1.3, -0.27); w.rotation.set(0.3, s * 0.4 + Math.PI, 0); w.scale.x *= -1; S2.push(w); }
      const em = framed('boltE', BOLT, { frame: metal, fill: c2, depth: 0.02, w: 0.01, glow: c2 }); em.position.set(-0.08, 1.15, 0.17); em.scale.setScalar(0.9); S1.push(em);
      break;
    }
    case 'koralle': {   // Muschel-Schulterpanzer mit Korallenästen, Perlenkette, Seetang-Schärpe, Korallenfächer am Rücken
      const shell = (p, r, s) => { const g = new THREE.Group(); const m = part(geo('scallop', () => new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), '#ffd0c0', { ow: 0.006 }); m.scale.set(r, r * 0.55, r * 1.1); m.position.copy(p); m.rotation.z = -s * 0.5; g.add(m); for (let k = -2; k <= 2; k++) g.add(rod('#e8a090', p.clone().add(V(0, r * 0.45, 0)), p.clone().add(V(s * Math.cos(k * 0.5) * r * 0.9, r * 0.1, Math.sin(k * 0.5) * r)), 0.008)); return g; };
      sides((s) => { const g = new THREE.Group(), b = shoulderBase(s).add(V(s * 0.03, 0.03, 0)); g.add(shell(b, 0.15, s)); for (let k = 0; k < 3; k++) { g.add(spike('#ff7a6a', b.clone().add(V(s * 0.04, 0.06, -0.06 + k * 0.06)), V(s * 0.4, 1, (k - 1) * 0.4), 0.15 - k * 0.02, 0.022)); g.add(sphere(c2, b.clone().add(V(s * (0.08 + k * 0.01), 0.2 - k * 0.02, -0.06 + k * 0.06)), 0.022, 1, 1, 1, { emissive: c2, outline: false })); } return g; });
      for (let k = 0; k < 11; k++) { const a = -1.1 + (k / 10) * 2.2; S2.push(sphere('#ffe8f0', V(Math.sin(a) * 0.15, 1.42 - Math.cos(a) * 0.05, 0.02 + Math.cos(a) * 0.13), 0.022, 1, 1, 1, { outline: false })); }
      S1.push(sphere(c2, V(0, 1.31, 0.18), 0.045, 1, 1.2, 0.7, { emissive: c2 }));
      for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.35; S2.push(spike(k % 2 ? '#ff9ad0' : '#ff7a6a', V(Math.sin(a) * 0.1, 1.3, -0.22), V(Math.sin(a) * 1.4, 1, -0.4), 0.34 - Math.abs(k - 2) * 0.06, 0.035)); }
      for (const [y, tilt] of [[1.12, 0.35]]) { const v = trim('#2fa06a', y, 0.19, 0.016); v.rotation.x = Math.PI / 2 + tilt; S1.push(v); }
      break;
    }
    case 'frost': {     // Eiskristall-Schultern, Frostflügel aus Eisspitzen, Eisbrosche, Schneepelz am Kragen
      const ice = '#d8f0ff', em = c2;
      sides((s) => { const g = new THREE.Group(), b = shoulderBase(s).add(V(s * 0.03, 0.04, 0)); g.add(sphere('#f4faff', b, 0.09, 1.2, 0.7, 1.1)); for (const [dz, len, k] of [[-0.06, 0.2, 0.3], [0.0, 0.28, 0], [0.06, 0.2, -0.3]]) g.add(spike(ice, b.clone().add(V(s * 0.04, 0.05, dz)), V(s * 0.7, 1, k), len, 0.034, { emissive: em })); return g; });
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; S2.push(sphere(k % 2 ? '#ffffff' : '#e8f4ff', V(Math.sin(a) * 0.16, 1.44, -0.02 + Math.cos(a) * 0.13), 0.045)); }
      for (const s of [1, -1]) for (let k = 0; k < 4; k++) S2.push(spike(k % 2 ? '#ffffff' : ice, V(s * 0.08, 1.32 - k * 0.07, -0.22), V(s * (1.2 - k * 0.15), 0.9 - k * 0.35, -0.5), 0.42 - k * 0.07, 0.04, { emissive: glow ? em : undefined }));
      S1.push(spike(ice, V(0, 1.24, 0.18), V(0, 1, 0.2), 0.1, 0.04, { emissive: em }), spike(ice, V(0, 1.24, 0.18), V(0, -1, 0.2), 0.07, 0.035, { emissive: em }));
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; H.push(spike(ice, V(Math.sin(a) * 0.2, 0.98, Math.cos(a) * 0.17), V(Math.sin(a) * 0.3, -1, Math.cos(a) * 0.3), 0.09, 0.025)); }
      break;
    }
    case 'himmel': {    // Federschultern, ausgebreitete Lichtflügel, Sternbrosche
      const feather = (p, dir, len, w, col, em) => lock(col, p, dir, V(0, 1, 0), len, w, 0.016, 0.25, 0, em ? { emissive: em } : {});
      sides((s) => { const g = new THREE.Group(), b = shoulderBase(s).add(V(s * 0.03, 0.05, 0)); g.add(sphere(GOLD, b, 0.06, 1.2, 0.6, 1.1)); for (let k = 0; k < 5; k++) g.add(feather(b.clone().add(V(s * 0.01, 0.01, -0.08 + k * 0.04)), V(s, 0.34 - k * 0.12, -0.1 + k * 0.05), 0.2 - k * 0.012, 0.05, k % 2 ? '#dff0ff' : '#fffaf0')); g.add(sphere(c2, b.clone().add(V(s * 0.02, 0.03, 0.05)), 0.028, 1, 1.2, 0.8, { emissive: c2 })); return g; });
      for (const s of [1, -1]) { const w = new THREE.Group(); w.userData.rigid = true;
        for (let k = 0; k < 7; k++) { const a = 1.0 - k * 0.36; w.add(lock(k % 2 ? '#fff0c0' : '#ffffff', V(s * (0.07 + k * 0.006), 1.33 - k * 0.03, -0.2 - k * 0.006), V(s * Math.cos(a), Math.sin(a), -0.32), V(0, 0, -1), 0.66 - Math.abs(k - 2) * 0.07, 0.15, 0.022, 0.12, 0, { emissive: k % 2 ? '#8a6a20' : '#5a7a9a' })); }
        w.add(sphere(GOLD, V(s * 0.08, 1.31, -0.2), 0.05, 1, 1.3, 0.8), sphere(c2, V(s * 0.08, 1.31, -0.235), 0.026, 1, 1.3, 0.8, { emissive: c2 })); S2.push(w); }
      S1.push(spike('#fff6d0', V(0, 1.29, 0.18), V(0, 1, 0.15), 0.09, 0.03, { emissive: '#ffe08a' }), spike('#fff6d0', V(0, 1.29, 0.18), V(0, -1, 0.15), 0.12, 0.03, { emissive: '#ffe08a' }));
      for (const s of [1, -1]) S1.push(spike('#fff6d0', V(0, 1.29, 0.18), V(s, 0, 0.15), 0.06, 0.024, { emissive: '#ffe08a' }));
      break;
    }
    case 'nachtfels': { // Totenkopf-Schultern, Rippenpanzer, Seelenflammen, Knochendornen am Rücken
      sides((s) => { const g = new THREE.Group(), b = shoulderBase(s).add(V(s * 0.04, 0.05, 0)); g.add(skull(b, 0.085, '#b06aff')); for (let k = 0; k < 3; k++) g.add(spike(BONE, b.clone().add(V(s * 0.03, 0.04, -0.07 + k * 0.05)), V(s * 0.6, 1, -0.2), 0.13, 0.022)); g.add(spike('#b06aff', b.clone().add(V(s * 0.02, 0.08, -0.02)), V(s * 0.2, 1, -0.3), 0.16, 0.03, { emissive: '#9b4dd6', outline: false })); return g; });
      for (let k = 0; k < 4; k++) { const rib = part(geo('rib', () => new THREE.TorusGeometry(0.17, 0.013, 6, 20, Math.PI * 0.75)), BONE, { ow: 0.004 }); rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.125 + Math.PI / 2 - Math.PI * 0.375 + Math.PI * 0.25 - Math.PI * 0.25); rib.rotation.z = Math.PI * 0.125; rib.position.set(0, 1.1 + k * 0.065, 0.02); rib.scale.set(1.02, 0.95, 1); S1.push(rib); }
      S1.push(rod(BONE, V(0, 1.06, 0.18), V(0, 1.34, 0.18), 0.018));
      for (let k = 0; k < 5; k++) S2.push(spike(BONE, V(0, 1.4 - k * 0.07, -0.2), V(0, 0.7, -1), 0.2 - k * 0.02, 0.035));
      S1.push(skull(V(0, 1.0, 0.2), 0.045, '#b06aff'));
      break;
    }
  }
  // Prunk zusätzlich: höhere Stufen bekommen Goldsaum am Kragen
  if (t >= 2 && d !== 'puschel') S2.push(trim(GOLD, 1.44, 0.13, 0.01));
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
  const orn = buildOrnateWeapon(W);
  if (orn) { orn.userData.w = W.w; return orn; }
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

function basicShield(c, c2) {
  const g = new THREE.Group();
  const s = part(flat((sh) => { sh.moveTo(0, 0.26); sh.quadraticCurveTo(0.22, 0.26, 0.2, 0.08); sh.quadraticCurveTo(0.18, -0.18, 0, -0.3); sh.quadraticCurveTo(-0.18, -0.18, -0.2, 0.08); sh.quadraticCurveTo(-0.22, 0.26, 0, 0.26); }, 'kshield', 0.04, 0.01), c);
  g.add(s);
  const rim = part(flat((sh) => { sh.moveTo(0, 0.29); sh.quadraticCurveTo(0.25, 0.29, 0.23, 0.08); sh.quadraticCurveTo(0.21, -0.2, 0, -0.34); sh.quadraticCurveTo(-0.21, -0.2, -0.23, 0.08); sh.quadraticCurveTo(-0.25, 0.29, 0, 0.29); const h = new THREE.Path(); h.moveTo(0, 0.26); h.quadraticCurveTo(-0.22, 0.26, -0.2, 0.08); h.quadraticCurveTo(-0.18, -0.18, 0, -0.3); h.quadraticCurveTo(0.18, -0.18, 0.2, 0.08); h.quadraticCurveTo(0.22, 0.26, 0, 0.26); sh.holes.push(h); }, 'kshieldrim', 0.05, 0.008), GOLD);
  g.add(rim);
  const emb = part(flat((sh) => { sh.moveTo(0, 0.16); sh.lineTo(0.05, 0.02); sh.lineTo(0.12, 0.0); sh.lineTo(0.05, -0.04); sh.lineTo(0, -0.2); sh.lineTo(-0.05, -0.04); sh.lineTo(-0.12, 0); sh.lineTo(-0.05, 0.02); }, 'kemblem', 0.02, 0.004), c2);
  emb.position.z = 0.03;
  g.add(emb);
  // Ursprung im Handballen. Der gepolsterte Griff verbindet die Faust mit dem Schildbuckel.
  for (const plate of g.children) plate.position.z += 0.145;
  g.add(rod('#603729', V(0, -0.115, 0), V(0, 0.115, 0), 0.023));
  for (const sign of [-1, 1]) {
    const y = sign * 0.103;
    g.add(rod(DARK, V(0, y, 0), V(0, y, 0.15), 0.024, 0.036));
    g.add(sphere(GOLD, V(0, y, 0), 0.029));
    for (const top of [-1, 1]) g.add(sphere(GOLD, V(sign * 0.155, top * 0.087, 0.173), 0.016));
  }
  g.add(sphere(GOLD, V(0, 0, 0.19), 0.065, 1, 1.15, 0.57));
  g.add(sphere(c, V(0, 0, 0.215), 0.046, 1, 1.24, 0.61));
  return g;
}

export function buildShield(body) {
  const c = body?.c || '#dde4ec', c2 = body?.c2 || '#2e5fa8';
  const shield = ARMOR?.[body?.cut]?.Shield;
  const g = shield ? new THREE.Group() : basicShield(c2, c);
  if (shield) g.add(tailored(shield, { c, c2, dye: body.dye }));
  const glove = gripGlove(body) || sphere('#683528', V(0, 0, 0), 0.066);
  glove.scale.x *= -1;
  g.add(glove);
  return g;
}
