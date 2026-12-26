// Gemeinsames Gerüst für Tiere aus Meshy (Brumm, Reittiere): Modell mit Knochen, dessen einzige Animation das Laufen ist.
// Alles andere sind Zusatzdrehungen auf den Knochen (add). In Ruhehaltung ist kein Knochen gedreht, Achsen = Modellachsen (vorn = +Z).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GRAD, outlineMat } from './toon.js';

// Einmal laden, Netz und Material teilen sich alle Tiere derselben Art
export async function loadRig(url) {
  const { scene, animations } = await new GLTFLoader().loadAsync(url.href);
  let mesh; scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  mesh.geometry.__keep = true;
  const mat = new THREE.MeshToonMaterial({ map: mesh.material.map, gradientMap: GRAD });
  mat.__keep = true; mat.userData.shader = true;   // kein Guckloch (world.js): Stalltiere und gerittene Tiere teilen sich das Material
  return { scene, mat, clip: animations[0] };
}

const Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Rig {
  constructor(src, rimWidth) {
    this.model = clone(src.scene);
    this.model.traverse((o) => { if (o.isSkinnedMesh) this.mesh = o; });
    const mesh = this.mesh;
    mesh.material = src.mat; mesh.frustumCulled = false; mesh.castShadow = true;
    this.rim = new THREE.SkinnedMesh(mesh.geometry, outlineMat(rimWidth));
    this.rim.bind(mesh.skeleton, mesh.bindMatrix); this.rim.frustumCulled = false; mesh.parent.add(this.rim);
    this.bones = {}; for (const b of mesh.skeleton.bones) this.bones[b.name.replace(/[._]/g, '')] = b;
    this.base = mesh.skeleton.bones.map((b) => [b, b.quaternion.clone()]);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.run = this.mixer.clipAction(src.clip); this.run.play();
  }
  // Laufen mit Gewicht 0–1. Vorher unsere Drehungen vom letzten Bild zurücknehmen: der Mixer schreibt nur, was sich in der Animation geändert hat
  gait(dt, weight, tempo) {
    for (const [b, q] of this.base) b.quaternion.copy(q);
    this.run.setEffectiveWeight(weight); this.run.setEffectiveTimeScale(tempo);
    this.mixer.update(dt);
    for (const [b, q] of this.base) q.copy(b.quaternion);
  }
  // Zusatzdrehung um die Achsen des Elternknochens
  add(name, x, y = 0, z = 0) { this.bones[name].quaternion.premultiply(Q.setFromEuler(E.set(x, y, z))); }
  dispose() { this.mixer.stopAllAction(); this.mesh.skeleton.dispose(); }
}
