// 3D-Spielfiguren: Meshy-Modell mit Mixamo-Rig, Toon-Shading (Cartoon-Look) und dunklem Umriss.
// Blender-Modelle für Haare, Waffen und Rüstung. Bei Ladefehlern bleiben die prozeduralen Varianten verfügbar.
// Alle Maße unten sind in Modell-Metern in der Ruhepose (Figur 1,9 m, schaut nach +Z).
import * as THREE from 'three';
import { loadFigures, figureFor, figureMaterial } from './figures.js';
import { Mount, mountsReady } from './mount.js';
import { weaponGlow, bodyAura, animateAura } from './refinement.js';
import { SET_AURA } from '../../shared/data/sets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { GRAD, toon, outlineMat, geo, part, shadeHex } from './toon.js';
import { gripGlove, hasTailoredBoots, buildHair, buildHat, hatCover, tuckUnder, buildArmor, buildWeapon, buildShield, buildBoots, setArmorModels } from './gear.js';
import { arrowModel, drawString, setWeaponModels } from './weapons.js';
import { bakeMove, hasCharge, moveKey } from './moves.js';

export { toon, geo, part };

const MODEL_URL = new URL('../../assets/models/spieler/basis.glb', import.meta.url).href;
export const AVATAR_SCALE = 1.3;           // Modell-Meter -> Welt-Einheiten
export const CHIBI = { Head: 1.45, LeftHand: 1.12, RightHand: 1.12, LeftFoot: 1.1, RightFoot: 1.1 };   // Knochen-Skalierung
const FOOT_IN_BOOT = 0.6;   // Fußknochen im Stiefel (der Stiefel selbst wird entsprechend größer angehängt)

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

// Aufsetzen des linken und rechten Stiefels als Anteil des jeweiligen Laufzyklus.
const FOOT_CONTACTS = {
  run: [.02, .52],
  runSword: [.247, .771],
  gsRun: [.211, .71],
};

let base = null;
let loading = null;

// ------------------------------------------------------------------ Laden
// Zusätzliche Animationen (Auto-Angriffs-Kombos, Großschwert, Faustkämpfer …), aus FBX übertragen (tools/retarget-anims.mjs)
const ANIMS_URL = new URL('../../assets/models/spieler/anims.json', import.meta.url).href;
const WEAPONS_URL = new URL('../../assets/models/spieler/waffen.glb', import.meta.url).href;
const ARMOR_URL = new URL('../../assets/models/spieler/ruestung.glb', import.meta.url).href;
// gepackte (quantisierte) Attribute in Gleitkomma umwandeln, damit sich die Geometrie verschieben lässt
export function dequant(g) {
  for (const [k, at] of Object.entries(g.attributes)) {
    if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute) continue;
    const n = at.count, sz = at.itemSize, f = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) for (let j = 0; j < sz; j++) f[i * sz + j] = at.getComponent ? at.getComponent(i, j) : [at.getX(i), at.getY(i), at.getZ(i), at.getW?.(i)][j];
    g.setAttribute(k, new THREE.BufferAttribute(f, sz));
  }
  return g;
}
export function loadAvatars() {
  if (!loading) {
    const extra = fetch(ANIMS_URL).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const weapons = new GLTFLoader().loadAsync(WEAPONS_URL).then((w) => {
      const M = {};
      w.scene.updateMatrixWorld(true);
      w.scene.traverse((o) => { if (!o.isMesh) return; const g = dequant(o.geometry.clone()).applyMatrix4(o.matrixWorld); g.__keep = true; const glow = o.name.endsWith('_g'); const k = glow ? o.name.slice(0, -2) : o.name; (M[k] ||= {})[glow ? 'glow' : 'body'] = g; });
      setWeaponModels(M);
    }).catch((e) => console.warn('Waffen', e));
    const armor = new GLTFLoader().loadAsync(ARMOR_URL).then((r) => {
      const M = {};
      r.scene.updateMatrixWorld(true);
      r.scene.traverse((o) => { if (!o.isMesh) return; const [st, role] = o.name.split('__'); const g = dequant(o.geometry.clone()).applyMatrix4(o.matrixWorld); g.__keep = true; (M[st] ||= {})[role] = g; });
      setArmorModels(M);
    }).catch((e) => console.warn('Rüstungen', e));
    const rig = new GLTFLoader().loadAsync(MODEL_URL);
    loading = Promise.all([rig, extra, weapons, armor, rig.then(g => loadFigures(g.scene))]).then(([g, ex]) => {
      base = prepare(g);
      for (const [k, j] of Object.entries(ex || {})) {
        try {
          const c = THREE.AnimationClip.parse(j);
          c.uuid = THREE.MathUtils.generateUUID();   // eigene ID, sonst verwechselt der Mixer die Clips
          // Bei der Deckung den Blick über die hohen Schulterstücke und Fäuste heben.
          if (k === 'gsIdle' || k === 'punchIdle') {
            const values = c.tracks.find(t => t.name === 'mixamorigHead.quaternion')?.values;
            const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(k === 'gsIdle' ? -0.21 : -0.28, 0, 0));
            const q = new THREE.Quaternion();
            for (let i = 0; i < values?.length; i += 4) q.fromArray(values, i).multiply(tilt).toArray(values, i);
          }
          base.clips[k] = c;
        } catch (e) { console.warn('Animation', k, e); }
      }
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
  return { scene: g.scene, clips, sitT, restInv, restQ, restHipY, mat, srcMap: src.map };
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
function glowSpr(color, size, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  s.userData.base = { size, opacity };
  return s;
}
// eigene (nicht geteilte) Materialien der Leuchteffekte freigeben
function freeGlow(o) {
  o.traverse((x) => { if ((x.isSprite || x.isMesh) && x.material && !x.material.__keep) x.material.dispose(); });
}
// Aura bei vollständigem Set: drehender Runenkreis am Boden und aufsteigende Funken
let runeTexture = null;
function runeTex() {
  if (runeTexture) return runeTexture;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.translate(128, 128); x.strokeStyle = '#fff'; x.lineWidth = 5;
  x.beginPath(); x.arc(0, 0, 118, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 96, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); x.lineTo(Math.cos(a + 2.09) * 96, Math.sin(a + 2.09) * 96); x.stroke(); }
  x.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillRect(Math.cos(a) * 107 - 4, Math.sin(a) * 107 - 4, 8, 8); }
  runeTexture = new THREE.CanvasTexture(c);
  return runeTexture;
}
function setAura(setId) {
  const col = SET_AURA[setId] || '#ffffff';
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: runeTex(), color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  g.add(ring);
  // Ur-Sets leuchten kräftiger: zweiter, gegenläufiger Kreis, Lichtschein am Boden, mehr und größere Funken
  const ur = setId.startsWith('ur_'), n = ur ? 18 : 10;
  let outer = null;
  if (ur) {
    outer = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), ring.material.clone());
    outer.rotation.x = -Math.PI / 2; outer.position.y = 0.03;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0.6, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.015;
    // deckend statt nur aufhellend: auch auf hellem Pflaster am Tag gut zu sehen
    outer.material.blending = ring.material.blending = THREE.NormalBlending;
    outer.userData.unframed = pool.userData.unframed = true;   // sonst rückt die Kamera im Charakterbild weiter weg
    g.add(outer, pool);
  }
  const sparks = [];
  for (let i = 0; i < n; i++) { const sp = glowSpr(col, ur ? 0.1 : 0.07, 0.9); sp.userData.ph = i / n; g.add(sp); sparks.push(sp); }
  // Nach Wegen und Plätzen (renderOrder 1 und 2, world.js) zeichnen, sonst übermalen sie das Leuchten
  for (const o of g.children) o.renderOrder = 3;
  return { group: g, ring, outer, sparks, set: true };
}
function animateSetAura(fx, t) {
  fx.ring.rotation.z = t * 0.6;
  fx.ring.material.opacity = 0.55 + Math.sin(t * 2.2) * 0.2;
  if (fx.outer) { fx.outer.rotation.z = -t * 0.35; fx.outer.material.opacity = 0.75 - Math.sin(t * 2.2) * 0.2; }
  for (const sp of fx.sparks) {
    const k = (t * 0.45 + sp.userData.ph) % 1, a = sp.userData.ph * Math.PI * 2 + t * 0.5;
    sp.position.set(Math.cos(a) * 0.55, k * 1.9, Math.sin(a) * 0.55);
    sp.material.opacity = Math.sin(k * Math.PI);
  }
}
// ------------------------------------------------------------------ Haut, Augen, Unterkleidung
// Die Modell-Textur wird pro Kombination umgefärbt: Hautton, Augenfarbe und die Farbe der
// Grundkleidung (passend zur Rüstung, damit alles wie aus einem Guss wirkt).
let skinData = null;
function skinBase() {
  if (skinData) return skinData;
  const img = base.srcMap.image;
  const w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, w, h).data;
  const cls = new Uint8Array(w * h);
  for (let i = 0, k = 0; i < cls.length; i++, k += 4) {
    const r = px[k], g = px[k + 1], b = px[k + 2];
    if (b > r + 12 && b >= g - 8) cls[i] = 2;                                   // Iris (blaugrün)
    else if (r > 150 && r > g && g > b && g / r > 0.74) cls[i] = 1;             // Haut
    else if (r < 150 && r > g && g > b && r - b > 25 && g / r > 0.5 && g / r < 0.78) cls[i] = 3;   // braune Kleidung
  }
  skinData = { w, h, px, cls };
  return skinData;
}
const skinCache = new Map();
function rgb(hex) { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; }
function skinMaterial(sk, ec, cl) {
  const key = sk + ec + cl;
  let m = skinCache.get(key);
  if (m) return m;
  const { w, h, px, cls } = skinBase();
  const out = new ImageData(w, h), o = out.data;
  const S = rgb(sk), E = rgb(ec), C = rgb(cl);
  const fs = [S[0] / 255, S[1] / 216, S[2] / 177];
  for (let i = 0, k = 0; i < cls.length; i++, k += 4) {
    const r = px[k], g = px[k + 1], b = px[k + 2];
    switch (cls[i]) {
      case 1: o[k] = r * fs[0]; o[k + 1] = g * fs[1]; o[k + 2] = b * fs[2]; break;
      case 2: { const l = Math.min(1.25, 0.18 + Math.max(r, g, b) / 120); o[k] = E[0] * l; o[k + 1] = E[1] * l; o[k + 2] = E[2] * l; break; }
      case 3: { const l = (r * 0.3 + g * 0.59 + b * 0.11) / 66; o[k] = C[0] * l; o[k + 1] = C[1] * l; o[k + 2] = C[2] * l; break; }
      default: o[k] = r; o[k + 1] = g; o[k + 2] = b;
    }
    o[k + 3] = 255;
  }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = base.srcMap.wrapS; t.wrapT = base.srcMap.wrapT;
  m = new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
  m.__keep = true;
  skinCache.set(key, m);
  if (skinCache.size > 24) { const [k0, m0] = skinCache.entries().next().value; skinCache.delete(k0); m0.map.dispose(); m0.dispose(); }
  return m;
}
function clothColor(B) {
  if (!B) return '#3a2c24';
  return B.u || shadeHex(B.c2 && B.s !== 'shirt' ? B.c2 : B.c, B.s === 'shirt' ? -0.62 : -0.55);
}

// ------------------------------------------------------------------ Reitpose
// Die Beine legen sich an das jeweilige Tier: Aus Hüfte und Knöchelziel (ride in mount.js) ergibt sich das Knie (zwei Knochen, fester Abstand).
// Hüfte und Beine kippen mit dem Rücken des Tiers, der Oberkörper gleicht das Schaukeln aus, die Hände greifen ins Nackenfell, die Waffe hängt auf dem Rücken.
const RIDE_LIMBS = [['UpLeg', 'Leg', 'Foot'], ['Arm', 'ForeArm', 'Hand']];
const FWD = new THREE.Vector3(0, 0, 1), BACK = new THREE.Vector3(0, 0, -1), UP = new THREE.Vector3(0, 1, 0), _inv = new THREE.Matrix4();
// Drehung, die eine Richtung samt Seitenbezug auf eine andere legt
const basisOf = (dir, ref) => { const y = dir.clone().normalize(), z = ref.clone().addScaledVector(y, -ref.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z); };
const turnTo = (d0, r0, d1, r1) => new THREE.Quaternion().setFromRotationMatrix(basisOf(d1, r1).multiply(basisOf(d0, r0).transpose()));
const jointAt = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(_inv);
// Gliedmaßen in Ruhehaltung einmal vermessen (Lage und Drehung der Gelenke im Raum der Figur)
function rideRest(av) {
  const keep = Object.values(av.bones).map((b) => [b, b.quaternion.clone()]), out = {};
  for (const [b] of keep) if (base.restQ[b.name]) b.quaternion.copy(base.restQ[b.name]);
  av.root.updateWorldMatrix(true, true); _inv.copy(av.root.matrixWorld).invert();
  for (const limb of RIDE_LIMBS) for (const side of ['Left', 'Right']) {
    const [p0, p1, p2] = limb.map((n) => jointAt(av.bones[B_(side + n)])), rot = limb.map((n) => boneRotation(av.bones[B_(side + n)], av.root).clone());
    out[side + limb[0]] = { s: Math.sign(p0.x), d1: p1.clone().sub(p0), d2: p2.clone().sub(p1), rot };
  }
  for (const [b, q] of keep) b.quaternion.copy(q);
  return out;
}
// Zwei Knochen auf ein Ziel ausrichten: pole = wohin Knie oder Ellbogen zeigt, end = Drehung von Fuß oder Hand
function reachLimb(av, R, bones, target, pole, ref, end) {
  const [up, lo, tip] = bones, H = jointAt(up), l1 = R.d1.length(), l2 = R.d2.length();
  const D = target.clone().sub(H), d = Math.min(D.length(), (l1 + l2) * 0.992); D.normalize();
  pole.addScaledVector(D, -pole.dot(D)).normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), K = D.clone().multiplyScalar(a).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
  const w1 = turnTo(R.d1, ref, K, pole).multiply(R.rot[0]), w2 = turnTo(R.d2, ref, D.multiplyScalar(d).sub(K), pole).multiply(R.rot[1]), w3 = end.multiply(R.rot[2]);
  up.quaternion.copy(boneRotation(up.parent, av.root)).invert().multiply(w1);
  lo.quaternion.copy(w1).invert().multiply(w2);
  tip.quaternion.copy(w2).invert().multiply(w3);
}
// Der Schild kommt über die Waffe, der Handschuh bleibt an der Hand
function stowShield(av, on) {
  const S = av.shield, glove = S.children.at(-1), hand = av.bones[B_('LeftHand')];
  if (on) { S.userData.back = true; S.userData.glove = glove; hand.attach(glove); av.attached.push(glove); av.bones[B_('Spine2')].add(S); S.position.set(0, 0.02, av.cape ? -0.36 : -0.29); S.quaternion.setFromAxisAngle(UP, Math.PI); }
  else { const g = S.userData.glove; S.userData.back = false; hand.add(S); S.position.copy(GRIP_L.pos); S.add(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.set(-Math.abs(g.scale.y), Math.abs(g.scale.y), Math.abs(g.scale.z)); }
}
function ridePose(av, P) {
  const R = av.rideRest ||= rideRest(av), k = 1 / AVATAR_SCALE, seat = base.restHipY - P.lift * k, bone = (n) => av.bones[B_(n)];
  const hips = bone('Hips'), spine = bone('Spine'), swing = av.root.parent?.rotation.x || 0;
  hips.position.y = base.restHipY; hips.quaternion.copy(base.restQ[hips.name]);
  // Oberkörper bleibt aufrecht und leicht vorgebeugt, der Blick geht geradeaus
  const lean = P.lean - swing * 0.8, bend = (b, x) => { const q = boneRotation(b.parent, av.root).clone(); b.quaternion.premultiply(q.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(_axis.set(1, 0, 0), x)).multiply(q)); };
  bend(spine, lean * 0.6); bend(bone('Spine1'), lean * 0.4); bend(bone('Head'), -P.lean * 0.8);
  av.root.updateWorldMatrix(true, true); _inv.copy(av.root.matrixWorld).invert();
  for (const side of ['Left', 'Right']) {
    const leg = R[side + 'UpLeg'], arm = R[side + 'Arm'], s = leg.s;
    reachLimb(av, leg, RIDE_LIMBS[0].map((n) => bone(side + n)), new THREE.Vector3(s * P.x * k, seat - P.y * k, P.z * k), new THREE.Vector3(s * P.out, 0.25, 1), FWD,
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, s * 0.35, 0, 'YXZ')));
    if (av.shot) continue;
    reachLimb(av, arm, RIDE_LIMBS[1].map((n) => bone(side + n)), new THREE.Vector3(0, seat, 0).addScaledVector(P.grip[s > 0 ? 1 : 0], k), new THREE.Vector3(s * 0.9, -0.6, -0.5), BACK,
      turnTo(arm.d2, UP, new THREE.Vector3(-s * 0.25, -0.3, 1), UP));
  }
}
// Waffe schräg auf den Rücken: Schwerter mit dem Griff nach oben, alles andere mit dem Kopf nach oben. Lange Waffen liegen flacher, damit unten nichts ins Tier ragt
function stow(av, W) {
  W.userData.hand = W.parent; W.userData.grip = [W.position.clone(), W.quaternion.clone()];
  const box = new THREE.Box3(), part = new THREE.Box3(), inv = new THREE.Matrix4();
  W.updateWorldMatrix(true, true); inv.copy(W.matrixWorld).invert();
  const glove = W.userData.glove;
  if (glove) { W.userData.gloveAt = [glove.position.clone(), glove.quaternion.clone(), glove.scale.clone()]; W.parent.attach(glove); }
  W.traverse((o) => { if (o.isMesh && o.geometry.attributes.position && !o.geometry.isInstancedBufferGeometry) { o.geometry.computeBoundingBox(); box.union(part.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } });
  const k = W.scale.y, low = box.min.y * k, high = box.max.y * k, down = av.wtype === 'sword' || av.wtype === 'club';
  const rise = Math.min(0.82, 0.52 / ((high - low) / 2)), dir = new THREE.Vector3(-Math.sqrt(1 - rise * rise), rise, 0); if (down) dir.negate();
  av.bones[B_('Spine2')].add(W);
  W.quaternion.setFromRotationMatrix(basisOf(dir, BACK));
  W.position.set(0, 0.06, av.cape ? -0.3 : -0.23).addScaledVector(dir, -(low + high) / 2);
}
function unstow(W) {
  const { hand, grip } = W.userData;
  hand.add(W); W.position.copy(grip[0]); W.quaternion.copy(grip[1]); W.userData.hand = null;
  const { glove, gloveAt } = W.userData;
  if (glove) { W.add(glove); glove.position.copy(gloveAt[0]); glove.quaternion.copy(gloveAt[1]); glove.scale.copy(gloveAt[2]); }
}
const _wrist = new THREE.Vector3(0, -1, 0), _axis = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

// ------------------------------------------------------------------ Mitverformte Rüstung
// Weiche Teile (Torso, Rock, Tassen, Brustplatte) werden zu SkinnedMeshes am Körperskelett. Jeder Punkt
// übernimmt die Gewichte der nächstgelegenen Körperpunkte – so läuft die Rüstung mit und nichts scheint durch.
let bodyIdx = null;
const ckey = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512);   // Zahl statt Text: viel schneller
function bodyIndex() {
  if (bodyIdx) return bodyIdx;
  let mesh = null;
  base.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  base.scene.updateMatrixWorld(true);
  const sk = mesh.skeleton;
  const BB = sk.bones.map((b, j) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[j]).multiply(mesh.bindMatrix));
  const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const n = pos.count, P = new Float32Array(n * 3), CELL = 0.05, grid = new Map();
  const v = new THREE.Vector3(), t = new THREE.Vector3(), acc = new THREE.Vector3();
  // Kleidung am Rumpf folgt nur dem Rumpf und den Oberschenkeln. Gesicht (vergrößert), Unterarme und Finger zählen nicht,
  // sonst wird der Brustrand unterm Kinn zum Schnabel gezogen oder ein Umhang hängt an einem Finger.
  const bone = (name) => sk.bones.findIndex((b) => b.name === B_(name)), neck = bone('Neck');
  const body = sk.bones.map((b) => /^mixamorig(Hips|Spine\d?|Neck|(Left|Right)(Shoulder|Arm|UpLeg|Leg))$/.test(b.name));
  for (let i = 0; i < n; i++) {
    let hw = 0;
    for (let k = 0; k < 4; k++) if (!body[si.getComponent(i, k)]) hw += sw.getComponent(i, k);
    if (hw > 0.3) continue;
    v.fromBufferAttribute(pos, i);
    acc.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > 0) acc.addScaledVector(t.copy(v).applyMatrix4(BB[si.getComponent(i, k)]), w); }
    P[i * 3] = acc.x; P[i * 3 + 1] = acc.y; P[i * 3 + 2] = acc.z;
    const key = ckey(Math.floor(acc.x / CELL), Math.floor(acc.y / CELL), Math.floor(acc.z / CELL));
    let a = grid.get(key); if (!a) grid.set(key, (a = [])); a.push(i);
  }
  const at = new THREE.Vector3().setFromMatrixPosition(sk.bones[neck].matrixWorld);
  bodyIdx = { P, si, sw, BB, grid, CELL, body, neck, chest: bone('Spine2'), neckX: at.x, neckZ: at.z };
  return bodyIdx;
}
// Bone-Gewichte an einem Punkt (Modellraum): inverse Distanz über die 6 nächsten Körperpunkte
function weightsAt(I, X) {
  const cx = Math.floor(X.x / I.CELL), cy = Math.floor(X.y / I.CELL), cz = Math.floor(X.z / I.CELL);
  let cand = [];
  for (let r = 1; r <= 6 && cand.length < 6; r++) {
    cand = [];
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
      const L = I.grid.get(ckey(cx + a, cy + b, cz + c));
      if (L) for (const i of L) cand.push(i);
    }
  }
  const d = cand.map((i) => [i, (I.P[i * 3] - X.x) ** 2 + (I.P[i * 3 + 1] - X.y) ** 2 + (I.P[i * 3 + 2] - X.z) ** 2]).sort((p, q) => p[1] - q[1]).slice(0, 6);
  const acc = new Map();
  for (const [i, dd] of d) {
    const w = 1 / (Math.sqrt(dd) + 0.01) ** 2;
    for (let k = 0; k < 4; k++) { const bw = I.sw.getComponent(i, k); const b = I.si.getComponent(i, k); if (bw > 0 && I.body[b]) acc.set(b, (acc.get(b) || 0) + bw * w); }
  }
  const shift = (from, to, part) => { const w = (acc.get(from) || 0) * part; if (w) { acc.set(from, acc.get(from) - w); acc.set(to, (acc.get(to) || 0) + w); } };
  // Nur ein enger Kragen folgt dem Hals. Alles weiter außen gehört zur Brust, sonst hebelt jede Halsbewegung den Stoff nach vorn.
  shift(I.neck, I.chest, THREE.MathUtils.smoothstep(Math.hypot(X.x - I.neckX, X.z - I.neckZ), 0.06, 0.12));
  const top = [...acc.entries()].filter((e) => e[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 4);
  const sum = top.reduce((s0, e) => s0 + e[1], 0) || 1;
  return top.map(([b, w]) => [b, w / sum]);
}
// Gewichte und Rücktransformation je 1,5-cm-Zelle zwischenspeichern: Rüstungspunkte liegen dicht beieinander
const cellCache = new Map();
function cellSkin(I, X) {
  const Q = 0.004, k = ckey(Math.floor(X.x / Q), Math.floor(X.y / Q), Math.floor(X.z / Q));
  let c = cellCache.get(k);
  if (!c) {
    const W = weightsAt(I, X), S = new THREE.Matrix4();
    S.elements.fill(0);
    for (const [b, w] of W) { const e = I.BB[b].elements; for (let q = 0; q < 16; q++) S.elements[q] += e[q] * w; }
    const Si = S.clone().invert();
    c = { W, Si, N: new THREE.Matrix3().getNormalMatrix(Si) };
    cellCache.set(k, c);
  }
  return c;
}
// Fertige mitverformte Geometrien werden zwischen allen Figuren geteilt (gleiches Teil, gleiche Lage)
const skinGeoCache = new Map();
function skinGeometry(src, M, I) {
  const pos = src.attributes.position, nor = src.attributes.normal, n = pos.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const nm = new THREE.Matrix3().getNormalMatrix(M), n3 = new THREE.Matrix3();
  const X = new THREE.Vector3(), Nv = new THREE.Vector3();
  void n3;
  for (let i = 0; i < n; i++) {
    X.fromBufferAttribute(pos, i).applyMatrix4(M);
    const C = cellSkin(I, X);
    C.W.forEach(([b, w], k) => { SI[i * 4 + k] = b; SW[i * 4 + k] = w; });
    X.applyMatrix4(C.Si);
    P[i * 3] = X.x; P[i * 3 + 1] = X.y; P[i * 3 + 2] = X.z;
    if (nor) { Nv.fromBufferAttribute(nor, i).applyMatrix3(nm).applyMatrix3(C.N).normalize(); N[i * 3] = Nv.x; N[i * 3 + 1] = Nv.y; N[i * 3 + 2] = Nv.z; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  for (const k of ['uv', 'color']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  if (src.index) g.setIndex(src.index);
  for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  return g;
}

// ------------------------------------------------------------------ Figur
// Griffhaltung in der rechten/linken Hand (Handknochen-Raum)
const GRIP_R = { pos: new THREE.Vector3(0.0, 0.061, 0.019), rot: new THREE.Euler(Math.PI / 2, 0, 0) };
const GRIP_L = { pos: new THREE.Vector3(0.0, 0.061, 0.019), rot: new THREE.Euler(Math.PI / 2, -Math.PI / 2, 0) };
export function setGrip(side, px, py, pz, rx, ry, rz) { const G = side === 'L' ? GRIP_L : GRIP_R; G.pos.set(px, py, pz); G.rot.set(rx, ry, rz); }

const B_ = (n) => 'mixamorig' + n;

// Die verdeckten Flächen von Fuß und Greifhand ganz aus dem Index nehmen.
// Geometrien teilen sich weiterhin die Vertex- und Skelettdaten des Originals.
const silhouettes = new WeakMap();
function fittedBody(source, hands) {
  if (!silhouettes.has(source)) silhouettes.set(source, new Map());
  const cuts = silhouettes.get(source);
  if (cuts.has(hands)) return cuts.get(hands);
  const pos = source.attributes.position;
  const hidden = (i) => {
    const x = pos.getX(i), y = pos.getY(i);
    if (y < 0.34) return true;
    // Schnittebene quer zum Unterarm in der A-Pose, einschließlich des abgespreizten Daumens.
    const wrist = (Math.abs(x) - 0.445) * 0.665 - (y - 0.972) * 0.747;
    return (hands & (x > 0 ? 1 : 2)) && Math.abs(x) > 0.37 && wrist > 0;
  };
  const indices = [], index = source.index;
  for (let j = 0; j < index.count; j += 3) {
    const a = index.getX(j), b = index.getX(j + 1), c = index.getX(j + 2);
    if (!(hidden(a) && hidden(b) && hidden(c))) indices.push(a, b, c);
  }
  const geo = new THREE.BufferGeometry();
  for (const [k, attr] of Object.entries(source.attributes)) geo.setAttribute(k, attr);
  geo.setIndex(indices);
  geo.__keep = true;
  cuts.set(hands, geo);
  return geo;
}

// Griff im Leerlauf leicht aus dem Körper herausdrehen. Bei der Überblendung
// zum Angriff übernimmt wieder die in der Animation angelegte Handhaltung.
function restGrip(axis, across) {
  const y = new THREE.Vector3(...axis).normalize();
  const z = new THREE.Vector3(...across).cross(y).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
const idleGrips = {
  sword: restGrip([0.64, 0.69, -0.34], [0.48, 0.17, 0.87]),
  club: restGrip([0.62, 0.74, -0.23], [0.48, 0.17, 0.87]),
  staff: restGrip([0.49, 0.52, 0.73], [0.81, 0.18, -0.55]),
};

// Drehung des Knochens im Raum der Figur, unabhängig von Kamera, Sitz und Weltrichtung.
const _relative = new THREE.Quaternion();
function boneRotation(bone, root) {
  _relative.identity();
  for (let b = bone; b && b !== root; b = b.parent) _relative.premultiply(b.quaternion);
  return _relative;
}
const shieldFacing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.09, 0.52, -0.09));
// Die Sehne liegt innen. Lange Spitzen beim Tragen flacher halten als beim Schuss.
const bowCarry = restGrip([1, .41, 0], [0, .74, -.78]);
const bowLap = restGrip([1, .035, 0], [0, .11, -1]);
const bowFacing = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
// Der Priesterstab hat zwei gleich lange Enden. Im Sitzen quer über dem Schoß,
// bei erhobener Hand steiler und vom Kopf weg drehen.
const scepterCarry = restGrip([1, .43, 0], [0, .86, .58]);
const scepterLap = restGrip([1, .03, 0], [0, .23, .95]);
const scepterCast = restGrip([0, .85, 1], [-.78, .65, -.55]);
const vertical = new THREE.Vector3(0, 1, 0);
const _look = new THREE.Quaternion(), _carry = new THREE.Quaternion();

export class Avatar {
  constructor(look) {
    this.root = new THREE.Group();
    this.model = cloneSkinned(base.scene);
    this.headBeforeAim = new THREE.Quaternion();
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
    this.fallbackGeo = this.mesh.geometry;
    this.bodyOutline = ol;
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
  // Frisur so anlegen, dass sie unter genau diesem Hut bleibt
  hairUnder(hat, geom) {
    const { bones, boneInverses } = this.mesh.skeleton, i = bones.indexOf(this.bones[B_('Head')]);
    const toHat = new THREE.Matrix4().copy(base.restInv[B_('Head')]).invert().multiply(boneInverses[i]).multiply(this.mesh.bindMatrix);
    return tuckUnder(hat, geom, toHat, i);
  }

  attach(boneName, obj) {
    const bone = this.bones[B_(boneName)];
    if (!bone) return;
    obj.updateMatrix();
    obj.matrix.premultiply(base.restInv[B_(boneName)]);
    obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
    bone.add(obj);
    this.attached.push(obj);
  }

  // Teil mitverformen (statt starr an einen Knochen); false, wenn es nicht geht (Sprites o. Ä.)
  skinAttach(obj) {
    const meshes = [];
    let ok = true;
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { if (o.isSprite || o.isPoints || o.isLine) ok = false; else if (o.isMesh) meshes.push(o); });
    if (!ok || !meshes.length) return false;
    const I = bodyIndex(), body = this.mesh, cache = new Map();
    for (const m of meshes) {
      const key = m.geometry.uuid + '|' + m.matrixWorld.elements.map((e) => e.toFixed(4)).join(',');
      let g = cache.get(key) || skinGeoCache.get(key);
      if (!g) { g = skinGeometry(m.geometry, m.matrixWorld, I); if (skinGeoCache.size < 3000) skinGeoCache.set(key, g); }
      cache.set(key, g);
      const sm = new THREE.SkinnedMesh(g, m.material);
      sm.castShadow = m.castShadow;
      sm.frustumCulled = false;
      sm.renderOrder = m.renderOrder;
      sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale);
      body.parent.add(sm);
      sm.bind(body.skeleton, body.bindMatrix);
      this.attached.push(sm);
    }
    return true;
  }

  setLook(L) {
    const key = JSON.stringify([L.g, L.hc, L.ec, L.sk, L.head, L.body, L.feet, L.weapon, L.cls, L.wu | 0, L.bu | 0, L.set || '']);
    if (key === this.lookKey) return;
    this.lookKey = key;
    for (const o of this.attached) { o.removeFromParent(); freeGlow(o); }
    this.attached = [];
    this.cape = this.scarf = null;
    this.wGlow = this.leftGlow = this.bGlow = null;
    const hat = L.head;
    // Haare: was ein Hut verdeckt, wird weggelassen (nichts sticht durch)
    const cover = hatCover(hat);
    const figure = figureFor(L.g);
    // Die Originalfrisur ist Teil des Körpers, auch bei älteren Spielständen.
    this.bodyGeo = figure ? (cover === 'full' ? this.hairUnder(hat, figure.tucked) : figure.full) : this.fallbackGeo;
    this.mesh.geometry = this.bodyOutline.geometry = this.bodyGeo;
    if (!figure) {
      for (const m of buildHair(L.g === 'm' ? 0 : 1, L.hc || '#5a3a24', cover)) {
        if (cover !== 'none' && m.userData.zone === 'top') continue;
        this.attach('Head', m);
      }
    }
    for (const m of buildHat(hat)) this.attach('Head', m);
    const parts = { Spine1: [], Spine2: [], Hips: [], LeftArm: [], RightArm: [], LeftForeArm: [], RightForeArm: [] };
    // Am offenen Kragen und in den Sandalen ist der zweite Farbkanal für Haut reserviert.
    const withSkin = part => part?.cut === 'shinobi' ? { ...part, c2: L.sk || '#f7d2b0' } : part;
    buildArmor(withSkin(L.body), parts, L.cls);
    const boots = buildBoots(withSkin(L.feet) || { c: '#4a3424' }, L.cls, L.body);
    const soft = new Set(['Spine1', 'Spine2', 'Hips']);
    for (const [bn, list] of [...Object.entries(parts), ...Object.entries(boots)]) if (Array.isArray(list)) for (const m of list) {
      if (soft.has(bn) && m !== parts.cape && m !== parts.scarf && !m.userData.rigid && this.skinAttach(m)) continue;
      this.attach(bn, m);
      // Stiefelfuß: der Fußknochen ist verkleinert (damit der nackte Fuß nicht herausschaut), der Stiefel bleibt groß
      if (bn.endsWith('Foot')) { const k = CHIBI[bn] / FOOT_IN_BOOT; m.position.multiplyScalar(k); m.scale.multiplyScalar(k); }
    }
    for (const n of ['LeftFoot', 'RightFoot']) this.bones[B_(n)]?.scale.setScalar(FOOT_IN_BOOT);
    this.cape = parts.cape || null;
    this.scarf = parts.scarf || null;
    this.setSkin(L, figure);
    // Waffe
    const W = buildWeapon(L.weapon);
    const previousType = this.wtype;
    this.wtype = L.weapon?.w || 'fist';
    // in Panzerfäusten: Hände kleiner, damit keine Finger aus dem Panzer ragen (Waffe gleicht das wieder aus)
    const fists = this.wtype === 'knuckle';
    const sh = fists ? 0.55 : 1;
    this.weapon = W;
    this.secondFist = null;
    this.shield = null;
    const shielded = L.cls === 'krieger' && (!W || ['sword', 'club'].includes(this.wtype));
    if (hasTailoredBoots()) {
      const both = fists || this.wtype === 'greatsword';
      const mask = (shielded ? 1 : 0) | (!W ? 0 : both ? 3 : this.wtype === 'bow' ? 1 : 2);
      // Die Handschuhe des Kostüms bleiben auch an einer freien Hand sichtbar.
      const mittens = ['snowboard', 'count', 'countess'].includes(L.body?.cut);
      if (mittens) {
        for (const [bit, side, grip] of [[1, 'Left', GRIP_L], [2, 'Right', GRIP_R]]) {
          if (mask & bit) continue;
          const glove = gripGlove(L.body);
          glove.position.copy(grip.pos);
          if (bit === 1) glove.scale.x = -1;
          this.bones[B_(side + 'Hand')].add(glove);
          this.attached.push(glove);
        }
      }
      this.mesh.geometry = this.bodyOutline.geometry = fittedBody(this.bodyGeo, mittens ? 3 : mask);
    }
    if (previousType !== this.wtype && !this.shot && (this.baseKey === 'idle' || this.baseKey === 'run')) {
      this._applyBase(0.18, this.cur?.timeScale ?? 1);
    }
    for (const n of ['LeftHand', 'RightHand']) this.bones[B_(n)]?.scale.setScalar(CHIBI[n] * sh);
    if (W) {
      const left = W.userData.w === 'bow';
      const G = left ? GRIP_L : GRIP_R;
      W.position.copy(G.pos); W.rotation.copy(G.rot);
      if (sh !== 1) { W.position.multiplyScalar(1 / sh); W.scale.multiplyScalar(1 / sh); }
      const bone = this.bones[B_(left ? 'LeftHand' : 'RightHand')];
      bone.add(W); this.attached.push(W);
      // Schlagringe an beiden Händen
      if (W.userData.w === 'knuckle') {
        const W2 = this.secondFist = buildWeapon(L.weapon);
        W2.position.set(-G.pos.x, G.pos.y, G.pos.z).multiplyScalar(1 / sh); W2.rotation.copy(G.rot);
        W2.scale.multiplyScalar(1 / sh); W2.scale.x *= -1;   // Spiegelbild: Handrücken-Platte und Flossen liegen auch links außen
        this.bones[B_('LeftHand')].add(W2); this.attached.push(W2);
        if (L.wu > 0) this.leftGlow = weaponGlow(W2, Math.min(10, L.wu));
      }
      if (L.wu > 0) this.wGlow = weaponGlow(W, Math.min(10, L.wu));
      const glove = !fists && gripGlove(L.body);
      if (glove) {
        glove.scale.setScalar(1 / W.scale.x);
        W.add(glove);
        W.userData.glove = glove; this.attached.push(glove);   // beim Reiten bleibt er an der Hand
        if (this.wtype === 'greatsword') {
          // Die Stützhand kann sich bei einer Schlagkombination vom Griff lösen.
          const second = gripGlove(L.body);
          second.position.set(0, 0.06, 0.003);
          second.rotation.x = Math.PI / 2;
          second.scale.x = -1;
          this.bones[B_('LeftHand')].add(second);
          this.attached.push(second);
        }
      }
    }
    this.sAura = null;
    if (L.set) {
      this.sAura = setAura(L.set);
      this.model.add(this.sAura.group);
      this.attached.push(this.sAura.group);
    }
    if (L.bu > 0) {
      this.bGlow = bodyAura(this, Math.min(10, L.bu));
    }
    if (shielded) {
      this.shield = buildShield(L.body);
      this.shield.position.copy(GRIP_L.pos);
      this.bones[B_('LeftHand')].add(this.shield);
      this.attached.push(this.shield);
    }
  }

  setSkin(L, figure) {
    if (this.figure !== figure) {
      this.tinted?.dispose();
      this.figure = figure;
      this.tinted = figure ? figureMaterial(figure) : null;
    }
    if (this.tinted) {
      this.tinted.tint(L, clothColor(L.body));
      this.mesh.material = this.tinted;
      return;
    }
    try { this.mesh.material = skinMaterial(L.sk || '#ffd8b1', L.ec || '#2a6a9a', clothColor(L.body)); }
    catch (e) { this.mesh.material = base.mat; }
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
    // Die Position ändert sich bereits im ersten Laufbild. Den Schlag ausblenden,
    // auch wenn seine Rückholbewegung oder die Trefferreaktion noch läuft.
    if (this.shot && key !== 'dead' && (key !== 'run' || performance.now() < this.shot.hold)) return;
    this.shot = null;
    this._applyBase(key === 'run' ? 0.075 : 0.2, speed);
  }
  baseSpeed(key, speed) { return key === 'run' || key === 'sprint' ? speed : key === 'sit' ? 0 : 1; }
  // Dauerzustand je nach Waffe: Großschwert und Fäuste haben eigene Haltung, Schwerter laufen mit Waffe
  baseClip(key) {
    if (this.ride) return key;
    const w = this.wtype;
    const pick = (k) => (base.clips[k] ? k : key);
    if (key === 'idle') return w === 'greatsword' ? pick('gsIdle') : w === 'knuckle' ? pick('punchIdle') : key;
    if (key === 'run') return w === 'greatsword' ? pick('gsRun') : w === 'sword' || w === 'club' ? pick('runSword') : key;
    return key;
  }
  _applyBase(fade, speed = 1) {
    const key = this.baseKey;
    const a = this.action(key === 'sit' ? 'pickup' : this.baseClip(key));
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

  updateGrip() {
    if (this.shield && !this.shield.userData.back) {
      this.shield.quaternion.copy(boneRotation(this.shield.parent, this.root)).invert().multiply(shieldFacing);
    }
    if (!this.weapon || this.weapon.userData.hand) return;   // auf dem Rücken
    if (this.secondFist) {
      // Den Schaft der Panzerfaust auf den Unterarm ausrichten, auch bei gebeugtem Handgelenk.
      for (const fist of [this.weapon, this.secondFist]) {
        const hand = fist.parent;
        _axis.copy(hand.position).negate().applyQuaternion(_q.copy(hand.quaternion).invert()).normalize();
        fist.position.copy(_axis).multiplyScalar(-0.066 / hand.scale.y);
        fist.quaternion.setFromUnitVectors(_wrist, _axis).multiply(_q.setFromEuler(GRIP_R.rot));
      }
    } else if (this.shot?.move && (this.wtype === 'scepter' || this.wtype === 'staff')) this.weapon.quaternion.setFromEuler(GRIP_R.rot);
    else if (this.wtype === 'bow' || this.wtype === 'scepter') {
      // Beidseitig lange Waffen tangential zur Hüfte tragen, auch wenn der Arm schwingt.
      const hand = this.weapon.parent;
      _axis.copy(this.weapon.position);
      for (let b = hand; b && b !== this.root; b = b.parent) {
        _axis.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
      }
      const angle = Math.atan2(_axis.x, _axis.z);
      const bow = this.wtype === 'bow';
      const lap = 1 - THREE.MathUtils.smoothstep(_axis.y, .34, bow ? .68 : .76);
      _q.copy(bow ? bowCarry : scepterCarry).slerp(bow ? bowLap : scepterLap, lap);
      _carry.setFromAxisAngle(vertical, angle).multiply(_q);
      if (!bow) {
        _carry.slerp(scepterCast, THREE.MathUtils.smoothstep(_axis.y, 1.17, 1.66));
      } else if (this.bowMove && this.bowMove.act.getEffectiveWeight() > 0.01 && this.bowMove.act.isScheduled()) {
        // Lage des Bogens ist in die Bewegung eingebacken
        const { act, q } = this.bowMove, n = q.length / 5 - 1, f = Math.min(0.9999, act.time / act.getClip().duration) * n, i = Math.floor(f) * 5;
        _look.set(q[i], q[i + 1], q[i + 2], q[i + 3]).slerp(_q.set(q[i + 5], q[i + 6], q[i + 7], q[i + 8]), f % 1);
        _carry.slerp(_look, Math.min(1, act.getEffectiveWeight() * 1.6));
        this.drawn = (q[i + 4] + (q[i + 9] - q[i + 4]) * (f % 1)) * act.getEffectiveWeight();
      } else if (this.acts.bow?.isRunning()) {
        // Im Clip zeigt der ausgestreckte Arm nach +X. Die Sehne liegt im Modell auf +X,
        // daher zeigt die Schussrichtung des Bogens selbst entlang seiner lokalen -X-Achse.
        const k = this.acts.bow.getEffectiveWeight();
        const head = this.bones[B_('Head')];
        this.headBeforeAim.copy(head.quaternion);
        this.aiming = true;
        this.model.rotation.y = -1.65 * k;
        const parent = boneRotation(head.parent, this.root);
        _look.setFromAxisAngle(vertical, 1.65 * k);
        head.quaternion.premultiply(_q.copy(parent).invert().multiply(_look).multiply(parent));
        // Beim Absenken nach dem Schuss muss die Spitze über dem Boden bleiben.
        _carry.slerp(bowFacing, k * THREE.MathUtils.smoothstep(_axis.y, .68, 1.15));
      }
      this.weapon.quaternion.copy(boneRotation(hand, this.root)).invert().multiply(_carry);
    } else if (idleGrips[this.wtype]) {
      const idle = this.acts.idle;
      const weight = idle?.isRunning() ? idle.getEffectiveWeight() : 0;
      _q.identity().slerp(idleGrips[this.wtype], weight);
      this.weapon.quaternion.setFromEuler(GRIP_R.rot).multiply(_q);
    }
  }

  update(dt) {
    if (this.shot && performance.now() >= this.shot.end) {
      this.shot = null;
      this.cur && this.cur.fadeOut(0.2);
      this.cur = null;
      this._applyBase(0.2);
    }
    if (this.aiming) {
      this.model.rotation.y = 0;
      this.bones[B_('Head')].quaternion.copy(this.headBeforeAim);
      this.aiming = false;
    }
    const previous = this.cur?.time;
    this.mixer.update(dt);
    this.footfall = false;
    if (this.baseKey === 'run' && !this.shot && !this.ride && this.cur?.getEffectiveWeight() >= .5) {
      const duration = this.cur.getClip().duration;
      const from = previous / duration, to = this.cur.time / duration;
      // Auch bei niedriger Bildrate und am Übergang vom letzten zum ersten Bild.
      this.footfall = FOOT_CONTACTS[this.baseClip('run')].some(
        t => from > to ? t > from || t <= to : t > from && t <= to);
    }
    if (this.ride) {
      ridePose(this, this.ride);
    }
    if (this.shot?.legs && this.baseKey === 'run' && !this.ride) this.runLegs(dt);
    this.drawn = 0;
    const W = this.wtype === 'knuckle' ? null : this.weapon;
    if (W && !!this.ride !== !!W.userData.hand) this.ride ? stow(this, W) : unstow(W);
    if (this.shield && !!this.ride !== !!this.shield.userData.back) stowShield(this, !!this.ride);
    if (this.rode !== !!this.ride) { this.rode = !!this.ride; if (!this.shot && this.cur) this._applyBase(0.15); }   // im Sattel keine Kampfhaltung
    this.updateGrip();
    if (this.weapon?.userData.string) {
      const action = this.acts.bow;
      const draw = this.aiming ? action.getEffectiveWeight() * THREE.MathUtils.smoothstep(action.time / action.getClip().duration, 0.08, 0.23) : 0;
      const amount = Math.max(this.drawn, draw * THREE.MathUtils.smoothstep((this.shot?.release || 0) - performance.now(), 0, 36));
      const pull = drawString(this.weapon, this.bones[B_('RightHand')], amount);
      // Pfeil auf der Sehne
      if (amount > 0.05 && !this.arrow) { this.arrow = arrowModel(); this.arrow.rotation.y = -Math.PI / 2; }
      if (this.arrow) {
        if (this.arrow.parent !== this.weapon) this.weapon.add(this.arrow);
        this.arrow.visible = amount > 0.05;
        this.arrow.scale.setScalar(1 / this.weapon.scale.x);
        this.arrow.position.copy(pull).x -= 0.4 / this.weapon.scale.x;
      }
    }
    this.glowT = (this.glowT || 0) + dt;
    if (this.wGlow) this.wGlow.value = this.glowT;
    if (this.leftGlow) this.leftGlow.value = this.glowT;
    if (this.bGlow) animateAura(this.bGlow, this.glowT);
    if (this.sAura) animateSetAura(this.sAura, this.glowT);
    if (this.cape) {
      const running = this.baseKey === 'run' || this.baseKey === 'sprint';
      if (this.cape.userData.cloth) {
        this.cape.userData.cloth.rotation.x = (running ? 0.26 : 0.03) + 0.035 * Math.sin(this.glowT * (running ? 11 : 3));
      } else this.cape.rotation.x = -(running ? 0.28 : 0.04);
    }
  }

  // Beine aus dem Laufen, während der Oberkörper eine Fertigkeit ausführt
  runLegs(dt) {
    const clip = base.clips[this.baseClip('run')] || base.clips.run;
    this.legT = ((this.legT || 0) + dt) % clip.duration;
    clip.legs ||= ['UpLeg', 'Leg', 'Foot'].flatMap((n) => ['Left', 'Right'].map((s) => clip.tracks.find((t) => t.name === B_(s + n) + '.quaternion'))).filter(Boolean).map((t) => [t.name.split('.')[0], t.createInterpolant()]);
    for (const [bone, i] of clip.legs) { const v = i.evaluate(this.legT); this.bones[bone].quaternion.set(v[0], v[1], v[2], v[3]); }
  }

  // Angriff passend zur Waffe
  // Angriffe: Auto-Angriffe laufen als Schlagfolge 1-2-3 (je Waffe eigene Kombo), Fertigkeiten nehmen den
  // stärksten Schlag, Zauber mit Geschoss eine eigene Wurf-Animation
  attack(kind, dur = 0.7, releaseMs = 250) {
    if (kind?.kit && this.move(kind.kit, kind.charge)) return;
    if (this.wtype === 'bow' && kind !== 'buff' && !['self', 'party'].includes(kind?.kit?.type)) {
      this.fire('bow', dur, { fade: 0.09 });
      if (this.shot) this.shot.release = performance.now() + releaseMs;
      return;
    }
    if (kind?.kit) { kind = kind.kit.type === 'self' || kind.kit.type === 'party' ? 'cast' : 'skill'; }
    if (kind === 'buff') kind = 'cast';
    if (kind === 'castp' && base.clips.castSkill) return this.fire('castSkill', 0.85, { from: 0.25, to: 1.55 });
    if (kind === 'cast' || kind === 'castp') return this.fire('cast', 0.75, { from: 0.4, to: 1.7 });
    const w = this.wtype;
    if (w === 'staff' || w === 'scepter') return this.fire('cast', dur, { from: 0.5, to: 1.6 });
    const seq = w === 'greatsword' ? ['gs1', 'gs2', 'gs3'] : w === 'knuckle' || w === 'fist' ? ['punch1', 'punch2', 'punch3'] : ['sword1', 'sword2', 'sword3'];
    if (!base.clips[seq[0]]) return this.fire('melee', dur, { from: 0.25, to: 1.25 });
    const now = performance.now();
    if (kind === 'skill') this.combo = 2;
    else this.combo = now - (this.lastHit || 0) < 1800 ? ((this.combo ?? -1) + 1) % 3 : 0;
    this.lastHit = now;
    const key = seq[this.combo];
    const L = base.clips[key].duration;
    // Faust- und Großschwert-Kombos sind schon passend zugeschnitten (je ein Schlag mit Rückweg in die Deckung);
    // die einzelnen Schwerthiebe sind ganze Dateien: Anlauf und Ausklang etwas kürzen
    if (seq[0] === 'punch1') return this.fire(key, L / 1.15, { fade: 0.07 });
    if (seq[0] === 'gs1') return this.fire(key, L / 1.35, { fade: 0.1 });
    const from = L * 0.06, to = L * 0.86;
    this.fire(key, Math.max(dur, (to - from) / 1.8), { from, to, fade: 0.1 });
  }
  // Eigene Bewegung einer Fertigkeit; false, wenn es keine gibt. Gebackene Clips teilen sich alle Figuren.
  // Zauber abgebrochen: Ausholen beenden
  cancelCharge() { if (this.shot?.charge) this.shot.end = 0; }
  // charge = Zauberzeit in ms: Ausholen, bis die Fertigkeit ausgelöst wird.
  move(d, charge = 0) {
    const id = moveKey(d.id);
    if (!id || this.ride || (charge && !hasCharge(id))) return false;
    const armed = !!this.weapon && this.wtype !== 'knuckle' && this.wtype !== 'bow', two = this.wtype === 'greatsword', bow = this.wtype === 'bow';
    const key = ['zug', id, d.look, charge, +armed, +two, +bow, d.at, d.delay, d.hits, d.hitMs, d.waves, d.waveMs].join('_');
    base.clips[key] ||= bakeMove(id, d, { armed, two, bow }, base.scene, charge / 1000);
    const c = base.clips[key], now = performance.now();
    this.combo = -1;
    this.fire(key, c.duration, { fade: charge ? 0.12 : 0.05 });
    this.bowMove = bow && c.userData.bow ? { act: this.acts[key], q: c.userData.bow } : null;
    if (this.shot) { this.shot.hold = c.userData.run ? now + c.duration * 1000 : now + c.userData.hold; this.shot.move = true; this.shot.legs = c.userData.run === 2; this.shot.charge = !!charge; }
    return c.duration;
  }
  hurt() { this.fire('hurt', 0.4, { soft: true, from: 0.05, to: 0.7 }); }

  dispose() {
    for (const o of this.attached) freeGlow(o);
    this.tinted?.dispose();
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}

// Höhe der Figur-Wurzel, damit die Hüfte auf dem Sattel sitzt
// Höhe der Figur im Sitz: das Hüftgelenk liegt um lift über dem Fell
export const riderY = (ride) => ride.lift - (base ? base.restHipY : 0.91) * AVATAR_SCALE;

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

// Waffe als Symbol (echtes 3D-Modell statt gezeichnetem Platzhalter), schräg gestellt und eingepasst
const wIconCache = new Map();
export function renderWeaponIcon(W, size = 96) {
  const key = JSON.stringify(W) + size;
  if (wIconCache.has(key)) return wIconCache.get(key);
  const g = buildWeapon(W);
  if (!g) return null;
  if (W.w === 'knuckle') g.rotation.set(0.22, -1.32, -2.32, 'ZXY');
  else g.rotation.set(0, 0.24, -Math.PI / 4, 'ZYX');
  const icon = modelIcon(g, size);
  wIconCache.set(key, icon);
  return icon;
}

const mountIcons = new Map();
export function renderMountIcon(id) {
  if (!mountIcons.has(id)) {
    if (!mountsReady()) return document.createElement('canvas');   // noch nicht geladen: beim nächsten Öffnen
    const m = new Mount(id);
    m.t = 0;
    m.update(0, false);
    m.root.rotation.set(.19, -.58, 0);
    mountIcons.set(id, modelIcon(m.root, 224));
  }
  return mountIcons.get(id);
}

function modelIcon(g, size) {
  const S = stillRenderer();
  const holder = new THREE.Group();
  holder.add(g);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder, true), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  g.position.sub(c);
  S.scene.add(holder);
  const R = Math.max(sz.x, sz.y) * 0.56;
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.01, 20);
  cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0);
  S.r.setSize(size, size, false);
  S.r.setClearColor(0x000000, 0);
  S.r.render(S.scene, cam);
  S.scene.remove(holder);
  const out = document.createElement('canvas');
  out.width = out.height = size;
  out.getContext('2d').drawImage(S.r.domElement, 0, 0, size, size);
  return out;
}

// Im Charakterfenster auch lange Klingen, Hüte und Bögen vollständig einrahmen.
// Die festen Körpergrenzen genügen für die Haut. Nur Anbauteile können darüber hinausragen.
function frameEquipment(cam, av) {
  av.root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const sy = Math.tan(cam.fov * Math.PI / 360) * 0.92, sx = sy * cam.aspect;
  let left = -0.8, right = 0.8, low = -0.08, high = 2.92;
  av.root.traverse((o) => {
    if (!o.isMesh || o.geometry.isInstancedBufferGeometry || o.isSkinnedMesh || o.material.side === THREE.BackSide || o.userData.unframed) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      left = Math.min(left, v.x - sx * v.z);
      right = Math.max(right, v.x + sx * v.z);
      low = Math.min(low, v.y - sy * v.z);
      high = Math.max(high, v.y + sy * v.z);
    }
  });
  const distance = Math.max((right - left) / (2 * sx), (high - low) / (2 * sy));
  cam.position.set((right + left) / 2, (high + low) / 2, distance);
  cam.quaternion.identity();
}

// Figur als Bild: mode 'full' (ganzer Körper) oder 'portrait' (Kopf)
export function renderAvatarImage(look, w, h, opts = {}) {
  if (!base) return null;
  const S = stillRenderer();
  const av = opts.avatar || new Avatar(look);
  if (opts.avatar) av.setLook(look);
  S.scene.add(av.root);
  av.root.rotation.y = opts.yaw ?? 0.35;
  if (!opts.avatar) { av.setBase(opts.anim || 'idle'); av.update(opts.t ?? 0.6); }
  const portrait = opts.mode === 'portrait';
  S.cam.aspect = w / h;
  const ty = opts.ty ?? (portrait ? 1.74 * AVATAR_SCALE : 1.2 * AVATAR_SCALE);
  const dist = opts.dist ?? (portrait ? 6.1 : 8.0);
  S.cam.fov = portrait ? 20 : 26;
  S.cam.position.set(0, ty + (portrait ? 0.05 : 0.5), dist);
  S.cam.lookAt(0, ty, 0);
  if (!portrait && !opts.avatar && opts.dist == null && opts.ty == null) frameEquipment(S.cam, av);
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
