// Brumm, der Bär des Bärenhüters: Modell aus tools/blender/baer.py, dazu eigene Haltungen (aufrichten, Pranke, Sprung, Schlaf).
import * as THREE from 'three';
import { Ent, Label, shadowMesh } from './entity.js';
import { glowSprite } from './world.js';
import { Mob3D } from './mob3d.js';
import { hasSculpt } from './bestiary.js';

const DEF = { id: 'baer', kind: 'bear', name: 'Brumm', c: '#b8743c', c2: '#f6d6a2', scale: 1 };
const SIZE = 1.18, HIND = -0.5;   // HIND: hier stehen die Hinterbeine, darum richtet er sich auf
const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const wave = (k, a, b) => Math.max(0, Math.min(1, k / a, (1 - k) / b));
const soft = (k) => k * k * (3 - 2 * k);

export class BearEnt extends Ent {
  constructor(game, d) {
    super(game, d);
    this.def = DEF; this.scale = 1; this.grow = 1; this.lie = 0;
    this.shadow = shadowMesh(0.95);
    this.group.add(this.shadow);
    this.label = new Label(game.labelLayer, 'name');
    this.apply(d);
    this.mount();
  }
  apply(d) {
    super.apply(d);
    if (d.own !== undefined) this.own = d.own;
    if (d.name) this.name = d.name;
    if (d.von) this.von = d.von;
    if (d.lvl) this.lvl = d.lvl;
    if (d.ur) this.urUntil = performance.now() + d.ur;
  }
  mount() {
    this.m3?.root.removeFromParent();
    this.m3 = new Mob3D(DEF);
    this.group.add(this.m3.root);
    this.yaw3 = this.f;
  }
  get ur() { return this.urUntil > performance.now() && !this.dead; }
  // Haltung: 'ruf' aufrichten und brüllen, 'pranke' Rundumschlag, 'hieb' normaler Schlag, 'stampf' Urbär stampft
  pose(k, ms) { this.act = { k, t: 0, T: ms / 1000 }; }
  play(anim, dur) { if (this.dead || (this.act && this.act.k !== 'hieb')) return; if (anim === 'attack') { this.side = -(this.side || 1); this.pose('hieb', 460); } }
  hitFrom(src) { if (src && !this.ur) this.m3.knock(this.rx - src.rx, this.rz - src.rz, 0.1); }
  jump(x, z, ms) { this.leap = { x0: this.rx, z0: this.rz, x, z, t: performance.now(), ms }; this.act = null; }
  update(dt, now) {
    if (!this.m3.sculpted && hasSculpt('baer')) this.mount();
    const m = this.m3;
    this.yaw3 += turn(this.f, this.yaw3) * Math.min(1, dt * 11);
    // Sprung aufs Ziel: hoher Bogen, unabhängig von den Meldungen des Servers
    let up = 0, lean = 0, front = 0, hind = 0;
    const L = this.leap;
    if (L) {
      const k = Math.min(1, (now - L.t) / L.ms);
      this.rx = L.x0 + (L.x - L.x0) * k; this.rz = L.z0 + (L.z - L.z0) * k;
      if (Math.hypot(L.x - L.x0, L.z - L.z0) > 0.3) this.yaw3 = this.f = Math.atan2(L.x - L.x0, L.z - L.z0);
      up = Math.sin(k * Math.PI) * 2.1; lean = -0.55 + k * 1.05; front = -1.1 + k * 0.7; hind = 0.9 - k * 1.2;
      if (now - L.t > L.ms + 60) this.leap = null;
    }
    m.update(dt, 'live', this.moving && !this.dead && !L, this.yaw3, now);
    this.ry = this.game.heightAt(this.rx, this.rz);
    // Urbär: wächst mit einem Ruck
    const want = this.ur ? 1.55 : 1;
    this.grow += (want - this.grow) * Math.min(1, dt * 7);
    m.root.scale.setScalar(SIZE * 1.3 * this.grow);
    if (this.ur !== !!this.aura) {
      if (this.aura) { this.group.remove(this.aura); this.aura.material.dispose(); this.aura = null; }
      else { this.aura = glowSprite('#ffc04a', 7.5, 0.45); this.aura.position.y = 1.6; this.group.add(this.aura); }
    }
    if (this.aura) this.aura.material.opacity = 0.32 + Math.sin(now / 160) * 0.12;
    // Schlafen statt sterben: legt sich hin und schnarcht
    this.lie += ((this.dead ? 1 : 0) - this.lie) * Math.min(1, dt * 5);
    const A = this.act, b = m.body, legs = {};
    for (const l of m.legs) legs[l.name] = l;
    let roll = 0, yaw = 0, paw = 0;
    if (A) {
      A.t += dt; const k = A.t / A.T;
      if (k >= 1 || this.dead) this.act = null;
      else if (A.k === 'ruf') { const w = soft(wave(k, 0.22, 0.24)); lean = -1.02 * w; front = -0.7 * w; roll = Math.sin(A.t * 38) * 0.035 * w; if (m.head) m.head.rotation.x = -0.35 * w + Math.sin(A.t * 45) * 0.05 * w; }
      else if (A.k === 'stampf') { const w = k < 0.55 ? soft(Math.min(1, k / 0.3)) : Math.max(0, 1 - (k - 0.55) / 0.08); lean = -1.05 * w; front = -0.9 * w; if (k > 0.6) lean = 0.12 * (1 - k) * 2; }
      else if (A.k === 'pranke') { const w = soft(wave(k, 0.18, 0.3)); lean = -0.42 * w; yaw = -Math.PI * 2 * soft(Math.min(1, k / 0.8)); paw = 1.9 * w; roll = 0.18 * w; }
      else { const w = Math.sin(Math.min(1, k * 1.15) * Math.PI); lean = -0.34 * w; yaw = this.side * 0.45 * Math.sin(k * Math.PI * 2); paw = 1.6 * w; }
    }
    // um die Hinterbeine kippen
    b.rotation.set(lean, yaw, roll);
    b.position.y += -HIND * Math.sin(-lean) + (lean > 0 ? 0 : 0); b.position.z += HIND - HIND * Math.cos(lean);
    for (const s of ['leg0', 'leg1']) if (legs[s] && (front || paw)) { const main = (s === 'leg1') === ((this.side || 1) > 0); legs[s].rotation.x = front - (main ? paw : paw * 0.25); legs[s].rotation.z = (main ? -paw * 0.25 : 0) * (s === 'leg1' ? 1 : -1); } else if (legs[s]) legs[s].rotation.z = 0;
    for (const s of ['leg2', 'leg3']) if (legs[s] && (lean || hind)) { legs[s].rotation.x = -lean + hind; }
    if (this.lie > 0.01) {
      const w = this.lie; b.position.y -= 0.36 * w; b.rotation.z += 0.1 * w;
      b.scale.y *= 1 - 0.08 * w + Math.sin(now / 620) * 0.03 * w;
      for (const [s, l] of Object.entries(legs)) { const f = s < 'leg2'; l.rotation.x = (f ? -1.35 : 1.25) * w; l.rotation.z = (s === 'leg1' || s === 'leg3' ? 0.25 : -0.25) * w; }
      if (m.head) { m.head.rotation.x = 0.42 * w; m.head.rotation.z = 0.12 * w; }
      if (this.dead && now > (this.zAt || 0)) { this.zAt = now + 1300; this.game.fx.text(this, 'Z z z', 'missn', { life: 1.2 }); }
    } else if (m.head) m.head.rotation.z = 0;
    this.group.position.set(this.rx, this.ry + up, this.rz);
    this.shadow.position.y = 0.04 - up;
    this.shadow.scale.setScalar(this.grow * (1 - Math.min(0.35, up * 0.12)));
  }
  headY() { return (this.dead ? 1.5 : 2.55) * this.grow + 0.25; }
}
