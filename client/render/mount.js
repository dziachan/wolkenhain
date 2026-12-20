// Reittiere aus Grundformen im Toon-Look (Welt-Einheiten, Blick nach +Z).
// root dreht sich mit der Figur, bob wippt beim Laufen und trägt den Reiter (seat).
import * as THREE from 'three';
import { part, geo } from './toon.js';

const OW = 0.025;   // Umrissbreite

function sph(color, r, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) {
  const m = part(geo('m-sph' + r, () => new THREE.SphereGeometry(r, 20, 14)), color, { ow: OW, ...o });
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
function cyl(color, r0, r1, h, x, y, z, o = {}) {
  const g = geo(`m-cyl${r0}|${r1}|${h}`, () => { const c = new THREE.CylinderGeometry(r0, r1, h, 12); c.translate(0, -h / 2, 0); return c; });
  const m = part(g, color, { ow: OW * 0.5, ...o });
  m.position.set(x, y, z);
  return m;
}
function cone(color, r, h, x, y, z, o = {}) {
  const m = part(geo(`m-cone${r}|${h}`, () => new THREE.ConeGeometry(r, h, 12)), color, { ow: OW * 0.4, ...o });
  m.position.set(x, y, z);
  return m;
}
function eyes(g, x, y, z, r = 0.07) {
  for (const s of [-1, 1]) {
    const e = sph('#ffffff', r, s * x, y, z, 1, 1.15, 0.6, { outline: false });
    const p = sph('#20161a', r * 0.6, s * x, y - r * 0.08, z + r * 0.35, 1, 1.2, 0.5, { outline: false });
    const hl = sph('#ffffff', r * 0.22, s * x + r * 0.2, y + r * 0.3, z + r * 0.6, 1, 1, 1, { outline: false });
    g.add(e, p, hl);
  }
}
// Bein mit Drehpunkt an der Hüfte
function leg(color, foot, x, y, z, len, r = 0.09) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.add(cyl(color, r, r * 0.85, len, 0, 0, 0));
  const f = sph(foot, r * 1.15, 0, -len, 0.02, 1, 0.7, 1.25);
  pivot.add(f);
  return pivot;
}
function saddle(g, color, y, z = 0) {
  const s = part(geo('m-saddle', () => { const c = new THREE.CylinderGeometry(0.34, 0.38, 0.14, 18); return c; }), color, { ow: 0.02 });
  s.scale.set(1, 1, 1.25); s.position.set(0, y, z);
  const rim = part(geo('m-srim', () => new THREE.TorusGeometry(0.36, 0.04, 8, 20)), '#e9c25a', { ow: 0.01 });
  rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1.25, 1); rim.position.set(0, y + 0.05, z);
  const front = sph(color, 0.1, 0, y + 0.1, z + 0.36, 1.4, 1, 0.8);
  g.add(s, rim, front);
}

// ------------------------------------------------------------------ Arten
function schaf() {
  const bob = new THREE.Group(), legs = [];
  const W = '#fbfaf6', D = '#4a4048';
  bob.add(sph(W, 0.55, 0, 0.98, 0, 1.05, 0.85, 1.35));
  for (const [x, y, z, r] of [[0.38, 1.12, 0.35, 0.28], [-0.38, 1.12, 0.35, 0.28], [0.4, 1.05, -0.35, 0.3], [-0.4, 1.05, -0.35, 0.3],
    [0, 1.3, 0.25, 0.3], [0, 1.28, -0.4, 0.3], [0.45, 0.85, 0, 0.27], [-0.45, 0.85, 0, 0.27], [0, 0.9, 0.62, 0.3], [0, 0.95, -0.7, 0.28]]) {
    bob.add(sph(W, r, x, y, z));
  }
  const head = new THREE.Group();
  head.position.set(0, 1.28, 0.82);
  head.add(sph(D, 0.28, 0, 0, 0.05, 0.9, 1, 1.15));
  head.add(sph('#6a5e66', 0.16, 0, -0.08, 0.28, 1.1, 0.8, 0.8));
  head.add(sph(W, 0.18, 0, 0.22, -0.02, 1.3, 0.8, 1));
  for (const s of [-1, 1]) { const e = sph(D, 0.13, s * 0.3, 0.05, 0, 1.5, 0.5, 0.8); e.rotation.z = s * 0.4; head.add(e); }
  eyes(head, 0.12, 0.06, 0.27, 0.075);
  bob.add(head);
  bob.add(sph(W, 0.18, 0, 1.08, -0.92));
  saddle(bob, '#d0453b', 1.36, -0.05);
  for (const [x, z, ph] of [[0.28, 0.45, 0], [-0.28, 0.45, Math.PI], [0.28, -0.42, Math.PI], [-0.28, -0.42, 0]]) {
    const l = leg(D, '#2a2224', x, 0.72, z, 0.6, 0.085);
    l.userData.ph = ph; legs.push(l); bob.add(l);
  }
  return { bob, legs, head, seatY: 1.42, gait: 'trot', speed: 10 };
}

function fuchs() {
  const bob = new THREE.Group(), legs = [];
  const O = '#f0782e', Wt = '#fff6ea', D = '#3a2420';
  const body = part(geo('m-fox', () => { const c = new THREE.CapsuleGeometry(0.33, 0.85, 6, 14); c.rotateX(Math.PI / 2); return c; }), O, { ow: 0.02 });
  body.position.set(0, 1.0, 0);
  bob.add(body);
  bob.add(sph(Wt, 0.3, 0, 0.95, 0.5, 0.95, 0.95, 0.8));
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.8);
  head.add(sph(O, 0.3, 0, 0, 0, 1.05, 0.95, 1));
  const snout = cone(Wt, 0.15, 0.36, 0, -0.08, 0.32); snout.rotation.x = Math.PI / 2; head.add(snout);
  head.add(sph(D, 0.05, 0, -0.07, 0.5));
  for (const s of [-1, 1]) {
    head.add(sph(Wt, 0.13, s * 0.17, -0.1, 0.12, 1, 0.8, 1));
    const e = cone(O, 0.11, 0.3, s * 0.17, 0.32, -0.04); e.rotation.z = -s * 0.25; head.add(e);
    const ei = cone('#3a2420', 0.06, 0.18, s * 0.17, 0.3, 0.0); ei.rotation.z = -s * 0.25; head.add(ei);
  }
  eyes(head, 0.12, 0.08, 0.24, 0.065);
  bob.add(head);
  // buschiger Schweif
  const tail = new THREE.Group();
  tail.position.set(0, 1.08, -0.72);
  const pts = [[0, 0, 0, 0.2], [0, 0.12, -0.22, 0.25], [0, 0.32, -0.38, 0.27], [0, 0.56, -0.44, 0.24], [0, 0.76, -0.4, 0.18]];
  pts.forEach(([x, y, z, r], i) => tail.add(sph(i === pts.length - 1 ? Wt : O, r, x, y, z)));
  bob.add(tail);
  saddle(bob, '#2e5fa8', 1.33, -0.05);
  for (const [x, z, ph] of [[0.2, 0.5, 0], [-0.2, 0.5, Math.PI], [0.22, -0.45, Math.PI * 0.9], [-0.22, -0.45, -Math.PI * 0.1]]) {
    const l = leg(O, D, x, 0.82, z, 0.72, 0.075);
    l.userData.ph = ph; legs.push(l); bob.add(l);
  }
  return { bob, legs, head, tail, seatY: 1.39, gait: 'gallop', speed: 12 };
}

function hase() {
  const bob = new THREE.Group(), legs = [];
  const C = '#f6efe4', P = '#ffb3c6';
  bob.add(sph(C, 0.55, 0, 0.88, -0.08, 1.0, 0.95, 1.15));
  bob.add(sph(C, 0.3, 0, 0.75, 0.45, 1.1, 0.9, 0.9));
  const head = new THREE.Group();
  head.position.set(0, 1.4, 0.55);
  head.add(sph(C, 0.36, 0, 0, 0, 1.05, 0.95, 0.95));
  head.add(sph(P, 0.05, 0, -0.05, 0.34));
  for (const s of [-1, 1]) {
    head.add(sph('#ffffff', 0.1, s * 0.09, -0.12, 0.29, 1, 0.8, 0.7));
    const ear = new THREE.Group();
    ear.position.set(s * 0.14, 0.28, -0.05);
    ear.rotation.z = -s * 0.18;
    ear.add(sph(C, 0.12, 0, 0.32, 0, 0.75, 2.8, 0.45));
    ear.add(sph(P, 0.08, 0, 0.32, 0.04, 0.7, 2.5, 0.3, { outline: false }));
    ear.userData.s = s;
    head.add(ear);
    (head.userData.ears ||= []).push(ear);
    head.add(sph('#ffc8d4', 0.06, s * 0.22, -0.1, 0.24, 1, 0.6, 0.4, { outline: false }));
  }
  eyes(head, 0.14, 0.05, 0.28, 0.08);
  bob.add(head);
  bob.add(sph('#ffffff', 0.17, 0, 0.95, -0.72));
  saddle(bob, '#4fb36a', 1.3, -0.1);
  // Vorderpfoten und große Hinterläufe
  for (const s of [-1, 1]) {
    const f = leg(C, C, s * 0.2, 0.5, 0.5, 0.38, 0.11); f.userData.front = true; legs.push(f); bob.add(f);
    const hnd = new THREE.Group();
    hnd.position.set(s * 0.35, 0.55, -0.25);
    hnd.add(sph(C, 0.26, 0, 0, 0, 0.8, 1, 1.2));
    hnd.add(sph(C, 0.14, 0, -0.42, 0.22, 0.9, 0.55, 1.9));
    legs.push(hnd); bob.add(hnd);
  }
  return { bob, legs, head, seatY: 1.36, gait: 'hop', speed: 7 };
}

const BUILD = { schaf, fuchs, hase };

export class Mount {
  constructor(id) {
    const d = (BUILD[id] || schaf)();
    this.id = id;
    this.root = new THREE.Group();
    this.bob = d.bob;
    this.root.add(this.bob);
    this.legs = d.legs; this.head = d.head; this.tail = d.tail;
    this.seatY = d.seatY;
    this.gait = d.gait;
    this.gspeed = d.speed;
    this.phase = 0;
    this.move = 0;
    this.t = Math.random() * 10;
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  update(dt, moving) {
    this.t += dt;
    this.move += ((moving ? 1 : 0) - this.move) * Math.min(1, dt * 8);
    const m = this.move, t = this.t;
    const before = this.phase;
    this.phase += dt * this.gspeed * m;
    const ph = this.phase;
    if (this.gait === 'hop') {
      this.footfall = moving && Math.sin(before) > 0 && Math.sin(ph) <= 0;
      const s = Math.sin(ph);
      this.bob.position.y = Math.max(0, s) * 0.38 * m + Math.sin(t * 2) * 0.01 * (1 - m);
      this.bob.rotation.x = -Math.cos(ph) * 0.12 * m;
      for (const l of this.legs) l.rotation.x = l.userData.front ? -Math.max(0, s) * 0.9 * m : Math.max(0, -Math.cos(ph)) * 0.8 * m;
      for (const e of this.head.userData.ears || []) e.rotation.x = -0.3 * m * Math.max(0, s) + Math.sin(t * 3 + e.userData.s) * 0.05;
    } else {
      this.footfall = moving && Math.floor(before / Math.PI) !== Math.floor(ph / Math.PI);
      const amp = this.gait === 'gallop' ? 0.85 : 0.65;
      for (const l of this.legs) l.rotation.x = Math.sin(ph + l.userData.ph) * amp * m;
      this.bob.position.y = Math.abs(Math.sin(ph)) * 0.07 * m + Math.sin(t * 2) * 0.012 * (1 - m);
      this.bob.rotation.x = (this.gait === 'gallop' ? Math.sin(ph) * 0.06 : 0) * m;
      this.head.rotation.x = Math.sin(ph * 2) * 0.06 * m + Math.sin(t * 1.3) * 0.04 * (1 - m);
    }
    if (this.tail) this.tail.rotation.y = Math.sin(t * 3) * 0.25 + Math.sin(ph) * 0.2 * m;
  }
  dispose() { this.root.removeFromParent(); }
}
