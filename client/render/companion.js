// Begleiter: Platzhalter-Figuren aus Grundformen, die hinter ihrem Spieler herschweben.
// Die echten Modelle kommen später; Form und Farben stehen in shared/data/companions.js.
import * as THREE from 'three';
import { PETS } from '../../shared/data/companions.js';
import { toonGradient, glowSprite } from './world.js';

const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGradient(), ...o });
const eyeMat = new THREE.MeshBasicMaterial({ color: '#2a2230' });
const blushMat = new THREE.MeshBasicMaterial({ color: '#ff9aa8', transparent: true, opacity: 0.6 });

function face(g, r, y = 0, z = 0) {
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 10, 8), eyeMat);
    e.position.set(s * r * 0.32, y + r * 0.08, z + r * 0.9);
    e.scale.set(1, 1.35, 0.6);
    const b = new THREE.Mesh(new THREE.CircleGeometry(r * 0.14, 12), blushMat);
    b.position.set(s * r * 0.55, y - r * 0.15, z + r * 0.8);
    b.rotation.y = s * 0.5;
    g.add(e, b);
  }
}

function build(P) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const parts = { body, wings: [] };
  if (P.shape === 'cloud') {
    const m = toon(P.c);
    for (const [x, y, z, r] of [[0, 0, 0, 0.32], [-0.26, -0.05, -0.04, 0.22], [0.27, -0.04, -0.03, 0.23], [0.05, 0.2, -0.06, 0.2], [-0.12, -0.14, 0.08, 0.18], [0.14, -0.15, 0.06, 0.17]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m);
      s.position.set(x, y, z);
      body.add(s);
    }
    const tint = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), toon(P.c2, { transparent: true, opacity: 0.5 }));
    tint.position.set(0, -0.2, -0.05); tint.scale.set(1.6, 0.5, 1);
    body.add(tint);
    face(body, 0.32);
  } else if (P.shape === 'spark') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), toon(P.c, { emissive: P.c, emissiveIntensity: 0.7 }));
    body.add(core);
    face(body, 0.22);
    const glow = glowSprite(P.c, 1.4, 0.7);
    body.add(glow);
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      w.geometry.translate(0.21, 0, 0);
      w.position.set(s * 0.12, 0.08, -0.08);
      w.scale.x = s;
      body.add(w);
      parts.wings.push(w);
    }
  } else {
    const m = toon(P.c);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), m);
    ball.scale.set(1, 0.88, 1);
    body.add(ball);
    for (const [x, y, z] of [[0.18, 0.12, 0.16], [-0.2, 0.05, 0.14], [0.05, -0.18, 0.2], [-0.08, 0.2, -0.2]]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(P.c2));
      spot.position.set(x, y, z);
      body.add(spot);
    }
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), toon('#9be36b'));
      leaf.scale.set(0.5, 0.15, 1.2);
      leaf.position.set(s * 0.08, 0.33, 0);
      leaf.rotation.set(0.4, 0, s * 0.7);
      body.add(leaf);
    }
    face(body, 0.3);
  }
  // kleiner Schatten am Boden
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  parts.shadow = shadow;
  return { g, parts };
}

export class Companion {
  constructor(id, scene) {
    this.id = id;
    this.def = PETS[id];
    this.scene = scene;
    const { g, parts } = build(this.def);
    this.root = g;
    this.parts = parts;
    scene.add(g, parts.shadow);
    this.x = null; this.z = 0; this.y = 0; this.t = Math.random() * 10; this.yaw = 0;
    this.rx = 0; this.ry = 0; this.rz = 0;
  }
  // schwebt schräg hinter der Schulter des Spielers, holt bei Abstand schneller auf
  update(dt, owner, heightAt) {
    this.t += dt;
    const f = owner.avYaw ?? owner.f ?? 0;
    const tx = owner.rx - Math.sin(f) * 1.1 + Math.cos(f) * 0.9, tz = owner.rz - Math.cos(f) * 1.1 - Math.sin(f) * 0.9;
    if (this.x === null) { this.x = tx; this.z = tz; }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d > 25) { this.x = tx; this.z = tz; }
    else { const k = Math.min(1, dt * (1.6 + d * 0.9)); this.x += dx * k; this.z += dz * k; }
    // beim Hinterherfliegen in Flugrichtung schauen, sonst in die Blickrichtung des Spielers
    const want = d > 0.3 ? Math.atan2(dx, dz) : f;
    const diff = ((((want - this.yaw) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += diff * Math.min(1, dt * 4);
    const ground = owner.airY ?? heightAt(this.x, this.z);
    const bob = Math.sin(this.t * 2.6) * 0.12;
    this.y = ground + 1.6 + bob;
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.yaw;
    const sq = 1 + Math.sin(this.t * 5.2) * 0.04;
    this.parts.body.scale.set(sq, 2 - sq, sq);
    for (const w of this.parts.wings) w.rotation.y = Math.sin(this.t * 22) * 0.7 * Math.sign(w.scale.x);
    this.parts.shadow.position.set(this.x, ground + 0.05, this.z);
    this.parts.shadow.visible = owner.airY == null;
    // Ziel für Effekte (Beute fliegt hierher)
    this.rx = this.x; this.ry = this.y - 1.4; this.rz = this.z;
  }
  hop() { this.t = 0; this.parts.body.position.y = 0.25; setTimeout(() => { this.parts.body.position.y = 0; }, 160); }
  dispose() {
    this.scene.remove(this.root, this.parts.shadow);
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== eyeMat && o.material !== blushMat) o.material.dispose(); });
    this.parts.shadow.geometry.dispose(); this.parts.shadow.material.dispose();
  }
}
