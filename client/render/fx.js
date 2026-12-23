// Effekte: Schadenszahlen, Geschosse, Funken, Magiekreise, Boss-Telegraphs, Stufenaufstieg …
import * as THREE from 'three';
import { glowTex } from './world.js';
import { runeCircleTexture, telegraphTexture, starTexture } from './textures.js';
import { toScreen } from './entity.js';
import { makeCanvas } from './paint.js';
import { mainVfx, castVfx, chainFx, autoFx, buildFx, dashTrail } from './buildfx.js';
import { skillVfx, skillHit } from './skillfx.js';

function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const runeCache = new Map();
function runeTex(col) {
  if (!runeCache.has(col)) runeCache.set(col, tex(runeCircleTexture(col)));
  return runeCache.get(col);
}
const GROUP_MARK = {
  soak: { c: '#ffb800', f: '#ffe066', e: '#fff2a0', t: 'HIER STEHEN!', tc: '#ffe066' },
  mark: { c: '#8a2cff', f: '#d070ff', e: '#ff8cff', t: 'WEG VON DEN ANDEREN!', tc: '#ff9cff' },
  stack: { c: '#14b85a', f: '#6dffa8', e: '#c8ffe0', t: 'ALLE ZUSAMMEN!', tc: '#8affba' },
};
const labelCache = {};
function markLabel(sh) {
  if (labelCache[sh]) return labelCache[sh];
  const S = GROUP_MARK[sh];
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 58px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(S.t, 256, 64);
  g.fillStyle = S.tc; g.fillText(S.t, 256, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (labelCache[sh] = t);
}
let teleTex = null, starTex = null, arrowTex = null, rockTex = null, slashTex = null;

function makeArrowTex() {
  const c = makeCanvas(64, 16);
  const x = c.getContext('2d');
  x.fillStyle = '#8a5a2b'; x.fillRect(8, 7, 44, 2.5);
  x.fillStyle = '#e8eef5'; x.beginPath(); x.moveTo(64, 8); x.lineTo(50, 2); x.lineTo(50, 14); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, 2); x.lineTo(12, 8); x.lineTo(0, 14); x.lineTo(5, 8); x.fill();
  return tex(c);
}
function makeRockTex() {
  const c = makeCanvas(32, 32);
  const x = c.getContext('2d');
  x.fillStyle = '#4a4038'; x.beginPath(); x.arc(16, 16, 12, 0, 7); x.fill();
  x.fillStyle = '#b9b2a6'; x.beginPath(); x.arc(16, 16, 10, 0, 7); x.fill();
  x.fillStyle = '#e8e0d4'; x.beginPath(); x.arc(12, 12, 4, 0, 7); x.fill();
  return tex(c);
}
function makeSlashTex() {
  const c = makeCanvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.strokeStyle = g; x.lineWidth = 12; x.lineCap = 'round';
  x.beginPath(); x.arc(64, 64, 46, -2.4, 0.4); x.stroke();
  x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.8)';
  x.beginPath(); x.arc(64, 64, 36, -2.1, 0.1); x.stroke();
  return tex(c);
}

export const PROJ = {
  fire: { c: '#ff8a2a', s: 1.7, trail: '#ffb04a' },
  frost: { c: '#8fe8ff', s: 1.0, trail: '#ffffff' },
  bolt: { c: '#fff06a', s: 1.0, trail: '#ffffff' },
  holy: { c: '#fff6b0', s: 1.1, trail: '#ffe066' },
  magic: { c: '#c8a0ff', s: 0.9, trail: '#ffffff' },
  poison: { c: '#8fff5a', s: 0.9, trail: '#4fbf3a' },
  spirit: { c: '#9fe8ff', s: 1.0, trail: '#c8f4ff' },
  arrow: { c: '#ffffff', s: 0.5, arrow: true },
  arrow2: { c: '#ffe066', s: 0.5, arrow: true, trail: '#ffd45a' },
  arrowp: { c: '#8fe35a', s: 0.5, arrow: true, trail: '#8fe35a' },
  rock: { c: '#ffffff', s: 0.5, rock: true },
  shadow: { c: '#b06aff', s: 1.1, trail: '#5a2a8a' },
};

export class FX {
  constructor(game) {
    this.game = game;
    this.scene = game.s3d.scene;
    this.parts = [];
    this.projs = [];
    this.decals = [];
    this.texts = [];
    this.lines = [];
    this.homing = [];
    this.layer = game.fxLayer;
    teleTex ||= tex(telegraphTexture());
    starTex ||= tex(starTexture());
    arrowTex ||= makeArrowTex();
    rockTex ||= makeRockTex();
    slashTex ||= makeSlashTex();
    // ein festes Effektlicht (kein Hinzufügen/Entfernen zur Laufzeit -> keine Shader-Neuübersetzung)
    this.light = new THREE.PointLight('#ffffff', 0, 18, 1.6);
    this.light.userData = { t: 1, life: 1, max: 0 };
    this.scene.add(this.light);
  }

  // ---------------------------------------------------------------- Partikel
  particle(o) {
    const mat = new THREE.SpriteMaterial({
      map: o.map || glowTex(o.c || '#ffffff'), transparent: true, depthWrite: false,
      blending: o.normal ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: o.a ?? 1, rotation: o.rot || 0,
    });
    if (o.tint) mat.color.set(o.tint);
    const s = new THREE.Sprite(mat);
    s.position.set(o.x, o.y, o.z);
    s.scale.setScalar(o.s || 1);
    this.scene.add(s);
    this.parts.push({ s, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, life: o.life || 0.6, t: 0, s0: o.s || 1, s1: o.s1 ?? (o.s || 1), a0: o.a ?? 1, spin: o.spin || 0, drag: o.drag || 0 });
    return s;
  }
  // Partikelmenge je Grafikstufe (schwache Rechner bekommen weniger, aber nie langweilige Effekte)
  get q() { const g = this.game.s3d.q; return g === 'niedrig' ? 0.4 : g === 'mittel' ? 0.75 : 1; }
  burst(x, y, z, c, n = 10, sp = 3, size = 0.5, life = 0.5, up = 1) {
    n = Math.max(2, Math.round(n * this.q));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6);
      this.particle({ x, y, z, c, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (1 + Math.random() * 2), g: -6, s: size, s1: 0.05, life: life * (0.7 + Math.random() * 0.6) });
    }
  }
  // Erfahrungs-Kügelchen fliegen vom besiegten Monster zum Spieler
  orbs(x, y, z, target, n = 8, c = '#9ff0ff') {
    for (let k = 0; k < n; k++) {
      const s = this.particle({ x, y, z, c, s: 0.45, life: 99 });
      const a = Math.random() * Math.PI * 2;
      this.homing.push({ s, t: -k * 0.03, dur: 0.55 + Math.random() * 0.25, x, y, z, cx: x + Math.cos(a) * 2.2, cy: y + 1.5 + Math.random() * 1.5, cz: z + Math.sin(a) * 2.2, target });
    }
  }
  // Monster platzt beim Tod: Sterne, Funken, Ring
  pop(x, y, z, c, size = 1) {
    this.burst(x, y, z, c, 14, 4 * size, 0.6 * size, 0.55);
    this.burst(x, y, z, '#ffffff', 8, 3 * size, 0.4, 0.4);
    this.stars(x, y, z, 8);
    this.ring(x, z, c, 0.3, 2.2 * size, 0.35);
  }
  stars(x, y, z, n = 6) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      this.particle({ map: starTex, x, y, z, vx: Math.cos(a) * 2.6, vz: Math.sin(a) * 2.6, vy: 2 + Math.random() * 2, g: -7, s: 0.5, s1: 0.1, life: 0.6, normal: true, spin: 6 });
    }
  }
  sparkleUp(x, y, z, c, n = 14, r = 0.8) {
    n = Math.max(2, Math.round(n * this.q));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      this.particle({ x: x + Math.cos(a) * d, y: y + Math.random() * 0.6, z: z + Math.sin(a) * d, c, vy: 1.5 + Math.random() * 2, s: 0.35, s1: 0.05, life: 0.9 + Math.random() * 0.5 });
    }
  }
  ring(x, z, c, r0, r1, life = 0.5, y = 0.12, map = null) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, map }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, this.game.heightAt(x, z) + y, z);
    this.scene.add(m);
    this.decals.push({ m, t: 0, life, r0, r1, kind: 'ring' });
  }
  rune(x, z, c, r, life, follow = null) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: runeTex(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: c }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, this.game.heightAt(x, z) + 0.08, z);
    m.scale.setScalar(r);
    this.scene.add(m);
    const d = { m, t: 0, life, r, kind: 'rune', follow };
    this.decals.push(d);
    return d;
  }
  pillar(x, z, c, h = 6, life = 1.2, w = 1.2) {
    const g = new THREE.CylinderGeometry(w, w, h, 24, 1, true);
    g.translate(0, h / 2, 0);
    const cv = makeCanvas(4, 64);
    const cx = cv.getContext('2d');
    const gr = cx.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 64);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, map: tex(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, this.game.heightAt(x, z), z);
    this.scene.add(m);
    this.decals.push({ m, t: 0, life, kind: 'pillar' });
  }
  slash(x, y, z, c = '#ffffff', s = 2.2) {
    const sp = this.particle({ map: slashTex, x, y, z, s, s1: s * 1.2, life: 0.25, tint: c, rot: Math.random() * 6 });
    return sp;
  }
  line(a, b, c, life = 0.35, width = 3) {
    const pts = [];
    const n = 8;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const j = k === 0 || k === n ? 0 : 0.5;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, linewidth: width }));
    this.scene.add(m);
    this.decals.push({ m, t: 0, life, kind: 'fade' });
    for (const p of pts) this.particle({ x: p.x, y: p.y, z: p.z, c, s: 0.6, s1: 0.1, life: 0.3 });
  }

  // ---------------------------------------------------------------- Große Effekt-Bausteine
  // Lichtblitz: riesiger, kurzer Leuchtball + echtes Licht, das die Umgebung kurz anstrahlt
  flash(x, y, z, c, size = 4, life = 0.28) {
    this.particle({ x, y, z, c, s: size * 0.4, s1: size, life });
    this.particle({ x, y, z, c: '#ffffff', s: size * 0.25, s1: size * 0.55, life: life * 0.7 });
    const L = this.light;
    if (L) { L.color.set(c); L.position.set(x, y + 1.5, z); L.userData.t = 0; L.userData.life = life * 1.6; L.userData.max = 18 + size * 6; /* nicht zu hell, sonst färbt sich der ganze Boden ein */ L.intensity = L.userData.max; }
  }
  // Druckwelle: mehrere Ringe nacheinander, außen schneller
  shock(x, z, c, r, n = 3, step = 90, y = 0.15) {
    for (let k = 0; k < n; k++) setTimeout(() => this.ring(x, z, k % 2 ? '#ffffff' : c, 0.3, r * (1 + k * 0.35), 0.45 + k * 0.1, y + k * 0.03), k * step);
  }
  // Brocken, die durch die Luft fliegen
  debris(x, y, z, n = 14, sp = 6) {
    n = Math.max(3, Math.round(n * this.q));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
      this.particle({ map: rockTex, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 4 + Math.random() * 7, g: -22, s: 0.25 + Math.random() * 0.35, s1: 0.15, life: 0.8 + Math.random() * 0.4, normal: true, spin: (Math.random() - 0.5) * 20 });
    }
  }
  // Funkenregen: schnelle, kleine Lichtpunkte
  sparks(x, y, z, c, n = 24, sp = 9) {
    n = Math.max(4, Math.round(n * this.q));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.3) * 1.4, v = sp * (0.5 + Math.random() * 0.7);
      this.particle({ x, y, z, c, vx: Math.cos(a) * Math.cos(b) * v, vz: Math.sin(a) * Math.cos(b) * v, vy: Math.sin(b) * v + 2, g: -14, s: 0.22, s1: 0.03, life: 0.35 + Math.random() * 0.35, drag: 2 });
    }
  }
  // Spirale aus Lichtpunkten, die nach oben steigt
  spiral(x, y, z, c, n = 30, r = 1.2, h = 5) {
    n = Math.max(6, Math.round(n * this.q));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 6, d = r * (1 - (k / n) * 0.5);
      setTimeout(() => this.particle({ x: x + Math.cos(a) * d, y: y + (k / n) * 0.6, z: z + Math.sin(a) * d, c, vy: h * (0.7 + Math.random() * 0.5), vx: -Math.sin(a) * 1.5, vz: Math.cos(a) * 1.5, s: 0.45, s1: 0.05, life: 0.9 }), k * 12);
    }
  }
  // Brandfleck / Abdruck am Boden, der langsam verblasst
  scorch(x, z, r, c = '#2a1408', life = 3) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: glowTex('#ffffff'), color: c, transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, this.game.heightAt(x, z) + 0.06, z);
    m.scale.setScalar(r);
    this.scene.add(m);
    this.decals.push({ m, t: 0, life, kind: 'fade0', a0: 0.55 });
  }
  // ganzer Bildschirm blitzt kurz in einer Farbe auf
  screenFlash(c, a = 0.35, ms = 220) {
    const el = document.createElement('div');
    el.className = 'screen-flash';
    el.style.background = c;
    el.style.opacity = a;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.transition = `opacity ${ms}ms ease-out`; el.style.opacity = 0; });
    setTimeout(() => el.remove(), ms + 60);
  }
  // Treffer: kleiner Hieb und ein paar Funken – bei Krit etwas größer und golden
  impact(x, y, z, crit = false) {
    this.slash(x, y, z, crit ? '#ffe066' : '#ffffff', crit ? 2.2 : 1.6);
    this.sparks(x, y, z, crit ? '#ffe9a0' : '#ffffff', crit ? 12 : 6, crit ? 6 : 4.5);
  }
  mainVfx(def, src, dst, x, z) { mainVfx(this, def, src, dst, x, z); }
  chargeVfx(def, src, dst, x, z, ms) { castVfx(this, def, src, dst, x, z, ms); }
  buildFx(m) { return buildFx(this, m); }
  dashTrail(e, x, z, ms) { dashTrail(this, e, x, z, ms); }
  skillHit(def, src, dst) { skillHit(this, def, src, dst); }
  autoShot(src, dst, kind, ms) { autoFx(this, src, dst, kind, ms); }
  chainBolt(a, b, id) { chainFx(this, a, b, id); }
  shakeCam(v) { this.game.s3d.shake = Math.max(this.game.s3d.shake, v); }

  // ---------------------------------------------------------------- Schrift (HTML)
  text(ent, html, cls, o = {}) {
    if (!ent) return;
    const el = document.createElement('div');
    el.className = 'ftxt ' + cls;
    el.innerHTML = html;
    this.layer.appendChild(el);
    const side = (Math.random() - 0.5) * 2;
    this.texts.push({ el, x: ent.rx, z: ent.rz, y: (ent.ry || 0) + ent.headY() + (o.dy || 0), t: 0, life: o.life || 1.1, vx: o.static ? 0 : side * 30, arc: !o.static, rise: o.rise ?? 40 });
  }
  // Schnelle Treffer auf dasselbe Ziel laufen in EINER Zahl zusammen, Nebenziele und Gift bleiben klein,
  // Wuchttreffer (Asura, Meisterformen) werden riesig – so bleibt der Kampf unter den Zahlen sichtbar.
  dmg(ent, v, crit, mine, dot, { side = false, big = false } = {}) {
    const kind = dot ? 'dot' : crit ? 'crit' : side ? 'side' : 'n';
    const T = (ent.dmgT ||= {})[kind];
    if (T && T.el.isConnected && T.t < (dot ? 0.7 : 0.3)) {
      T.sum += v;
      T.num.textContent = T.sum;
      T.t = Math.min(T.t, 0.12);
      return;
    }
    if (this.texts.length > 22 && (side || dot || !mine) && ent !== this.game.me) return;
    const cls = (crit ? 'crit' : mine ? 'mine' : ent === this.game.me ? 'taken' : 'other') + (dot ? ' dot' : '') + (side ? ' side' : '') + (big ? ' big' : '');
    this.text(ent, `<span class="pop">${crit && !side ? '<small>KRITISCH</small>' : ''}<b>${v}</b>${crit ? '<i>!</i>' : ''}</span>`, 'dmg ' + cls, { life: big ? 1.7 : side || dot ? 0.8 : crit ? 1.3 : 1.0 });
    const t = this.texts[this.texts.length - 1];
    t.sum = v; t.num = t.el.querySelector('b');
    ent.dmgT[kind] = t;
  }
  heal(ent, v) { this.text(ent, '+' + v, 'healn', { static: true, rise: 50 }); }
  miss(ent) { this.text(ent, 'Verfehlt', 'missn', { static: true }); }
  shout(ent, txt, cls = '') { this.text(ent, txt, 'shoutn ' + cls, { static: true, life: 1.6, rise: 18, dy: 0.5 }); }

  // ---------------------------------------------------------------- Geschosse
  projectile(src, dst, kind, ms = 300, onHit = null, size = 1) {
    const base = PROJ[kind] || PROJ.magic, P = size === 1 ? base : { ...base, s: (base.s || 1) * size };
    let sp;
    if (P.arrow) sp = this.particle({ map: arrowTex, x: src.rx, y: 1, z: src.rz, s: 1.3, life: 99, normal: true });
    else if (P.rock) sp = this.particle({ map: rockTex, x: src.rx, y: 1, z: src.rz, s: 0.5, life: 99, normal: true, spin: 10 });
    else sp = this.particle({ x: src.rx, y: 1, z: src.rz, c: P.c, s: P.s, life: 99 });
    const core = !P.arrow && !P.rock ? this.particle({ x: src.rx, y: 1, z: src.rz, c: '#ffffff', s: P.s * 0.45, life: 99 }) : null;
    const draw = P.arrow && src.avatar?.wtype === 'bow' ? Math.min(0.25, ms * 0.00055) : 0;
    if (draw && src.action) src.action.releaseMs = draw * 1000;
    sp.visible = !draw;
    this.projs.push({ sp, core, src, dst, P, draw, t: 0, dur: Math.max(0.12, ms / 1000), sx: src.rx, sz: src.rz, sy: (src.ry || 0) + 1.0, onHit, kind, arc: P.rock ? 1.4 : 0.3 });
  }

  // ---------------------------------------------------------------- Telegraphs
  telegraph(m) {
    if (m.sh === 'soak' || m.sh === 'mark' || m.sh === 'stack') return this.groupMark(m);
    const h = this.game.heightAt(m.x, m.z) + 0.07;
    let geo;
    if (m.sh === 'l') {
      geo = new THREE.PlaneGeometry(m.w, m.len);
      geo.translate(0, m.len / 2, 0);
    } else geo = new THREE.CircleGeometry(m.r, 48);
    const fillGeo = geo.clone();
    const base = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: m.sh === 'l' ? null : teleTex, color: '#ff3a3a', transparent: true, opacity: 0.45, depthWrite: false }));
    const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: '#ff6a3a', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    const g = new THREE.Group();
    base.rotation.x = fill.rotation.x = -Math.PI / 2;
    g.add(base, fill);
    g.position.set(m.x, h, m.z);
    if (m.sh === 'l') g.rotation.y = m.ang + Math.PI; // Linie entlang ang (atan2(dx,dz))
    if (m.sh === 'l') { base.rotation.z = 0; fill.rotation.z = 0; }
    this.scene.add(g);
    // Rand
    if (m.sh !== 'l') {
      const edge = new THREE.Mesh(new THREE.RingGeometry(m.r * 0.94, m.r, 48), new THREE.MeshBasicMaterial({ color: '#ffdd55', transparent: true, depthWrite: false }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.y = 0.01;
      g.add(edge);
    }
    this.decals.push({ m: g, fill, t: 0, life: m.dur / 1000, kind: 'tele', sh: m.sh });
  }
  // Gruppen-Mechaniken: eigene Farbe und Aufschrift, damit man auf einen Blick weiß, was zu tun ist
  //   soak  (gold):  hineinstellen!      mark (lila): raus aus der Gruppe!      stack (grün): alle zusammen!
  groupMark(m) {
    const S = GROUP_MARK[m.sh];
    const follow = m.fol ? this.game.ents.get(m.fol) : null;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CircleGeometry(m.r, 48), new THREE.MeshBasicMaterial({ map: teleTex, color: S.c, transparent: true, opacity: 0.4, depthWrite: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(m.r, 48), new THREE.MeshBasicMaterial({ color: S.f, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(m.r * 0.9, m.r, 64), new THREE.MeshBasicMaterial({ color: S.e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const rune = new THREE.Mesh(new THREE.PlaneGeometry(m.r * 2.1, m.r * 2.1), new THREE.MeshBasicMaterial({ map: runeTex(S.e), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: S.e, opacity: 0.7 }));
    for (const o of [base, fill, edge, rune]) o.rotation.x = -Math.PI / 2;
    edge.position.y = 0.01; rune.position.y = 0.02;
    g.add(base, fill, edge, rune);
    // Aufschrift über dem Kreis
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: markLabel(m.sh), transparent: true, depthWrite: false, depthTest: false }));
    label.scale.set(3.2, 0.8, 1);
    label.position.y = m.sh === 'soak' ? 1.4 : 5.3;
    label.renderOrder = 10;
    g.add(label);
    const x = follow ? follow.rx : m.x, z = follow ? follow.rz : m.z;
    g.position.set(x, this.game.heightAt(x, z) + 0.07, z);
    this.scene.add(g);
    this.decals.push({ m: g, fill, edge, rune, label, t: 0, life: m.dur / 1000, kind: 'gmark', sh: m.sh, follow });
    // Wer selbst gezeichnet ist, bekommt einen deutlichen Hinweis
    if (m.sh === 'mark' && follow && follow === this.game.me) { this.game.hud.note('Du bist gezeichnet – lauf weg von deiner Gruppe!', 'warn'); this.screenFlash('#a040ff', 0.25, 300); }
    if (m.sh === 'stack' && follow === this.game.me) this.game.hud.note('Seelenkette auf dir – alle zu dir!', 'quest');
  }
  // Schutzkuppel um den Boss, solange seine Kristalle stehen
  bossShield(e, on) {
    if (!e) return;
    if (e.shieldDome) { e.group.remove(e.shieldDome); e.shieldDome.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); e.shieldDome = null; }
    e.shield = !!on;
    if (!on) { this.burst(e.rx, (e.ry || 0) + 1.5, e.rz, '#9fe8ff', 30, 6, 0.7, 0.7); this.ring(e.rx, e.rz, '#9fe8ff', 1, 6, 0.6); return; }
    const r = 1.6 + (e.def?.scale || 1) * 1.1;
    const dome = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 1.01, 2), new THREE.MeshBasicMaterial({ color: '#bff2ff', wireframe: true, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    const ground = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r * 1.04, 64), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0.06;
    wire.scale.y = 0.75;
    dome.add(shell, wire, ground);
    dome.userData.spin = wire;
    e.group.add(dome);
    e.shieldDome = dome;
    this.ring(e.rx, e.rz, '#9fe8ff', 0.5, r, 0.5);
  }
  boom(m) {
    if (GROUP_MARK[m.kind]) {
      const S = GROUP_MARK[m.kind];
      this.ring(m.x, m.z, S.e, m.r * 0.2, m.r * 1.15, 0.5);
      this.pillar(m.x, m.z, S.f, 5, 0.6, m.r * 0.9);
      this.burst(m.x, this.game.heightAt(m.x, m.z) + 0.5, m.z, S.f, 22, m.r * 1.6, 0.9, 0.6);
      const me = this.game.me;
      if (me && Math.hypot(me.rx - m.x, me.rz - m.z) < m.r + 4) this.game.s3d.shake = Math.max(this.game.s3d.shake, 0.6);
      return;
    }
    const col = '#ff7a3a';
    if (m.sh === 'l') {
      const n = Math.ceil(m.len / 1.6);
      for (let k = 0; k <= n; k++) {
        const d = (k / n) * m.len;
        const x = m.x + Math.sin(m.ang) * d, z = m.z + Math.cos(m.ang) * d;
        this.burst(x, this.game.heightAt(x, z) + 0.4, z, '#b06aff', 3, 3, 0.8, 0.5);
      }
    } else {
      this.ring(m.x, m.z, col, m.r * 0.3, m.r * 1.1, 0.45);
      this.burst(m.x, this.game.heightAt(m.x, m.z) + 0.4, m.z, col, 18, m.r * 1.2, 0.9, 0.6);
    }
    const me = this.game.me;
    if (me && Math.hypot(me.rx - m.x, me.rz - m.z) < (m.r || m.len || 6) + 4) this.game.s3d.shake = Math.max(this.game.s3d.shake, 0.7);
  }

  // ---------------------------------------------------------------- Skill-Effekte
  skillFx(def, src, dst, x, z) {
    if (!def || !src) return;
    if (skillVfx(this, def, src, dst)) return;   // eigener Effekt je Fertigkeit (skillfx.js)
    const y = (src.ry || 0);
    const col = def.icon?.c || '#ffffff';
    const T = dst || src, ty = (T.ry || 0) + 1;
    const later = (ms, fn) => setTimeout(fn, ms);
    switch (def.fx) {
      case 'slash':   // drei gekreuzte Riesenhiebe, Blitz, Funken, Stoß
        if (dst) {
          for (let k = 0; k < 3; k++) later(k * 55, () => this.slash(dst.rx, ty, dst.rz, k === 1 ? '#ffffff' : col, 3.6 + k * 0.6));
          this.flash(dst.rx, ty, dst.rz, col, 4.5);
          this.sparks(dst.rx, ty, dst.rz, col, 30, 10);
          this.stars(dst.rx, ty, dst.rz, 8);
          this.shock(dst.rx, dst.rz, col, 2.6, 2, 70);
          this.shakeCam(0.35);
        }
        break;
      case 'whirl':   // Klingensturm: sechs Hiebe im Kreis, Staubwelle, Funkenkreis
        for (let k = 0; k < 6; k++) later(k * 60, () => { const a = k * 1.05; this.slash(src.rx + Math.cos(a) * 1.4, y + 1, src.rz + Math.sin(a) * 1.4, k % 2 ? '#ffffff' : col, 4.2); });
        this.shock(src.rx, src.rz, col, def.radius || 3.3, 3, 80);
        this.burst(src.rx, y + 0.3, src.rz, '#e8d8b8', 30, 7, 0.9, 0.6, 0.4);
        this.sparks(src.rx, y + 1, src.rz, col, 40, 12);
        this.flash(src.rx, y + 1, src.rz, col, 5);
        this.shakeCam(0.5);
        break;
      case 'quake':   // Erdbeben: Bodenrisse, Felsbrocken, drei Druckwellen, Blitz, starkes Beben
        this.flash(src.rx, y + 0.5, src.rz, '#ffb060', 6);
        this.shock(src.rx, src.rz, '#d6a05a', def.radius || 4, 4, 110);
        this.debris(src.rx, y + 0.3, src.rz, 26, 8);
        this.burst(src.rx, y + 0.3, src.rz, '#c8a070', 50, 7, 1.1, 0.8, 0.6);
        this.scorch(src.rx, src.rz, (def.radius || 4) * 0.9, '#3a2410', 3.5);
        this.screenFlash('#ffd8a0', 0.25);
        this.shakeCam(1.3);
        break;
      case 'heal':    // Heilsäule mit aufsteigender Spirale
        this.pillar(T.rx, T.rz, '#9affb8', 7, 1.2, 1.1);
        this.rune(T.rx, T.rz, '#9affb8', 2.2, 1.2);
        this.spiral(T.rx, T.ry || 0, T.rz, '#b8ffd0', 40, 1.3, 5);
        this.sparkleUp(T.rx, T.ry || 0, T.rz, '#ffffff', 25, 1.2);
        this.flash(T.rx, ty, T.rz, '#9affb8', 4);
        break;
      case 'buff':    // Machtsäule: hoher Lichtstrahl, doppelte Rune, Druckwelle, Spirale
        this.pillar(src.rx, src.rz, col, 11, 1.4, 1.2);
        this.pillar(src.rx, src.rz, '#ffffff', 9, 0.8, 0.55);
        this.rune(src.rx, src.rz, col, 3, 1.4);
        this.shock(src.rx, src.rz, col, 4, 3, 100);
        this.spiral(src.rx, y, src.rz, col, 40, 1.4, 6);
        this.flash(src.rx, y + 1.2, src.rz, col, 6);
        this.screenFlash(col, 0.18);
        this.shakeCam(0.4);
        break;
      case 'taunt':
        if (dst) this.shout(dst, '!!', 'taunt');
        this.shock(src.rx, src.rz, '#ff3a2a', 5, 4, 80);
        this.flash(src.rx, y + 1.2, src.rz, '#ff4a3a', 5);
        this.sparks(src.rx, y + 1.2, src.rz, '#ff6a4a', 30, 8);
        this.shakeCam(0.5);
        break;
      case 'wall': case 'shield': case 'barrier':   // Schutzkuppel aus Licht
        this.pillar(src.rx, src.rz, '#8fd8ff', 4, 1.4, 1.5);
        this.pillar(src.rx, src.rz, '#ffffff', 6, 0.9, 0.8);
        this.rune(src.rx, src.rz, '#8fd8ff', 3, 1.4);
        this.shock(src.rx, src.rz, '#8fd8ff', 3.5, 2, 120);
        this.sparkleUp(src.rx, y, src.rz, '#cfefff', 40, 1.6);
        this.flash(src.rx, y + 1, src.rz, '#8fd8ff', 5);
        break;
      case 'frost': case 'frostnova':   // Eisexplosion: Splitter, Schnee, Frostringe, blauer Blitz
        this.flash(src.rx, y + 0.8, src.rz, '#8fe8ff', 7);
        this.shock(src.rx, src.rz, '#8fe8ff', def.radius || 4, 4, 90);
        this.burst(src.rx, y + 0.4, src.rz, '#cff6ff', 70, 9, 0.7, 0.9, 0.6);
        for (let k = 0; k < Math.round(18 * this.q); k++) { const a = Math.random() * 6.28, v = 6 + Math.random() * 6; this.particle({ map: starTex, x: src.rx, y: y + 0.8, z: src.rz, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + Math.random() * 4, g: -10, s: 0.7, s1: 0.2, life: 0.7, normal: true, tint: '#bff0ff', spin: 8 }); }
        this.scorch(src.rx, src.rz, (def.radius || 4) * 0.9, '#bfefff', 2.5);
        this.screenFlash('#bff0ff', 0.25);
        this.shakeCam(0.7);
        break;
      case 'leap':
        this.shock(src.rx, src.rz, '#e8e0d0', 3, 3, 70);
        this.debris(src.rx, y + 0.2, src.rz, 14, 6);
        this.burst(src.rx, y + 0.3, src.rz, '#e8e0d0', 30, 6, 0.8, 0.5, 0.3);
        this.flash(src.rx, y + 0.5, src.rz, '#9fe0ff', 4);
        this.shakeCam(0.6);
        break;
      case 'eye': case 'aim':
        this.pillar(src.rx, src.rz, '#ffd45a', 7, 1, 0.8);
        this.rune(src.rx, src.rz, '#ffd45a', 2.4, 1.1);
        this.spiral(src.rx, y, src.rz, '#fff0a0', 30, 1, 5);
        this.flash(src.rx, y + 1.5, src.rz, '#ffd45a', 4);
        break;
      case 'bless':
        this.pillar(T.rx, T.rz, '#ffe066', 12, 1.4, 1.2);
        this.rune(T.rx, T.rz, '#ffe066', 3, 1.4);
        this.spiral(T.rx, T.ry || 0, T.rz, '#fff6b0', 50, 1.5, 6);
        this.flash(T.rx, ty, T.rz, '#ffe066', 6);
        this.screenFlash('#fff0a0', 0.18);
        break;
      case 'healcircle': {
        const R = def.radius || 8;
        this.rune(src.rx, src.rz, '#9affb8', R, 1.4);
        this.rune(src.rx, src.rz, '#ffffff', R * 0.6, 1.2);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28; later(k * 60, () => this.pillar(src.rx + Math.cos(a) * R * 0.75, src.rz + Math.sin(a) * R * 0.75, '#9affb8', 6, 1, 0.5)); }
        this.sparkleUp(src.rx, y, src.rz, '#9affb8', 70, R);
        this.flash(src.rx, y + 1, src.rz, '#9affb8', 7);
        this.screenFlash('#c8ffd8', 0.2);
        break;
      }
      case 'revive':
        if (dst) {
          this.pillar(dst.rx, dst.rz, '#fff6b0', 16, 2.2, 1.6);
          this.pillar(dst.rx, dst.rz, '#ffffff', 14, 1.6, 0.7);
          this.rune(dst.rx, dst.rz, '#fff6b0', 3.5, 2);
          this.spiral(dst.rx, dst.ry || 0, dst.rz, '#ffffff', 60, 1.8, 7);
          this.flash(dst.rx, (dst.ry || 0) + 2, dst.rz, '#fff6b0', 9, 0.5);
          this.screenFlash('#fffbe0', 0.4, 400);
        }
        break;
      case 'shout':
        this.shock(src.rx, src.rz, '#ff9a4a', 7, 4, 90);
        this.flash(src.rx, y + 1.4, src.rz, '#ff9a4a', 5);
        this.sparks(src.rx, y + 1.4, src.rz, '#ffcf8a', 30, 10);
        this.shakeCam(0.6);
        break;
      default:
        if (def.type === 'self' || def.type === 'aoeSelf') { this.sparkleUp(src.rx, y, src.rz, col, 30); this.flash(src.rx, y + 1, src.rz, col, 4); this.shock(src.rx, src.rz, col, 3, 2); }
        else if (dst) { this.flash(dst.rx, ty, dst.rz, col, 4); this.sparks(dst.rx, ty, dst.rz, col, 20); }
    }
  }
  groundFx(fx, x, z, r, w) {
    const h = this.game.heightAt(x, z);
    if (fx === 'meteor') {
      // riesiger Feuerball mit Schweif stürzt herab, dann Explosion mit Feuerwelle, Brocken und Krater
      const fall = 520, sx = x - 9, sy = h + 24, sz = z - 6;
      const ball = this.particle({ x: sx, y: sy, z: sz, c: '#ff8a2a', s: 4.5, life: fall / 1000, vx: 9 / (fall / 1000), vy: -24 / (fall / 1000), vz: 6 / (fall / 1000) });
      const core = this.particle({ x: sx, y: sy, z: sz, c: '#fff0c0', s: 2, life: fall / 1000, vx: 9 / (fall / 1000), vy: -24 / (fall / 1000), vz: 6 / (fall / 1000) });
      void ball; void core;
      for (let k = 0; k < 14; k++) setTimeout(() => { const t = k / 14; this.particle({ x: sx + 9 * t, y: sy - 24 * t, z: sz + 6 * t, c: k % 2 ? '#ff5a1a' : '#ffb35a', s: 3 - t, s1: 0.2, life: 0.5, vy: 1 }); }, k * (fall / 14));
      this.rune(x, z, '#ff8a2a', r * 1.1, fall / 1000 + 0.2);
      setTimeout(() => {
        this.flash(x, h + 1.5, z, '#ffb35a', 12, 0.45);
        this.screenFlash('#ffcf8a', 0.5, 320);
        this.shock(x, z, '#ff8a2a', r * 1.5, 5, 80);
        this.burst(x, h + 0.5, z, '#ffb35a', 90, r * 2.4, 1.3, 0.9, 1.6);
        this.burst(x, h + 0.5, z, '#ff4a1a', 40, r * 1.6, 1.6, 1.1, 0.8);
        this.sparks(x, h + 1, z, '#fff0a0', 60, 16);
        this.debris(x, h + 0.3, z, 30, 11);
        this.scorch(x, z, r * 1.2, '#1a0a04', 6);
        this.pillar(x, z, '#ff8a2a', 10, 0.7, r * 0.6);
        this.shakeCam(1.6);
      }, fall);
    } else if (fx === 'rain') {
      const n = Math.round(34 * this.q);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * 6.28, d = Math.random() * r;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        setTimeout(() => {
          this.particle({ map: arrowTex, x: px, y: h + 10, z: pz, vy: -34, s: 1.5, life: 0.3, normal: true, rot: -Math.PI / 2 });
          this.particle({ x: px, y: h + 10, z: pz, c: '#fff0c0', vy: -34, s: 0.5, s1: 0.1, life: 0.3 });
          setTimeout(() => { this.burst(px, h + 0.2, pz, '#e8d7b0', 6, 3, 0.5, 0.35); this.ring(px, pz, '#fff0c0', 0.1, 0.9, 0.3); }, 290);
        }, Math.random() * 450);
      }
      this.rune(x, z, '#e8d7b0', r, 0.9);
      this.shock(x, z, '#fff0c0', r, 2, 200);
      setTimeout(() => this.shakeCam(0.5), 300);
    } else {
      this.shock(x, z, '#ffffff', r || 3, 2);
      this.flash(x, h + 1, z, '#ffffff', 4);
    }
  }
  levelUp(ent) {
    if (!ent) return;
    this.pillar(ent.rx, ent.rz, '#ffe066', 9, 1.8, 1.3);
    this.rune(ent.rx, ent.rz, '#ffe066', 2.4, 1.8);
    this.sparkleUp(ent.rx, ent.ry || 0, ent.rz, '#fff6a0', 40, 1.3);
    this.shout(ent, 'LEVEL UP!', 'lvlup');
  }
  summon(x, z) {
    this.ring(x, z, '#c08cff', 0.3, 2.2, 0.5);
    this.burst(x, this.game.heightAt(x, z) + 0.5, z, '#c8a0ff', 16, 3, 0.8, 0.6);
  }

  // ---------------------------------------------------------------- Update
  update(dt) {
    const cam = this.game.s3d.camera;
    const L = this.light;
    if (L && L.intensity > 0) { L.userData.t += dt; const k = L.userData.t / L.userData.life; L.intensity = k >= 1 ? 0 : L.userData.max * (1 - k) * (1 - k); }
    for (let i = this.homing.length - 1; i >= 0; i--) {
      const h = this.homing[i];
      h.t += dt;
      if (h.t < 0) continue;
      const k = Math.min(1, h.t / h.dur), e = k * k;
      const T = h.target, tx = T.rx, ty = (T.ry || 0) + 1.4, tz = T.rz;
      const q = 1 - e;
      h.s.position.set(q * q * h.x + 2 * q * e * h.cx + e * e * tx, q * q * h.y + 2 * q * e * h.cy + e * e * ty, q * q * h.z + 2 * q * e * h.cz + e * e * tz);
      if (k >= 1) {
        const p = this.parts.find((x) => x.s === h.s); if (p) p.t = p.life;
        this.burst(tx, ty, tz, '#cff8ff', 3, 1.5, 0.3, 0.25);
        this.homing.splice(i, 1);
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { this.scene.remove(p.s); p.s.material.dispose(); this.parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      if (p.life < 50) {
        p.s.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
        p.s.material.opacity = p.a0 * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
      }
      if (p.spin) p.s.material.rotation += p.spin * dt;
    }
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.t += dt;
      if (p.t < p.draw) continue;
      if (!p.sp.visible) {
        const bow = p.src.avatar;
        if (bow?.wtype === 'bow' && bow.weapon) {
          bow.weapon.getWorldPosition(p.sp.position);
          p.sx = p.sp.position.x; p.sy = p.sp.position.y; p.sz = p.sp.position.z;
        }
        p.sp.visible = true;
      }
      const k = Math.min(1, (p.t - p.draw) / (p.dur - p.draw));
      const tx = p.dst.rx, tz = p.dst.rz, ty = (p.dst.ry || 0) + Math.min(1.6, p.dst.headY() * 0.5);
      const x = p.sx + (tx - p.sx) * k, z = p.sz + (tz - p.sz) * k;
      const y = p.sy + (ty - p.sy) * k + Math.sin(k * Math.PI) * p.arc;
      p.sp.position.set(x, y, z);
      if (p.core) p.core.position.set(x, y, z);
      if (p.P.arrow) {
        const a = toScreen(cam, p.sx, p.sy, p.sz), b = toScreen(cam, tx, ty, tz);
        if (a && b) p.sp.material.rotation = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      }
      if (p.P.trail && Math.random() < 0.8) this.particle({ x, y, z, c: p.P.trail, s: p.P.s * 0.55, s1: 0.05, life: 0.3 });
      if (k >= 1) {
        this.scene.remove(p.sp); p.sp.material.dispose();
        if (p.core) { this.scene.remove(p.core); p.core.material.dispose(); }
        this.parts = this.parts.filter((q) => q.s !== p.sp && q.s !== p.core);
        const hc = p.P.c === '#ffffff' ? '#ffe8a0' : p.P.c;
        this.burst(x, y, z, hc, 14, 4, 0.6, 0.4);
        if (!p.P.arrow && !p.P.rock) { this.flash(x, y, z, hc, 3, 0.2); this.ring(x, z, hc, 0.2, 1.6, 0.3, (y - this.game.heightAt(x, z)) * 0 + 0.15); }
        if (p.onHit) p.onHit();
        this.projs.splice(i, 1);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.t += dt;
      const k = d.t / d.life;
      if (k >= 1) {
        if (d.kind === 'custom') d.fn(1, dt, d);
        this.scene.remove(d.m);
        d.m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        this.decals.splice(i, 1);
        continue;
      }
      if (d.kind === 'ring') { const r = d.r0 + (d.r1 - d.r0) * Math.sqrt(k); d.m.scale.setScalar(r); d.m.material.opacity = 1 - k; }
      else if (d.kind === 'rune') {
        d.m.rotation.z += dt * 1.2;
        if (d.follow) d.m.position.set(d.follow.rx, (d.follow.ry || 0) + 0.08, d.follow.rz);
        d.m.material.opacity = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
        d.m.scale.setScalar(d.r * (0.85 + Math.min(1, k * 5) * 0.15));
      }
      else if (d.kind === 'pillar') { d.m.material.opacity = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8; d.m.scale.set(1 - k * 0.4, 1 + k * 0.3, 1 - k * 0.4); d.m.rotation.y += dt * 2; }
      else if (d.kind === 'fade') d.m.material.opacity = 1 - k;
      else if (d.kind === 'custom') d.fn(k, dt, d);
      else if (d.kind === 'fade0') d.m.material.opacity = d.a0 * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      else if (d.kind === 'gmark') {
        if (d.follow && !d.follow.dead) d.m.position.set(d.follow.rx, (d.follow.ry || 0) + 0.07, d.follow.rz);
        d.fill.scale.setScalar(Math.max(0.01, d.sh === 'stack' ? 1 - k * 0.85 : k));
        d.fill.material.opacity = 0.3 + k * 0.35;
        d.rune.rotation.z += dt * (d.sh === 'mark' ? 2.4 : 1.1) * (d.sh === 'stack' ? -1 : 1);
        const pulse = 0.75 + Math.sin(d.t * (6 + k * 10)) * 0.25;
        d.edge.material.opacity = pulse;
        d.label.material.opacity = k < 0.1 ? k / 0.1 : 1;
      }
      else if (d.kind === 'tele') {
        if (d.sh === 'l') d.fill.scale.set(1, k, 1);
        else d.fill.scale.setScalar(Math.max(0.01, k));
        d.fill.material.opacity = 0.35 + k * 0.3;
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.t += dt;
      const k = t.t / t.life;
      if (k >= 1) { t.el.remove(); this.texts.splice(i, 1); continue; }
      const s = toScreen(cam, t.x, t.y, t.z);
      if (!s) { t.el.style.display = 'none'; continue; }
      t.el.style.display = '';
      let ox = 0, oy;
      if (t.arc) { ox = t.vx * k * 1.6; oy = -Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.85) * 55 - k * 10; }
      else oy = -k * t.rise;
      const sc = k < 0.12 ? 0.6 + (k / 0.12) * 0.7 : k < 0.25 ? 1.3 - ((k - 0.12) / 0.13) * 0.3 : 1;
      t.el.style.transform = `translate(${(s[0] + ox) | 0}px, ${(s[1] + oy) | 0}px) translate(-50%,-50%) scale(${sc.toFixed(2)})`;
      t.el.style.opacity = k > 0.7 ? String(1 - (k - 0.7) / 0.3) : '1';
    }
  }

  clear() {
    this.homing = [];
    for (const p of this.parts) this.scene.remove(p.s);
    for (const p of this.projs) { this.scene.remove(p.sp); if (p.core) this.scene.remove(p.core); }
    for (const d of this.decals) this.scene.remove(d.m);
    if (this.light) this.light.intensity = 0;
    for (const t of this.texts) t.el.remove();
    this.parts = []; this.projs = []; this.decals = []; this.texts = [];
  }
}
