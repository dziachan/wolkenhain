// Effekte: Schadenszahlen, Geschosse, Funken, Magiekreise, Boss-Telegraphs, Stufenaufstieg …
import * as THREE from 'three';
import { glowTex } from './world.js';
import { runeCircleTexture, telegraphTexture, starTexture } from './textures.js';
import { toScreen } from './entity.js';
import { makeCanvas } from './paint.js';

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
  fire: { c: '#ff8a2a', s: 1.1, trail: '#ffcf5a' },
  frost: { c: '#8fe8ff', s: 1.0, trail: '#ffffff' },
  bolt: { c: '#fff06a', s: 1.0, trail: '#ffffff' },
  holy: { c: '#fff6b0', s: 1.1, trail: '#ffe066' },
  magic: { c: '#c8a0ff', s: 0.9, trail: '#ffffff' },
  poison: { c: '#8fff5a', s: 0.9, trail: '#4fbf3a' },
  spirit: { c: '#9fe8ff', s: 1.0, trail: '#c8f4ff' },
  arrow: { c: '#ffffff', s: 0.5, arrow: true },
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
  burst(x, y, z, c, n = 10, sp = 3, size = 0.5, life = 0.5, up = 1) {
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
  dmg(ent, v, crit, mine, dot) {
    const cls = crit ? 'crit' : mine ? 'mine' : ent === this.game.me ? 'taken' : 'other';
    this.text(ent, crit ? `<span class="pop"><small>KRITISCH</small>${v}<i>!</i></span>` : `<span class="pop">${v}</span>`, 'dmg ' + cls + (dot ? ' dot' : ''), { life: crit ? 1.3 : 1.0 });
  }
  heal(ent, v) { this.text(ent, '+' + v, 'healn', { static: true, rise: 50 }); }
  miss(ent) { this.text(ent, 'Verfehlt', 'missn', { static: true }); }
  shout(ent, txt, cls = '') { this.text(ent, txt, 'shoutn ' + cls, { static: true, life: 1.6, rise: 18, dy: 0.5 }); }

  // ---------------------------------------------------------------- Geschosse
  projectile(src, dst, kind, ms = 300, onHit = null) {
    const P = PROJ[kind] || PROJ.magic;
    let sp;
    if (P.arrow) sp = this.particle({ map: arrowTex, x: src.rx, y: 1, z: src.rz, s: 1.3, life: 99, normal: true });
    else if (P.rock) sp = this.particle({ map: rockTex, x: src.rx, y: 1, z: src.rz, s: 0.5, life: 99, normal: true, spin: 10 });
    else sp = this.particle({ x: src.rx, y: 1, z: src.rz, c: P.c, s: P.s, life: 99 });
    const core = !P.arrow && !P.rock ? this.particle({ x: src.rx, y: 1, z: src.rz, c: '#ffffff', s: P.s * 0.45, life: 99 }) : null;
    this.projs.push({ sp, core, src, dst, P, t: 0, dur: Math.max(0.12, ms / 1000), sx: src.rx, sz: src.rz, sy: (src.ry || 0) + 1.0, onHit, kind, arc: P.rock ? 1.4 : 0.3 });
  }

  // ---------------------------------------------------------------- Telegraphs
  telegraph(m) {
    const h = this.game.heightAt(m.x, m.z) + 0.07;
    let geo;
    if (m.sh === 'line') {
      geo = new THREE.PlaneGeometry(m.w, m.len);
      geo.translate(0, m.len / 2, 0);
    } else geo = new THREE.CircleGeometry(m.r, 48);
    const fillGeo = geo.clone();
    const base = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: m.sh === 'line' ? null : teleTex, color: '#ff3a3a', transparent: true, opacity: 0.45, depthWrite: false }));
    const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: '#ff6a3a', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    const g = new THREE.Group();
    base.rotation.x = fill.rotation.x = -Math.PI / 2;
    g.add(base, fill);
    g.position.set(m.x, h, m.z);
    if (m.sh === 'line') g.rotation.y = m.ang + Math.PI; // Linie entlang ang (atan2(dx,dz))
    if (m.sh === 'line') { base.rotation.z = 0; fill.rotation.z = 0; }
    this.scene.add(g);
    // Rand
    if (m.sh !== 'line') {
      const edge = new THREE.Mesh(new THREE.RingGeometry(m.r * 0.94, m.r, 48), new THREE.MeshBasicMaterial({ color: '#ffdd55', transparent: true, depthWrite: false }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.y = 0.01;
      g.add(edge);
    }
    this.decals.push({ m: g, fill, t: 0, life: m.dur / 1000, kind: 'tele', sh: m.sh });
  }
  boom(m) {
    const col = '#ff7a3a';
    if (m.sh === 'line') {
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
    const y = (src.ry || 0);
    const col = def.icon?.c || '#ffffff';
    switch (def.fx) {
      case 'slash': if (dst) { this.slash(dst.rx, (dst.ry || 0) + 1, dst.rz, col, 2.6); this.stars(dst.rx, (dst.ry || 0) + 1, dst.rz, 5); } break;
      case 'whirl': this.ring(src.rx, src.rz, col, 0.5, def.radius || 3.3, 0.4, 0.5); for (let k = 0; k < 3; k++) setTimeout(() => this.slash(src.rx, y + 1, src.rz, col, 3.4), k * 80); break;
      case 'quake': this.ring(src.rx, src.rz, '#d6a05a', 0.5, def.radius || 4, 0.5); this.burst(src.rx, y + 0.3, src.rz, '#c8a070', 24, 5, 0.7, 0.6); this.game.s3d.shake = 0.8; break;
      case 'heal': this.sparkleUp(src.rx, y, src.rz, '#9affb8'); this.rune(src.rx, src.rz, '#9affb8', 1.4, 0.8); break;
      case 'buff': this.pillar(src.rx, src.rz, col, 4, 0.9, 0.9); this.sparkleUp(src.rx, y, src.rz, col, 10); break;
      case 'taunt': if (dst) this.shout(dst, '!', 'taunt'); this.ring(src.rx, src.rz, '#ff5a4a', 0.3, 2, 0.4); break;
      case 'wall': case 'shield': this.pillar(src.rx, src.rz, '#8fd8ff', 3, 1, 1); break;
      case 'frost': case 'frostnova': this.ring(src.rx, src.rz, '#8fe8ff', 0.5, def.radius || 4, 0.6); this.burst(src.rx, y + 0.4, src.rz, '#cff6ff', 26, 6, 0.6, 0.7, 0.5); break;
      case 'barrier': this.pillar(src.rx, src.rz, '#8fb8ff', 3, 1, 1.1); break;
      case 'leap': this.burst(src.rx, y + 0.3, src.rz, '#e8e0d0', 10, 3, 0.6, 0.4); break;
      case 'eye': case 'aim': this.pillar(src.rx, src.rz, '#9affb8', 3, 0.8, 0.8); break;
      case 'bless': this.pillar(dst ? dst.rx : src.rx, dst ? dst.rz : src.rz, '#ffe066', 4, 1, 0.9); break;
      case 'healcircle': this.rune(src.rx, src.rz, '#9affb8', def.radius || 8, 1.0); this.sparkleUp(src.rx, y, src.rz, '#9affb8', 30, def.radius || 8); break;
      case 'revive': if (dst) { this.pillar(dst.rx, dst.rz, '#fff6b0', 7, 1.5, 1.2); this.sparkleUp(dst.rx, dst.ry || 0, dst.rz, '#fff6b0', 24); } break;
      case 'shout': this.ring(src.rx, src.rz, '#ff9a4a', 0.5, 6, 0.6, 0.4); break;
      default:
        if (def.type === 'self' || def.type === 'aoeSelf') this.sparkleUp(src.rx, y, src.rz, col, 10);
    }
  }
  groundFx(fx, x, z, r, w) {
    const h = this.game.heightAt(x, z);
    if (fx === 'meteor') {
      const sp = this.particle({ x: x - 6, y: h + 16, z: z - 4, c: '#ff8a2a', s: 3, life: 0.45, vx: 13, vy: -35, vz: 9 });
      setTimeout(() => {
        this.ring(x, z, '#ff8a2a', 0.5, r * 1.2, 0.6);
        this.burst(x, h + 0.5, z, '#ffb35a', 30, r * 1.6, 1.0, 0.7, 1.4);
        this.game.s3d.shake = Math.max(this.game.s3d.shake, 0.6);
      }, 420);
    } else if (fx === 'rain') {
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * 6.28, d = Math.random() * r;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        setTimeout(() => {
          this.particle({ map: arrowTex, x: px, y: h + 8, z: pz, vy: -26, s: 1.2, life: 0.3, normal: true, rot: -Math.PI / 2 });
          setTimeout(() => this.burst(px, h + 0.2, pz, '#e8d7b0', 3, 2, 0.4, 0.3), 290);
        }, Math.random() * 300);
      }
      this.ring(x, z, '#e8d7b0', r * 0.9, r, 0.35);
    } else {
      this.ring(x, z, '#ffffff', 0.3, r || 3, 0.4);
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
      const k = Math.min(1, p.t / p.dur);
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
        this.burst(x, y, z, p.P.c === '#ffffff' ? '#ffe8a0' : p.P.c, 8, 2.5, 0.5, 0.35);
        if (p.onHit) p.onHit();
        this.projs.splice(i, 1);
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.t += dt;
      const k = d.t / d.life;
      if (k >= 1) {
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
      else if (d.kind === 'tele') {
        if (d.sh === 'line') d.fill.scale.set(1, k, 1);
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
    for (const t of this.texts) t.el.remove();
    this.parts = []; this.projs = []; this.decals = []; this.texts = [];
  }
}
