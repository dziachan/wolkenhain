// Effekte der Weg-Fertigkeiten: jede der 75 Fertigkeiten hat ihr eigenes Bild, die Entfesselung sprengt den Rahmen.
// d = fertige Definition aus shared/data/paths.js (look, icon, radius, range, waves, ult …), einmal je Einsatz aufgerufen.
import * as THREE from 'three';
import { TEX, V, later, snd, add, glowMat, H, pos, headOf, arc, spikes, dome, bolt, beam, wings, icon, orbit, rise, feathers, bang, focusLines, crescent, crack, dust, swirl, punchHit, alliesNear } from './skillfx.js';

const far = (fx, x, z) => { const m = fx.game.me; return m ? Math.hypot(x - m.rx, z - m.rz) > 26 : false; };
const flat = (src, x, z) => Math.atan2(x - src.rx, z - src.rz);

// waagrechter Strahl von a nach b (Kern weiß, Hülle farbig)
function ray(fx, a, b, { c = '#fff06a', w = 0.16, life = 0.3 } = {}) {
  const L = a.distanceTo(b); if (L < 0.1) return;
  const g = new THREE.Group();
  for (const [r, col, op] of [[w * 2.6, c, 0.35], [w * 1.4, c, 0.8], [w * 0.6, '#ffffff', 1]]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8, 1, true), glowMat(col, { opacity: op })));
  g.position.copy(a).add(b).multiplyScalar(0.5);
  g.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  const op0 = g.children.map((m) => m.material.opacity);
  add(fx, g, life, (k) => { const s = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; g.scale.set(s, 1, s); g.children.forEach((m, i) => { m.material.opacity = op0[i] * (0.4 + s * 0.6); }); });
}
// fester Körper, der von oben auf einen Punkt stürzt (Meteor, Sonne, Klinge)
function fall(fx, x, z, obj, { ms = 520, h = 22, dx = -8, dz = -5, trail = null, onLand } = {}) {
  const y = H(fx, x, z);
  obj.position.set(x + dx, y + h, z + dz);
  let last = 0;
  add(fx, obj, ms / 1000, (k) => {
    const e = k * k * 0.5 + k * 0.5;
    obj.position.set(x + dx * (1 - e), y + h * (1 - e) + 0.4, z + dz * (1 - e));
    if (trail && k - last > 0.06) { last = k; fx.particle({ map: TEX.flame(), tint: trail, x: obj.position.x, y: obj.position.y, z: obj.position.z, vy: 2, s: 2.4 * (obj.userData.s || 1), s1: 0.3, life: 0.5, rot: Math.random() * 6 }); }
  });
  later(ms, () => onLand?.(y));
}
function fireRock(s) {
  const g = new THREE.Group(); g.userData.s = s;
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.75 * s, 0), new THREE.MeshLambertMaterial({ color: '#5a2a18', emissive: '#ff5a10', emissiveIntensity: 0.9 })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.15 * s, 14, 10), glowMat('#ff8a2a', { opacity: 0.4 })));
  return g;
}
function explode(fx, x, z, r, { c = '#ff8a2a', big = false } = {}) {
  const y = H(fx, x, z);
  snd(fx, 'boom', big ? 1 : 0.6, x, z);
  bang(fx, x, y + 0.8, z, { c, size: r * (big ? 1.5 : 1.1), life: 0.35 });
  fx.flash(x, y + 1.2, z, c, 3 + r, 0.3);
  fx.ring(x, z, c, 0.4, r, 0.4);
  fx.burst(x, y + 0.4, z, c, big ? 46 : 18, r * 1.8, 0.9, 0.6);
  rise(fx, x, y, z, TEX.flame(), { n: big ? 20 : 8, r: r * 0.7, size: 1.4 + r * 0.2, vy: 3.5, life: 0.7, normal: false, c, delay: 8 });
  fx.scorch(x, z, r * 0.75, '#1a0a04', big ? 5 : 2.2);
  if (big) { fx.shock(x, z, c, r * 1.2, 4, 80); fx.debris(x, y + 0.3, z, 24, 10); crack(fx, x, z, { r: r * 0.7, c: '#ff7a1a' }); }
  fx.shakeCam(big ? 1.5 : 0.3);
}
// Blitz aus der Wolke in den Boden
export function skyBolt(fx, x, z, { c = '#fff06a', w = 0.13, big = false } = {}) {
  const y = H(fx, x, z);
  bolt(fx, V(x + (Math.random() - 0.5) * 3, y + 13, z + (Math.random() - 0.5) * 3), V(x, y + 0.2, z), { c, w, flicks: big ? 4 : 2, life: 0.4 });
  fx.sparks(x, y + 0.4, z, c, big ? 30 : 9, big ? 11 : 6);
  fx.ring(x, z, c, 0.2, big ? 5 : 1.5, 0.3);
  if (big) fx.flash(x, y + 1, z, c, 9, 0.35);
}
function rain(fx, x, z, r, { n = 16, tint = '#fff0c0', ms = 380, make = null } = {}) {
  n = Math.max(6, Math.round(n * fx.q));
  for (let k = 0; k < n; k++) later(Math.random() * ms, () => {
    const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = H(fx, px, pz);
    if (make) return make(px, y, pz);
    ray(fx, V(px + 0.8, y + 7, pz + 0.4), V(px, y + 0.1, pz), { c: tint, w: 0.035, life: 0.22 });
    fx.ring(px, pz, tint, 0.1, 0.7, 0.25);
  });
}

// Wirkung beim Auslösen. x/z = Zielpunkt
export function mainVfx(fx, d, src, dst, x, z) {
  const s = pos(src), y = s.y, c = d.icon.c, me = src === fx.game.me;
  if (far(fx, s.x, s.z)) return;
  x ??= dst?.rx ?? s.x; z ??= dst?.rz ?? s.z;
  const ty = H(fx, x, z), th = dst ? (dst.ry || 0) + Math.min(1.3, headOf(dst) * 0.45) : ty + 1;
  const yaw = x === s.x && z === s.z ? src.f || 0 : flat(src, x, z), S = d.size || 1, big = !!d.plus, hand = V(s.x + Math.sin(yaw) * 0.6, y + 1.25, s.z + Math.cos(yaw) * 0.6);
  const end = (len, h = 1) => V(s.x + Math.sin(yaw) * len, H(fx, s.x + Math.sin(yaw) * len, s.z + Math.cos(yaw) * len) + h, s.z + Math.cos(yaw) * len);
  if (d.ult) return ultVfx(fx, d, src, dst, x, z, { s, y, ty, th, yaw, c, me });
  switch (d.look) {
    // ---------------- Krieger
    case 'k_schildschlag':
      fx.particle({ map: TEX.shield(), x, y: th + 0.2, z, s: 1.6, s1: big ? 3.2 : 2.5, life: 0.4, normal: true });
      bang(fx, x, th, z, { c, size: big ? 2.8 : 2.1 });
      fx.sparks(x, th, z, '#bfe0ff', 10, 7);
      if (d.splash) fx.ring(x, z, c, 0.3, d.splash, 0.35);
      if (d.ward) dome(fx, src, { r: 1.5, c, life: 0.6 });
      fx.shakeCam(0.25);
      break;
    case 'k_erdstoss':
      crack(fx, s.x, s.z, { r: d.radius * 0.7, c: '#8fc0ff', life: 1.2 });
      fx.shock(s.x, s.z, c, d.radius, 2, 80);
      dust(fx, s.x, s.z, { r: 1.8, n: 9, sp: 6 });
      spikes(fx, s.x, s.z, { n: Math.round(6 * fx.q) + 2, r0: 1.6, r1: d.radius, c: '#8a94a8', h: 1.2, life: 0.7 });
      fx.shakeCam(0.45);
      break;
    case 'k_spalter':
      crescent(fx, x, th + 1, z, { vertical: true, r: big ? 3.3 : 2.6, c, roll: 1.2, spin: -2.4, life: 0.36 });
      later(150, () => {
        bang(fx, x, th, z, { c, size: big ? 3.3 : 2.5 });
        if (big) crack(fx, x, z, { r: 1.7, c: '#ff5a3a', life: 1.2 });
        dust(fx, x, z, { r: 1, n: 7, sp: 4 });
        fx.shakeCam(0.6);
      });
      break;
    case 'spalt':
      crescent(fx, s.x + Math.sin(yaw) * 1.6, y + 1.6, s.z + Math.cos(yaw) * 1.6, { vertical: true, r: 3, c, roll: 1.2, spin: -2.4, life: 0.34 });
      later(130, () => {
        crack(fx, s.x, s.z, { dir: yaw, len: d.range + 1.5, c: '#ff6a3a', life: 1.6 });
        for (let k = 1; k <= 4; k++) later(k * 45, () => { const p = end(k * d.range / 4, 0.2); spikes(fx, p.x, p.z, { n: 3, r0: 0.1, r1: 0.9, c: '#8a6a58', h: 1.5, life: 0.7 }); fx.burst(p.x, p.y, p.z, '#ff8a4a', 8, 4, 0.6, 0.4); });
        fx.shakeCam(0.75);
      });
      break;
    case 'k_klingensturm': {
      const R = d.radius;
      if (d.pull) { for (let k = 0; k < 3; k++) later(k * 70, () => fx.ring(s.x, s.z, k % 2 ? '#ffffff' : c, d.pull, 1, 0.32)); swirl(fx, s.x, y + 0.5, s.z, { r: d.pull * 0.7, n: 12, speed: -9, c: '#ffe8c0' }); }
      later(d.pull ? 250 : 0, () => {
        crescent(fx, s.x, y + 0.9, s.z, { yaw: Math.random() * 6, tilt: 0.12, r: R, c, spin: 5.5, life: 0.38 });
        if (big) crescent(fx, s.x, y + 1.3, s.z, { yaw: Math.random() * 6, tilt: -0.16, r: R * 0.8, c: '#ffffff', spin: 5, life: 0.34, delay: 70 });
        dust(fx, s.x, s.z, { r: R * 0.5, n: 7, sp: 5 });
        fx.shakeCam(d.pull ? 0.6 : 0.25);
      });
      break;
    }
    case 'wirbel':   // Dauerdrehung: viele Sicheln, die der Figur folgen
      for (let w = 0; w < d.waves * 2; w++) later(w * d.waveMs / 2, () => {
        if (src.dead) return;
        const cx = src.rx, cz = src.rz, cy = src.ry || 0;
        crescent(fx, cx, cy + 0.6 + Math.random() * 0.9, cz, { yaw: Math.random() * 6, tilt: (Math.random() - 0.5) * 0.4, r: d.radius * (0.8 + Math.random() * 0.25), c: w % 2 ? c : '#ffffff', spin: 6.5, life: 0.4 });
        if (w % 2) { swirl(fx, cx, cy + 0.3, cz, { r: d.radius * 0.7, n: 6, speed: 10, c: '#fff0d0', life: 0.35 }); dust(fx, cx, cz, { r: 1.6, n: 3, sp: 5 }); }
      });
      break;
    case 'panzer':   // Stacheln klappen aus der Kuppel
      dome(fx, src, { r: 1.9, c, life: 1.6 });
      for (let k = 0; k < 10; k++) { const a = k * 0.628; later(k * 25, () => ray(fx, V(s.x + Math.sin(a) * 1.3, y + 1, s.z + Math.cos(a) * 1.3), V(s.x + Math.sin(a) * 2.7, y + 1.5, s.z + Math.cos(a) * 2.7), { c: '#dff0ff', w: 0.06, life: 0.7 })); }
      icon(fx, src, TEX.shield(), { size: 1.4, life: 1.1 });
      fx.ring(s.x, s.z, c, 2.6, 0.8, 0.4);
      break;
    case 'vergeltung':   // drei Schildwellen rollen im Kegel nach vorn
      for (let k = 0; k < 3; k++) later(k * 90, () => { const p = end(1.2 + k * d.range * 0.36, 0.9); crescent(fx, p.x, p.y, p.z, { yaw: yaw, tilt: 0.05, r: 1.6 + k * 1.1, c: k === 1 ? '#ffffff' : c, spin: 1.4, life: 0.42 }); fx.particle({ map: TEX.shield(), x: p.x, y: p.y + 0.4, z: p.z, s: 1.4 + k * 0.7, s1: 2.4 + k, life: 0.35, normal: true }); dust(fx, p.x, p.z, { r: 0.8 + k * 0.5, n: 5, sp: 5 }); });
      fx.shakeCam(0.8);
      break;
    case 'reiss':   // drei Krallenspuren, Blutstropfen
      for (let k = 0; k < 3; k++) arc(fx, x, th + 0.5 - k * 0.35, z, { yaw: yaw + 0.3, tilt: 0.9, r: 1.9, c: k === 1 ? '#ffffff' : c, th: 2.2, life: 0.4, delay: 60 + k * 55 });
      later(150, () => { fx.burst(x, th, z, '#ff2a3a', 20, 5.5, 0.6, 0.6); rise(fx, x, ty + 0.3, z, TEX.bubble(), { n: 5, r: 0.5, c: '#ff3040', size: 0.3, vy: 1.2 }); });
      break;
    case 'sprung': case 'kick': {
      if (d.look === 'sprung') { later(150, () => { bang(fx, x, th, z, { c, size: big ? 3.2 : 2.5 }); fx.shock(x, z, c, 2.8, 2, 60); dust(fx, x, z, { r: 1.2, n: 9, sp: 6 }); fx.shakeCam(0.6); }); focusLines(fx, x, th, z, { size: 6, life: 0.35, c: '#fff6e0' }); break; }
      for (let k = 0; k < 3; k++) crescent(fx, s.x, y + 0.6 + k * 0.4, s.z, { yaw: k * 2.1, tilt: 0.2 - k * 0.2, r: d.radius * (0.7 + k * 0.15), c: k === 1 ? '#ffffff' : c, spin: 7, life: 0.4, delay: k * 50 });
      for (let k = 0; k < 6; k++) { const a = k * 1.05; fx.particle({ map: TEX.wind(), tint: c, x: s.x + Math.cos(a) * 1.5, y: y + 0.8, z: s.z + Math.sin(a) * 1.5, vx: -Math.sin(a) * 8, vz: Math.cos(a) * 8, s: 1.6, s1: 0.6, life: 0.4, rot: a }); }
      break;
    }
    case 'hinrichtung':   // Beil fällt, Totenschädel über dem Opfer
      if (dst) icon(fx, dst, TEX.excl(), { c: '#ff6a6a', size: 1.6, life: 0.6 });
      focusLines(fx, x, th, z, { size: 8, life: 0.45, c: '#ffc0b0' });
      crescent(fx, x, th + 1.4, z, { vertical: true, r: 3.8, c, roll: 1.5, spin: -3, life: 0.4 });
      later(170, () => { bang(fx, x, th, z, { c, size: 3.8 }); crack(fx, x, z, { r: 2.2, c: '#ff3a3a', life: 1.4 }); fx.burst(x, th, z, '#ff2030', 26, 7, 0.7, 0.6); if (d.splash) fx.shock(x, z, c, d.splash, 2, 70); fx.shakeCam(1); });
      break;
    case 'wurf': {   // die Klinge fliegt kreiselnd hinaus und kommt zurück
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.25, 20, 1, k * 2.09, 1.3), glowMat(k ? c : '#ffffff')); m.rotation.x = -Math.PI / 2; g.add(m); }
      let last = 0;
      add(fx, g, d.waveMs * 2 / 1000 + 0.1, (k) => {
        const u = Math.sin(Math.min(1, k * 1.04) * Math.PI), back = k > 0.5, ox = back ? src.rx : s.x, oz = back ? src.rz : s.z, p = end(d.range, 0);
        g.position.set(ox + (p.x - ox) * u, y + 1.1, oz + (p.z - oz) * u); g.rotation.y = k * 40;
        if (k - last > 0.05) { last = k; fx.particle({ x: g.position.x, y: g.position.y, z: g.position.z, c, s: 1.1, s1: 0.1, life: 0.3 }); }
      });
      break;
    }
    // ---------------- Faustkämpfer
    case 'f_haken':
      for (let k = 0; k < (d.hits || 1); k++) punchHit(fx, x, th + k * 0.15, z, { c: k === (d.hits || 1) - 1 ? '#ff5a1a' : '#ffb03a', size: big ? 2.9 : 2.3, delay: 160 + k * 150, big: k === (d.hits || 1) - 1 });
      focusLines(fx, x, th, z, { size: 6, life: 0.4, c: '#fff2d8', delay: 120 });
      if (d.splash) later(180, () => fx.shock(x, z, '#ff9a3a', d.splash, 2, 60));
      break;
    case 'asura':   // Aufladen, Schlag, Säule
      rise(fx, s.x, y, s.z, TEX.flame(), { n: 16, r: 0.8, size: 1.7, vy: 5, life: 0.5, normal: false, c: '#ff5a1a', delay: 6 });
      focusLines(fx, x, th, z, { size: 11, life: 0.6, c: '#ffe8c0' });
      later(170, () => {
        punchHit(fx, x, th, z, { c: '#ff4a10', size: 4, big: true });
        beam(fx, x, z, { c: '#ff7a2a', w: 1.1, life: 0.6 });
        crack(fx, x, z, { r: 3.4, c: '#ff6a1a' });
        fx.shock(x, z, '#ffb03a', 5, 4, 70);
        fx.debris(x, ty + 0.3, z, 18, 9);
        if (me) fx.screenFlash('#ffd8a0', 0.35, 260);
        fx.shakeCam(1.5);
      });
      break;
    case 'kinnhaken':   // Aufwärtshaken: Wind reißt nach oben
      later(130, () => {
        punchHit(fx, x, th + 0.3, z, { c: '#ff7a2a', size: 3, big: true });
        for (let k = 0; k < 5; k++) { const a = k * 1.26; fx.particle({ map: TEX.wind(), tint: '#ffe0b0', x: x + Math.cos(a) * 0.7, y: ty + 0.2, z: z + Math.sin(a) * 0.7, vy: 13, s: 1.9, s1: 0.6, life: 0.45, rot: Math.PI / 2 }); }
        crescent(fx, x, th + 0.6, z, { vertical: true, r: 2.4, c, roll: -1.2, spin: 3, life: 0.36 });
        if (dst && d.stun) orbit(fx, dst, TEX.star4(), { n: 4, r: 0.6, life: d.stun, size: 0.45 });
        fx.shakeCam(0.7);
      });
      break;
    case 'hundert':   // Trommelfeuer aus Fäusten
      focusLines(fx, x, th, z, { size: 8, life: d.hits * d.hitMs / 1000 + 0.2, c: '#fff2c0', delay: 60 });
      for (let k = 0; k < d.hits; k++) { const e = k === d.hits - 1; punchHit(fx, x + (Math.random() - 0.5) * 1.1, th + (Math.random() - 0.4) * 1.1, z + (Math.random() - 0.5) * 1.1, { c: k % 2 ? c : '#ff7a2a', size: e ? 3.2 : 1.5, delay: 100 + k * d.hitMs, big: e }); }
      break;
    case 'magnet':   // Steine fliegen von außen heran
      for (let k = 0; k < 3; k++) later(k * 80, () => fx.ring(s.x, s.z, k % 2 ? '#ffffff' : c, d.pull, 0.8, 0.35));
      swirl(fx, s.x, y + 0.4, s.z, { r: d.pull * 0.6, n: 16, speed: -11, c: '#d0a060' });
      for (let k = 0; k < 8; k++) { const a = k * 0.785, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + Math.random() * 0.25, 0), new THREE.MeshLambertMaterial({ color: '#a07a50' })); add(fx, m, 0.32, (q) => { const e = d.pull * (1 - q * q) + 0.6; m.position.set(s.x + Math.sin(a) * e, y + 0.4 + Math.sin(q * 3.1) * 1.2, s.z + Math.cos(a) * e); m.rotation.x = q * 9; }); }
      later(280, () => { crack(fx, s.x, s.z, { r: d.radius * 0.7, c, life: 1.1 }); fx.shock(s.x, s.z, c, d.radius, 2, 70); fx.debris(s.x, y + 0.2, s.z, 12, 7); fx.shakeCam(0.7); });
      break;
    case 'f_beben': case 'nachbeben':
      for (let w = 0; w < (d.waves || 1); w++) later(110 + w * (d.waveMs || 380), () => {
        if (w) { s.x = src.rx; s.z = src.rz; }
        if (d.look === 'nachbeben') spikes(fx, s.x, s.z, { n: 6 + w, r0: d.radius * (0.25 + w * 0.12), r1: d.radius * (0.55 + w * 0.12), c: '#8a6a4a', h: 1.5 + w * 0.25, life: 0.8 });
        crack(fx, s.x, s.z, { r: d.radius * 0.75, c: '#ffa040', life: 1.1 });
        fx.shock(s.x, s.z, c, d.radius, 2, 80);
        dust(fx, s.x, s.z, { r: d.radius * 0.45, n: 9, sp: 6 });
        fx.debris(s.x, y + 0.2, s.z, big ? 12 : 7, 7);
        if (d.stun) for (let k = 0; k < 5; k++) { const a = k * 1.26; fx.particle({ map: TEX.wind(), x: s.x + Math.cos(a) * d.radius * 0.6, y: y + 0.2, z: s.z + Math.sin(a) * d.radius * 0.6, vy: 10, s: 1.8, s1: 0.5, life: 0.4, rot: Math.PI / 2, tint: '#fff2c0' }); }
        fx.shakeCam(0.6);
      });
      break;
    case 'feder':
      wings(fx, src, { c, life: 1.4, size: 1.9 });
      feathers(fx, s.x, y, s.z, { n: 16, r: 1.6, c: '#e8fbff' });
      for (let k = 0; k < 4; k++) arc(fx, s.x, y + 0.4 + k * 0.45, s.z, { yaw: k * 1.6, r: 1.6, c, th: 3, life: 0.4, delay: k * 60 });
      break;
    case 'f_rausch': case 'p_segen': {
      const holy = d.look === 'p_segen';
      fx.pillar(s.x, s.z, holy ? '#ffd860' : '#ffd23a', 4.5, 0.7, 0.9);
      rise(fx, s.x, y, s.z, holy ? TEX.star4() : TEX.flame(), { n: 14, r: 0.8, size: holy ? 0.5 : 1.3, vy: 4, life: 0.6, normal: false, c, delay: 12 });
      if (holy) wings(fx, src, { c: '#ffe07a', life: 1.2, size: 1.8 }); else for (let k = 0; k < 3; k++) arc(fx, s.x, y + 0.6 + k * 0.4, s.z, { yaw: k * 2, r: 1.5, c, th: 3, life: 0.35, delay: k * 60 });
      fx.ring(s.x, s.z, c, 0.4, 2.6, 0.4);
      break;
    }
    // ---------------- Magier
    case 'm_feuerball': fx.flash(hand.x, hand.y, hand.z, c, 1.6 * S, 0.15); break;   // Einschlag in mainHit
    case 'flammen': {   // Flammenstrahl im Kegel, folgt der Blickrichtung der Figur
      const n = Math.max(12, Math.round(d.waves * 11 * fx.q)), T = d.waves * d.waveMs;
      for (let k = 0; k < n; k++) later(k * T / n, () => {
        if (src.dead) return;
        const a = yaw + (Math.random() - 0.5) * d.arc * 1.7, v = d.range / 0.5;
        fx.particle({ map: TEX.flame(), tint: ['#ffb060', '#ff7a2a', '#ffe08a'][k % 3], x: src.rx + Math.sin(a) * 0.7, y: (src.ry || 0) + 1.15, z: src.rz + Math.cos(a) * 0.7, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: -0.7 + Math.random() * 1.2, s: 0.5, s1: 2.7, life: 0.5, rot: Math.random() * 6, spin: 5 });
      });
      break;
    }
    case 'teppich':   // Flammenspur läuft zum Ziel, der Boden kommt als Zone vom Server
      for (let k = 1; k <= 6; k++) later(k * 45, () => { const px = s.x + (x - s.x) * k / 6, pz = s.z + (z - s.z) * k / 6; rise(fx, px, H(fx, px, pz), pz, TEX.flame(), { n: 3, r: 0.4, size: 1.3, vy: 2.5, life: 0.5, normal: false, c }); });
      later(d.delay * 1000, () => explode(fx, x, z, d.radius, { c }));
      break;
    case 'zuenden':   // Fingerschnippen: Funke am Magier, Explosionen kommen einzeln vom Server
      fx.particle({ map: TEX.star4(), x: hand.x, y: hand.y + 0.6, z: hand.z, s: 0.6, s1: 3.6, life: 0.25, tint: '#fff2b0' });
      fx.ring(s.x, s.z, c, 0.5, d.range, 0.3);
      break;
    case 'nova':
      later(110, () => {
        for (let k = 0; k < 3; k++) later(k * 60, () => spikes(fx, s.x, s.z, { n: Math.round((6 + k * 4) * fx.q) + 2, r0: 0.8 + k * d.radius / 3.3, r1: 1.4 + k * d.radius / 3.3, c: '#cfeeff', h: 1.7 - k * 0.3, ice: true, life: 1 }));
        fx.shock(s.x, s.z, c, d.radius, 3, 70); fx.flash(s.x, y + 1, s.z, c, 6, 0.3);
        rise(fx, s.x, y, s.z, TEX.snow(), { n: 16, r: d.radius * 0.8, size: 0.5, vy: 2, normal: false, spin: 3, delay: 8 });
        fx.shakeCam(0.5);
      });
      break;
    case 'meteor':
      fx.rune(x, z, '#ff8a2a', d.radius, 0.7);
      later(80, () => fall(fx, x, z, fireRock(1.5), { ms: 520, trail: '#ff7a2a', onLand: () => explode(fx, x, z, d.radius) }));
      later(620, () => { fx.debris(x, ty + 0.3, z, 14, 9); crack(fx, x, z, { r: d.radius * 0.6, c: '#ff7a1a', life: 1.6 }); fx.shakeCam(0.7); });
      break;
    case 'eis': case 'lanze': fx.flash(hand.x, hand.y, hand.z, c, 1.4 * S, 0.15); break;
    case 'speer': {
      const b = end(d.range);
      ray(fx, hand, b, { c, w: 0.2, life: 0.35 });
      for (let k = 1; k <= 5; k++) later(k * 30, () => { const p = end(k * d.range / 5, 0); spikes(fx, p.x, p.z, { n: 2, r0: 0, r1: 0.5, c: '#cfeeff', h: 0.9, ice: true, life: 0.8 }); });
      snd(fx, 'ice', 0.6, s.x, s.z);
      break;
    }
    case 'blizzard':
      fx.rune(x, z, '#bfefff', d.radius, 1.5);
      for (let w = 0; w < d.waves; w++) later(200 + w * d.waveMs, () => {
        rain(fx, x, z, d.radius, { n: 10, ms: 300, make: (px, py, pz) => { fx.particle({ map: TEX.snow(), tint: '#e8f9ff', x: px + 1.5, y: py + 6, z: pz, vx: -5, vy: -20, s: 0.7, s1: 0.5, life: 0.3, spin: 6 }); later(280, () => spikes(fx, px, pz, { n: 1, r0: 0, r1: 0.1, c: '#cfeeff', h: 1, ice: true, life: 0.6 })); } });
        fx.ring(x, z, c, d.radius, d.radius * 0.6, 0.4);
      });
      break;
    case 'blitzschlag':
      if (dst) skyBolt(fx, x, z, { c, w: big ? 0.18 : 0.13 }); fx.sparks(hand.x, hand.y, hand.z, c, 6, 5); fx.shakeCam(0.2);
      break;
    case 'blink':   // Entladung am alten Platz
      for (let k = 0; k < 6; k++) { const a = k * 1.05; bolt(fx, V(s.x, y + 1.2, s.z), V(s.x + Math.sin(a) * d.radius, y + 0.3, s.z + Math.cos(a) * d.radius), { c, w: 0.07, flicks: 2, life: 0.4 }); }
      later(130, () => { fx.shock(s.x, s.z, c, d.radius, 3, 60); fx.flash(s.x, y + 1, s.z, c, 5, 0.25); });
      fx.shakeCam(0.4);
      break;
    case 'm_kettenblitz':
      if (dst) { bolt(fx, hand, V(x, th, z), { c, w: big ? 0.1 : 0.07, flicks: 2, life: 0.4 }); fx.sparks(x, th, z, '#fff6a0', 10, 7); fx.flash(x, th, z, c, 2.5, 0.2); }
      break;
    case 'gewitter':   // dunkle Wolke wandert mit, Blitze kommen einzeln vom Server
      for (let w = 0; w * 700 < d.waves * d.waveMs; w++) later(w * 700, () => {
        if (src.dead) return;
        for (let k = 0; k < 6; k++) { const a = k * 1.05 + w; fx.particle({ map: TEX.smoke(), x: src.rx + Math.cos(a) * 1.9, y: (src.ry || 0) + 6.4, z: src.rz + Math.sin(a) * 1.9, s: 3.6, s1: 4.2, life: 1.1, normal: true, tint: '#8a86b0', a: 0.75 }); }
        fx.ring(src.rx, src.rz, c, d.radius * 0.9, d.radius, 0.35);
      });
      break;
    // ---------------- Waldläufer
    case 'w_gezielt': case 'kopfschuss': if (dst && d.look === 'kopfschuss') icon(fx, dst, TEX.crosshair(), { c: '#ff5a3a', size: 1.6, life: 0.7 }); break;
    case 'durchschuss': { const b = end(d.range); ray(fx, hand, b, { c, w: 0.1, life: 0.3 }); fx.sparks(b.x, b.y, b.z, c, 8, 6); break; }
    case 'schnell': case 'w_gift': break;
    case 'zeichen': if (dst) { icon(fx, dst, TEX.eye(), { c: '#ffffff', size: 1.3, life: 1.4 }); later(200, () => { orbit(fx, dst, TEX.crosshair(), { n: 3, r: 0.8, c, life: 1.4, size: 0.6, speed: 4 }); fx.rune(x, z, c, 1.6, 1.2, dst); }); } break;
    case 'giftwolke': {   // Phiole fliegt im Bogen, die Wolke kommt als Zone
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 }));
      add(fx, m, d.delay, (k) => m.position.set(hand.x + (x - hand.x) * k, hand.y + (ty - hand.y) * k + Math.sin(k * Math.PI) * 2.6, hand.z + (z - hand.z) * k));
      later(d.delay * 1000, () => { fx.burst(x, ty + 0.5, z, c, 26, 7, 0.9, 0.6); fx.ring(x, z, c, 0.4, d.radius, 0.45); });
      break;
    }
    case 'falle': later(260, () => { dust(fx, x, z, { r: 0.8, n: 6, sp: 3 }); fx.ring(x, z, c, 1.6, 0.5, 0.35); }); break;
    case 'ausbruch': fx.ring(s.x, s.z, c, 0.5, d.range, 0.35); rise(fx, s.x, y, s.z, TEX.bubble(), { n: 8, r: 0.9, size: 0.45, vy: 2 }); break;
    case 'faecher': { const n = d.pick || 5; for (let k = 0; k < n; k++) { const a = yaw + (k / (n - 1) - 0.5) * d.arc * 2; ray(fx, hand, V(s.x + Math.sin(a) * d.range, y + 0.9, s.z + Math.cos(a) * d.range), { c, w: 0.045, life: 0.26 }); } break; }
    case 'rain': fx.rune(x, z, c, d.radius, 1.2); for (let w = 0; w < d.waves; w++) later(170 + w * d.waveMs, () => rain(fx, x, z, d.radius, { n: 14, tint: c, ms: 240 })); break;
    case 'rundum': for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; ray(fx, V(s.x, y + 1.1, s.z), V(s.x + Math.sin(a) * d.radius, y + 0.8, s.z + Math.cos(a) * d.radius), { c, w: 0.05, life: 0.28 }); } fx.ring(s.x, s.z, c, 0.5, d.radius, 0.3); break;
    // ---------------- Priester
    case 'p_licht': beam(fx, x, z, { c: '#ffd860', w: big ? 1.2 : 0.7, life: 0.5 }); fx.particle({ map: TEX.cross(), x, y: th + 0.3, z, s: 1.2, s1: big ? 3.4 : 2.4, life: 0.3 }); if (d.splash) fx.ring(x, z, c, 0.3, d.splash, 0.35); break;
    case 'gericht': fx.rune(x, z, '#ffe07a', d.radius, 0.9); for (let k = 0; k < 5; k++) later(180 + k * 55, () => { const a = k * 1.26, r = k ? d.radius * 0.6 : 0; beam(fx, x + Math.cos(a) * r, z + Math.sin(a) * r, { c: '#ffd860', w: 0.65, life: 0.5 }); }); later(300, () => fx.shakeCam(0.35)); break;
    case 'lichtlanze': ray(fx, hand, end(d.range), { c: '#ffe07a', w: 0.32, life: 0.4 }); fx.flash(hand.x, hand.y, hand.z, '#fff0a0', 2.4, 0.2); break;
    case 'bann': fx.rune(x, z, c, d.radius, 1.2); later(d.delay * 1000, () => { for (let k = 0; k < 6; k++) { const a = k * 1.05; beam(fx, x + Math.cos(a) * d.radius * 0.92, z + Math.sin(a) * d.radius * 0.92, { c: '#ffe07a', w: 0.28, h: 7, life: 0.9 }); } fx.shock(x, z, c, d.radius, 2, 60); }); break;
    case 'welle':
      for (let k = 0; k < 3; k++) later(k * 130, () => { fx.ring(s.x, s.z, k === 1 ? '#ffffff' : c, 0.6, d.radius, 0.55); swirl(fx, s.x, y + 0.3, s.z, { r: 1 + k * 1.6, n: 8, speed: 6, c }); });
      for (const a of alliesNear(fx, src, d.radius + 2)) rise(fx, a.rx, a.ry || 0, a.rz, TEX.plus(), { n: 6, r: 0.7, size: 0.4, vy: 2.2 });
      rise(fx, s.x, y, s.z, TEX.leaf(), { n: 14, r: 1.2, size: 0.35, vy: 1.4, spin: 4, spread: 4, delay: 8 });
      break;
    case 'quelle': fx.rune(x, z, c, d.radius, 1); later(d.delay * 1000, () => { beam(fx, x, z, { c, w: 0.9, h: 9, life: 0.9 }); fx.burst(x, ty + 0.4, z, '#c8ffe8', 24, 7, 0.6, 0.7); }); break;
    case 'weih':
      crescent(fx, x, th + 0.5, z, { yaw, tilt: 0.5, r: 2.4, c, spin: 4, life: 0.36 });
      later(90, () => { crescent(fx, x, th + 0.5, z, { yaw, tilt: -0.5, r: 2.4, c: '#ffffff', spin: -4, life: 0.34 }); fx.particle({ map: TEX.cross(), tint: c, x, y: th + 0.2, z, s: 0.9, s1: 2.6, life: 0.3 }); fx.sparks(x, th, z, c, 10, 6); });
      break;
    case 'lichtwirbel':
      for (let k = 0; k < 3; k++) crescent(fx, s.x, y + 0.7 + k * 0.3, s.z, { yaw: k * 2.1, tilt: 0.1, r: d.radius * (0.75 + k * 0.12), c: k === 1 ? '#ffffff' : c, spin: 6, life: 0.42, delay: k * 60 });
      for (let k = 0; k < 6; k++) { const a = k * 1.05; later(120 + k * 30, () => fx.particle({ map: TEX.cross(), tint: '#ffe68a', x: s.x + Math.cos(a) * d.radius * 0.75, y: y + 0.9, z: s.z + Math.sin(a) * d.radius * 0.75, s: 0.6, s1: 1.7, life: 0.35 })); }
      fx.ring(s.x, s.z, c, 0.5, d.radius, 0.4);
      break;
    case 'hammer': {   // Lichthammer kippt von oben auf das Ziel
      const g = new THREE.Group(), hd = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 1), glowMat('#ffe07a', { opacity: 0.95 })), st = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 8), glowMat('#fff6d0'));
      hd.position.y = 3; st.position.y = 1.5; g.add(hd, st); g.position.set(s.x, y + 1, s.z); g.rotation.order = 'YXZ'; g.rotation.y = yaw;
      add(fx, g, 0.34, (k) => { g.rotation.x = -0.9 + Math.min(1, k * 2) ** 2 * 2.5; hd.material.opacity = st.material.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; });
      later(170, () => { bang(fx, x, th, z, { c, size: 3.2 }); crack(fx, x, z, { r: 2, c: '#ffd860', life: 1.2 }); fx.shock(x, z, c, d.splash || 2.6, 3, 60); beam(fx, x, z, { c: '#ffd860', w: 0.8, life: 0.45 }); if (dst) orbit(fx, dst, TEX.star4(), { n: 4, r: 0.6, life: d.stun || 1, size: 0.4 }); fx.shakeCam(0.9); });
      break;
    }
    case 'leben': {
      if (dst) ray(fx, hand, V(x, th, z), { c: '#7dffa0', w: 0.09, life: 0.35 });
      rise(fx, s.x, y + 0.5, s.z, TEX.leaf(), { n: 3, r: 0.7, size: 0.35, vy: 1.8, spin: 4 });
      break;
    }
    default: fx.ring(x, z, c, 0.3, 2, 0.3);
  }
}

// Meisterformen: groß, laut, selten
function ultVfx(fx, d, src, dst, x, z, { s, y, ty, th, yaw, c, me }) {
  const R = d.radius || 5;
  fx.shout(src, d.name + '!', 'multi');
  if (me) { fx.screenFlash(c, 0.22, 260); fx.game.sound.play('power', 0.8); }
  fx.rune(x, z, c, R, 0.9);
  switch (d.path) {
    case 'feuer': {
      const sun = new THREE.Group(); sun.userData.s = 1.8;
      sun.add(new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff2b0' })), new THREE.Mesh(new THREE.SphereGeometry(2.7, 20, 14), glowMat('#ff9a2a', { opacity: 0.5 })));
      fall(fx, x, z, sun, { ms: 520, h: 20, dx: 0, dz: -3, trail: '#ff7a1a', onLand: () => explode(fx, x, z, R, { big: true }) });
      break;
    }
    case 'frost':
      later(480, () => { for (let k = 0; k < 3; k++) later(k * 90, () => spikes(fx, x, z, { n: Math.round((7 + k * 4) * fx.q) + 3, r0: 0.6 + k * R / 3.4, r1: 1.4 + k * R / 3.4, c: '#cfeeff', h: 3 - k * 0.6, ice: true, life: 1.5 })); fx.shock(x, z, c, R, 4, 80); fx.flash(x, ty + 1.5, z, c, 9, 0.4); rise(fx, x, ty, z, TEX.snow(), { n: 20, r: R, size: 0.6, vy: 2, normal: false, spin: 3 }); snd(fx, 'ice', 1, x, z); fx.shakeCam(0.9); });
      break;
    case 'blitz': later(420, () => { skyBolt(fx, x, z, { c, w: 0.4, big: true }); for (let k = 0; k < 6; k++) later(60 + k * 50, () => { const a = k * 1.05; skyBolt(fx, x + Math.cos(a) * R * 0.7, z + Math.sin(a) * R * 0.7, { c, w: 0.12 }); }); snd(fx, 'thunder', 1, x, z); fx.shakeCam(1.3); }); break;
    case 'waechter': spikes(fx, s.x, s.z, { n: 16, r0: 1.5, r1: R, c: '#8a94a8', h: 2.6, delayStep: 10 }); crack(fx, s.x, s.z, { r: R * 0.8, c }); fx.shock(s.x, s.z, c, R, 4, 80); dome(fx, src, { r: 2.4, c, life: 1 }); fx.shakeCam(1.2); break;
    case 'henker': {   // riesige Klinge vom Himmel
      const g = new THREE.Group(), blade = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 4), new THREE.MeshLambertMaterial({ color: '#dfe6f2', emissive: '#ff3a1a', emissiveIntensity: 0.45 }));
      blade.rotation.x = Math.PI; blade.position.y = 3.6; blade.scale.z = 0.25; g.rotation.y = yaw; g.add(blade);
      fall(fx, x, z, g, { ms: 260, h: 16, dx: 0, dz: 0, onLand: () => { bang(fx, x, th, z, { c, size: 5.5 }); crack(fx, x, z, { r: R, c }); fx.shock(x, z, c, R * 1.3, 4, 70); fx.debris(x, ty + 0.3, z, 24, 10); fx.shakeCam(1.6); const b2 = blade.clone(), g2 = new THREE.Group(); g2.add(b2); g2.rotation.y = yaw; g2.position.set(x, ty - 0.6, z); b2.material = blade.material.clone(); b2.material.transparent = true; add(fx, g2, 0.9, (k) => { b2.material.opacity = 1 - k; }); } });
      break;
    }
    case 'klingentanz': for (let w = 0; w < 4; w++) later(w * d.waveMs, () => { s.x = src.rx; s.z = src.rz; fx.ring(s.x, s.z, '#ffffff', R, 1, 0.35); fx.shakeCam(0.4); for (let k = 0; k < 6; k++) crescent(fx, s.x, y + 0.5 + k * 0.45, s.z, { yaw: k * 1.7, tilt: (k % 2 ? 0.15 : -0.12), r: R * (0.55 + k * 0.09), c: k % 2 ? '#ffffff' : c, spin: 7, life: 0.5, delay: k * 50 }); swirl(fx, s.x, y + 0.4, s.z, { r: R * 0.7, n: 16, speed: 13, up: 4, c: '#fff0d0', life: 0.6 }); }); dust(fx, s.x, s.z, { r: R * 0.6, n: 20, sp: 8 }); fx.shakeCam(1.1); break;
    case 'himmelsfaust': focusLines(fx, x, th, z, { size: 14, life: 0.7, c: '#fff0d0' }); later(200, () => { beam(fx, x, z, { c: '#ff8a2a', w: 2, life: 0.9 }); punchHit(fx, x, th, z, { c: '#ff4a10', size: 5, big: true }); crack(fx, x, z, { r: R, c: '#ff6a1a' }); fx.shock(x, z, '#ffd23a', R * 1.4, 5, 70); fx.debris(x, ty + 0.3, z, 26, 11); fx.shakeCam(1.9); }); break;
    case 'beben': later(110, () => { for (let k = 0; k < 6; k++) crack(fx, s.x, s.z, { dir: k * 1.05 + 0.3, len: R, c: '#ff9a3a' }); spikes(fx, s.x, s.z, { n: 18, r0: 2, r1: R, c: '#8a6a4a', h: 3, delayStep: 12 }); fx.shock(s.x, s.z, c, R, 5, 80); dust(fx, s.x, s.z, { r: R * 0.5, n: 24, sp: 9, size: 1.8 }); fx.debris(s.x, y + 0.3, s.z, 28, 11); fx.shakeCam(1.8); }); break;
    case 'sturm': wings(fx, src, { c, life: 1.8, size: 3 }); fx.pillar(s.x, s.z, c, 9, 1.4, 1.5); for (let k = 0; k < 5; k++) { arc(fx, s.x, y + 0.4 + k * 0.5, s.z, { yaw: k * 1.3, r: 2.2, c: k % 2 ? '#ffffff' : c, th: 4, life: 0.6, delay: k * 80 }); later(k * 90, () => skyBolt(fx, s.x + Math.cos(k * 1.26) * 3, s.z + Math.sin(k * 1.26) * 3, { c })); } fx.shock(s.x, s.z, c, 6, 4, 80); snd(fx, 'thunder', 0.7, s.x, s.z); fx.shakeCam(1.1); break;
    case 'scharf': later(500, () => { beam(fx, x, z, { c: '#ffe07a', w: 1.1, life: 0.6 }); fx.particle({ map: TEX.star4(), x, y: th, z, s: 3, s1: 10, life: 0.45, tint: '#ffe99a' }); fx.stars(x, th, z, 16); fx.shock(x, z, c, R, 3, 70); fx.shakeCam(1); }); break;
    case 'gift': later(300, () => { rain(fx, x, z, R, { n: 26, tint: '#9dff5a', ms: 420 }); rise(fx, x, ty + 0.2, z, TEX.bubble(), { n: 24, r: R, size: 0.6, vy: 1.8, life: 1.4 }); fx.shock(x, z, '#8fe35a', R, 3, 120); fx.shakeCam(0.7); }); break;
    case 'pfeilsturm': for (let k = 0; k < d.waves; k++) later(200 + k * d.waveMs, () => rain(fx, x, z, R, { n: 26, tint: c, ms: 300 })); later(300 + d.waves * d.waveMs, () => { fx.shock(x, z, c, R, 3, 80); fx.shakeCam(0.9); }); break;
    case 'richter': later(420, () => { beam(fx, x, z, { c: '#ffe07a', w: 3, life: 1.1 }); for (let k = 0; k < 6; k++) later(k * 60, () => beam(fx, x + Math.cos(k * 1.05) * R * 0.75, z + Math.sin(k * 1.05) * R * 0.75, { c: '#fff6c0', w: 0.7, life: 0.6 })); feathers(fx, x, ty, z, { n: 18, r: R }); fx.shakeCam(1.1); snd(fx, 'holy', 1, x, z); }); break;
    case 'quell': for (const a of alliesNear(fx, src, 18)) { beam(fx, a.rx, a.rz, { c: '#7dffa0', w: 1, life: 1 }); rise(fx, a.rx, a.ry || 0, a.rz, TEX.plus(), { n: 10, r: 1, size: 0.5, vy: 2.4 }); } wings(fx, src, { c: '#c8ffd8', life: 1.5, size: 2.6 }); rise(fx, s.x, y, s.z, TEX.petal(), { n: 24, r: 5, size: 0.4, vy: 1.6, life: 1.6, spin: 4 }); break;
    case 'kampf': wings(fx, src, { c: '#fff0a0', life: 2, size: 3.4 }); beam(fx, s.x, s.z, { c: '#ffe07a', w: 1.4, life: 1 }); feathers(fx, s.x, y, s.z, { n: 20, r: 3 }); fx.shock(s.x, s.z, c, 5, 4, 80); rise(fx, s.x, y, s.z, TEX.cross(), { n: 10, r: 1.6, size: 0.7, vy: 3, normal: false, c: '#ffe68a' }); snd(fx, 'holy', 1, s.x, s.z); break;
  }
}

// Einschlag eines Geschosses
export function mainHit(fx, d, src, dst) {
  const t = pos(dst), th = t.y + Math.min(1.3, headOf(dst) * 0.45), c = d.icon.c;
  if (far(fx, t.x, t.z)) return;
  switch (d.look) {
    case 'm_feuerball': explode(fx, t.x, t.z, d.splash || 1.6); break;
    case 'eis': spikes(fx, t.x, t.z, { n: 4, r0: 0.3, r1: 0.9, c: '#cfeeff', h: 1.1, ice: true, life: 0.7 }); fx.burst(t.x, th, t.z, '#cff6ff', 10, 4, 0.5, 0.4); snd(fx, 'ice', 0.5, t.x, t.z); break;
    case 'lanze': spikes(fx, t.x, t.z, { n: 9, r0: 0.4, r1: 1.7, c: '#cfeeff', h: 2, ice: true, life: 0.9 }); bang(fx, t.x, th, t.z, { c, size: 3.2 }); fx.sparks(t.x, th, t.z, '#e8fbff', 22, 9); fx.shakeCam(0.45); snd(fx, 'ice', 0.8, t.x, t.z); break;
    case 'w_gift': rise(fx, t.x, t.y + 0.4, t.z, TEX.bubble(), { n: d.splash ? 9 : 4, r: d.splash ? 1.6 : 0.7, size: 0.45, vy: 1.2, life: 1, delay: 30 }); fx.burst(t.x, th, t.z, c, 8, 3, 0.8, 0.5, 0.4); if (d.splash) fx.ring(t.x, t.z, c, 0.3, d.splash, 0.4); break;
    case 'kopfschuss': bang(fx, t.x, t.y + headOf(dst) * 0.85, t.z, { c: '#ff6a3a', size: 3.4 }); focusLines(fx, t.x, th, t.z, { size: 7 }); fx.sparks(t.x, th, t.z, '#ffe066', 20, 9); fx.shakeCam(0.6); break;
    case 'schnell': fx.particle({ map: TEX.star4(), x: t.x, y: th, z: t.z, s: 0.6, s1: 1.6, life: 0.16, tint: c }); break;
    default: fx.particle({ map: TEX.star4(), x: t.x, y: th, z: t.z, s: 1, s1: 2.8, life: 0.22, tint: c }); fx.sparks(t.x, th, t.z, c, 10, 7);
  }
}

// Boden, der eine Weile weiterwirkt (Feuer, Giftwolke, Bannkreis, Quelle) oder eine liegende Falle
function zone(fx, m) {
  const c = { teppich: '#ff8a3a', giftwolke: '#8fe35a', falle: '#d8c070', bann: '#ffe07a', quelle: '#7dffa0' }[m.k] || '#ffffff', y = H(fx, m.x, m.z), life = m.ms / 1000;
  const g = new THREE.Group(), mat = glowMat(c, { opacity: 0.8 }), fill = glowMat(c, { opacity: 0.2 });
  g.add(new THREE.Mesh(new THREE.RingGeometry(m.r * 0.93, m.r, 48), mat), new THREE.Mesh(new THREE.CircleGeometry(m.r * 0.93, 40), fill));
  g.rotation.x = -Math.PI / 2; g.position.set(m.x, y + 0.08, m.z);
  if (m.k === 'falle') for (let k = 0; k < 8; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 5), new THREE.MeshLambertMaterial({ color: '#b8c0b0' })); t.rotation.x = Math.PI / 2; t.position.set(Math.cos(k * 0.785) * 0.7, Math.sin(k * 0.785) * 0.7, 0.2); g.add(t); }
  let off = false, next = 0;
  add(fx, g, life, (k, dt, d) => {
    const a = off ? 0 : Math.min(1, k * 12, (1 - k) * 8);
    g.visible = !off; mat.opacity = a * (0.6 + Math.sin(d.t * 5) * 0.2); fill.opacity = a * 0.2;
    if (off || d.t < next || far(fx, m.x, m.z)) return;
    next = d.t + (m.k === 'falle' ? 9 : 0.11 / Math.max(0.4, fx.q));
    const w = Math.random() * 6.28, r = Math.sqrt(Math.random()) * m.r, x = m.x + Math.cos(w) * r, z = m.z + Math.sin(w) * r, h = H(fx, x, z);
    if (m.k === 'teppich') fx.particle({ map: TEX.flame(), tint: '#ff9a4a', x, y: h + 0.3, z, vy: 1.6, s: 1.5, s1: 0.3, life: 0.7 });
    else if (m.k === 'giftwolke') { fx.particle({ map: TEX.smoke(), tint: '#a8ff7a', x, y: h + 0.8, z, vy: 0.3, s: 2.2, s1: 3.2, life: 1.3, normal: true, a: 0.55 }); fx.particle({ map: TEX.bubble(), x, y: h + 0.2, z, vy: 1.2, s: 0.35, s1: 0.2, life: 0.9, normal: true }); }
    else if (m.k === 'bann') fx.particle({ map: TEX.star4(), tint: c, x, y: h + 0.2, z, vy: 2, s: 0.5, s1: 0.1, life: 0.9 });
    else if (m.k === 'quelle') { fx.particle({ map: TEX.plus(), x, y: h + 0.3, z, vy: 1.5, s: 0.4, s1: 0.2, life: 1, normal: true }); fx.particle({ c: '#c8ffe8', x: m.x, y: y + 0.4, z: m.z, vx: Math.cos(w) * 2.4, vz: Math.sin(w) * 2.4, vy: 5, g: -11, s: 0.3, s1: 0.1, life: 0.9 }); }
  });
  if (m.id) { fx.zones ||= new Map(); fx.zones.set(m.id, () => { off = true; fx.zones.delete(m.id); }); later(m.ms + 200, () => fx.zones.delete(m.id)); }
  return true;
}
// Nachbilder und Wind beim Ansturm oder Sprung
export function dashTrail(fx, e, x, z, ms) {
  const y = e.ry || 0, c = '#ffffff', sx = e.rx, sz = e.rz, a = Math.atan2(x - sx, z - sz);
  if (far(fx, sx, sz)) return;
  dust(fx, sx, sz, { r: 0.8, n: 6, sp: 4 });
  for (let k = 0; k < 5; k++) later(k * ms / 5, () => { const px = sx + (x - sx) * k / 5, pz = sz + (z - sz) * k / 5; fx.particle({ map: TEX.wind(), x: px, y: y + 0.8 + (k % 2) * 0.6, z: pz, vx: Math.sin(a) * 6, vz: Math.cos(a) * 6, s: 2, s1: 0.8, life: 0.35 }); fx.particle({ c, x: px, y: y + 1, z: pz, s: 1.3, s1: 0.2, life: 0.3 }); });
}

// Zusatzeffekte vom Server (fx-Nachrichten)
export function buildFx(fx, m) {
  const e = m.id && fx.game.ents.get(m.id);
  switch (m.fx) {
    case 'blitz': skyBolt(fx, m.x, m.z); return true;
    case 'gift': fx.ring(m.x, m.z, '#8fe35a', 0.4, m.r, 0.5); rise(fx, m.x, H(fx, m.x, m.z) + 0.3, m.z, TEX.bubble(), { n: 14, r: m.r * 0.7, size: 0.6, vy: 1.8, life: 1, delay: 12 }); fx.burst(m.x, H(fx, m.x, m.z) + 0.8, m.z, '#8fe35a', 20, 6, 0.9, 0.6); return true;
    case 'zone': return zone(fx, m);
    case 'schnapp': fx.zones?.get(m.id)?.(); spikes(fx, m.x, m.z, { n: 14, r0: 0.4, r1: m.r, c: '#6a8a3a', h: 1.9, life: 1.8, delayStep: 6 }); fx.ring(m.x, m.z, '#8fe35a', 0.4, m.r, 0.4); fx.burst(m.x, H(fx, m.x, m.z) + 0.6, m.z, '#b8ff6a', 20, 6, 0.7, 0.5); snd(fx, 'metal', 0.7, m.x, m.z); fx.shakeCam(0.4); return true;
    case 'zuenden': explode(fx, m.x, m.z, m.r); return true;
    case 'ausbruch': fx.burst(m.x, H(fx, m.x, m.z) + 0.8, m.z, '#b8ff6a', 24, 6 + m.r, 1, 0.6); bang(fx, m.x, H(fx, m.x, m.z) + 0.9, m.z, { c: '#8fe35a', size: 1.6 + m.r }); rise(fx, m.x, H(fx, m.x, m.z) + 0.2, m.z, TEX.bubble(), { n: 10, r: m.r * 0.6, size: 0.6, vy: 2.4, delay: 8 }); snd(fx, 'wet', 0.6, m.x, m.z); fx.shakeCam(0.3); return true;
    case 'frozen': if (e) { const g = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#bfeaff', emissive: '#3aa8e0', emissiveIntensity: 0.5, transparent: true, opacity: 0.6, depthWrite: false })); const h = headOf(e); g.scale.set(h * 0.5, h * 0.75, h * 0.5); add(fx, g, m.ms / 1000, (k) => { g.position.set(e.rx, (e.ry || 0) + h * 0.45, e.rz); g.material.opacity = k > 0.85 ? (1 - k) * 4 : 0.6; if (k >= 0.98) fx.sparks(e.rx, (e.ry || 0) + 1, e.rz, '#cff2ff', 8, 6); }); } return true;
    case 'nerv': if (e) { bang(fx, m.x, (e.ry || 0) + headOf(e) * 0.7, m.z, { c: '#ffe05a', size: 2.8 }); orbit(fx, e, TEX.star4(), { n: 4, r: 0.55, life: 1, size: 0.45 }); fx.shakeCam(0.3); } return true;
    case 'path': if (e) { fx.pillar(e.rx, e.rz, m.c, 10, 1.6, 1.4); fx.rune(e.rx, e.rz, m.c, 3.4, 1.8); fx.spiral(e.rx, e.ry || 0, e.rz, m.c, 46, 1.6, 6); fx.shock(e.rx, e.rz, m.c, 6, 4, 110); } return true;
  }
  return false;
}
