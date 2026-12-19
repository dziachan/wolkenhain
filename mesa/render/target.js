// Zielmarkierung: drehender Ring unter dem Ziel, schwacher Ring beim Drüberfahren, Schwert-Mauszeiger.
import * as THREE from 'three';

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
      this.hov.scale.setScalar(TargetMarker.radius(hover) * 1.05);
    }
  }
}

// Mauszeiger als kleine Bilder (Schwert für Monster, Sprechblase für NPCs, Hand für Beute)
function cursorUrl(draw, hx = 2, hy = 2) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.lineJoin = 'round';
  draw(x);
  return `url(${c.toDataURL()}) ${hx} ${hy}, pointer`;
}
export const CURSORS = {
  m: cursorUrl((x) => {
    // Schwert, Spitze oben links
    x.translate(16, 16); x.rotate(-Math.PI / 4);
    x.fillStyle = '#e8f0ff'; x.strokeStyle = '#2a1810'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, -15); x.lineTo(3.5, -10); x.lineTo(3.5, 5); x.lineTo(-3.5, 5); x.lineTo(-3.5, -10); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#e9b84a';
    x.beginPath(); x.rect(-8, 5, 16, 3.5); x.fill(); x.stroke();
    x.fillStyle = '#8a5a32';
    x.beginPath(); x.rect(-2.2, 8.5, 4.4, 6); x.fill(); x.stroke();
  }, 3, 3),
  n: cursorUrl((x) => {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#2a1810'; x.lineWidth = 2;
    x.beginPath(); x.ellipse(17, 13, 13, 10, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(8, 20); x.lineTo(4, 29); x.lineTo(14, 22); x.fill();
    x.fillStyle = '#2a1810';
    for (const dx of [-5, 0, 5]) { x.beginPath(); x.arc(17 + dx, 13, 1.8, 0, Math.PI * 2); x.fill(); }
  }, 4, 28),
  d: cursorUrl((x) => {
    x.fillStyle = '#ffe066'; x.strokeStyle = '#2a1810'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(6, 12); x.lineTo(26, 12); x.lineTo(23, 28); x.lineTo(9, 28); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(11, 12); x.quadraticCurveTo(16, 2, 21, 12); x.stroke();
  }, 16, 16),
};
