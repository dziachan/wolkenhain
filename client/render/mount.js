// Reittiere: Modelle des Nutzers aus Meshy (assets/models/reittiere, siehe tools/optimize-tier.mjs) mit Knochen (rig.js).
// Im Modell steckt nur das Laufen; das Stehen (atmen, umschauen, Ohren, Schweif) bewegt update() je Tier etwas anders.
// Der Sitz (bob) klebt in jedem Bild am echten, mitverformten Rücken. Wie die Beine anliegen, steht in RIDE und wird in avatar.js gelöst.
import * as T from 'three';
import { MOUNTS } from '../../shared/data/mounts.js';
import { Rig, loadRig } from './rig.js';

const url = (n) => new URL(`../../assets/models/reittiere/${n}.glb`, import.meta.url);
// k: Größe · seat: Stelle auf dem Rücken [Höhe, z] im Modell · tempo: Laufanimation bei Reittempo · hit: Aufsetzen der Hinter- und Vorderbeine (Anteil der Animation)
// ride (Welteinheiten, vom Sitz aus): lift Hüfte über dem Fell, back nach hinten · Knöchel x seitlich, y tiefer, z nach vorn · out Knie nach außen · lean Vorbeugen · hand Griff ins Nackenfell
const KIND = {
  lamm: { k: 2.75, seat: [0.53, -0.09], tempo: 0.85, hit: [0.46, 0.86], chest: 'chest', front: ['clavicleR', 'clavicleL'], neck: 'neck1', head: 'head', ears: ['head03', 'jaw01'], tail: ['tail2'],
    ride: { lift: 0.12, x: 0.66, y: 0.62, z: 0.3, out: 0.9, lean: 0.16, hand: [0.17, 0.2, 0.5] } },
  hase: { k: 3.5, seat: [0.375, -0.115], tempo: 0.8, hit: [0.46, 0.86], chest: 'chest', front: ['clavicleR', 'clavicleL'], neck: 'neck1', head: 'head', ears: null, bow: 0.44, tail: ['tail01', 'tail02'],
    ride: { lift: 0.12, x: 0.62, y: 0.7, z: 0.25, out: 0.8, lean: 0.32, hand: [0.17, 0.1, 0.44] } },
  wolf: { k: 3.2, seat: [0.455, -0.115], tempo: 0.78, hit: [0.46, 0.86], chest: 'neck01', front: ['frontUprR', 'frontUprL'], neck: 'neck2', head: 'head', ears: ['earR', 'earL'], tail: ['tail1', 'tail2'],
    ride: { lift: 0.12, x: 0.52, y: 0.8, z: 0.2, out: 0.7, lean: 0.16, hand: [0.17, 0.34, 0.46] } },
};
const src = {};
let loading;
export function loadMounts() {
  return loading ||= Promise.all(Object.keys(KIND).map((n) => loadRig(url(n)).then((r) => { src[n] = r; })));
}
export const mountsReady = () => Object.keys(KIND).every((n) => src[n]);

const V = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), M = new T.Matrix4(), M2 = new T.Matrix4();
// Die Punkte des Rückens um z, auf denen der Sitz aufliegt
function backPoints(geo, y, z) {
  const p = geo.attributes.position, all = [];
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i) - z); if (d < 0.08 && Math.abs(p.getY(i) - y) < 0.05) all.push([d, i]); }
  return all.sort((a, b) => a[0] - b[0]).slice(0, 8).map((a) => a[1]);
}

export class Mount {
  constructor(id) {
    this.id = id;
    this.kind = MOUNTS[id]?.model || 'lamm';
    const D = this.D = KIND[this.kind];
    this.root = new T.Group();
    this.bob = new T.Group(); this.root.add(this.bob);   // hier sitzt die Figur, Ursprung = Berührungspunkt
    this.seatY = D.seat[0] * D.k;
    this.ride = { ...D.ride, grip: [-1, 1].map((x) => new T.Vector3(x * D.ride.hand[0], D.ride.hand[1], D.ride.hand[2])) };   // grip: Hände rechts und links im Fell, wandern mit dem Nacken
    this.bob.position.set(0, this.seatY, D.seat[1] * D.k);
    this.move = 0; this.t = Math.random() * 20; this.pitch = 0; this.footfall = false;
    if (src[this.kind]) this.build();
    else loadMounts().then(() => { if (!this.gone) this.build(); }, () => {});
  }
  build() {
    const D = this.D, s = src[this.kind];
    const rig = this.rig = new Rig(s, 0.02 / D.k);
    rig.model.scale.setScalar(D.k);
    this.root.add(rig.model);
    s.back ||= [0.09, -0.09].map((d) => backPoints(rig.mesh.geometry, D.seat[0], D.seat[1] + d));
    s.rest ||= s.back.map((l) => l.reduce((v, i) => v.add(V.fromBufferAttribute(rig.mesh.geometry.attributes.position, i)), new T.Vector3()).divideScalar(l.length));
    s.grip ||= this.ride.grip.map((g) => {
      const p = rig.mesh.geometry.attributes.position, to = V.copy(g).divideScalar(D.k).add(A.set(0, D.seat[0], D.seat[1])).clone(), all = [];
      for (let i = 0; i < p.count; i++) all.push([V.fromBufferAttribute(p, i).distanceTo(to), i]);
      return all.sort((a, b) => a[0] - b[0]).slice(0, 4).map((a) => a[1]);
    });
    this.update(0, false);
  }
  // moving: läuft · size und tempo bremsen den Galopp zum gemächlichen Trott (Stalltiere)
  update(dt, moving, size = 1, tempo = 1) {
    const rig = this.rig, D = this.D;
    if (!rig) return;
    this.t += dt;
    this.move += ((moving ? 1 : 0) - this.move) * Math.min(1, dt * 9);
    const t = this.t, m = this.move, calm = 1 - m, len = rig.run.getClip().duration, before = rig.run.time / len;
    rig.gait(dt, m * size, D.tempo * tempo);
    const after = rig.run.time / len;
    this.footfall = moving && dt > 0 && D.hit.some((h) => before > after ? h > before || h <= after : h > before && h <= after);
    this.idle(t, calm, m);
    this.saddle();
  }
  idle(t, calm, m) {
    // Mit Reiter senkt der Hase den Kopf, damit die Ohren vor dem Gesicht der Figur stehen und nicht darin
    this.bend = (this.bend || 0) + ((this.bob.children.length ? this.D.bow || 0 : 0) - (this.bend || 0)) * 0.2;
    const rig = this.rig, D = this.D, wolf = this.kind === 'wolf', hase = this.kind === 'hase';
    // Atmen: die Brust hebt sich, Vorderbeine und Kopf gleichen aus
    const br = Math.sin(t * (hase ? 2.8 : 1.9)) * 0.018 * calm;
    rig.add(D.chest, br); for (const f of D.front) rig.add(f, -br);
    // Umschauen: der Wolf ruhig und weit, Lamm und Hase in kleinen Blicken; dazwischen schnuppert der Hase, das Lamm kaut, der Wolf wittert
    const look = (Math.sin(t * 0.5) + 0.6 * Math.sin(t * 0.21 + 2)) * (wolf ? 0.24 : 0.17) * calm;
    const c = (t % (hase ? 4.6 : 7)) / (hase ? 1.3 : 2), act = c < 1 ? Math.sin(c * Math.PI) * calm : 0;
    const nod = hase ? act * (0.1 + 0.035 * Math.sin(t * 26)) : wolf ? -act * 0.16 : act * (0.12 + 0.03 * Math.sin(t * 13));
    rig.add(D.neck, nod * 0.5 + this.bend * 0.45, look * 0.5);
    rig.add(D.head, nod * 0.6 - br + this.bend * 0.55, look * 0.5, look * 0.14 + (hase ? 0.09 * Math.sin(t * 0.7) * calm : 0));
    if (D.ears) for (const [i, e] of D.ears.entries()) {   // Ohren zucken einzeln, beim Laufen wippen sie
      const z = i ? 1 : -1, f = Math.max(0, Math.sin(t * 1.3 + i * 2.4) - 0.93) * 14 * Math.sin(t * 30);
      rig.add(e, 0, wolf ? f * 0.25 * calm : 0, z * (f * 0.16 * calm + (wolf ? 0 : (0.05 * Math.sin(t * 2 + i) * calm + 0.16 * Math.sin(rig.run.time * 33) * m))));
    }
    const wag = wolf ? Math.sin(t * 1.7) * 0.2 : Math.sin(t * 11) * 0.16 * Math.max(0, Math.sin(t * 0.9));
    for (const [i, b] of D.tail.entries()) rig.add(b, 0, wag * (i ? 0.8 : 1) * (0.35 + 0.65 * calm));
  }
  // Sitz auf den Rücken legen, wie er in diesem Augenblick wirklich verformt ist
  saddle() {
    const s = src[this.kind], mesh = this.rig.mesh, D = this.D;
    if (this.bob.children.length < 1 && !this.probe) return;
    this.root.updateMatrixWorld(true);   // nicht updateWorldMatrix: nur so rechnet das Netz seine Bindung mit
    M.copy(this.root.matrixWorld).invert().multiply(mesh.matrixWorld);
    const at = (list, out) => { out.set(0, 0, 0); for (const i of list) { V.fromBufferAttribute(mesh.geometry.attributes.position, i); mesh.applyBoneTransform(i, V); out.add(V); } return out.divideScalar(list.length).applyMatrix4(M); };
    at(s.back[0], A); at(s.back[1], B);
    const rest = (s.rest[0].y + s.rest[1].y) / 2 * D.k, restZ = (s.rest[0].z + s.rest[1].z) / 2 * D.k;
    const tilt = Math.atan2(B.y - A.y, A.z - B.z) - Math.atan2(s.rest[1].y - s.rest[0].y, s.rest[0].z - s.rest[1].z);
    this.bob.position.set(0, this.seatY + (A.y + B.y) / 2 - rest, D.seat[1] * D.k + (A.z + B.z) / 2 - restZ);
    this.bob.rotation.x = tilt;
    this.bob.updateMatrix(); const back = M2.copy(this.bob.matrix).invert();
    for (const [i, g] of this.ride.grip.entries()) { at(s.grip[i], g).applyMatrix4(back); g.y += 0.06; g.z -= 0.05; g.x = (i ? 1 : -1) * Math.max(0.12, Math.abs(g.x)); }   // Handgelenk knapp über und hinter dem Fell
  }
  dispose() { this.gone = true; this.rig?.dispose(); this.root.removeFromParent(); }
}
