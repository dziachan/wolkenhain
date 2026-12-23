// Mechaniken der Endbosse im selben Comic-Stil wie die Fertigkeiten: Grabeskreuz (Varkh), Eissturm und Eisgrab (Glazius).
import * as THREE from 'three';
import { crossAng } from '../../shared/arena.js';
import { H, add, later, snd } from './skillfx.js';
import { ring } from './meleefx.js';
import { count, toon, flow, out3, disc, mark, shards, crystal } from './magickit.js';

const SOUL = ['#4a1a9a', '#a85aff', '#f0dcff'];

// Vier Klingen aus Seelenfeuer drehen sich um den Boss. c = dieselben Werte, mit denen der Server den Schaden rechnet.
export function graveCross(fx, c) {
  const g = new THREE.Group(), y = H(fx, c.x, c.z) + 0.08, life = (c.wait + c.ms) / 1000, fire = [], floor = [];
  g.position.set(c.x, y, c.z);
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.rotation.y = k * Math.PI / 2;
    const warn = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.len).rotateX(-Math.PI / 2).translate(0, 0, c.len / 2), new THREE.MeshBasicMaterial({ color: '#ff3a6a', transparent: true, opacity: 0.45, depthWrite: false }));
    arm.add(warn); floor.push(warn);
    // zwei gekreuzte Flammenwände je Klinge, damit sie aus jeder Kamerarichtung voll aussieht
    for (const [off, h] of [[-0.32, 1.7], [0.32, 2.3]]) {
      const m = flow(new THREE.PlaneGeometry(c.len, h).translate(0, h / 2, 0).rotateY(-Math.PI / 2).translate(off * c.w, 0, c.len / 2), toon(SOUL, { rep: [c.len * 1.3, 2.4], vel: [0.5, -1.8], cut: 0.3, fade: [-0.95, 0.55, 0] }));
      m.visible = false;
      arm.add(m); fire.push(m);
    }
    g.add(arm);
  }
  const eye = disc(1.9, SOUL, { rep: [10, 3], vel: [0.4, 0.5], cut: 0.35 });
  g.add(eye);
  let off = false, lit = false;
  add(fx, g, life, (k, dt, d) => {
    const t = d.t * 1000;
    g.visible = !off;
    g.rotation.y = crossAng(c, t);
    const on = t >= c.wait;
    if (on && !lit && !off) { lit = true; snd(fx, 'boom'); fx.shakeCam?.(0.7); ring(fx, c.x, c.z, '#c08cff', 0.6, 9, 0.5); }
    for (const m of floor) { m.material.color.set(on ? '#8a3aff' : '#ff3a6a'); m.material.opacity = on ? 0.38 : 0.3 + 0.2 * Math.sin(t / 90); }
    const grow = on ? out3((t - c.wait) / 350) * Math.min(1, (1 - k) * life / 0.4) : 0;
    for (const m of fire) { m.visible = on; m.scale.y = Math.max(0.01, grow); }
    if (on && !off && Math.random() < dt * 26 * fx.q) {
      const a = g.rotation.y + Math.floor(Math.random() * 4) * Math.PI / 2, r = 2 + Math.random() * (c.len - 4);
      fx.particle({ c: Math.random() < 0.4 ? '#f0dcff' : '#a85aff', x: c.x + Math.sin(a) * r, y: y + 0.6, z: c.z + Math.cos(a) * r, vy: 2.2, s: 0.6, s1: 0.05, life: 0.7 });
    }
  });
  fx.zones ||= new Map();
  fx.zones.set(c.id, () => { off = true; fx.zones.delete(c.id); });
  later(life * 1000 + 200, () => fx.zones.delete(c.id));
}

// Ring-Markierung: außen gefährlich, innen eine deutlich grüne sichere Zone
export function ringTelegraph(fx, m) {
  const g = new THREE.Group(), flat = (geo, c, o, blend = THREE.NormalBlending) => { const q = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: blend })); g.add(q); return q; };
  flat(new THREE.RingGeometry(m.r0, m.r, 72), '#ff3a3a', 0.42);
  const fill = flat(new THREE.RingGeometry(m.r0, m.r, 72), '#ff6a3a', 0.2, THREE.AdditiveBlending);
  const safe = flat(new THREE.CircleGeometry(m.r0, 56), '#4affa0', 0.22);
  const edge = flat(new THREE.RingGeometry(m.r0 - 0.16, m.r0 + 0.06, 72), '#c8ffe0', 0.95); edge.position.y = 0.02;
  g.position.set(m.x, H(fx, m.x, m.z) + 0.07, m.z);
  add(fx, g, m.dur / 1000, (k, dt, d) => { fill.material.opacity = 0.12 + k * 0.4; safe.material.opacity = 0.2 + 0.08 * Math.sin(d.t * 7); edge.material.opacity = 0.75 + 0.25 * Math.sin(d.t * 9); });
}
// Einschlag des Eissturms: Kristalle brechen überall im getroffenen Bereich aus dem Boden
export function iceBurst(fx, m) {
  const r0 = m.r0 || 0, me = fx.game.me;
  for (let i = 0; i < count(fx, 26); i++) {
    const a = i * 2.4, r = r0 + 0.8 + Math.sqrt(Math.random()) * (Math.min(m.r, 17) - r0 - 0.8), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
    if (fx.game.map?.walkable && !fx.game.map.walkable(x, z)) continue;
    crystal(fx, x, z, { h: 1.2 + Math.random() * 1.5, w: 0.3 + Math.random() * 0.2, tx: (Math.random() - 0.5) * 0.7, tz: (Math.random() - 0.5) * 0.7, life: 0.9, delay: Math.random() * 160 });
  }
  mark(fx, 'frost', m.x, m.z, Math.min(m.r, 12), { c: '#9adcff', life: 0.9 });
  ring(fx, m.x, m.z, '#dff4ff', Math.max(1, r0), Math.min(m.r, 18), 0.5);
  if (me && Math.hypot(me.rx - m.x, me.rz - m.z) < 30) fx.shakeCam?.(0.9);
}
export function iceFree(fx, e) {
  const y = (e.ry || 0) + 0.8;
  shards(fx, e.rx, y, e.rz, { n: 26, sp: 8, size: 0.24, life: 1.1 });
  ring(fx, e.rx, e.rz, '#c8ecff', 0.4, 3, 0.4);
}
