// Sichtbare Seite der vier Dungeon-Spielweisen (Regeln in server/wege.js, Daten in shared/wege.js):
// Finsternis mit Lichtkreisen, Varkhs Jagd, steigendes Wasser, Schneesturm mit Feuern. Dazu die Anzeige oben links.
import * as THREE from 'three';
import * as P from './props.js';
import { DARK, COLD, HUNT, SPIRAL, tideAt, gustAt } from '../../shared/wege.js';
import { toScreen } from './entity.js';
import { gi } from '../ui/glyphs.js';
import { findPath } from '../../shared/path.js';
import { glowTex } from './world.js';

const add = (color, opacity, map = null) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const glow = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const rndOf = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Wandernde Lichter: teure Punktlichter nur an den Stellen, die gerade am nächsten sind
class Lamps {
  constructor(w, n, color, power, range) { this.list = Array.from({ length: n }, () => { const L = new THREE.PointLight(color, 0, range, 1.5); w.group.add(L); return L; }); this.power = power; }
  update(spots, x, z, t) {
    const near = spots.map((s) => [Math.hypot(s[0] - x, s[2] - z), s]).sort((a, b) => a[0] - b[0]);
    this.list.forEach((L, i) => {
      const s = near[i]?.[0] < 34 ? near[i][1] : null;
      L.intensity += ((s ? this.power * (0.9 + Math.sin(t * 9 + i * 2) * 0.08) : 0) - L.intensity) * 0.2;
      if (s) L.position.set(...s);
    });
  }
}

// ---------------------------------------------------------------- Gelände der Zitadelle: Spirale, Hänge, Gipfel
export function buildTower(w, floorTex) {
  const map = w.map, H = map.groundAt, { c, r0, pitch, hw, turns, topR, top } = SPIRAL, half = hw / pitch;
  const pos = [], uv = [], col = [], idx = [];
  const snow = [1.22, 1.22, 1.2], rock = [0.27, 0.34, 0.5], deep = [0.18, 0.24, 0.38];
  const push = (x, y, z, k) => { pos.push(x, y, z); uv.push(x / map.w, 1 - z / map.h); col.push(...k); return pos.length / 3 - 1; };
  // Spalten quer zum Weg: Rand, Weg, Rand, Hang … jeweils mit doppeltem Punkt an der Kante, damit sie scharf bleibt
  const cols = [[-0.98, deep], [-half - 0.2, rock], [-half - 0.004, rock]];
  for (let n = 0; n < turns; n++) {
    cols.push([n - half + 0.004, snow], [n, snow], [n + half - 0.004, snow], [n + half + 0.006, rock]);
    if (n < turns - 1) cols.push([n + 0.5, rock], [n + 1 - half - 0.006, rock]);
  }
  for (const f of [0.25, 0.5, 0.75, 1]) cols.push([turns - 1 + half + f * 1.9, f > 0.7 ? snow : rock]);
  const A = 300, rnd = rndOf(5), jag = Array.from({ length: A + 1 }, () => cols.map(() => rnd()));
  for (let i = 0; i <= A; i++) {
    const a = i / A, ang = a * Math.PI * 2;
    cols.forEach(([k, color], j) => {
      const r = Math.max(topR + 0.2, r0 - pitch * (k + a)), x = c + Math.sin(ang) * r, z = c + Math.cos(ang) * r;
      const slope = color !== snow, y = H(x, z) + (slope && k > 0 && r > topR + 1 ? (jag[i % A][j] - 0.5) * 0.5 : 0);
      const s = slope ? 0.85 + jag[i % A][j] * 0.35 : 1;
      push(x, y, z, color.map((v) => v * s));
    });
  }
  const C = cols.length;
  for (let i = 0; i < A; i++) for (let j = 0; j < C - 1; j++) { const p = i * C + j; idx.push(p, p + C, p + 1, p + 1, p + C, p + C + 1); }
  // Vorplatz und Treppe
  const disc = (cx, cz, r, y, seg = 40) => { const m = push(cx, y(cx, cz), cz, snow); let last = -1, first = -1; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, v = push(x, y(x, z), z, snow); if (last >= 0) idx.push(m, last, v); last = v; if (first < 0) first = v; } };
  disc(c, c + r0, 6.5, (x, z) => H(x, z) + 0.03);
  disc(c, c, topR + 0.3, () => top + 0.01, 64);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: floorTex, vertexColors: true, side: THREE.DoubleSide }));
  ground.receiveShadow = true; ground.userData.noSee = true; ground.userData.noOutline = true;
  w.group.add(ground);
  // Turmmauer unter dem Gipfel, Zinnen, Treppenstufen
  const box = (x, y, z, sx, sy, sz, r = 0) => ({ x, y: y - map.heightAt(x, z), z, sx, sy, sz, r });
  const stones = [], bricks = [];
  const S = map.def.doors.at(-1).r, stairZ0 = c + topR - 1, stairZ1 = c + r0 - pitch * turns + hw;
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, x = c + Math.sin(a) * (topR + 0.5), z = c + Math.cos(a) * (topR + 0.5);
    if (z > c && Math.abs(x - c) < 4.2) continue;
    bricks.push(box(x, top - 7, z, 1.62, 7.4, 1, a));
    if (i % 2) bricks.push(box(x, top + 0.4, z, 1.5, 0.9, 0.8, a));
  }
  const steps = 13;
  for (let i = 0; i < steps; i++) { const z = stairZ1 - 1.6 - (i + 0.5) / steps * (stairZ1 - stairZ0 - 2), y = H(c, z); bricks.push(box(c, y - 6, z, 6.8, 6.05, (stairZ1 - stairZ0) / steps + 0.02)); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = stairZ1 - 2.5 - i * 1.5, y = H(c, z); stones.push(box(c + s * 3.9, y - 4, z, 0.9, 5, 1.2)); }
  // Brüstung an der Außenkante jeder Windung
  for (let u = 0.045; u < turns; u += 0.0092 / (1 - u * 0.2)) {
    const a = u * Math.PI * 2, r = r0 - pitch * u + hw + 0.25, x = c + Math.sin(a) * r, z = c + Math.cos(a) * r;
    if (Math.hypot(x - c, z - c - r0) < 6.6 || (z > c && Math.abs(x - c) < 4.6 && u > turns - 0.1)) continue;
    stones.push({ ...box(x, RISEAT(u) - 0.5, z, 1.5, 0.95 + (rnd() < 0.3 ? 0.4 : 0), 0.6, a + (rnd() - 0.5) * 0.2) });
  }
  const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
  return { stones, bricks, unit };
  function RISEAT(u) { return 5 * u; }
}
// Quader mit eigener Größe je Achse
export function addBoxes(w, list, geo, mat) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  list.forEach((b, i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(b.x, w.map.heightAt(b.x, b.z) + b.y, b.z), Q.setFromEuler(E.set(0, b.r, 0)), new THREE.Vector3(b.sx, b.sy, b.sz))));
  m.computeBoundingSphere();
  w.group.add(m);
  return m;
}
// Boden mit Höhenstufen (Korallentempel): je Zelle eine Fläche, senkrechte Kanten an Rampen
export function buildLevels(w, floorTex) {
  const map = w.map, H = map.groundAt, pos = [], uv = [], idx = [], e = 0.02;
  for (let j = 0; j < map.h; j++) for (let i = 0; i < map.w; i++) {
    let near = false;
    for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (map.walkableCell(i + a, j + b)) { near = true; break; }
    if (!near && !(map.def.pools || []).some(([x, z, r]) => Math.hypot(i + 0.5 - x, j + 0.5 - z) < r + 1)) continue;
    const n = pos.length / 3;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = i + a, z = j + b; pos.push(x, H(x + (a ? -e : e), z + (b ? -e : e)), z); uv.push(x / map.w, 1 - z / map.h); }
    idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: floorTex }));
  m.receiveShadow = true; m.userData.noSee = true;
  w.group.add(m);
}

export class Wege {
  constructor(game, world) {
    this.g = game; this.w = world; this.map = world.map; this.D = world.map.def; this.k = this.D.weg;
    this.s = null; this.val = 100;
    this.hud = el('weg-hud panel'); game.hud.root.appendChild(this.hud);
    this.over = el('weg-over ' + this.k); game.labelLayer.after(this.over);
    this['build_' + this.k]();
  }
  set(m) { const old = this.s; this.s = { ...m, at: performance.now() - m.ago }; if (this.k === 'gezeiten') this.tide(); this['set_' + this.k]?.(old); }
  get ms() { return this.s ? (this.s.stop ? this.s.ago : performance.now() - this.s.at) : 0; }
  dispose() { this.hud.remove(); this.over.remove(); this.dark?.remove(); this.map.tide = undefined; }
  show(html) { if (html !== this.html) this.hud.innerHTML = this.html = html; }
  bar(v, cls) { return `<div class="weg-bar ${cls}${v < 30 ? ' low' : ''}"><i style="width:${Math.round(v / 2) * 2}%"></i></div>`; }
  update(dt, t, f) {
    if (!this.s) return;
    this['tick_' + this.k](dt, t, f);
    // Beim Endboss gilt die Regel des Dungeons nicht mehr: Anzeige weg
    const [ax, az, rx, rz] = this.D.arena; this.hud.style.display = !this.g.dungeon?.cleared && Math.abs(f.x - ax) < rx + 1 && Math.abs(f.z - az) < rz + 1 ? 'none' : '';
    if (this.g.dungeon?.cleared) this.show(`<b>${gi('pokal')} Geschafft!</b><span>Die Schatztruhe wartet</span>`);
  }
  fx(m) {
    const g = this.g, fx = g.fx, at = (l) => l[m.i];
    if (m.fx === 'pilz') { const [x, z] = at(this.D.shrooms); fx.pillar(x, z, '#8fe8ff', 7, 1.2); fx.stars(x, 1.5, z, 14); fx.shock(x, z, '#8fe8ff', 8.5, 2, 120); g.sound.play('holy'); this.guideTo(x, z); return true; }
    if (m.fx === 'feuer') { const [x, z] = at(this.D.camps), y = this.map.groundAt(x, z); fx.burst(x, y + 1.6, z, '#ffb03a', 34, 5, 0.9, 0.9); fx.shock(x, z, '#ffb03a', 5.5, 2, 110); g.sound.play('power'); g.hud.note('Feuer entzündet! Hier wachst du nach einer Niederlage wieder auf.', 'quest'); return true; }
    if (m.fx === 'siegel') { fx.shock(m.x, m.z, '#c08cff', 12, 4, 100); fx.pillar(m.x, m.z, '#c08cff', 14, 2, 2.4); g.s3d.shake = 1.2; g.sound.play('bossdie'); g.sound.play('roar'); return true; }
    if (m.fx === 'sterblich') { fx.shock(m.x, m.z, '#ff6a8a', 18, 5, 120); fx.pillar(m.x, m.z, '#ff6a8a', 16, 2.5, 3); g.s3d.shake = 1.8; g.sound.play('bossdie'); g.sound.bossMusic(null); return true; }
    if (m.fx === 'jagd') { this.wake(m.id); return true; }
    if (m.fx === 'hieb') { const e = g.ents.get(m.id); e?.play?.('attack', 500); fx.shock(m.x, m.z, '#ff5a7a', HUNT.reach, 2, 60); fx.debris(m.x, 0.3, m.z, 16, 6); g.s3d.shake = Math.max(g.s3d.shake, 0.9); g.sound.play('quake'); return true; }
    return false;
  }

  // ================================================================ Finsternis
  build_finsternis() {
    const w = this.w;
    this.dark = document.createElement('canvas'); this.dark.className = 'weg-dark';
    this.g.labelLayer.after(this.dark);
    this.ctx = this.dark.getContext('2d');
    // Karte deckt sich erst auf, wo Licht war
    this.fog = document.createElement('canvas'); this.fog.width = this.map.w; this.fog.height = this.map.h;
    const c = this.fog.getContext('2d'); c.fillStyle = '#1a1220'; c.fillRect(0, 0, this.map.w, this.map.h); c.globalCompositeOperation = 'destination-out';
    this.clearFog = (x, z, r) => { const g = c.createRadialGradient(x, z, r * 0.6, x, z, r); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); };
    this.lamps = new Lamps(w, 3, '#8fe8ff', 60, 16);
    this.shrooms = this.D.shrooms.map(([x, z], i) => {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3fc8ff', emissiveIntensity: 0.03 });
      const m = new THREE.Mesh(P.bigShroomGeo(i % 2), mat); m.position.set(x, 0, z); m.rotation.y = i * 1.7; m.scale.setScalar(0.85);
      const halo = glow('#8fe8ff', 7, 0); halo.position.set(x, 1.9, z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(this.D.shroomR - 0.25, this.D.shroomR, 60), add('#8fe8ff', 0)); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.07, z); ring.userData.noOutline = ring.userData.noSee = true;
      w.group.add(m, halo, ring);
      return { x, z, m, mat, halo, ring, k: 0 };
    });
    this.wisps = [];
  }
  // Sporen fliegen vom angezündeten Pilz zum nächsten dunklen und verraten so den Weg
  guideTo(x, z) {
    const lit = new Set(this.s?.lit), open = this.map.doorOpen;
    this.map.doorOpen = new Set(this.map.doors.map((_, i) => i));
    let best = null, L = Infinity;
    const left = this.D.shrooms.filter((s, i) => !lit.has(i));
    for (const [a, b] of left.length ? left.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z)).slice(0, 4) : [this.D.packs.at(-1)[0].slice(1)]) {
      const r = findPath(this.map, x, z, a, b, 60000); if (!r) continue;
      let d = 0, p = [x, z]; for (const q of r) { d += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
      if (d < L) { L = d; best = [[x, z], ...r]; }
    }
    this.map.doorOpen = open;
    if (best) for (let i = 0; i < 6; i++) { const s = glow('#c8ffb0', 0.9, 0.95); this.w.group.add(s); this.wisps.push({ s, path: best, d: -i * 1.6, L, ph: i }); }
  }
  tick_finsternis(dt, t, f) {
    const lit = this.s.lit, g = this.g, near = [];
    this.shrooms.forEach((s, i) => {
      const on = lit.includes(i); s.k += ((on ? 1 : 0) - s.k) * Math.min(1, dt * 3);
      s.mat.emissiveIntensity = 0.03 + s.k * (0.85 + Math.sin(t * 2 + i) * 0.12);
      s.halo.material.opacity = s.k * 0.5; s.ring.material.opacity = s.k * 0.25;
      s.m.scale.setScalar(0.85 + s.k * 0.25 + Math.sin(t * 1.6 + i) * 0.02);
      if (on) near.push([s.x, 2.6, s.z]);
    });
    this.lamps.update(near, f.x, f.z, t);
    this.wisps = this.wisps.filter((p) => {
      p.d += dt * 9;
      let d = Math.max(0, p.d), i = 0;
      while (i < p.path.length - 2 && d > Math.hypot(p.path[i + 1][0] - p.path[i][0], p.path[i + 1][1] - p.path[i][1])) { d -= Math.hypot(p.path[i + 1][0] - p.path[i][0], p.path[i + 1][1] - p.path[i][1]); i++; }
      const [a, b] = [p.path[i], p.path[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = Math.min(1, d / n);
      p.x = a[0] + (b[0] - a[0]) * q + Math.sin(t * 5 + p.ph) * 0.35; p.z = a[1] + (b[1] - a[1]) * q + Math.cos(t * 4 + p.ph) * 0.35;
      p.s.position.set(p.x, 1.4 + Math.sin(t * 3 + p.ph) * 0.4, p.z);
      if (p.d < p.L + 6) return true;
      this.w.group.remove(p.s); p.s.material.dispose(); return false;
    });
    this.paintDark(t, f);
    const n = lit.length, need = this.D.need;
    this.show(`<b>${gi('flamme')} Finsternis</b><span>${n < need ? `Leuchtpilze ${n} / ${need}` : 'Herzwurzel erwacht: auf zum Pilzkönig!'}</span><small>Dein Licht</small>${this.bar(this.val, 'licht')}`);
    if (t > (this.ft || 0)) { this.ft = t + 0.25; this.clearFog(f.x, f.z, (this.rad ?? DARK.full) + 1); for (const [x, , z] of near) this.clearFog(x, z, 11); }
  }
  // Schwarz über alles, dann weiche Löcher: Spieler, brennende Pilze, Sporen, Geschosse. Im Thronsaal wird es hell
  paintDark(t, f) {
    const cv = this.dark, q = 0.25, W = Math.ceil(innerWidth * q), H = Math.ceil(innerHeight * q), c = this.ctx, g = this.g, cam = g.s3d.camera;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const [ax, az, rx, rz] = this.D.arena, inside = Math.abs(f.x - ax) < rx + 2 && Math.abs(f.z - az) < rz + 2;
    this.lum = (this.lum ?? 0) + (((inside || g.cinema?.active || g.dungeon?.cleared) ? 1 : 0) - (this.lum ?? 0)) * 0.05;
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
    c.fillStyle = `rgba(3,2,8,${0.975 * (1 - this.lum)})`; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    const v = new THREE.Vector3(), flat = Math.sin(g.s3d.pitch || 0.8);
    const hole = (x, y, z, r, a = 1, soft = 0.45) => {
      const s = toScreen(cam, x, y, z); if (!s) return;
      const d = v.set(x, y, z).distanceTo(cam.position), R = r * (innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360))) / d * q;
      const px = s[0] * q, py = s[1] * q; if (px < -R || px > W + R || py < -R || py > H + R) return;
      c.save(); c.translate(px, py); c.scale(1, Math.max(0.6, flat));
      const gr = c.createRadialGradient(0, 0, R * soft, 0, 0, R); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.restore();
    };
    const flick = 1 + Math.sin(t * 7) * 0.012 + Math.sin(t * 17) * 0.008;
    this.rad = (this.rad ?? DARK.full) + ((DARK.min + (DARK.full - DARK.min) * this.val / 100) - (this.rad ?? DARK.full)) * 0.1;
    for (const e of g.ents.values()) {
      if (e.k === 'p' && !e.dead) hole(e.rx, 0.8, e.rz, (e === g.me ? this.rad : 6) * flick);
      else if (e.k === 'm' && !e.dead && e.def.glow) hole(e.rx, 1, e.rz, 1.9 * (e.scale || 1), 0.55, 0.1);   // leuchtende Augen und Hüte in der Schwärze
      else if (e.k === 'd') hole(e.rx, 0.4, e.rz, 1.4, 0.6, 0.1);
    }
    for (const s of this.shrooms) hole(s.x, 0.8, s.z, s.k > 0.03 ? (this.D.shroomR + 2) * s.k * flick : 1.7, s.k > 0.03 ? 1 : 0.4, s.k > 0.03 ? 0.5 : 0);
    for (const p of this.wisps) if (p.x) hole(p.x, 1.4, p.z, 2.6, 0.9, 0.1);
    for (const tr of this.map.trial.traps) hole(tr[0], 0, tr[1], 2.2, 0.35, 0.3);
  }

  // ================================================================ Jagd
  build_jagd() {
    const w = this.w, [x, z, r] = this.D.arena;
    // Vier Seelenketten halten Varkh am Leben: Strahlen über der Rundhalle, je Flügel einer
    this.beams = this.D.seals.map((s, i) => {
      const [, sx, sz] = this.D.packs[s.pack][0], a = Math.atan2(sx - x, sz - z), px = x + Math.sin(a) * (r - 4), pz = z + Math.cos(a) * (r - 4);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 12, 10, 1, true), add('#c08cff', 0.5)); b.position.set(px, 6, pz);
      const rune = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 6), add('#c08cff', 0.9)); rune.rotation.x = -Math.PI / 2; rune.position.set(px, 0.09, pz);
      const h = glow('#c08cff', 5, 0.6); h.position.set(px, 1.2, pz);
      const ward = new THREE.Mesh(new THREE.TorusGeometry(2, 0.07, 6, 48), add('#c08cff', 0.8)); ward.rotation.x = Math.PI / 2; ward.position.set(sx, 0.15, sz);
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 11, 12, 1, true), add('#c08cff', 0.22)); pil.position.set(sx, 5.5, sz);
      for (const o of [b, rune, ward, pil]) o.userData.noOutline = o.userData.noSee = true;
      w.group.add(b, rune, h, ward, pil);
      return { all: [b, rune, h, ward, pil], rune, ward, x: sx, z: sz };
    });
  }
  wake(id, tries = 10) {
    const g = this.g, e = g.ents.get(id), [x, z] = this.D.arena;
    if (!e && tries) { setTimeout(() => g.world?.wege === this && this.wake(id, tries - 1), 150); return; }   // Figur kommt erst mit dem nächsten Weltstand
    g.sound.play('roar'); g.s3d.shake = 1.4;
    if (!e) return;
    g.cinema.play({ ms: 3000, blendIn: 0.9, blendOut: 0.8, cam: (k) => ({ x: e.rx, y: 2.9, z: e.rz, dist: 20 - k * 6, yaw: e.f + 0.5 - k * 0.7, pitch: 0.36 }),
      cues: [[1100, () => { e.play('attack', 700); g.sound.play('roar'); g.sound.play('bossdie'); g.s3d.shake = 1.4; g.fx.shock(x, z, '#c08cff', 16, 4, 110); g.cinema.showCard('boss', '<small>Die Jagd beginnt</small><b>Knochenkönig Varkh</b><em>Unverwundbar, bis alle vier Siegel brechen</em>', 1900); }]] });
  }
  set_jagd(old) {
    const me = this.g.me?.id;
    if (this.s.see && this.s.see === me && old?.see !== me) { this.g.sound.play('roar', 0.7); this.g.s3d.shake = Math.max(this.g.s3d.shake, 0.5); }
    if (this.s.on && !this.fighting) { const hunted = !!this.s.see; if (hunted !== this.hunted) { this.hunted = hunted; clearTimeout(this.mt); this.mt = setTimeout(() => this.g.world?.wege === this && this.s.on && this.g.sound.bossMusic(hunted ? 'jagd' : null), hunted ? 0 : 4000); } }
  }
  tick_jagd(dt, t, f) {
    const s = this.s, g = this.g, king = [...g.ents.values()].find((e) => e.k === 'm' && e.def.boss === 'final');
    this.beams.forEach((b, i) => { const on = !s.seals[i]; for (const o of b.all) o.visible = on; b.rune.rotation.z = t; b.ward.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.06); });
    const d = s.on && king ? Math.hypot(king.rx - f.x, king.rz - f.z) : 99, mine = s.see === g.me?.id;
    // Herzschlag: je näher er kommt, desto schneller und lauter
    const fear = s.on ? cl((26 - d) / 20) : 0;
    this.over.style.opacity = (fear * (mine ? 0.95 : 0.55)).toFixed(2);
    this.over.classList.toggle('mine', !!mine);
    if (fear > 0.05 && t > (this.beat || 0)) { this.beat = t + 1.15 - fear * 0.65; g.sound.tone?.(58, 0.16, 'sine', 0.35 * fear + 0.1, 0.6); g.sound.tone?.(50, 0.18, 'sine', 0.28 * fear + 0.08, 0.6, 0.17); }
    const pips = s.seals.map((x, i) => `<i class="${x ? 'on' : ''}" title="${this.D.seals[i].name}"></i>`).join('');
    this.show(s.left ? `<b>${gi('schaedel')} Die Jagd</b><span class="weg-pips">${pips}</span><small class="${s.see ? 'bad' : ''}">${mine ? 'Er sieht dich. LAUF!' : s.see ? 'Er jagt deine Gruppe!' : d < 26 ? 'Varkh ist in der Nähe …' : 'Brich die vier Siegel'}</small>` : `<b>${gi('schwerter')} Varkh ist sterblich</b><span>Stell ihn in der Rundhalle!</span>`);
  }

  // ================================================================ Gezeiten
  build_gezeiten() {
    const map = this.map, pos = [], idx = [], gy = [];
    for (let j = 0; j < map.h; j++) for (let i = 0; i < map.w; i++) {
      const ok = map.grid[j * map.w + i] === 1 || (map.def.pools || []).some(([x, z, r]) => Math.hypot(i + 0.5 - x, j + 0.5 - z) < r + 1) || (map.def.pillars || []).some(([x, z]) => Math.hypot(i + 0.5 - x, j + 0.5 - z) < 1.7);
      if (!ok) continue;
      const n = pos.length / 3; pos.push(i, 0, j, i + 1, 0, j, i, 0, j + 1, i + 1, 0, j + 1); const y = map.groundAt(i + 0.5, j + 0.5); gy.push(y, y, y, y); idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gy', new THREE.Float32BufferAttribute(gy, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, deep: { value: 0 } },
      vertexShader: 'attribute float gy; varying vec3 p; varying float h; void main(){ h=gy; p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `varying vec3 p; varying float h; uniform float t,deep;
        float w(vec2 q){ return sin(q.x*1.3+t*1.1+sin(q.y*.9+t*.7)*1.6)+sin(q.y*1.7-t*.9+sin(q.x*1.1-t*.5)*1.4); }
        void main(){ if(p.y<h-.9) discard; float a=w(p.xz),b=w(p.xz*1.9+7.); float c=pow(1.-abs(a)*.5,6.)*.55+pow(1.-abs(b)*.5,8.)*.35;
          vec3 col=mix(vec3(.05,.42,.55),vec3(.10,.62,.70),.5+.25*a)+c*vec3(.55,1.,.95); gl_FragColor=vec4(col,mix(.5,.66,deep)+c*.3); }`,
    });
    this.water = new THREE.Mesh(g, mat); this.water.userData.noSee = this.water.userData.noOutline = true; this.water.frustumCulled = false; this.water.renderOrder = 2;
    this.w.group.add(this.water);
    // Pegel an den Wänden der Durchgänge: Pfeile zeigen, wohin Ebbe und Flut führen
    this.signs = this.D.ramps.slice(0, 5).map(([x0, z0, x1, z1, , a, b, h0, h1]) => { const up = Math.max(h0, h1) > 0.5, s = glow(up ? '#ffd08a' : '#5fa8ff', 3, 0.7); const c = [(x0 + x1) / 2, (z0 + z1) / 2]; s.position.set(c[0], map.groundAt(...c) + 3.6, c[1]); this.w.group.add(s); return s; });
  }
  tide() { const T = this.now = this.s.stop ? tideAt(1000) : tideAt(this.ms); this.map.tide = T.y; return T; }
  tick_gezeiten(dt, t, f) {
    const T = this.tide(), g = this.g, was = this.st; this.st = T.st;
    this.water.position.y = T.y + Math.sin(t * 1.3) * 0.05;
    this.water.material.uniforms.t.value = t; this.water.material.uniforms.deep.value = cl((T.y + 2.1) / 4.2);
    if (was !== undefined && was !== T.st && T.st === 0) { g.sound.play('quake'); g.s3d.shake = 0.7; }
    const swim = T.y - 0.85 > this.map.groundAt(f.x, f.z) + 0.1;
    if (swim && g.me?.moving && t > (this.sp || 0)) { this.sp = t + 0.28; g.fx.ring(f.x, f.z, '#dffcff', 0.3, 1.5, 0.6, 0.85); }
    if (T.st === 0 && t > (this.bub || 0)) { this.bub = t + 0.12; const a = Math.random() * 6.28, r = Math.random() * 12; g.fx.burst(f.x + Math.cos(a) * r, T.y + 0.1, f.z + Math.sin(a) * r, '#e0ffff', 3, 1.4, 0.4, 0.6); }
    const s = Math.ceil(T.left / 1000), name = T.st < 0 ? 'Ebbe' : T.st > 0 ? 'Flut' : T.up ? 'Flut kommt!' : 'Ebbe kommt!';
    this.show(this.s.stop ? `<b>${gi('regen')} Ebbe</b><span>Das Meer hält den Atem an</span>` : `<b>${gi('regen')} ${name}</b><div class="weg-tide"><i style="height:${Math.round(cl((T.y + 2.1) / 4.2) * 100)}%"></i></div><span>${T.st < 0 ? `Tiefe Gänge offen<br>Flut in ${s} s` : T.st > 0 ? `Emporen erreichbar<br>Ebbe in ${s} s` : (T.up ? 'Das Wasser trägt euch hoch' : 'Die tiefen Gänge öffnen sich')}</span>`);
  }

  // ================================================================ Aufstieg
  build_aufstieg() {
    const w = this.w, map = this.map;
    this.lamps = new Lamps(w, 3, '#ffa04a', 14, 15);
    this.camps = this.D.camps.map(([x, z], i) => {
      const y = map.groundAt(x, z), m = new THREE.Mesh(P.brazierGeo(), w.propMat); m.position.set(x, y, z); m.scale.setScalar(1.35);
      const fl = [0, 1, 2].map((k) => { const s = glow(['#ff7a2a', '#ffb03a', '#fff0a0'][k], 3.4 - k, 0); s.position.set(x, y + 2.2 + k * 0.25, z); return s; });
      const ring = new THREE.Mesh(new THREE.RingGeometry(COLD.fireR - 0.18, COLD.fireR, 48), add('#ffb03a', 0)); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.25, z); ring.userData.noOutline = ring.userData.noSee = true;
      w.group.add(m, ...fl, ring);
      return { x, y, z, fl, ring, k: 0 };
    });
    // Schneetreiben: viele Flocken, die schräg an der Kamera vorbeiziehen
    const N = 1400, g = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 50 - 25;
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.snow = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.26, map: glowTex('#ffffff'), color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
    this.snow.frustumCulled = false; w.group.add(this.snow);
  }
  tick_aufstieg(dt, t, f) {
    const g = this.g, lit = this.s.lit, spots = [];
    this.camps.forEach((c, i) => {
      const on = lit.includes(i); c.k += ((on ? 1 : 0) - c.k) * Math.min(1, dt * 3);
      c.fl.forEach((s, k) => { s.material.opacity = c.k * 0.9; const q = (3.4 - k) * (0.85 + Math.sin(t * (9 + k * 3) + i) * 0.12 + Math.random() * 0.08); s.scale.set(q * 0.8, q * 1.2, 1); });
      c.ring.material.opacity = c.k * (0.35 + Math.sin(t * 2) * 0.08);
      if (on) spots.push([c.x, c.y + 2.6, c.z]);
    });
    this.lamps.update(spots, f.x, f.z, t);
    const [ax, az, r] = this.D.arena, top = Math.hypot(f.x - ax, f.z - az) < r + 1, calm = top || g.dungeon?.cleared;
    const gust = !calm && gustAt(this.ms); this.gk = (this.gk || 0) + ((gust ? 1 : 0) - (this.gk || 0)) * Math.min(1, dt * 1.5);
    const a = this.snow.geometry.attributes.position.array, vx = 5 + this.gk * 26, vy = 5 + this.gk * 4;
    for (let i = 0; i < a.length; i += 3) { a[i] += vx * dt; a[i + 1] -= vy * dt; a[i + 2] += vx * 0.25 * dt; if (a[i] > 25) a[i] -= 50; if (a[i + 1] < -12) a[i + 1] += 34; if (a[i + 2] > 25) a[i + 2] -= 50; }
    this.snow.geometry.attributes.position.needsUpdate = true; this.snow.position.set(f.x, f.y, f.z);
    this.snow.material.size = 0.24 + this.gk * 0.16;
    const fog = g.s3d.scene.fog; if (fog && !g.arena.room) { fog.near = 34 - this.gk * 14; fog.far = 92 - this.gk * 44; }
    if (gust && t > (this.wind || 0)) { this.wind = t + 1.6; g.sound.buf?.('wind', 0.9, 0, 0.5 + Math.random() * 0.2); }
    const cold = 1 - this.val / 100; this.over.style.opacity = cl((cold - 0.35) / 0.6).toFixed(2);
    const n = lit.length, h = Math.round(f.y * 12);
    this.show(`<b>${gi('schnee')} Aufstieg</b><span>${top ? 'Der Gipfel' : `${Math.max(0, h)} m · Feuer ${n} / ${this.camps.length}`}</span><small class="${gust ? 'bad' : ''}">${gust ? 'SCHNEESTURM! Ans Feuer!' : 'Wärme'}</small>${this.bar(this.val, 'warm')}`);
  }

  // Zusätze auf der Minikarte
  drawMap(dot) {
    if (this.k === 'finsternis') this.shrooms.forEach((s, i) => { if (this.s?.lit.includes(i)) dot(s.x, s.z, '#8fe8ff', 4); });
    if (this.k === 'aufstieg') this.camps.forEach((c, i) => dot(c.x, c.z, this.s?.lit.includes(i) ? '#ffb03a' : '#5a6a80', 4));
    if (this.k === 'jagd' && this.s?.on) this.beams.forEach((b, i) => { if (!this.s.seals[i]) dot(b.x, b.z, '#c08cff', 5); });
  }
}
