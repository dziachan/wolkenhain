// Effekte der Zauberer, Bogenschützen und Heiler. Wie beim Nahkampf hat jeder Weg sein eigenes Element:
//   Feuer = Flammen und Sonne · Frost = Kristalle und Schnee · Blitz = violett umrandete Blitze, Gewitterwolken
//   Scharfschütze = goldene Linien, Visier, Falke · Giftjäger = Schlangen, Dornen, Blasen · Pfeilsturm = echte Pfeile, Federn, Wind
//   Lichtrichter = goldene Siegel, Schwerter, Hammer · Lebensquell = Wasser, Lotus, Lebensbaum
// Alle Zeiten richten sich nach hitAt(d) (shared/data/paths.js), Bewegungen dazu in spellmoves.js.
import * as THREE from 'three';
import { hitAt } from '../../shared/data/paths.js';
import { quill, TEX, V, later, snd, add, H, pos, headOf, beam, wings, icon, orbit, rise, feathers, bang, focusLines, crack, dust, alliesNear } from './skillfx.js';
import { X, ring, shock, burst, ribbon, trail, ghosts, spirit, airRing, slabs, tornado, skyBreak, cut, lift, around } from './meleefx.js';
import { arrowModel } from './weapons.js';
import { TAU, rnd, inout, out3, count, toon, FIRE, SUN, WATER, TOXIC, ICE, HOLY, flow, ball, comet, wall, disc, jet, tongue, lum, mesh, glow, group, bits, shards, crystalGeo, iceMat, crystal, zap, cloud, snake, mark, sign, muzzle, chest, flight, spark, line, hoop, helix } from './magickit.js';

const big = (d) => !!d.plus;
const melt = (m, v) => { m.material.uniforms.cut.value = v; };
const dir = (yaw, l = 1, h = 0) => V(Math.sin(yaw) * l, h, Math.cos(yaw) * l);
const ground = (fx, x, z, h = 0) => V(x, H(fx, x, z) + h, z);
const fly = (d, src, dst) => Math.max(120, Math.hypot(dst.rx - src.rx, dst.rz - src.rz) / 22 * 1000);
const flash = (fx, me, c, a = 0.22, ms = 260) => { if (me) fx.screenFlash(c, a, ms); };

// ================================================================== Feuer
function fireball(s) { return group(comet(0.42 * s, 1.5 * s, FIRE), ball(0.27 * s, SUN, { rep: [5, 3] }), glow('#ffb04a', 2.6 * s)); }
// runde Explosion: Feuerkugel bläht sich auf, zerreißt in Fetzen, Rauch darüber
function blast(fx, x, z, r, { h = 0.5, smoke = true, pal = FIRE } = {}) {
  const y = H(fx, x, z) + h, puffs = [[0, 0, 0, 0.8, 0], ...Array.from({ length: count(fx, 6) }, (_, i) => { const a = i * 1.05 + rnd(0.3); return [Math.cos(a) * 0.62, 0.1 + (i % 2) * 0.5, Math.sin(a) * 0.62, 0.42 + Math.random() * 0.16, 30 + i * 22]; })];
  for (const [px, py, pz, s, ms] of puffs) later(ms, () => { const b = ball(1, pal, { rep: [9, 6], cut: 0.05, puff: 0.16 }); add(fx, b, 0.5, (k) => { const q = out3(k * 2.2); b.position.set(x + px * r * q, y + py * r * q + k * 0.5, z + pz * r * q); b.scale.setScalar(r * s * (0.3 + 0.7 * q)); melt(b, 0.03 + Math.max(0, k - 0.25) * 1.25); }); });
  if (smoke) for (let i = 0; i < count(fx, 5); i++) { const a = i * 1.3; fx.particle({ map: TEX.smoke(), x: x + Math.cos(a) * r * 0.5, y: y + 0.5, z: z + Math.sin(a) * r * 0.5, vy: 1.8, s: r * 0.7, s1: r * 1.3, life: 0.9, normal: true, a: 0.6 }); }
  bits(fx, new THREE.DodecahedronGeometry(1, 0), lum('#ff8a2a', 0.8), count(fx, 8 + r * 3), { life: 0.8, g: 13, spawn: () => { const a = Math.random() * TAU, v = r * (1 + Math.random() * 1.6); return { p: V(x, y, z), v: V(Math.cos(a) * v, 3 + Math.random() * 5, Math.sin(a) * v), s: 0.05 + Math.random() * 0.1 }; } });
  fx.flash(x, y + 1, z, '#ff8a2a', 3 + r, 0.3); fx.scorch(x, z, r * 0.7, '#1a0a04', 2.4); ring(fx, x, z, '#ff9a3a', 0.4, r * 1.15, 0.35);
}
// Feuersäule
function pillar(fx, x, z, r, h, { life = 0.8, pal = FIRE } = {}) {
  const y = H(fx, x, z), a = wall(r, h, pal, { foot: 1.25 }), b = wall(r * 0.62, h * 1.15, SUN, { foot: 1.3 }), g = group(a, b);
  g.position.set(x, y, z);
  add(fx, g, life, (k) => { g.scale.set(0.5 + 0.5 * out3(k * 4), out3(k * 3.4), 0.5 + 0.5 * out3(k * 4)); melt(a, 0.28 + Math.max(0, k - 0.4) * 1.5); melt(b, 0.32 + Math.max(0, k - 0.3) * 1.5); });
}
function licks(fx, x, z, r, n, { h = 1.2, life = 0.5, pal = FIRE, gap = 12 } = {}) {   // Flammenzungen am Boden
  n = count(fx, n);
  for (let i = 0; i < n; i++) later(i * gap, () => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, m = tongue(0.26 * h, h * (0.7 + Math.random() * 0.6), pal); m.position.copy(ground(fx, px, pz)); add(fx, m, life, (k) => { m.scale.set(1, inout(k, 0.2, 0.6), 1); melt(m, 0.2 + k * 0.4); }); });
}
function sun(r) {
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star4(), color: '#ffc04a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(r * 6);
  return group(ball(r, SUN, { rep: [9, 6], vel: [0.5, 0.3], cut: 0.02, puff: 0.04 }), ball(r * 1.2, FIRE, { rep: [10, 7], vel: [-0.6, -0.5], cut: 0.58, shade: 0 }), halo);
}
// ================================================================== Frost
const SNOW = ['#7fa6dc', '#c4dcf6', '#ffffff'];
function lance(s) {
  const mat = iceMat(), g = new THREE.Group(), put = (w, h, x, y, z, rx = Math.PI / 2, rz = 0) => { const m = new THREE.Mesh(crystalGeo(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); };
  put(0.17 * s, 1.5 * s, 0, 0, -0.35 * s); put(0.15 * s, 0.6 * s, 0, 0, -0.3 * s, -Math.PI / 2);
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4; put(0.07 * s, 0.55 * s, Math.cos(a) * 0.2 * s, Math.sin(a) * 0.2 * s, -0.4 * s, Math.PI / 2, 0); }
  g.add(glow('#9fdcff', 1.6 * s));
  return g;
}
const snow = (fx, x, y, z, n, r, vy = 1.6) => rise(fx, x, y, z, TEX.snow(), { n, r, size: 0.42, vy, normal: true, spin: 3, delay: 8, spread: 0.6 });
const mist = (fx, x, z, r, life = 0.6, h = 0.9) => { const m = wall(1, 1, ICE, { rep: [16, 2] }); m.position.copy(ground(fx, x, z)); add(fx, m, life, (k) => { const s = r * out3(k * 1.5); m.scale.set(s, h * (1.2 - k), s); melt(m, 0.25 + k * 0.75); }); };
// ================================================================== Blitz
const VIO = '#8a4cff', YEL = '#ffee5a';
function strike(fx, x, z, { w = 0.13, h = 13, life = 0.34, size = 1, arcs = 4, from = null } = {}) {
  const g = ground(fx, x, z, 0.1), top = from || V(x + rnd(2.5), g.y + h, z + rnd(2.5));
  zap(fx, top, g, { w, life, seg: 11, jag: 1, flicks: 4, forks: 3 });
  mark(fx, 'blitz', x, z, 1.1 * size, { c: '#d8b8ff', life: 0.55, spin: 5, grow: 0.05 });
  fx.scorch(x, z, 0.8 * size, '#1a1030', 1.6); fx.flash(x, g.y + 1, z, '#c8a0ff', 2 + size * 2, 0.22);
  fx.sparks(x, g.y + 0.4, z, YEL, count(fx, 6 + size * 4), 6 + size * 2);
  for (let k = 0; k < arcs; k++) { const a = k / arcs * TAU + rnd(0.5), r = (0.9 + Math.random() * 0.6) * size; zap(fx, g, ground(fx, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.12), { w: 0.045 * Math.sqrt(size), seg: 5, jag: 0.35, forks: 0, life: 0.25 }); }
}
// Blitze kriechen über eine Figur
const crawl = (fx, e, n = 5, ms = 420) => { for (let k = 0; k < count(fx, n); k++) later(k * ms / n, () => { if (e.dead) return; const p = pos(e), h = headOf(e), a = Math.random() * TAU, r = 0.35 + h * 0.14; zap(fx, p.clone().add(V(Math.cos(a) * r, h * (0.2 + Math.random() * 0.6), Math.sin(a) * r)), p.clone().add(V(Math.cos(a + 2) * r, h * (0.2 + Math.random() * 0.6), Math.sin(a + 2) * r)), { w: 0.035, seg: 5, jag: 0.4, forks: 0, life: 0.16, flicks: 2 }); }); };
// ================================================================== Bogen
const tracer = (fx, obj, c, w = 0.24, life = 0.6, keep = 0.12) => ribbon(fx, () => (obj.parent && obj.visible ? [obj.position.clone().add(V(0, w, 0)), obj.position.clone().add(V(0, -w, 0))] : null), { life, keep, c, core: '#ffffff' });
function shoot(fx, from, to, ms, { c = '#ffb81a', s = 1.5, w = 0.24, spin = 14, onHit, ...o } = {}) { const a = flight(fx, from, to, group(arrowModel(c, s)), ms, { spin, onHit, ...o }); tracer(fx, a, c, w, ms / 1000 + 0.1); return a; }
// Pfeile fallen vom Himmel und bleiben stecken
function arrowRain(fx, x, z, r, n, { ms = 260, stay = 1.3, c = '#ffd27a', s = 1.7, slant = 3 } = {}) {
  n = count(fx, n);
  const geo = new THREE.CylinderGeometry(0.022, 0.022, 0.8, 5).rotateX(Math.PI / 2), tip = new THREE.ConeGeometry(0.06, 0.18, 4).rotateX(Math.PI / 2).translate(0, 0, 0.46), fl = new THREE.BoxGeometry(0.02, 0.15, 0.22).translate(0, 0, -0.32), fl2 = new THREE.BoxGeometry(0.15, 0.02, 0.22).translate(0, 0, -0.32);
  const L = [...Array(n)].map(() => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, f = H(fx, px, pz); return { f, x: px, z: pz, w: Math.random() * ms / 1000, s: s * (0.9 + Math.random() * 0.3) }; });
  const spawn = (i) => { const b = L[i], v = V(-slant, -30, rnd(1)); return { p: V(b.x + slant * 0.3, b.f + 9, b.z), v, s: b.s, w: b.w, floor: b.f + 0.1 * b.s, q: new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), v.clone().normalize()) }; };
  for (const [g, m] of [[new THREE.CylinderGeometry(0.045, 0.004, 1, 5, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1), null], [geo, lum('#a8763c', 0.2)], [tip, lum('#fff2c8', 0.5)], [fl, lum(c, 0.6)], [fl2, lum(c, 0.6)]]) if (!m) bits(fx, g.scale(1, 1, 2.2), new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0.8, depthWrite: false }), n, { life: ms / 1000 + 0.3, g: 0, spin: 0, spawn: (i) => ({ ...spawn(i), floor: -99 }) }); else bits(fx, g, m, n, { life: stay + ms / 1000 + 0.3, g: 0, dir: false, spin: 0, stick: true, fade: 0.15, spawn });
  L.slice(0, Math.ceil(n * 0.6)).forEach((b) => later(b.w * 1000 + 290, () => { ring(fx, b.x, b.z, c, 0.1, 0.55, 0.2); dust(fx, b.x, b.z, { r: 0.2, n: 5, sp: 1.6, size: 0.4, life: 0.4 }); }));
}
function falcon(c = '#ffc23a') {
  const m = lum(c, 0.45), w = lum('#fff0b8', 0.5, { side: THREE.DoubleSide }), body = mesh(new THREE.SphereGeometry(0.17, 10, 8), m); body.scale.set(0.9, 0.85, 2.1);
  const head = mesh(new THREE.SphereGeometry(0.13, 10, 8), w, 0, 0.07, 0.38), beak = mesh(new THREE.ConeGeometry(0.05, 0.16, 6), lum('#ff9a1a', 0.4), 0, 0.05, 0.54, Math.PI / 2), tail = mesh(new THREE.ConeGeometry(0.2, 0.5, 4), m, 0, 0, -0.5, Math.PI / 2); tail.scale.y = 1; tail.scale.z = 0.25;
  const deep = lum('#e8901a', 0.4, { side: THREE.DoubleSide }), wg = [1, -1].map((s) => {   // Schwingen aus einzelnen Federn, liegen waagrecht
    const g = new THREE.Group();
    for (const [n, l, y, mt] of [[8, 0.95, 0, w], [6, 0.55, 0.02, deep]]) for (let k = 0; k < n; k++) { const u = k / (n - 1), q = new THREE.Mesh(quill(), mt), h = new THREE.Group(); q.rotation.x = Math.PI / 2; q.scale.set(l * 1.1, l * (0.55 + u * 0.55), l); h.add(q); h.rotation.y = s * (Math.PI - 0.15 - u * 1.75); h.position.set(s * (0.1 + u * 0.55), y, 0.22 * Math.sin(u * 2.2)); g.add(h); }
    return g;
  });
  const g = group(body, head, beak, tail, ...wg); g.userData.flap = (t, a = 0.7) => wg.forEach((q, i) => { q.rotation.z = (i ? -1 : 1) * Math.sin(t * 17) * a; });
  return g;
}
// Dornenranke wächst aus dem Boden und krümmt sich
function vine(fx, x, z, a, { r = 2, h = 2.4, inn = 0.4, w = 0.11, life = 1.5, delay = 0, c = '#4f8a2a' } = {}) {
  later(delay, () => {
    const p = (d, y) => ground(fx, x + Math.cos(a) * d, z + Math.sin(a) * d, y), curve = new THREE.CatmullRomCurve3([p(r, -0.3), p(r * 1.18, h * 0.4), p(r * 0.95, h * 0.85), p(r * 0.45, h), p(inn, h * 0.72)]), N = 22, geo = new THREE.TubeGeometry(curve, N, w, 6), m = new THREE.Mesh(geo, lum(c, 0.25)), g = group(m), full = geo.index.count;
    const pa = geo.attributes.position, v = V(); for (let i = 0; i <= N; i++) { const o = curve.getPointAt(i / N), k = 1.25 - i / N; for (let j = 0; j <= 6; j++) { const q = i * 7 + j; v.fromBufferAttribute(pa, q).sub(o).multiplyScalar(k).add(o); pa.setXYZ(q, v.x, v.y, v.z); } }
    const th = [], cone = new THREE.ConeGeometry(0.07, 0.34, 5), tm = lum('#e6d08a', 0.3); for (let i = 3; i < N; i += 2) { const t = new THREE.Mesh(cone, tm); t.position.copy(curve.getPointAt(i / N)); t.quaternion.setFromUnitVectors(V(0, 1, 0), V(rnd(), rnd() + 0.3, rnd()).normalize()); t.userData.u = i / N; th.push(t); g.add(t); }
    add(fx, g, life, (k, dt, d) => { const u = Math.min(1, d.t / 0.16) * (k > 0.8 ? (1 - k) / 0.2 : 1); geo.setDrawRange(0, Math.floor(full * u / 6) * 6); th.forEach((t) => t.scale.setScalar(u > t.userData.u ? 1 : 0.001)); });
  });
}
// Giftspritzer: glänzende Blase platzt, Tropfen und Lache bleiben
function splat(fx, x, y, z, r, { n = 14 } = {}) {
  const b = ball(1, TOXIC, { rep: [7, 5], cut: 0.05, puff: 0.12 });
  add(fx, b, 0.36, (k) => { b.position.set(x, y, z); b.scale.set(r * (0.4 + out3(k * 2)), r * (0.4 + out3(k * 2)) * (1 - k * 0.5), r * (0.4 + out3(k * 2))); melt(b, 0.05 + k * 0.9); });
  bits(fx, new THREE.SphereGeometry(1, 7, 6), lum('#8fe83a', 0.45), count(fx, n), { life: 0.8, g: 14, spawn: () => { const a = Math.random() * TAU, v = 2 + Math.random() * r * 3; return { p: V(x, y, z), v: V(Math.cos(a) * v, 2 + Math.random() * 4, Math.sin(a) * v), s: 0.05 + Math.random() * 0.09 }; } });
  const p = disc(1, TOXIC, { rep: [7, 2], cut: 0.25, fade: [0.5, 0, 0] }); p.position.copy(ground(fx, x, z, 0.07)); add(fx, p, 1.2, (k) => { p.scale.setScalar(r * 0.95 * out3(k * 5)); melt(p, 0.25 + Math.max(0, k - 0.4) * 1.6); });
}
const skull = (fx, p, r, life = 0.8) => sign(fx, 'gift', p, r, { c: '#7a34cc', life, from: 0.4, to: 1.1, rise: 1.4 });
// ================================================================== Licht
const gold = () => lum('#ffd24a', 0.55), white = () => lum('#fff8dc', 0.75);
function sword(s) {   // Klinge zeigt nach unten (−Y), Spitze im Ursprung
  const blade = mesh(new THREE.LatheGeometry([[0.001, 0], [0.2, 0.42], [0.17, 2.5], [0.001, 2.6]].map(([a, b]) => new THREE.Vector2(a, b)), 4), white()); blade.scale.z = 0.35;
  const g = group(blade, mesh(new THREE.BoxGeometry(1, 0.13, 0.2), gold(), 0, 2.6), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), gold(), 0, 2.95), mesh(new THREE.OctahedronGeometry(0.14), gold(), 0, 3.3));
  for (const q of [-1, 1]) g.add(mesh(new THREE.OctahedronGeometry(0.12), gold(), q * 0.52, 2.6));
  g.scale.setScalar(s); return g;
}
function dropSword(fx, x, z, s, { ms = 160, stay = 1, h = 9, delay = 0, yaw = 0, onHit } = {}) {
  later(delay, () => { const g = sword(s), y = H(fx, x, z); g.rotation.y = yaw; let hit = false; add(fx, g, ms / 1000 + stay, (k, dt, d) => { const u = Math.min(1, d.t * 1000 / ms), t = d.t - ms / 1000; g.position.set(x, y - 0.35 * s + h * (1 - u) ** 1.2, z); if (u >= 1 && !hit) { hit = true; onHit?.(y); } if (t > stay - 0.25) { const o = Math.max(0.001, (stay - t) / 0.25); g.scale.set(s * o, s, s * o); } }); });
}
function hammer(s) {
  const head = mesh(new THREE.BoxGeometry(1.1, 1.1, 1.9), white()), g = group(head, mesh(new THREE.CylinderGeometry(0.13, 0.15, 3, 10), gold(), 0, -2));
  for (const q of [-0.95, 0.95]) g.add(mesh(new THREE.BoxGeometry(1.32, 1.32, 0.24), gold(), 0, 0, q));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.22, 1.2), gold()), mesh(new THREE.OctahedronGeometry(0.34), lum('#ff9a2a', 0.7), 0.56, 0, 0), mesh(new THREE.OctahedronGeometry(0.34), lum('#ff9a2a', 0.7), -0.56, 0, 0), mesh(new THREE.OctahedronGeometry(0.24), gold(), 0, -3.5), glow('#ffd860', 5));
  g.scale.setScalar(s); return g;
}
const motes = (fx, x, y, z, n, r, c = '#ffe07a') => rise(fx, x, y, z, TEX.star4(), { n, r, size: 0.45, vy: 1.8, life: 0.9, c, delay: 14, normal: false });
// ================================================================== Wasser und Leben
let petalGeo = null;
function petals() { if (!petalGeo) { petalGeo = new THREE.SphereGeometry(1, 10, 8).scale(0.3, 0.62, 0.09).translate(0, 0.6, 0); const p = petalGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + 0.28 * y * y - 0.1); p.setX(i, p.getX(i) * (y > 0.6 ? 1.35 - (y - 0.6) * 1.1 : 1)); } petalGeo.computeVertexNormals(); } return petalGeo; }
// Lotus: Blütenblätter klappen auf
function lotus(fx, at, r, { life = 1.4, c = '#ffb8dc', c2 = '#fff0f8', delay = 0, open = 0.3, spin = 0.3 } = {}) {
  later(delay, () => {
    const g = new THREE.Group(), L = [];
    for (const [n, s, tilt, col] of [[8, 1, 1.25, c], [7, 0.8, 0.85, c2], [5, 0.55, 0.45, c]]) for (let k = 0; k < n; k++) { const h = new THREE.Group(), m = new THREE.Mesh(petals().clone(), lum(col, 0.4)); m.scale.setScalar(s); m.rotation.x = 0.1; h.add(m); h.rotation.order = 'YXZ'; h.rotation.y = k / n * TAU + tilt; g.add(h); L.push([h, tilt]); }
    g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), lum('#ffe05a', 0.7), 0, 0.12));
    add(fx, g, life, (k, dt, d) => { const p = at.rx !== undefined ? pos(at) : at; g.position.set(p.x, p.y + 0.06, p.z); const o = out3(d.t / open); for (const [h, t] of L) h.rotation.x = 0.08 + t * o; g.rotation.y = d.t * spin; g.scale.setScalar(r * Math.max(0.001, out3(d.t / open * 1.3) * Math.min(1, (1 - k) * life / 0.3))); });
  });
}
const drops = (fx, x, y, z, n, sp = 4, up = 5, c = '#9ff0ee') => bits(fx, new THREE.SphereGeometry(1, 7, 6).scale(0.8, 1.2, 0.8), lum(c, 0.5), count(fx, n), { life: 0.9, g: 13, spawn: () => { const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.8); return { p: V(x, y, z), v: V(Math.cos(a) * v, up * (0.5 + Math.random() * 0.6), Math.sin(a) * v), s: 0.05 + Math.random() * 0.08 }; } });
function wave(fx, x, z, r, { ms = 560, h = 1.1, delay = 0 } = {}) {
  later(delay, () => { const P = [[0.62, 0], [0.74, 0.55], [0.86, 0.95], [0.97, 1], [1.02, 0.72], [0.96, 0.62], [0.98, 0.3], [1, 0]].map(([a, b]) => new THREE.Vector2(a, b)), m = flow(new THREE.LatheGeometry(P, 56), toon(WATER, { rep: [26, 3], vel: [0.4, 1.6], cut: 0.12 })); m.position.copy(ground(fx, x, z)); add(fx, m, ms / 1000, (k) => { const s = 0.5 + (r - 0.5) * (1 - (1 - k) ** 1.7); m.scale.set(s, h * Math.min(1, k * 6) * (1 - k * 0.55), s); melt(m, 0.1 + Math.max(0, k - 0.6) * 1.8); }); });
}
function heal(fx, a, { c = '#7dffa0', n = 6 } = {}) { rise(fx, a.rx, (a.ry || 0) + 0.3, a.rz, TEX.plus(), { n, r: 0.7, size: 0.42, vy: 2.1 }); rise(fx, a.rx, (a.ry || 0) + 0.3, a.rz, TEX.leaf(), { n, r: 0.8, size: 0.32, vy: 1.6, spin: 4 }); ring(fx, a.rx, a.rz, c, 0.3, 1.3, 0.45); }
function stream(fx, from, to, { ms = 260, r = 0.45, pal = ['#1f9ed0', '#5fe8d8', '#eafffb'], life = 0.42 } = {}) {
  const a = from(), b = to(), L = a.distanceTo(b);
  pal.forEach((c, i) => helix(fx, a, b, { r0: 0.05, r1: r, belly: true, turns: Math.max(1.5, L / 2.8), w: 0.085 - i * 0.012, c, ms, life, phase: i * TAU / pal.length }));
  for (let k = 0; k < count(fx, 7); k++) later(k * ms / 7, () => { const p = a.clone().lerp(b, k / 7); drops(fx, p.x, p.y, p.z, 2, 1.2, 1.5); });
}
function lifeTree(fx, x, z, { life = 2.3, r = 2.6 } = {}) {
  const y = H(fx, x, z), g = new THREE.Group(), bark = lum('#c89a5c', 0.3), trunk = new THREE.Group();
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, pts = [V(Math.cos(a) * 0.95, -0.1, Math.sin(a) * 0.95), V(Math.cos(a + 0.8) * 0.34, 0.9, Math.sin(a + 0.8) * 0.34), V(Math.cos(a + 1.8) * 0.3, 2.3, Math.sin(a + 1.8) * 0.3), V(Math.cos(a + 2.6) * 1.0, 3.6, Math.sin(a + 2.6) * 1.0)]; trunk.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.16, 7), bark)); }
  g.add(trunk); g.position.set(x, y, z);
  add(fx, g, life, (k, dt, d) => { const o = out3(d.t / 0.45), e = Math.min(1, (1 - k) * life / 0.4); g.scale.set(0.4 + 0.6 * o, Math.max(0.01, o) * e, 0.4 + 0.6 * o); g.rotation.y = d.t * 0.25; });
  later(220, () => { for (const [c, h, n, s] of [[['#3f9a58', '#7fdc82', '#d4ffb8'], 3.9, 16, 1.25], [['#d8709c', '#ffaed2', '#ffeaf4'], 4.7, 8, 0.8]]) cloud(fx, V(x, y + h, z), { n, r: r * (h > 4.5 ? 0.7 : 0.95), h: 1.2, pal: c, life: life - 0.3, size: s, dome: true, drift: 0.3 }); });
}

// ================================================================== während der Zauberzeit
export function chargeVfx(fx, d, src, dst, x, z, ms) {
  const key = (src.charging = {}), T = ms / 1000, on = () => src.charging === key && !src.dead, tip = (p = 'w') => muzzle(src, p);
  const held = (obj, place) => { fx.scene.add(obj); add(fx, obj, T + 0.12, (k, dt, D) => { obj.visible = on(); if (obj.visible && k < 1) place(Math.min(1, D.t / T), dt, D.t); }); };
  const pull = (n, c, part, r = 1.3) => { for (let i = 0; i < count(fx, n); i++) later(i * ms / n, () => { if (!on()) return; const p = tip(part), a = Math.random() * TAU, h = rnd(1); fx.particle({ c, x: p.x + Math.cos(a) * r, y: p.y + h, z: p.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 3.4, vy: -h * 3.4, vz: -Math.sin(a) * r * 3.4, s: 0.5, s1: 0.1, life: 0.28 }); }); };
  switch (d.id) {
    case 'feuer1': { const b = fireball(1); held(b, (u, dt, t) => { b.position.copy(tip()); b.scale.setScalar(0.25 + 0.9 * u); b.rotation.set(-Math.PI / 2, 0, t * 5); }); pull(16, '#ff9a3a'); break; }
    case 'feuer3': {   // Meteor: Siegel am Ziel, Brocken sammelt sich am Himmel
      mark(fx, 'sonne', x, z, d.radius || 4.2, { c: '#ff6a2a', life: T + 0.7, spin: 0.8 }); pull(12, '#ff7a2a', 'lh');
      const r = group(ball(0.5, FIRE), glow('#ff8a2a', 3)); held(r, (u) => { r.position.copy(tip()).add(V(0, 0.4 + u * 0.6, 0)); r.scale.setScalar(0.2 + u); }); break;
    }
    case 'feuer5': { const s = sun(1); mark(fx, 'sonne', x, z, d.radius || 6.5, { c: '#ff8a1a', life: T + 0.8, spin: 0.5, grow: 0.6 }); held(s, (u, dt, t) => { s.position.copy(pos(src)).add(V(0, 0.5 + 3.4 * out3(u * 1.2), 0)); s.scale.setScalar(0.15 + 1.05 * u); s.rotation.y = t; }); for (let k = 0; k < 5; k++) later(k * ms / 5, () => { if (on()) { licks(fx, src.rx, src.rz, 1.4, 4); spark(fx, pos(src).add(V(0, 3.8, 0)), '#ffd060', 3, 0.4); } }); break; }
    case 'frost1': { const l = lance(1), f = () => src.f || 0; held(l, (u, dt, t) => { const y = f(); l.position.copy(tip('lh')).add(V(0, 0.32, 0)); l.rotation.set(0, y, t * 3); l.scale.setScalar(0.2 + 0.8 * out3(u)); }); pull(12, '#bfeaff', 'lh', 1); later(80, () => on() && snow(fx, src.rx, (src.ry || 0) + 0.4, src.rz, 6, 1)); break; }
    case 'scharf1': for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 36), new THREE.MeshBasicMaterial({ color: k === 1 ? '#ffffff' : '#ffc83a', transparent: true, side: THREE.DoubleSide, depthWrite: false })); held(m, (u, dt, t) => { const y = src.f || 0; m.position.copy(tip()).add(dir(y, 0.5 + k * 0.55 * (1.3 - u * 0.5))); m.rotation.set(0, y, t * (k % 2 ? -4 : 4)); m.scale.setScalar((0.42 - k * 0.1) * (1.9 - 0.9 * out3(u))); m.material.opacity = u; }); } break;
    case 'scharf4': {   // Ziellaser und Visier auf dem Kopf
      if (!dst) break; const at = () => pos(dst).add(V(0, headOf(dst) * 0.85, 0));
      line(fx, tip(), at(), { c: '#ff2a3a', w: 0.018, life: T + 0.1, live: () => on() && !dst.dead && [tip(), at()] });
      for (let k = 0; k < 3; k++) later(k * ms / 3, () => { if (on()) sign(fx, 'ziel', at, 1.15 - k * 0.22, { c: k === 2 ? '#ff2a3a' : '#ffcf4a', life: T / 3 + 0.1, from: 1.7, to: 0.9, spin: k % 2 ? -2 : 2 }); }); break;
    }
    case 'richter1': { const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 32), gold()); held(h, (u, dt, t) => { h.position.copy(pos(src)).add(V(0, 2.75 + Math.sin(t * 6) * 0.04, 0)); h.rotation.x = Math.PI / 2; h.scale.setScalar(0.3 + 0.7 * out3(u * 1.5)); }); mark(fx, 'licht', src.rx, src.rz, 1.3, { c: '#ffd45a', life: T + 0.2, spin: 1.4 }); motes(fx, src.rx, (src.ry || 0) + 0.2, src.rz, 9, 0.9); break; }
  }
}

// ================================================================== Auslösen
export function magicVfx(fx, d, src, dst, x, z, { me, yaw }) {
  const T = hitAt(d), y0 = src.ry || 0, R = d.radius || 3, c = d.icon.c, tip = (p = 'w') => muzzle(src, p), ty = H(fx, x, z), s0 = pos(src);
  const G = (px, pz, h = 0) => ground(fx, px, pz, h), alive = (f) => () => { if (!src.dead) f(); }, on = (ms, f) => later(ms, alive(f));
  src.charging = 0;
  if (d.ult) { fx.shout(src, d.name + '!', 'multi'); if (me) fx.game.sound.play('power', 0.5); }
  if (d.proj && dst && !d.ult) for (let k = 0; k < (d.hits || 1); k++) on(T + k * (d.hitMs || 130), () => launch(fx, d, src, dst, k));
  switch (d.id) {
    // ---------------------------------------------------------------- Feuer
    case 'feuer1': trail(fx, src, 'w', { from: 20, to: T + 120, w: 0.4, c: '#ff6a1a', core: '#ffe28a' }); break;
    case 'feuer2': {   // Flammenstrahl aus dem Stab, folgt der Figur
      const L = (d.waves || 6) * (d.waveMs || 240) / 1000, w = Math.tan(Math.min(1, d.arc)) * d.range * 0.62;
      on(T - 60, () => {
        const a = jet(0.12, w, d.range, FIRE, { cut: 0.24 }), b = jet(0.09, w * 0.66, d.range * 0.9, ['#e8480c', '#ff9a24', '#ffe07a']), e = jet(0.05, w * 0.3, d.range * 0.6, SUN, { cut: 0.3 }), g = group(a, b, e, glow('#ffb04a', 1.8));
        let next = 0;
        add(fx, g, L + 0.2, (k, dt, D) => {
          g.visible = !src.dead; if (k >= 1 || src.dead) return;
          const y = src.avYaw ?? src.f ?? yaw, i = inout(k, 0.1, 0.14), p = tip(); g.position.copy(p); g.rotation.set(0.07, y + Math.sin(D.t * 7) * 0.05, 0, 'YXZ'); g.scale.set(0.4 + 0.6 * i, 0.4 + 0.6 * i, i);
          [a, b, e].forEach((m, n) => melt(m, 0.3 + n * 0.02 + (1 - i) * 0.7));
          if (D.t > next) { next = D.t + 0.09 / fx.q; const l = d.range * (0.45 + Math.random() * 0.5), q = y + rnd(d.arc * 0.8), px = src.rx + Math.sin(q) * l, pz = src.rz + Math.cos(q) * l; licks(fx, px, pz, 0.3, 1, { h: 0.9 + Math.random() * 0.5 }); fx.particle({ map: TEX.smoke(), x: px, y: G(px, pz).y + 1.2, z: pz, vx: Math.sin(q) * 2, vz: Math.cos(q) * 2, vy: 1.6, s: 1, s1: 2, life: 0.7, normal: true, a: 0.45 }); if (Math.random() < 0.3) fx.scorch(px, pz, 0.8, '#1a0a04', 1.8); }
        });
        if (me) fx.shakeCam(0.18);
      });
      break;
    }
    case 'feuer3':
      if (d.look === 'meteor') {
        const far = V(-7, 17, -5), rock = group(mesh(new THREE.DodecahedronGeometry(1.15, 1), new THREE.MeshLambertMaterial({ color: '#4a2418', emissive: '#c83a08', emissiveIntensity: 0.55, flatShading: true })), ball(1.24, FIRE, { rep: [8, 5], cut: 0.62 }), comet(1.45, 6, FIRE, { cut: 0.42 }), glow('#ff9a3a', 7));
        flight(fx, V(x + far.x, ty + far.y, z + far.z), V(x, ty + 0.4, z), rock, T, { ease: (u) => u * u * 0.45 + u * 0.55, tick: (p) => { fx.particle({ map: TEX.smoke(), x: p.x, y: p.y, z: p.z, s: 1.6, s1: 3, life: 0.8, normal: true, a: 0.5 }); } });
        later(T, () => { snd(fx, 'boom', 1, x, z); blast(fx, x, z, R * 0.8); slabs(fx, x, z, { n: 11, r: R * 0.62, h: 1.1, life: 1.8, c: '#5a3a28' }); crack(fx, x, z, { r: R * 0.85, c: '#ff7a1a', life: 2.4 }); pillar(fx, x, z, R * 0.4, 5.5); fx.debris(x, ty + 0.4, z, 18, 10); shock(fx, x, z, '#ff9a3a', R, 3, 70); fx.shakeCam(1); around(fx, x, z, R, (e) => lift(e, 1.1, 480)); });
        break;
      }
      trail(fx, src, 'w', { from: 60, to: T + 60, w: 0.5, c: '#ff6a1a', core: '#ffe28a' });
      for (let k = 0; k < 9; k++) on(T * 0.42 + k * T * 0.06, () => { const u = (k + 1) / 9; licks(fx, src.rx + (x - src.rx) * u, src.rz + (z - src.rz) * u, 0.35, 3, { h: 1 + u * 0.7, gap: 0 }); });
      later(T, () => { const m = wall(1, 2.4, FIRE, { rep: [30, 2.4] }); m.position.copy(G(x, z)); add(fx, m, 0.7, (k) => { const s = R * (0.25 + 0.75 * out3(k * 2)); m.scale.set(s, Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.1 + 0.05, s); }); licks(fx, x, z, R * 0.8, 9, { h: 1.8, gap: 25 }); fx.flash(x, ty + 1, z, '#ff8a2a', 6, 0.35); fx.scorch(x, z, R * 0.9, '#1a0a04', 6); fx.shakeCam(0.35); });
      break;
    case 'feuer4':
      on(T, () => { const p = tip('lh'); fx.particle({ map: TEX.star4(), x: p.x, y: p.y + 0.15, z: p.z, s: 0.5, s1: 3.2, life: 0.22, tint: '#fff2b0' }); fx.sparks(p.x, p.y, p.z, '#ffd060', 12, 5); mark(fx, 'sonne', src.rx, src.rz, 1.5, { c: '#ffb02a', life: 0.7, spin: 3 }); ring(fx, src.rx, src.rz, '#ffcf4a', 0.6, d.range, 0.34); });
      break;
    case 'feuer5': {   // die Sonne vom Himmel werfen
      let last = 0; const s = sun(1.15), from = s0.clone().add(V(0, 4.1, 0));
      flight(fx, from, V(x, ty + 1, z), s, T, { path: (u, g) => { const p = from.clone().lerp(g, u * u); p.y = from.y + 6.5 * Math.sin(Math.min(1, u * 1.35) * Math.PI / 2) * (1 - u ** 4) + (g.y - from.y) * u ** 4; s.scale.setScalar(1 + u * 1.3); return p; }, tick: (p) => { const now = performance.now(); if (now - last < 42) return; last = now; const b = ball(1, FIRE, { rep: [6, 4], puff: 0.14 }), r = 0.9 + Math.random() * 0.5; b.position.copy(p).add(V(rnd(0.5), rnd(0.5), rnd(0.5))); add(fx, b, 0.5, (k) => { b.scale.setScalar(r * (1 - k * 0.45)); melt(b, 0.05 + k * 0.95); }); } });
      later(T, () => {
        snd(fx, 'boom', 1, x, z); flash(fx, me, '#ffd070', 0.4, 420); const dome = ball(1, ['#d8380a', '#ff8a1c', '#ffd85a'], { rep: [12, 7], cut: 0.04, puff: 0.1 }), rim = wall(1, 1, FIRE, { rep: [40, 2.4] });
        dome.position.copy(G(x, z)); rim.position.copy(G(x, z));
        add(fx, dome, 0.95, (k) => { dome.scale.setScalar(R * 0.82 * out3(k * 2.6)); melt(dome, 0.03 + Math.max(0, k - 0.28) * 1.4); });
        add(fx, rim, 1.1, (k) => { const q = R * (0.3 + 0.95 * out3(k * 1.5)); rim.scale.set(q, 4.2 * inout(k, 0.12, 0.85), q); melt(rim, 0.28 + Math.max(0, k - 0.5) * 1.2); });
        later(120, () => pillar(fx, x, z, 1.7, 13, { life: 1, pal: SUN })); ['#ff5a14', '#ffd45a'].forEach((c, i) => helix(fx, V(x, ty, z), V(x + 0.01, ty + 9, z), { r0: 3, r1: 3 * 0.55, turns: 2.4, w: 0.13 - i * 0.04, c, ms: 320, life: 0.6, phase: i * 3.14 }));
        crack(fx, x, z, { r: R * 0.95, c: '#ff8a1a', life: 3 }); fx.scorch(x, z, R * 0.95, '#1a0a04', 5); slabs(fx, x, z, { n: 14, r: R * 0.75, h: 1, c: '#5a3a28', life: 1.6 }); shock(fx, x, z, '#ffc04a', R * 1.2, 4, 80); fx.debris(x, ty + 0.5, z, 26, 12);
        for (let k = 0; k < 5; k++) later(200 + k * 110, () => licks(fx, x, z, R * 0.9, 5, { h: 2, gap: 5 })); fx.flash(x, ty + 2, z, '#ffb03a', 12, 0.6); fx.shakeCam(1.7); around(fx, x, z, R, (e) => lift(e, 1.6, 620));
      });
      break;
    }
    // ---------------------------------------------------------------- Frost
    case 'frost1': trail(fx, src, 'lh', { from: 20, to: T + 100, c: '#8fd8ff', w: 0.3 }); break;
    case 'frost2':
      trail(fx, src, 'w', { from: 60, to: T, w: 0.4, c: '#8fd8ff' });
      on(T, () => {
        const px = src.rx, pz = src.rz; mark(fx, 'frost', px, pz, R, { life: 2.4, spin: 0, grow: 0.28 }); mist(fx, px, pz, R, 0.6, 1.3); snd(fx, 'ice', 0.6, px, pz);
        for (let q = 0; q < 3; q++) { const n = Math.round((6 + q * 5) * (0.5 + fx.q / 2)), r = R * (0.3 + q * 0.31); for (let k = 0; k < n; k++) { const a = k / n * TAU + q * 0.4 + rnd(0.1); crystal(fx, px + Math.cos(a) * r, pz + Math.sin(a) * r, { h: 1.9 - q * 0.35 + rnd(0.3), w: 0.3, tx: Math.cos(a) * 0.5, tz: Math.sin(a) * 0.5, delay: q * 70, life: 0.95 + q * 0.08 }); } }
        shock(fx, px, pz, '#8fd8ff', R, 3, 60); fx.flash(px, y0 + 1, pz, '#9fdcff', 7, 0.35); snow(fx, px, y0, pz, 18, R * 0.8); fx.shakeCam(0.5);
      });
      break;
    case 'frost3': {   // Schneewirbel mit Wolke, je Welle fallen Eiszapfen
      const L = (d.waves || 5) * (d.waveMs || 600) / 1000 + 0.2;
      trail(fx, src, 'w', { from: 60, to: T + 520, w: 0.35, c: '#9fe0ff' });
      later(T - 260, () => {
        cloud(fx, V(x, ty + 6.4, z), { n: 15, r: R * 0.9, pal: SNOW, tint: '#e4f2ff', life: L + 0.5, size: 1.25, drift: 0.7, hole: 0.3, open: true }); mark(fx, 'frost', x, z, R, { life: L + 0.9, spin: 0.25, grow: 0.7 });
        const n = count(fx, 110), S = [...Array(n)].map(() => ({ a: Math.random() * TAU, r: R * Math.sqrt(0.06 + Math.random()), y: Math.random() * 6, s: 0.05 + Math.random() * 0.07, w: 2 + Math.random() * 2.4, f: 4 + Math.random() * 3 })), m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), lum('#ffffff', 0.7), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = V(), Q = V(); m.frustumCulled = false;
        add(fx, m, L + 0.4, (k, dt, D) => { const e = inout(k, 0.1, 0.15); S.forEach((b, i) => { b.a += b.w * dt; b.y -= b.f * dt; if (b.y < 0) b.y += 6; m.setMatrixAt(i, M.compose(P.set(x + Math.cos(b.a) * b.r, ty + b.y, z + Math.sin(b.a) * b.r), q, Q.setScalar(b.s * e + 0.0001))); }); m.instanceMatrix.needsUpdate = true; });
        for (let i = 0; i < 3; i++) ribbon(fx, (t) => { const a = t * 5 + i * 2.1, r = R * (0.55 + i * 0.18), h = 0.8 + i * 1.3 + Math.sin(t * 3 + i) * 0.4; return [V(x + Math.cos(a) * r, ty + h + 0.22, z + Math.sin(a) * r), V(x + Math.cos(a) * r, ty + h - 0.22, z + Math.sin(a) * r)]; }, { life: L, keep: 0.42, c: '#a8dcff', a: 0.75 });
      });
      for (let w = 0; w < d.waves; w++) later(T + w * d.waveMs - 200, () => { for (let k = 0; k < count(fx, 6); k++) later(k * 45, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.95, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, i = group(mesh(crystalGeo(0.17, 1.25), iceMat(), 0, 0, -0.6, Math.PI / 2)); flight(fx, G(px + 0.8, pz + 0.4, 6), G(px, pz, 0.1), i, 210, { onHit: (p) => { shards(fx, p.x, p.y + 0.2, p.z, { n: 6, sp: 3, size: 0.1, r: 0.2, life: 0.6 }); ring(fx, px, pz, '#c8f0ff', 0.1, 0.9, 0.25); } }); }); snd(fx, 'ice', 0.22, x, z); });
      break;
    }
    case 'frost4': {   // Eiszacken laufen durch die Linie und zerspringen gemeinsam
      const n = 10; trail(fx, src, 'w', { from: T - 90, to: T + 60, w: 0.4, c: '#a8e4ff' });
      on(T, () => {
        const sx = src.rx, sz = src.rz, side = dir(yaw + Math.PI / 2), hold = 520; snd(fx, 'ice', 0.8, sx, sz);
        for (let k = 0; k < n; k++) { const l = 1.4 + k * (d.range - 1.6) / (n - 1), o = (k % 2 ? 1 : -1) * 0.34, f = k / n, p = dir(yaw, l).add(V(sx, 0, sz)).addScaledVector(side, o); crystal(fx, p.x, p.z, { h: 1.7 + f * 2.2, w: 0.38 + f * 0.26, tx: Math.sin(yaw) * 0.55 + side.x * o * 0.6, tz: Math.cos(yaw) * 0.55 + side.z * o * 0.6, delay: k * 16, life: (hold - k * 16) / 1000 + 0.02 }); }
        const a = tip(), b = dir(yaw, d.range, 1).add(V(sx, H(fx, sx, sz), sz)); line(fx, a, b, { c: '#c8f0ff', w: 0.07, life: 0.22 });
        for (let k = 1; k < 4; k++) hoop(fx, a.clone().lerp(b, k / 4), yaw, { r: 1.2, c: '#4ab4f4', core: '#ffffff', delay: k * 35 });
        later(hold, () => { const e = dir(yaw, d.range * 0.55).add(V(sx, 0, sz)); snd(fx, 'ice', 1, e.x, e.z); fx.shakeCam(0.45); cut(fx, e.x, H(fx, e.x, e.z) + 1.1, e.z, { ang: 0.1, len: 9, w: 0.6, c: '#8fd8ff', life: 0.35 }); });
      });
      break;
    }
    case 'frost5':   // ein Gletscher wächst aus dem Boden und zerspringt
      mark(fx, 'frost', x, z, R, { life: 3.2, spin: 0, grow: T / 1000, delay: 0 }); cloud(fx, V(x, ty + 9, z), { n: 22, r: R * 0.95, pal: SNOW, tint: '#e4f2ff', life: T / 1000 + 0.15, size: 1.6, drift: 0.9, hole: 0.4, open: true });
      for (let k = 0; k < 6; k++) later(k * T / 6, () => { ring(fx, x, z, '#bfeaff', R * (1.2 - k * 0.12), R * (0.9 - k * 0.12), 0.2); snow(fx, x, ty + 0.2, z, 5, R * 0.8); });
      later(T, () => {
        flash(fx, me, '#bfeaff', 0.35, 380); snd(fx, 'ice', 1, x, z); fx.shakeCam(1.4); fx.flash(x, ty + 2, z, '#8fd0ff', 11, 0.6);
        crystal(fx, x, z, { h: 7.4, w: 1.35, life: 1.45, rise: 0.13 });
        for (const [n, r, h, w, l] of [[6, 0.34, 4.4, 0.75, 1.42], [10, 0.62, 2.9, 0.5, 1.38], [16, 0.93, 1.7, 0.36, 1.34]]) { const N = Math.round(n * (0.6 + fx.q * 0.4)); for (let k = 0; k < N; k++) { const a = k / N * TAU + r * 3; crystal(fx, x + Math.cos(a) * R * r, z + Math.sin(a) * R * r, { h: h * (0.85 + Math.random() * 0.3), w, tx: Math.cos(a) * r * 0.75, tz: Math.sin(a) * r * 0.75, delay: r * 170, life: l - r * 0.17, rise: 0.12 }); } }
        mist(fx, x, z, R * 1.15, 0.8, 2.2); shock(fx, x, z, '#8fd8ff', R * 1.1, 4, 80);
        later(1450, () => { skyBreak(fx, x, ty + 3, z, { c: '#bfeaff', size: 13 }); shards(fx, x, ty + 2.5, z, { n: 46, sp: 10, size: 0.3, r: 2.4, up: 7, life: 1.3 }); mist(fx, x, z, R * 1.2, 0.7, 1.4); fx.shakeCam(1); });
      });
      break;
    // ---------------------------------------------------------------- Blitz
    case 'blitz1':
      trail(fx, src, 'w', { from: 30, to: T + 60, w: 0.35, c: VIO, core: YEL });
      if (dst) { cloud(fx, V(x, ty + 9, z), { n: 7, r: 1.7, life: 0.85, size: 1, grow: 0.12 }); on(T, () => { const p = pos(dst); strike(fx, p.x, p.z, { w: big(d) ? 0.2 : 0.15, h: 9, size: 1.5, arcs: 5, from: V(p.x + rnd(0.6), p.y + 9, p.z + rnd(0.6)) }); crawl(fx, dst); fx.shakeCam(0.3); if (d.splash) for (let k = 0; k < 4; k++) { const a = k * 1.57; strike(fx, p.x + Math.cos(a) * d.splash * 0.8, p.z + Math.sin(a) * d.splash * 0.8, { w: 0.06, h: 7, size: 0.7, arcs: 2 }); } }); }
      break;
    case 'blitz2':   // aus zwei Fingern, der Blitz peitscht nach
      trail(fx, src, 'lh', { from: 20, to: T, c: VIO, core: YEL, w: 0.24, keep: 0.22 });
      on(T, () => {
        if (!dst) return; const p = tip('lh'); zap(fx, () => [tip('lh'), chest(dst)], null, { w: big(d) ? 0.15 : 0.11, life: 0.42, seg: 12, jag: 0.9, flicks: 6, forks: 4 });
        zap(fx, () => [tip('lh'), chest(dst)], null, { w: 0.05, life: 0.36, seg: 14, jag: 1.5, flicks: 5, forks: 2, c: '#e8d0ff' });
        const b = group(mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#fffbe0' })), glow('#c8a0ff', 2.4)); b.position.copy(p); add(fx, b, 0.4, (k) => { b.position.copy(tip('lh')); b.scale.setScalar(1.3 - k); });
        crawl(fx, dst, 8, 560); const t = chest(dst); mark(fx, 'blitz', dst.rx, dst.rz, 1.5, { c: '#b98aff', life: 0.6, spin: 5, grow: 0.05 }); fx.sparks(t.x, t.y, t.z, YEL, 14, 8); fx.flash(t.x, t.y, t.z, '#c8a0ff', 4, 0.25); fx.shakeCam(0.3);
      });
      break;
    case 'blitz3': {   // zurück bleibt ein Abbild aus Strom, in das der Blitz fährt
      const px = s0.x, pz = s0.z; spirit(fx, src, { c: '#ffe45a', life: 0.42, a: 1 }); mark(fx, 'blitz', px, pz, R, { c: '#b98aff', life: 0.8, spin: 6 });
      for (const t of [30, 80, 130, 180]) on(t, () => { spirit(fx, src, { c: '#a878ff', life: 0.3, a: 0.7 }); zap(fx, G(px, pz, 1), pos(src).add(V(0, 1, 0)), { w: 0.07, life: 0.2, jag: 0.7 }); });
      later(T, () => { strike(fx, px, pz, { w: 0.2, size: 2, arcs: 0 }); const b = ball(1, ['#6a3fe0', '#c9a2ff', '#fffbe0'], { rep: [9, 6], cut: 0.35 }); b.position.copy(G(px, pz)); add(fx, b, 0.4, (k) => { b.scale.setScalar(R * 0.75 * out3(k * 2.4)); melt(b, 0.3 + k * 0.7); }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; zap(fx, G(px, pz, 0.5), G(px + Math.cos(a) * R, pz + Math.sin(a) * R, 0.15), { w: 0.06, life: 0.34, seg: 7, jag: 0.5, forks: 1 }); } shock(fx, px, pz, '#c9a2ff', R, 3, 60); fx.shakeCam(0.6); });
      on(420, () => { crawl(fx, src, 4, 260); ring(fx, src.rx, src.rz, '#c9a2ff', 0.3, 1.8, 0.3); });
      break;
    }
    case 'blitz4': {   // Gewitterwolke wandert mit, Regen darunter; die Einschläge meldet der Server
      const L = (d.waves || 8) * (d.waveMs || 480) / 1000 + 0.3; trail(fx, src, 'w', { from: T * 0.5, to: T + 700, w: 0.3, c: '#b89aff', core: '#ffffff', keep: 0.18 });
      const at = { get rx() { return src.rx; }, get rz() { return src.rz; }, get ry() { return src.ry || 0; }, up: 7 };
      const glare = cloud(fx, at, { n: 17, r: 3.8, h: 0.8, tint: '#8a76c4', life: L + 0.5, size: 1.05, drift: 0.5, hole: 0.42, open: true }), n = count(fx, 70), S = [...Array(n)].map(() => ({ a: Math.random() * TAU, r: Math.sqrt(Math.random()) * 4.2, y: Math.random() * 5.5 })), rainM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.55, 0.025), new THREE.MeshBasicMaterial({ color: '#b8c8ff', transparent: true, opacity: 0.8 }), n), M = new THREE.Matrix4(); rainM.frustumCulled = false; let bolt = 0;
      mark(fx, 'blitz', src.rx, src.rz, d.radius, { c: '#b99aff', life: L, spin: 0.5, follow: src, a: 0.75, grow: 0.4 });
      add(fx, rainM, L + 0.2, (k, dt, D) => { rainM.visible = !src.dead; S.forEach((b, i) => { b.y -= 13 * dt; if (b.y < 0) b.y += 5.5; rainM.setMatrixAt(i, M.makeTranslation(src.rx + Math.cos(b.a) * b.r, (src.ry || 0) + b.y, src.rz + Math.sin(b.a) * b.r)); }); rainM.instanceMatrix.needsUpdate = true; glare(Math.sin(D.t * 23) > 0.86 ? 0.7 : 0); if (D.t > bolt && !src.dead) { bolt = D.t + 0.26; const a = Math.random() * TAU, p = pos(src).add(V(Math.cos(a) * 3.4, 6.6, Math.sin(a) * 3.4)); zap(fx, p, pos(src).add(V(Math.cos(a + 1.5) * 3.4, 6.6, Math.sin(a + 1.5) * 3.4)), { w: 0.05, seg: 7, jag: 0.8, life: 0.18, forks: 1 }); } });
      break;
    }
    case 'blitz5': {   // Wolkenauge öffnet sich, der Speer des Himmels fährt hinein
      const glare = cloud(fx, V(x, ty + 11, z), { n: 26, r: R * 1.05, h: 1.2, hole: 0.45, life: T / 1000 + 1.4, size: 1.7, drift: -1.5, tint: '#8a76c4', open: true }); later(T - 60, () => glare(0.5)); later(T + 160, () => glare(0));
      mark(fx, 'blitz', x, z, R, { c: '#a878ff', life: T / 1000 + 0.9, spin: 2, grow: 0.4 });
      for (let k = 0; k < 6; k++) later(120 + k * (T - 180) / 6, () => { const a = Math.random() * TAU; zap(fx, V(x + Math.cos(a) * R, ty + 11, z + Math.sin(a) * R), V(x, ty + 10.6, z), { w: 0.06, life: 0.2, jag: 0.9 }); }); crawl(fx, src, 8, T * 0.8);
      const spear = group(mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#fff4a0' })), glow('#c8a0ff', 3)); spear.children[0].scale.set(0.11, 0.11, 1.5);
      on(T * 0.35, () => add(fx, spear, T * 0.52 / 1000, (k) => { spear.position.copy(tip('rh')).add(V(0, 0.2, 0)); spear.rotation.set(-0.25, yaw, 0, 'YXZ'); spear.scale.setScalar(0.3 + 0.7 * out3(k * 2)); }));
      on(T - 110, () => zap(fx, tip('rh'), V(x, ty + 11, z), { w: 0.12, life: 0.2, jag: 1.2, seg: 12 }));
      later(T, () => {
        flash(fx, me, '#e8d8ff', 0.5, 420); snd(fx, 'thunder', 1, x, z); snd(fx, 'boom', 0.8, x, z);
        const col = flow(new THREE.CylinderGeometry(1.05, 0.8, 12, 22, 1, true).translate(0, 6, 0), toon(['#6a3fe0', '#d8b8ff', '#fffef0'], { rep: [8, 5], vel: [0.3, 5], cut: 0.16 })); col.position.copy(G(x, z)); add(fx, col, 0.5, (k) => { const q = k < 0.12 ? k / 0.12 : 1 - (k - 0.12) * 0.75; col.scale.set(q * 1.25, 1, q * 1.25); melt(col, 0.12 + k * 0.7); });
        for (let k = 0; k < 4; k++) later(k * 55, () => zap(fx, V(x + rnd(2), ty + 12, z + rnd(2)), G(x + rnd(0.4), z + rnd(0.4)), { w: 0.34 - k * 0.04, life: 0.4, jag: 1.7, seg: 12, flicks: 5, forks: 5 }));
        for (let k = 0; k < 9; k++) later(80 + k * 55, () => { const a = k * 2.4, r = R * (0.45 + (k % 3) * 0.24); strike(fx, x + Math.cos(a) * r, z + Math.sin(a) * r, { w: 0.09, h: 11, size: 1.1, arcs: 2 }); });
        const b = ball(1, ['#5a34d0', '#b48aff', '#fffbe0'], { rep: [12, 7], cut: 0.3 }); b.position.copy(G(x, z)); add(fx, b, 0.6, (k) => { b.scale.set(R * out3(k * 2), R * 0.6 * out3(k * 2), R * out3(k * 2)); melt(b, 0.3 + k * 0.7); });
        crack(fx, x, z, { r: R * 0.9, c: '#c8a0ff', life: 2.6 }); slabs(fx, x, z, { n: 10, r: R * 0.5, h: 0.9, c: '#4a4060' }); shock(fx, x, z, '#c9a2ff', R * 1.15, 4, 70); fx.debris(x, ty + 0.4, z, 20, 11); fx.flash(x, ty + 2, z, '#d8b8ff', 13, 0.5); fx.shakeCam(1.7); around(fx, x, z, R, (e) => { lift(e, 1.2, 520); crawl(fx, e, 5, 700); });
      });
      break;
    }
    // ---------------------------------------------------------------- Scharfschütze
    case 'scharf1': break;
    case 'scharf2':   // der Pfeil bohrt sich als goldene Spirale durch die Linie
      on(T * 0.5, () => { const p = tip(); for (let k = 0; k < 6; k++) { const a = k; spark(fx, p.clone().add(V(Math.cos(a), Math.sin(a), 0)), '#ffd45a', 0.6, 0.25, { vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4 }); } });
      on(T, () => {
        const a = tip(), L = d.range, b = a.clone().add(dir(yaw, L)), ms = 130; b.y = H(fx, b.x, b.z) + 1; snd(fx, 'whoosh', 0.6, a.x, a.z);
        shoot(fx, a, b, ms, { s: 2.6, w: 0.5, spin: 60 }); line(fx, a, b, { c: '#fff2b0', w: 0.06, life: 0.4 });
        for (const q of [0, Math.PI]) helix(fx, a, b, { r0: 0.1, r1: 0.85, turns: L / 2.6, w: 0.075, c: q ? '#fff6d8' : '#ffa510', ms: ms * 1.2, life: 0.42, phase: q });
        for (let k = 0; k < 6; k++) hoop(fx, a.clone().lerp(b, (k + 0.6) / 6.4), yaw, { r: 1 + (k % 2) * 0.45, delay: 10 + k * 18, life: 0.5 });
        for (let k = 1; k < 7; k++) later(k * 18, () => { const p = a.clone().lerp(b, k / 7); dust(fx, p.x, p.z, { r: 0.4, n: 5, sp: 3, size: 0.7, life: 0.5 }); }); later(ms, () => { fx.sparks(b.x, b.y, b.z, '#ffe28a', 16, 8); bang(fx, b.x, b.y, b.z, { c: '#ffcf4a', size: 1.8 }); }); fx.shakeCam(0.3);
      });
      break;
    case 'scharf3': on(T - 60, () => feathers(fx, src.rx, y0 + 0.6, src.rz, { n: 7, r: 0.7, c: '#ffe0a0' })); break;
    case 'scharf4': break;
    case 'scharf5': {   // Pfeil in den Himmel, ein Sternbild leuchtet auf, der Stern fällt
      const up = T * 0.6; on(up, () => { const a = tip(), g = a.clone().add(V(0, 14, 0)).lerp(V(x, ty + 15, z), 0.35); shoot(fx, a, g, 170, { s: 2.2, w: 0.4 }); hoop(fx, a, yaw, { r: 1.5 }); for (let k = 0; k < 8; k++) later(k * 18, () => { const p = a.clone().lerp(g, k / 8); fx.stars?.(p.x, p.y, p.z, 2); }); });
      const cy = fx.game.s3d.yaw || 0, S = [[-2.6, 0.4], [-1.5, 1.9], [0.2, 2.5], [1.7, 1.8], [2.5, 0.3], [0, 0], [-0.2, -1.8]].map(([a, h]) => V(x + a * 1.25 * Math.cos(cy), ty + 5.2 + h, z - a * 1.25 * Math.sin(cy)));
      later(T * 0.2, () => { S.forEach((p, i) => later(i * 28, () => { const g = glow(i === 5 ? '#fff0b0' : '#ffd45a', 1.3); g.position.copy(p); add(fx, g, T / 1000 + 0.1, (k, dt, D) => { g.scale.setScalar((1 + Math.sin(D.t * 14 + i) * 0.25) * 1.3 * inout(k)); }); })); [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 4], [5, 6]].forEach(([a, b], i) => later(60 + i * 28, () => line(fx, S[a], S[b], { c: '#ffd45a', w: 0.05, life: T / 1000 }))); });
      mark(fx, 'ziel', x, z, d.splash || 3.8, { c: '#ffc83a', life: T / 1000 + 0.3, spin: 1.2, shrink: true });
      later(T * 0.62, () => {
        const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, r = k % 2 ? 0.52 : 1.2; sh[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
        const st = group(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelSize: 0.14, bevelThickness: 0.16, bevelSegments: 1 }), lum('#ffd84a', 0.75)), glow('#fff0b0', 6)), from = S[5].clone(); st.children[0].position.z = -0.2;
        flight(fx, from, dst || V(x, ty + 1, z), st, T * 0.38, { ease: (u) => u * u, spin: 16 }); ['#ffd45a', '#ffffff', '#ff9ad0', '#8fe0ff'].forEach((c2, i) => ribbon(fx, () => (st.visible && st.parent ? [st.position.clone().add(V(rnd(0.05) + (i - 1.5) * 0.35, 0.3, 0)), st.position.clone().add(V((i - 1.5) * 0.35 + 0.22, 0.3, 0.1))] : null), { life: T * 0.38 / 1000, keep: 0.34, c: c2, core: c2 }));
      });
      later(T, () => { const p = dst ? pos(dst) : G(x, z), r = d.splash || 3.8; snd(fx, 'boom', 0.9, p.x, p.z); snd(fx, 'bell', 0.7, p.x, p.z); flash(fx, me, '#ffe69a', 0.32); for (const a of [0.8, -0.8, Math.PI / 2, 0]) cut(fx, p.x, p.y + 1.1, p.z, { ang: a, len: 9, w: 0.5, c: '#ffcf4a', life: 0.45 }); fx.stars(p.x, p.y + 1, p.z, 26); mark(fx, 'ziel', p.x, p.z, r, { c: '#ffd45a', life: 1.1, spin: 2 }); beam(fx, p.x, p.z, { c: '#ffd860', w: 1, life: 0.5 }); crack(fx, p.x, p.z, { r: r * 0.8, c: '#ffd860' }); shock(fx, p.x, p.z, '#ffd45a', r, 3, 70); fx.shakeCam(1.1); if (dst) lift(dst, 1.4, 520); });
      break;
    }
    // ---------------------------------------------------------------- Giftjäger
    case 'gift1': break;
    case 'gift2': on(230, () => { const glass = lum('#c8ffd8', 0.3, { transparent: true, opacity: 0.75 }), f = group(mesh(new THREE.SphereGeometry(0.19, 12, 9), lum('#7ee02a', 0.7)), mesh(new THREE.SphereGeometry(0.24, 12, 9), glass), mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 8), glass, 0, 0.3), mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.09, 8), lum('#8a5a2a', 0.2), 0, 0.43)); flight(fx, tip('rh'), G(x, z, 0.2), f, Math.max(140, T - 230), { arc: 2.4, spin: 18, tick: (p) => spark(fx, p, '#a8ff5a', 0.5, 0.35), onHit: (p) => { splat(fx, x, p.y + 0.3, z, 1.5, { n: 18 }); shards(fx, x, p.y + 0.4, z, { n: 10, c: '#d8ffe0', e: '#7ee07a', size: 0.1 }); snd(fx, 'wet', 0.8, x, z); shock(fx, x, z, '#7bd92c', R, 2, 90); } }); }); break;
    case 'gift3': on(T * 0.6, () => { dust(fx, x, z, { r: 0.8, n: 7, sp: 3 }); for (let k = 0; k < 4; k++) { const p = tip('rh'); spark(fx, p.add(V(rnd(0.3), 0, rnd(0.3))), '#e8d080', 0.4, 0.3, { vy: 1 }); } mark(fx, 'gift', x, z, 1.4, { c: '#8a48dc', life: 0.8, shrink: true }); }); break;
    case 'gift4': on(T - 110, () => { trail(fx, src, 'rh', { from: 0, to: 330, c: '#7bd92c', core: '#f0ffb0', w: 0.26 }); rise(fx, src.rx, y0 + 0.4, src.rz, TEX.bubble(), { n: 9, r: 0.8, size: 0.4, vy: 2 }); }); on(T, () => { const p = tip('rh'); splat(fx, p.x, p.y, p.z, 0.7, { n: 8 }); ring(fx, src.rx, src.rz, '#9aff4a', 0.5, d.range, 0.42); mark(fx, 'gift', src.rx, src.rz, 1.8, { c: '#8a48dc', life: 0.7, spin: -3 }); }); break;
    case 'gift5': {   // erst regnet es Schlangen, dann bricht die Urschlange aus dem Boden
      on(T * 0.55, () => { const a = tip(); shoot(fx, a, V(x, ty + 13, z), 200, { c: '#7bd92c', s: 2.2, w: 0.4 }); });
      mark(fx, 'gift', x, z, R, { c: '#8a48dc', life: T / 1000 + 1.6, spin: 0.7, grow: 0.5 }); later(T * 0.2, () => cloud(fx, V(x, ty + 10, z), { n: 20, r: R * 0.95, h: 1, hole: 0.4, pal: ['#4a2080', '#7a48b8', '#a4e85a'], tint: '#6fc82e', life: T / 1000 + 0.8, size: 1.4, drift: 1.3, open: true }));
      for (let k = 0; k < count(fx, 11); k++) { const a = k * 2.4, r = R * Math.sqrt((k + 0.5) / 11) * 0.95, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, g = H(fx, px, pz); later(T - 330 + k * 38, () => { const w = Math.random() * TAU; snake(fx, (u, t) => { const f = Math.min(1, t / 0.33), l = u * 1.7, y = g + 9 * (1 - f * f); return f < 1 ? V(px + Math.sin(l * 4 + t * 18) * 0.16, y + l, pz) : V(px + Math.cos(w) * ((t - 0.33) * 3 - l) + Math.sin(l * 4 - t * 14) * 0.2 * Math.sin(w), g + 0.12, pz + Math.sin(w) * ((t - 0.33) * 3 - l) + Math.sin(l * 4 - t * 14) * 0.2 * Math.cos(w)); }, { n: 16, r: 0.13, life: 1.05, c: k % 2 ? '#7ed63a' : '#a85ad8', band: k % 2 ? '#2f7d22' : '#5a2a8a' }); later(330, () => { burst(fx, px, g + 0.2, pz, '#9aff4a', 6, 3, 0.35, 0.4); ring(fx, px, pz, '#9aff4a', 0.1, 0.9, 0.25); }); }); }
      later(T, () => {
        snd(fx, 'roar', 0.7, x, z); snd(fx, 'wet', 0.8, x, z); flash(fx, me, '#b8ff6a', 0.25); fx.shakeCam(1.2); slabs(fx, x, z, { n: 10, r: 1.9, h: 0.9 }); splat(fx, x, ty + 0.5, z, 3.2, { n: 34 }); shock(fx, x, z, '#7bd92c', R * 1.05, 4, 100);
        const A = yaw + 0.5, f = dir(A), len = 9.5;   // steigt auf, schaut sich um, schlägt zu und taucht ab
        const path = (q) => { const u = Math.max(0, q); return V(x - f.x * 1.2 + f.x * (u < 0.5 ? u * u * 2.4 : 0.6 + (u - 0.5) * 6.4), ty - 0.8 + Math.sin(Math.min(1, u) * Math.PI) * 5.4 + Math.max(0, u - 1) * -4, z - f.z * 1.2 + f.z * (u < 0.5 ? u * u * 2.4 : 0.6 + (u - 0.5) * 6.4)); };
        snake(fx, (u, t) => { const lead = t < 0.4 ? 0.56 * out3(t / 0.4) : t < 0.72 ? 0.56 + Math.sin((t - 0.4) * 10) * 0.015 : 0.56 + ((t - 0.72) / 0.28) ** 2 * 0.62, q = lead - u * 0.62 * (len / 9.5), p = path(Math.max(-0.02, q)), w = Math.sin(u * 9 + t * 7) * 0.35 * Math.min(1, u * 4) * (q > 0 ? 1 : 0); return q < 0 ? p.setY(ty - 1.5) : p.add(V(f.z * w, 0, -f.x * w)); }, { n: 52, r: 0.62, life: 1.5, c: '#6fc832', band: '#2a6a1e' });
        later(960, () => { const p = path(1); splat(fx, p.x, H(fx, p.x, p.z) + 0.4, p.z, 2.6, { n: 26 }); slabs(fx, p.x, p.z, { n: 8, r: 1.6, h: 0.8 }); fx.shakeCam(0.9); snd(fx, 'quake', 0.8, p.x, p.z); }); rise(fx, x, ty + 0.2, z, TEX.bubble(), { n: 26, r: R, size: 0.6, vy: 1.8, life: 1.3 });
      });
      break;
    }
    // ---------------------------------------------------------------- Pfeilsturm
    case 'pfeilsturm1': {
      const n = d.pick || 9; on(T, () => { const a = tip(); for (let k = 0; k < n; k++) { const w = yaw + (k / (n - 1) - 0.5) * d.arc * 2, b = V(src.rx + Math.sin(w) * d.range, 0, src.rz + Math.cos(w) * d.range); b.y = H(fx, b.x, b.z) + 0.25; flight(fx, a, b, group(arrowModel('#ffc860', 1.9)), 250, { spin: 10, stay: 0.7 }); } ribbon(fx, (t) => { const u = Math.min(1, t / 0.2), w = yaw + (u - 0.5) * d.arc * 2.1, p = (r) => V(a.x + Math.sin(w) * r, a.y - 0.1, a.z + Math.cos(w) * r); return [p(4.4), p(1.2)]; }, { life: 0.2, keep: 0.3, c: '#5fd8cc', core: '#ffffff' });
        const g = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 40, 1, -d.arc * 1.05, d.arc * 2.1), new THREE.MeshBasicMaterial({ color: '#eafffa', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); g.rotation.set(-Math.PI / 2, 0, yaw - Math.PI / 2); const h = new THREE.Group(); h.add(g); h.position.set(a.x, a.y - 0.2, a.z); add(fx, h, 0.32, (k) => { h.scale.setScalar(1 + (d.range - 1) * out3(k * 1.3)); g.material.opacity = 1 - k; }); feathers(fx, src.rx, y0, src.rz, { n: 6, r: 1, c: '#ffe8b8' }); fx.shakeCam(0.2); }); break;
    }
    case 'pfeilsturm2':
      for (let k = 0; k < 3; k++) on(T * (0.4 + k * 0.28), () => { const a = tip(); shoot(fx, a, V(a.x + (x - a.x) * 0.45 + rnd(1), a.y + 12, a.z + (z - a.z) * 0.45 + rnd(1)), 190, { c: '#ffe0a0', w: 0.07 }); });
      mark(fx, 'pfeil', x, z, R, { c: '#ffc860', life: (T + d.waves * d.waveMs) / 1000 + 0.2, spin: 0.5, grow: 0.3 }); for (let w = 0; w < d.waves; w++) later(T + w * d.waveMs - 290, () => arrowRain(fx, x, z, R, 26, { ms: d.waveMs * 0.7, slant: 3 })); break;
    case 'pfeilsturm3':
      later(100, () => { dust(fx, s0.x, s0.z, { r: 0.8, n: 10, sp: 4 }); tornado(fx, src, { r: 1.3, h: 2.6, c: '#c8fff4', life: 0.85, base: 0.6, speed: 12 }); ghosts(fx, src, '#c8fff0', 60, 480, 80); });
      on(330, () => { wings(fx, src, { c: '#d8fff4', life: 1.5, size: 2.4 }); for (let i = 0; i < 2; i++) ribbon(fx, (t) => { const a = t * 9 + i * Math.PI, p = pos(src), h = 0.2 + t * 2.4; return [V(p.x + Math.cos(a) * 1.05, p.y + h + 0.12, p.z + Math.sin(a) * 1.05), V(p.x + Math.cos(a) * 1.05, p.y + h - 0.12, p.z + Math.sin(a) * 1.05)]; }, { life: 0.9, keep: 0.4, c: i ? '#8fe6d8' : '#ffe8b0' }); feathers(fx, src.rx, (src.ry || 0) + 0.8, src.rz, { n: 22, r: 1.9, c: '#f4fffb' }); ring(fx, src.rx, src.rz, '#c8fff0', 0.4, 2.8, 0.5); });
      on(900, () => orbit(fx, src, TEX.feather(), { n: 3, r: 0.85, y: 1.1, c: '#e8fff8', life: (d.buff?.dur || 7) - 0.9, size: 0.42, speed: 3.4, normal: true })); break;
    case 'pfeilsturm4':
      on(T, () => { const a = pos(src).add(V(0, 1.6, 0)), n = 16; for (let k = 0; k < n; k++) later(k * 14, () => { const w = yaw + k / n * TAU, b = V(a.x + Math.sin(w) * d.radius, 0, a.z + Math.cos(w) * d.radius); b.y = H(fx, b.x, b.z) + 0.2; flight(fx, a, b, group(arrowModel('#ffc860', 1.8)), 210, { stay: 0.7 }); }); tornado(fx, src, { r: 2.4, h: 2.6, c: '#d8fff4', life: 0.6, base: 0.7, speed: 14 }); for (let k = 0; k < 3; k++) later(k * 70, () => ring(fx, a.x, a.z, k % 2 ? '#ffffff' : '#8fe6d8', 0.6, d.radius * (1 + k * 0.1), 0.4)); dust(fx, a.x, a.z, { r: 2, n: 18, sp: 9, size: 1.2 }); feathers(fx, a.x, y0, a.z, { n: 10, r: 2.4, c: '#ffe8b8' }); fx.shakeCam(0.4); }); break;
    case 'pfeilsturm5': {   // ein Heer aus Pfeilen steht am Himmel und wartet auf das Zeichen
      const W = d.waves || 5; on(T * 0.6, () => { const a = tip(); for (let k = 0; k < 5; k++) shoot(fx, a, V(x + rnd(3), ty + 14, z + rnd(3)), 190 + k * 12, { w: 0.06 }); });
      mark(fx, 'pfeil', x, z, R, { c: '#ffb84a', life: (T + W * d.waveMs) / 1000 + 0.5, spin: 0.7, grow: 0.5 }); mark(fx, 'pfeil', x, z, R * 0.92, { c: '#ffe6a8', life: (T + W * d.waveMs) / 1000, spin: -0.7, y: 9.6, grow: 0.5, delay: T * 0.3 });
      const n = count(fx, 85), geo = new THREE.LatheGeometry([[0.001, -0.95], [0.13, -0.6], [0.035, -0.6], [0.035, 0.55], [0.14, 0.5], [0.14, 0.95], [0.001, 0.75]].map(([a, b]) => new THREE.Vector2(a, b)), 6), m = new THREE.InstancedMesh(geo, lum('#ffcf6a', 0.45), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = V(), S = V(); m.frustumCulled = false;
      later(T * 0.3, () => add(fx, m, (T * 0.7 + W * d.waveMs) / 1000, (k, dt, D) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + D.t * 0.35, r = Math.sqrt((i + 0.5) / n) * R, go = T * 0.7 / 1000 + Math.floor(i / n * W) * d.waveMs / 1000 - 0.28, f = Math.max(0, D.t - go), s = out3((D.t - i * 0.004) / 0.2); m.setMatrixAt(i, M.compose(P.set(x + Math.cos(a) * r, ty + 9 + Math.sin(D.t * 5 + i) * 0.08 - 32 * f, z + Math.sin(a) * r), q, S.setScalar(f > 0.27 ? 0.0001 : Math.max(0.0001, s)))); } m.instanceMatrix.needsUpdate = true; }));
      for (let w = 0; w < W; w++) later(T + w * d.waveMs - 290, () => { arrowRain(fx, x, z, R, 38, { ms: d.waveMs * 0.6, slant: 0.6, stay: 1.8 }); later(290, () => { shock(fx, x, z, '#ffe0a0', R * (0.5 + w * 0.1), 1); fx.shakeCam(0.35); }); });
      later(T + (W - 1) * d.waveMs - 240, () => { const A = group(arrowModel('#ffc23a', 7.5), glow('#ffe0a0', 6)); flight(fx, V(x, ty + 16, z), V(x, ty + 2.3, z), A, 240, { stay: 1.4, onHit: () => { bang(fx, x, ty + 1, z, { c: '#ffcf5a', size: 5.5 }); slabs(fx, x, z, { n: 12, r: 2.4, h: 1.1, life: 1.5 }); crack(fx, x, z, { r: R * 0.6, c: '#ffd890' }); shock(fx, x, z, '#8fe6d8', R * 1.15, 4, 70); dust(fx, x, z, { r: 2, n: 22, sp: 9 }); feathers(fx, x, ty, z, { n: 20, r: R * 0.7, c: '#fff0c8' }); flash(fx, me, '#ffe8b0', 0.25); fx.shakeCam(1.4); snd(fx, 'boom', 1, x, z); around(fx, x, z, R, (e) => lift(e, 1.1, 480)); } }); });
      break;
    }
    // ---------------------------------------------------------------- Lichtrichter
    case 'richter1':
      on(T, () => { if (!dst) return; const p = pos(dst), k = big(d) ? 1.25 : 1; beam(fx, p.x, p.z, { c: '#ffd860', w: 0.75 * k, life: 0.55 }); const x2 = group(mesh(new THREE.BoxGeometry(0.26, 2.5, 0.26), white()), mesh(new THREE.BoxGeometry(1.5, 0.26, 0.26), white(), 0, 0.45), mesh(new THREE.BoxGeometry(0.36, 2.62, 0.14), gold()), mesh(new THREE.BoxGeometry(1.62, 0.36, 0.14), gold(), 0, 0.45), glow('#ffe89a', 4)); add(fx, x2, 0.75, (q, dt, D) => { const u = Math.min(1, D.t / 0.09), h = headOf(dst); x2.position.set(p.x, p.y + h * 0.6 + 6 * (1 - u) + 0.4, p.z); x2.rotation.y = fx.game.s3d.yaw || 0; x2.scale.setScalar(k * (q > 0.7 ? Math.max(0.01, (1 - q) / 0.3) : 1)); }); mark(fx, 'licht', p.x, p.z, 1.7 * k, { c: '#ffcf4a', life: 0.9, spin: 1.5 }); motes(fx, p.x, p.y + 0.3, p.z, 8, 1); fx.flash(p.x, p.y + 1, p.z, '#ffe9a0', 4, 0.3); fx.sparks(p.x, p.y + 1, p.z, '#ffe28a', 10, 6); snd(fx, 'holy', 0.3, p.x, p.z); }); break;
    case 'richter2':
      trail(fx, src, 'w', { from: T - 90, to: T + 60, c: '#ffc93a', core: '#fffbe2', w: 0.4 });
      on(T - 200, () => { const l = lightLance(); add(fx, l, 0.2, (k) => { l.position.copy(tip('rh')).add(V(0, 0.18, 0)); l.rotation.set(0, src.avYaw ?? yaw, k * 6); l.scale.setScalar(0.2 + 0.8 * k); }); });
      on(T - 20, () => { const a = tip('rh'), b = dir(yaw, d.range, 1).add(V(src.rx, 0, src.rz)); b.y += H(fx, b.x, b.z); const l = lightLance(); flight(fx, a, b, l, 150, { spin: 12, onHit: (p) => { bang(fx, p.x, p.y, p.z, { c: '#ffd45a', size: 2.6 }); mark(fx, 'licht', p.x, p.z, 1.5, { c: '#ffcf4a', life: 0.7 }); motes(fx, p.x, p.y - 0.6, p.z, 8, 0.8); } }); ribbon(fx, () => (l.visible && l.parent ? [l.position.clone().add(V(0, 0.34, 0)), l.position.clone().add(V(0, -0.34, 0))] : null), { life: 0.17, keep: 0.4, c: '#ffc93a', core: '#fffef0' }); for (let k = 1; k < 6; k++) later(k * 24, () => { const p = a.clone().lerp(b, k / 6); const h = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 30), gold()); h.position.copy(p); h.rotation.y = yaw; add(fx, h, 0.42, (q) => { h.scale.setScalar(0.4 + out3(q * 1.4) * 1.1); h.material.transparent = true; h.material.opacity = 1 - q; }); }); fx.shakeCam(0.3); }); break;
    case 'richter3':   // sechs Schwerter aus Licht stecken die Kampfzone um den Richter ab
      x = src.rx; z = src.rz; on(T, () => { ring(fx, x, z, '#ffd45a', 0.3, R * 0.6, 0.4); crack(fx, x, z, { r: R * 0.55, c: '#ffe07a', life: 1.2 }); });
      ribbon(fx, (t) => { const p = tip(); return t < T / 1000 ? [p, p.clone().add(V(0, -0.16, 0))] : null; }, { life: T / 1000, keep: 0.4, c: '#ffc93a', core: '#fffbe2' });
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, px = x + Math.cos(a) * R * 0.93, pz = z + Math.sin(a) * R * 0.93; dropSword(fx, px, pz, 0.8, { delay: T - 260 + k * 45, stay: (d.zone?.dur || 6) - 0.1, yaw: -a, onHit: (y) => { ring(fx, px, pz, '#ffd45a', 0.1, 1, 0.3); fx.sparks(px, y + 0.3, pz, '#ffe28a', 6, 4); } }); }
      later(T, () => { shock(fx, x, z, '#ffd45a', R, 2, 90); fx.flash(x, ty + 1, z, '#ffe9a0', 5, 0.35); motes(fx, x, ty + 0.2, z, 14, R * 0.8); fx.shakeCam(0.3); }); break;
    case 'richter4': {
      const h = hammer(1.05 * (d.splashF >= 1 ? 1.35 : 1)), size = d.splash || 3.4; if (!dst) break;
      on(T - 340, () => { const p = pos(dst); mark(fx, 'licht', p.x, p.z, size, { c: '#ffcf4a', life: 1.4, spin: 0.8, follow: dst, grow: 0.25 }); });
      on(T - 330, () => add(fx, h, 0.85, (k, dt, D) => { const p = pos(dst), u = Math.min(1, D.t / 0.33), e = u < 0.55 ? -0.12 * Math.sin(u / 0.55 * Math.PI) : ((u - 0.55) / 0.45) ** 2.4, a = 1.9 * (1 - e), L = 3.6 * h.scale.x, f = dir(yaw), o = V(p.x - f.x * L, p.y + 0.55, p.z - f.z * L); h.position.set(o.x + f.x * Math.cos(a) * L, o.y + Math.sin(a) * L, o.z + f.z * Math.cos(a) * L); h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(f.z, 0, -f.x), V(f.x * Math.cos(a), Math.sin(a), f.z * Math.cos(a)), V(f.z, 0, -f.x).cross(V(f.x * Math.cos(a), Math.sin(a), f.z * Math.cos(a))))); const s = 1.05 * (d.splashF >= 1 ? 1.35 : 1) * out3(D.t / 0.12) * (k > 0.75 ? Math.max(0.01, (1 - k) / 0.25) : 1); h.scale.setScalar(Math.max(0.01, s)); }));
      on(T, () => { const p = pos(dst); snd(fx, 'bell', 0.8, p.x, p.z); snd(fx, 'heavy', 0.9, p.x, p.z); bang(fx, p.x, p.y + 0.8, p.z, { c: '#ffcf3a', size: 4, life: 0.36 }); slabs(fx, p.x, p.z, { n: 10, r: size * 0.55, h: 0.9 }); crack(fx, p.x, p.z, { r: size * 0.85, c: '#ffe07a' }); shock(fx, p.x, p.z, '#ffd45a', size, 3, 70); for (let k = 0; k < 4; k++) later(70 + k * 50, () => { const a = yaw + 0.78 + k * 1.57; beam(fx, p.x + Math.cos(a) * size * 0.75, p.z + Math.sin(a) * size * 0.75, { c: '#ffd860', w: 0.42, h: 12, life: 0.5 }); }); fx.flash(p.x, p.y + 1.5, p.z, '#ffe9a0', 7, 0.35); fx.shakeCam(0.9); lift(dst, 0.8, 380); });
      break;
    }
    case 'richter5': {   // Himmelstor, dann das Schwert des Gerichts
      mark(fx, 'licht', x, z, R, { c: '#ffc23a', life: T / 1000 + 1.6, spin: 0.5, grow: 0.5 }); for (const [r, h, s] of [[R * 1.05, 11, -0.8], [R * 0.72, 12.4, 1.2], [R * 0.42, 13.6, -2]]) mark(fx, 'licht', x, z, r, { c: '#ffe07a', life: T / 1000 + 1.3, spin: s, y: h, grow: 0.45, delay: 60 });
      on(T * 0.3, () => wings(fx, src, { c: '#fff2c0', life: 1.6, size: 3.4 })); for (let k = 0; k < 7; k++) later(100 + k * (T - 100) / 7, () => { const a = k * 2.4; motes(fx, x + Math.cos(a) * R * 0.5, ty + 0.3, z + Math.sin(a) * R * 0.5, 4, 1); });
      dropSword(fx, x, z, 3.6, { ms: 210, delay: T - 210, h: 15, stay: 1.5, yaw: fx.game.s3d.yaw || 0, onHit: () => {
        flash(fx, me, '#fff2c0', 0.45, 460); snd(fx, 'bell', 1, x, z); snd(fx, 'boom', 1, x, z); for (let i = 0; i < 3; i++) later(i * 110, () => { const w = wall(1, 1, HOLY, { rep: [34, 2], vel: [0.2, -1.6], cut: 0.3 }), f = R * (1.12 - i * 0.24); w.position.copy(G(x, z)); add(fx, w, 0.8, (k) => { const s = Math.max(0.01, f * out3(k * 1.6)); w.scale.set(s, (4.2 - i * 0.8) * Math.min(1, k * 5) * (1 - k * 0.7), s); melt(w, 0.3 + Math.max(0, k - 0.45) * 1.6); }); });
        beam(fx, x, z, { c: '#ffe07a', w: 1.7, life: 1 }); for (let k = 0; k < 8; k++) later(60 + k * 50, () => { const a = k / 8 * TAU; beam(fx, x + Math.cos(a) * R * 0.82, z + Math.sin(a) * R * 0.82, { c: '#ffd860', w: 0.5, h: 16, life: 0.7 }); });
        crack(fx, x, z, { r: R * 0.9, c: '#fff0a0', life: 2.8 }); slabs(fx, x, z, { n: 14, r: R * 0.55, h: 1.1, life: 1.7 }); shock(fx, x, z, '#ffd45a', R * 1.2, 4, 80); cut(fx, x, ty + 3, z, { ang: Math.PI / 2, len: 14, w: 1, c: '#ffd45a', life: 0.4 }); feathers(fx, x, ty + 1, z, { n: 26, r: R * 0.9 }); fx.flash(x, ty + 2, z, '#ffe9a0', 13, 0.6); fx.shakeCam(1.6); around(fx, x, z, R, (e) => lift(e, 1.4, 560));
      } });
      break;
    }
    // ---------------------------------------------------------------- Lebensquell
    case 'quell1':
      trail(fx, src, 'w', { from: 20, to: T + 60, c: '#4fd0dc', core: '#e8fffb', w: 0.3 });
      on(T - 110, () => { if (dst) { stream(fx, () => tip(), () => chest(dst), { ms: 130, r: 0.42, life: 0.36, keep: 0.34 }); later(130, () => { const p = chest(dst); drops(fx, p.x, p.y, p.z, 14, 4, 4); lotus(fx, { rx: dst.rx, rz: dst.rz, ry: dst.ry || 0 }, 0.95, { life: 0.9 }); fx.flash(p.x, p.y, p.z, '#8affd0', 3, 0.25); ring(fx, dst.rx, dst.rz, '#5fd6e0', 0.2, d.splash || 1.5, 0.35); }); } });
      on(T, () => { for (const a of (d.careN > 1 ? alliesNear(fx, src, 14).slice(0, d.careN) : [src])) { heal(fx, a, { n: 5 }); if (a !== src) stream(fx, () => tip(), () => chest(a), { ms: 200, r: 0.2, pal: ['#7dffa0', '#d8ffe4'] }); if (d.careWard) bubble(fx, a, 1.1, 0.9); } }); break;
    case 'quell2':
      trail(fx, src, 'w', { from: 60, to: T + 40, c: '#4fd0dc', core: '#e8fffb', w: 0.45, keep: 0.26 }); trail(fx, src, 'lh', { from: 60, to: T + 40, c: '#7dffc0', core: '#ffffff', w: 0.3, keep: 0.26 });
      on(T, () => { const px = src.rx, pz = src.rz; wave(fx, px, pz, R * 1.08, { h: 1.7, ms: 640 }); wave(fx, px, pz, R * 0.8, { h: 1, ms: 560, delay: 140 }); drops(fx, px, y0 + 0.8, pz, 26, 7, 6); mark(fx, 'lotus', px, pz, R * 0.9, { c: '#8affd0', life: 1.1, spin: 0.6, grow: 0.45 }); for (let k = 0; k < 10; k++) later(120 + k * 22, () => { const a = k / 10 * TAU; drops(fx, px + Math.cos(a) * R * 0.7, y0 + 0.9, pz + Math.sin(a) * R * 0.7, 3, 2.4, 4); }); for (const a of alliesNear(fx, src, R + 4)) later(160, () => heal(fx, a, { n: 7, c: '#8affd0' })); fx.shakeCam(0.25); }); break;
    case 'quell3':
      on(120, () => { mark(fx, 'lotus', src.rx, src.rz, 2.4, { c: '#ffd870', life: 1.4, spin: 0.8, follow: src }); });
      on(430, () => { for (const a of alliesNear(fx, src, 18)) { bubble(fx, a, big(d) ? 1.75 : 1.5, 2.2, true); wings(fx, a, { c: '#fff6d8', life: 2, size: a === src ? 2.9 : 2.2 }); feathers(fx, a.rx, (a.ry || 0) + 0.4, a.rz, { n: a === src ? 14 : 8, r: 1.3, c: '#fffbe8' }); icon(fx, a, TEX.shield(), { c: '#d8fff4', size: 0.95, life: 1.5 }); ring(fx, a.rx, a.rz, '#ffe07a', 0.4, 2.2, 0.5); } fx.flash(src.rx, y0 + 1.2, src.rz, '#fff0c0', 5, 0.4); }); break;
    case 'quell4':
      trail(fx, src, 'w', { from: 60, to: T + 40, c: '#4fd0dc', core: '#e8fffb', w: 0.35 }); on(T * 0.45, () => { const p = tip(); ring(fx, p.x, p.z, '#5fd6e0', 0.1, 1.1, 0.35); drops(fx, p.x, p.y, p.z, 5, 1.5, 2); });
      for (let k = 0; k < 4; k++) later(T * 0.4 + k * 60, () => ring(fx, x, z, '#8af0ea', 0.2, R * (0.3 + k * 0.2), 0.4));
      later(T, () => { const c2 = flow(new THREE.CylinderGeometry(1.5, 0.7, 1, 28, 1, true).translate(0, 0.5, 0), toon(WATER, { rep: [9, 3], vel: [0.2, -2.6], cut: 0.12, fade: [-0.85, 0.45, 0] })); c2.position.copy(G(x, z)); add(fx, c2, 0.9, (k) => { c2.scale.set(1, 6.2 * Math.sin(Math.min(1, k * 1.1 + 0.05) * Math.PI) ** 0.7 + 0.05, 1); melt(c2, 0.12 + Math.max(0, k - 0.55) * 1.4); }); drops(fx, x, ty + 1.6, z, 34, 5, 8); wave(fx, x, z, R, { h: 0.7, ms: 600 }); fx.flash(x, ty + 1.5, z, '#8affe0', 5, 0.35); }); break;
    case 'quell5':
      mark(fx, 'lotus', src.rx, src.rz, R * 0.55, { c: '#9dffb8', life: 2.9, spin: 0.35, grow: 0.6, follow: src }); mark(fx, 'lotus', src.rx, src.rz, R, { c: '#ffd0e8', life: 2.6, spin: -0.25, grow: 0.8, follow: src, a: 0.8 });
      on(T - 230, () => { const f = dir(yaw + Math.PI, 1.8), px = src.rx + f.x, pz = src.rz + f.z; lifeTree(fx, px, pz); lotus(fx, src, 2.5, { life: 2.3, open: 0.5, delay: 120 }); });
      on(T, () => {
        flash(fx, me, '#d8ffe4', 0.35, 420); snd(fx, 'holy', 0.9, src.rx, src.rz); const px = src.rx, pz = src.rz; wave(fx, px, pz, R * 1.05, { h: 1.6, ms: 850 }); shock(fx, px, pz, '#8affb0', R, 4, 130); fx.flash(px, y0 + 2, pz, '#a8ffc8', 5, 0.7); fx.shakeCam(0.7);
        for (const a of alliesNear(fx, src, 18)) { beam(fx, a.rx, a.rz, { c: '#8affb0', w: 0.8, life: 1.2 }); heal(fx, a, { n: 14 }); bubble(fx, a, 1.3, 1.1); } wings(fx, src, { c: '#d8ffe8', life: 1.8, size: 3.2 });
        bits(fx, petals().clone(), lum('#ffc0de', 0.45, { side: THREE.DoubleSide }), count(fx, 46), { life: 2.6, g: 1.3, drag: 0.5, spin: 3, spawn: () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.85; return { p: V(px + Math.cos(a) * r, y0 + 4 + Math.random() * 3, pz + Math.sin(a) * r), v: V(rnd(1), -0.4, rnd(1)), s: 0.16 + Math.random() * 0.14, w: Math.random() * 0.8 }; } });
        around(fx, px, pz, R, (e) => { pillar(fx, e.rx, e.rz, 0.55, 2.6, { pal: ['#2f9a4a', '#8aff9a', '#fffbd8'] }); });
      }); break;
    default: return false;
  }
  return true;
}
const lightLance = () => { const g = group(mesh(new THREE.ConeGeometry(0.19, 1.1, 4), white(), 0, 0, 0.75, Math.PI / 2), mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), gold(), 0, 0, -0.6, Math.PI / 2), mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 20), gold(), 0, 0, 0.18), glow('#ffe89a', 2.6)); for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.1, 0.6, 4), gold(), s * 0.3, 0, 0.3, Math.PI / 2, 0, s * -0.5)); return g; };
// Wasserblase als Schild
function bubble(fx, e, r, life, thick = false) {
  const a = ball(1, WATER, { rep: [9, 5], vel: [0.25, 0.5], cut: thick ? 0.5 : 0.58, op: 0.9 }), m = new THREE.Mesh(new THREE.SphereGeometry(0.97, 24, 16), new THREE.MeshBasicMaterial({ color: '#bffcf2', transparent: true, opacity: 0.22, depthWrite: false })), g = group(m, a);
  add(fx, g, life, (k, dt, d) => { g.visible = !e.dead; g.position.copy(chest(e, 0.5)); const p = d.t < 0.12 ? d.t / 0.12 * 1.15 : 1 + 0.15 * Math.max(0, 1 - (d.t - 0.12) * 6) + Math.sin(d.t * 6) * 0.02; g.scale.setScalar(r * Math.max(0.01, p)); melt(a, (thick ? 0.5 : 0.58) + Math.max(0, k - 0.8) * 2.5); m.material.opacity = 0.22 * Math.min(1, (1 - k) * 5); g.rotation.y = d.t * 0.6; });
}

// ================================================================== Geschosse und Einschläge
function launch(fx, d, src, dst, n) {
  if (dst.dead && n) return;
  const ms = fly(d, src, dst), yaw = Math.atan2(dst.rx - src.rx, dst.rz - src.rz), S = d.size || 1, hit = () => magicHit(fx, d, src, dst, n);
  switch (d.id) {
    case 'feuer1': { const p = muzzle(src), b = fireball(big(d) ? 1.3 : 1.1); airRing(fx, p, yaw, { r: 1, c: '#ffa040' }); fx.flash(p.x, p.y, p.z, '#ff8a2a', 2.5, 0.2); flight(fx, p, dst, b, ms, { arc: 0.5, spin: 6, onHit: hit, tick: (q) => { fx.particle({ map: TEX.flame(), tint: '#ff8a3a', x: q.x + rnd(0.2), y: q.y + rnd(0.2), z: q.z + rnd(0.2), vy: 1, s: 0.8, s1: 0.15, life: 0.35, rot: rnd(3) }); } }); break; }
    case 'frost1': { const p = muzzle(src, 'lh').add(V(0, 0.2, 0)), l = lance(big(d) ? 1.25 : 1.05); airRing(fx, p, yaw, { r: 1, c: '#bfeaff' }); flight(fx, p, dst, l, ms, { spin: 9, onHit: hit, tick: (q) => { fx.particle({ map: TEX.snow(), tint: '#e8f8ff', x: q.x, y: q.y, z: q.z, vx: rnd(1), vy: rnd(1), s: 0.4, s1: 0.1, life: 0.4, normal: true, spin: 5 }); } }); tracer(fx, l, '#8fd8ff', 0.16, ms / 1000); break; }
    case 'scharf1': { const p = muzzle(src), quick = d.look === 'schnell'; if (quick) { p.add(V(0, (n - 1) * 0.1, 0)); spark(fx, p, '#ffe28a', 1.4, 0.14); hoop(fx, p, yaw, { r: 0.7 + n * 0.15, life: 0.25 }); shoot(fx, p, dst, ms, { s: 1.7, w: 0.2, onHit: hit }); } else { shoot(fx, p, dst, ms, { s: 2.1, w: 0.34, onHit: hit }); for (let k = 0; k < 3; k++) hoop(fx, p.clone().add(dir(yaw, 0.4 + k * 0.8)), yaw, { r: 1.25 - k * 0.3, delay: k * 45, life: 0.45, spin: 3 }); line(fx, p, chest(dst), { c: '#fff2c0', w: 0.03, life: 0.3 }); } break; }
    case 'scharf3': {   // der Falke steigt und stößt herab
      const b = falcon(), p = muzzle(src, 'rh'), s = dir(yaw + Math.PI / 2, 1.6); b.scale.setScalar(1.6); let t0 = 0; const flap = b.userData.flap;
      flight(fx, p, dst, b, ms, { onHit: hit, path: (u, g) => { const q = p.clone().lerp(g, u); q.y += Math.sin(Math.min(1, u * 1.05) * Math.PI) * 2.2; return q.addScaledVector(s, Math.sin(u * Math.PI) * 0.7); }, tick: (q, dt, t, u) => { flap(t0 += dt, u > 0.62 ? 0.12 : 0.75); spark(fx, q, '#ffc23a', 0.4, 0.3); } }); tracer(fx, b, '#ffa51a', 0.4, ms / 1000, 0.24); break;
    }
    case 'scharf4': { const p = muzzle(src); if (src === fx.game.me) { fx.shakeCam(0.5); focusLines(fx, p.x, p.y, p.z, { size: 6 }); } shoot(fx, p, dst, ms, { c: '#ff5a2a', s: 2.6 * Math.sqrt(S), w: 0.6, spin: 40, ease: (u) => u ** 2.2, onHit: hit }); for (let k = 0; k < 4; k++) hoop(fx, p.clone().add(dir(yaw, 0.4 + k * 0.9)), yaw, { r: 1.7 - k * 0.25, c: '#ff4a22', delay: k * 40, life: 0.5 }); dust(fx, src.rx, src.rz, { r: 1, n: 12, sp: 5 }); break; }
    case 'gift1': { const p = muzzle(src); splat(fx, p.x, p.y, p.z, 0.4, { n: 5 }); shoot(fx, p, dst, ms, { c: '#7bd92c', s: 1.9, w: 0.32, onHit: hit, tick: (q) => { if (Math.random() < 0.7) fx.particle({ map: TEX.bubble(), x: q.x + rnd(0.15), y: q.y + rnd(0.15), z: q.z + rnd(0.15), vy: 0.6, s: 0.28, s1: 0.1, life: 0.5, normal: true }); if (Math.random() < 0.5) burst(fx, q.x, q.y, q.z, '#7ed63a', 1, 0.4, 0.16, 0.4, 0); } }); break; }
    default: { const p = muzzle(src); shoot(fx, p, dst, ms, { c: d.icon.c, onHit: hit }); }
  }
}
export function magicHit(fx, d, src, dst, n = 0) {
  const p = pos(dst), t = chest(dst), h = headOf(dst);
  switch (d.id) {
    case 'feuer1': blast(fx, p.x, p.z, Math.max(1.5, (d.splash || 2) * 0.72), { h: Math.min(1, h * 0.35) }); licks(fx, p.x, p.z, 1.1, 5, { h: 1.3 }); snd(fx, 'boom', 0.55, p.x, p.z); fx.shakeCam(0.35); break;
    case 'frost1': shards(fx, t.x, t.y, t.z, { n: 20, sp: 7, size: 0.17 }); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = 0.75 + (k % 2) * 0.45; crystal(fx, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, { h: 1.5 - (k % 2) * 0.5, w: 0.24, tx: Math.cos(a) * 0.6, tz: Math.sin(a) * 0.6, life: 0.7, delay: k * 10 }); } mark(fx, 'frost', p.x, p.z, d.splash || 1.6, { life: 1, spin: 0 }); if (d.splash) mist(fx, p.x, p.z, d.splash, 0.45); fx.flash(t.x, t.y, t.z, '#9fdcff', 3.5, 0.25); snd(fx, 'ice', 0.75, p.x, p.z); fx.shakeCam(0.3); break;
    case 'scharf1': if (d.look === 'schnell') { fx.particle({ map: TEX.star4(), x: t.x + rnd(0.3), y: t.y + rnd(0.3), z: t.z, s: 0.7, s1: 2, life: 0.16, tint: '#ffd45a' }); cut(fx, t.x, t.y + (n - 1) * 0.25, t.z, { ang: 0.5 - n * 0.5, len: 2.4, w: 0.22, c: '#ffcf4a', life: 0.2 }); } else { sign(fx, 'ziel', t, 0.9, { c: '#ffd45a', life: 0.4, from: 0.4, to: 1.5 }); for (const a of [0, Math.PI / 2]) cut(fx, t.x, t.y, t.z, { ang: a, len: 6, w: 0.55, c: '#ffb81a', life: 0.32 }); { const y = Math.atan2(p.x - src.rx, p.z - src.rz); for (let k = 0; k < 2; k++) hoop(fx, t.clone().add(dir(y, 0.5 + k * 0.7)), y, { r: 1.6 - k * 0.5, delay: k * 50, life: 0.45, move: 1 }); } ring(fx, p.x, p.z, '#ffc83a', 0.3, 2.2, 0.35); fx.sparks(t.x, t.y, t.z, '#ffe28a', 14, 8); fx.shakeCam(0.2); } snd(fx, 'hit', 0.5, p.x, p.z); break;
    case 'scharf3': { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.claw(), color: '#ffcf5a', transparent: true, depthTest: false })); c.position.copy(t); c.renderOrder = 22; add(fx, c, 0.35, (k) => { c.scale.setScalar(1.6 + out3(k * 3) * 1.2); c.material.opacity = 1 - k * k; }); feathers(fx, p.x, p.y, p.z, { n: 9, r: 0.9, c: '#ffd890' }); sign(fx, 'ziel', () => (dst.dead ? V(0, -50, 0) : chest(dst)), 1.35, { c: '#ff9a2a', life: 1.1, from: 2, to: 0.85, spin: 3 }); mark(fx, 'ziel', p.x, p.z, 1.5, { c: '#ff9a2a', life: 2.4, spin: 1.5, follow: dst }); icon(fx, dst, TEX.eye(), { c: '#ffffff', size: 1.15, life: 2 }); snd(fx, 'bell', 0.4, p.x, p.z); break; }
    case 'scharf4': { const q = V(p.x, p.y + h * 0.82, p.z); bang(fx, q.x, q.y, q.z, { c: '#ff4a2a', size: 4 }); focusLines(fx, q.x, q.y, q.z, { size: 8 }); cut(fx, q.x, q.y, q.z, { ang: 0.12, len: 11, w: 0.8, c: '#ff3a2a', life: 0.4 }); sign(fx, 'ziel', q, 1.1, { c: '#ff3a2a', life: 0.45, from: 0.6, to: 2.2 }); fx.sparks(q.x, q.y, q.z, '#ffe066', 24, 10); fx.flash(q.x, q.y, q.z, '#ff8a4a', 5, 0.3); ring(fx, p.x, p.z, '#ff7a3a', 0.4, 3, 0.35); fx.shakeCam(0.8); lift(dst, 0.7, 300); snd(fx, 'crit', 0.9, p.x, p.z); break; }
    case 'gift1': splat(fx, t.x, t.y, t.z, d.splash ? 1.5 : 1, { n: 16 }); skull(fx, V(p.x, p.y + h + 0.3, p.z), 0.42, 0.7); rise(fx, p.x, p.y + 0.4, p.z, TEX.bubble(), { n: 7, r: 1.2, size: 0.4, vy: 1.3, life: 0.9, delay: 30 }); snd(fx, 'wet', 0.5, p.x, p.z); break;
  }
}

// ================================================================== Meldungen vom Server
// Licht löst sich aus dem getroffenen Gegner und zieht in einem Bogen zum Verbündeten
export function blessing(fx, x, z, e) {
  const a = V(x, H(fx, x, z) + 1.1, z), side = Math.random() < 0.5 ? 1 : -1;
  for (let k = 0; k < count(fx, 3); k++) later(k * 70, () => {
    const o = group(mesh(new THREE.OctahedronGeometry(0.15), white()), glow('#ffd860', 1.1)), s = side * (k % 2 ? -1 : 1) * (0.8 + k * 0.25);
    flight(fx, a.clone(), e, o, 330, { spin: 10, path: (u, g) => { const p = a.clone().lerp(g, u), d = g.clone().sub(a).setY(0).normalize(), w = Math.sin(u * Math.PI); p.x += d.z * s * w; p.z -= d.x * s * w; p.y += w * 0.9; return p; }, onHit: () => { if (k) return; ring(fx, e.rx, e.rz, '#ffe07a', 0.2, 1.3, 0.35); rise(fx, e.rx, (e.ry || 0) + 0.3, e.rz, TEX.plus(), { n: 4, r: 0.6, size: 0.36, vy: 2, c: '#ffe9a0' }); } });
    tracer(fx, o, '#ffcf4a', 0.16, 0.36, 0.14);
  });
}
// Drei Siegel gesprochen: sechs Lichtschilde drehen sich um jeden aus der Gruppe
export function sealShield(fx, e) {
  const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(-0.3, 0.36); sh.lineTo(0, 0.46); sh.lineTo(0.3, 0.36); sh.lineTo(0.28, -0.08); sh.lineTo(0, -0.48); sh.lineTo(-0.28, -0.08);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), k % 2 ? gold() : white()), c = mesh(new THREE.OctahedronGeometry(0.1), k % 2 ? white() : gold(), 0, 0, 0.06), h = group(b, c); h.position.set(Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15); h.rotation.y = a; g.add(h); }
  add(fx, g, 1.7, (k, dt, d) => { g.visible = !e.dead; g.position.copy(chest(e, 0.5)); g.rotation.y = d.t * 2.6; g.scale.setScalar(Math.max(0.01, out3(d.t / 0.22) * Math.min(1, (1 - k) * 6)) * (1.35 - 0.35 * Math.min(1, d.t * 5))); });
  mark(fx, 'licht', e.rx, e.rz, 1.5, { c: '#ffcf4a', life: 1.3, spin: 1.2, follow: e }); snd(fx, 'bell', 0.35, e.rx, e.rz);
}
export function magicBurst(fx, m) {
  const y = H(fx, m.x, m.z), r = m.r || 2;
  switch (m.fx) {
    case 'zuenden':   // der Brand bricht als Feuersäule aus dem Ziel und wirft Glutbälle
      pillar(fx, m.x, m.z, r * 0.42, 3.6 + r, { life: 0.85 }); ['#ff5a14', '#ffd45a'].forEach((c, i) => helix(fx, V(m.x, y, m.z), V(m.x + 0.01, y + (4 + r), m.z), { r0: r * 0.6, r1: r * 0.6 * 0.55, turns: 1.8, w: 0.13 - i * 0.04, c, ms: 320, life: 0.6, phase: i * 3.14 })); mark(fx, 'sonne', m.x, m.z, r, { c: '#ff7a1a', life: 0.8, spin: 3 });
      for (let k = 0; k < count(fx, 6); k++) { const a = k / 6 * TAU + rnd(0.4), b = group(comet(0.13, 0.55, FIRE)), e = ground(fx, m.x + Math.cos(a) * r * 1.4, m.z + Math.sin(a) * r * 1.4); flight(fx, V(m.x, y + 1.2, m.z), e, b, 380 + k * 20, { arc: 2.2, onHit: () => licks(fx, e.x, e.z, 0.2, 2, { h: 0.8 }) }); }
      fx.flash(m.x, y + 1.5, m.z, '#ff9a2a', 5, 0.35); fx.scorch(m.x, m.z, r * 0.7, '#1a0a04', 2.5); fx.shakeCam(0.5); snd(fx, 'boom', 0.8, m.x, m.z); return true;
    case 'ausbruch': {   // Blasen schwellen an, dann ein Pilz aus Gift; platzen mehrere zugleich, trägt nur der erste den großen Pilz
      const now = performance.now(), solo = !(now - (fx.pilz || -1e9) < 150); if (solo) fx.pilz = now; else { splat(fx, m.x, y + 0.9, m.z, r * 0.6, { n: 14 }); cloud(fx, V(m.x, y + 0.9, m.z), { n: 4, r: r * 0.3, h: 0.5, pal: ['#5a2a9a', '#86dc38', '#e2ff9a'], tint: '#b070e8', life: 0.9, size: r * 0.24, dome: true, drift: 1, grow: 0.2 }); return true; }
      const col = flow(new THREE.CylinderGeometry(0.5, 0.95, 1, 18, 1, true).translate(0, 0.5, 0), toon(TOXIC, { rep: [7, 3], vel: [0.2, -2.4], cut: 0.12, fade: [-0.3, 0.2, 0] })); col.position.set(m.x, y, m.z); add(fx, col, 0.8, (k) => { col.scale.set(r * 0.4, (2 + r * 0.7) * out3(k * 3), r * 0.4); melt(col, 0.12 + Math.max(0, k - 0.4) * 1.5); });
      later(90, () => cloud(fx, V(m.x, y + 2.1 + r * 0.6, m.z), { n: 9, r: r * 0.62, h: 0.8, pal: ['#5a2a9a', '#86dc38', '#e2ff9a'], tint: '#b070e8', life: 1.1, size: r * 0.4, dome: true, drift: 1, grow: 0.2 })); splat(fx, m.x, y + 0.9, m.z, r * 0.8, { n: 26 }); skull(fx, V(m.x, y + 3 + r * 0.6, m.z), 0.5 + r * 0.14, 1);
      for (let k = 0; k < 6; k++) later(k * 40, () => { const a = k * 1.05, b = mesh(new THREE.SphereGeometry(1, 12, 9), lum('#a8f05a', 0.4, { transparent: true, opacity: 0.8 }), m.x + Math.cos(a) * r * 0.7, y + 0.3, m.z + Math.sin(a) * r * 0.7); add(fx, b, 0.36, (q) => { b.scale.setScalar(0.1 + q * 0.45); b.visible = q < 0.92; }); later(340, () => burst(fx, b.position.x, y + 0.4, b.position.z, '#b8ff6a', 5, 3, 0.25, 0.35)); });
      shock(fx, m.x, m.z, '#7bd92c', r, 2, 80); fx.shakeCam(0.5); snd(fx, 'wet', 0.8, m.x, m.z); return true;
    }
    case 'schnapp':   // Dornenranken schlagen als Käfig zusammen
      fx.zones?.get(m.id)?.(); for (let k = 0; k < 9; k++) vine(fx, m.x, m.z, k / 9 * TAU + rnd(0.1), { r: r * (0.62 + (k % 2) * 0.3), h: 2.2 + (k % 3) * 0.5, delay: (k % 3) * 35, life: 1.75 }); jaws(fx, m.x, m.z); mark(fx, 'gift', m.x, m.z, r, { c: '#8a48dc', life: 1.5, spin: 1.4 }); splat(fx, m.x, y + 0.4, m.z, r * 0.5, { n: 18 }); shock(fx, m.x, m.z, '#b8ff6a', r, 2, 70); dust(fx, m.x, m.z, { r: 1.2, n: 12, sp: 5 }); fx.shakeCam(0.5); snd(fx, 'metal', 0.8, m.x, m.z); return true;
    case 'gift': splat(fx, m.x, y + 0.7, m.z, m.r * 0.5, { n: 24 }); skull(fx, V(m.x, y + 2.2, m.z), 0.8, 1); shock(fx, m.x, m.z, '#7bd92c', m.r, 2, 110); rise(fx, m.x, y + 0.3, m.z, TEX.bubble(), { n: 14, r: m.r * 0.7, size: 0.55, vy: 1.8, life: 1, delay: 12 }); return true;
    case 'blitz': strike(fx, m.x, m.z, { w: 0.1, h: 6.5, size: 1, arcs: 3 }); snd(fx, 'thunder', 0.3, m.x, m.z); return true;
  }
  return false;
}
// eingefroren: Eisblock mit Zacken, zerspringt am Ende
export function frozen(fx, e, life) {
  const h = headOf(e), g = new THREE.Group(), mat = iceMat(0.62), w = h * 0.36;
  g.add(new THREE.Mesh(crystalGeo(w * 1.25, h * 1.25), mat));
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, m = new THREE.Mesh(crystalGeo(w * 0.5, h * (0.55 + (k % 2) * 0.25)), mat); m.position.set(Math.cos(a) * w, 0, Math.sin(a) * w); m.rotation.set(Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35); g.add(m); }
  let broke = false;
  add(fx, g, life + 0.05, (k, dt, d) => { g.position.set(e.rx, e.ry || 0, e.rz); g.scale.setScalar(Math.max(0.01, out3(d.t / 0.14))); if (!broke && (d.t >= life || e.dead)) { broke = true; g.visible = false; shards(fx, e.rx, (e.ry || 0) + h * 0.5, e.rz, { n: 16, sp: 5, size: 0.16, r: w }); snd(fx, 'ice', 0.4, e.rx, e.rz); } });
}
// Fangeisen, das zuschnappt (open = liegt gespannt am Boden)
function trapModel() {
  const g = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: '#8a94a0', emissive: '#2a3038', flatShading: true }), wood = lum('#6a9a3a', 0.25), H2 = [];
  for (const s of [1, -1]) { const h = new THREE.Group(); h.add(mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 18, Math.PI), steel, 0, 0, 0, 0, 0, 0)); for (let k = 0; k < 7; k++) { const a = (k + 0.5) / 7 * Math.PI; h.add(mesh(new THREE.ConeGeometry(0.075, 0.34, 5), steel, Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.17 * s, s * Math.PI / 2)); } g.add(h); H2.push([h, s]); }
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.09, 10), wood, 0, 0.05)); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.add(mesh(new THREE.TorusGeometry(0.42, 0.045, 5, 12, 2.2), wood, Math.cos(a) * 0.85, 0.03, Math.sin(a) * 0.85, Math.PI / 2, 0, a)); }
  g.userData.close = (u) => { for (const [h, s] of H2) h.rotation.x = s * (1.5 - 1.25 * u); }; g.userData.close(0);
  return g;
}
function jaws(fx, x, z) { const t = trapModel(); t.position.copy(ground(fx, x, z, 0.08)); t.scale.setScalar(1.5); add(fx, t, 1.6, (k, dt, d) => { t.userData.close(Math.min(1, d.t / 0.07)); if (k > 0.85) t.scale.setScalar(1.5 * Math.max(0.01, (1 - k) / 0.15)); }); }

// Boden, der eine Weile weiterwirkt; fx.zones hält das vorzeitige Ende (Falle ausgelöst)
export function magicZone(fx, m, far) {
  const y = H(fx, m.x, m.z), life = m.ms / 1000, r = m.r, at = V(m.x, y + 0.09, m.z); let off = false;
  const zone = (o, f) => { add(fx, o, life, (k, dt, d) => { o.visible = !off; if (!off && k < 1) f(Math.min(1, d.t / 0.4) * Math.min(1, (1 - k) * life / 0.5), d.t, dt); }); return o; };
  const each = (s, f) => { const t = () => { if (off || (performance.now() - t0) > m.ms - 400) return; if (!far(fx, m.x, m.z)) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * r * 0.92, x = m.x + Math.cos(a) * q, z = m.z + Math.sin(a) * q; f(x, H(fx, x, z), z, a); } later(s * 1000 / Math.max(0.4, fx.q), t); }, t0 = performance.now(); t(); };
  switch (m.k) {
    case 'teppich': {
      const a = disc(r, ['#8a1a08', '#ff6a1a', '#ffd45a'], { rep: [14, 4], vel: [0.12, 0.3], cut: 0.34 }), b = wall(r, 1.05, FIRE, { rep: [Math.round(r * 9), 2] }), g = group(a, b); g.position.copy(at); zone(g, (o) => { melt(a, 0.34 + (1 - o) * 0.7); melt(b, 0.32 + (1 - o) * 0.7); });
      each(0.12, (x, h, z) => { licks(fx, x, z, 0.1, 1, { h: 0.8 + Math.random() * 1.1, life: 0.7 }); if (Math.random() < 0.3) spark(fx, V(x, h + 0.4, z), '#ffb04a', 0.35, 0.9, { vy: 2.4 }); }); break;
    }
    case 'giftwolke': {
      const a = disc(r, TOXIC, { rep: [12, 4], vel: [0.1, 0.22], cut: 0.44 }); a.position.copy(at); zone(a, (o) => melt(a, 0.44 + (1 - o) * 0.6));
      cloud(fx, V(m.x, y + (m.boss ? 0.15 : 0.35), m.z), { n: m.boss ? 11 : 17, r: r * 0.92, h: m.boss ? 0.45 : 1.1, pal: ['#4f9a24', '#8fe03e', '#dcff9a'], tint: '#a868e0', op: m.boss ? 0.2 : 0.42,   /* beim Boss flacher, damit man sich und den Rand sieht */ life, size: 1, dome: true, drift: 0.22 });
      each(0.16, (x, h, z) => { fx.particle({ map: TEX.bubble(), x, y: h + 0.2, z, vy: 1.3, s: 0.42, s1: 0.2, life: 1, normal: true }); if (Math.random() < 0.1) skull(fx, V(x, h + 1.2, z), 0.32, 1); }); break;
    }
    case 'falle': { const t = trapModel(); t.position.copy(at); zone(t, (o, s) => { t.scale.setScalar(1.15 * Math.max(0.01, o)); t.position.y = at.y + Math.sin(s * 3) * 0.015; }); mark(fx, 'gift', m.x, m.z, r * 0.9, { c: '#8a48dc', life: 1.2, a: 0.6 }); break; }
    case 'bann': {
      const a = disc(r, HOLY, { rep: [12, 4], vel: [0.06, -0.2], cut: 0.6 }), w = wall(r * 0.98, 1.7, HOLY, { rep: [30, 1.6], vel: [0.1, -0.7], cut: 0.5, op: 0.6 }), g = group(a, w); g.position.copy(at); zone(g, (o) => { melt(a, 0.6 + (1 - o) * 0.5); melt(w, 0.5 + (1 - o) * 0.6); }); mark(fx, 'licht', m.x, m.z, r, { c: '#ffc93a', life, spin: 0.35, grow: 0.3 });
      each(0.2, (x, h, z) => fx.particle({ map: TEX.star4(), tint: '#ffe07a', x, y: h + 0.2, z, vy: 1.8, s: 0.5, s1: 0.1, life: 1 }));
      // wer in der Kampfzone steht, trägt eine Lichtkrone aus kleinen Klingen
      each(0.45, () => { for (const e of fx.game.ents.values()) if (e.k === 'p' && !e.dead && Math.hypot(e.rx - m.x, e.rz - m.z) < r) for (let k = 0; k < 3; k++) { const w = k * 2.1 + performance.now() / 300; fx.particle({ map: TEX.star4(), tint: '#ffcf4a', x: e.rx + Math.cos(w) * 0.6, y: (e.ry || 0) + 0.4, z: e.rz + Math.sin(w) * 0.6, vy: 2.4, s: 0.42, s1: 0.1, life: 0.6 }); } }); break;
    }
    case 'quelle': {
      const a = disc(r, WATER, { rep: [12, 5], vel: [0.05, 0.4], cut: 0.1, op: 0.82 }), b = disc(r * 0.98, ['#8af0ea', '#d8fffb', '#ffffff'], { rep: [16, 5], vel: [-0.08, 0.7], cut: 0.68 }), j = flow(new THREE.CylinderGeometry(0.62, 0.3, 1.9, 18, 1, true).translate(0, 0.95, 0), toon(WATER, { rep: [6, 3], vel: [0.2, -2.6], cut: 0.18, fade: [-0.35, 0.25, 0] })); b.position.y = 0.03; const g = group(a, b, j); g.position.copy(at); zone(g, (o, t) => { const s = 0.3 + 0.7 * o; a.scale.set(s, 1, s); b.scale.set(s, 1, s); melt(a, 0.1 + (1 - o) * 0.5); j.scale.set(1, o * (1 + Math.sin(t * 5) * 0.12) + 0.01, 1); });
      for (let k = 0; k < 4; k++) { const w = k * 1.57 + 0.5; lotus(fx, V(m.x + Math.cos(w) * r * 0.66, y + 0.1, m.z + Math.sin(w) * r * 0.66), 0.6, { life: life - 0.3, delay: 120 + k * 90, open: 0.5, c: k % 2 ? '#ffb8dc' : '#ffe0a8' }); }
      each(0.2, (x, h, z) => { if (Math.random() < 0.6) fx.particle({ map: TEX.plus(), x, y: h + 0.3, z, vy: 1.5, s: 0.38, s1: 0.2, life: 1, normal: true }); drops(fx, m.x, y + 1.9, m.z, 2, 2.2, 3.4); }); break;
    }
    default: ring(fx, m.x, m.z, '#ffffff', 0.4, r, 0.6);
  }
  if (m.id) { fx.zones ||= new Map(); fx.zones.set(m.id, () => { off = true; fx.zones.delete(m.id); }); later(m.ms + 200, () => fx.zones.delete(m.id)); }
  return true;
}
// Sprung auf das nächste Ziel: Blitz beim Magier, Wasser beim Heiler
export function magicChain(fx, a, b, id) {
  if (id?.startsWith('quell')) { stream(fx, () => chest(a), () => chest(b), { ms: 200, r: 0.3 }); later(200, () => { const p = chest(b); drops(fx, p.x, p.y, p.z, 9, 3, 3); }); return; }
  zap(fx, () => [chest(a), chest(b)], null, { w: 0.09, life: 0.4, seg: 10, jag: 0.8, flicks: 5, forks: 3 }); if (b.k) crawl(fx, b, 4, 380); const p = chest(b); mark(fx, 'blitz', b.rx, b.rz, 1.1, { c: '#b98aff', life: 0.5, spin: 5, grow: 0.05 }); fx.sparks(p.x, p.y, p.z, YEL, 8, 6);
}

// normaler Angriff mit Bogen, Stab oder Priesterstab: derselbe Weg wie die Fertigkeiten, nur klein und leise
const ORB = ['#5a2ad0', '#a878ff', '#f4e8ff'];
export function autoShot(fx, src, dst, kind, ms) {
  const bow = kind === 'arrow', wait = Math.min(bow ? 250 : 300, ms * 0.55);
  if (bow && src.action) src.action.releaseMs = wait;
  later(wait, () => {
    if (src.dead) return;
    const p = muzzle(src), holy = kind === 'holy', c = bow ? '#ffd890' : holy ? '#ffcb3a' : '#8a52ff';
    const o = bow ? group(arrowModel('#ffe0a0', 1.5)) : holy ? group(mesh(new THREE.OctahedronGeometry(0.2), white()), mesh(new THREE.OctahedronGeometry(0.13), gold(), 0, 0, -0.32), glow('#ffd860', 1.5)) : group(comet(0.2, 0.85, ORB), glow('#b890ff', 1.4));
    if (holy) o.children[0].scale.z = 1.9;
    flight(fx, p, dst, o, Math.max(90, ms - wait), { spin: bow ? 12 : 8, onHit: (t) => {
      fx.particle({ map: TEX.star4(), x: t.x, y: t.y, z: t.z, s: 0.5, s1: bow ? 1.5 : 2, life: 0.18, tint: c });
      if (!bow) ring(fx, t.x, t.z, c, 0.15, 1, 0.25);
    } });
    tracer(fx, o, c, bow ? 0.13 : 0.2, ms / 1000, 0.1);
  });
}
