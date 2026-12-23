// Waffen im NosTale-Stil: große, flache Silhouetten mit Metall-Rahmen, farbiger Einlage und Edelsteinen.
// Griff im Nullpunkt, Klinge/Kopf entlang +Y, flache Seite zeigt nach ±Z.
import * as THREE from 'three';
import { part, geo, shadeHex, outlineMat, GRAD } from './toon.js';
const toonGradMap = () => GRAD;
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
// Riesige Kasten-Panzerfaust (Billposter-Art): umschließt den Unterarm vom Ellbogen bis über die Faust.
// Raum: Schlagrichtung −Z, Ellbogen +Z, Handrücken +X, Zeigefinger-Seite +Y.
const FACE = (o) => orient(o, V(0, -1, 0), V(0, 0, -1), V(1, 0, 0));   // flache Form auf den Handrücken legen (Form-Oben -> Faust)
function knuckle(W, kind) {
  const g = new THREE.Group();
  const c = W.c || '#b8443a', c2 = W.c2 || '#3a3a40', glow = W.glow;
  const L = 0.46, Z0 = -0.13, ZC = Z0 + L / 2, BX = 0.2, BY = 0.24, CX = -0.012, CY = -0.022;
  const at3 = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  const metal = kind === 'rib' ? '#5a5a62' : GOLD;
  // Grundkasten
  at3(part(geo('kx_body', () => roundBox(BX, BY, L, 0.28)), c, { ow: 0.007 }), CX, CY, ZC);
  // Ellbogen-Manschette
  at3(part(geo('kx_cuff', () => roundBox(BX + 0.03, BY + 0.03, 0.06, 0.25)), kind === 'panel' ? '#2a2a32' : c2, { ow: 0.006 }), CX, CY, Z0 + L - 0.01);
  // Faust vorne: Panzerfinger (gekrümmt) und Daumen
  const fingers = (col) => {
    for (let k = 0; k < 4; k++) {
      const f = part(geo('kx_fing', () => roundBox(0.13, 0.054, 0.1, 0.3)), col, { ow: 0.005 });
      f.position.set(CX + 0.01, CY + 0.085 - k * 0.057, Z0 - 0.035); f.rotation.y = 0.0; g.add(f);
      const tip = part(geo('kx_tip', () => roundBox(0.06, 0.05, 0.07, 0.3)), shadeHex(col, -0.15), { ow: 0.004 });
      tip.position.set(CX - 0.075, CY + 0.085 - k * 0.057, Z0 - 0.06); g.add(tip);
    }
    const th = part(geo('kx_thumb', () => roundBox(0.06, 0.07, 0.14, 0.3)), col, { ow: 0.005 });
    th.position.set(CX - 0.085, CY + 0.1, Z0 + 0.05); th.rotation.x = 0.3; g.add(th);
  };
  if (kind === 'rib') {   // Eisenfäuste: rote Querrippen mit Nieten, dunkle Panzerfinger
    for (let i = 0; i < 6; i++) {
      const z = Z0 + 0.06 + i * 0.062;
      at3(part(geo('kx_rib', () => roundBox(BX + 0.022, BY + 0.022, 0.03, 0.22)), shadeHex(c, -0.2), { ow: 0.005 }), CX, CY, z);
      for (const y of [-0.08, 0, 0.08]) at3(part(geo('kx_rivet', () => new THREE.SphereGeometry(0.011, 8, 6)), '#e8d8b0', { outline: false }), CX + BX / 2 + 0.012, CY + y, z);
    }
    fingers(c2);
    // Klinge an der Außenseite, nach hinten über den Ellbogen hinaus
    const fin = framed('kx_fin', poly([[0, 0], [0.06, 0.03], [0.34, 0.1], [0.3, 0.02], [0.36, -0.01], [0.08, -0.03]]), { frame: '#8a8a92', fill: '#c8ccd2', depth: 0.014, w: 0.008 });
    orient(fin, V(0, 0, 1), V(0, -1, 0), V(1, 0, 0)); fin.position.set(CX, CY - BY / 2 - 0.005, Z0 + 0.16); g.add(fin);
  } else if (kind === 'panel') {   // Tigerpranken: weißer Kasten, verzierte Platte, Metallbänder, lange Krallen
    const plate = framed('kx_plate', mirror(poly([[0, 0.17], [0.085, 0.17], [0.095, 0.15], [0.095, -0.15], [0.085, -0.17], [0, -0.17]])), { frame: GOLD, fill: c2, rim: null, depth: 0.016, w: 0.012 });
    FACE(plate); plate.position.set(CX + BX / 2 + 0.004, CY, ZC + 0.04); g.add(plate);
    const orn = framed('kx_orn', mirror(poly([[0, 0.12], [0.02, 0.06], [0.06, 0.09], [0.05, 0.03], [0.07, 0.0], [0.03, -0.02], [0.05, -0.08], [0.015, -0.05], [0, -0.12]])), { frame: GOLD, fill: '#f6e6a0', depth: 0.02, w: 0.006, glow: glow ? '#fff0a0' : undefined });
    FACE(orn); orn.position.set(CX + BX / 2 + 0.014, CY, ZC + 0.04); g.add(orn);
    for (const z of [Z0 + 0.03, Z0 + 0.085]) at3(part(geo('kx_band', () => roundBox(BX + 0.03, BY + 0.03, 0.035, 0.2)), '#2a2a32', { ow: 0.005 }), CX, CY, z);
    for (const [y, z] of [[0.1, 0.33], [-0.1, 0.33], [0.1, -0.02], [-0.1, -0.02]]) at3(part(geo('kx_rivet2', () => new THREE.SphereGeometry(0.014, 8, 6)), '#c8ccd2', { outline: false }), CX + BX / 2 + 0.014, CY + y, Z0 + z + 0.07);
    const claw = mirror(poly([[0.014, 0], ['q', 0.022, 0.12, -0.03, 0.24], ['q', -0.01, 0.12, 0.0, 0.0]]));
    for (let k = 0; k < 4; k++) {
      const cl = framed('kx_claw', claw, { frame: '#8a7a5a', fill: glow || '#e8e0d0', depth: 0.012, w: 0.008, glow });
      orient(cl, V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)); cl.position.set(CX + 0.03, CY + 0.085 - k * 0.057, Z0 - 0.01); g.add(cl);
    }
    const fur = part(geo('kx_fur', () => roundBox(BX - 0.02, BY - 0.02, 0.05, 0.6)), shadeHex(c2, 0.3), { ow: 0.005 }); fur.position.set(CX, CY, Z0 - 0.005); g.add(fur);
  } else {   // Drachenfäuste: Dämonengesicht mit Goldzähnen, große Hörner am Ellbogen, Stachelkranz vorne
    const face = new THREE.Group(); face.position.set(CX + BX / 2 + 0.006, CY, ZC - 0.02); g.add(face);
    const put2 = (o, sx, sy, depth = 0) => { FACE(o); o.position.set(depth, -sx, -sy); face.add(o); return o; };
    put2(framed('kx_brow', mirror(poly([[0, 0.02], [0.05, 0.035], [0.1, 0.06], [0.095, 0.02], [0.04, -0.01], [0, -0.005]])), { frame: GOLD, fill: shadeHex(c, -0.35), depth: 0.02, w: 0.008 }), 0, 0.09);
    for (const e of [1, -1]) { const eye = framed('kx_eye', poly([[0, 0.02], [0.05, 0.012], [0.06, -0.01], [0.01, -0.012]]), { frame: '#2a0a0a', fill: glow || '#ffd23a', depth: 0.024, w: 0.006, glow: glow || '#ffd23a' }); eye.scale.x = e; put2(eye, e * 0.012, 0.06, 0.004); }
    const teeth = [];
    for (let k = 0; k <= 8; k++) teeth.push([-0.09 + k * 0.0225, k % 2 ? -0.03 : 0.0]);
    const mouth = framed('kx_mouth', poly([[-0.1, 0.03], [0.1, 0.03], ...teeth.slice().reverse().map(([x, y]) => [x, y]), [-0.1, -0.01]]), { frame: '#2a0a0a', fill: GOLD, depth: 0.02, w: 0.006 });
    put2(mouth, 0, -0.03, 0.002);
    const lower = framed('kx_mouth2', poly([[-0.1, -0.06], [0.1, -0.06], ...teeth.map(([x, y]) => [x, y - 0.035])]), { frame: '#2a0a0a', fill: GOLD, depth: 0.02, w: 0.006 });
    put2(lower, 0, -0.045, 0.002);
    at3(part(geo('kx_gband', () => roundBox(BX + 0.026, BY + 0.026, 0.03, 0.2)), GOLD, { ow: 0.005 }), CX, CY, Z0 + 0.19);
    // Hörner am Ellbogen-Ende, nach außen und hinten geschwungen
    const horn = poly([[0, 0.025], ['q', 0.12, 0.05, 0.2, 0.17], ['q', 0.1, 0.01, 0.0, -0.025]]);
    for (const sy of [1, -1]) {
      const h = framed('kx_horn', horn, { frame: '#8a5a3a', fill: '#f2e6c8', rim: glow, rimGlow: glow, depth: 0.03, w: 0.01 });
      orient(h, V(0, 0, 1), V(0, sy, 0), V(sy, 0, 0).cross(V(0, 0, 1)).multiplyScalar(-1));
      h.position.set(CX + 0.04, CY + sy * (BY / 2 - 0.01), Z0 + L - 0.08); g.add(h);
    }
    // Stachelkranz an der Faust
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2, sp = part(geo('kx_fr', () => new THREE.ConeGeometry(0.018, 0.09, 6)), k % 2 ? GOLD : '#f2e6c8', { ow: 0.004, ...(glow && k % 2 ? { emissive: glow } : {}) });
      sp.rotation.x = -Math.PI / 2; sp.position.set(CX + Math.cos(a) * BX * 0.48, CY + Math.sin(a) * BY * 0.48, Z0 - 0.04); g.add(sp);
    }
    fingers(shadeHex(c, -0.25));
  }
  g.scale.setScalar(W.size || 1.22);
  return g;
}

// ------------------------------------------------------------------ Katalog: jede Waffe einzeln
// Modellierte Waffen aus Blender (tools/blender/weapons.py): Stil -> { body, glow } (Geometrien)
let MODELS = null;
export function setWeaponModels(m) { MODELS = m; }
let wMat = null;
const glowMats = new Map();
const stringAxis = V(0, 1, 0), pull = V(0, 0, 0), delta = V(0, 0, 0);
// Pfeil mit Spitze nach +Z, Mitte im Ursprung
export function arrowModel(c = '#ffe9b0', s = 1) {
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#a8763c', emissive: '#3a2410' }), tip = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.55 });
  const put = (form, m, z, rx = Math.PI / 2, rz = 0) => { const o = new THREE.Mesh(form, m); o.position.z = z; o.rotation.set(rx, 0, rz); g.add(o); return o; };
  put(geo('pfeil_s', () => new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6)), wood, 0);
  put(geo('pfeil_t', () => new THREE.ConeGeometry(0.052, 0.17, 4)), tip, 0.46);
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(geo('pfeil_f', () => new THREE.PlaneGeometry(0.075, 0.2)), tip); f.position.set(Math.cos(k * 2.09) * 0.04, Math.sin(k * 2.09) * 0.04, -0.33); f.rotation.set(-Math.PI / 2, 0, 0); f.rotation.order = 'ZXY'; f.rotation.z = k * 2.09; g.add(f); }
  tip.side = THREE.DoubleSide; g.scale.setScalar(s);
  return g;
}
export function drawString(bow, hand, amount) {
  const links = bow.userData.string;
  if (!links) return;
  pull.set(.165, 0, 0);
  if (amount > 0) {
    hand.localToWorld(delta.set(0, .103, 0));
    bow.worldToLocal(delta);
    pull.lerp(delta, amount);
  }
  for (const link of links) {
    const end = link.userData.end;
    link.position.lerpVectors(end, pull, .5);
    link.scale.y = delta.subVectors(end, pull).length();
    link.quaternion.setFromUnitVectors(stringAxis, delta.normalize());
  }
  return pull;
}

function modeledWeapon(W, key) {
  const M = MODELS && MODELS[key];
  if (!M) return null;
  wMat ||= Object.assign(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradMap() }), { __keep: true });
  const g = new THREE.Group();
  const body = new THREE.Mesh(M.body, wMat); body.castShadow = true;
  body.add(new THREE.Mesh(M.body, outlineMat(0.005)));
  g.add(body);
  if (M.glow) {
    const col = W.glow || W.c2 || '#ffffff';
    let gm = glowMats.get(col);
    if (!gm) { gm = new THREE.MeshBasicMaterial({ color: col }); gm.__keep = true; glowMats.set(col, gm); }
    g.add(new THREE.Mesh(M.glow, gm));
  }
  if (W.w === 'bow') {
    const h = key === 'hunt' ? .65 : .79;
    g.userData.string = [-1, 1].map(s => {
      const link = part(geo('bowString', () => new THREE.CylinderGeometry(.003, .003, 1, 5)), '#d3efff', { outline: false });
      link.userData.end = V(.165, s * (h - .018), 0);
      g.add(link);
      return link;
    });
    drawString(g, null, 0);
  }
  g.scale.setScalar(W.size || 1);
  return g;
}

export function buildOrnateWeapon(W) {
  const st = W.st || W.w;
  const c = W.c, c2 = W.c2 || '#7a5232', glow = W.glow;
  const mod = modeledWeapon(W, st === 'sword' ? 'broad' : st === 'staff' ? 'apprentice' : st === 'bow' ? 'hunt' : st === 'scepter' ? 'prayer' : st);
  if (mod) return mod;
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
    case 'knuckle': return knuckle(W, 'rib');
    case 'kclaw': return knuckle(W, 'panel');
    case 'kskull':
    case 'kdragon': return knuckle(W, 'demon');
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
