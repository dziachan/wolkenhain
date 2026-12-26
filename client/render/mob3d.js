// Blender-Bestiarium mit prozeduralen Ersatzmodellen für Ladefehler.
import { sculpt } from './bestiary.js';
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

// ------------------------------------------------------------------ Arten
const BUILD = {
  puff(def) {
    const b = new THREE.Group();
    b.add(S(def.c, 0.55, 0, 0.58, 0, 1.05, 0.95, 1));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.add(S(def.c, 0.2, Math.cos(a) * 0.5, 0.58 + Math.sin(i * 2.1) * 0.25, Math.sin(a) * 0.45));
    }
    b.add(S(def.c2, 0.12, 0, 1.12, 0.02, 1, 1.4, 1));
    eyes(b, 0.19, 0.66, 0.48, 0.11);
    b.add(S('#ff9aa8', 0.07, 0.33, 0.5, 0.43, 1, 0.6, 0.4, { outline: false }));
    b.add(S('#ff9aa8', 0.07, -0.33, 0.5, 0.43, 1, 0.6, 0.4, { outline: false }));
    const legs = [S(def.c2, 0.12, 0.22, 0.08, 0.1, 1.2, 0.6, 1.4), S(def.c2, 0.12, -0.22, 0.08, 0.1, 1.2, 0.6, 1.4)];
    b.add(...legs);
    return { body: b, gait: 'hop', h: 1.15 };
  },
  shroom(def) {
    const b = new THREE.Group();
    const glow = def.id === 'leuchtpilz' ? def.c : null;
    b.add(C(def.c2, 0.26, 0.32, 0.55, 0, 0.32, 0));
    eyes(b, 0.11, 0.38, 0.27, 0.075);
    const cap = part(geo('mcap', () => new THREE.SphereGeometry(0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), def.c, { ow: OW, emissive: glow || undefined });
    cap.position.y = 0.6; cap.scale.set(1, 0.85, 1);
    b.add(cap);
    b.add(C(shade(def.c, 0.8), 0.55, 0.55, 0.06, 0, 0.6, 0));
    for (const [x, z, r] of [[0.22, 0.25, 0.09], [-0.25, 0.18, 0.08], [0.05, -0.3, 0.1], [-0.12, 0.38, 0.06], [0.33, -0.08, 0.07]]) {
      b.add(S(def.c2, r, x, 0.6 + Math.sqrt(Math.max(0, 0.3 - x * x - z * z)) * 0.85, z, 1, 0.5, 1, { outline: false }));
    }
    const legs = [S(shade(def.c2, 0.85), 0.11, 0.15, 0.06, 0.05, 1, 0.6, 1.3), S(shade(def.c2, 0.85), 0.11, -0.15, 0.06, 0.05, 1, 0.6, 1.3)];
    b.add(...legs);
    return { body: b, gait: 'hop', h: 1.1, glow };
  },
  sprout(def) {
    const b = new THREE.Group();
    b.add(S(def.c2, 0.42, 0, 0.45, 0, 1, 1.05, 0.95));
    eyes(b, 0.15, 0.5, 0.36, 0.09);
    const head = new THREE.Group(); head.position.y = 0.88;
    for (const s of [-1, 1]) {
      const l = S(def.c, 0.22, s * 0.22, 0.12, 0, 1.4, 0.35, 0.8); l.rotation.z = s * 0.6; head.add(l);
    }
    head.add(C(shade(def.c, 0.8), 0.03, 0.04, 0.2, 0, 0.02, 0));
    if (def.id === 'dornenmutter') for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; const k = K('#5a2a3a', 0.05, 0.22, Math.cos(a) * 0.38, 0.45, Math.sin(a) * 0.38); k.rotation.z = -Math.cos(a) * 1.3; k.rotation.x = Math.sin(a) * 1.3; b.add(k); }
    b.add(head);
    const arms = [];
    for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.38, 0.5, 0); const l = S(def.c, 0.12, s * 0.12, 0, 0.05, 1.3, 0.35, 0.7); a.add(l); arms.push(a); b.add(a); }
    const legs = [S(shade(def.c2, 0.75), 0.1, 0.15, 0.06, 0.05, 1, 0.6, 1.3), S(shade(def.c2, 0.75), 0.1, -0.15, 0.06, 0.05, 1, 0.6, 1.3)];
    b.add(...legs);
    return { body: b, gait: 'hop', h: 1.15, head, arms };
  },
  bunny(def) {
    const b = new THREE.Group();
    b.add(S(def.c, 0.42, 0, 0.48, -0.05, 1, 0.95, 1.1));
    const head = new THREE.Group(); head.position.set(0, 0.82, 0.3);
    head.add(S(def.c, 0.3, 0, 0, 0));
    eyes(head, 0.12, 0.02, 0.24, 0.08, true);
    head.add(S('#ff8fa6', 0.04, 0, -0.07, 0.3, 1, 1, 1, { outline: false }));
    head.add(K(def.c2, 0.06, 0.28, 0, 0.3, 0.12));
    for (const s of [-1, 1]) { const e = S(def.c, 0.08, s * 0.12, 0.32, -0.05, 0.8, 2.6, 0.5); e.rotation.z = -s * 0.2; head.add(e); }
    b.add(head);
    b.add(S('#ffffff', 0.12, 0, 0.5, -0.5));
    const legs = [S(def.c, 0.12, 0.2, 0.1, 0.25, 1, 0.7, 1.4), S(def.c, 0.12, -0.2, 0.1, 0.25, 1, 0.7, 1.4), S(def.c, 0.16, 0.25, 0.12, -0.25, 1, 0.8, 1.7), S(def.c, 0.16, -0.25, 0.12, -0.25, 1, 0.8, 1.7)];
    b.add(...legs);
    return { body: b, gait: 'hop', h: 1.25, head };
  },
  stump(def) {
    const b = new THREE.Group();
    b.add(C(def.c, 0.38, 0.45, 0.8, 0, 0.5, 0));
    b.add(C(shade(def.c, 1.3), 0.37, 0.37, 0.04, 0, 0.91, 0, { outline: false }));
    b.add(S(def.c2, 0.4, 0, 0.92, 0, 1.05, 0.35, 1.05));
    eyes(b, 0.14, 0.62, 0.38, 0.08, true, '#ffd45a');
    b.add(Bx('#3a2414', 0.22, 0.05, 0.05, 0, 0.44, 0.42, { outline: false }));
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.42, 0.6, 0);
      const t = C(def.c, 0.05, 0.035, 0.45, s * 0.18, -0.08, 0.05); t.rotation.z = s * 1.1; a.add(t);
      a.add(S(def.c2, 0.08, s * 0.38, -0.2, 0.05));
      arms.push(a); b.add(a);
    }
    const legs = [leg(shade(def.c, 0.85), 0.2, 0.16, 0.05, 0.18, 0.08), leg(shade(def.c, 0.85), -0.2, 0.16, 0.05, 0.18, 0.08)];
    b.add(...legs);
    return { body: b, gait: 'walk', legs, arms, h: 1.2 };
  },
  wolf(def) {
    const b = new THREE.Group();
    const body = part(geo('mwolf', () => { const c = new THREE.CapsuleGeometry(0.3, 0.65, 6, 12); c.rotateX(Math.PI / 2); return c; }), def.c, { ow: OW, emissive: def.glow || undefined });
    body.position.y = 0.75; b.add(body);
    b.add(S(def.c2, 0.26, 0, 0.72, 0.42, 0.9, 0.95, 0.7));
    const head = new THREE.Group(); head.position.set(0, 1.0, 0.62);
    head.add(S(def.c, 0.26, 0, 0, 0, 1, 0.95, 1.05));
    const sn = K(def.c2, 0.13, 0.3, 0, -0.06, 0.28); sn.rotation.x = Math.PI / 2; head.add(sn);
    head.add(S('#20161a', 0.045, 0, -0.04, 0.44, 1, 1, 1, { outline: false }));
    for (const s of [-1, 1]) { const e = K(def.c, 0.09, 0.24, s * 0.14, 0.26, -0.05); e.rotation.z = -s * 0.2; head.add(e); }
    eyes(head, 0.11, 0.06, 0.2, 0.06, true, def.glow || '#d03a2a');
    b.add(head);
    const tail = new THREE.Group(); tail.position.set(0, 0.85, -0.6);
    const t = K(def.c, 0.12, 0.5, 0, 0.12, -0.18); t.rotation.x = -2.2; tail.add(t);
    b.add(tail);
    const legs = [];
    for (const [x, z, ph] of [[0.18, 0.35, 0], [-0.18, 0.35, Math.PI], [0.18, -0.35, Math.PI], [-0.18, -0.35, 0]]) {
      const l = leg(def.c, x, 0.62, z, 0.56, 0.07, shade(def.c, 0.6)); l.userData.ph = ph; legs.push(l); b.add(l);
    }
    return { body: b, gait: 'walk', legs, head, tail, h: 1.3, glow: def.glow };
  },
  boar(def) { return BUILD.wolf(def); },
  crab(def) {
    const b = new THREE.Group();
    b.add(S(def.c, 0.5, 0, 0.45, 0, 1.15, 0.55, 0.9));
    b.add(S(def.c2, 0.38, 0, 0.62, -0.08, 1.1, 0.6, 0.9));
    for (const s of [-1, 1]) {
      b.add(C(def.c, 0.03, 0.03, 0.25, s * 0.14, 0.72, 0.32));
      b.add(S('#ffffff', 0.08, s * 0.14, 0.86, 0.33, 1, 1, 1, { outline: false }));
      b.add(S('#20161a', 0.045, s * 0.14, 0.86, 0.39, 1, 1, 1, { outline: false }));
    }
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.5, 0.5, 0.25);
      a.add(S(def.c, 0.18, s * 0.12, 0.05, 0.15, 1.2, 0.8, 1));
      const cl = K(shade(def.c, 1.15), 0.09, 0.22, s * 0.12, 0.1, 0.33); cl.rotation.x = Math.PI / 2; a.add(cl);
      arms.push(a); b.add(a);
    }
    const legs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const l = leg(shade(def.c, 0.85), s * 0.45, 0.38, -0.2 + i * 0.18, 0.4, 0.045);
      l.rotation.z = s * 0.7; l.userData.ph = i * 2 + (s > 0 ? 0 : Math.PI); l.userData.side = true; legs.push(l); b.add(l);
    }
    return { body: b, gait: 'walk', legs, arms, h: 1.05 };
  },
  goblin(def) {
    const b = new THREE.Group();
    b.add(S(def.c2, 0.3, 0, 0.55, 0, 1, 1.1, 0.85));
    b.add(C('#5a3a1a', 0.31, 0.31, 0.07, 0, 0.45, 0));
    const head = new THREE.Group(); head.position.set(0, 1.0, 0.02);
    head.add(S(def.c, 0.33, 0, 0, 0));
    for (const s of [-1, 1]) { const e = K(def.c, 0.08, 0.35, s * 0.38, 0.05, -0.02); e.rotation.z = -s * 1.35; head.add(e); }
    const nose = K(shade(def.c, 0.85), 0.06, 0.2, 0, -0.04, 0.36, { outline: false }); nose.rotation.x = Math.PI / 2; head.add(nose);
    eyes(head, 0.13, 0.06, 0.26, 0.085, true, '#d03a2a');
    head.add(Bx('#ffffff', 0.05, 0.06, 0.03, 0.07, -0.17, 0.28, { outline: false }));
    b.add(head);
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.32, 0.72, 0);
      a.add(C(def.c, 0.06, 0.05, 0.36, 0, -0.18, 0));
      a.add(S(def.c, 0.08, 0, -0.38, 0.02));
      if (s > 0) { const club = C('#8a5a32', 0.04, 0.09, 0.55, 0, -0.38, 0.25); club.rotation.x = Math.PI / 2 - 0.3; a.add(club); }
      arms.push(a); b.add(a);
    }
    const legs = [leg(def.c, 0.13, 0.32, 0, 0.3, 0.06, '#5a3a1a'), leg(def.c, -0.13, 0.32, 0, 0.3, 0.06, '#5a3a1a')];
    legs[1].userData.ph = Math.PI;
    b.add(...legs);
    return { body: b, gait: 'walk', legs, arms, head, h: 1.4 };
  },
  beetle(def) {
    const b = new THREE.Group();
    const glow = def.id === 'funkenkaefer' ? def.c2 : null;
    b.add(S(def.c, 0.48, 0, 0.5, -0.05, 1, 0.65, 1.25, { emissive: undefined }));
    b.add(Bx(def.c2, 0.06, 0.03, 0.9, 0, 0.82, -0.05, { outline: false, emissive: glow || undefined }));
    for (const s of [-1, 1]) b.add(S(def.c2, 0.1, s * 0.22, 0.75, -0.3, 1, 0.4, 1, { outline: false, emissive: glow || undefined }));
    const head = new THREE.Group(); head.position.set(0, 0.48, 0.55);
    head.add(S(shade(def.c, 0.7), 0.24, 0, 0, 0));
    eyes(head, 0.1, 0.05, 0.18, 0.07, true);
    for (const s of [-1, 1]) { const a = C('#20161a', 0.015, 0.015, 0.4, s * 0.1, 0.3, 0.12); a.rotation.z = -s * 0.4; a.rotation.x = 0.4; head.add(a); head.add(S(def.c2, 0.05, s * 0.18, 0.47, 0.2, 1, 1, 1, { outline: false, emissive: glow || undefined })); }
    b.add(head);
    const legs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const l = leg('#20161a', s * 0.38, 0.36, -0.35 + i * 0.33, 0.38, 0.04);
      l.rotation.z = s * 0.8; l.userData.ph = i * 2 + (s > 0 ? 0 : Math.PI); l.userData.side = true; legs.push(l); b.add(l);
    }
    return { body: b, gait: 'walk', legs, head, h: 1.0, glow };
  },
  wisp(def) {
    const b = new THREE.Group();
    // Feste Kristalle und Siegel: schwebender Splitterkranz um einen großen Kern statt eines Irrlichts
    if (def.static) {
      const shard = geo('mshard', () => new THREE.OctahedronGeometry(0.3, 0));
      const core = part(shard, def.c, { ow: OW, emissive: def.c }); core.scale.set(1.25, 2.6, 1.25); core.position.y = 1.05; b.add(core);
      const ring = new THREE.Group(); ring.position.y = 0.55;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, s = part(shard, i % 2 ? def.c : lighten(def.c, 0.35), { ow: OW, emissive: def.c }); s.position.set(Math.sin(a) * 0.62, -0.12 + (i % 3) * 0.1, Math.cos(a) * 0.62); s.scale.set(0.5, 1.15, 0.5); s.rotation.set(Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45); ring.add(s); }
      b.add(ring);
      return { body: b, gait: 'float', arms: [], tail: ring, h: 2, glow: def.c };
    }
    const body = part(geo('mwisp', () => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.45 * (1 - t * 0.35) + 0.02, t * 1.1)); } return new THREE.LatheGeometry(pts, 18); }), def.c, { ow: OW, emissive: def.c });
    body.position.y = 0.45; b.add(body);
    eyes(b, 0.14, 1.0, 0.36, 0.08, false, '#1a3a4a');
    b.add(S('#1a3a4a', 0.06, 0, 0.82, 0.4, 1.2, 0.8, 0.4, { outline: false }));
    const tail = new THREE.Group(); tail.position.y = 0.45;
    const tk = K(def.c, 0.2, 0.45, 0, -0.2, 0, { emissive: def.c }); tk.rotation.x = Math.PI; tail.add(tk);
    b.add(tail);
    const arms = [];
    for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.42, 0.85, 0); a.add(S(def.c, 0.1, s * 0.08, -0.05, 0.05, 1, 1.4, 1, { emissive: def.c })); arms.push(a); b.add(a); }
    return { body: b, gait: 'float', arms, tail, h: 1.6, glow: def.c2 };
  },
  // Eisblock, in dem ein Spieler steckt: durchsichtig, damit man ihn darin sieht
  ice(def) {
    const b = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: def.c, emissive: '#1c74dc', emissiveIntensity: 0.55, flatShading: true, transparent: true, opacity: 0.6 });
    const cry = (w, h, x, z, tx, tz) => { const m = new THREE.Mesh(geo(`mice${w}|${h}`, () => new THREE.LatheGeometry([[0.001, 0], [w * 0.75, 0], [w, h * 0.62], [0.001, h]].map(([p, q]) => new THREE.Vector2(p, q)), 6)), mat); m.position.set(x, 0, z); m.rotation.set(tx, 0, tz); b.add(m); };
    cry(0.72, 2.1, 0, 0, 0, 0);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; cry(0.26, 0.9 + (k % 2) * 0.5, Math.cos(a) * 0.62, Math.sin(a) * 0.62, Math.sin(a) * 0.4, -Math.cos(a) * 0.4); }
    return { body: b, gait: 'none', arms: [], h: 2, glow: def.c };
  },
  skeleton(def) {
    const b = new THREE.Group();
    const knight = def.id === 'geisterritter' || def.id === 'ossar';
    const glowC = def.c2;
    b.add(C(def.c, 0.05, 0.05, 0.5, 0, 0.8, 0));
    for (let i = 0; i < 3; i++) b.add(Bx(def.c, 0.42 - i * 0.06, 0.05, 0.22, 0, 0.95 - i * 0.12, 0.02));
    b.add(Bx(def.c, 0.3, 0.09, 0.18, 0, 0.55, 0));
    if (knight) { b.add(C(def.c2, 0.3, 0.22, 0.5, 0, 0.88, 0)); b.add(S(lighten(def.c2, 0.3), 0.13, 0.3, 1.08, 0, 1.2, 0.8, 1)); b.add(S(lighten(def.c2, 0.3), 0.13, -0.3, 1.08, 0, 1.2, 0.8, 1)); }
    const head = new THREE.Group(); head.position.set(0, 1.32, 0.02);
    head.add(S(def.c, 0.28, 0, 0, 0, 1, 1, 1.05));
    head.add(Bx(def.c, 0.3, 0.12, 0.22, 0, -0.2, 0.06));
    for (const s of [-1, 1]) head.add(S('#20161a', 0.08, s * 0.1, 0.02, 0.24, 1, 1.2, 0.5, { outline: false }));
    glowEyes(head, 0.1, 0.02, 0.27, 0.035, glowC);
    if (knight) { const helm = part(geo('mhelm', () => new THREE.SphereGeometry(0.31, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)), def.c2, { ow: OW }); helm.position.y = 0.02; head.add(helm); head.add(K('#c0392b', 0.05, 0.28, 0, 0.36, -0.05)); }
    b.add(head);
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.26, 1.02, 0);
      a.add(C(def.c, 0.035, 0.03, 0.5, 0, -0.25, 0));
      if (s > 0) { const sw = Bx(knight ? '#dfe6ee' : '#8a7a6a', 0.06, 0.7, 0.02, 0, -0.5, 0.3); sw.rotation.x = Math.PI / 2 - 0.2; a.add(sw); }
      else if (knight) { const sh = C(def.c2, 0.25, 0.25, 0.05, -0.05, -0.35, 0.1); sh.rotation.z = Math.PI / 2; a.add(sh); }
      arms.push(a); b.add(a);
    }
    const legs = [leg(def.c, 0.12, 0.52, 0, 0.5, 0.035, def.c), leg(def.c, -0.12, 0.52, 0, 0.5, 0.035, def.c)];
    legs[1].userData.ph = Math.PI;
    b.add(...legs);
    return { body: b, gait: 'walk', legs, arms, head, h: 1.7, glow: glowC };
  },
  golem(def) {
    const b = new THREE.Group();
    b.add(Bx(def.c, 0.9, 0.75, 0.6, 0, 1.0, 0));
    b.add(Bx(shade(def.c, 0.85), 0.7, 0.35, 0.5, 0, 0.5, 0));
    b.add(S(def.c2, 0.13, 0, 1.05, 0.31, 1, 1, 0.5, { emissive: def.c2 }));
    const head = new THREE.Group(); head.position.set(0, 1.55, 0.05);
    head.add(Bx(def.c, 0.45, 0.35, 0.4, 0, 0, 0));
    glowEyes(head, 0.1, 0.03, 0.21, 0.05, def.c2);
    b.add(head);
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.6, 1.2, 0);
      a.add(Bx(shade(def.c, 0.9), 0.3, 0.55, 0.3, s * 0.05, -0.3, 0));
      a.add(Bx(def.c, 0.38, 0.32, 0.38, s * 0.05, -0.7, 0.04));
      arms.push(a); b.add(a);
    }
    const legs = [leg(shade(def.c, 0.8), 0.22, 0.35, 0, 0.3, 0.14, def.c), leg(shade(def.c, 0.8), -0.22, 0.35, 0, 0.3, 0.14, def.c)];
    legs[1].userData.ph = Math.PI;
    b.add(...legs);
    return { body: b, gait: 'walk', legs, arms, head, h: 1.85, glow: def.c2 };
  },
  spider(def) {
    const b = new THREE.Group();
    b.add(S(def.c, 0.42, 0, 0.6, -0.35, 1, 0.85, 1.15));
    b.add(S(def.c2, 0.12, 0, 0.88, -0.45, 1.3, 0.4, 1.3, { outline: false, emissive: def.c2 }));
    const head = new THREE.Group(); head.position.set(0, 0.55, 0.18);
    head.add(S(def.c, 0.25, 0, 0, 0));
    for (const [x, y] of [[0.07, 0.08], [-0.07, 0.08], [0.13, 0.02], [-0.13, 0.02]]) head.add(S('#ff3a4a', 0.035, x, y, 0.22, 1, 1, 0.6, { outline: false, emissive: '#ff3a4a' }));
    for (const s of [-1, 1]) { const f = K('#ffffff', 0.03, 0.12, s * 0.06, -0.15, 0.18, { outline: false }); f.rotation.x = Math.PI; head.add(f); }
    b.add(head);
    const legs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const l = new THREE.Group(); l.position.set(s * 0.18, 0.6, 0.15 - i * 0.16);
      const u = C(def.c, 0.03, 0.025, 0.5, s * 0.22, 0.12, 0); u.rotation.z = -s * 1.1; l.add(u);
      const d = C(def.c, 0.025, 0.015, 0.6, s * 0.5, -0.15, 0); d.rotation.z = s * 0.35; l.add(d);
      l.rotation.y = s * (0.5 - i * 0.33);
      l.userData.ph = i * 1.6 + (s > 0 ? 0 : Math.PI); l.userData.spider = true; legs.push(l); b.add(l);
    }
    return { body: b, gait: 'walk', legs, head, h: 1.1, glow: def.c2 };
  },
  shroomking(def) {
    const r = BUILD.shroom(def);
    const crown = new THREE.Group(); crown.position.y = 1.1;
    crown.add(C('#f5c542', 0.18, 0.2, 0.12, 0, 0, 0));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; crown.add(K('#f5c542', 0.05, 0.14, Math.cos(a) * 0.16, 0.12, Math.sin(a) * 0.16)); }
    crown.add(S('#de4a4a', 0.05, 0, 0.02, 0.19, 1, 1, 1, { outline: false }));
    r.body.add(crown);
    const cape = part(geo('mkcape', () => new THREE.CylinderGeometry(0.32, 0.45, 0.5, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)), '#7a1f3a', { ow: 0.02, double: true });
    cape.position.y = 0.3; r.body.add(cape);
    return r;
  },
  boneking(def) {
    const r = BUILD.skeleton(def);
    const crown = new THREE.Group(); crown.position.set(0, 1.62, 0.02);
    crown.add(C('#f5c542', 0.2, 0.22, 0.1, 0, 0, 0));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; crown.add(K('#f5c542', 0.05, 0.18, Math.cos(a) * 0.18, 0.13, Math.sin(a) * 0.18)); }
    r.body.add(crown);
    const cape = part(geo('mbcape', () => new THREE.CylinderGeometry(0.3, 0.55, 1.1, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)), def.c2, { ow: 0.02, double: true });
    cape.position.y = 0.6; r.body.add(cape);
    return r;
  },
};

const WHITE = () => toon('#ffffff', { emissive: '#ffffff' });

export class Mob3D {
  constructor(def) {
    const d = def.build?.() || sculpt(def) || (BUILD[def.kind] || BUILD.puff)(def);
    this.sculpted = !!d.sculpted;
    this.def = def;
    this.root = new THREE.Group();
    this.pivot = new THREE.Group();     // Rückstoß, Tod
    this.root.add(this.pivot);
    this.body = d.body;
    this.rig = d.rig;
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
  // Besiegt: fliegt in Weltrichtung davon, überschlägt sich bei viel Wucht, prallt auf und zerplatzt
  launch(dx, dz, dist, w) { const l = Math.hypot(dx, dz) || 1; this.fly = { x: dx / l, z: dz / l, d: dist, h: 0.5 + w * 0.75, T: 0.36 + w * 0.12, turns: w > 1.3 ? 2 : 0 }; }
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
      if (this.fly) {
        const F = this.fly, sc = this.root.scale.x, k = Math.min(1, this.deadT / F.T), b = Math.min(1, Math.max(0, this.deadT - F.T) / 0.2);
        const go = (F.d * (k * 0.86 + (1 - (1 - b) * (1 - b)) * 0.14)) / sc, c = Math.cos(yaw), s = Math.sin(yaw);
        this.pivot.position.set((F.x * c - F.z * s) * go, (4 * F.h * k * (1 - k) + (k >= 1 ? F.h * 0.7 * b * (1 - b) : 0)) / sc, (F.x * s + F.z * c) * go);
        this.pivot.rotation.x = -(Math.PI / 2 * 0.95 + F.turns * Math.PI) * k;
        const e = Math.max(0, this.deadT - F.T - 0.34);
        this.pivot.scale.setScalar(e > 0 ? Math.max(0.001, 1 - e * 5) * (1 + Math.sin(Math.min(1, e * 5) * Math.PI) * 0.4) : 1 - 0.12 * Math.sin(b * Math.PI));
        this.root.rotation.y = yaw;
        return;
      }
      const k = Math.min(1, this.deadT / 0.35);
      this.pivot.rotation.x = -k * Math.PI / 2 * 0.95;
      this.pivot.position.y = Math.sin(k * Math.PI) * 0.4;
      const pop = Math.max(0, this.deadT - 1.1);
      const s = pop > 0 ? Math.max(0.001, 1 - pop * 3) * (1 + Math.sin(Math.min(1, pop * 3) * Math.PI) * 0.3) : 1;
      this.pivot.scale.setScalar(s);
      this.root.rotation.y = yaw;
      return;
    }
    if (this.deadT >= 0) { this.deadT = -1; this.fly = null; this.pivot.rotation.x = 0; this.pivot.position.y = 0; this.pivot.scale.setScalar(1); }
    this.root.rotation.y = yaw;
    // Rückstoß abklingen lassen (in Weltkoordinaten -> lokal über Gruppe der Entität)
    this.kb.multiplyScalar(Math.exp(-dt * 9));
    this.pivot.position.set(0, 0, 0);
    const c = Math.cos(yaw), s = Math.sin(yaw);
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
    } else if (this.gait !== 'clip') {   // 'clip': eigene Laufanimation (Brumm)
      y = Math.abs(Math.sin(ph)) * 0.05 * m;
      for (const l of this.legs) {
        const p = ph + (l.userData.ph || 0);
        if (l.userData.sole) {
          const stride = l.userData.spider ? .24 : this.def.kind === 'golem' ? .38 : .55;
          l.rotation.x = stride * Math.cos(p) * m;
          const sample = 12 + l.rotation.x * 20, j = Math.floor(sample);
          const sole = l.userData.sole;
          const contact = THREE.MathUtils.lerp(sole[j], sole[j+1], sample-j);
          l.position.y = contact + .117 * Math.max(0, Math.sin(p)) * m - y;
        } else if (l.userData.spider) { l.rotation.x = Math.sin(p) * 0.4 * m; }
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
    if (this.sculpted) {
      if (this.gait === 'float') {
        for (const arm of this.arms) arm.rotation.z = Math.sign(arm.position.x) * (.13 * Math.sin(t * 3) + lunge);
        if (!this.head) this.body.rotation.y = Math.sin(t * 1.7) * .14;
      }
      // Beim Ausholen die Klinge außen vorbeiführen.
      if (this.def.kind === 'boneking' || this.def.kind === 'skeleton') {
        for (const arm of this.arms) {
          const side = Math.sign(arm.position.x);
          arm.rotation.z = side * (.09 + .65 * lunge);
          if (side > 0) arm.rotation.x = .18 * Math.sin(ph) * m + lunge * 1.46;
        }
      }
      if (this.def.kind === 'wolf') this.tail.rotation.x = .1 * Math.sin(t * 3.2) + .21 * m;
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
