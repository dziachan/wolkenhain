// Mesa-Spielfigur: eigene, kantige Low-Poly-Figur im gemalten Stil (flache Schattierung, keine Umrisse).
// Umhang, Kapuze/Hut, Schulterstücke und Waffe je nach Ausrüstung; Animationen komplett prozedural.
// Gleiche Schnittstelle wie die Wolkenhain-Figur: root, setLook, setBase, attack, hurt, update, dispose, ride.
import * as THREE from 'three';

const MATS = new Map();
function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!MATS.has(k)) MATS.set(k, new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o }));
  return MATS.get(k);
}
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const GEO = new Map();
const geo = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };
function M(g, c, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(g, mat(c, o.emissive ? { emissive: o.emissive, emissiveIntensity: o.ei ?? 0.8 } : {}));
  m.position.set(x, y, z);
  if (o.s) m.scale.set(...o.s);
  if (o.r) m.rotation.set(...o.r);
  m.castShadow = true;
  return m;
}
const box = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (a, b, h, n = 6) => geo(`c${a}|${b}|${h}|${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const ico = (r, d = 1) => geo(`i${r}|${d}`, () => new THREE.IcosahedronGeometry(r, d));
const cone = (r, h, n = 6) => geo(`k${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n));
// Gliedmaße: Drehpunkt oben, hängt nach unten
function limb(len, r0, r1, c) {
  const p = new THREE.Group();
  const m = M(cyl(r0, r1, len, 6), c, 0, -len / 2, 0);
  p.add(m);
  return p;
}

// ------------------------------------------------------------------ Waffen (einfach, gut lesbar)
function weapon(W) {
  const g = new THREE.Group();
  if (!W) return g;
  const c = W.c || '#d8dee6', c2 = W.c2 || '#6a4a2a', glow = W.glow;
  const st = W.st || W.w;
  if (W.w === 'staff' || W.w === 'scepter') {
    g.add(M(cyl(0.03, 0.035, 1.5, 6), shade(c, 0.8), 0, 0.2, 0));
    g.add(M(ico(0.12, 0), c2, 0, 1.0, 0, { emissive: glow || c2, ei: 0.9 }));
    for (const s of [-1, 1]) g.add(M(cone(0.05, 0.25, 4), c, s * 0.1, 0.95, 0, { r: [0, 0, -s * 0.5] }));
  } else if (W.w === 'bow') {
    const arc = new THREE.Mesh(geo('bow', () => new THREE.TorusGeometry(0.55, 0.035, 4, 12, Math.PI * 0.9)), mat(c));
    arc.rotation.z = Math.PI / 2 + Math.PI * 0.05;
    arc.position.x = -0.12;
    g.add(arc);
    const str = M(box(0.01, 1.05, 0.01), '#f4ecd8', 0.12, 0, 0);
    g.add(str);
  } else if (st === 'axe' || st === 'waraxe') {
    g.add(M(cyl(0.03, 0.035, 1.3, 6), '#4a3020', 0, 0.35, 0));
    for (const s of st === 'waraxe' ? [-1, 1] : [1]) g.add(M(box(0.32, 0.38, 0.04), c, s * 0.2, 0.85, 0, { emissive: glow, ei: 0.3 }));
  } else if (st === 'scythe') {
    g.add(M(cyl(0.028, 0.032, 1.8, 6), '#2a1a20', 0, 0.3, 0));
    const b = M(box(0.7, 0.1, 0.03), c, -0.32, 1.15, 0, { r: [0, 0, -0.35], emissive: glow, ei: 0.4 });
    g.add(b);
  } else if (W.w === 'club') {
    g.add(M(cyl(0.09, 0.035, 0.7, 6), c, 0, 0.3, 0));
  } else {   // Schwert
    const L = 0.75 * (W.size || 1);
    g.add(M(box(0.05, 0.18, 0.05), c2, 0, 0, 0));
    g.add(M(box(0.24, 0.04, 0.06), shade(c2, 1.2), 0, 0.1, 0));
    g.add(M(box(0.09, L, 0.025), c, 0, 0.12 + L / 2, 0, { emissive: glow, ei: 0.35 }));
    g.add(M(cone(0.065, 0.14, 4), c, 0, 0.12 + L + 0.06, 0, { r: [0, Math.PI / 4, 0] }));
  }
  return g;
}

// ------------------------------------------------------------------ Figur
export class MesaFigure {
  constructor(look) {
    this.root = new THREE.Group();
    this.base = 'idle'; this.t = 0; this.shot = null; this.hurtT = 0; this.deadT = 0;
    this.ride = false;
    this.setLook(look || {});
  }
  setLook(L) {
    const key = JSON.stringify([L.sk, L.hc, L.g, L.head, L.body, L.feet, L.weapon, L.cls]);
    if (key === this.key) return;
    this.key = key;
    if (this.fig) this.root.remove(this.fig);
    const skin = L.sk || '#e8b890', hair = L.hc || '#5a3a24';
    const B = L.body || { c: '#8a6a4a', c2: '#5a4030' };
    const cloth = B.c || '#8a6a4a', cloth2 = B.c2 || shade(cloth, 0.7);
    const cape = B.cape || shade(cloth2, 0.9);
    const boots = L.feet?.c || '#4a3020';
    const heavy = B.s === 'plate' || L.cls === 'krieger';
    const robe = B.s === 'robe' || B.s === 'vestment';
    const fig = new THREE.Group();
    // Hüfte (Drehpunkt für Oberkörper und Beine)
    const hips = new THREE.Group(); hips.position.y = 1.12; fig.add(hips);
    hips.add(M(box(0.42, 0.22, 0.26), cloth2, 0, 0, 0));
    // Beine
    this.legs = [-1, 1].map((s) => {
      const thigh = limb(0.5, 0.1, 0.085, robe ? cloth : shade(cloth2, 0.9));
      thigh.position.set(s * 0.12, -0.06, 0);
      const shin = limb(0.5, 0.08, 0.07, boots);
      shin.position.y = -0.5;
      shin.add(M(box(0.15, 0.1, 0.28), shade(boots, 0.8), 0, -0.52, 0.05));
      thigh.add(shin);
      hips.add(thigh);
      return { thigh, shin, s };
    });
    if (robe) { const sk = M(cyl(0.24, 0.42, 0.85, 8), cloth, 0, -0.45, 0); hips.add(sk); this.skirt = sk; } else this.skirt = null;
    // Oberkörper
    const torso = new THREE.Group(); torso.position.y = 0.1; hips.add(torso);
    torso.add(M(box(heavy ? 0.56 : 0.48, 0.62, heavy ? 0.34 : 0.3), cloth, 0, 0.33, 0, { s: [1, 1, 1] }));
    torso.add(M(box(0.5, 0.08, 0.32), shade(cloth2, 0.8), 0, 0.04, 0));   // Gürtel
    torso.add(M(box(0.1, 0.1, 0.05), '#d8b850', 0, 0.04, 0.17));          // Schnalle
    if (heavy || B.tier >= 2) for (const s of [-1, 1]) torso.add(M(ico(0.17, 0), heavy ? '#c8ccd2' : cloth2, s * 0.32, 0.62, 0, { s: [1.1, 0.7, 1] }));
    // Kopf
    const head = new THREE.Group(); head.position.y = 0.82; torso.add(head);
    head.add(M(box(0.12, 0.12, 0.12), skin, 0, -0.08, 0));                // Hals
    head.add(M(ico(0.22, 1), skin, 0, 0.16, 0, { s: [1, 1.08, 1] }));
    for (const s of [-1, 1]) head.add(M(box(0.05, 0.06, 0.02), '#2a1a14', s * 0.08, 0.17, 0.2));   // Augen
    // Haare bzw. Kopfbedeckung
    const H = L.head;
    if (H && (H.h === 'wizard')) {
      head.add(M(cyl(0.38, 0.38, 0.03, 8), H.c, 0, 0.3, 0));
      head.add(M(cone(0.22, 0.6, 7), H.c, 0, 0.6, -0.04, { r: [-0.25, 0, 0] }));
    } else if (H && (H.h === 'helm' || H.h === 'crown' || H.h === 'bonecrown' || H.h === 'circlet')) {
      head.add(M(ico(0.24, 1), H.h === 'helm' ? '#c8ccd2' : H.c, 0, 0.22, -0.01, { s: [1.02, 0.8, 1.04] }));
      if (H.h !== 'helm') for (let k = 0; k < 5; k++) head.add(M(cone(0.04, 0.14, 4), H.c, Math.sin(k * 1.25 - 2.5) * 0.18, 0.4, Math.cos(k * 1.25 - 2.5) * 0.18));
    } else if (H) {
      head.add(M(ico(0.25, 1), H.c || hair, 0, 0.24, -0.02, { s: [1, 0.7, 1] }));
      head.add(M(cyl(0.3, 0.3, 0.03, 8), shade(H.c || hair, 0.85), 0, 0.2, 0));
    } else {
      head.add(M(ico(0.235, 1), hair, 0, 0.24, -0.04, { s: [1.02, 0.85, 1.05] }));
      head.add(M(box(0.38, 0.22, 0.12), hair, 0, 0.12, -0.15));
      if (L.g === 'f') head.add(M(cyl(0.07, 0.03, 0.45, 5), hair, 0, -0.05, -0.24, { r: [0.3, 0, 0] }));
    }
    // Umhang (schwingt beim Laufen)
    const capeP = new THREE.Group(); capeP.position.set(0, 0.62, -0.17); torso.add(capeP);
    capeP.add(M(box(0.52, 0.95, 0.03), cape, 0, -0.47, 0));
    capeP.add(M(box(0.56, 0.08, 0.06), shade(cape, 0.8), 0, 0, 0));
    // Arme
    this.arms = [-1, 1].map((s) => {
      const up = limb(0.4, 0.075, 0.065, cloth);
      up.position.set(s * 0.31, 0.6, 0);
      const lo = limb(0.38, 0.065, 0.055, heavy ? '#b8bcc4' : skin);
      lo.position.y = -0.4;
      lo.add(M(ico(0.07, 0), skin, 0, -0.4, 0));
      up.add(lo);
      torso.add(up);
      return { up, lo, s };
    });
    // Waffe in der rechten Hand (beim Bogen links)
    const W = L.weapon;
    this.wtype = W?.w || 'fist';
    const wg = weapon(W);
    const hand = this.wtype === 'bow' ? this.arms[0].lo : this.arms[1].lo;
    wg.position.set(0, -0.42, 0.04);
    wg.rotation.x = this.wtype === 'bow' ? 0 : Math.PI / 2 - 0.2;
    hand.add(wg);
    this.weapon = wg;
    Object.assign(this, { fig, hips, torso, head, capeP });
    fig.traverse((o) => { o.userData.noOutline = true; });
    this.root.add(fig);
    this.fig = fig;
  }
  setBase(k) { this.base = k; }
  attack(kind, dur = 0.6) { this.shot = { kind: kind === 'cast' || this.wtype === 'staff' || this.wtype === 'scepter' ? 'cast' : this.wtype === 'bow' ? 'bow' : 'melee', t: 0, dur }; }
  hurt() { this.hurtT = 0.3; }
  update(dt) {
    this.t += dt;
    const t = this.t, b = this.base;
    const run = b === 'run' || b === 'sprint', walk = b === 'walk';
    const moving = run || walk;
    const sp = run ? 11 : 7, amp = run ? 0.75 : 0.45;
    const ph = t * sp;
    // Grundhaltung zurücksetzen
    this.fig.rotation.set(0, 0, 0); this.fig.position.set(0, 0, 0);
    this.hips.position.y = 1.12; this.hips.rotation.set(0, 0, 0); this.torso.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0);
    if (b === 'dead') {
      this.deadT = Math.min(1, this.deadT + dt * 2.5);
      this.fig.rotation.x = -this.deadT * Math.PI / 2 * 0.95;
      this.fig.position.y = 0.12 * this.deadT;
      return;
    }
    this.deadT = 0;
    for (const L of this.legs) {
      const a = moving ? Math.sin(ph + (L.s > 0 ? 0 : Math.PI)) * amp : 0;
      L.thigh.rotation.set(-a, 0, 0);
      L.shin.rotation.set(moving ? Math.max(0, Math.sin(ph + (L.s > 0 ? 0 : Math.PI) - 1.2)) * amp * 1.3 : 0, 0, 0);
    }
    for (const A of this.arms) {
      const a = moving ? Math.sin(ph + (A.s > 0 ? Math.PI : 0)) * amp * 0.9 : Math.sin(t * 1.6 + A.s) * 0.04;
      A.up.rotation.set(-a, 0, A.s * 0.12);
      A.lo.rotation.set(-0.25 - (moving ? 0.35 : 0.1), 0, 0);
    }
    if (moving) { this.hips.position.y += Math.abs(Math.sin(ph)) * (run ? 0.09 : 0.04); this.torso.rotation.x = run ? 0.18 : 0.06; }
    else this.torso.scale.y = 1 + Math.sin(t * 2) * 0.012;
    this.capeP.rotation.x = moving ? (run ? 0.75 : 0.35) + Math.sin(ph * 2) * 0.08 : 0.06 + Math.sin(t * 1.4) * 0.03;
    if (b === 'sit' || this.ride) {
      this.hips.position.y = this.ride ? 1.0 : 0.55;
      for (const L of this.legs) { L.thigh.rotation.set(-1.4, 0, L.s * (this.ride ? 0.45 : 0.1)); L.shin.rotation.set(this.ride ? 1.2 : 1.5, 0, 0); }
    }
    if (b === 'cast') { for (const A of this.arms) { A.up.rotation.set(-1.4 + Math.sin(t * 6) * 0.1, 0, A.s * 0.3); A.lo.rotation.set(-0.3, 0, 0); } }
    // Einmalige Bewegungen
    if (this.shot) {
      const S = this.shot;
      S.t += dt;
      const k = Math.min(1, S.t / S.dur);
      const R = this.arms[1], Lf = this.arms[0];
      if (S.kind === 'melee') {
        // ausholen, dann kräftig von oben nach vorn schlagen
        const wind = k < 0.35 ? k / 0.35 : 1, hit = k < 0.35 ? 0 : Math.min(1, (k - 0.35) / 0.25);
        R.up.rotation.set(-2.6 * wind + 2.9 * hit, 0, 0.35 - hit * 0.5);
        R.lo.rotation.set(-0.5 + hit * 0.4, 0, 0);
        this.torso.rotation.y = 0.5 * wind - 0.9 * hit;
        this.torso.rotation.x += hit * 0.15;
      } else if (S.kind === 'bow') {
        Lf.up.rotation.set(-1.55, 0, -0.1); Lf.lo.rotation.set(0, 0, 0);
        R.up.rotation.set(-1.5, 0, 0.5 + Math.min(1, k * 2) * 0.4); R.lo.rotation.set(-1.4 * Math.min(1, k * 2), 0, 0);
        this.torso.rotation.y = 0.5;
      } else {
        const up = Math.sin(k * Math.PI);
        for (const A of this.arms) { A.up.rotation.set(-1.2 - up * 1.4, 0, A.s * 0.25); A.lo.rotation.set(-0.2, 0, 0); }
      }
      if (k >= 1) this.shot = null;
    }
    if (this.hurtT > 0) { this.hurtT -= dt; this.torso.rotation.x -= Math.sin((this.hurtT / 0.3) * Math.PI) * 0.35; }
  }
  dispose() { this.root.removeFromParent(); }
}
