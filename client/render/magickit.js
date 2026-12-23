// Bausteine für Zauber, Pfeile und Heilung: Feuer, Wasser und Gift aus einem Comic-Shader, Kristalle, Blitze, Wolken, Schlangen, Bodensiegel.
// Alles deckend gezeichnet (nicht nur leuchtend), damit die Farben auch auf hellem Gras stehen bleiben.
import * as THREE from 'three';
import { TEX, V, later, add, glowMat, H, pos, ctex } from './skillfx.js';
import { edge } from './meleefx.js';

export const TAU = Math.PI * 2;
export const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
// weich ein- und ausblenden (Anteile der Lebenszeit)
export const inout = (k, a = 0.15, b = 0.25) => Math.max(0, Math.min(1, k / a, (1 - k) / b));
export const out3 = (k) => 1 - (1 - Math.min(1, k)) ** 3;
export const count = (fx, n) => Math.max(2, Math.round(n * fx.q));

// ------------------------------------------------------------------ Comic-Shader: fließendes Rauschen in drei Farbstufen
// puff bläht Kugeln zu Wolkenballen auf, shade gibt ihnen Licht von oben und einen dunklen Rand
const VERT = `varying vec2 vU; varying vec3 vN; uniform float swap, puff, t;
void main(){
  vU = swap > .5 ? uv.yx : uv; vec3 p = position, n = normalize(normal);
  if (puff > 0.) { vec3 q = normalize(position) * 3.3; p *= 1. + puff * (abs(sin(q.x + t * 2.)) + abs(sin(q.y - t * 1.6 + 1.)) + abs(sin(q.z + t * 1.3 + 2.)) - 1.4); }
  vN = normalize(normalMatrix * n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const FRAG = `varying vec2 vU; varying vec3 vN; uniform float t, cut, op, shade; uniform vec3 A, B, C, fade; uniform vec2 rep, vel;
float h(vec2 p){ p = vec2(mod(p.x, rep.x), mod(p.y, 97.)); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = vU * rep + vel * t;
  float v = n(p) * .62 + n(p * 2. + 5.) * .38 + fade.x * vU.y + fade.y + fade.z * abs(vU.y - .5) - cut;
  if (v < 0.) discard;
  float w = v + shade * (vN.y * .3 - .12);
  vec3 c = mix(A, B, smoothstep(.11, .14, w)); c = mix(c, C, smoothstep(.4, .44, w));
  if (shade > 0.) c = mix(A, c, smoothstep(.2, .28, abs(vN.z)));
  gl_FragColor = vec4(c, op);
  #include <colorspace_fragment>
}`;
// fade: [Verlauf entlang der Strömung, Grundwert, Mitte]; cut = ab wann das Muster Löcher bekommt (hochziehen löst es auf)
export function toon([a, b, c], { rep = [6, 3], vel = [0, -1], cut = 0.3, fade = [0, 0, 0], op = 1, swap = false, puff = 0, shade = 0, side = THREE.DoubleSide } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side,
    uniforms: { t: { value: 0 }, cut: { value: cut }, op: { value: op }, swap: { value: swap ? 1 : 0 }, puff: { value: puff }, shade: { value: shade }, A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) }, C: { value: new THREE.Color(c) }, rep: { value: new THREE.Vector2(...rep) }, vel: { value: new THREE.Vector2(...vel) }, fade: { value: new THREE.Vector3(...fade) } },
  });
}
export const FIRE = ['#c22a0c', '#ff7d1c', '#ffe47c'], SUN = ['#f0560c', '#ffa51e', '#ffee9a'], WATER = ['#1678b0', '#3fc6dc', '#dcfffa'], TOXIC = ['#5a2a9a', '#7bd92c', '#e2ff86'], STORM = ['#6a3fe0', '#c9a2ff', '#fffbe0'], ICE = ['#4aa8e8', '#a6e2ff', '#ffffff'], HOLY = ['#d8860c', '#ffcb3a', '#fff6cc'];
export function flow(geo, mat, order = 14) {
  const m = new THREE.Mesh(geo, mat); m.renderOrder = order;
  m.onBeforeRender = () => { mat.uniforms.t.value = (performance.now() / 1000) % 500; };
  return m;
}
const P2 = (list) => list.map(([a, b]) => new THREE.Vector2(a, b));
// Formen: Kugel, Komet (Kopf nach +Z), Ringwand, Scheibe (Muster läuft radial), Strahl nach +Z, Flammenzunge
export const ball = (r, pal, o = {}) => flow(new THREE.SphereGeometry(r, 40, 24), toon(pal, { rep: [7, 4], vel: [0.4, -0.9], cut: 0.05, shade: 1, ...o }));
export const comet = (r, l, pal, o = {}) => flow(new THREE.LatheGeometry(P2([[0.01, -l], [r * 0.4, -l * 0.62], [r * 0.82, -l * 0.25], [r, 0], [r * 0.86, r * 0.52], [r * 0.5, r * 0.87], [0.01, r]]), 22).rotateX(Math.PI / 2), toon(pal, { rep: [6, 4], vel: [0.3, 3.2], cut: 0.3, fade: [1.0, -0.22, 0], ...o }));
export const wall = (r, h, pal, o = {}) => flow(new THREE.CylinderGeometry(r, r * (o.foot ?? 0.96), h, 44, 1, true).translate(0, h / 2, 0), toon(pal, { rep: [Math.max(8, Math.round(r * 7)), 2.4], vel: [0.25, -1.7], cut: 0.3, fade: [-0.95, 0.62, 0], ...o }));
export const disc = (r, pal, o = {}) => flow(new THREE.LatheGeometry(P2([[r, 0], [r * 0.75, 0], [r * 0.5, 0], [r * 0.25, 0], [0.01, 0]]), 44), toon(pal, { rep: [Math.max(6, Math.round(r * 3)), 3], vel: [0.1, 0.35], cut: 0.42, ...o }), 6);
export const jet = (r0, r1, l, pal, o = {}) => flow(new THREE.CylinderGeometry(r1, r0, l, 26, 6, true).translate(0, l / 2, 0).rotateX(Math.PI / 2), toon(pal, { rep: [7, 2.6], vel: [0.5, -4.2], cut: 0.3, fade: [-0.75, 0.5, 0], ...o }));
export const tongue = (w, h, pal = FIRE, o = {}) => flow(new THREE.LatheGeometry(P2([[0.01, 0], [w * 0.8, h * 0.06], [w, h * 0.22], [w * 0.72, h * 0.5], [w * 0.3, h * 0.8], [0.01, h]]), 12), toon(pal, { rep: [4, 2], vel: [0, -2.2], cut: 0.22, fade: [-0.5, 0.35, 0], ...o }));

// ------------------------------------------------------------------ feste, leuchtende Körper
export const lum = (c, e = 0.5, o = {}) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e, ...o });
export const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
export function glow(c, s) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star4(), color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; }
export function group(...o) { const g = new THREE.Group(); g.add(...o); return g; }

// viele kleine Körper in einem Zug: Splitter, Pfeile, Blätter, Tropfen. spawn(i) → { p, v, s, w: Verzögerung in s }
export function bits(fx, geo, mat, n, { life = 1, g = 9, drag = 0, dir = false, stick = false, fade = 0.25, spin = 8, spawn }) {
  const m = new THREE.InstancedMesh(geo, mat, n), L = [], q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = V(), Z = V(0, 0, 1), D = V();
  for (let i = 0; i < n; i++) { const b = spawn(i); L.push({ p: b.p, v: b.v, s: b.s ?? 1, w: b.w || 0, q: b.q || new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(3), rnd(3), rnd(3))), a: V(rnd(), rnd(), rnd()).normalize(), r: rnd(spin), f: b.floor ?? H(fx, b.p.x, b.p.z) }); }
  m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  add(fx, m, life, (k, dt, d) => {
    if (k >= 1) return;
    const e = k > 1 - fade ? (1 - k) / fade : 1;
    L.forEach((b, i) => {
      const on = d.t >= b.w;
      if (on && !b.done) {
        b.v.y -= g * dt; if (drag) b.v.multiplyScalar(Math.max(0, 1 - drag * dt));
        b.p.addScaledVector(b.v, dt);
        if (dir) b.q.setFromUnitVectors(Z, D.copy(b.v).normalize()); else b.q.multiply(q.setFromAxisAngle(b.a, b.r * dt));
        if (b.p.y < b.f + (stick ? 0.25 : 0.05)) { b.p.y = b.f + (stick ? 0.25 : 0.05); if (stick) b.done = true; else { b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.r *= 0.5; } }
      }
      m.setMatrixAt(i, M.compose(b.p, b.q, S.setScalar(on ? b.s * e : 0.0001)));
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return m;
}
export const shardMat = (c = '#a8e2ff', e = '#1f86e4') => new THREE.MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: 0.6, flatShading: true });
export function shards(fx, x, y, z, { n = 14, sp = 6, size = 0.16, life = 0.9, r = 0.4, c, e, up = 3 } = {}) {
  bits(fx, new THREE.TetrahedronGeometry(1, 0).scale(0.6, 1.5, 0.6), shardMat(c, e), count(fx, n), { life, g: 14, spawn: () => { const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.7); return { p: V(x + Math.cos(a) * r * Math.random(), y + rnd(r), z + Math.sin(a) * r * Math.random()), v: V(Math.cos(a) * v, up * (0.4 + Math.random()), Math.sin(a) * v), s: size * (0.5 + Math.random()) }; } });
}

// ------------------------------------------------------------------ Eis
export const crystalGeo = (w, h) => new THREE.LatheGeometry(P2([[0.001, 0], [w * 0.75, 0], [w, h * 0.62], [0.001, h]]), 6);
export function iceMat(o = 0.94) { return new THREE.MeshLambertMaterial({ color: '#9adcff', emissive: '#1c74dc', emissiveIntensity: 0.62, flatShading: true, transparent: true, opacity: o }); }
// Kristall schießt aus dem Boden und zerspringt am Ende
export function crystal(fx, x, z, { h = 1.6, w = 0.32, tx = 0, tz = 0, life = 1, delay = 0, burst = true, rise = 0.09 } = {}) {
  later(delay, () => {
    const y = H(fx, x, z), g = new THREE.Group(), mat = iceMat(), big = new THREE.Mesh(crystalGeo(w, h), mat);
    g.add(big);
    for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, m = new THREE.Mesh(crystalGeo(w * 0.5, h * 0.5), mat); m.position.set(Math.cos(a) * w * 0.8, 0, Math.sin(a) * w * 0.8); m.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); g.add(m); }
    g.position.set(x, y - 0.1, z); g.rotation.set(tz, Math.random() * 3, -tx, 'XZY');
    let broke = false;
    add(fx, g, life + 0.05, (k, dt, d) => {
      const u = Math.min(1, d.t / rise), e = u < 1 ? out3(u) * 1.12 : 1 + Math.max(0, 0.12 - (d.t - rise) * 1.2);
      g.scale.set(0.6 + 0.4 * Math.min(1, e), Math.max(0.01, e), 0.6 + 0.4 * Math.min(1, e));
      if (d.t >= life && !broke) { broke = true; g.visible = false; if (burst) shards(fx, x + tx * h * 0.5, y + h * 0.45, z + tz * h * 0.5, { n: 3 + h * 2, sp: 3 + h, size: 0.08 + w * 0.3, r: w * 1.5, life: 0.7 }); }
    });
  });
}

// ------------------------------------------------------------------ Blitz: gezackt, heller Kern mit violettem Rand
export function zap(fx, a, b, { w = 0.09, life = 0.28, jag = 0.55, c = '#fff48a', rim = '#7434f0', flicks = 3, forks = 2 } = {}) {
  const seg = 16, N = seg + forks * 5, geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), mat = (col, side) => new THREE.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false, side }), core = new THREE.InstancedMesh(geo, mat(c, THREE.FrontSide), N), hull = new THREE.InstancedMesh(geo.clone(), mat(rim, THREE.BackSide), N);
  const g = group(hull, core), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), S = V(), mid = V(), dir = V();
  core.frustumCulled = hull.frustumCulled = false; core.renderOrder = 18; hull.renderOrder = 17;
  const get = typeof a === 'function' ? a : () => [a, b];
  const put = (i, p, r, th) => { dir.subVectors(r, p); const L = dir.length() || 0.001, o = th * 1.55 + 0.02; q.setFromUnitVectors(up, dir.divideScalar(L)); mid.addVectors(p, r).multiplyScalar(0.5); core.setMatrixAt(i, M.compose(mid, q, S.set(th, L + th * 0.7, th))); hull.setMatrixAt(i, M.compose(mid, q, S.set(o, L + o * 0.9, o))); };
  const shape = () => {   // Mittelpunkte immer feiner verschieben: großer Schwung, kleine Zacken
    const [p, r] = get(), L = p.distanceTo(r); let pts = [p.clone(), r.clone()], j = Math.min(1.5, L * 0.2) * (0.55 + jag * 0.6);
    for (let l = 0; l < 4; l++) { const n = [pts[0]]; for (let i = 1; i < pts.length; i++) n.push(pts[i - 1].clone().lerp(pts[i], 0.5 + rnd(0.12)).add(V(rnd(j), rnd(j * 0.7), rnd(j))), pts[i]); pts = n; j *= 0.56; }
    let n = 0;
    for (let i = 0; i < seg; i++) put(n++, pts[i], pts[i + 1], w * (1.15 - 0.6 * i / seg));
    for (let f = 0; f < forks; f++) { let o = pts[2 + Math.floor(Math.random() * 11)].clone(); const v = r.clone().sub(p).normalize().multiplyScalar(L * 0.06).add(V(rnd(L * 0.07), rnd(L * 0.03), rnd(L * 0.07))); for (let i = 0; i < 5; i++) { const s = L * 0.035, e = o.clone().add(v).add(V(rnd(s), rnd(s), rnd(s))); put(n++, o, e, w * (0.5 - i * 0.09)); o = e; } }
    core.instanceMatrix.needsUpdate = hull.instanceMatrix.needsUpdate = true;
  };
  let slot = -1;
  add(fx, g, life, (k) => { if (k >= 1) return; const s = Math.floor(k * flicks); if (s !== slot) { slot = s; shape(); } const o = (k * flicks) % 1 < 0.72 ? 1 : 0.25; core.material.opacity = o; hull.material.opacity = o * 0.92; });
}

// ------------------------------------------------------------------ Wolken aus Kugeln
// pal = [Schatten, Farbe, Licht]; dome = Kuppel am Boden, open = zur Kamera hin frei (Wolke am Himmel verdeckt das Ziel nicht), hole = freie Mitte (Anteil von r), Rückgabe setzt ein Aufleuchten
const CV = `varying vec3 vN; varying float vT, vL; uniform float t;
void main(){ vec3 n = normalize(position), q = n * 3.6 + float(gl_InstanceID) * 1.7; vL = abs(sin(q.x + t)) + abs(sin(q.y - t * .8)) + abs(sin(q.z + t * .6)); vec3 p = position * (.86 + .13 * vL); vT = mod(float(gl_InstanceID), 3.) < .5 ? 1. : 0.; vN = normalize(normalMatrix * mat3(instanceMatrix) * n); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }`;
const CF = `varying vec3 vN; varying float vT, vL; uniform vec3 A, B, C, D; uniform float op, lit; void main(){ float l = vN.y * .5 + vN.x * .16 + vN.z * .3 + (vL - 1.9) * .26; vec3 b = mix(B, D, vT * .75), c = mix(A, b, smoothstep(-.4, .02, l)); c = mix(c, C, smoothstep(.3, .52, l)); gl_FragColor = vec4(mix(c, vec3(.95, .9, 1.), lit), op);
  #include <colorspace_fragment>
}`;
export function cloud(fx, at, { n = 11, r = 2.4, h = 0.9, pal = ['#3a2f66', '#6a5a9e', '#a99ad8'], tint = null, op = 1, life = 2, size = 1, dome = false, hole = 0, drift = 0.12, grow = 0.35, open = false } = {}) {
  n = Math.max(6, Math.round(n * 1.7 * (0.5 + fx.q / 2)));
  const mat = new THREE.ShaderMaterial({ vertexShader: CV, fragmentShader: CF, transparent: op < 1, depthWrite: true, uniforms: { t: { value: 0 }, lit: { value: 0 }, op: { value: op }, A: { value: new THREE.Color(pal[0]) }, B: { value: new THREE.Color(pal[1]) }, C: { value: new THREE.Color(pal[2]) }, D: { value: new THREE.Color(tint || pal[1]) } } });
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 5), mat, n), L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = V(), P = V(), W = V();
  for (let i = 0; i < n; i++) { const a = i * 2.4, u = Math.sqrt((i + 0.4) / n), d = (hole + (1 - hole) * u) * r; L.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: dome ? h * (1 - u * u) * (0.25 + Math.random() * 0.75) : rnd(h * 0.4) + (hole ? 0 : (1 - u) * h * 0.5), s: size * 0.78 * (0.7 + Math.random() * 0.6) * (1.2 - u * 0.5), f: Math.random() * TAU }); }
  m.frustumCulled = false; m.renderOrder = op < 1 ? 12 : 0;
  add(fx, m, life, (k, dt, d) => {
    if (k >= 1) return;
    const p = at.rx !== undefined ? P.set(at.rx, (at.ry || 0) + (at.up || 0), at.rz) : P.copy(at), g = Math.min(1, out3(d.t / grow), (1 - k) * life / 0.4), a = d.t * drift, c = Math.cos(a), s = Math.sin(a);
    mat.uniforms.t.value = d.t;
    const cam = fx.game.s3d.camera.position, cx = cam.x - p.x, cz = cam.z - p.z, cl = Math.hypot(cx, cz) || 1;
    L.forEach((b, i) => { const X = b.x * c - b.z * s, Z = b.x * s + b.z * c, o = open ? Math.max(0, Math.min(1, 0.85 - (X * cx + Z * cz) / cl / r * 2.2)) : 1; m.setMatrixAt(i, M.compose(W.set(p.x + X, p.y + b.y + Math.sin(d.t * 1.7 + b.f) * 0.1, p.z + Z), q, S.setScalar(Math.max(0.001, b.s * g * o * (1 + Math.sin(d.t * 2.3 + b.f) * 0.06))))); });
    m.instanceMatrix.needsUpdate = true;
  });
  return (v) => { mat.uniforms.lit.value = v; };
}

// ------------------------------------------------------------------ Schlange: Körper aus Kugeln entlang path(u, t), u = 0 Kopf … 1 Schwanz
export function snake(fx, path, { n = 34, r = 0.16, c = '#6fc832', belly = '#d8ff8a', band = '#2f7d22', life = 1.2, end = null } = {}) {
  const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), lum('#ffffff', 0), n), col = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = V();
  body.material.emissive.set(c); body.material.emissiveIntensity = 0.28; body.frustumCulled = false;
  for (let i = 0; i < n; i++) body.setColorAt(i, col.set(i % 5 < 2 ? band : c));
  const head = new THREE.Group(), skin = lum(c, 0.3), pale = lum(belly, 0.3), dark = new THREE.MeshBasicMaterial({ color: '#2a0a3a' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), eye = new THREE.MeshBasicMaterial({ color: '#ffd21a' });
  const top = mesh(new THREE.SphereGeometry(1, 14, 10), skin, 0, 0.35, 0.5, -0.25); top.scale.set(1.3, 0.62, 1.7);
  const jaw = mesh(new THREE.SphereGeometry(1, 12, 8), pale, 0, -0.45, 0.5, 0.45); jaw.scale.set(1.1, 0.4, 1.45);
  const maw = mesh(new THREE.SphereGeometry(1, 10, 8), dark, 0, -0.02, 0.35); maw.scale.set(1, 0.5, 1.2);
  head.add(top, jaw, maw);
  for (const s of [-1, 1]) { head.add(mesh(new THREE.ConeGeometry(0.16, 0.85, 6), white, s * 0.55, -0.12, 1.75, Math.PI)); head.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), eye, s * 0.95, 0.75, 0.9)); head.add(mesh(new THREE.SphereGeometry(0.14, 6, 5), dark, s * 1.13, 0.8, 1.08)); }
  const g = group(body, head), a = V(), b = V();
  add(fx, g, life, (k, dt, d) => {
    if (k >= 1) return end?.();
    for (let i = 0; i < n; i++) { const u = i / (n - 1), w = r * (u < 0.12 ? 0.75 + u * 2.1 : Math.max(0.08, 1.02 - (u - 0.12) * 1.05)); body.setMatrixAt(i, M.compose(path(u, d.t), q, S.setScalar(w))); }
    body.instanceMatrix.needsUpdate = true;
    a.copy(path(0, d.t)); b.copy(path(0.05, d.t)); head.position.copy(a); head.lookAt(a.x * 2 - b.x, a.y * 2 - b.y, a.z * 2 - b.z); head.scale.setScalar(r * 0.95);
  });
}

// ------------------------------------------------------------------ Bodensiegel (weiß gezeichnet, wird eingefärbt)
const ringed = (x, rs, w = 6) => { for (const [i, r] of rs.entries()) { x.lineWidth = i % 2 ? w * 0.5 : w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } };
const seal = (key, draw) => () => ctex('s_' + key, 512, 512, (x) => { x.translate(256, 256); x.strokeStyle = x.fillStyle = '#ffffff'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 6; draw(x); });
const times = (x, n, f) => { for (let k = 0; k < n; k++) { x.save(); x.rotate(k / n * TAU); f(k); x.restore(); } };
export const SEAL = {
  sonne: seal('sonne', (x) => { ringed(x, [244, 226, 130, 118], 9); times(x, 12, (k) => { x.beginPath(); x.moveTo(-26, 136); x.quadraticCurveTo(k % 2 ? 26 : -18, 180, 0, k % 2 ? 190 : 222); x.quadraticCurveTo(k % 2 ? 44 : 10, 170, 26, 136); x.closePath(); x.fill(); }); times(x, 6, () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(24, 70); x.lineTo(0, 106); x.lineTo(-24, 70); x.closePath(); x.stroke(); }); }),
  frost: seal('frost', (x) => { const g = x.createRadialGradient(0, 0, 20, 0, 0, 250); g.addColorStop(0, 'rgba(240,250,255,1)'); g.addColorStop(0.75, 'rgba(150,212,255,.9)'); g.addColorStop(0.93, 'rgba(190,232,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); for (let k = 0; k <= 72; k++) { const a = k / 72 * TAU, r = k % 2 ? 250 : 218 + (k * 37 % 20); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); times(x, 6, () => { x.lineWidth = 9; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 214); x.stroke(); x.lineWidth = 6; for (const [d, l] of [[60, 34], [104, 62], [150, 44], [186, 24]]) { x.beginPath(); x.moveTo(-l, d + l * 0.8); x.lineTo(0, d); x.lineTo(l, d + l * 0.8); x.stroke(); } }); }),
  blitz: seal('blitz', (x) => { ringed(x, [240, 222], 9); times(x, 3, () => { x.beginPath(); x.moveTo(0, 218); x.lineTo(-189, -109); x.stroke(); }); times(x, 6, () => { x.beginPath(); x.moveTo(14, 60); x.lineTo(-20, 132); x.lineTo(2, 128); x.lineTo(-14, 200); x.lineTo(30, 116); x.lineTo(6, 120); x.closePath(); x.fill(); }); }),
  ziel: seal('ziel', (x) => { ringed(x, [236, 150, 70], 12); times(x, 4, () => { x.lineWidth = 14; x.beginPath(); x.moveTo(0, 250); x.lineTo(0, 176); x.stroke(); x.beginPath(); x.moveTo(0, 104); x.lineTo(0, 44); x.stroke(); }); times(x, 24, () => { x.lineWidth = 5; x.beginPath(); x.moveTo(0, 236); x.lineTo(0, 216); x.stroke(); }); }),
  gift: seal('gift', (x) => { ringed(x, [242, 224], 10); times(x, 8, () => { x.beginPath(); x.moveTo(0, 216); x.bezierCurveTo(60, 190, -50, 160, 0, 132); x.lineWidth = 12; x.stroke(); x.beginPath(); x.arc(0, 130, 11, 0, 7); x.fill(); }); x.beginPath(); x.arc(0, -14, 74, 0, 7); x.fill(); x.fillRect(-42, 30, 84, 56); x.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 30, -8, 20, 24, 0, 0, 7); x.fill(); } x.beginPath(); x.moveTo(0, 18); x.lineTo(10, 38); x.lineTo(-10, 38); x.fill(); for (const s of [-22, 0, 22]) x.fillRect(s - 3, 58, 6, 30); }),
  pfeil: seal('pfeil', (x) => { ringed(x, [238, 222, 96], 9); times(x, 12, (k) => { const r = k % 2 ? 176 : 212; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 104); x.lineTo(0, r - 18); x.stroke(); x.beginPath(); x.moveTo(0, r); x.lineTo(16, r - 34); x.lineTo(-16, r - 34); x.closePath(); x.fill(); }); times(x, 6, () => { x.beginPath(); x.moveTo(0, 10); x.quadraticCurveTo(34, 50, 0, 88); x.quadraticCurveTo(-34, 50, 0, 10); x.stroke(); }); }),
  licht: seal('licht', (x) => { ringed(x, [246, 230, 190, 180, 84], 8); times(x, 8, () => { x.beginPath(); x.moveTo(0, 180); x.lineTo(127, -127); x.lineWidth = 4; x.stroke(); }); times(x, 12, (k) => { x.lineWidth = 7; x.beginPath(); x.moveTo(0, 200); x.lineTo(0, 222); x.moveTo(-8, 214); x.lineTo(8, 214); x.stroke(); }); x.lineWidth = 9; x.beginPath(); x.moveTo(0, -56); x.lineTo(0, 52); x.moveTo(-26, 54); x.lineTo(26, 54); x.moveTo(-48, -34); x.lineTo(48, -34); x.stroke(); for (const s of [-1, 1]) { x.lineWidth = 5; x.beginPath(); x.moveTo(s * 48, -34); x.lineTo(s * 48 - 22, 10); x.lineTo(s * 48 + 22, 10); x.closePath(); x.stroke(); x.beginPath(); x.arc(s * 48, 10, 22, 0, Math.PI); x.fill(); } }),
  lotus: seal('lotus', (x) => { ringed(x, [244, 232], 7); for (const [n, a, b, w] of [[12, 96, 224, 34], [8, 46, 150, 30]]) times(x, n, () => { x.lineWidth = 7; x.beginPath(); x.moveTo(0, a); x.bezierCurveTo(w * 1.4, a + 40, w, b - 34, 0, b); x.bezierCurveTo(-w, b - 34, -w * 1.4, a + 40, 0, a); x.stroke(); x.globalAlpha = 0.28; x.fill(); x.globalAlpha = 1; }); x.beginPath(); x.arc(0, 0, 34, 0, 7); x.fill(); }),
};
// liegt am Boden (y = Höhe darüber, für Zeichen am Himmel); follow = Figur
export function mark(fx, name, x, z, r, { c = '#ffffff', life = 1.2, spin = 0.6, y = 0.09, grow = 0.12, a = 1, delay = 0, follow = null, light = false, shrink = false } = {}) {
  later(delay, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: SEAL[name](), color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 5; const h = H(fx, x, z) + y;
    add(fx, m, life, (k, dt, d) => { m.position.set(follow ? follow.rx : x, follow ? (follow.ry || 0) + y : h, follow ? follow.rz : z); m.rotation.z = d.t * spin; m.scale.setScalar(r * (shrink ? 1.9 - 0.9 * out3(k * 1.4) : out3(d.t / Math.max(0.01, grow)))); m.material.opacity = a * Math.min(1, d.t * 12, (1 - k) * life * 4); });
  });
}
// dasselbe Zeichen zur Kamera gedreht (Visier, Totenkopf)
export function sign(fx, name, at, r, { c = '#ffffff', life = 0.6, from = 1, to = 1, spin = 0, rise = 0 } = {}) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SEAL[name](), color: c, transparent: true, depthWrite: false, depthTest: false })); sp.renderOrder = 22;
  add(fx, sp, life, (k, dt, d) => { sp.position.copy(typeof at === 'function' ? at() : at); sp.position.y += rise * d.t; sp.scale.setScalar(2 * r * (from + (to - from) * out3(k * 1.6))); sp.material.rotation = d.t * spin; sp.material.opacity = Math.min(1, k * 8, (1 - k) * 4); });
}

// ------------------------------------------------------------------ Flug, Ursprung, Reste
// Ausgangspunkt an der Waffe: Stabspitze, Bogenmitte oder Hand
export function muzzle(src, part = 'w') {
  const av = src.avatar;
  if (!av?.weapon && part === 'w') return pos(src).add(V(Math.sin(src.f || 0) * 0.6, 1.2, Math.cos(src.f || 0) * 0.6));
  if (!av) return pos(src).add(V(0, 1.2, 0));
  if (part === 'w' && av.wtype === 'bow') { av.weapon.updateWorldMatrix(true, false); return av.weapon.getWorldPosition(V()); }
  return edge(av, part, 0.2)[0];
}
export const chest = (e, f = 0.45) => pos(e).add(V(0, Math.min(1.5, (e.headY ? e.headY() : 2.2) * f), 0));
// obj fliegt mit +Z voraus. to = Punkt oder Figur; path(u) kann den Weg ersetzen
export function flight(fx, from, to, obj, ms, { arc = 0, ease = (u) => u, spin = 0, tick = null, path = null, onHit = null, stay = 0 } = {}) {
  const goal = () => (to.rx !== undefined ? chest(to) : to), last = from.clone(), P = V();
  obj.position.copy(from); obj.lookAt(goal());
  const inner = group(...obj.children.slice()); obj.add(inner);
  let hit = false;
  return add(fx, obj, ms / 1000 + stay + 0.03, (k, dt, d) => {
    const u = Math.min(1, d.t * 1000 / ms), e = ease(u);
    if (u < 1) {
      if (path) P.copy(path(e, goal())); else { P.lerpVectors(from, goal(), e); P.y += Math.sin(e * Math.PI) * arc; }
      if (P.distanceToSquared(last) > 1e-5) obj.lookAt(P.x * 2 - last.x, P.y * 2 - last.y, P.z * 2 - last.z);
      obj.position.copy(P); last.copy(P); inner.rotation.z += spin * dt; tick?.(P, dt, d.t, e);
    } else if (!hit) { hit = true; obj.visible = stay > 0; onHit?.(goal()); }
  });
}
// Schweif hinter einem Punkt, der sich bewegt
export const spark = (fx, p, c, s = 0.4, life = 0.3, o = {}) => fx.particle({ c, x: p.x, y: p.y, z: p.z, s, s1: 0.05, life, ...o });
export function line(fx, a, b, { c = '#ffd45a', w = 0.03, life = 0.3, op = 1, live = null } = {}) {
  const g = group(new THREE.Mesh(new THREE.CylinderGeometry(w, w, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })), new THREE.Mesh(new THREE.CylinderGeometry(w * 2.6, w * 2.6, 1, 8, 1, true), glowMat(c, { opacity: 0.35 })));
  const set = (p, q) => { const L = p.distanceTo(q) || 0.01; g.position.addVectors(p, q).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).divideScalar(L)); g.scale.y = L; };
  set(a, b);
  return add(fx, g, life, (k) => { if (live) { const r = live(k); if (!r) { g.visible = false; return; } set(...r); } const s = inout(k, 0.1, 0.5); g.scale.x = g.scale.z = 0.15 + s * 0.85; });
}
// Ring quer zur Flugrichtung, deckend mit hellem Kern
export function hoop(fx, p, yaw, { r = 1, c = '#ffb31a', core = '#fff6d0', w = 0.2, life = 0.4, delay = 0, move = 0.6, spin = 0 } = {}) {
  later(delay, () => {
    const mat = (col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), a = new THREE.Mesh(new THREE.TorusGeometry(1, w * 0.42, 6, 40), mat(c)), b = new THREE.Mesh(new THREE.TorusGeometry(1 - w * 0.36, w * 0.14, 5, 40), mat(core)), g = group(a, b);
    g.rotation.y = yaw; g.renderOrder = 16;
    add(fx, g, life, (k, dt, d) => { const e = out3(k); g.scale.setScalar(0.25 + (r - 0.25) * e); g.position.set(p.x + Math.sin(yaw) * move * e, p.y, p.z + Math.cos(yaw) * move * e); g.rotation.z = d.t * spin; a.material.opacity = b.material.opacity = Math.min(1, (1 - k) * 2.2); });
  });
}
// Wendel von a nach b, wächst in ms und wird dann dünner
export function helix(fx, a, b, { r0 = 0.1, r1 = 0.6, turns = 4, w = 0.06, c = '#ffb31a', ms = 160, life = 0.5, phase = 0, belly = false } = {}) {
  const f = b.clone().sub(a), L = f.length(); f.divideScalar(L);
  const side = V(f.z, 0, -f.x).normalize(), up = V().crossVectors(f, side).negate(), curve = new THREE.Curve();
  curve.getPoint = (u, o = V()) => { const h = u * turns * TAU + phase, r = belly ? r0 + (r1 - r0) * Math.sin(u * Math.PI) : r0 + (r1 - r0) * u; return o.copy(a).addScaledVector(f, u * L).addScaledVector(side, Math.cos(h) * r).addScaledVector(up, Math.sin(h) * r); };
  const seg = Math.round(turns * 18), geo = new THREE.TubeGeometry(curve, seg, w, 5), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 16;
  add(fx, m, ms / 1000 + life, (k, dt, d) => { const u = Math.min(1, d.t * 1000 / ms), v = Math.max(0, (d.t - ms / 1000) / life), s0 = Math.floor(seg * v * v), s1 = Math.max(s0, Math.floor(seg * u)); geo.setDrawRange(s0 * 30, (s1 - s0) * 30); m.material.opacity = 1 - v * v; });
}
