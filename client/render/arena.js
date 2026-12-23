// Flut im Bossraum: eine Hälfte läuft sichtbar voll und wieder ab.
// Die Geometrie der Gefahr kommt aus shared/arena.js, damit Bild und Schaden immer zusammenpassen.
import * as THREE from 'three';
import { roomHurts, waterSpan } from '../../shared/arena.js';

const add = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const flat = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };

export class Arena {
  constructor(game) {
    this.g = game;
    this.room = null;
    this.group = null;
    this.warn = document.createElement('div');
    this.warn.className = 'room-warn';
    document.body.appendChild(this.warn);
  }
  set(m) {
    const now = performance.now();
    if (!m || !this.room || this.room.k !== m.k) this.clear();
    if (!m) return;
    const old = this.room;
    this.room = { ...m, at: now - (m.ago || 0) };
    if (!old || !this.group) this.build();
  }
  clear() {
    this.room = null;
    this.warn.className = 'room-warn';
    if (!this.group) return;
    this.g.s3d.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.group = null;
    this.g.s3d.setMood(this.g.map?.isDungeon ? this.g.map.theme : 'overworld');
  }
  build() {
    const R = this.room, g = this.g, s3 = g.s3d, map = g.map;
    this.group = new THREE.Group();
    s3.scene.add(this.group);
    const y = this.y = map.heightAt(R.x, R.z);
    this.buildFlood(R, y);
  }
  buildFlood(R, y) {
    const s3 = this.g.s3d;
    s3.hemi.color.set('#6ad8ff'); s3.sun.color.set('#8ab8ff'); s3.scene.fog.color.set('#03203a'); s3.scene.background.set('#021828');
    this.water = new THREE.Mesh(flat(new THREE.PlaneGeometry(1, R.rz * 2 + 1, 40, 14)), new THREE.MeshPhongMaterial({ color: '#2aa8e0', emissive: '#0a4a78', emissiveIntensity: 0.55, transparent: true, opacity: 0.72, shininess: 120, specular: '#dffcff', flatShading: true, depthWrite: false, side: THREE.DoubleSide }));
    this.foam = [0, 1].map(() => new THREE.Mesh(flat(new THREE.PlaneGeometry(0.7, R.rz * 2 + 1)), add('#e8ffff', 0.75)));
    this.group.add(this.water, ...this.foam);
  }
  tickFlood(R, now, t, dt) {
    const [a, b] = waterSpan(R, now), w = Math.max(0.01, b - a), pos = this.water.geometry.attributes.position;
    this.water.position.set((a + b) / 2, this.y + 0.55, R.z); this.water.scale.x = w;
    this.water.visible = w > 0.1;
    for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(pos.getX(i) * w * 0.8 + t * 2.4) * 0.13 + Math.sin(pos.getZ(i) * 0.9 - t * 1.9) * 0.12);
    pos.needsUpdate = true;
    this.foam.forEach((f, i) => { f.position.set((i ? b : a) + Math.sin(t * 3 + i) * 0.12, this.y + 0.62, R.z); f.visible = w > 0.1 && Math.abs((i ? b : a) - R.x) < R.rx - 0.2; });
    if (w > 1 && Math.random() < dt * 14) this.g.fx.particle({ x: a + Math.random() * w, y: this.y + 0.6, z: R.z + (Math.random() - 0.5) * R.rz * 2, c: '#c8f6ff', vy: 1.6, g: 3, s: 0.35, s1: 0.05, life: 0.8 });
  }
  update(dt, now) {
    const R = this.room, me = this.g.me;
    if (!R || !this.group) return;
    this.tickFlood(R, now, now / 1000, dt);
    const bad = me && this.g.isAlive() && roomHurts(R, me.rx, me.rz, now);
    const cls = bad ? 'room-warn on ' + R.k : 'room-warn';
    if (this.warn.className !== cls) { this.warn.className = cls; this.warn.textContent = bad ? 'Raus aus dem Wasser!' : ''; }
  }
}
