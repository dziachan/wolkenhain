// Effekte zweier Wege, die etwas Eigenes begleitet:
//   Totenbeschwörer = grüne Seelen mit Gesichtern, Schädel, Rippen, Knochenhände · Bärenhüter = Pfeile und Brumm (Tatzen, Honig, Gebrüll)
// Dazu der Vorrat, der um die Figur kreist: Felsplatten beim Erderschütterer, Seelen beim Totenbeschwörer.
import * as THREE from 'three';
import { hitAt } from '../../shared/data/paths.js';
import { TEX, V, later, snd, add, H, pos, headOf, rise, crack, dust, beam, alliesNear } from './skillfx.js';
import { X, ring, shock, ribbon, trail, airRing, slabs, tornado, cut, lift, around } from './meleefx.js';
import { arrowModel } from './weapons.js';
import { TAU, rnd, inout, out3, count, SUN, ball, comet, wall, disc, lum, mesh, glow, group, bits, shards, cloud, mark, sign, muzzle, chest, flight, spark, hoop, helix } from './magickit.js';

export const SOUL = ['#0e7a5c', '#3fe39a', '#e6ffe8'], CURSE = ['#3a1466', '#8a48dc', '#e0b8ff'];
const GREEN = '#4df0a0', PURPLE = '#a868f0', HONEY = '#ffb81e', FUR = '#b8743c';
const melt = (m, v) => { m.material.uniforms.cut.value = v; };
const ground = (fx, x, z, h = 0) => V(x, H(fx, x, z) + h, z);
const dir = (a, l = 1, h = 0) => V(Math.sin(a) * l, h, Math.cos(a) * l);
const bone = () => lum('#f4ead0', 0.32), dark = () => new THREE.MeshBasicMaterial({ color: '#14241e' });

// ------------------------------------------------------------------ Bausteine
// Seele: Geisterkopf mit Augen und offenem Mund, der Schweif weht hinterher (+Z = vorn)
function ghost(s = 1, pal = SOUL) {
  const g = group(comet(0.3, 1.25, pal, { cut: 0.22 }), glow(pal[1], 1.5)), d = dark();
  for (const q of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.062, 8, 6), d, q * 0.12, 0.08, 0.27); e.scale.set(0.9, 1.35, 0.6); g.add(e); }
  const m = mesh(new THREE.SphereGeometry(0.055, 8, 6), d, 0, -0.09, 0.28); m.scale.set(0.9, 1.3, 0.6); g.add(m);
  g.scale.setScalar(s); return g;
}
// Totenkopf mit klappendem Kiefer; Augen leuchten
function skullModel(c = GREEN, mat = bone()) {
  const g = new THREE.Group(), top = mesh(new THREE.SphereGeometry(0.5, 18, 14), mat, 0, 0.12, 0); top.scale.set(0.9, 0.86, 1);
  const cheek = mesh(new THREE.BoxGeometry(0.58, 0.3, 0.42), mat, 0, -0.2, 0.2), jaw = new THREE.Group(), j = mesh(new THREE.BoxGeometry(0.5, 0.16, 0.42), mat, 0, -0.08, 0.2);
  jaw.position.set(0, -0.34, 0); jaw.add(j); g.add(top, cheek, jaw);
  for (const s of [-1, 1]) { const o = mesh(new THREE.SphereGeometry(0.15, 10, 8), dark(), s * 0.2, 0.06, 0.4); o.scale.set(1, 1.15, 0.6); const e = mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: c }), s * 0.2, 0.06, 0.49); g.add(o, e); }
  g.add(mesh(new THREE.ConeGeometry(0.06, 0.13, 3), dark(), 0, -0.12, 0.44));
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.12; g.add(mesh(new THREE.BoxGeometry(0.09, 0.11, 0.05), mat, x, -0.38, 0.4)); jaw.add(mesh(new THREE.BoxGeometry(0.09, 0.09, 0.05), mat, x, 0.03, 0.4)); }
  g.userData.jaw = (u) => { jaw.rotation.x = u * 0.65; jaw.position.y = -0.34 - u * 0.1; };
  return g;
}
// Knochenarm: Elle, Speiche, Hand. grip(u) krümmt die Finger, 0 = gespreizt, 1 = Faust
function boneArm(mat = bone()) {
  const g = new THREE.Group(), rod = (p, a, b, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, 1, 6), mat), f = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = f.length(); m.quaternion.setFromUnitVectors(V(0, 1, 0), f.normalize()); p.add(m); return m; };
  rod(g, V(-0.07, -0.5, 0), V(-0.05, 1, 0), 0.055); rod(g, V(0.08, -0.5, 0), V(0.05, 1, 0), 0.045);
  g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), mat, 0, 1.03, 0));
  const palm = mesh(new THREE.BoxGeometry(0.3, 0.24, 0.1), mat, 0, 1.2, 0); g.add(palm); const F = [];
  for (let k = 0; k < 5; k++) {
    const thumb = k === 4, a = new THREE.Group(), b = new THREE.Group(), l = thumb ? 0.18 : 0.24; a.position.set(thumb ? 0.17 : (k - 1.5) * 0.09, thumb ? 1.16 : 1.31, 0); a.rotation.z = thumb ? -0.9 : (1.5 - k) * 0.16;
    rod(a, V(0, 0, 0), V(0, l, 0), 0.034); a.add(mesh(new THREE.SphereGeometry(0.042, 6, 5), mat, 0, l, 0)); b.position.y = l; rod(b, V(0, 0, 0), V(0, l * 0.85, 0), 0.028); b.add(mesh(new THREE.ConeGeometry(0.03, 0.1, 5), mat, 0, l * 0.95, 0)); a.add(b); g.add(a); F.push([a, b]);
  }
  g.userData.grip = (u) => { for (const [a, b] of F) { a.rotation.x = -0.25 + u * 1.15; b.rotation.x = u * 1.35; } };
  return g;
}
// Hand bricht aus dem Boden, greift zu und versinkt
function grab(fx, x, z, s, { life = 1, delay = 0, yaw = Math.random() * TAU, lean = 0.3 } = {}) {
  later(delay, () => {
    const g = new THREE.Group(), a = boneArm(), y = H(fx, x, z); g.add(a); g.rotation.set(0, yaw, 0); a.rotation.x = lean; g.position.set(x, y, z);
    dust(fx, x, z, { r: 0.25 * s, n: 5, sp: 1.6, size: 0.6 * s, c: '#9ab8a4', life: 0.5 });
    add(fx, g, life, (k, dt, d) => { const up = out3(d.t / 0.16) * Math.min(1, (1 - k) * life / 0.24); g.scale.setScalar(s); g.position.y = y - 1.6 * s * (1 - up); a.userData.grip(Math.max(0, Math.min(1, (k - 0.32) * 5))); a.rotation.x = lean * (1 + Math.sin(d.t * 11) * 0.25); a.rotation.z = Math.sin(d.t * 8 + yaw) * 0.12; });
  });
}
// Seele fliegt im Bogen von a (Punkt) zu e (Figur oder Punkt)
function soulTo(fx, a, e, { ms = 420, s = 0.9, side = rnd(1.4), up = 0.9, pal = SOUL, onHit } = {}) {
  const o = ghost(s, pal);
  flight(fx, a, e, o, ms, { ease: (u) => u * u * 0.55 + u * 0.45, path: (u, g) => { const p = a.clone().lerp(g, u), d = g.clone().sub(a).setY(0).normalize(), w = Math.sin(u * Math.PI); p.x += d.z * side * w; p.z -= d.x * side * w; p.y += w * up + Math.sin(u * 13) * 0.08; return p; }, onHit });
  ribbon(fx, () => (o.parent && o.visible ? [o.position.clone().add(V(0, 0.13, 0)), o.position.clone().add(V(0, -0.13, 0))] : null), { life: ms / 1000 + 0.1, keep: 0.2, c: pal[1], core: pal[2], a: 0.8 });
}
const lifted = (fx, e, n = 5) => { ring(fx, e.rx, e.rz, GREEN, 0.25, 1.35, 0.4); rise(fx, e.rx, (e.ry || 0) + 0.3, e.rz, TEX.plus(), { n, r: 0.65, size: 0.38, vy: 2 }); };
const claws = (fx, p, { c = '#ffd8a0', s = 2.2, life = 0.36, rot = 0 } = {}) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.claw(), color: c, transparent: true, depthTest: false, rotation: rot })); m.position.copy(p); m.renderOrder = 22; add(fx, m, life, (k) => { m.scale.setScalar(s * (0.6 + out3(k * 3) * 0.7)); m.material.opacity = 1 - k * k; }); };
function arrow(fx, a, to, ms, { c = '#ffb04a', s = 1.9, w = 0.28, onHit, arc = 0, tick } = {}) { const o = flight(fx, a, to, group(arrowModel(c, s)), ms, { spin: 14, arc, onHit, tick }); ribbon(fx, () => (o.parent && o.visible ? [o.position.clone().add(V(0, w, 0)), o.position.clone().add(V(0, -w, 0))] : null), { life: ms / 1000 + 0.1, keep: 0.13, c, core: '#ffffff' }); }
const bearNear = (fx, src) => { for (const e of fx.game.ents.values()) if (e.k === 'b' && e.own === src.id) return e; return null; };

// ================================================================== Auslösen
export function soulVfx(fx, d, src, dst, x, z, { me, yaw }) {
  const T = hitAt(d), R = d.radius || 3, y0 = src.ry || 0, ty = H(fx, x, z), tip = (p = 'w') => muzzle(src, p), on = (ms, f) => later(ms, () => { if (!src.dead) f(); });
  switch (d.id) {
    // ---------------------------------------------------------------- Totenbeschwörer
    case 'toten1':   // die freie Hand greift zu und reißt dem Ziel die Seele heraus
      trail(fx, src, 'lh', { from: 20, to: T + 200, c: GREEN, core: '#e6ffe8', w: 0.26 });
      on(T - 70, () => {
        if (!dst) return; const p = chest(dst), n = d.drainN || 1;
        sign(fx, 'toten', p, 1.15, { c: GREEN, life: 0.45, from: 1.6, to: 0.8, spin: 2 });
        for (const q of [0, Math.PI]) helix(fx, p, tip('lh'), { r0: 0.45, r1: 0.06, turns: 2.6, w: 0.06, c: q ? '#e6ffe8' : GREEN, ms: 240, life: 0.4, phase: q });
        for (let k = 0; k < 2 + n; k++) later(40 + k * 70, () => soulTo(fx, chest(dst).add(V(rnd(0.3), rnd(0.3), rnd(0.3))), { get rx() { return src.rx; }, get rz() { return src.rz; }, get ry() { return (src.ry || 0) + 0.2; }, headY: () => 2.4 }, { ms: 330, s: k ? 0.6 : 1.05, side: (k % 2 ? -1 : 1) * (0.5 + k * 0.35) }));
        bits(fx, new THREE.SphereGeometry(1, 7, 5), lum(GREEN, 0.7), count(fx, 9), { life: 0.6, g: -3, spawn: () => ({ p: p.clone(), v: V(rnd(3), Math.random() * 2, rnd(3)), s: 0.05 + Math.random() * 0.05 }) });
        fx.flash(p.x, p.y, p.z, GREEN, 3, 0.25); if (dst.m3) dst.m3.knock(src.rx - dst.rx, src.rz - dst.rz, 0.3);
      });
      return true;
    case 'toten2':   // ein Schädel fliegt los, beißt zu und platzt in violettem Rauch
      trail(fx, src, 'w', { from: 60, to: T + 80, c: PURPLE, core: '#f0d8ff', w: 0.32 });
      on(T - 180, () => {
        if (!dst) return; const s = skullModel(PURPLE, lum('#d8c8f0', 0.35)), a = tip().add(V(0, 0.3, 0)); s.scale.setScalar(1.15);
        const tail = group(comet(0.4, 1.7, CURSE, { cut: 0.34 })), o = group(s, tail); tail.position.z = -0.55; let t = 0;
        flight(fx, a, dst, o, 200, { arc: 0.5, tick: (p, dt) => { t += dt; s.userData.jaw(0.5 + Math.sin(t * 34) * 0.5); }, onHit: (p) => {
          const r = d.splash || 3, gx = dst.rx, gz = dst.rz; snd(fx, 'hit', 0.6, gx, gz);
          cloud(fx, V(gx, H(fx, gx, gz) + 0.5, gz), { n: 9, r: r * 0.8, h: 0.4, pal: CURSE, tint: '#a04cf0', op: 0.6, life: 0.7, size: 0.7, dome: true, drift: 1.6, grow: 0.14 });
          mark(fx, 'toten', gx, gz, r, { c: PURPLE, life: 1.4, spin: -1.1 }); ring(fx, gx, gz, PURPLE, 0.3, r, 0.35);
          around(fx, gx, gz, r, (e) => { sign(fx, 'toten', () => (e.dead ? V(0, -50, 0) : chest(e).setY((e.ry || 0) + headOf(e) + 0.35)), 0.55, { c: '#d8a8ff', life: 1.1, from: 0.3, to: 1.1 }); });
        } });
      });
      return true;
    case 'toten3':   // Knochen steigen um den Beschwörer auf; der Panzer selbst kommt mit der Meldung vom Server
      trail(fx, src, 'w', { from: 30, to: T, c: '#fff4d8', core: '#ffffff', w: 0.24 }); mark(fx, 'toten', src.rx, src.rz, 1.5, { c: '#f0e2b8', life: 0.9, spin: 2.4 });
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, b = mesh(new THREE.CapsuleGeometry(0.05, 0.34, 3, 6), bone()); for (const s of [-1, 1]) for (const q of [-1, 1]) b.add(mesh(new THREE.SphereGeometry(0.065, 6, 5), b.material, q * 0.05, s * 0.21, 0)); add(fx, b, T / 1000 + 0.25, (u, dt, D) => { const h = out3(u * 1.4); b.position.set(src.rx + Math.cos(a + D.t * 5) * 0.95, y0 + h * 2.1, src.rz + Math.sin(a + D.t * 5) * 0.95); b.rotation.set(D.t * 9 + k, 0, D.t * 7); b.scale.setScalar(Math.max(0.01, inout(u, 0.2, 0.2))); }); }
      return true;
    case 'toten4': {   // alle Seelen brechen heraus, kreisen nach außen und kehren als Leben zurück
      const n = Math.max(4, (src.stk || 0) * 2 + 4); trail(fx, src, 'w', { from: T - 200, to: T + 120, w: 0.45, c: GREEN, core: '#e6ffe8' }); mark(fx, 'toten', src.rx, src.rz, R, { c: '#2fd890', life: 1.3, spin: 0.9, grow: 0.35 });
      on(T, () => {
        const px = src.rx, pz = src.rz, y = H(fx, px, pz); snd(fx, 'wind', 0.5, px, pz); if (me) { fx.screenFlash('#9affc8', 0.18, 300); fx.shakeCam(0.45); }
        const w = wall(1, 1, SOUL, { rep: [30, 2.2], cut: 0.3 }); w.position.set(px, y, pz); add(fx, w, 0.75, (k) => { const r = 0.6 + (R - 0.6) * out3(k * 1.35); w.scale.set(r, 1.9 * Math.sin(Math.min(1, k * 1.1) * Math.PI) + 0.02, r); melt(w, 0.3 + Math.max(0, k - 0.5)); });
        for (let i = 0; i < n; i++) { const g = ghost(0.8 + Math.random() * 0.5), a0 = i / n * TAU, h = 0.6 + (i % 3) * 0.55, L = 0.95; add(fx, g, L, (k) => { const r = 0.4 + (R - 0.6) * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62), a = a0 + k * 3.4, q = V(px + Math.cos(a) * r, y + h + Math.sin(k * 9 + i) * 0.25, pz + Math.sin(a) * r); g.lookAt(q.x * 2 - g.position.x, q.y * 2 - g.position.y, q.z * 2 - g.position.z); if (k < 0.02) g.lookAt(px + Math.cos(a) * 9, y + h, pz + Math.sin(a) * 9); g.position.copy(q); g.scale.setScalar((0.8 + (i % 2) * 0.35) * Math.max(0.01, inout(k, 0.12, 0.3))); }); }
        beam(fx, px, pz, { c: GREEN, w: 0.9, life: 0.55 }); fx.flash(px, y + 1.2, pz, GREEN, 8, 0.5);
        later(330, () => { for (const e of alliesNear(fx, src, 18)) { const a = Math.random() * TAU; soulTo(fx, V(e.rx + Math.cos(a) * 3, (e.ry || 0) + 2.4, e.rz + Math.sin(a) * 3), e, { ms: 330, s: 0.75, onHit: () => lifted(fx, e, 7) }); } });
      });
      return true;
    }
    case 'toten5': {   // der Boden wird zum Grab: Hunderte Hände, dazwischen erhebt sich ein riesiger Schädel
      const W = d.waves || 6, ms = d.waveMs || 480, L = (T + W * ms) / 1000;
      mark(fx, 'toten', x, z, R, { c: '#2fd890', life: L + 0.5, spin: 0.35, grow: T / 1000 }); trail(fx, src, 'w', { from: T * 0.5, to: T + 100, w: 0.5, c: GREEN, core: '#e6ffe8' });
      const fog = disc(R, SOUL, { rep: [14, 4], vel: [0.1, 0.25], cut: 0.95 }); fog.position.copy(ground(fx, x, z, 0.08)); add(fx, fog, L + 0.3, (k) => melt(fog, 0.5 + (1 - inout(k, 0.25, 0.2)) * 0.6));
      cloud(fx, V(x, ty + 0.35, z), { n: 14, r: R * 0.95, h: 0.4, pal: SOUL, tint: '#b8ffd8', op: 0.3, life: L, size: 1, dome: true, drift: 0.35 });
      later(T, () => {
        snd(fx, 'quake', 0.9, x, z); if (me) { fx.shakeCam(1.1); fx.screenFlash('#7dffb8', 0.25, 380); } crack(fx, x, z, { r: R * 0.85, c: GREEN, life: L }); slabs(fx, x, z, { n: 10, r: 2, h: 0.8, c: '#5a6a58' });
        const g = new THREE.Group(), s = skullModel(GREEN), cy = fx.game.s3d.yaw || 0; g.add(s, glow(GREEN, 4)); g.rotation.y = cy; const bx = x - Math.sin(cy) * R * 0.5, bz = z - Math.cos(cy) * R * 0.5; g.position.set(bx, ty, bz);   // hinter der Mitte, damit die Gegner sichtbar bleiben
        add(fx, g, W * ms / 1000 + 0.35, (k, dt, D) => { const up = out3(D.t / 0.4) * Math.min(1, (1 - k) * 5); g.scale.setScalar(2.9); g.position.y = ty - 2.4 + up * 4.3 + Math.sin(D.t * 3) * 0.12; s.userData.jaw(0.45 + Math.sin(D.t * TAU * 1000 / ms) * 0.45); s.rotation.set(-0.5, Math.sin(D.t * 2) * 0.22, Math.sin(D.t * 5) * 0.05); });
        for (const q of [-1, 1]) grab(fx, x + Math.cos(cy) * q * R * 0.55, z - Math.sin(cy) * q * R * 0.55, 2.7, { life: W * ms / 1000, delay: 120, yaw: cy + q * -0.6, lean: 0.25 });
      });
      for (let w = 0; w < W; w++) later(T + w * ms, () => { const n = count(fx, 9); for (let k = 0; k < n; k++) { const a = k * 2.4 + w * 0.7, r = R * Math.sqrt((k + 0.6) / n) * 0.96; grab(fx, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.8 + Math.random() * 0.45, { life: 0.62 + Math.random() * 0.2, delay: k * 18 }); } ring(fx, x, z, GREEN, R * 0.2, R, 0.4); snd(fx, 'gravel', 0.4, x, z); });
      return true;
    }
    // ---------------------------------------------------------------- Bärenhüter: hier fliegen nur die Pfeile, Brumms Teil meldet der Server
    case 'baer1':
      on(T - 60, () => { const p = tip(); hoop(fx, p, yaw, { r: 1, c: HONEY, life: 0.3 }); for (let k = 0; k < 5; k++) spark(fx, p, '#ffd890', 0.5, 0.3, { vx: rnd(3), vy: 2, vz: rnd(3) }); });
      return true;
    case 'baer2': on(T - 80, () => { for (let k = 0; k < 3; k++) later(k * 70, () => airRing(fx, pos(src).add(V(0, 1.7, 0)).add(dir(src.f || 0, 0.4)), src.f || 0, { r: 1 + k * 0.4, c: '#ffd8a0', move: 2.4 })); ring(fx, src.rx, src.rz, HONEY, 0.4, 2.2, 0.35); }); return true;
    case 'baer3': on(T - 40, () => {   // Honigpfeil im hohen Bogen; ein Tropfenschweif hängt daran
      const b = bearNear(fx, src), a = tip(); if (!b) return;
      arrow(fx, a, b, 260, { c: HONEY, s: 2, arc: 2.6, tick: (p) => spark(fx, p, HONEY, 0.35, 0.45, { vx: rnd(0.6), vy: -1, vz: rnd(0.6), g: 8 }), onHit: () => honey(fx, b) });
    }); return true;
    case 'baer4': on(T - 60, () => { const p = tip(); for (let k = 0; k < 2; k++) hoop(fx, p.clone().add(dir(yaw, 0.3 + k * 0.7)), yaw, { r: 1.1 - k * 0.25, c: '#ff7a3a', delay: k * 40, life: 0.35, spin: 4 }); }); return true;
    case 'baer5': on(T * 0.4, () => {   // Pfeil in den Himmel, die Tatze erscheint über dem Bären
      const a = tip(), b = bearNear(fx, src); arrow(fx, a, a.clone().add(V(rnd(1), 13, rnd(1))), 220, { c: '#ffd45a', s: 2.3, w: 0.4 }); hoop(fx, a, yaw, { r: 1.5, c: HONEY });
      if (!b) return; mark(fx, 'tatze', b.rx, b.rz, 3.6, { c: '#ffc23a', life: 1.7, spin: 0.5, follow: b, grow: 0.3 }); const p = pos(b); sign(fx, 'tatze', () => pos(b).add(V(0, 5.4, 0)), 1.7, { c: '#ffd45a', life: 0.8, from: 0.3, to: 1.2 });
      for (let k = 0; k < 3; k++) later(k * 80, () => ring(fx, p.x, p.z, HONEY, 3.6, 0.6, 0.35));
    }); return true;
  }
  return false;
}
// Pfeile der ersten und vierten Fertigkeit (aus launch in magicfx.js)
export function bearArrow(fx, d, src, dst, ms) {
  const hunt = d.id === 'baer4', p = muzzle(src);
  arrow(fx, p, dst, ms, { c: hunt ? '#ff6a2a' : HONEY, s: hunt ? 2.3 : 1.9, w: hunt ? 0.36 : 0.26, onHit: (t) => {
    if (hunt) { claws(fx, t, { c: '#ff8a4a', s: 2.4, rot: 0.4 }); fx.sparks(t.x, t.y, t.z, '#ff9a5a', 12, 7); bits(fx, new THREE.SphereGeometry(1, 6, 5), lum('#d8283a', 0.4), count(fx, 10), { life: 0.7, g: 13, spawn: () => ({ p: t.clone(), v: V(rnd(4), 2 + Math.random() * 3, rnd(4)), s: 0.05 + Math.random() * 0.06 }) }); }
    else { mark(fx, 'tatze', dst.rx, dst.rz, 1.5, { c: '#ffb02a', life: 1.5, spin: 0.8, follow: dst }); sign(fx, 'tatze', () => (dst.dead ? V(0, -50, 0) : pos(dst).add(V(0, headOf(dst) + 0.5, 0))), 0.65, { c: '#ffcf5a', life: 1, from: 1.8, to: 0.9 }); }
  } });
}
function honey(fx, b) {
  const p = chest(b, 0.55), g = ball(1, ['#d8780c', '#ffb81e', '#fff0a8'], { rep: [8, 5], vel: [0.1, 0.9], cut: 0.52, op: 0.7 }); snd(fx, 'wet', 0.6, b.rx, b.rz);
  add(fx, g, 1.5, (k, dt, d) => { g.visible = !b.dead; g.position.copy(chest(b, 0.45)); g.scale.setScalar(1.75 * (b.grow || 1) * out3(d.t / 0.16) * (1 + Math.sin(d.t * 7) * 0.02)); melt(g, 0.52 + Math.max(0, k - 0.6) * 1.5); });
  bits(fx, new THREE.SphereGeometry(1, 7, 6), lum(HONEY, 0.45), count(fx, 18), { life: 0.9, g: 12, spawn: () => { const a = Math.random() * TAU; return { p: p.clone(), v: V(Math.cos(a) * 3, 2 + Math.random() * 3, Math.sin(a) * 3), s: 0.06 + Math.random() * 0.08 }; } });
  rise(fx, b.rx, (b.ry || 0) + 1.6, b.rz, TEX.heart(), { n: 5, r: 0.8, size: 0.5, vy: 1.7, delay: 60 }); rise(fx, b.rx, (b.ry || 0) + 0.5, b.rz, TEX.plus(), { n: 6, r: 1, size: 0.42, vy: 2 }); ring(fx, b.rx, b.rz, HONEY, 0.4, 2.2, 0.4);
}

// ================================================================== Meldungen vom Server
export function soulServer(fx, m, e) {
  switch (m.fx) {
    case 'seele': if (e) soulTo(fx, ground(fx, m.x, m.z, 1.1), e, { onHit: () => lifted(fx, e) }); return true;
    case 'fluch': {   // ein Verfluchter stirbt: seine Seele löst sich, der Fluch springt weiter
      const y = H(fx, m.x, m.z); cloud(fx, V(m.x, y + 0.6, m.z), { n: 7, r: (m.r || 4) * 0.55, h: 0.4, pal: CURSE, tint: '#a04cf0', op: 0.55, life: 0.65, size: 0.7, dome: true, drift: 1.8, grow: 0.14 }); mark(fx, 'toten', m.x, m.z, m.r || 4, { c: PURPLE, life: 0.9, spin: -2 }); shock(fx, m.x, m.z, PURPLE, m.r || 4, 2, 90); snd(fx, 'wind', 0.4, m.x, m.z);
      if (e) soulTo(fx, V(m.x, y + 1.2, m.z), e, { ms: 620, s: 1.3, up: 2, onHit: () => ring(fx, e.rx, e.rz, GREEN, 0.3, 1.6, 0.35) }); return true;
    }
    case 'knochen': if (e) ribs(fx, e); return true;
    case 'baerda': if (e) { dust(fx, m.x, m.z, { r: 0.9, n: 9, sp: 3 }); ring(fx, m.x, m.z, HONEY, 0.3, 1.8, 0.4); } return true;
    case 'baersprung': if (e?.jump) {
      const from = pos(e); dust(fx, from.x, from.z, { r: 0.9, n: 9, sp: 4 }); e.jump(m.x, m.z, m.ms); snd(fx, 'whoosh', 0.6, from.x, from.z); snd(fx, 'roar', 0.35, from.x, from.z);
      later(m.ms, () => { const f = e.f || 0, q = dir(f, 1.3).add(V(m.x, 0, m.z)), s = e.grow || 1; snd(fx, 'heavy', 0.9, m.x, m.z); slabs(fx, q.x, q.z, { n: 7, r: 1.4 * s, h: 0.6 * s }); dust(fx, q.x, q.z, { r: 1.2, n: 14, sp: 6 }); shock(fx, q.x, q.z, HONEY, 2.6 * s, 2, 70); claws(fx, ground(fx, q.x, q.z, 1.2), { s: 2.8 * s }); fx.shakeCam(0.4); });
    } return true;
    case 'baerruf': if (e?.pose) {
      e.pose('ruf', 1150); const s = e.grow || 1; later(180, () => { snd(fx, 'roar', 1, m.x, m.z); snd(fx, 'horn', 0.5, m.x, m.z); fx.shakeCam(0.5); mark(fx, 'tatze', m.x, m.z, m.r, { c: '#ffb03a', life: 1.2, spin: 0.25, grow: 0.3, a: 0.5 });
        for (let k = 0; k < 5; k++) later(k * 105, () => { const a = e.yaw3 || 0; hoop(fx, pos(e).add(V(0, 2.4 * s, 0)).add(dir(a, 0.9 * s)), a, { r: 1.2 + k * 0.5, c: '#ff9a3a', core: '#fff0c8', move: 2.6, life: 0.5 }); ring(fx, m.x, m.z, k % 2 ? '#fff0c8' : '#ff9a3a', 0.8, m.r, 0.5); });
        around(fx, m.x, m.z, m.r, (o) => { sign(fx, 'tatze', () => (o.dead ? V(0, -50, 0) : pos(o).add(V(0, headOf(o) + 0.5, 0))), 0.5, { c: '#ff8a2a', life: 0.9, from: 1.9, to: 1 }); }); });
    } return true;
    case 'baerpranke': if (e?.pose) {
      e.pose('pranke', 560); const s = e.grow || 1; snd(fx, 'whoosh', 0.7, m.x, m.z);
      later(110, () => { for (let k = 0; k < 6; k++) later(k * 34, () => { const a = (e.yaw3 || 0) - k / 6 * TAU, p = pos(e).add(dir(a, 2 * s, 1.1 * s)); claws(fx, p, { c: k % 2 ? '#fff0d0' : '#ff9a4a', s: 1.7 * s, rot: k * 0.5 }); }); cut(fx, m.x, H(fx, m.x, m.z) + 1, m.z, { ang: 0.08, len: 7 * s, w: 0.5, c: '#ffb46a', life: 0.35 }); dust(fx, m.x, m.z, { r: m.r * 0.6, n: 14, sp: 6 }); ring(fx, m.x, m.z, '#ff9a4a', 0.6, m.r * s, 0.35); snd(fx, 'slash', 0.7, m.x, m.z); fx.shakeCam(0.35); });
    } return true;
    case 'urbaer': if (e?.pose) {
      e.pose('stampf', 900); e.urUntil = performance.now() + m.ms; snd(fx, 'roar', 1, m.x, m.z);
      beam(fx, m.x, m.z, { c: '#ffc23a', w: 2, life: 0.8 }); tornado(fx, e, { r: 2.6, h: 5, c: '#ffd890', life: 0.9 }); rise(fx, m.x, H(fx, m.x, m.z) + 0.3, m.z, TEX.leaf(), { n: 26, r: 2.4, size: 0.5, vy: 5, spin: 6, delay: 14 }); ['#ff9a2a', '#ffe28a'].forEach((c, i) => helix(fx, ground(fx, m.x, m.z), ground(fx, m.x + 0.01, m.z, 6.5), { r0: 2.4, r1: 0.7, turns: 2.6, w: 0.13 - i * 0.04, c, ms: 420, life: 0.5, phase: i * Math.PI }));
      later(520, () => { snd(fx, 'boom', 1, m.x, m.z); snd(fx, 'quake', 1, m.x, m.z); fx.shakeCam(1.4); fx.flash(m.x, H(fx, m.x, m.z) + 2, m.z, '#ffb84a', 10, 0.5); crack(fx, m.x, m.z, { r: m.r * 0.9, c: '#ffb03a', life: 2.6 }); slabs(fx, m.x, m.z, { n: 15, r: m.r * 0.6, h: 1.3 }); fx.debris(m.x, H(fx, m.x, m.z) + 0.4, m.z, 22, 11); shock(fx, m.x, m.z, '#ffc04a', m.r * 1.1, 4, 80); mark(fx, 'tatze', m.x, m.z, m.r, { c: '#ffb02a', life: 2.4, spin: 0, grow: 0.08 }); const w = wall(1, 1.4, SUN, { rep: [34, 2.2] }); w.position.copy(ground(fx, m.x, m.z)); add(fx, w, 0.6, (k) => { const r = m.r * (0.2 + 0.9 * out3(k * 1.6)); w.scale.set(r, 1.6 * Math.sin(Math.min(1, k * 1.1) * Math.PI) + 0.02, r); melt(w, 0.3 + k * 0.5); }); around(fx, m.x, m.z, m.r, (o) => lift(o, 1.1, 480)); });
    } return true;
  }
  return false;
}
// Knochenpanzer: Rippen schlagen um den Verbündeten zusammen, dann zerfällt er zu Staub
function ribs(fx, e) {
  const g = new THREE.Group(), mat = bone(), big = e.k === 'b' ? 1.6 * (e.grow || 1) : 1, L = [];
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 7), mat, 0, 0, -0.62)); for (let k = 0; k < 6; k++) g.add(mesh(new THREE.SphereGeometry(0.11, 7, 6), mat, 0, -0.75 + k * 0.3, -0.64));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const h = new THREE.Group(), r = 0.68 - Math.abs(i - 2) * 0.07, m = mesh(new THREE.TorusGeometry(r, 0.055, 6, 18, Math.PI * 0.86), mat, 0, 0, r * 0.9); m.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI * 0.5 + 0.12 : Math.PI * 0.5 + 0.3); h.position.set(0, -0.62 + i * 0.32, -0.62); h.add(m); g.add(h); L.push([h, s, i]); }
  snd(fx, 'metal', 0.35, e.rx, e.rz); snd(fx, 'gravel', 0.4, e.rx, e.rz); mark(fx, 'toten', e.rx, e.rz, 1.5 * big, { c: '#f4e6bc', life: 1.4, spin: 1, follow: e });
  let done = false; const life = 1.7;
  add(fx, g, life, (k, dt, d) => {
    const c = out3(Math.max(0, d.t - 0.05) / 0.2); g.visible = !e.dead && k < 0.88; g.position.copy(pos(e)).add(V(0, (e.k === 'b' ? 1.1 * big : 1.25) - (1 - out3(d.t / 0.16)) * 1.5, 0)); g.rotation.y = e.yaw3 ?? e.avYaw ?? e.f ?? 0; g.scale.setScalar(big * (1 + 0.12 * Math.max(0, 1 - Math.abs(d.t - 0.25) * 9)));
    for (const [h, s, i] of L) h.rotation.y = s * (1 - c) * (1.5 + i * 0.05);
    if (!done && k >= 0.88) { done = true; shards(fx, g.position.x, g.position.y, g.position.z, { n: 14, sp: 3, size: 0.1, c: '#fff4d8', e: '#c8b88a', life: 0.7, r: 0.6 * big }); }
  });
}

// ================================================================== Vorrat um die Figur: Felsplatten oder Seelen
let slabGeo = null;
export class Stock {
  constructor(ent) { this.ent = ent; this.g = new THREE.Group(); ent.group.add(this.g); this.L = []; this.t = 0; }
  set(n, rock) {
    if (rock !== this.rock) { for (const o of this.L) this.g.remove(o); this.L = []; this.rock = rock; }
    while (this.L.length < n) this.L.push(this.make());
    this.L.forEach((o, i) => { if (i >= n) o.userData.off = 1; });
    this.n = n;
  }
  make() {
    let o;
    if (this.rock) {
      slabGeo ||= (() => { const g = new THREE.DodecahedronGeometry(0.42, 0).scale(0.95, 1.25, 0.34); g.__keep = true; return g; })();
      const m = new THREE.Mesh(slabGeo, new THREE.MeshLambertMaterial({ color: '#9a7a54', emissive: '#4a3218', emissiveIntensity: 0.5, flatShading: true })), v = mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ color: '#ffb84a' }), 0, 0, 0.13); m.castShadow = true; v.scale.z = 0.5; o = group(m, v);
    } else o = ghost(0.62);
    o.userData = { s: 0.01, a: this.L.length ? this.L.at(-1).userData.a + 0.8 : this.t }; this.g.add(o); return o;
  }
  update(dt) {
    this.t += dt; const n = Math.max(1, this.L.filter((o) => !o.userData.off).length), rock = this.rock; let i = 0;
    this.L = this.L.filter((o) => {
      const u = o.userData; u.s += ((u.off ? 0 : 1) - u.s) * Math.min(1, dt * 9);
      if (u.off && u.s < 0.05) { this.g.remove(o); return false; }
      const want = this.t * (rock ? 1.1 : -1.5) + (i++) / n * TAU; u.a += Math.atan2(Math.sin(want - u.a), Math.cos(want - u.a)) * Math.min(1, dt * 7);
      const r = (rock ? 1.12 : 1.02) + (u.off ? (1 - u.s) * 2.2 : 0), h = rock ? 1.05 + Math.sin(this.t * 1.7 + i) * 0.1 : 1.45 + Math.sin(this.t * 2.6 + i * 1.7) * 0.28;
      o.position.set(Math.sin(u.a) * r, h, Math.cos(u.a) * r); o.rotation.set(rock ? 0.12 : 0, rock ? u.a : u.a - Math.PI / 2, 0); o.scale.setScalar((rock ? 1 : 0.62) * Math.max(0.01, u.s));
      return true;
    });
    this.g.visible = !this.ent.dead;
  }
}
