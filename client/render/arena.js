// Zweite Boss-Phase: der Raum verwandelt sich sichtbar (Dornen, Flut, Eisfeuer, ewige Nacht).
// Die Geometrie der Gefahr kommt aus shared/arena.js, damit Bild und Schaden immer zusammenpassen.
import * as THREE from 'three';
import * as P from './props.js';
import { ROOMS, roomHurts, safeRadius, waterSpan, lightAt } from '../../shared/arena.js';

const add = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const flat = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };
const rndOf = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export class Arena {
  constructor(game) {
    this.g = game;
    this.room = null;
    this.group = null;
    this.warn = document.createElement('div');
    this.warn.className = 'room-warn';
    document.body.appendChild(this.warn);
    this.m = new THREE.Matrix4();
  }
  set(m) {
    const now = performance.now();
    if (!m || !this.room || this.room.k !== m.k) this.clear();
    if (!m) return;
    const old = this.room;
    this.room = { ...m, at: now - (m.ago || 0) };
    if (!old || !this.group) this.build();
    this.lit0 = old?.lit;
  }
  clear() {
    this.room = null;
    this.warn.className = 'room-warn';
    if (!this.group) return;
    this.g.s3d.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.group = null;
    this.g.s3d.setMood(this.g.map?.isDungeon ? this.g.map.theme : 'overworld');
    if (this.g.world) this.g.world.dim = 1;
  }
  build() {
    const R = this.room, g = this.g, s3 = g.s3d, map = g.map;
    this.group = new THREE.Group();
    s3.scene.add(this.group);
    const y = this.y = map.heightAt(R.x, R.z);
    this['build_' + R.k](R, y, rndOf(7));
  }
  build_dornen(R, y, rnd) {
    const s3 = this.g.s3d;
    s3.hemi.color.set('#ffb0a0'); s3.sun.color.set('#ff9a8a'); s3.scene.fog.color.set('#1a0608'); s3.scene.background.set('#1a0608');
    // gebogene Dornen auf jedem freien Feld außerhalb der Mitte
    this.spots = [];
    for (let z = R.z - R.rz - 1; z < R.z + R.rz + 1; z += 0.95) for (let x = R.x - R.rx - 1; x < R.x + R.rx + 1; x += 0.95) {
      const px = x + (rnd() - 0.5) * 0.7, pz = z + (rnd() - 0.5) * 0.7, d = Math.hypot(px - R.x, pz - R.z);
      if (d > R.r + 0.5 && this.g.map.walkable(px, pz)) this.spots.push({ x: px, z: pz, d, s: 0.7 + rnd() * 0.9, r: rnd() * 6.28, t: (rnd() - 0.5) * 0.9 });
    }
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.55, 1.75, 0));
    const geo = new THREE.TubeGeometry(curve, 6, 0.2, 6, false), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = Math.floor(i / 7) / 6, c = curve.getPoint(k), f = 1 - k * 0.96; pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * f, c.y + (pos.getY(i) - c.y) * f, c.z + (pos.getZ(i) - c.z) * f); }
    geo.computeVertexNormals();
    this.thorns = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#8a3a52', emissive: '#4a0a20', emissiveIntensity: 0.7 }), this.spots.length);
    this.thorns.frustumCulled = false;
    this.group.add(this.thorns);
    this.edge = new THREE.Mesh(flat(new THREE.RingGeometry(0.975, 1, 72)), add('#ff5a7a', 0.9));
    this.edge.position.set(R.x, y + 0.1, R.z);
    this.group.add(this.edge);
  }
  tick_dornen(R, now, t) {
    const r = safeRadius(R, now), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3();
    this.edge.scale.set(r, 1, r);
    this.spots.forEach((p, i) => {
      const k = Math.max(0.001, Math.min(1, (p.d - r) / 1.6)) * p.s;
      this.thorns.setMatrixAt(i, this.m.compose(V.set(p.x, this.y - 0.1, p.z), Q.setFromEuler(E.set(p.t, p.r + Math.sin(t * 1.5 + p.x) * 0.12, p.t * 0.6)), S.set(k, k, k)));
    });
    this.thorns.instanceMatrix.needsUpdate = true;
  }
  build_flut(R, y) {
    const s3 = this.g.s3d;
    s3.hemi.color.set('#6ad8ff'); s3.sun.color.set('#8ab8ff'); s3.scene.fog.color.set('#03203a'); s3.scene.background.set('#021828');
    this.water = new THREE.Mesh(flat(new THREE.PlaneGeometry(1, R.rz * 2 + 1, 40, 14)), new THREE.MeshPhongMaterial({ color: '#2aa8e0', emissive: '#0a4a78', emissiveIntensity: 0.55, transparent: true, opacity: 0.72, shininess: 120, specular: '#dffcff', flatShading: true, depthWrite: false, side: THREE.DoubleSide }));
    this.foam = [0, 1].map(() => new THREE.Mesh(flat(new THREE.PlaneGeometry(0.7, R.rz * 2 + 1)), add('#e8ffff', 0.75)));
    this.group.add(this.water, ...this.foam);
  }
  tick_flut(R, now, t, dt) {
    const [a, b] = waterSpan(R, now), w = Math.max(0.01, b - a), pos = this.water.geometry.attributes.position;
    this.water.position.set((a + b) / 2, this.y + 0.55, R.z); this.water.scale.x = w;
    this.water.visible = w > 0.1;
    for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(pos.getX(i) * w * 0.8 + t * 2.4) * 0.13 + Math.sin(pos.getZ(i) * 0.9 - t * 1.9) * 0.12);
    pos.needsUpdate = true;
    this.foam.forEach((f, i) => { f.position.set((i ? b : a) + Math.sin(t * 3 + i) * 0.12, this.y + 0.62, R.z); f.visible = w > 0.1 && Math.abs((i ? b : a) - R.x) < R.rx - 0.2; });
    if (w > 1 && Math.random() < dt * 14) this.g.fx.particle({ x: a + Math.random() * w, y: this.y + 0.6, z: R.z + (Math.random() - 0.5) * R.rz * 2, c: '#c8f6ff', vy: 1.6, g: 3, s: 0.35, s1: 0.05, life: 0.8 });
  }
  build_frost(R, y) {
    const s3 = this.g.s3d;
    s3.hemi.color.set('#a8c8ff'); s3.scene.fog.color.set('#c8dcf0'); s3.scene.fog.near = 14; s3.scene.fog.far = 48; s3.scene.background.set('#a8c0d8');
    const geo = P.brazierGeo(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.fires = R.fires.map(([x, z]) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.setScalar(1.5);
      const disc = new THREE.Mesh(flat(new THREE.CircleGeometry(R.r, 48)), add('#ff8a3a', 0.16)); disc.position.set(x, y + 0.07, z);
      const ring = new THREE.Mesh(flat(new THREE.RingGeometry(R.r - 0.14, R.r, 64)), add('#ffb45a', 0.9)); ring.position.set(x, y + 0.09, z);
      const light = new THREE.PointLight('#ff9a4a', 0, 20, 1.4); light.position.set(x, y + 3, z);
      this.group.add(m, disc, ring, light);
      return { x, z, disc, ring, light, on: 0 };
    });
  }
  tick_frost(R, now, t, dt) {
    const fx = this.g.fx, me = this.g.me;
    this.fires.forEach((f, i) => {
      f.on += ((R.lit.includes(i) ? 1 : 0) - f.on) * Math.min(1, dt * 3);
      f.light.intensity = f.on * (60 + Math.sin(t * 13 + i) * 10); f.disc.material.opacity = f.on * 0.17; f.ring.material.opacity = f.on * 0.9;
      if (f.on > 0.3 && Math.random() < dt * 26) fx.particle({ x: f.x + (Math.random() - 0.5) * 0.7, y: this.y + 1.7, z: f.z + (Math.random() - 0.5) * 0.7, c: Math.random() < 0.5 ? '#ffd45a' : '#ff7a2a', vy: 2.4, s: 1.1, s1: 0.1, life: 0.65 });
    });
    if (me && Math.random() < dt * 60 * fx.q) fx.particle({ x: me.rx + 12 - Math.random() * 20, y: this.y + 5 + Math.random() * 4, z: me.rz + (Math.random() - 0.5) * 22, c: '#ffffff', vx: -9, vy: -2.5, s: 0.22, s1: 0.18, life: 1.5, a: 0.9 });
  }
  build_nacht(R, y) {
    const s3 = this.g.s3d;
    s3.hemi.intensity = 0.16; s3.sun.intensity = 0.06; s3.scene.fog.color.set('#020106'); s3.scene.fog.near = 16; s3.scene.fog.far = 38; s3.scene.background.set('#020106');
    this.g.world.dim = 0.1;
    this.lamp = new THREE.Group();
    const disc = new THREE.Mesh(flat(new THREE.CircleGeometry(R.r, 56)), add('#8a6aff', 0.16)); disc.position.y = 0.07;
    const ring = new THREE.Mesh(flat(new THREE.RingGeometry(R.r - 0.14, R.r, 72)), add('#c8b0ff', 0.95)); ring.position.y = 0.09;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: '#efe6ff' })); core.position.y = 3.2;
    const light = new THREE.PointLight('#c8b0ff', 130, 17, 1.2); light.position.y = 3.6;
    this.core = core;
    this.lamp.add(disc, ring, core, light);
    this.group.add(this.lamp);
  }
  tick_nacht(R, now, t, dt) {
    const [x, z] = lightAt(R, now);
    this.lamp.position.set(x, this.y, z);
    this.core.rotation.y = t * 2; this.core.position.y = 3.2 + Math.sin(t * 2.2) * 0.2;
    if (Math.random() < dt * 22) this.g.fx.particle({ x: x + (Math.random() - 0.5) * 0.5, y: this.y + 3.2, z: z + (Math.random() - 0.5) * 0.5, c: '#c8b0ff', vy: 0.9, s: 0.7, s1: 0.05, life: 0.9 });
  }
  update(dt, now) {
    const R = this.room, me = this.g.me;
    if (!R || !this.group) return;
    this['tick_' + R.k](R, now, now / 1000, dt);
    const bad = me && this.g.isAlive() && roomHurts(R, me.rx, me.rz, now);
    const cls = bad ? 'room-warn on ' + R.k : 'room-warn';
    if (this.warn.className !== cls) { this.warn.className = cls; this.warn.textContent = bad ? Object.values(ROOMS).find((r) => r.k === R.k).bad : ''; }
  }
}
