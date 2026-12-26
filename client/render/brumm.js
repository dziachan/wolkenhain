// Brumms Körper: das Meshy-Modell des Nutzers (assets/models/monster/brumm.glb, siehe tools/optimize-tier.mjs) mit Knochen (rig.js).
// Im Modell steckt nur das Laufen. Stehen, Hiebe, Brüllen, Sprung und Schlaf legt pose() als Drehungen auf die Knochen;
// welche Haltung wann kommt, entscheidet bear.js.
import * as THREE from 'three';
import { Rig, loadRig } from './rig.js';

const url = new URL('../../assets/models/monster/brumm.glb', import.meta.url);
const K = 2.0;                                         // Modellmaß → Figurenmaß
const HIP = new THREE.Vector3(0, 0.41, -0.281);        // Hüftgelenk: darum richtet er sich auf, die Hinterfüße bleiben stehen
const STRIDE = 10.5;                                    // m/s, bei denen die Laufanimation in Normaltempo nicht rutscht
let src = null, loading;

export const hasBrumm = () => !!src;
export function loadBrumm() { return loading ||= loadRig(url).then((r) => { src = r; }); }

const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class Brumm extends Rig {
  constructor() {
    super(src, 0.0095);
    this.body = new THREE.Group();
    this.tilt = new THREE.Group(); this.tilt.scale.setScalar(K); this.body.add(this.tilt);
    this.tilt.add(this.model);
    this.run.time = Math.random() * src.clip.duration;
    this.t = Math.random() * 20;
  }
  // p: run 0–1, speed m/s, lean/yaw/roll des Rumpfs, front/hind Beine, paw Prankenhieb der Seite side, headX, lie Schlaf 0–1, busy 0–1
  pose(dt, p) {
    this.t += dt; const t = this.t;
    this.gait(dt, p.run * (1 - p.busy), Math.max(0.55, Math.min(1.5, p.speed / STRIDE)));
    const { lean, yaw, roll, front, hind, paw, lie } = p, still = (1 - p.run) * (1 - p.busy), calm = still * (1 - lie);
    // Rumpf: Drehung um die Hochachse in der Mitte, Aufrichten um die Hüfte. Ein Drittel davon biegt das Rückgrat
    const rise = lean * 0.7, bend = lean * 0.15;
    Q2.setFromAxisAngle(Y, yaw); this.tilt.quaternion.copy(Q2).multiply(Q.setFromAxisAngle(X, rise)).multiply(Q.setFromAxisAngle(Z, roll + 0.012 * Math.sin(t * 0.8) * calm + 0.1 * lie));
    V.copy(HIP).applyQuaternion(this.tilt.quaternion); this.tilt.position.copy(HIP).applyQuaternion(Q2).sub(V).multiplyScalar(K);
    this.tilt.position.y -= 0.185 * K * lie;
    // Stehen: atmen, umschauen, ab und zu schnuppern, Stummelschwanz wackelt
    const br = Math.sin(t * 2.1) * 0.022 * calm + Math.sin(t * 1.6) * 0.03 * lie;
    const look = (Math.sin(t * 0.55) + 0.6 * Math.sin(t * 0.23 + 2)) * 0.2 * calm;
    const s = (t % 7.5) / 1.6, sniff = s < 1 ? Math.sin(s * Math.PI) * calm : 0;
    this.add('spine2', bend); this.add('spine03', bend + br);
    this.add('neck1', br * 0.6 + sniff * 0.22 + p.headX * 0.4 + 0.2 * lie, look * 0.5);
    this.add('head', -br * 1.6 + sniff * (0.16 + 0.05 * Math.sin(t * 24)) + p.headX * 0.6 + 0.22 * lie, look * 0.5, look * 0.12 + 0.14 * lie);
    this.add('tail2', 0, Math.sin(t * 6) * 0.3 * (1 - lie), 0);
    for (const [S, side] of [['R', -1], ['L', 1]]) {
      const main = side === p.side ? 1 : 0, hit = paw * (main ? 1 : 0.25);
      this.add('frontUpr' + S, front - hit - br - 1.12 * lie, 0, side * (hit * 0.25 * main + 0.22 * lie));
      this.add('frontLwr' + S, front * 0.25 - hit * 0.28 - 0.3 * lie);
      this.add('frontToe' + S, -front * 0.2 + hit * 0.3 + 0.5 * lie);
      this.add('rearLwr' + S, -rise + hind - 1.15 * lie, 0, side * 0.28 * lie);
      this.add('rearHorselink' + S, -hind * 0.3 - 0.1 * lie);
      this.add('rearFoot' + S, hind * 0.3 + 0.2 * lie);
    }
  }
}
