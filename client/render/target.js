// Zielauswahl und Markierung in der Spielwelt.
import * as THREE from 'three';
import { toScreen } from './entity.js';

// Feste Klickfläche in CSS-Pixeln, unabhängig von Modell, Grafikstufe und Zoom.
const MOB_HALF_SIZE = 52;

export function pickEntity(camera, entities, me, mx, my) {
  let mob = null, other = null;
  let mobDistance = Infinity, otherDistance = Infinity;
  for (const e of entities) {
    if (e === me || (e.k === 'm' && e.dead) || (e.k === 'b' && !['priester', 'magier'].includes(me?.cls))) continue;
    const y = e.ry || 0, h = e.headY();
    const feet = toScreen(camera, e.rx, y + 0.1, e.rz);
    const head = toScreen(camera, e.rx, y + h, e.rz);
    if (!feet || !head) continue;
    const cy = (feet[1] + head[1]) / 2;
    if (e.k === 'm') {
      const cx = (feet[0] + head[0]) / 2;
      const dx = Math.abs(mx - cx), dy = Math.abs(my - cy);
      // Bei Nahansicht und Bossen auch den Körper außerhalb des Quadrats treffen.
      if (dx > MOB_HALF_SIZE || dy > MOB_HALF_SIZE) {
        if (my < head[1] - 24) continue;
        const side = toScreen(camera, e.rx + (e.scale || 1), y + 0.1, e.rz);
        const radius = side ? Math.abs(side[0] - feet[0]) : 0;
        if (dx > Math.max(radius, MOB_HALF_SIZE) || my > feet[1] + radius * .4) continue;
      }
      // Überlappungen nach der Nähe zur Körpermitte auflösen, unabhängig von der Spawn-Reihenfolge.
      const distance = Math.hypot(dx, dy);
      if (!mob || distance < mobDistance || (distance === mobDistance && e.id < mob.id)) {
        mobDistance = distance;
        mob = e;
      }
    } else {
      const height = Math.max(20, feet[1] - head[1]);
      const width = e.k === 'd' ? Math.max(26, height * .7) : Math.max(24, height * .45);
      const dx = Math.abs(mx - feet[0]);
      if (dx > width || my < head[1] - 6 || my > feet[1] + 8) continue;
      const distance = dx + Math.abs(my - cy) * .5 - (e.k === 'd' ? 20 : 0);
      if (distance < otherDistance) { otherDistance = distance; other = e; }
    }
  }
  // Beute, Spieler und Händler bleiben auch am Rand eines Monsters erreichbar.
  return other && otherDistance <= mobDistance ? other : mob;
}

const COLORS = { m: '#ff5a4a', n: '#5fd86a', p: '#5ab4ff', d: '#ffe066', c: '#ffe066' };

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  x.strokeStyle = '#fff';
  x.lineCap = 'round';
  // gestrichelter Kreis
  x.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.arc(0, 0, 50, i * Math.PI / 2 + 0.28, (i + 1) * Math.PI / 2 - 0.28);
    x.stroke();
  }
  // vier Pfeilspitzen nach innen
  x.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    x.save();
    x.rotate(i * Math.PI / 2);
    x.beginPath();
    x.moveTo(0, -38); x.lineTo(-9, -58); x.lineTo(9, -58); x.closePath();
    x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function softRingTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 36, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.75, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function decal(map, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity, color: '#ffffff' }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.visible = false;
  return m;
}

export class TargetMarker {
  constructor(scene) {
    this.sel = decal(ringTexture(), 1);
    this.hov = decal(softRingTexture(), 0.55);
    scene.add(this.sel, this.hov);
    this.selEnt = null;
    this.lockT = 1;
    this.spin = 0;
  }
  // Größe der Figur auf dem Boden
  static radius(e) {
    if (e.k === 'm') return 0.85 * (e.scale || 1) + 0.15;
    if (e.k === 'd') return 0.6;
    return 1.0;
  }
  // Neues Ziel: Ring zieht sich zusammen
  lock(e) {
    this.lockT = 0;
    this.selEnt = e;
  }
  place(m, e) {
    m.position.set(e.rx, (e.ry || 0) + 0.07, e.rz);
    m.material.color.set(COLORS[e.k] || '#ffffff');
  }
  update(dt, target, hover) {
    if (target !== this.selEnt) this.lock(target);
    this.spin += dt * 1.6;
    this.lockT = Math.min(1, this.lockT + dt * 4.5);
    const showSel = target && !(target.k === 'm' && target.dead);
    this.sel.visible = !!showSel;
    if (showSel) {
      this.place(this.sel, target);
      const r = TargetMarker.radius(target);
      const k = 1 - this.lockT;
      const pulse = 1 + Math.sin(this.spin * 3) * 0.04;
      this.sel.scale.setScalar(r * (1 + k * k * 1.6) * pulse);
      this.sel.rotation.z = this.spin;
      this.sel.material.opacity = 0.65 + this.lockT * 0.35;
    }
    const showHov = hover && hover !== target && hover.k !== 'p' && !(hover.k === 'm' && hover.dead);
    this.hov.visible = !!showHov;
    if (showHov) {
      this.place(this.hov, hover);
      this.hov.material.opacity = hover.k === 'm' ? .92 : .55;
      this.hov.scale.setScalar(TargetMarker.radius(hover) * (hover.k === 'm' ? 1.38 : 1.05));
    }
  }
}
