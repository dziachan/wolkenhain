// 3D-Spielfiguren: Meshy-Modell mit Mixamo-Rig, Toon-Shading (Cartoon-Look) und dunklem Umriss.
// Frisuren, Hüte, Waffen und Platzhalter-Rüstungen werden prozedural gebaut und an Knochen gehängt.
// Alle Maße unten sind in Modell-Metern in der Ruhepose (Figur 1,9 m, schaut nach +Z).
import * as THREE from 'three';
import { refineColor } from '../../shared/data/refine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const MODEL_URL = new URL('../../assets/models/spieler/basis.glb', import.meta.url).href;
export const AVATAR_SCALE = 1.3;           // Modell-Meter -> Welt-Einheiten
export const CHIBI = { Head: 1.45, LeftHand: 1.12, RightHand: 1.12, LeftFoot: 1.1, RightFoot: 1.1 };   // Knochen-Skalierung
const OUTLINE = 0x2a1810;

const CLIPS = {
  idle: 'Short_Breathe_and_Look_Around',
  run: 'Run_02',
  sprint: 'RunFast',   // für spätere Tempo-Zauber
  walk: 'Walking',
  melee: 'Right_Hand_Sword_Slash',
  bow: 'Archery_Shot_3',
  cast: 'mage_soell_cast',
  hurt: 'Hit_Reaction_1',
  dead: 'BeHit_FlyUp_inplace',
  cheer: 'Cheer_with_Both_Hands_Up',
  pickup: 'Collect_Object',
};

// Kopf (Modellraum, Ruhepose)
const HC = new THREE.Vector3(0, 1.7, -0.012);
const HR = 0.218;

let base = null;
let loading = null;

// ------------------------------------------------------------------ Laden
export function loadAvatars() {
  if (!loading) {
    loading = new GLTFLoader().loadAsync(MODEL_URL).then((g) => {
      base = prepare(g);
      return base;
    }).catch((e) => { console.warn('3D-Figur konnte nicht geladen werden', e); loading = null; throw e; });
  }
  return loading;
}
export function avatarsReady() { return !!base; }

function prepare(g) {
  let mesh = null;
  g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  g.scene.updateMatrixWorld(true);
  const clips = {};
  for (const [k, name] of Object.entries(CLIPS)) clips[k] = g.animations.find((a) => a.name === name) || null;
  // Tod: der Flug nach oben ist sehr hoch, auf 35 % stauchen
  if (clips.dead) {
    clips.dead = clips.dead.clone();
    for (const tr of clips.dead.tracks) {
      if (!tr.name.endsWith('Hips.position')) continue;
      const v = tr.values, y0 = v[1];
      for (let i = 1; i < v.length; i += 3) v[i] = v[i] > y0 ? y0 + (v[i] - y0) * 0.35 : v[i];
    }
  }
  // Sitzen: tiefste Hocke aus „Aufheben“ als stehende Pose
  let sitT = 2;
  if (clips.pickup) {
    const tr = clips.pickup.tracks.find((t) => t.name.endsWith('Hips.position'));
    if (tr) { let best = 1e9; for (let i = 0; i < tr.times.length; i++) { const y = tr.values[i * 3 + 1]; if (y < best) { best = y; sitT = tr.times[i]; } } }
  }
  // Ruhelage der Knochen (Modellraum) zum Anhängen von Teilen
  const restInv = {}, restQ = {};
  g.scene.traverse((o) => { if (o.isBone) { restInv[o.name] = o.matrixWorld.clone().invert(); restQ[o.name] = o.quaternion.clone(); } });
  const src = mesh.material;
  const mat = new THREE.MeshToonMaterial({ map: src.map || null, color: src.map ? 0xffffff : src.color, gradientMap: GRAD });
  mat.__keep = true;
  mesh.geometry.__keep = true;
  let restHipY = 0;
  g.scene.traverse((o) => { if (o.isBone && o.name === 'mixamorigHips') restHipY = o.position.y; });
  return { scene: g.scene, clips, sitT, restInv, restQ, restHipY, mat };
}

// ------------------------------------------------------------------ Materialien
const GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

const matCache = new Map();
export function toon(color, o = {}) {
  const key = color + '|' + (o.emissive || '') + '|' + (o.double ? 1 : 0);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: GRAD, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = 0.55; }
    m.__keep = true;
    matCache.set(key, m);
  }
  return m;
}

const olCache = new Map();
function outlineMat(w) {
  let m = olCache.get(w);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(normal) * ${w.toFixed(4)};`)
        .replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z += 0.0025 * gl_Position.w;');
    };
    m.customProgramCacheKey = () => 'outline' + w;
    m.__keep = true;
    olCache.set(w, m);
  }
  return m;
}

// ------------------------------------------------------------------ Bausteine (Modellraum)
const geoCache = new Map();
export function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); g.__keep = true; geoCache.set(key, g); }
  return g;
}

// Teil mit Toon-Material und Umriss
export function part(g, color, o = {}) {
  const m = new THREE.Mesh(g, toon(color, o));
  m.castShadow = true;
  if (o.outline !== false) {
    const ol = new THREE.Mesh(g, outlineMat(o.ow || 0.008));
    m.add(ol);
  }
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
// Kegel/Strähne von Punkt p in Richtung dir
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
function onHead(theta, phi, k = 1) {
  // theta: 0 = oben, PI/2 = Äquator; phi: 0 = vorne (+Z), PI/2 = links (+X)
  return new THREE.Vector3(Math.sin(theta) * Math.sin(phi) * HR * k, Math.cos(theta) * HR * k, Math.sin(theta) * Math.cos(phi) * HR * k).add(HC);
}

// ------------------------------------------------------------------ Frisuren
export const HAIR_STYLES_3D = ['Strubbel', 'Bob', 'Lang', 'Zöpfe', 'Zopf', 'Wuschel'];

function hairCap(c, k = 1.08, thetaLen = 0.56) {
  const g = geo('cap' + k + thetaLen, () => new THREE.SphereGeometry(HR * k, 30, 16, 0, Math.PI * 2, 0, Math.PI * thetaLen));
  const m = part(g, c, { double: true });
  m.position.copy(HC);
  m.rotation.x = -0.42;      // vorne höher (Stirn frei), hinten tiefer
  return m;
}

function bangs(c, n, len, spread, r = 0.05) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * spread;
    const p = onHead(0.62 + Math.abs(a) * 0.12, a, 1.04);
    const dir = new THREE.Vector3(Math.sin(a) * 0.45, -1, 0.35 + Math.cos(a) * 0.15);
    out.push(spike(c, p, dir, len * (1 - Math.abs(a) * 0.15), r));
  }
  return out;
}

function sideLocks(c, len, r = 0.055) {
  return [1, -1].map((s) => spike(c, onHead(1.05, s * 1.25, 1.02), new THREE.Vector3(s * 0.12, -1, 0.15), len, r));
}

function napeLocks(c, len, n = 5) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1) - 0.5) * 2.2;
    out.push(spike(c, onHead(1.15, a, 1.0), new THREE.Vector3(Math.sin(a) * 0.3, -1, Math.cos(a) * 0.3), len, 0.07));
  }
  return out;
}

function buildHair(hs, c) {
  const out = [];
  const dark = '#' + new THREE.Color(c).multiplyScalar(0.8).getHexString();
  switch (hs) {
    case 0: { // Strubbel: Stachelfrisur
      out.push(hairCap(c, 1.08, 0.58));
      for (const [th, ph, len] of [[0.15, 0, 0.2], [0.45, 0.9, 0.19], [0.45, -0.9, 0.19], [0.5, 2.2, 0.2], [0.5, -2.2, 0.2], [0.35, Math.PI, 0.22], [0.8, 1.9, 0.17], [0.8, -1.9, 0.17], [0.75, Math.PI, 0.2], [0.3, 0.35, 0.17], [0.3, -0.35, 0.17], [1.0, 2.6, 0.15], [1.0, -2.6, 0.15]]) {
        const p = onHead(th, ph, 1.0);
        const dir = p.clone().sub(HC).normalize().add(new THREE.Vector3(0, 0.55, -0.25));
        out.push(spike(c, p, dir, len, 0.07));
      }
      out.push(...bangs(c, 7, 0.17, 2.2, 0.055), ...sideLocks(c, 0.17), ...napeLocks(c, 0.13));
      break;
    }
    case 1: { // Bob: kinnlang, gerader Pony
      out.push(hairCap(c, 1.09, 0.58));
      const g = geo('bobskirt', () => new THREE.SphereGeometry(HR * 1.1, 30, 8, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * 0.42, Math.PI * 0.3));
      const m = part(g, c, { double: true }); m.position.copy(HC); out.push(m);
      out.push(...bangs(c, 8, 0.15, 2.3, 0.05), ...sideLocks(c, 0.24, 0.06), ...napeLocks(c, 0.12, 6));
      break;
    }
    case 2: { // Lang: offen bis zur Hüfte
      out.push(hairCap(c, 1.09, 0.58));
      const g = geo('longback', () => new THREE.CylinderGeometry(HR * 1.08, HR * 1.25, 0.62, 22, 1, true, Math.PI * 0.42, Math.PI * 1.16));
      const m = part(g, c, { double: true }); m.position.set(0, HC.y - 0.27, HC.z - 0.03); out.push(m);
      for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5 - 0.5) * 2.4; out.push(spike(c, new THREE.Vector3(Math.sin(a) * HR * 1.2, HC.y - 0.55, HC.z - 0.03 + Math.cos(a) * HR * 1.2), new THREE.Vector3(0, -1, -0.1), 0.16, 0.07)); }
      out.push(...bangs(c, 7, 0.16, 2.1, 0.055), ...sideLocks(c, 0.42, 0.065));
      break;
    }
    case 3: { // Zöpfe: zwei hohe Zöpfe mit Schleifen
      out.push(hairCap(c, 1.08, 0.58));
      for (const s of [1, -1]) {
        const root = onHead(0.75, s * 1.75, 1.0);
        const tail = part(geo('tail', () => new THREE.CapsuleGeometry(0.075, 0.38, 6, 12)), c);
        tail.position.copy(root).add(new THREE.Vector3(s * 0.06, -0.25, -0.04));
        tail.rotation.z = s * 0.12;
        out.push(tail, spike(c, root.clone().add(new THREE.Vector3(s * 0.11, -0.5, -0.04)), new THREE.Vector3(s * 0.08, -1, 0), 0.14, 0.06));
        out.push(sphere('#ff5a7a', root, 0.045, 1.6, 1, 1));
      }
      out.push(...bangs(c, 7, 0.15, 2.2, 0.05), ...sideLocks(c, 0.15), ...napeLocks(c, 0.1));
      break;
    }
    case 4: { // Zopf: Pferdeschwanz
      out.push(hairCap(c, 1.08, 0.58));
      const root = onHead(0.5, Math.PI, 1.02);
      const tail = part(geo('pony', () => new THREE.CapsuleGeometry(0.085, 0.42, 6, 12)), c);
      tail.position.copy(root).add(new THREE.Vector3(0, -0.24, -0.1));
      tail.rotation.x = -0.45;
      out.push(tail, spike(c, root.clone().add(new THREE.Vector3(0, -0.5, -0.2)), new THREE.Vector3(0, -1, -0.25), 0.16, 0.07));
      out.push(sphere('#3fa7ff', root, 0.05, 1, 1, 0.7));
      out.push(...bangs(c, 6, 0.17, 2.0, 0.06), ...sideLocks(c, 0.2), ...napeLocks(c, 0.1, 4));
      break;
    }
    case 5: { // Wuschel: Locken
      out.push(hairCap(c, 1.1, 0.6));
      for (const [th, ph] of [[0.25, 0], [0.3, 1.6], [0.3, -1.6], [0.35, Math.PI], [0.65, 0.9], [0.65, -0.9], [0.75, 2.2], [0.75, -2.2], [0.9, Math.PI], [1.15, 1.6], [1.15, -1.6], [1.2, 2.5], [1.2, -2.5], [0.55, 0.3], [0.55, -0.35]]) {
        out.push(sphere(th > 1 ? dark : c, onHead(th, ph, 1.05), 0.085));
      }
      break;
    }
  }
  return out;
}

// ------------------------------------------------------------------ Hüte
function buildHat(H) {
  if (!H) return [];
  const c = H.c, c2 = H.c2 || '#ffffff';
  const top = HC.y + HR;
  const out = [];
  const cap = (k, len, col, tilt = -0.25) => { const m = part(geo('hcap' + k + len, () => new THREE.SphereGeometry(HR * k, 28, 14, 0, Math.PI * 2, 0, Math.PI * len)), col, { double: true }); m.position.copy(HC); m.rotation.x = tilt; return m; };
  const disk = (r, h, col, y, z = HC.z) => { const m = part(geo('disk' + r + h, () => new THREE.CylinderGeometry(r, r, h, 28)), col); m.position.set(0, y, z); return m; };
  const ring = (r, t, col, y, rx = Math.PI / 2 - 0.25) => { const m = part(geo('ring' + r + t, () => new THREE.TorusGeometry(r, t, 8, 32)), col); m.position.set(0, y, HC.z); m.rotation.x = rx; return m; };
  switch (H.h) {
    case 'beanie': out.push(cap(1.22, 0.45, c), ring(HR * 1.12, 0.035, c2 === '#ffffff' ? c : c2, HC.y + 0.06), sphere(c2, new THREE.Vector3(0, top + 0.06, HC.z - 0.03), 0.07)); break;
    case 'straw': { const b = disk(0.42, 0.02, c, HC.y + 0.1); b.rotation.x = -0.15; out.push(b, disk(0.2, 0.16, c, HC.y + 0.18), disk(0.205, 0.05, c2, HC.y + 0.13)); break; }
    case 'cap': { out.push(cap(1.18, 0.42, c)); const v = part(geo('visor', () => new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20, 1, false, -Math.PI / 2, Math.PI)), shadeHex(c, -0.25)); v.position.set(0, HC.y + 0.08, HC.z + 0.17); v.rotation.x = 0.15; out.push(v, sphere(c2, new THREE.Vector3(0, top + 0.03, HC.z - 0.04), 0.03)); break; }
    case 'helm': { out.push(cap(1.24, 0.5, c, -0.2), ring(HR * 1.2, 0.03, shadeHex(c, -0.2), HC.y + 0.03)); out.push(spike(c2, new THREE.Vector3(0, top + 0.02, HC.z - 0.06), new THREE.Vector3(0, 1, -0.5), 0.24, 0.05)); break; }
    case 'wizard': { const b = disk(0.4, 0.02, shadeHex(c, -0.15), HC.y + 0.12); b.rotation.x = -0.18; const cone = part(geo('wizcone', () => new THREE.ConeGeometry(0.22, 0.6, 20)), c); cone.position.set(0, HC.y + 0.42, HC.z - 0.1); cone.rotation.x = -0.35; out.push(b, cone, disk(0.215, 0.06, c2, HC.y + 0.16)); out.push(sphere(c2, new THREE.Vector3(0, HC.y + 0.3, HC.z + 0.05), 0.04)); break; }
    case 'feather': { const b = disk(0.3, 0.02, shadeHex(c, -0.15), HC.y + 0.12); b.rotation.x = -0.15; out.push(b, disk(0.18, 0.14, c, HC.y + 0.19)); out.push(spike(c2, new THREE.Vector3(0.12, HC.y + 0.2, HC.z - 0.05), new THREE.Vector3(0.3, 1, -0.7), 0.4, 0.035)); break; }
    case 'circlet': out.push(ring(HR * 1.06, 0.016, c, HC.y + 0.09, Math.PI / 2 - 0.35), sphere(c2, new THREE.Vector3(0, HC.y + 0.13, HC.z + HR * 1.05), 0.03, 1, 1, 0.6, { emissive: c2 })); break;
    case 'flower': for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(sphere(i % 2 ? c : '#ffffff', new THREE.Vector3(Math.sin(a) * HR * 1.08, HC.y + 0.1 - Math.cos(a) * 0.04, HC.z + Math.cos(a) * HR * 1.08), 0.04, 1, 0.6, 1)); } break;
    case 'bunny': for (const s of [1, -1]) { const e = part(geo('bunny', () => new THREE.CapsuleGeometry(0.05, 0.3, 4, 10)), c); e.position.set(s * 0.09, top + 0.17, HC.z - 0.02); e.rotation.z = -s * 0.2; e.scale.z = 0.6; out.push(e); } break;
    case 'cat': for (const s of [1, -1]) out.push(spike(c, onHead(0.55, s * 0.9, 1.0), new THREE.Vector3(s * 0.4, 1, 0), 0.15, 0.07)); break;
    case 'mushroom': { out.push(cap(1.5, 0.45, c, -0.15)); for (const [th, ph] of [[0.2, 0], [0.5, 1], [0.5, -1], [0.55, 2.4], [0.55, -2.4], [0.35, Math.PI]]) out.push(sphere(c2, onHead(th, ph, 1.5).add(new THREE.Vector3(0, -0.02, 0)), 0.04, 1, 0.5, 1)); break; }
    case 'crown': case 'bonecrown': {
      const r = part(geo('crown', () => new THREE.CylinderGeometry(0.15, 0.14, 0.08, 20, 1, true)), c, { double: true });
      r.position.set(0, top - 0.01, HC.z - 0.02); out.push(r);
      const n = H.h === 'crown' ? 5 : 7;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push(spike(c, new THREE.Vector3(Math.sin(a) * 0.145, top + 0.03, HC.z - 0.02 + Math.cos(a) * 0.145), new THREE.Vector3(0, 1, 0), H.h === 'crown' ? 0.09 : 0.13, 0.03)); }
      out.push(sphere(c2, new THREE.Vector3(0, top, HC.z + 0.135), 0.03, 1, 1, 0.6, { emissive: c2 }));
      break;
    }
  }
  return out;
}

function shadeHex(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt < 0) c.multiplyScalar(1 + amt); else c.lerp(new THREE.Color('#ffffff'), amt);
  return '#' + c.getHexString();
}

// ------------------------------------------------------------------ Rüstungen (Platzhalter)
// Rumpf-Hülle als Drehkörper: [Höhe, Radius]
function shell(key, profile, col, zScale = 0.82, zOff = -0.01) {
  const g = geo('shell' + key, () => new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(r, y)), 24));
  const m = part(g, col, { double: true });
  m.scale.set(1, 1, zScale);
  m.position.z = zOff;
  return m;
}
const TORSO = [[1.0, 0.168], [1.08, 0.15], [1.16, 0.15], [1.25, 0.17], [1.33, 0.175], [1.39, 0.14], [1.43, 0.075]];

function buildArmor(B, out) {
  // out: { Spine1: [], Hips: [], LeftArm: [], RightArm: [], Spine2: [] }
  if (!B) return;
  const c = B.c, c2 = B.c2 || shadeHex(c, -0.3);
  const gold = '#e9c25a';
  const belt = (col, y = 1.0) => { const m = part(geo('belt', () => new THREE.TorusGeometry(0.17, 0.025, 6, 28)), col); m.rotation.x = Math.PI / 2; m.scale.set(1, 0.8, 1); m.position.set(0, y, -0.01); return m; };
  const skirt = (key, y0, y1, r0, r1, col) => shell(key, [[y1, r1], [y0, r0]], col, 0.85);
  const pauldron = (s, col, big) => { const m = sphere(col, new THREE.Vector3(s * 0.19, 1.37, -0.03), big ? 0.1 : 0.08, 1.15, 0.75, 1.1); return m; };
  const collar = (col) => { const m = shell('collar', [[1.47, 0.09], [1.4, 0.115]], col, 0.9); return m; };
  switch (B.s) {
    case 'shirt':           // Tunika über der Grundkleidung des Modells
      out.Spine1.push(shell('tunic', TORSO.slice(0, 6), c), belt('#6b4226'));
      out.Hips.push(skirt('tunicskirt', 1.0, 0.78, 0.18, 0.215, c));
      break;
    case 'vest': {
      const v = shell('vest', TORSO.slice(0, 6), c);
      out.Spine1.push(v, belt(shadeHex(c, -0.35)));
      break;
    }
    case 'jacket':
      out.Spine1.push(shell('torso', TORSO, c), belt(shadeHex(c2, -0.5)));
      out.Spine2.push(collar(c2));
      out.Hips.push(skirt('coat', 1.0, 0.5, 0.18, 0.27, c));
      out.LeftArm.push(pauldron(1, c, false)); out.RightArm.push(pauldron(-1, c, false));
      break;
    case 'plate':
      out.Spine1.push(shell('torso', TORSO, c), belt(shadeHex(c2, -0.3)));
      out.Spine2.push(collar(shadeHex(c, -0.1)));
      out.Hips.push(skirt('faulds', 1.0, 0.66, 0.185, 0.25, shadeHex(c, -0.08)));
      out.Spine1.push((() => { const m = part(geo('tabard', () => new THREE.BoxGeometry(0.14, 0.62, 0.02)), c2); m.position.set(0, 0.86, 0.165); return m; })());
      out.LeftArm.push(pauldron(1, c, true)); out.RightArm.push(pauldron(-1, c, true));
      break;
    case 'robe':
      out.Spine1.push(shell('torso', TORSO, c), belt(c2, 1.02));
      out.Spine2.push(collar(c2));
      out.Hips.push(skirt('robe', 1.0, 0.05, 0.18, 0.36, c), skirt('robehem', 0.14, 0.03, 0.335, 0.37, c2));
      break;
    case 'leather':
      out.Spine1.push(shell('torso', TORSO, c), shell('chest', [[1.08, 0.16], [1.2, 0.165], [1.33, 0.18], [1.36, 0.16]], c2, 0.86), belt('#5a3a22'));
      out.Hips.push(skirt('flaps', 1.0, 0.72, 0.18, 0.24, c));
      out.LeftArm.push(pauldron(1, c2, false));
      break;
    case 'vestment':
      out.Spine1.push(shell('torso', TORSO, c), belt(shadeHex(c2, 0.1), 1.02));
      out.Spine2.push(collar(c2));
      out.Hips.push(skirt('robe', 1.0, 0.05, 0.18, 0.36, c), skirt('robehem', 0.14, 0.03, 0.335, 0.37, c2));
      for (const s of [1, -1]) { const st = part(geo('stole', () => new THREE.BoxGeometry(0.05, 0.95, 0.02)), c2); st.position.set(s * 0.07, 0.92, 0.17 + 0.05); st.rotation.x = -0.12; out.Spine1.push(st); }
      out.Spine1.push(sphere('#7fe9ff', new THREE.Vector3(0, 1.3, 0.15), 0.035, 1, 1, 0.6, { emissive: '#7fe9ff' }));
      break;
  }
  if (B.cape) {
    const g = geo('cape', () => new THREE.CylinderGeometry(0.2, 0.32, 0.95, 18, 6, true, Math.PI * 0.62, Math.PI * 0.76));
    const m = part(g, B.cape, { double: true });
    m.position.set(0, 0.9, -0.06);
    out.Spine2.push(m);
    out.cape = m;
  }
}

// ------------------------------------------------------------------ Waffen (Griff im Nullpunkt, Klinge nach +Y)
function buildWeapon(W) {
  if (!W) return null;
  const s = W.size || 1;
  const c = W.c, c2 = W.c2 || '#7a5232';
  const g = new THREE.Group();
  const em = W.glow ? { emissive: W.glow } : {};
  const add = (geom, col, x, y, z, o) => { const m = part(geom, col, o); m.position.set(x, y, z); g.add(m); return m; };
  switch (W.w) {
    case 'sword': {
      const L = 0.62 * s;
      add(geo('grip', () => new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8)), shadeHex(c2, -0.2), 0, 0, 0);
      add(geo('pommel', () => new THREE.SphereGeometry(0.03, 10, 8)), c2, 0, -0.09, 0);
      add(geo('guard', () => new THREE.BoxGeometry(0.2, 0.035, 0.05)), c2, 0, 0.09, 0);
      const blade = add(geo('blade' + L.toFixed(2), () => { const b = new THREE.CylinderGeometry(0.006, 0.04, L, 4, 1); b.rotateY(Math.PI / 4); b.scale(1, 1, 0.3); return b; }), c, 0, 0.1 + L / 2, 0, em);
      blade.scale.x = 1.4;
      break;
    }
    case 'club':
      add(geo('club', () => new THREE.CylinderGeometry(0.06, 0.025, 0.55, 10)), c, 0, 0.2, 0);
      add(geo('clubwrap', () => new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8)), c2, 0, -0.03, 0);
      break;
    case 'staff':
      add(geo('staff', () => new THREE.CylinderGeometry(0.022, 0.022, 1.5, 8)), c, 0, 0.25, 0);
      add(geo('orb', () => new THREE.SphereGeometry(0.085, 16, 12)), c2, 0, 1.08, 0, { emissive: W.glow || c2 });
      for (const sx of [1, -1]) { const p = add(geo('prong', () => new THREE.ConeGeometry(0.022, 0.2, 6)), c, sx * 0.07, 1.06, 0); p.rotation.z = -sx * 0.4; }
      break;
    case 'bow': {
      const arc = add(geo('bow2', () => new THREE.TorusGeometry(0.6, 0.024, 6, 24, Math.PI * 0.7)), c, 0.6, 0, 0, em);
      arc.rotation.z = Math.PI * 0.65;
      const str = new THREE.Mesh(geo('string2', () => new THREE.CylinderGeometry(0.004, 0.004, 1.07, 4)), toon('#f6f0e0'));
      str.position.set(0.328, 0, 0); g.add(str);
      add(geo('bowgrip', () => new THREE.CylinderGeometry(0.034, 0.034, 0.14, 8)), c2, 0, 0, 0);
      break;
    }
    case 'scepter':
      add(geo('scep', () => new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8)), c, 0, 0.12, 0);
      add(geo('scorb', () => new THREE.SphereGeometry(0.06, 14, 10)), c2, 0, 0.45, 0, { emissive: W.glow || c2 });
      for (const sx of [1, -1]) { const w = add(geo('wing', () => new THREE.ConeGeometry(0.03, 0.16, 6)), shadeHex(c, 0.1), sx * 0.08, 0.42, 0); w.rotation.z = -sx * 1.1; }
      break;
  }
  g.userData.w = W.w;
  return g;
}

function buildShield(c, c2) {
  const g = new THREE.Group();
  const s = part(geo('shield', () => { const b = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 6); b.scale(1, 1, 1.25); return b; }), c);
  s.rotation.z = Math.PI / 2;
  g.add(s);
  const boss = part(geo('sboss', () => new THREE.SphereGeometry(0.05, 10, 8)), '#e9c25a');
  boss.position.x = 0.03; g.add(boss);
  const rim = part(geo('srim', () => { const t = new THREE.TorusGeometry(0.2, 0.015, 6, 6); t.scale(1, 1.25, 1); return t; }), '#e9c25a');
  rim.rotation.y = Math.PI / 2; g.add(rim);
  return g;
}

// ------------------------------------------------------------------ Veredelungs-Leuchten
// +1 kaum sichtbarer Schimmer … +10 lodernde Aura mit Funken
let glowTexture = null;
function glowTex() {
  if (!glowTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTexture = new THREE.CanvasTexture(c);
  }
  return glowTexture;
}
function shellMat(color, w, opacity) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(normal) * ${w.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'shell' + w.toFixed(4);
  return m;
}
function glowSpr(color, size, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  s.userData.base = { size, opacity };
  return s;
}
// Leuchten an der Waffe (Waffen-Raum: Griff im Nullpunkt, Klinge entlang +Y)
function weaponGlow(W, u) {
  const col = refineColor(u);
  const fx = { shells: [], sprites: [], sparks: [], u };
  const meshes = [];
  W.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) meshes.push(o); });
  const w = 0.004 + u * 0.0032;
  for (const m of meshes) {
    const sh = new THREE.Mesh(m.geometry, shellMat(col, w, Math.min(0.75, 0.16 + u * 0.06)));
    sh.renderOrder = 3;
    m.add(sh);
    fx.shells.push(sh);
  }
  // Umriss der Waffe im eigenen Raum
  W.updateMatrixWorld(true);
  const inv = W.matrixWorld.clone().invert(), box = new THREE.Box3(), bb = new THREE.Box3(), mm = new THREE.Matrix4();
  for (const m of meshes) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    bb.copy(m.geometry.boundingBox).applyMatrix4(mm.multiplyMatrices(inv, m.matrixWorld));
    box.union(bb);
  }
  const y0 = Math.max(0.05, box.min.y), y1 = box.max.y;
  const n = u >= 2 ? 1 + Math.ceil(u / 2) : 0;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.7 : 0.2 + (i / (n - 1)) * 0.8;
    const sp = glowSpr(col, 0.1 + u * 0.035, Math.min(0.85, 0.2 + u * 0.06));
    sp.position.set((box.min.x + box.max.x) / 2, y0 + (y1 - y0) * t, (box.min.z + box.max.z) / 2);
    W.add(sp);
    fx.sprites.push(sp);
  }
  for (let i = 0; i < Math.max(0, u - 4) * 2; i++) {
    const sp = glowSpr(u >= 10 ? '#fff3b0' : '#ffffff', 0.05, 0.9);
    sp.userData.ph = Math.random();
    sp.userData.span = [y0, y1, box];
    W.add(sp);
    fx.sparks.push(sp);
  }
  return fx;
}
// Aura um den Körper bei veredelter Rüstung (Modellraum)
function bodyAura(u) {
  const col = refineColor(u);
  const g = new THREE.Group();
  const fx = { group: g, orbs: [], ground: null, u };
  for (let i = 0; i < u; i++) {
    const sp = glowSpr(col, 0.12 + u * 0.014, Math.min(1, 0.5 + u * 0.06));
    sp.userData.ph = i / u;
    sp.userData.h = 0.5 + ((i * 0.37) % 1) * 1.1;
    g.add(sp);
    fx.orbs.push(sp);
  }
  if (u >= 5) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0.25 + (u - 5) * 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    m.scale.setScalar(0.9 + u * 0.08);
    g.add(m);
    fx.ground = m;
  }
  return fx;
}
// eigene (nicht geteilte) Materialien der Leuchteffekte freigeben
function freeGlow(o) {
  o.traverse((x) => { if ((x.isSprite || x.isMesh) && x.material && !x.material.__keep) x.material.dispose(); });
}
function animateGlow(fx, t, body) {
  const hue = fx.u >= 10 ? new THREE.Color().setHSL((0.02 + 0.07 * (0.5 + 0.5 * Math.sin(t * 2))), 1, 0.6) : null;
  if (!body) {
    const pulse = 0.7 + 0.3 * Math.sin(t * (2 + fx.u * 0.25));
    for (const sh of fx.shells) { sh.material.opacity = Math.min(0.85, 0.16 + fx.u * 0.06) * pulse; if (hue) sh.material.color.copy(hue); }
    for (const sp of fx.sprites) { const b = sp.userData.base; sp.scale.setScalar(b.size * (0.85 + 0.3 * pulse)); sp.material.opacity = b.opacity * pulse; if (hue) sp.material.color.copy(hue); }
    for (const sp of fx.sparks) {
      const [y0, y1, box] = sp.userData.span;
      const k = (t * 0.6 + sp.userData.ph) % 1;
      sp.position.set((box.min.x + box.max.x) / 2 + Math.sin((k + sp.userData.ph) * 20) * 0.06, y0 + (y1 - y0) * k, (box.min.z + box.max.z) / 2 + Math.cos((k + sp.userData.ph) * 17) * 0.06);
      sp.material.opacity = Math.sin(k * Math.PI);
    }
  } else {
    for (const sp of fx.orbs) {
      const a = (t * 0.8 + sp.userData.ph) * Math.PI * 2;
      const r = 0.34 + 0.05 * Math.sin(t * 2 + sp.userData.ph * 9);
      sp.position.set(Math.cos(a) * r, sp.userData.h + Math.sin(t * 1.5 + sp.userData.ph * 6) * 0.08, Math.sin(a) * r);
      if (hue) sp.material.color.copy(hue);
    }
    if (fx.ground) { fx.ground.material.opacity = (0.25 + (fx.u - 5) * 0.08) * (0.75 + 0.25 * Math.sin(t * 2.5)); if (hue) fx.ground.material.color.copy(hue); }
  }
}

// ------------------------------------------------------------------ Reitpose
// Beine gespreizt und angewinkelt (lokale Knochen-Drehung relativ zur Ruhelage); Oberkörper bleibt animiert.
export const RIDE = {
  LeftUpLeg: [-1.3, 0, -0.6], RightUpLeg: [-1.3, 0, 0.6],
  LeftLeg: [1.3, 0, 0], RightLeg: [1.3, 0, 0],
  LeftFoot: [-0.3, 0, 0], RightFoot: [-0.3, 0, 0],
};
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

// ------------------------------------------------------------------ Figur
// Griffhaltung in der rechten/linken Hand (Handknochen-Raum)
const GRIP_R = { pos: new THREE.Vector3(0.0, 0.085, 0.03), rot: new THREE.Euler(Math.PI / 2, 0, 0) };
const GRIP_L = { pos: new THREE.Vector3(0.0, 0.08, 0.02), rot: new THREE.Euler(Math.PI / 2, -Math.PI / 2, 0) };
export function setGrip(side, px, py, pz, rx, ry, rz) { const G = side === 'L' ? GRIP_L : GRIP_R; G.pos.set(px, py, pz); G.rot.set(rx, ry, rz); }

const B_ = (n) => 'mixamorig' + n;

export class Avatar {
  constructor(look) {
    this.root = new THREE.Group();
    this.model = cloneSkinned(base.scene);
    this.bones = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) {
        o.material = base.mat;
        o.frustumCulled = false;
        o.castShadow = true;
        this.mesh = o;
      }
    });
    const ol = new THREE.SkinnedMesh(this.mesh.geometry, outlineMat(0.008));
    ol.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    ol.frustumCulled = false;
    ol.position.copy(this.mesh.position); ol.quaternion.copy(this.mesh.quaternion); ol.scale.copy(this.mesh.scale);
    this.mesh.parent.add(ol);
    // Chibi-Proportionen: großer Kopf, etwas größere Hände und Füße
    for (const [bn, k] of Object.entries(CHIBI)) { const b = this.bones[B_(bn)]; if (b) b.scale.setScalar(k); }
    this.root.add(this.model);
    this.root.scale.setScalar(AVATAR_SCALE);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.acts = {};
    this.cur = null;
    this.baseKey = null;
    this.shot = null;
    this.attached = [];
    this.lookKey = '';
    if (look) this.setLook(look);
    this.setBase('idle');
  }

  // Teil im Modellraum (Ruhepose) an einen Knochen hängen
  attach(boneName, obj) {
    const bone = this.bones[B_(boneName)];
    if (!bone) return;
    obj.updateMatrix();
    obj.matrix.premultiply(base.restInv[B_(boneName)]);
    obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
    bone.add(obj);
    this.attached.push(obj);
  }

  setLook(L) {
    const key = JSON.stringify([L.hs, L.hc, L.head, L.body, L.weapon, L.cls, L.wu | 0, L.bu | 0]);
    if (key === this.lookKey) return;
    this.lookKey = key;
    for (const o of this.attached) { o.removeFromParent(); freeGlow(o); }
    this.attached = [];
    this.cape = null;
    this.wGlow = this.bGlow = null;
    const hat = L.head;
    const bigHat = hat && ['helm', 'mushroom', 'beanie', 'wizard'].includes(hat.h);
    for (const m of buildHair(L.hs ?? 0, L.hc || '#5a3a24')) {
      if (bigHat && m.position.y > HC.y + HR * 0.6) continue;   // keine Stacheln durch große Hüte
      this.attach('Head', m);
    }
    for (const m of buildHat(hat)) this.attach('Head', m);
    const parts = { Spine1: [], Spine2: [], Hips: [], LeftArm: [], RightArm: [] };
    buildArmor(L.body, parts);
    for (const [bn, list] of Object.entries(parts)) if (Array.isArray(list)) for (const m of list) this.attach(bn, m);
    this.cape = parts.cape || null;
    // Waffe
    const W = buildWeapon(L.weapon);
    this.wtype = L.weapon?.w || 'fist';
    if (W) {
      const left = W.userData.w === 'bow';
      const G = left ? GRIP_L : GRIP_R;
      W.position.copy(G.pos); W.rotation.copy(G.rot);
      const bone = this.bones[B_(left ? 'LeftHand' : 'RightHand')];
      bone.add(W); this.attached.push(W);
      if (L.wu > 0) this.wGlow = weaponGlow(W, Math.min(10, L.wu));
    }
    if (L.bu > 0) {
      this.bGlow = bodyAura(Math.min(10, L.bu));
      this.model.add(this.bGlow.group);
      this.attached.push(this.bGlow.group);
    }
    if (L.cls === 'krieger') {
      const S = buildShield(L.body?.c2 || '#2e5fa8', L.body?.c || '#dde4ec');
      S.position.set(0.07, 0.12, 0); S.rotation.set(0, 0, 0);
      const bone = this.bones[B_('LeftForeArm')];
      bone.add(S); this.attached.push(S);
    }
  }

  action(key) {
    let a = this.acts[key];
    if (a === undefined) {
      const clip = base.clips[key];
      a = this.acts[key] = clip ? this.mixer.clipAction(clip) : null;
    }
    return a;
  }

  _switch(a, fade) {
    if (!a || a === this.cur) return;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.reset().fadeIn(fade).play();
    if (this.cur) this.cur.fadeOut(fade);
    this.cur = a;
  }

  // Dauerzustand: idle, run, cast, sit, dead
  setBase(key, speed = 1) {
    if (key === this.baseKey && !this.shot) { if (this.cur) this.cur.timeScale = this.baseSpeed(key, speed); return; }
    this.baseKey = key;
    if (this.shot) return;
    this._applyBase(0.2, speed);
  }
  baseSpeed(key, speed) { return key === 'run' || key === 'sprint' ? speed : key === 'sit' ? 0 : 1; }
  _applyBase(fade, speed = 1) {
    const key = this.baseKey;
    const a = this.action(key === 'sit' ? 'pickup' : key);
    if (!a) return;
    if (key === 'dead') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    else a.setLoop(THREE.LoopRepeat, Infinity);
    if (a === this.cur) { a.timeScale = this.baseSpeed(key, speed); return; }
    this._switch(a, fade);
    a.timeScale = this.baseSpeed(key, speed);
    if (key === 'sit') { a.time = base.sitT; a.paused = true; } else a.paused = false;
    if (key === 'dead') { a.time = 0; a.timeScale = 1.25; }
  }

  // Einmalige Bewegung (Angriff, Zauber, Treffer), dauert dur Sekunden
  fire(key, dur, opts = {}) {
    if (this.baseKey === 'dead') return;
    if (opts.soft && this.shot) return;
    const a = this.action(key);
    if (!a) return;
    const clip = a.getClip();
    const from = opts.from || 0, to = opts.to || clip.duration;
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    if (this.cur === a) this.cur = null;
    this._switch(a, opts.fade ?? 0.08);
    a.time = from;
    a.timeScale = (to - from) / dur;
    this.shot = { end: performance.now() + dur * 1000 };
  }

  update(dt) {
    if (this.shot && performance.now() >= this.shot.end) {
      this.shot = null;
      this.cur && this.cur.fadeOut(0.2);
      this.cur = null;
      this._applyBase(0.2);
    }
    this.mixer.update(dt);
    if (this.ride) {
      for (const [bn, r] of Object.entries(RIDE)) {
        const b = this.bones[B_(bn)];
        if (b) b.quaternion.copy(base.restQ[B_(bn)]).multiply(_q.setFromEuler(_e.set(r[0], r[1], r[2])));
      }
      const hips = this.bones[B_('Hips')];
      if (hips) hips.position.y = base.restHipY;
    }
    this.glowT = (this.glowT || 0) + dt;
    if (this.wGlow) animateGlow(this.wGlow, this.glowT, false);
    if (this.bGlow) animateGlow(this.bGlow, this.glowT, true);
    if (this.cape) this.cape.rotation.x = -(this.baseKey === 'run' || this.baseKey === 'sprint' ? 0.28 : 0.04);
  }

  // Angriff passend zur Waffe
  attack(kind, dur = 0.7) {
    if (kind === 'cast') return this.fire('cast', 0.75, { from: 0.4, to: 1.7 });
    const w = this.wtype;
    if (w === 'bow') this.fire('bow', dur);
    else if (w === 'staff' || w === 'scepter') this.fire('cast', dur, { from: 0.5, to: 1.6 });
    else this.fire('melee', dur, { from: 0.25, to: 1.25 });
  }
  hurt() { this.fire('hurt', 0.4, { soft: true, from: 0.05, to: 0.7 }); }

  dispose() {
    for (const o of this.attached) freeGlow(o);
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}

// Höhe der Figur-Wurzel, damit die Hüfte auf dem Sattel sitzt
export function riderY(seatY) { return seatY - (base ? base.restHipY : 0.91) * AVATAR_SCALE + 0.06; }

export function makeAvatar(look) { return base ? new Avatar(look) : null; }

// ------------------------------------------------------------------ Standbilder für die Oberfläche
let still = null;
function stillRenderer() {
  if (!still) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setPixelRatio(1);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x9a8a70, 2.2));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(2, 4, 5); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    still = { r, scene, cam };
  }
  return still;
}

// Figur als Bild: mode 'full' (ganzer Körper) oder 'portrait' (Kopf)
export function renderAvatarImage(look, w, h, opts = {}) {
  if (!base) return null;
  const S = stillRenderer();
  const av = opts.avatar || new Avatar(look);
  if (opts.avatar) av.setLook(look);
  S.scene.add(av.root);
  av.root.rotation.y = opts.yaw ?? 0.35;
  if (!opts.avatar) { av.ride = !!opts.ride; av.setBase(opts.anim || 'idle'); av.update(opts.t ?? 0.6); }
  const portrait = opts.mode === 'portrait';
  S.cam.aspect = w / h;
  const ty = portrait ? 1.74 * AVATAR_SCALE : 1.2 * AVATAR_SCALE;
  const dist = portrait ? 6.1 : 8.0;
  S.cam.fov = portrait ? 20 : 26;
  S.cam.position.set(0, ty + (portrait ? 0.05 : 0.5), dist);
  S.cam.lookAt(0, ty, 0);
  S.cam.updateProjectionMatrix();
  S.r.setSize(w, h, false);
  S.r.setClearColor(0x000000, 0);
  S.r.render(S.scene, S.cam);
  S.scene.remove(av.root);
  const out = opts.canvas || document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(S.r.domElement, 0, 0, w, h);
  if (!opts.avatar) av.dispose();
  return out;
}
