// Wolkenhain – Mesa: schwebendes Hochplateau im gemalten Stil.
// Steile Felswände mit Gesteinsschichten fallen in eine Schlucht mit Fluss, Tafelbergen und Wolken.
// Alles hier ist nur Optik des Nebenprojekts; Spiellogik und Karte bleiben die des normalen Wolkenhain.
import * as THREE from 'three';
import { fbm, mulberry32 } from '../shared/rng.js';
import { makeCanvas } from './render/paint.js';

export const DROP = 48;   // so tief fällt die Felswand ab
const W = 200;

// Kante des Plateaus: unregelmäßig 1,5–5 Einheiten vom Kartenrand nach innen
export function cliffInset(x, z) { return 1.5 + fbm(x / 9, z / 9, 77, 3) * 3.5; }
export function edgeDist(x, z) { return Math.min(x, z, W - x, W - z); }

// Höhenfeld: der Randwall der normalen Karte wird abgeflacht, außerhalb der Kante geht es steil hinunter
export function patchHeight(map) {
  if (map.__mesa) return;
  map.__mesa = true;
  const orig = map.heightAt.bind(map);
  map.heightAt = (x, z) => {
    let h = orig(x, z);
    const d = edgeDist(x, z);
    if (d < 14) h -= Math.pow(14 - d, 1.45) * 0.42;   // Randhügel der Originalkarte entfernen
    if (d < cliffInset(x, z)) h = -DROP;
    return h;
  };
}

function tex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
// Gesteinsschichten wie in einem Canyon (orange, rostrot, creme, mit Rissen)
function strataTexture() {
  const Wc = 256, Hc = 512, c = makeCanvas(Wc, Hc), x = c.getContext('2d');
  const rnd = mulberry32(5);
  const bands = ['#e8a060', '#d27a48', '#f2c48a', '#c06438', '#e89458', '#b85a34', '#f0b878', '#cc6e40', '#a8502e'];
  let y = 0;
  while (y < Hc) {
    const h = 10 + rnd() * 34, col = bands[Math.floor(rnd() * bands.length)];
    x.fillStyle = col; x.fillRect(0, y, Wc, h + 1);
    x.fillStyle = 'rgba(255,240,210,0.35)'; x.fillRect(0, y, Wc, 2);
    x.fillStyle = 'rgba(60,20,10,0.25)'; x.fillRect(0, y + h - 2, Wc, 2);
    y += h;
  }
  for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,230,190,0.18)' : 'rgba(80,30,15,0.16)'; x.fillRect(rnd() * Wc, rnd() * Hc, 2 + rnd() * 10, 1 + rnd() * 3); }
  x.strokeStyle = 'rgba(70,25,12,0.45)'; x.lineWidth = 2;
  for (let k = 0; k < 26; k++) { let px = rnd() * Wc, py = rnd() * Hc; x.beginPath(); x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += (rnd() - 0.5) * 12; py += 8 + rnd() * 18; x.lineTo(px, py); } x.stroke(); }
  // Lichtkante oben, Schatten unten
  const g = x.createLinearGradient(0, 0, 0, Hc);
  g.addColorStop(0, 'rgba(255,230,180,0.25)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,10,30,0.45)');
  x.fillStyle = g; x.fillRect(0, 0, Wc, Hc);
  return c;
}
function canyonTexture() {
  const S = 512, c = makeCanvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#d48a54'; x.fillRect(0, 0, S, S);
  const rnd = mulberry32(9);
  for (let k = 0; k < 600; k++) { const r = 6 + rnd() * 40; x.globalAlpha = 0.12 + rnd() * 0.15; x.fillStyle = ['#e8a868', '#b86a40', '#f0c08a', '#a85a38'][k % 4]; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  for (let k = 0; k < 120; k++) { x.fillStyle = 'rgba(90,120,60,0.5)'; x.beginPath(); x.arc(rnd() * S, rnd() * S, 2 + rnd() * 4, 0, 7); x.fill(); }
  return c;
}
function cloudTexture() {
  const c = makeCanvas(256, 128), x = c.getContext('2d');
  const rnd = mulberry32(3);
  for (let k = 0; k < 14; k++) {
    const cx = 40 + rnd() * 176, cy = 50 + rnd() * 40, r = 18 + rnd() * 30;
    const g = x.createRadialGradient(cx, cy - r * 0.3, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(245,248,255,0.9)'); g.addColorStop(1, 'rgba(230,238,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  }
  return c;
}

// Felswand entlang der unregelmäßigen Plateaukante
function cliffMesh(h) {
  const pts = [];
  const step = 1.2;
  const edge = (t) => {   // Umfang 0..800 -> Punkt auf dem Kartenrand
    const s = t % 800;
    if (s < 200) return [s, 0, 0, 1];
    if (s < 400) return [200, s - 200, -1, 0];
    if (s < 600) return [600 - s, 200, 0, -1];
    return [0, 800 - s, 1, 0];
  };
  for (let t = 0; t <= 800; t += step) {
    const [bx, bz, nx, nz] = edge(t);
    let ins = cliffInset(bx + nx * 3, bz + nz * 3);
    // Ecken etwas abrunden
    const cx = Math.min(bx, 200 - bx), cz = Math.min(bz, 200 - bz);
    if (cx < 12 && cz < 12) ins += (12 - Math.max(cx, cz)) * 0.35;
    // nach innen: auf der Senkrechten zur Kante; Normale zeigt nach innen
    let ix = bx, iz = bz;
    if (nx === 0) iz += nz * ins; else ix += nx * ins;
    pts.push({ x: ix, z: iz, s: t, ox: -nx, oz: -nz });
  }
  const rows = 10, pos = [], uv = [], idx = [];
  const rnd = mulberry32(21);
  pts.forEach((p, i) => {
    const top = Math.max(h(p.x + p.ox * -0.6, p.z + p.oz * -0.6), -1) + 0.15;
    for (let r = 0; r <= rows; r++) {
      const f = r / rows;
      const y = top - f * (DROP + top + 2);
      // Felsbuckel: unten weiter draußen (verwitterte Halde), dazwischen Vorsprünge
      const bulge = fbm(p.s / 6, f * 4, 55, 3) * 2.4 + f * f * 4 + (r === 0 ? -0.2 : 0);
      pos.push(p.x + p.ox * bulge, y, p.z + p.oz * bulge);
      uv.push(p.s / 9, (y + DROP) / 11);
    }
    void rnd;
    if (i > 0) for (let r = 0; r < rows; r++) {
      const a = (i - 1) * (rows + 1) + r, b = i * (rows + 1) + r;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex(strataTexture()), side: THREE.DoubleSide }));
  m.receiveShadow = true;
  m.userData.noSee = true; m.userData.noOutline = true;
  return m;
}

// Tafelberg in der Schlucht (für Tiefe)
function mesaRock(x, z, r, top, mat) {
  const g = new THREE.CylinderGeometry(r * 0.85, r * 1.25, top + DROP, 9, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (fbm(p.getX(i) / 4 + x, p.getY(i) / 6, 31, 2) - 0.5) * 0.5; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, (top - DROP) / 2, z);
  const capMat = new THREE.MeshLambertMaterial({ color: '#9ab860' });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.6, 9), capMat);
  cap.position.y = (top + DROP) / 2;
  m.add(cap);
  m.userData.noSee = true; m.userData.noOutline = true; cap.userData.noSee = true; cap.userData.noOutline = true;
  return m;
}

export function buildMesaScenery(view, h) {
  const group = new THREE.Group();
  group.add(cliffMesh(h));
  // Schluchtboden
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ map: tex(canyonTexture(), 16, 16) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(100, -DROP - 1, 100);
  floor.userData.noSee = true; floor.userData.noOutline = true;
  group.add(floor);
  // Fluss, der sich um das Plateau windet
  const rp = [];
  for (let k = 0; k <= 64; k++) { const a = (k / 64) * Math.PI * 2; const R = 150 + Math.sin(a * 3) * 25 + Math.cos(a * 5) * 12; rp.push(new THREE.Vector3(100 + Math.cos(a) * R, -DROP - 0.8, 100 + Math.sin(a) * R)); }
  const curve = new THREE.CatmullRomCurve3(rp, true);
  const river = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 7, 3, true), new THREE.MeshBasicMaterial({ color: '#3fb8d8' }));
  river.scale.y = 0.05; river.position.y = (-DROP - 0.8) * 0.95;
  river.userData.noSee = true; river.userData.noOutline = true;
  const bank = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 10, 3, true), new THREE.MeshBasicMaterial({ color: '#e8d0a0' }));
  bank.scale.y = 0.04; bank.position.y = (-DROP - 0.9) * 0.96;
  bank.userData.noSee = true; bank.userData.noOutline = true;
  group.add(bank, river);
  // Tafelberge ringsum
  const strata = new THREE.MeshLambertMaterial({ map: tex(strataTexture(), 3, 2) });
  const rnd = mulberry32(44);
  for (let k = 0; k < 18; k++) {
    const a = rnd() * Math.PI * 2, d = 175 + rnd() * 160;
    group.add(mesaRock(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, 8 + rnd() * 16, -14 + rnd() * 22, strata));
  }
  // Wolken unterhalb der Kante, die langsam ziehen
  const cm = new THREE.SpriteMaterial({ map: tex(cloudTexture()), transparent: true, depthWrite: false, opacity: 0.92 });
  const clouds = [];
  for (let k = 0; k < 36; k++) {
    const a = rnd() * Math.PI * 2, d = 120 + rnd() * 120;
    const s = new THREE.Sprite(cm);
    s.position.set(100 + Math.cos(a) * d, -10 - rnd() * 26, 100 + Math.sin(a) * d);
    const sc = 30 + rnd() * 40; s.scale.set(sc, sc * 0.5, 1);
    s.userData.noSee = true;
    group.add(s);
    clouds.push({ s, a, d, sp: 0.004 + rnd() * 0.006 });
  }
  view.animated.push((dt) => { for (const c of clouds) { c.a += c.sp * dt; c.s.position.x = 100 + Math.cos(c.a) * c.d; c.s.position.z = 100 + Math.sin(c.a) * c.d; } });
  return group;
}
