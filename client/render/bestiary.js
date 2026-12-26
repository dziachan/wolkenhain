// Blender-Netze teilen sich Geometrie und Material. Jeder Gegner bewegt
// seine Gelenke unabhängig. Quantisierte Positionen bleiben auf der GPU.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GRAD, outlineMat } from './toon.js';

const url = new URL('../../assets/models/monster/bestiarium.glb', import.meta.url);
const bearUrl = new URL('../../assets/models/monster/baer.glb', import.meta.url);   // Brumm, der Bär des Bärenhüters
const paint = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD });
paint.__keep = true;
const recipes = new Map();
let loading;

export const hasSculpt = id => recipes.has(id);

export function loadBestiary() {
  loadGlb(bearUrl).catch((err) => console.warn('Ersatzmodell für den Bären', err));
  return loading ||= loadGlb(url).then(() => [...recipes.keys()].filter((id) => id !== 'baer').length);
}
function loadGlb(from) {
  return new GLTFLoader().loadAsync(from.href).then(({ scene }) => {
    scene.traverse(o => {
      if (!o.isMesh) return;
      const [id, role] = o.name.split('__');
      const { anchor, gait, height } = o.userData;
      if (!role || !anchor || !height || !o.geometry.attributes.color) return;
      o.geometry.__keep = true;
      if (!recipes.has(id)) recipes.set(id, { gait, height, parts: [] });
      recipes.get(id).parts.push({ role, anchor, source: o });
    });
  });
}

// Je Fuß die Auflagehöhe beim Abrollen vorausberechnen. Bei Krabben
// und Spinnen sitzen die Zehen weit vor oder hinter dem Beingelenk.
function footProfile(source, anchor) {
  const pos = source.geometry.attributes.position;
  const samples = [];
  for (let k = -12; k <= 12; k++) {
    const angle = k * .05;
    let low = Infinity;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j) * source.scale.y + source.position.y - anchor[1];
      const z = pos.getZ(j) * source.scale.z + source.position.z - anchor[2];
      low = Math.min(low, c * y - s * z);
    }
    samples.push(-low);
  }
  return samples;
}

export function sculpt(def) {
  const recipe = recipes.get(def.id);
  if (!recipe) return null;
  const body = new THREE.Group();
  const result = { body, gait: recipe.gait, h: recipe.height, arms: [], legs: [], sculpted: true };
  for (const part of recipe.parts) {
    const { role, anchor, source } = part;
    const joint = new THREE.Group();
    joint.name = role;
    joint.position.fromArray(anchor);
    const mesh = new THREE.Mesh(source.geometry, paint);
    mesh.position.copy(source.position).sub(joint.position);
    mesh.scale.copy(source.scale);
    mesh.quaternion.copy(source.quaternion);
    const rim = new THREE.Mesh(source.geometry, outlineMat(.023));
    mesh.add(rim);
    joint.add(mesh);
    body.add(joint);
    if (role.startsWith('arm')) result.arms.push(joint);
    else if (role.startsWith('leg')) {
      const i = Number(role.slice(3));
      joint.userData.sole = part.sole ||= footProfile(source, anchor);
      joint.userData.ph = Math.PI * (i === -1 ? 0 : (i + Math.floor(i / 2)) % 2);
      joint.userData.spider = ['spider', 'crab', 'beetle'].includes(def.kind);
      result.legs.push(joint);
    } else if (role === 'head' || role === 'tail') result[role] = joint;
  }
  return result;
}
