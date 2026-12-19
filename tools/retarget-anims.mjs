// Überträgt Mixamo-Animationen (FBX, T-Pose) auf das Spielmodell (basis.glb, A-Pose) und schreibt sie
// als kompakte JSON-Datei, die der Client zusätzlich zu basis.glb lädt.
// Aufruf: node tools/retarget-anims.mjs   (liest assets/models/spieler/*/*.fbx, schreibt assets/models/spieler/anims.json)
//
// Verfahren: Für jedes Bild wird die Weltdrehung jedes Knochens gegenüber der Ruhepose der Quelle bestimmt
// und auf die „T-Pose“ des Ziels angewendet. Die T-Pose des Ziels entsteht, indem jeder Knochen so gedreht wird,
// dass er in dieselbe Richtung zeigt wie in der Quelle. Kombi-Dateien (Angriff 1-2-3) werden an den ruhigsten
// Stellen der Hände in einzelne Schläge geteilt.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import path from 'node:path';

globalThis.window = globalThis; globalThis.self = globalThis;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(ROOT, 'assets/models/spieler');
const FPS = 30;
const ab = (p) => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

// Welche Datei welche Animation(en) liefert: [Datei, Ausgabename(n), Teile]
const JOBS = [
  ['Krieger:Vagabund/sword 1.fbx', ['sword1']],
  ['Krieger:Vagabund/sword 2.fbx', ['sword2']],
  ['Krieger:Vagabund/sword 3.fbx', ['sword3']],
  ['Krieger:Vagabund/Run With Sword.fbx', ['runSword']],
  ['Krieger:Vagabund/idle krieger big sowrd.fbx', ['gsIdle']],
  ['Krieger:Vagabund/big sword laufen .fbx', ['gsRun']],
  ['Krieger:Vagabund/krieger big sword attack 1, 2 und 3.fbx', ['gs1', 'gs2', 'gs3']],
  ['Puncher/puncher idle.fbx', ['punchIdle']],
  ['Puncher/puncher attack 1 u 2 .fbx', ['punch1', 'punch2']],
  ['Puncher/puncher attack 3.fbx', ['punch3']],
  ['Mage:Vampir/Mage:Vampir attack skill.fbx', ['castSkill']],
];

function loadGLB(p) {
  return new Promise((res, rej) => new GLTFLoader().parse(ab(p), '', res, rej));
}
const bonesOf = (root) => { const B = {}; root.traverse((o) => { if (o.isBone) B[o.name] = o; }); return B; };
const worldQ = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const worldP = (o) => o.getWorldPosition(new THREE.Vector3());
// Hauptkind für die Knochenrichtung
const PREF = { mixamorigHips: 'mixamorigSpine', mixamorigSpine2: 'mixamorigNeck', mixamorigLeftHand: 'mixamorigLeftHandMiddle1', mixamorigRightHand: 'mixamorigRightHandMiddle1' };
function childOf(b) {
  const kids = b.children.filter((c) => c.isBone);
  return kids.find((c) => c.name === PREF[b.name]) || kids[0] || null;
}

const glb = await loadGLB(path.join(DIR, 'basis.glb'));
glb.scene.updateMatrixWorld(true);
const TB = bonesOf(glb.scene);
const order = [];   // Ziel-Knochen von oben nach unten
glb.scene.traverse((o) => { if (o.isBone) order.push(o.name); });
const tRestW = {}, tRestDir = {};
for (const n of order) {
  const b = TB[n]; tRestW[n] = worldQ(b);
  const c = childOf(b); if (c) tRestDir[n] = worldP(c).sub(worldP(b)).normalize();
}
const tHipsRest = TB.mixamorigHips.position.clone();

const out = {};
for (const [file, names] of JOBS) {
  const fp = path.join(DIR, file);
  if (!fs.existsSync(fp)) { console.log('fehlt:', file); continue; }
  const fbx = new FBXLoader().parse(ab(fp), '');
  fbx.updateMatrixWorld(true);
  const SB = bonesOf(fbx);
  const sRestW = {}, tT = {};
  for (const n of order) {
    const s = SB[n]; if (!s) continue;
    sRestW[n] = worldQ(s);
    const c = childOf(s);
    // T-Pose des Ziels: Knochen in Quellrichtung drehen
    let align = new THREE.Quaternion();
    if (c && tRestDir[n]) align.setFromUnitVectors(tRestDir[n], worldP(c).sub(worldP(s)).normalize());
    else { let p = TB[n].parent; while (p && !tT[p.name]) p = p.parent; if (p) align = tT[p.name].clone().multiply(tRestW[p.name].clone().invert()); }
    tT[n] = align.multiply(tRestW[n]);
  }
  const sHipsRestW = worldP(SB.mixamorigHips);
  const k = tHipsRest.y / Math.max(1e-6, SB.mixamorigHips.position.y);
  const clip = fbx.animations[0];
  const ints = clip.tracks.map((tr) => ({ tr, it: tr.createInterpolant(), bone: SB[tr.name.split('.')[0]], prop: tr.name.split('.')[1] }));
  const frames = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const times = [];
  const Q = {}; for (const n of order) if (SB[n]) Q[n] = [];
  const HP = [];
  const handSpeed = [];
  let lastHands = null;
  for (let f = 0; f < frames; f++) {
    const t = Math.min(clip.duration, f / FPS);
    times.push(t);
    for (const { it, bone, prop } of ints) {
      if (!bone) continue;
      const v = it.evaluate(t);
      if (prop === 'quaternion') bone.quaternion.set(v[0], v[1], v[2], v[3]);
      else if (prop === 'position' && bone.name === 'mixamorigHips') bone.position.set(v[0], v[1], v[2]);
    }
    fbx.updateMatrixWorld(true);
    const tw = {};
    for (const n of order) {
      if (!SB[n]) continue;
      const delta = worldQ(SB[n]).multiply(sRestW[n].clone().invert());
      tw[n] = delta.multiply(tT[n]);
      const par = TB[n].parent;
      const pw = par && tw[par.name] ? tw[par.name] : (par && par.isBone ? tRestW[par.name] : new THREE.Quaternion());
      const local = pw.clone().invert().multiply(tw[n]);
      Q[n].push(+local.x.toFixed(4), +local.y.toFixed(4), +local.z.toFixed(4), +local.w.toFixed(4));
    }
    const d = worldP(SB.mixamorigHips).sub(sHipsRestW).multiplyScalar(k);
    // auf der Stelle: waagerechte Hüftbewegung (Ausfallschritte) stark gedämpft, Auf und Ab bleibt
    HP.push(+(tHipsRest.x + d.x * 0.15).toFixed(4), +(tHipsRest.y + d.y).toFixed(4), +(tHipsRest.z + d.z * 0.15).toFixed(4));
    const hands = [worldP(SB.mixamorigRightHand), worldP(SB.mixamorigLeftHand)];
    handSpeed.push(lastHands ? hands[0].distanceTo(lastHands[0]) + hands[1].distanceTo(lastHands[1]) : 0);
    lastHands = hands;
  }
  // Kombi teilen: Schnitt an der ruhigsten Handstelle nahe 1/n, 2/n …
  const cuts = [0];
  for (let i = 1; i < names.length; i++) {
    const c = Math.round((frames * i) / names.length), w = Math.round(frames / names.length / 3);
    let best = c, bv = 1e9;
    for (let f = Math.max(1, c - w); f < Math.min(frames - 1, c + w); f++) {
      const v = (handSpeed[f - 1] + handSpeed[f] + handSpeed[f + 1]);
      if (v < bv) { bv = v; best = f; }
    }
    cuts.push(best);
  }
  cuts.push(frames - 1);
  names.forEach((name, i) => {
    const a = cuts[i], b = cuts[i + 1];
    const tracks = [];
    const tt = times.slice(a, b + 1).map((t) => +(t - times[a]).toFixed(4));
    for (const n of order) if (Q[n]) tracks.push({ name: n + '.quaternion', type: 'quaternion', times: tt, values: Q[n].slice(a * 4, (b + 1) * 4) });
    tracks.push({ name: 'mixamorigHips.position', type: 'vector', times: tt, values: HP.slice(a * 3, (b + 1) * 3) });
    out[name] = { name, duration: tt[tt.length - 1], tracks };
    console.log(name.padEnd(10), 'aus', path.basename(file).padEnd(40), `${tt[tt.length - 1].toFixed(2)} s`);
  });
}
fs.writeFileSync(path.join(DIR, 'anims.json'), JSON.stringify(out));
console.log('geschrieben:', path.join(DIR, 'anims.json'), (fs.statSync(path.join(DIR, 'anims.json')).size / 1024).toFixed(0), 'KB');
