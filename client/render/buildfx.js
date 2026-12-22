// Effekte der Weg-Fertigkeiten: jede der 75 Fertigkeiten hat ihr eigenes Bild, die Entfesselung sprengt den Rahmen.
// d = fertige Definition aus shared/data/paths.js (look, icon, radius, range, waves, ult …), einmal je Einsatz aufgerufen.
import * as THREE from 'three';
import { TEX, V, later, snd, add, glowMat, H, pos, headOf, arc, spikes, dome, bolt, beam, wings, icon, orbit, rise, feathers, bang, focusLines, crescent, crack, dust, swirl, punchHit, alliesNear } from './skillfx.js';
import { meleeVfx, spirit } from './meleefx.js';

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
  if (meleeVfx(fx, d, src, dst, x, z, { me, yaw })) return;
  if (d.ult) return ultVfx(fx, d, src, dst, x, z, { s, y, ty, th, yaw, c, me });
  switch (d.look) {
    case 'feder':
      wings(fx, src, { c, life: 1.4, size: 1.9 });
      feathers(fx, s.x, y, s.z, { n: 16, r: 1.6, c: '#e8fbff' });
      for (let k = 0; k < 4; k++) arc(fx, s.x, y + 0.4 + k * 0.45, s.z, { yaw: k * 1.6, r: 1.6, c, th: 3, life: 0.4, delay: k * 60 });
      break;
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
    case 'scharf': later(500, () => { beam(fx, x, z, { c: '#ffe07a', w: 1.1, life: 0.6 }); fx.particle({ map: TEX.star4(), x, y: th, z, s: 3, s1: 10, life: 0.45, tint: '#ffe99a' }); fx.stars(x, th, z, 16); fx.shock(x, z, c, R, 3, 70); fx.shakeCam(1); }); break;
    case 'gift': later(300, () => { rain(fx, x, z, R, { n: 26, tint: '#9dff5a', ms: 420 }); rise(fx, x, ty + 0.2, z, TEX.bubble(), { n: 24, r: R, size: 0.6, vy: 1.8, life: 1.4 }); fx.shock(x, z, '#8fe35a', R, 3, 120); fx.shakeCam(0.7); }); break;
    case 'pfeilsturm': for (let k = 0; k < d.waves; k++) later(200 + k * d.waveMs, () => rain(fx, x, z, R, { n: 26, tint: c, ms: 300 })); later(300 + d.waves * d.waveMs, () => { fx.shock(x, z, c, R, 3, 80); fx.shakeCam(0.9); }); break;
    case 'richter': later(420, () => { beam(fx, x, z, { c: '#ffe07a', w: 3, life: 1.1 }); for (let k = 0; k < 6; k++) later(k * 60, () => beam(fx, x + Math.cos(k * 1.05) * R * 0.75, z + Math.sin(k * 1.05) * R * 0.75, { c: '#fff6c0', w: 0.7, life: 0.6 })); feathers(fx, x, ty, z, { n: 18, r: R }); fx.shakeCam(1.1); snd(fx, 'holy', 1, x, z); }); break;
    case 'quell': for (const a of alliesNear(fx, src, 18)) { beam(fx, a.rx, a.rz, { c: '#7dffa0', w: 1, life: 1 }); rise(fx, a.rx, a.ry || 0, a.rz, TEX.plus(), { n: 10, r: 1, size: 0.5, vy: 2.4 }); } wings(fx, src, { c: '#c8ffd8', life: 1.5, size: 2.6 }); rise(fx, s.x, y, s.z, TEX.petal(), { n: 24, r: 5, size: 0.4, vy: 1.6, life: 1.6, spin: 4 }); break;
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
  if (e.avatar?.wtype === 'bow') spirit(fx, e, { c: '#c8ffd8', life: 0.35 });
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
