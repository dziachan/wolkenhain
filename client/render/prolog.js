// Prolog „Die Sturmnacht“ zum Ansehen: Straße im Unwetter, brennende Karawane, Ahnensteine, Sonnenaufgang am Stadttor.
// Dazu Schrittanzeige, Konrads Worte und die Kamerafahrten. Ablauf in server/prolog.js, Daten in shared/prolog.js.
import { tr } from '../i18n.js';
import * as THREE from 'three';
import * as P from './props.js';
import { SCHRITTE, AHNEN, STEINE_Z, ARENA_Z, TOR_Z, bend, edge, stepNo } from '../../shared/prolog.js';
import { NPCS } from '../../shared/data/npcs.js';
import { fbm, mulberry32, smoothstep, lerp } from '../../shared/rng.js';
import { Ambient } from './ambient.js';
import { glowTex } from './world.js';
import { gi } from '../ui/glyphs.js';

const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const glow = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.userData.noSee = true; return s; };
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const { part, merge, box, cyl } = P;

// ---------------------------------------------------------------- Landschaft
const wheel = (o) => { const R = []; R.push(part(new THREE.TorusGeometry(0.62, 0.09, 6, 18), '#6a4426', o)); for (let i = 0; i < 4; i++) R.push(part(box(1.2, 0.07, 0.07), '#8a5a32', { ...o, rz: i * Math.PI / 4 })); R.push(part(cyl(0.13, 0.13, 0.2, 8), '#4a4a55', { ...o, rx: Math.PI / 2 })); return R; };
function wagonGeo(torn) {
  const L = [part(box(3.4, 0.18, 1.7), '#8a5a32', { y: 0.85, dark: '#5a3a1e' })];
  for (const s of [-1, 1]) { L.push(part(box(3.4, 0.5, 0.1), '#a87040', { y: 1.15, z: s * 0.82 }), part(box(3.5, 0.09, 0.14), '#6a4426', { y: 1.42, z: s * 0.82 })); for (const x of [-1.1, 1.1]) L.push(...wheel({ x, y: 0.62, z: s * 1.02 })); }
  L.push(part(box(0.1, 0.5, 1.6), '#a87040', { x: 1.68, y: 1.15 }), part(box(1.8, 0.1, 0.1), '#6a4426', { x: -2.5, y: 0.75, rz: 0.12 }));
  for (let i = 0; i < 4; i++) L.push(part(new THREE.TorusGeometry(0.84, 0.045, 5, 14, Math.PI), '#5a3a22', { x: -1.5 + i, y: 1.42, ry: Math.PI / 2 }));
  const roof = new THREE.CylinderGeometry(0.88, 0.88, torn ? 1.7 : 3.2, 14, 1, true, -Math.PI / 2, Math.PI);
  L.push(part(roof, '#e8dcc0', { x: torn ? 0.75 : 0, y: 1.42, rz: Math.PI / 2, rx: Math.PI / 2, dark: '#a8987a' }));
  return merge(L);
}
const palisadeGeo = () => { const L = []; for (let i = 0; i < 5; i++) { const h = 3.3 + (i * 7 % 3) * 0.2; L.push(part(cyl(0.2, 0.22, h, 7), '#8a6240', { x: i * 0.42 - 0.84, y: h / 2, dark: '#4e3422' }), part(new THREE.ConeGeometry(0.2, 0.45, 7), '#b88a5a', { x: i * 0.42 - 0.84, y: h + 0.2 })); } L.push(part(box(2.1, 0.14, 0.12), '#5a3a22', { y: 2.4, z: 0.22 })); return merge(L); };

export function buildSturmnacht(w) {
  const map = w.map, D = map.def, H = map.groundAt, rnd = mulberry32(77);
  w.s3d.setMood('overworld');
  // Gelände: ein Gitter weit über den Kartenrand hinaus, damit auch die Kamerafahrt kein Ende sieht
  const X0 = -44, X1 = 92, Z0 = -46, Z1 = 186, st = 1.25, nx = Math.round((X1 - X0) / st), nz = Math.round((Z1 - Z0) / st);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length), idx = [];
  const c = new THREE.Color(), mud = new THREE.Color('#8a6a48'), wet = new THREE.Color('#5a4636'), grass = new THREE.Color('#7fae4e'), deep = new THREE.Color('#4f8448'), moss = new THREE.Color('#a8bc5a');
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * st, z = Z0 + j * st, k = (j * (nx + 1) + i) * 3, d = Math.abs(x - bend(z));
    const n = fbm(x / 6 + 40, z / 6 + 40, 3, 3), road = 1 - smoothstep(2, 4.2 + n * 2, d);
    c.copy(grass).lerp(deep, smoothstep(0.35, 0.7, n)).lerp(moss, smoothstep(0.6, 0.8, fbm(x / 13, z / 13 + 50, 8, 2)) * 0.6);
    c.lerp(mud, road * 0.95).lerp(wet, road * smoothstep(0.45, 0.62, fbm(x / 3, z / 5, 6, 2)) * 0.8);
    if (Math.abs(d - 1.1) < 0.45) c.lerp(wet, road * 0.6);   // Wagenspuren
    pos[k] = x; pos[k + 1] = H(x, z); pos[k + 2] = z; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const land = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); land.receiveShadow = true; land.userData.noSee = land.userData.noOutline = true;
  w.group.add(land);
  // Pfützen spiegeln den Himmel
  const pud = new THREE.MeshBasicMaterial({ color: '#8fb0d8', transparent: true, opacity: 0.32, depthWrite: false });
  for (let k = 0; k < 46; k++) {
    const z = 14 + rnd() * 128, x = bend(z) + (rnd() - 0.5) * 7;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.4 + rnd() * 0.8, 16), pud); m.rotation.x = -Math.PI / 2; m.scale.set(1.5, 0.8, 1); m.position.set(x, Math.max(H(x, z), H(x + 0.7, z), H(x - 0.7, z)) + 0.05, z); m.userData.noSee = m.userData.noOutline = true; w.group.add(m);
  }
  w.puddle = pud;
  // Wald auf den Böschungen: vorn Büsche und Steine, dahinter dichte Bäume
  const put = { pine: [[], [], []], tree: [[], [], []], dead: [[], []], bush: [[], []], rock: [[], []], grass: [] };
  for (let k = 0; k < 2600; k++) {
    const x = X0 + 4 + rnd() * (X1 - X0 - 8), z = -30 + rnd() * 205, e = edge(x, Math.max(13.5, z)), r = rnd();
    if (e < 1.2 || (z < 13 && Math.abs(x - bend(9)) < 9)) continue;
    // die Kamera schaut von Süden: auf der Böschung direkt am Weg nur Niedriges
    if (e < 3.4) { if (r < 0.5) put.bush[k % 2].push({ x, z, r: r * 60, s: 0.6 + rnd() * 0.7 }); else if (r < 0.62) put.rock[k % 2].push({ x, z, r: r * 60, s: 0.5 + rnd() * 0.8 }); continue; }
    if (k % 3) { const s = 0.85 + rnd() * 0.75; if (r < 0.62) put.pine[k % 3].push({ x, z, r: r * 60, s }); else if (r < 0.92) put.tree[k % 3].push({ x, z, r: r * 60, s }); else put.dead[k % 2].push({ x, z, r: r * 60, s }); }
  }
  for (const v of [0, 1, 2]) { w.addInstanced(put.pine[v], P.pineGeo(v)); w.addInstanced(put.tree[v], P.treeGeo(v)); }
  for (const v of [0, 1]) { w.addInstanced(put.dead[v], P.deadTreeGeo(v)); w.addInstanced(put.bush[v], P.bushGeo(v)); w.addInstanced(put.rock[v], P.rockGeo(v)); }
  // Felsen im Weg: hier kracht Donnerhauer hinein
  w.addInstanced(D.rocks.map(([x, z, r], i) => ({ x, z, r: i * 1.7, s: r * 1.25 })), P.rockGeo(1));
  for (let k = 0; k < 7; k++) { const a = 0.5 + k * 0.92, x = bend(ARENA_Z) + Math.sin(a) * 15.6, z = ARENA_Z - Math.cos(a) * 14.4; if (edge(x, z) > -1) w.addInstanced([{ x, z, r: k, s: 1.6 + (k % 3) * 0.4 }], P.rockGeo(k % 2)); }
  const mesh = (geo, x, z, o = {}) => { const m = new THREE.Mesh(geo, w.propMat); m.position.set(x, H(x, z) + (o.y || 0), z); m.rotation.set(o.rx || 0, o.r || 0, o.rz || 0, 'YXZ'); m.scale.setScalar(o.s || 1.25); m.castShadow = m.receiveShadow = true; w.group.add(m); return m; };
  // Karawane: umgestürzte und brennende Wagen, verstreute Ware
  for (const [x, z, r, kind] of D.wagons) {
    if (kind === 'kippt') mesh(wagonGeo(true), x, z, { r, rx: 1.42, y: 1.35 });
    else {
      mesh(wagonGeo(true), x, z, { r, rz: 0.1, y: -0.1 });
      const y = H(x, z), L = new THREE.PointLight('#ff8a3a', 60, 26, 1.5); L.position.set(x - 1, y + 3.2, z + 0.5); w.group.add(L); w.lights.push({ L, base: 60, ph: 2 });
      w.fires = [];
      for (let i = 0; i < 9; i++) { const f = glow(i % 3 ? '#ff7a2a' : '#ffd86a', 1.5, 0.9), a = i * 2.4, d = i % 3 ? 1.1 : 0.4; f.userData.o = [x + Math.sin(a) * d * 1.4, y + 1.5, z + Math.cos(a) * d * 0.7]; f.userData.ph = i * 0.37; w.group.add(f); w.fires.push(f); }
      const halo = glow('#ff8a3a', 11, 0.3); halo.position.set(x, y + 2, z); w.group.add(halo); w.flames.push(halo);
    }
  }
  const loot = { crate: [], barrel: [] };
  for (const [x, z] of D.wagons) for (let k = 0; k < 7; k++) { const a = rnd() * 6.28, d = 2.4 + rnd() * 2.6; loot[k % 2 ? 'barrel' : 'crate'].push({ x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, r: a, s: 0.7 + rnd() * 0.35 }); }
  w.addInstanced(loot.crate, P.crateGeo()); w.addInstanced(loot.barrel, P.barrelGeo());
  // Zäune und Laternen am Straßenrand, Wegweiser zur Stadt
  const fence = [], lamps = [];
  for (let z = 20; z < 140; z += 2.6) if (fbm(z / 9, 3, 4, 2) > 0.5) { const s = Math.floor(z / 13) % 2 ? 1 : -1; let x = bend(z) + s * 5; while (edge(x, z) < 0.3) x += s * 0.4; if (Math.abs(x - bend(z)) < 8) fence.push({ x, z, r: Math.PI / 2 + Math.atan((bend(z + 1) - bend(z - 1)) / 2) * 1, s: 1 }); }
  w.addInstanced(fence, P.fenceGeo());
  for (const [z, s] of [[126, 1], [97, -1], [71, 1], [44, -1], [13.5, 1], [13.5, -1]]) { let x = bend(z) + s * 3; while (edge(x, z) < 0.5) x += s * 0.3; lamps.push({ x, z, r: s > 0 ? Math.PI : 0, s: 1 }); const h = glow('#ffcf7a', 2.6, 0.9); h.position.set(x, H(x, z) + 3.3, z); w.group.add(h); w.flames.push(h); }
  w.addInstanced(lamps, P.lampGeo()); mesh(P.signGeo(), bend(126) - 4.4, 126, { r: 0.4, s: 1.3 });
  // Steinkreis: Runen am Boden, die erst mit der Rotte aufleuchten
  const rg = w.runes = new THREE.Group(), cx = bend(STEINE_Z), cy = H(cx, STEINE_Z) + 0.1;
  for (const [r0, r1] of [[7.5, 7.75], [5.4, 5.5], [2.2, 2.4]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; rg.add(m); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28, m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 3 + k % 4), rg.children[0].material); m.rotation.set(-Math.PI / 2, 0, a); m.position.set(Math.sin(a) * 6.5, 0.02, Math.cos(a) * 6.5); rg.add(m); }
  rg.position.set(cx, cy, STEINE_Z); rg.traverse((o) => { o.userData.noSee = o.userData.noOutline = true; }); w.group.add(rg);
  // Stadttor mit Palisade, dahinter die Lichter von Wolkenhain
  const gx = bend(TOR_Z), wall = [];
  for (const s of [-1, 1]) for (let k = 0; k < 13; k++) { const x = gx + s * (5 + k * 2.05), z = TOR_Z - 1 + Math.abs(k) * 0.12; wall.push({ x, z, r: -s * 0.06, s: 1.12, y: -0.3 }); }
  w.addInstanced(wall, palisadeGeo());
  w.loadGate?.([{ x: gx, z: TOR_Z - 1.5, r: 0 }], H);
  w.dawnGlow = glow('#ffd890', 46, 0); w.dawnGlow.position.set(gx, 9, -14); w.group.add(w.dawnGlow);
  for (let k = 0; k < 26; k++) { const s = glow('#ffd27a', 0.9 + rnd(), 0.8), x = gx + (rnd() - 0.5) * 56, z = -4 - rnd() * 24; s.position.set(x, H(x, z) + 2 + rnd() * 3, z); w.group.add(s); }
}

// Blitz: gezackte Leuchtlinie aus dem Himmel
function boltMesh(x, y, z, color = '#e8f4ff', top = 24, wide = 0.16) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const arm = (from, to, w, n) => {
    const p = [], ix = [];
    for (let i = 0; i <= n; i++) { const f = i / n, j = i && i < n ? 1 : 0, px = lerp(from[0], to[0], f) + (Math.random() - 0.5) * 2 * j, py = lerp(from[1], to[1], f), pz = lerp(from[2], to[2], f) + (Math.random() - 0.5) * 2 * j; p.push(px - w, py, pz, px + w, py, pz, px, py, pz - w, px, py, pz + w); if (i < n) { const a = i * 4; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a + 2, a + 3, a + 6, a + 3, a + 7, a + 6); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); g.add(new THREE.Mesh(geo, mat));
  };
  arm([x + (Math.random() - 0.5) * 8, y + top, z - 3], [x, y, z], wide, 11);
  for (let k = 0; k < 2; k++) { const h = 6 + Math.random() * 9; arm([x + (Math.random() - 0.5) * 3, y + h, z - 1], [x + (Math.random() - 0.5) * 11, y + h - 5, z], wide * 0.5, 5); }
  g.traverse((o) => { o.userData.noSee = o.userData.noOutline = true; o.frustumCulled = false; });
  return { g, mat, t: 0 };
}

export class Prolog {
  constructor(game, world, portrait) {
    this.g = game; this.w = world; this.map = world.map; this.portrait = portrait;
    this.air = new Ambient(game, world);
    this.air.fix = { t: 0.03, w: 'regen', wind: 1 }; this.air.w.regen = 1; this.air.w.wind = 0.6;
    this.dawn = 0; this.wantDawn = 0; this.flash = 0; this.nextBolt = 4; this.bolts = []; this.wild = 0;
    this.st = -1; this.n = 0;
    this.hud = el('pro-hud panel'); this.talk = el('pro-talk');
    game.hud.root.append(this.hud, this.talk);
    this.hud.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'skip') this.askSkip(); if (a === 'wear') game.send({ t: 'use', id: 'karawanenklinge' }); });
    document.body.classList.add('prolog');
    // Lichtsäule am Ziel mit hüpfendem Pfeil
    const add = (o) => new THREE.MeshBasicMaterial({ color: '#ffe48a', transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.goal = new THREE.Group();
    this.goalRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 40), add(0.8)); this.goalRing.rotation.x = -Math.PI / 2; this.goalRing.position.y = 0.12;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 9, 24, 1, true), add(0.13)); beam.position.y = 4.5;
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 4), new THREE.MeshBasicMaterial({ color: '#ffd23a' })); this.arrow.rotation.x = Math.PI;
    this.goal.add(this.goalRing, beam, this.arrow); this.goal.visible = false; this.goal.traverse((o) => { o.userData.noSee = o.userData.noOutline = true; });
    world.group.add(this.goal);
  }
  dispose() { this.air.dispose(); this.hud.remove(); this.talk.remove(); clearInterval(this.typing); document.body.classList.remove('prolog', 'pro-hieb', 'pro-kraft'); }

  // ---------------------------------------------------------------- Nachrichten
  set(m) {
    const g = this.g, fx = g.fx;
    if (m.say) return this.say(m.say);
    if (m.welle) { this.strike(bend(38), 36); g.sound.play('roar'); g.s3d.shake = 0.8; return; }
    if (m.krach) {   // Donnerhauer rammt den Fels
      fx.debris(m.x, this.map.heightAt(m.x, m.z) + 0.8, m.z, 34, 8); fx.shock(m.x, m.z, '#ffe08a', 7, 3, 90); g.s3d.shake = 1.8; g.slowmo?.(260, 0.3); g.sound.play('quake'); g.sound.play('heavy');
      const e = g.ents.get(m.id); if (e) { fx.shout(e, 'Benommen!', 'multi'); for (let i = 0; i < 3; i++) setTimeout(() => fx.stars(e.rx, e.ry + 3.4, e.rz, 6), i * 700); }
      return;
    }
    if (m.kraft !== undefined) return this.power(m);
    if (m.st === undefined) return;
    const S = SCHRITTE[m.st], fresh = m.st !== this.st;
    this.st = m.st; this.n = m.n || 0; this.S = S; this.wantDawn = m.dawn;
    document.body.classList.toggle('pro-hieb', S.id === 'hieb');
    if (S.goal) this.goal.position.set(S.goal[0], this.map.groundAt(...S.goal), S.goal[1]);
    this.render(fresh);
    if (!fresh) return;
    if (m.first) this.opening(); else setTimeout(() => this.st === m.st && this.say(S.say), S.id === 'tor' ? 1800 : 350);
    if (m.st > 0 && !m.first) g.sound.play('quest', 0.7);
    if (S.id === 'steine') { this.wild = 1; g.s3d.shake = 0.5; g.sound.play('roar'); for (let i = 0; i < 5; i++) setTimeout(() => this.w.runes.parent && this.stoneRay(i), 500 + i * 260); }
    if (S.id === 'tor') this.sunrise();
  }
  render(fresh) {
    const S = this.S, i = this.st;
    const key = { anlegen: `<button class="btn small" data-a="wear">${gi('schwerter')} Anlegen</button>` }[S.id] || '';
    this.hud.innerHTML = `<div class="pro-pips">${SCHRITTE.map((_, k) => `<i class="${k < i ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</div><b>${S.title}</b><span>${S.text}</span>${S.n > 1 ? `<div class="pro-count"><i style="width:${Math.min(100, this.n / S.n * 100)}%"></i><em>${Math.min(this.n, S.n)} / ${S.n}</em></div>` : ''}<div class="pro-foot">${key}<button class="pro-skip" data-a="skip">Überspringen</button></div>`;
    if (fresh) { this.hud.classList.remove('neu'); void this.hud.offsetWidth; this.hud.classList.add('neu'); }
  }
  askSkip() {
    if (this.sure) return this.g.send({ t: 'prolog', a: 'skip' });
    this.sure = true; const b = this.hud.querySelector('.pro-skip'); b.textContent = 'Wirklich direkt in die Stadt?'; b.classList.add('sure');
    setTimeout(() => { this.sure = false; if (b.isConnected) { b.textContent = 'Überspringen'; b.classList.remove('sure'); } }, 3500);
  }
  // Konrads Worte erscheinen Buchstabe für Buchstabe
  say(text) {
    clearInterval(this.typing); clearTimeout(this.hide);
    if (!this.face) { this.talk.innerHTML = '<div class="pic"></div><div class="txt"><b>Wache Konrad</b><p></p></div>'; this.talk.querySelector('.pic').append(this.portrait(NPCS.konrad.look, 128)); this.face = true; }
    const p = this.talk.querySelector('p'); let n = 0; text = tr(text); p.translate = false;   // Schrift läuft Zeichen für Zeichen ein, deshalb vorher übersetzen
    this.talk.classList.add('on'); p.textContent = '';
    this.typing = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n % 6 === 0) this.g.sound.play('click', 0.25); if (n >= text.length) { clearInterval(this.typing); this.hide = setTimeout(() => this.talk.classList.remove('on'), 2600 + text.length * 45); } }, 34);
  }

  // ---------------------------------------------------------------- Regie
  opening() {
    const g = this.g, H = (x, z) => this.map.heightAt(x, z), [sx, sz] = SCHRITTE[0].start, fire = this.map.def.wagons[1];
    g.cinema.play({
      ms: 10500, blendIn: 0.01, blendOut: 1.1,
      cam: (k, t) => {   // erst über der Straße heran, vorbei am brennenden Wagen, dann hinunter zur eigenen Figur
        if (t < 5.4) { const f = ease(t / 5.6), z = lerp(74, fire[1] + 3, f); return { x: lerp(bend(74), fire[0] - 2, f), z, y: H(bend(z), z) + 1, dist: lerp(38, 15, f), yaw: lerp(0.75, -0.35, f), pitch: lerp(0.34, 0.24, f) }; }
        const f = ease((t - 5.4) / 4.2); return { x: sx, z: sz, y: H(sx, sz) + 0.3, dist: lerp(7, 15, f), yaw: lerp(-1.2, 0, f), pitch: lerp(0.32, 0.62, f) };
      },
      cues: [
        [500, () => this.strike(bend(82) + 9, 78)],
        [1300, () => g.cinema.showCard('kapitel', '<small>Auf der Straße nach Wolkenhain</small><b>Die Sturmnacht</b>', 3600)],
        [3300, () => { this.strike(fire[0] - 5, fire[1] - 7); g.sound.play('roar'); }],
        [5300, () => { g.fx.screenFlash('#e8f4ff', 0.9, 700); this.boom(1); }],
        [8300, () => this.say(SCHRITTE[0].say)],
      ],
    });
    const wait = setInterval(() => { if (!g.cinema.active) { clearInterval(wait); if (this.st === 0 && !this.face) this.say(SCHRITTE[0].say); } }, 300);
  }
  // Ein Ahne fährt in die Figur: Blitz, Zeitlupe, Kamera kreist
  power(m) {
    const g = this.g, e = g.ents.get(m.id) || g.me; if (!e) return;
    document.body.classList.toggle('pro-kraft', !!m.kraft);
    if (!m.kraft) { g.fx.sparkleUp(e.rx, e.ry, e.rz, '#bfe8ff', 60, 1.4); g.fx.pillar(e.rx, e.rz, '#bfe8ff', 14, 1.8, 1); g.sound.play('teleport'); return; }
    const A = AHNEN[m.kraft], x = e.rx, z = e.rz, y = e.ry || 0, yaw = g.s3d.yaw;
    g.path = null;
    g.cinema.play({
      ms: 3600, blendIn: 0.3, blendOut: 0.7,
      cam: (k) => ({ x, y: y + 1, z, dist: 9 + k * 4, yaw: yaw - 0.9 + k * 1.5, pitch: 0.3 }),
      cues: [
        [150, () => { this.strike(x, z, A.c); g.fx.screenFlash('#ffffff', 0.8, 500); g.slowmo?.(700, 0.3); }],
        [420, () => { g.fx.pillar(x, z, A.c, 18, 2.2, 1.6); g.fx.shock(x, z, A.c, 9, 4, 110); g.fx.sparkleUp(x, y, z, A.c, 70, 1.6); g.fx.flash(x, y + 1.4, z, A.c, 9, 0.5); g.s3d.shake = 1.4; g.sound.play('power'); g.sound.play('holy'); e.play?.('cast', 900, 'skill'); }],
        [700, () => g.cinema.showCard('kapitel ahne', `<small>${A.name}</small><b>„${A.line}“</b>`, 2700)],
      ],
    });
  }
  // Nach dem Sieg reißt der Himmel auf
  sunrise() {
    const g = this.g, gx = bend(TOR_Z);
    g.sound.music('start');
    if (this.dawn > 0.5) return;
    setTimeout(() => {
      if (this.st !== stepNo('tor') || !this.w.group.parent) return;
      const { px, pz } = g;
      g.cinema.play({
        ms: 7000, blendIn: 1.2, blendOut: 1.2,
        cam: (k, t) => { const f = ease(t / 4.4); return { x: lerp(px, gx, f), y: lerp(this.map.heightAt(px, pz) + 1, 4, f), z: lerp(pz, TOR_Z, f), dist: lerp(17, 24, f), yaw: lerp(0.5, -0.12, f), pitch: lerp(0.5, 0.14, f) }; },
        cues: [[2600, () => { g.sound.play('holy'); g.cinema.showCard('kapitel hell', '<small>Der Sturm ist vorbei</small><b>Ein neuer Morgen</b>', 3600); }]],
      });
    }, 700);
  }
  stoneRay(i) { const s = this.map.def.stones[i], c = AHNEN[s.cls].c; this.g.fx.pillar(s.x, s.z, c, 12, 1.6, 1.1); this.g.fx.shock(s.x, s.z, c, 3, 2, 90); this.g.sound.play('holy', 0.6); }

  // ---------------------------------------------------------------- Wetter
  boom(v) { this.flash = 1; setTimeout(() => this.g.sound.play('quake', v), 60); this.g.s3d.shake = Math.max(this.g.s3d.shake, 0.35 * v); }
  strike(x, z, color) {
    const y = this.map.heightAt(x, z), b = boltMesh(x, y, z, color); this.w.group.add(b.g); this.bolts.push(b);
    this.g.fx.flash(x, y + 1, z, '#cfe8ff', 7, 0.3); this.g.fx.burst(x, y + 0.3, z, '#cfe8ff', 14, 5, 0.6, 0.4); this.boom(0.8);
  }
  boomAt(m) { if (m.sh === 'c' && m.r < 3 && this.S?.id === 'boss') this.strike(m.x, m.z); }   // Warnkreise der zweiten Phase werden zu Blitzen
  update(dt, t, f) {
    const g = this.g, w = this.w;
    this.dawn += ((this.wantDawn ? 1 : 0) - this.dawn) * Math.min(1, dt * (this.wantDawn ? 0.55 : 3));
    const d = this.dawn, F = this.air.fix;
    F.t = 0.03 + d * 0.215; F.w = d > 0.15 ? 'klar' : 'regen'; F.wind = 1 - d; F.speed = d > 0.1 ? 1.3 : 3;
    this.air.update(dt, t, f);
    // Sturmnacht: genug Licht zum Spielen, aber kalt; zum Morgen hin golden
    const s = g.s3d;
    s.hemi.intensity *= 1.12 - d * 0.1;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.flash > 0) { const k = this.flash * (0.6 + 0.4 * Math.sin(t * 60)); s.hemi.intensity += k * 2.4; s.scene.background.lerp(new THREE.Color('#9fb8e8'), k * 0.7); s.scene.fog.color.lerp(new THREE.Color('#9fb8e8'), k * 0.6); }
    w.puddle.opacity = 0.3 + d * 0.15 + this.flash * 0.4; w.dawnGlow.material.opacity = d * 0.75;
    this.nextBolt -= dt;
    if (this.nextBolt < 0 && d < 0.05 && !g.cinema.active) { this.nextBolt = 6 + Math.random() * 9; const side = Math.random() < 0.5 ? -1 : 1, z = f.z - 14 - Math.random() * 14; this.strike(bend(z) + side * (13 + Math.random() * 9), z); }
    this.bolts = this.bolts.filter((b) => { b.t += dt; b.mat.opacity = Math.max(0, 1 - b.t / 0.34) * (Math.sin(b.t * 90) > -0.4 ? 1 : 0.3); if (b.t < 0.34) return true; b.g.removeFromParent(); b.g.traverse((o) => o.geometry?.dispose()); b.mat.dispose(); return false; });
    // Flammen steigen auf und reißen ab
    for (const s of w.fires || []) { const k = (t * 0.9 + s.userData.ph) % 1, [x, y, z] = s.userData.o; s.position.set(x + Math.sin(t * 5 + s.userData.ph * 9) * 0.15 + k * 0.7, y + k * 2.6, z); s.scale.setScalar((1 - k) * 2.3 + 0.2); s.material.opacity = Math.min(1, k * 6) * (1 - k) * 0.95; }
    if (Math.random() < dt * 9 && w.fires) { const [x, y, z] = w.fires[0].userData.o; g.fx.particle?.({ x: x + Math.random() - 0.5, y: y + 1.5, z, c: '#ffb04a', vx: 1 + Math.random(), vy: 2 + Math.random() * 2, vz: Math.random() - 0.5, size: 0.16, life: 1.6, g: 0 }); }
    this.runeK = (this.runeK || 0) + ((['steine', 'rotte', 'boss'].includes(this.S?.id) ? 1 : 0.06) - (this.runeK || 0)) * Math.min(1, dt * 2);
    w.runes.children.forEach((r, i) => { if (i < 3) r.material.opacity = this.runeK * (0.5 + Math.sin(t * 2 + i) * 0.2); }); w.runes.rotation.y = t * 0.06;
    const near = this.S?.goal && Math.hypot(f.x - this.goal.position.x, f.z - this.goal.position.z) < 5;
    if (near) this.reached = this.st;
    this.goal.visible = !!this.S?.goal && !g.cinema.active && this.reached !== this.st;
    if (this.goal.visible) { this.goalRing.scale.setScalar(1 + Math.sin(t * 4) * 0.1); this.arrow.position.y = 3.6 + Math.abs(Math.sin(t * 3)) * 0.7; this.arrow.rotation.y = t * 2; }
  }
}

// Ankunft: die Kamera schwebt über die Dächer herab auf den Platz
export function arrival(game, story) {
  const g = game, x = g.px, z = g.pz, y = g.heightAt(x, z);
  g.sound.play('victory');
  g.cinema.play({
    ms: story ? 7600 : 4200, blendIn: 0.01, blendOut: 1.3,
    cam: (k) => { const f = ease(k * 1.05); return { x: lerp(x + 6, x, f), y: y + lerp(7, 1, f), z: lerp(z - 16, z, f), dist: lerp(62, 24, f), yaw: lerp(1.9, 0, f), pitch: lerp(0.3, 0.72, f) }; },
    cues: [[700, () => g.cinema.showCard('kapitel hell', '<small>Die Stadt über den Wiesen</small><b>Wolkenhain</b>', story ? 4400 : 2600)]],
  });
}
