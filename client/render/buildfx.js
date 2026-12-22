// Effekte der Hauptskills: jede Form jedes Pfads sieht anders aus, die Meisterform sprengt den Rahmen.
// d = fertige Definition aus shared/data/paths.js (look, icon, radius, range, size, ult …).
// Schnelle Formen (Flammenwerfer, Dauerstrahl, Schnellfeuer) bleiben bewusst sparsam, weil sie mehrmals je Sekunde kommen.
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
  const yaw = flat(src, x, z), S = d.size || 1, hand = V(s.x + Math.sin(yaw) * 0.6, y + 1.25, s.z + Math.cos(yaw) * 0.6);
  const end = (len, h = 1) => V(s.x + Math.sin(yaw) * len, H(fx, s.x + Math.sin(yaw) * len, s.z + Math.cos(yaw) * len) + h, s.z + Math.cos(yaw) * len);
  if (d.ult) return ultVfx(fx, d, src, dst, x, z, { s, y, ty, th, yaw, c, me });
  switch (d.look) {
    // ---------------- Krieger
    case 'k_schildschlag':
      fx.particle({ map: TEX.shield(), x, y: th + 0.2, z, s: 1.6, s1: d.stage >= 2 ? 3.2 : 2.5, life: 0.4, normal: true });
      bang(fx, x, th, z, { c, size: d.stage >= 2 ? 2.8 : 2.1 });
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
      crescent(fx, x, th + 1, z, { vertical: true, r: d.stage >= 2 ? 3.3 : 2.6, c, roll: 1.2, spin: -2.4, life: 0.36 });
      later(150, () => {
        bang(fx, x, th, z, { c, size: d.stage >= 2 ? 3.3 : 2.5 });
        if (d.stage >= 2) crack(fx, x, z, { r: 1.7, c: '#ff5a3a', life: 1.2 });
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
        if (d.stage >= 2) crescent(fx, s.x, y + 1.3, s.z, { yaw: Math.random() * 6, tilt: -0.16, r: R * 0.8, c: '#ffffff', spin: 5, life: 0.34, delay: 70 });
        dust(fx, s.x, s.z, { r: R * 0.5, n: 7, sp: 5 });
        fx.shakeCam(d.pull ? 0.6 : 0.25);
      });
      break;
    }
    case 'wirbel':   // Dauerdrehung: je Einsatz eine Sichel, zusammen ergibt das einen Kreisel
      crescent(fx, s.x, y + 0.7 + Math.random() * 0.8, s.z, { yaw: Math.random() * 6, tilt: (Math.random() - 0.5) * 0.4, r: d.radius * (0.8 + Math.random() * 0.25), c: Math.random() < 0.5 ? c : '#ffffff', spin: 6.5, life: 0.42 });
      swirl(fx, s.x, y + 0.3, s.z, { r: d.radius * 0.7, n: 5, speed: 10, c: '#fff0d0', life: 0.35 });
      break;
    // ---------------- Faustkämpfer
    case 'f_haken':
      for (let k = 0; k < (d.hits || 1); k++) punchHit(fx, x, th + k * 0.15, z, { c: k === (d.hits || 1) - 1 ? '#ff5a1a' : '#ffb03a', size: d.stage >= 2 ? 2.9 : 2.3, delay: 160 + k * 150, big: k === (d.hits || 1) - 1 });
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
    case 'f_beben':
      for (let w = 0; w < (d.waves || 1); w++) later(110 + w * 380, () => {
        crack(fx, s.x, s.z, { r: d.radius * 0.75, c: '#ffa040', life: 1.1 });
        fx.shock(s.x, s.z, c, d.radius, 2, 80);
        dust(fx, s.x, s.z, { r: d.radius * 0.45, n: 9, sp: 6 });
        fx.debris(s.x, y + 0.2, s.z, d.stage >= 2 ? 12 : 7, 7);
        if (d.form === 1) for (let k = 0; k < 5; k++) { const a = k * 1.26; fx.particle({ map: TEX.wind(), x: s.x + Math.cos(a) * d.radius * 0.6, y: y + 0.2, z: s.z + Math.sin(a) * d.radius * 0.6, vy: 10, s: 1.8, s1: 0.5, life: 0.4, rot: Math.PI / 2, tint: '#fff2c0' }); }
        fx.shakeCam(0.6);
      });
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
    case 'flammen': {   // Dauerstrahl aus Flammen im Kegel
      const n = Math.max(5, Math.round(12 * fx.q));
      for (let k = 0; k < n; k++) later(k * 28, () => {
        if (!src.group?.parent && src !== fx.game.me) return;
        const a = yaw + (Math.random() - 0.5) * d.arc * 1.7, v = d.range / 0.5;
        fx.particle({ map: TEX.flame(), tint: ['#ffb060', '#ff7a2a', '#ffe08a'][k % 3], x: src.rx + Math.sin(a) * 0.7, y: (src.ry || 0) + 1.15, z: src.rz + Math.cos(a) * 0.7, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: -0.7 + Math.random() * 1.2, s: 0.5, s1: 2.7, life: 0.5, rot: Math.random() * 6, spin: 5 });
      });
      break;
    }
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
    case 'm_kettenblitz':
      if (dst) { bolt(fx, hand, V(x, th, z), { c, w: d.stage >= 2 ? 0.1 : 0.07, flicks: 2, life: 0.4 }); fx.sparks(x, th, z, '#fff6a0', 10, 7); fx.flash(x, th, z, c, 2.5, 0.2); }
      break;
    case 'gewitter': {   // dunkle Wolke über dem Magier, Blitze kommen einzeln vom Server
      for (let k = 0; k < 5; k++) { const a = k * 1.26; fx.particle({ map: TEX.smoke(), x: s.x + Math.cos(a) * 1.5, y: y + 6.6, z: s.z + Math.sin(a) * 1.5, s: 3.4, s1: 3.9, life: 0.95, normal: true, tint: '#8a86b0', a: 0.75 }); }
      fx.ring(s.x, s.z, c, d.radius * 0.9, d.radius, 0.3);
      break;
    }
    case 'strahl':
      if (dst) { ray(fx, hand, V(x, th, z), { c, w: 0.13, life: 0.42 }); bolt(fx, hand, V(x, th, z), { c: '#ffffff', w: 0.03, flicks: 1, life: 0.35 }); fx.sparks(x, th, z, c, 6, 6); }
      break;
    // ---------------- Waldläufer
    case 'w_gezielt': case 'kopfschuss': if (dst && d.look === 'kopfschuss') icon(fx, dst, TEX.crosshair(), { c: '#ff5a3a', size: 1.6, life: 0.7 }); break;
    case 'durchschuss': { const b = end(d.range); ray(fx, hand, b, { c, w: 0.1, life: 0.3 }); fx.sparks(b.x, b.y, b.z, c, 8, 6); break; }
    case 'schnell': case 'w_gift': break;
    case 'faecher': { const n = d.pick || 5; for (let k = 0; k < n; k++) { const a = yaw + (k / (n - 1) - 0.5) * d.arc * 2; ray(fx, hand, V(s.x + Math.sin(a) * d.range, y + 0.9, s.z + Math.cos(a) * d.range), { c, w: 0.045, life: 0.26 }); } break; }
    case 'rain': fx.rune(x, z, c, d.radius, 1.2); for (let w = 0; w < d.waves; w++) later(170 + w * d.waveMs, () => rain(fx, x, z, d.radius, { n: 14, tint: c, ms: 240 })); break;
    case 'rundum': for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; ray(fx, V(s.x, y + 1.1, s.z), V(s.x + Math.sin(a) * d.radius, y + 0.8, s.z + Math.cos(a) * d.radius), { c, w: 0.05, life: 0.28 }); } fx.ring(s.x, s.z, c, 0.5, d.radius, 0.3); break;
    // ---------------- Priester
    case 'p_licht': beam(fx, x, z, { c: '#ffd860', w: d.stage >= 2 ? 1.2 : 0.7, life: 0.5 }); fx.particle({ map: TEX.cross(), x, y: th + 0.3, z, s: 1.2, s1: d.stage >= 2 ? 3.4 : 2.4, life: 0.3 }); if (d.splash) fx.ring(x, z, c, 0.3, d.splash, 0.35); break;
    case 'gericht': fx.rune(x, z, '#ffe07a', d.radius, 0.9); for (let k = 0; k < 5; k++) later(180 + k * 55, () => { const a = k * 1.26, r = k ? d.radius * 0.6 : 0; beam(fx, x + Math.cos(a) * r, z + Math.sin(a) * r, { c: '#ffd860', w: 0.65, life: 0.5 }); }); later(300, () => fx.shakeCam(0.35)); break;
    case 'lichtlanze': ray(fx, hand, end(d.range), { c: '#ffe07a', w: 0.32, life: 0.4 }); fx.flash(hand.x, hand.y, hand.z, '#fff0a0', 2.4, 0.2); break;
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
    case 'klingentanz': for (let k = 0; k < 6; k++) crescent(fx, s.x, y + 0.5 + k * 0.45, s.z, { yaw: k * 1.7, tilt: (k % 2 ? 0.15 : -0.12), r: R * (0.55 + k * 0.09), c: k % 2 ? '#ffffff' : c, spin: 7, life: 0.6, delay: k * 60 }); swirl(fx, s.x, y + 0.4, s.z, { r: R * 0.7, n: 22, speed: 13, up: 4, c: '#fff0d0', life: 0.7 }); dust(fx, s.x, s.z, { r: R * 0.6, n: 20, sp: 8 }); fx.shakeCam(1.1); break;
    case 'himmelsfaust': focusLines(fx, x, th, z, { size: 14, life: 0.7, c: '#fff0d0' }); later(200, () => { beam(fx, x, z, { c: '#ff8a2a', w: 2, life: 0.9 }); punchHit(fx, x, th, z, { c: '#ff4a10', size: 5, big: true }); crack(fx, x, z, { r: R, c: '#ff6a1a' }); fx.shock(x, z, '#ffd23a', R * 1.4, 5, 70); fx.debris(x, ty + 0.3, z, 26, 11); fx.shakeCam(1.9); }); break;
    case 'beben': later(110, () => { for (let k = 0; k < 6; k++) crack(fx, s.x, s.z, { dir: k * 1.05 + 0.3, len: R, c: '#ff9a3a' }); spikes(fx, s.x, s.z, { n: 18, r0: 2, r1: R, c: '#8a6a4a', h: 3, delayStep: 12 }); fx.shock(s.x, s.z, c, R, 5, 80); dust(fx, s.x, s.z, { r: R * 0.5, n: 24, sp: 9, size: 1.8 }); fx.debris(s.x, y + 0.3, s.z, 28, 11); fx.shakeCam(1.8); }); break;
    case 'sturm': for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = Math.random() * 2.2; punchHit(fx, s.x + Math.cos(a) * r + (x - s.x) * 0.5, y + 0.7 + Math.random() * 1.2, s.z + Math.sin(a) * r + (z - s.z) * 0.5, { c: k % 2 ? '#ffd23a' : '#ff8a2a', size: 1.5, delay: 90 + k * 52, big: k === 11 }); } focusLines(fx, x, th, z, { size: 9, life: 0.8, c: '#fff6d0' }); break;
    case 'scharf': later(500, () => { beam(fx, x, z, { c: '#ffe07a', w: 1.1, life: 0.6 }); fx.particle({ map: TEX.star4(), x, y: th, z, s: 3, s1: 10, life: 0.45, tint: '#ffe99a' }); fx.stars(x, th, z, 16); fx.shock(x, z, c, R, 3, 70); fx.shakeCam(1); }); break;
    case 'gift': later(300, () => { rain(fx, x, z, R, { n: 26, tint: '#9dff5a', ms: 420 }); rise(fx, x, ty + 0.2, z, TEX.bubble(), { n: 24, r: R, size: 0.6, vy: 1.8, life: 1.4 }); fx.shock(x, z, '#8fe35a', R, 3, 120); fx.shakeCam(0.7); }); break;
    case 'pfeilsturm': for (let k = 0; k < 3; k++) later(120 + k * 150, () => rain(fx, d.type === 'aoeSelf' ? s.x : x, d.type === 'aoeSelf' ? s.z : z, R, { n: 26, tint: c, ms: 300 })); later(480, () => { fx.shock(x, z, c, R, 3, 80); fx.shakeCam(0.9); }); break;
    case 'richter': later(420, () => { beam(fx, x, z, { c: '#ffe07a', w: 3, life: 1.1 }); for (let k = 0; k < 6; k++) later(k * 60, () => beam(fx, x + Math.cos(k * 1.05) * R * 0.75, z + Math.sin(k * 1.05) * R * 0.75, { c: '#fff6c0', w: 0.7, life: 0.6 })); feathers(fx, x, ty, z, { n: 18, r: R }); fx.shakeCam(1.1); snd(fx, 'holy', 1, x, z); }); break;
    case 'quell': for (const a of alliesNear(fx, src, 18)) { beam(fx, a.rx, a.rz, { c: '#7dffa0', w: 1, life: 1 }); rise(fx, a.rx, a.ry || 0, a.rz, TEX.plus(), { n: 10, r: 1, size: 0.5, vy: 2.4 }); } wings(fx, src, { c: '#c8ffd8', life: 1.5, size: 2.6 }); rise(fx, s.x, y, s.z, TEX.petal(), { n: 24, r: 5, size: 0.4, vy: 1.6, life: 1.6, spin: 4 }); break;
    case 'kampf': wings(fx, src, { c: '#fff0a0', life: 1.3, size: 3 }); for (let k = 0; k < 5; k++) later(110 + k * 110, () => { const a = k * 1.26, px = x + Math.cos(a) * 1.4, pz = z + Math.sin(a) * 1.4; ray(fx, V(px, ty + 9, pz), V(px, ty + 0.1, pz), { c: '#ffe07a', w: 0.22, life: 0.4 }); bang(fx, px, ty + 0.6, pz, { c: '#ffe07a', size: 2 }); }); feathers(fx, x, ty, z, { n: 12, r: 2 }); break;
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

// Zusatzeffekte vom Server (fx-Nachrichten)
export function buildFx(fx, m) {
  const e = m.id && fx.game.ents.get(m.id);
  switch (m.fx) {
    case 'blitz': skyBolt(fx, m.x, m.z); return true;
    case 'gift': fx.ring(m.x, m.z, '#8fe35a', 0.4, m.r, 0.5); rise(fx, m.x, H(fx, m.x, m.z) + 0.3, m.z, TEX.bubble(), { n: 14, r: m.r * 0.7, size: 0.6, vy: 1.8, life: 1, delay: 12 }); fx.burst(m.x, H(fx, m.x, m.z) + 0.8, m.z, '#8fe35a', 20, 6, 0.9, 0.6); return true;
    case 'brand': {
      const n = Math.round(m.ms / 220 * Math.max(0.5, fx.q)); fx.scorch(m.x, m.z, m.r, '#c03a08', m.ms / 1000);
      for (let k = 0; k < n; k++) later(k * m.ms / n, () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * m.r, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; fx.particle({ map: TEX.flame(), tint: '#ff9a4a', x, y: H(fx, x, z) + 0.3, z, vy: 1.4, s: 1.2, s1: 0.3, life: 0.6 }); });
      return true;
    }
    case 'frozen': if (e) { const g = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#bfeaff', emissive: '#3aa8e0', emissiveIntensity: 0.5, transparent: true, opacity: 0.6, depthWrite: false })); const h = headOf(e); g.scale.set(h * 0.5, h * 0.75, h * 0.5); add(fx, g, m.ms / 1000, (k) => { g.position.set(e.rx, (e.ry || 0) + h * 0.45, e.rz); g.material.opacity = k > 0.85 ? (1 - k) * 4 : 0.6; if (k >= 0.98) fx.sparks(e.rx, (e.ry || 0) + 1, e.rz, '#cff2ff', 8, 6); }); } return true;
    case 'nerv': if (e) { bang(fx, m.x, (e.ry || 0) + headOf(e) * 0.7, m.z, { c: '#ffe05a', size: 2.8 }); orbit(fx, e, TEX.star4(), { n: 4, r: 0.55, life: 1, size: 0.45 }); fx.shakeCam(0.3); } return true;
    case 'urteil': beam(fx, m.x, m.z, { c: '#ffd860', w: 0.9, life: 0.5 }); if (e) orbit(fx, e, TEX.star4(), { n: 3, r: 0.5, life: 0.8, size: 0.4 }); fx.shakeCam(0.35); return true;
    case 'path': if (e) { fx.pillar(e.rx, e.rz, m.c, 10, 1.6, 1.4); fx.rune(e.rx, e.rz, m.c, 3.4, 1.8); fx.spiral(e.rx, e.ry || 0, e.rz, m.c, 46, 1.6, 6); fx.shock(e.rx, e.rz, m.c, 6, 4, 110); } return true;
  }
  return false;
}
