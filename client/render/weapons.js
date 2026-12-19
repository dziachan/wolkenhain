// Waffen im NosTale-Stil: große, flache Silhouetten mit Metall-Rahmen, farbiger Einlage und Edelsteinen.
// Griff im Nullpunkt, Klinge/Kopf entlang +Y, flache Seite zeigt nach ±Z.
import * as THREE from 'three';
import { part, geo, shadeHex } from './toon.js';
import { framed, poly, mirror, gem, setGem, GOLD, GOLD_D, STEEL, DARKM } from './ornate.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const put = (g, m, x = 0, y = 0, z = 0, rz = 0, s = 1) => { m.position.set(x, y, z); m.rotation.z = rz; if (s !== 1) m.scale.setScalar(s); g.add(m); return m; };

// Griff mit Wicklung und Knauf
function hilt(g, len, col, pommelCol, gemCol) {
  g.add(part(geo('wgrip' + len, () => new THREE.CylinderGeometry(0.02, 0.023, len, 10)), col));
  for (let k = 0; k < 4; k++) { const r = part(geo('wwrap', () => new THREE.TorusGeometry(0.023, 0.006, 4, 12)), shadeHex(col, 0.35), { outline: false }); r.rotation.x = Math.PI / 2; r.position.y = -len / 2 + 0.02 + k * (len - 0.04) / 3; g.add(r); }
  const pm = framed('pommel', mirror(poly([[0, 0.045], [0.035, 0.0], [0, -0.05]])), { frame: pommelCol, fill: shadeHex(pommelCol, -0.3), depth: 0.04, w: 0.008 });
  put(g, pm, 0, -len / 2 - 0.03);
  if (gemCol) put(g, gem(gemCol, 0.016), 0, -len / 2 - 0.03, 0.025);
}

// ------------------------------------------------------------------ Klingen (rechte Hälfte, von unten nach oben)
const BLADES = {
  short: (L) => mirror(poly([[0.045, 0], [0.05, L * 0.75], [0, L]])),
  broad: (L) => mirror(poly([[0.055, 0], [0.065, L * 0.35], [0.06, L * 0.78], [0, L]])),
  knight: (L) => mirror(poly([[0.04, 0], [0.04, 0.06], [0.07, 0.09], [0.072, L * 0.8], [0, L]])),
  thorn: (L) => { const h = [[0.04, 0]]; for (let i = 1; i <= 7; i++) { const y = (i / 8) * L * 0.9; h.push([0.05, y - 0.04], [0.085 - i * 0.004, y]); } h.push([0, L]); return mirror(h); },
  rune: (L) => mirror(poly([[0.045, 0], [0.1, 0.05], [0.06, 0.1], [0.055, L * 0.5], ['q', 0.07, L * 0.75, 0.05, L * 0.88], [0, L]])),
  dragon: (L) => poly([[-0.05, 0], [-0.08, L * 0.3], ['q', -0.12, L * 0.75, 0.0, L], ['q', 0.03, L * 0.8, 0.06, L * 0.7], [0.1, L * 0.62], [0.06, L * 0.55], [0.11, L * 0.45], [0.065, L * 0.38], [0.12, L * 0.28], [0.06, L * 0.2], [0.09, L * 0.1], [0.05, 0]]),
  fang: (L) => poly([[-0.05, 0], ['q', -0.09, L * 0.6, 0.02, L], ['q', 0.0, L * 0.6, 0.09, L * 0.35], [0.06, L * 0.25], [0.08, L * 0.12], [0.05, 0]]),
  great: (L) => mirror(poly([[0.075, 0], [0.11, 0.06], [0.1, L * 0.35], [0.105, L * 0.8], [0.04, L * 0.95], [0, L]])),
  soul: (L) => mirror(poly([[0.05, 0], [0.12, 0.04], [0.07, 0.12], [0.08, L * 0.45], [0.11, L * 0.52], [0.075, L * 0.6], ['q', 0.08, L * 0.85, 0, L]])),
};
// Parierstangen (rechte Hälfte)
const GUARDS = {
  bar: () => mirror(poly([[0, 0.03], [0.1, 0.025], [0.11, -0.01], [0, -0.02]])),
  curve: () => mirror(poly([[0, 0.035], ['q', 0.08, 0.04, 0.15, 0.07], [0.13, 0.0], ['q', 0.06, -0.01, 0, -0.03]])),
  wing: () => mirror(poly([[0, 0.05], [0.07, 0.03], ['q', 0.14, 0.05, 0.2, 0.14], [0.17, 0.02], ['q', 0.12, -0.03, 0.06, -0.03], [0, -0.05]])),
  horn: () => mirror(poly([[0, 0.05], [0.08, 0.04], ['q', 0.18, 0.02, 0.2, -0.1], [0.12, -0.02], [0, -0.04]])),
  spike: () => mirror(poly([[0, 0.06], [0.06, 0.03], [0.2, 0.09], [0.11, 0.0], [0.22, -0.05], [0.07, -0.03], [0, -0.06]])),
};

function sword(W, o) {
  const g = new THREE.Group();
  const L = o.len * (W.size || 1);
  hilt(g, o.grip || 0.17, o.gripCol || '#3a2a20', o.frame, o.gem);
  put(g, framed('guard' + o.guard, GUARDS[o.guard](), { frame: o.frame, fill: o.guardFill || shadeHex(o.frame, -0.35), depth: 0.05, w: 0.012 }), 0, 0.1);
  if (o.gem) put(g, setGem(o.gem, 0.024, o.frame), 0, 0.1, 0.03);
  const blade = framed('blade' + o.blade + L.toFixed(2), BLADES[o.blade](L), { frame: o.edge, fill: o.fill, rim: o.rim, glow: o.glow, rimGlow: o.rimGlow, depth: 0.022, w: o.bw || 0.014 });
  put(g, blade, 0, 0.13);
  return g;
}

// ------------------------------------------------------------------ Stäbe und Zepter
function shaft(g, len, col, band, y0 = 0) {
  g.add(at(part(geo('wshaft' + len, () => new THREE.CylinderGeometry(0.02, 0.024, len, 10)), col), 0, y0 + len / 2 - 0.25, 0));
  for (const t of [0.05, 0.5, 0.95]) { const r = part(geo('wband', () => new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10)), band); r.position.y = y0 - 0.25 + len * t; g.add(r); }
}
// gebogenes Horn (Sichel) als Rahmen+Einlage
const HORN = (r, a0, a1, w) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 10; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 10; const rr = r - w * Math.sin((i / 10) * Math.PI) - 0.004; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return pts; };

// Stab mittig greifen: alles so weit absenken, dass die Hand etwa in der Mitte des Schafts liegt
const mid = (g, dy = 0.45) => { for (const c of g.children) c.position.y -= dy; return g; };
function staffHead(g, y, o) {
  const top = new THREE.Group(); top.position.y = y; top.scale.setScalar(o.scale || 1.5); g.add(top);
  // zwei Sichelhörner umrahmen die Kugel
  for (const s of [1, -1]) { const h = framed('shorn' + o.horn, HORN(0.17, -0.5, 1.9, o.hornW || 0.07), { frame: o.frame, fill: o.fill, depth: 0.025, w: 0.01, glow: o.hornGlow }); h.scale.x = s; top.add(h); }
  put(top, framed('scollar', mirror(poly([[0, -0.08], [0.06, -0.04], [0.04, 0.02], [0, 0.0]])), { frame: o.frame, fill: shadeHex(o.frame, -0.35), depth: 0.05 }), 0, -0.05);
  const orb = part(geo('sorb', () => new THREE.SphereGeometry(0.075, 18, 14)), o.orb, { emissive: o.orb, ow: 0.004 });
  orb.position.y = 0.06; top.add(orb);
  if (o.spike) top.add(at(framed('stip', mirror(poly([[0.03, 0], [0, 0.18]])), { frame: o.frame, fill: o.fill, depth: 0.025 }), 0, 0.18, 0));
  return top;
}

// ------------------------------------------------------------------ Bögen: zwei geflügelte Wurfarme mit Mittelstück
function bow(W, o) {
  const g = new THREE.Group();
  const H = o.half || 0.6;
  const limb = poly([[0.0, 0.07], ['q', -0.05, H * 0.45, 0.05, H * 0.8], [0.12, H], ['q', 0.04, H * 0.62, 0.05, H * 0.45], ...(o.barbs ? [[0.1, H * 0.4], [0.05, H * 0.32], [0.09, H * 0.25], [0.04, H * 0.2]] : []), ['q', 0.03, 0.12, 0.05, 0.06]]);
  for (const k of [1, -1]) { const l = framed('blimb' + o.key, limb, { frame: o.frame, fill: o.fill, rim: o.rim, glow: o.glow, depth: 0.03, w: 0.012 }); l.scale.y = k; g.add(l); }
  put(g, framed('bcenter' + o.key, mirror(poly([[0, 0.17], [0.05, 0.09], [0.1, 0.13], [0.07, 0.0]])), { frame: o.frame, fill: shadeHex(o.frame, -0.35), depth: 0.05 }), -0.02, -0.085);
  if (o.gem) put(g, setGem(o.gem, 0.025, o.frame), -0.01, 0, 0.03);
  const str = part(geo('bstr' + H, () => new THREE.CylinderGeometry(0.004, 0.004, H * 2, 4)), '#f6f0e0', { outline: false });
  str.position.x = 0.12; g.add(str);
  g.rotation.z = 0;
  return g;
}

// ------------------------------------------------------------------ Riesenäxte und Sensen (Zweihand-Optik)
// Axtblatt (rechte Seite, Schaft bei x=0): breiter Halbmond mit Zacken
const AXE_BLADE = poly([[0.03, 0.09], ['q', 0.11, 0.12, 0.2, 0.3], [0.25, 0.24], ['q', 0.4, 0.04, 0.26, -0.26], [0.22, -0.32], ['q', 0.1, -0.13, 0.03, -0.09]]);
const AXE_BACK = poly([[0.03, 0.09], [0.1, 0.12], [0.24, 0.05], [0.17, 0.0], [0.24, -0.05], [0.1, -0.12], [0.03, -0.09]]);
function axe(W, o) {
  const g = new THREE.Group();
  const s = (W.size || 1.2) * 0.95;
  // langer Schaft: Griff unten, Kopf oben
  g.add(at(part(geo('axshaft', () => new THREE.CylinderGeometry(0.024, 0.028, 1.25, 10)), o.shaft), 0, 0.3, 0));
  for (const y of [-0.28, 0.0, 0.55]) { const r = part(geo('axband', () => new THREE.CylinderGeometry(0.034, 0.034, 0.05, 10)), o.frame); r.position.y = y; g.add(r); }
  put(g, framed('axpom', mirror(poly([[0, 0.05], [0.04, 0.0], [0, -0.07]])), { frame: o.frame, fill: o.fill, depth: 0.05, w: 0.01 }), 0, -0.34);
  const head = new THREE.Group(); head.position.y = 0.78; head.scale.setScalar(s); g.add(head);
  const bl = framed('axblade', AXE_BLADE, { frame: o.frame, fill: o.fill, rim: o.rim, rimGlow: o.glow, depth: 0.03, w: 0.016 });
  head.add(bl);
  const bk = framed('axback', AXE_BACK, { frame: o.frame, fill: o.fill2, depth: 0.03, w: 0.012 });
  bk.scale.x = -1; head.add(bk);
  if (o.double) { const b2 = framed('axblade', AXE_BLADE, { frame: o.frame, fill: o.fill, rim: o.rim, rimGlow: o.glow, depth: 0.03, w: 0.016 }); b2.scale.set(-0.9, 0.9, 0.9); head.remove(bk); head.add(b2); }
  // Dorn oben und Zierplatte am Kopf
  put(head, framed('axspike', mirror(poly([[0, 0.3], [0.04, 0.12], [0.05, 0.0]])), { frame: o.frame, fill: o.fill2, depth: 0.04, w: 0.01 }), 0, 0.12);
  put(head, framed('axcore', mirror(poly([[0, 0.12], [0.06, 0.06], [0.06, -0.08], [0, -0.13]])), { frame: o.frame, fill: o.fill2, depth: 0.06, w: 0.012 }), 0, 0);
  put(head, setGem(o.gem, 0.03, o.frame), 0, 0.0, 0.04);
  return g;
}
const SCYTHE_BLADE = poly([[0.0, 0.05], ['q', 0.35, 0.16, 0.72, -0.12], ['q', 0.5, 0.02, 0.24, 0.0], [0.1, -0.06], [0.0, -0.05]]);
function scythe(W, o) {
  const g = new THREE.Group();
  const s = W.size || 1.25;
  g.add(at(part(geo('scshaft', () => new THREE.CylinderGeometry(0.022, 0.026, 1.7, 10)), o.shaft), 0, 0.35, 0));
  for (const y of [-0.45, 0.05, 0.75]) { const r = part(geo('scband', () => new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10)), o.frame); r.position.y = y; g.add(r); }
  put(g, framed('scpom', mirror(poly([[0, 0.05], [0.05, 0.0], [0, -0.12]])), { frame: o.frame, fill: o.fill2, depth: 0.05, w: 0.01 }), 0, -0.53);
  const head = new THREE.Group(); head.position.y = 1.17; head.scale.setScalar(s); g.add(head);
  head.add(framed('scblade', SCYTHE_BLADE, { frame: o.frame, fill: o.fill, rim: o.rim, glow: o.glow, rimGlow: o.glow, depth: 0.025, w: 0.016 }));
  // gezackter Gegenhaken und Schädel-/Juwelfassung
  const hook = framed('schook', poly([[0, 0.04], [-0.14, 0.1], [-0.1, 0.03], [-0.18, -0.02], [-0.06, -0.03], [0, -0.04]]), { frame: o.frame, fill: o.fill2, depth: 0.03, w: 0.01 });
  head.add(hook);
  put(head, framed('sccrest', mirror(poly([[0, 0.14], [0.05, 0.08], [0.07, -0.04], [0, -0.1]])), { frame: o.frame, fill: o.fill2, depth: 0.06, w: 0.012 }), 0, 0.0);
  put(head, setGem(o.gem, 0.03, o.frame), 0, 0.02, 0.04);
  return mid(g, 0.15);
}

// ------------------------------------------------------------------ Panzerfäuste
// Raum der Faust (rechte Hand): Schlagrichtung −Z, Unterarm +Z, Zeigefinger-Seite +Y, Handrücken +X.
// Die linke Hand bekommt dasselbe Modell gespiegelt (scale.x = −1).
// Abgerundeter Quader: Kugel, deren Punkte zur Würfelform gedrückt werden
function roundBox(sx, sy, sz, p = 0.45) {
  const g = new THREE.SphereGeometry(1, 20, 14), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const v = [a.getX(i), a.getY(i), a.getZ(i)].map((c) => Math.sign(c) * Math.pow(Math.abs(c), p));
    a.setXYZ(i, v[0] * sx / 2, v[1] * sy / 2, v[2] * sz / 2);
  }
  g.computeVertexNormals();
  return g;
}
const _mb = new THREE.Matrix4();
// flache Form (XY, Tiefe Z) beliebig ausrichten: Bild der Form-Achsen x, y, z
const orient = (o, x, y, z) => { o.quaternion.setFromRotationMatrix(_mb.makeBasis(x, y, z)); return o; };
function knuckle(W, kind) {
  const g = new THREE.Group();
  const c = W.c || '#c8ccd2', c2 = W.c2 || '#8a3a2a', glow = W.glow;
  const trim = kind === 'spike' ? STEEL : GOLD;
  const em = glow ? { emissive: glow } : {};
  const F = new THREE.Group(); F.position.set(0.008, -0.035, -0.02); g.add(F);   // Mitte der Faust
  // Faustpanzer: deutlich größer als die Hand
  F.add(part(geo('kn_shell', () => roundBox(0.135, 0.2, 0.17)), c, { ow: 0.006 }));
  // Knöchelleiste vorne
  const ridge = part(geo('kn_ridge', () => roundBox(0.11, 0.21, 0.05, 0.35)), shadeHex(c, -0.18), { ow: 0.005 });
  ridge.position.set(0.012, 0, -0.08); F.add(ridge);
  // Handrücken: verzierte Platte mit Edelstein
  const plate = framed('kn_plate' + kind, mirror(poly(kind === 'dragon'
    ? [[0, 0.1], [0.045, 0.07], [0.075, 0.02], [0.06, -0.04], [0.085, -0.09], [0.03, -0.06], [0, -0.08]]
    : [[0, 0.09], [0.05, 0.06], [0.07, 0.0], [0.055, -0.05], [0.03, -0.075], [0, -0.065]])),
  { frame: trim, fill: c2, depth: 0.02, w: 0.012, glow: kind === 'dragon' ? undefined : undefined });
  orient(plate, V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)); plate.position.set(0.07, 0, 0.005); F.add(plate);
  const gm = setGem(glow || (kind === 'spike' ? '#e04a3a' : c2), 0.022, trim);
  orient(gm, V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)); gm.position.set(0.088, 0, 0.0); F.add(gm);
  // vorne: Stacheln, Krallen oder Drachenzähne
  if (kind === 'claw') {
    const claw = mirror(poly([[0.016, 0], ['q', 0.03, 0.11, -0.045, 0.2], ['q', -0.012, 0.1, 0.0, 0.0]]));
    for (let k = 0; k < 3; k++) {
      const cl = framed('kn_claw', claw, { frame: '#f4f0e6', fill: glow || '#fff4c8', depth: 0.012, w: 0.008, glow });
      // Klinge zeigt nach vorn (−Z), krümmt sich zur Handfläche (−X), flache Seiten ±Y
      orient(cl, V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)); cl.position.set(0.01, 0.055 - k * 0.055, -0.1); F.add(cl);
    }
  } else {
    const n = kind === 'dragon' ? 4 : 4, len = kind === 'dragon' ? 0.1 : 0.065;
    for (let k = 0; k < n; k++) {
      const sp = part(geo('kn_sp' + len, () => new THREE.ConeGeometry(0.02, len, 6)), kind === 'dragon' ? '#fff2d8' : '#eef2f6', { ow: 0.004, ...em });
      sp.rotation.x = -Math.PI / 2; sp.position.set(0.012, 0.072 - k * 0.048, -0.1 - len / 2); F.add(sp);
    }
  }
  // Unterarmschiene mit Goldbändern
  const B = new THREE.Group(); B.position.set(-0.008, -0.025, 0.07); B.rotation.set(-0.2, -0.12, 0); g.add(B);
  const br = part(geo('kn_brace', () => new THREE.CylinderGeometry(0.088, 0.066, 0.2, 14)), c, { ow: 0.006 });
  br.rotation.x = Math.PI / 2; br.position.z = 0.1; B.add(br);
  const cuff = part(geo('kn_cuff', () => new THREE.CylinderGeometry(0.1, 0.092, 0.035, 14)), c2, { ow: 0.005 });
  cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.19; B.add(cuff);
  for (const z of [0.012, 0.12]) { const r = part(geo('kn_band', () => new THREE.TorusGeometry(0.078, 0.011, 6, 18)), trim, { ow: 0.004 }); r.position.z = z; B.add(r); }
  // Flossen am Unterarm: schwungvoll nach hinten gezogen
  const fin = kind === 'dragon'
    ? poly([[0, 0], [0.04, 0.05], ['q', 0.14, 0.11, 0.3, 0.12], [0.2, 0.07], [0.26, 0.05], [0.16, 0.025], [0.2, 0.0]])
    : poly([[0, 0], [0.05, 0.045], ['q', 0.13, 0.08, 0.24, 0.085], [0.15, 0.03], [0.17, 0.0]]);
  const fins = kind === 'spike' ? [0] : [-0.55, 0.55];
  for (const a of fins) {
    const holder = new THREE.Group(); holder.rotation.z = a; B.add(holder);
    const f = framed('kn_fin' + kind, fin, { frame: trim, fill: kind === 'spike' ? c2 : (glow ? shadeHex(c, 0.1) : c), rim: glow, rimGlow: glow, depth: 0.014, w: 0.01 });
    orient(f, V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)); f.position.set(0.075, 0, 0.0); holder.add(f);
  }
  if (kind === 'dragon') {
    // Hörner am Handrücken, nach hinten geschwungen
    const horn = poly([[0, 0.015], ['q', 0.1, 0.03, 0.17, 0.09], ['q', 0.09, 0.0, 0.0, -0.015]]);
    for (const s of [1, -1]) {
      const h = framed('kn_horn', horn, { frame: GOLD, fill: '#fff2d8', depth: 0.016, w: 0.008 });
      orient(h, V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)); h.position.set(0.085, s * 0.06, -0.03); h.rotation.x += 0; F.add(h);
    }
  }
  g.scale.setScalar(W.size || 0.95);
  return g;
}

// ------------------------------------------------------------------ Katalog: jede Waffe einzeln
export function buildOrnateWeapon(W) {
  const st = W.st || W.w;
  const c = W.c, c2 = W.c2 || '#7a5232', glow = W.glow;
  switch (st) {
    case 'club': {
      const g = new THREE.Group();
      g.add(at(part(geo('club2', () => new THREE.CylinderGeometry(0.07, 0.028, 0.6, 10)), c), 0, 0.22, 0));
      g.add(at(part(geo('clubwrap2', () => new THREE.CylinderGeometry(0.032, 0.032, 0.1, 8)), c2), 0, -0.02, 0));
      if (glow) { for (let k = 0; k < 3; k++) { const b = part(geo('clubband', () => new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12)), GOLD); b.position.y = 0.25 + k * 0.12; g.add(b); } for (let k = 0; k < 8; k++) { const a = k * 0.8; const sp = part(geo('clubspike', () => new THREE.ConeGeometry(0.025, 0.12, 6)), c2, { emissive: glow }); sp.position.set(Math.cos(a) * 0.07, 0.3 + (k % 3) * 0.08, Math.sin(a) * 0.07); sp.rotation.z = -Math.cos(a) * 1.5; sp.rotation.x = Math.sin(a) * 1.5; g.add(sp); } }
      else for (let k = 0; k < 5; k++) { const a = k * 1.3; const n = part(geo('nail2', () => new THREE.ConeGeometry(0.012, 0.05, 5)), '#c8ccd2'); n.position.set(Math.cos(a) * 0.062, 0.36 + (k % 2) * 0.08, Math.sin(a) * 0.062); n.rotation.z = -Math.cos(a) * 1.5; n.rotation.x = Math.sin(a) * 1.5; g.add(n); }
      return g;
    }
    case 'short': return sword(W, { len: 0.5, blade: 'short', guard: 'bar', frame: STEEL, edge: '#eef2f6', fill: '#b8c2cc', gripCol: '#6b4226' });
    case 'broad': case 'sword': return sword(W, { len: 0.7, blade: 'broad', guard: 'curve', frame: c2 === '#7a5232' ? STEEL : c2, edge: '#f2f6fa', fill: '#9aa6b4', rim: '#e8eef4', gem: '#5ab4ff' });
    case 'thorn': return sword(W, { len: 0.72, blade: 'thorn', guard: 'spike', frame: '#5a3a80', guardFill: '#2a1a40', edge: '#d8ff9a', fill: c, glow: glow, gem: '#b8ff7a', gripCol: '#2a1a40' });
    case 'knight': return sword(W, { len: 0.86, blade: 'knight', guard: 'wing', frame: GOLD, guardFill: c2, edge: '#fbfdff', fill: '#c8d2de', rim: GOLD, gem: '#e0303a', gripCol: c2 });
    case 'rune': return sword(W, { len: 0.92, blade: 'rune', guard: 'horn', frame: '#1c2440', guardFill: c2, edge: '#8aa0c8', fill: '#20283c', rim: glow || c, rimGlow: glow || c, gem: glow || c, gripCol: '#121828' });
    case 'dragon': return sword(W, { len: 1.05, blade: 'dragon', guard: 'spike', frame: '#3a0e0e', guardFill: GOLD_D, edge: GOLD, fill: '#7a1010', rim: glow || '#ff7a3a', rimGlow: glow || '#ff7a3a', gem: '#ff5a2a', gripCol: '#2a0a0a', bw: 0.016 });
    case 'fang': return sword(W, { len: 0.85, blade: 'fang', guard: 'horn', frame: '#4a4a5a', guardFill: '#2a2a34', edge: '#f4f6fa', fill: '#c8d0dc', rim: glow, rimGlow: glow, gem: '#bfe0ff' });
    // Großschwerter: lange, breite Zweihandklinge mit langem Griff
    case 'greatsword': {
      const dark = (c || '').toLowerCase() < '#555555';
      const g = sword(W, { len: 1.35, blade: 'great', guard: 'spike', grip: 0.34, frame: glow ? GOLD : STEEL, guardFill: c2, edge: dark ? '#c8ccd2' : '#f4f8fc', fill: dark ? c : shadeHex(c || '#d8dee6', -0.15), rim: glow || '#ffffff', rimGlow: glow, gem: glow || c2, gripCol: '#2a1a14', bw: 0.018 });
      return g;
    }
    // Schlagringe: große Panzerfäuste (Anime-Stil) mit Unterarmschiene, werden an beide Hände gesetzt
    case 'knuckle': return knuckle(W, 'spike');
    case 'kclaw': return knuckle(W, 'claw');
    case 'kdragon': return knuckle(W, 'dragon');
    case 'axe': return axe(W, { shaft: '#2a1418', frame: GOLD, fill: c, fill2: '#1a0e12', rim: glow || c2, glow, gem: c2 });
    case 'waraxe': return axe(W, { shaft: '#3a2a20', frame: STEEL, fill: c, fill2: shadeHex(c, -0.4), rim: null, glow: null, gem: c2, double: true });
    case 'scythe': return scythe(W, { shaft: '#1a0e14', frame: GOLD, fill: c, fill2: '#1a0e12', rim: c2, glow, gem: c2 });
    case 'soul': return sword(W, { len: 1.05, blade: 'soul', guard: 'wing', frame: DARKM, guardFill: '#3a1f5a', edge: '#d8b8ff', fill: '#2a1240', rim: glow || '#d39bff', rimGlow: glow || '#d39bff', gem: '#c08cff', gripCol: '#1a0a2a' });
    // Stäbe
    case 'apprentice': case 'staff': { const g = new THREE.Group(); shaft(g, 1.45, c, shadeHex(c, -0.3)); staffHead(g, 1.12, { frame: shadeHex(c, -0.15), fill: shadeHex(c, 0.2), orb: c2, horn: 'a', hornW: 0.05 }); return mid(g); }
    case 'moon': { const g = new THREE.Group(); shaft(g, 1.5, c, '#9ad1ff'); staffHead(g, 1.18, { frame: '#e8eef8', fill: '#9ad1ff', orb: c2, horn: 'm', hornGlow: glow, spike: true }); return mid(g); }
    case 'star': { const g = new THREE.Group(); shaft(g, 1.55, '#2a1a4a', GOLD); const top = staffHead(g, 1.2, { frame: GOLD, fill: '#3b2a6b', orb: c2, horn: 's', hornW: 0.08, spike: true }); const star = framed('wstar', poly(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.05 : 0.12; return [Math.cos(a) * r, Math.sin(a) * r]; })), { frame: GOLD, fill: c2, glow: glow || c2, depth: 0.03, w: 0.012 }); star.position.y = 0.3; top.add(star); return mid(g); }
    case 'wisp': { const g = new THREE.Group(); shaft(g, 1.55, '#2a5a5a', '#e9fffb'); const top = staffHead(g, 1.2, { frame: '#e9fffb', fill: '#3f8a86', orb: '#9fffe8', horn: 'w', hornW: 0.09, hornGlow: '#9fffe8', spike: true }); for (let k = 0; k < 3; k++) put(top, gem('#9fffe8', 0.025), Math.cos(k * 2.1) * 0.24, 0.05 + k * 0.07, Math.sin(k * 2.1) * 0.06); return mid(g); }
    // Bögen
    case 'hunt': case 'bow': return bow(W, { key: 'h', half: 0.55, frame: '#6b4226', fill: c, gem: null });
    case 'elf': return bow(W, { key: 'e', half: 0.62, frame: GOLD, fill: c, rim: c2, gem: '#7cff8a' });
    case 'storm': return bow(W, { key: 's', half: 0.66, frame: '#1c2440', fill: c, rim: c2, glow: glow, gem: c2, barbs: true });
    case 'cloud': return bow(W, { key: 'c', half: 0.7, frame: GOLD, fill: c, rim: c2, glow: glow, gem: c2, barbs: true });
    // Zepter
    case 'prayer': case 'scepter': case 'light': case 'sun': case 'dawn': {
      const g = new THREE.Group();
      const hi = st === 'sun' || st === 'dawn', mid = st === 'light';
      g.add(at(part(geo('scep2', () => new THREE.CylinderGeometry(0.02, 0.024, 0.62, 10)), hi ? GOLD : c), 0, 0.14, 0));
      const head = new THREE.Group(); head.position.y = 0.5; g.add(head);
      // Flügel
      const wing = poly([[0.03, 0], ['q', 0.12, 0.02, 0.2, 0.12], [0.15, 0.08], [0.17, 0.16], [0.11, 0.1], [0.12, 0.19], [0.06, 0.1], [0.04, 0.12]]);
      for (const s of [1, -1]) { const w = framed('swing' + (hi ? 'h' : mid ? 'm' : 'l'), wing, { frame: GOLD, fill: hi ? c2 : '#ffffff', depth: 0.02, w: 0.01, glow: hi ? glow : undefined }); w.scale.x = s; head.add(w); }
      const orb = part(geo('sorb2', () => new THREE.SphereGeometry(0.06, 16, 12)), c2, { emissive: glow || c2 });
      orb.position.y = 0.08; head.add(orb);
      if (mid || hi) { const ring = part(geo('sring2', () => new THREE.TorusGeometry(0.1, 0.012, 8, 28)), GOLD); ring.position.y = 0.08; head.add(ring); }
      if (hi) head.add(at(framed('scrown', mirror(poly([[0.06, 0], [0.07, 0.06], [0.03, 0.03], [0, 0.1]])), { frame: GOLD, fill: c2, depth: 0.03 }), 0, 0.15, 0));
      return g;
    }
  }
  return null;
}
