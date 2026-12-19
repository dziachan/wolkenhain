// Eigene Effekte je Fertigkeit (bunt, groß, klar unterscheidbar – im Stil klassischer Anime-MMOs).
// Bausteine: Sichelhiebe, Felsdornen, Eiskristalle, Blitze, Lichtsäulen vom Himmel, Flügel, Kuppeln,
// Symbole über dem Kopf (Auge, Ausrufezeichen, Herzen, Pfeile), Flammen, Blasen, Federn.
import * as THREE from 'three';
import { makeCanvas } from './paint.js';
import { glowTex } from './world.js';

// ------------------------------------------------------------------ Texturen (gezeichnet, gecacht)
const T = {};
function ctex(key, w, h, draw) {
  if (!T[key]) {
    const c = makeCanvas(w, h);
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    T[key] = t;
  }
  return T[key];
}
const TEX = {
  // Sichelband: breiter, nach außen heller werdender Halbmond (für Ringe/Bögen planar gemappt)
  band: () => ctex('band', 256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 60, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.15)'); g.addColorStop(0.86, 'rgba(255,255,255,0.95)'); g.addColorStop(0.95, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }),
  flame: () => ctex('flame', 64, 96, (x) => {
    const g = x.createRadialGradient(32, 66, 2, 32, 60, 34);
    g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.35, 'rgba(255,220,120,0.95)'); g.addColorStop(0.7, 'rgba(255,120,40,0.6)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(48, 30, 62, 50, 56, 72); x.bezierCurveTo(50, 92, 14, 92, 8, 72); x.bezierCurveTo(2, 50, 16, 30, 32, 2); x.fill();
  }),
  heart: () => ctex('heart', 64, 64, (x) => {
    x.fillStyle = '#ff6a9a'; x.strokeStyle = '#ffffff'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(4, 36, 6, 8, 24, 10); x.bezierCurveTo(30, 11, 32, 16, 32, 20); x.bezierCurveTo(32, 16, 34, 11, 40, 10); x.bezierCurveTo(58, 8, 60, 36, 32, 56); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(22, 22, 5, 7, -0.5, 0, 7); x.fill();
  }),
  plus: () => ctex('plus', 64, 64, (x) => {
    x.fillStyle = '#ffffff'; x.fillRect(24, 6, 16, 52); x.fillRect(6, 24, 52, 16);
    x.fillStyle = '#7dff9a'; x.fillRect(27, 9, 10, 46); x.fillRect(9, 27, 46, 10);
  }),
  feather: () => ctex('feather', 32, 96, (x) => {
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(16, 2); x.quadraticCurveTo(32, 40, 18, 92); x.lineTo(14, 92); x.quadraticCurveTo(0, 40, 16, 2); x.fill();
    x.strokeStyle = 'rgba(200,180,120,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 8); x.lineTo(16, 92); x.stroke();
  }),
  wing: () => ctex('wing', 128, 128, (x) => {
    // linker Flügel: mehrere Federlagen
    for (let k = 0; k < 6; k++) {
      x.fillStyle = k % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,246,210,0.95)';
      x.beginPath(); x.moveTo(120, 30 + k * 4);
      x.quadraticCurveTo(60 - k * 6, 10 + k * 12, 6 + k * 6, 30 + k * 16);
      x.quadraticCurveTo(50, 40 + k * 14, 120, 44 + k * 10); x.fill();
    }
    x.strokeStyle = 'rgba(230,190,90,0.9)'; x.lineWidth = 3; x.beginPath(); x.moveTo(120, 30); x.quadraticCurveTo(60, 8, 6, 30); x.stroke();
  }),
  eye: () => ctex('eye', 96, 64, (x) => {
    x.fillStyle = '#fff6d0'; x.strokeStyle = '#ffb81a'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(4, 32); x.quadraticCurveTo(48, -6, 92, 32); x.quadraticCurveTo(48, 70, 4, 32); x.fill(); x.stroke();
    x.fillStyle = '#ffb81a'; x.beginPath(); x.arc(48, 32, 16, 0, 7); x.fill();
    x.fillStyle = '#5a2a00'; x.beginPath(); x.arc(48, 32, 8, 0, 7); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(43, 27, 4, 0, 7); x.fill();
  }),
  excl: () => ctex('excl', 48, 96, (x) => {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#7a0a0a'; x.lineWidth = 6; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(12, 6); x.lineTo(36, 6); x.lineTo(30, 62); x.lineTo(18, 62); x.closePath(); x.stroke(); x.fillStyle = '#ff3a2a'; x.fill();
    x.beginPath(); x.arc(24, 80, 10, 0, 7); x.stroke(); x.fill();
  }),
  arrowUp: () => ctex('arrowUp', 64, 64, (x) => {
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(32, 4); x.lineTo(60, 34); x.lineTo(42, 34); x.lineTo(42, 60); x.lineTo(22, 60); x.lineTo(22, 34); x.lineTo(4, 34); x.closePath(); x.fill();
  }),
  shield: () => ctex('shield', 96, 112, (x) => {
    x.fillStyle = 'rgba(160,210,255,0.85)'; x.strokeStyle = '#ffffff'; x.lineWidth = 7;
    x.beginPath(); x.moveTo(48, 6); x.lineTo(90, 18); x.quadraticCurveTo(90, 80, 48, 106); x.quadraticCurveTo(6, 80, 6, 18); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 4; x.beginPath(); x.moveTo(48, 20); x.lineTo(48, 88); x.moveTo(24, 44); x.lineTo(72, 44); x.stroke();
  }),
  star4: () => ctex('star4', 64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(32, 0); x.lineTo(37, 27); x.lineTo(64, 32); x.lineTo(37, 37); x.lineTo(32, 64); x.lineTo(27, 37); x.lineTo(0, 32); x.lineTo(27, 27); x.closePath(); x.fill();
  }),
  snow: () => ctex('snow', 64, 64, (x) => {
    x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.lineCap = 'round'; x.translate(32, 32);
    for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 26); x.moveTo(0, 14); x.lineTo(7, 20); x.moveTo(0, 14); x.lineTo(-7, 20); x.stroke(); }
  }),
  leaf: () => ctex('leaf', 48, 48, (x) => {
    x.fillStyle = '#9aff8a'; x.beginPath(); x.moveTo(6, 42); x.quadraticCurveTo(4, 6, 42, 6); x.quadraticCurveTo(44, 42, 6, 42); x.fill();
    x.strokeStyle = '#e8ffe0'; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 40); x.lineTo(38, 10); x.stroke();
  }),
  petal: () => ctex('petal', 40, 40, (x) => {
    x.fillStyle = '#ffc8e0'; x.beginPath(); x.ellipse(20, 20, 8, 17, 0.6, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(17, 15, 3, 7, 0.6, 0, 7); x.fill();
  }),
  bubble: () => ctex('bubble', 48, 48, (x) => {
    x.fillStyle = 'rgba(140,255,90,0.55)'; x.strokeStyle = 'rgba(220,255,200,0.95)'; x.lineWidth = 3;
    x.beginPath(); x.arc(24, 24, 18, 0, 7); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(17, 17, 5, 0, 7); x.fill();
  }),
  smoke: () => ctex('smoke', 64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(90,80,80,0.7)'); g.addColorStop(1, 'rgba(90,80,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }),
  cross: () => ctex('cross', 96, 96, (x) => {
    const g = x.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    x.fillStyle = g; x.fillRect(40, 0, 16, 96); x.fillRect(0, 34, 96, 16);
    x.beginPath(); x.arc(48, 42, 18, 0, 7); x.fill();
  }),
  crosshair: () => ctex('crosshair', 128, 128, (x) => {
    x.strokeStyle = '#ffffff'; x.lineWidth = 6;
    x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 26, 0, 7); x.stroke();
    x.lineWidth = 6; for (const [a, b, c, d] of [[64, 2, 64, 30], [64, 98, 64, 126], [2, 64, 30, 64], [98, 64, 126, 64]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  }),
  hex: () => ctex('hex', 256, 256, (x) => {
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 3;
    const R = 18;
    for (let j = -1; j < 10; j++) for (let i = -1; i < 10; i++) {
      const cx = i * R * 1.5 * 1.15, cy = j * R * 1.73 * 1.15 + (i % 2 ? R : 0);
      x.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } x.closePath(); x.stroke();
    }
  }),
  wind: () => ctex('wind', 128, 64, (x) => {
    const g = x.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.strokeStyle = g; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(4, 40); x.quadraticCurveTo(64, 4, 124, 30); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.moveTo(20, 52); x.quadraticCurveTo(70, 26, 120, 44); x.stroke();
  }),
};

// ------------------------------------------------------------------ Bausteine
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const later = (ms, fn) => setTimeout(fn, ms);
// Klang zum Effekt (Einschlag, Beben, Hieb), leiser bei weit entfernten Figuren
const snd = (fx, name, v = 1, x = null, z = null) => { const me = fx.game.me; const d = me && x !== null ? Math.hypot(x - me.rx, z - me.rz) : 0; if (d < 22) fx.game.sound?.play(name, v * (1 - d / 26)); };
const add = (fx, obj, life, fn) => { fx.scene.add(obj); fx.decals.push({ m: obj, t: 0, life, kind: 'custom', fn }); return obj; };
const addMat = (o) => { o.depthWrite = false; o.transparent = true; return o; };
const glowMat = (c, o = {}) => addMat(new THREE.MeshBasicMaterial({ color: c, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o }));
const H = (fx, x, z) => fx.game.heightAt(x, z);
const pos = (e) => V(e.rx, (e.ry || 0), e.rz);
const headOf = (e) => (e.headY ? e.headY() : 2.2);

// Sichelhieb: leuchtender Halbmond, der einmal durchzieht
function arc(fx, x, y, z, { yaw = 0, tilt = 0.25, r = 2.2, c = '#ffffff', life = 0.45, sweep = 1, th = 2.4, delay = 0 } = {}) {
  later(delay, () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r, 40, 1, 0, th), glowMat(c, { map: TEX.band() }));
    m.rotation.x = -Math.PI / 2 + tilt;
    g.add(m);
    const core = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r * 0.96, 40, 1, 0, th), glowMat('#ffffff', { opacity: 0.9 }));
    core.rotation.x = m.rotation.x;
    g.add(core);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    add(fx, g, life, (k) => {
      const a = -th / 2 + sweep * (k - 0.5) * 1.6;
      m.rotation.z = core.rotation.z = a;
      g.scale.setScalar(0.8 + k * 0.45);
      m.material.opacity = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      core.material.opacity = m.material.opacity * 0.9;
    });
  });
}
// Dornen/Kristalle, die aus dem Boden schießen und wieder versinken
function spikes(fx, x, z, { n = 10, r0 = 1, r1 = 3, c = '#c8a070', h = 2, w = 0.45, life = 1.1, ice = false, delayStep = 0 } = {}) {
  const geo = ice ? new THREE.OctahedronGeometry(1, 0) : new THREE.ConeGeometry(1, 1, 5);
  if (ice) geo.scale(0.45, 1.3, 0.45); else geo.translate(0, 0.5, 0);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.3, d = r0 + Math.random() * (r1 - r0);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, hh = h * (0.6 + Math.random() * 0.6);
    later(k * delayStep, () => {
      const mat = ice ? new THREE.MeshLambertMaterial({ color: c, emissive: '#3aa8e0', emissiveIntensity: 0.7, transparent: true, opacity: 0.88 })
        : new THREE.MeshLambertMaterial({ color: c, emissive: '#3a2010', emissiveIntensity: 0.25 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, H(fx, px, pz), pz);
      m.scale.set(w * hh * 0.5, hh, w * hh * 0.5);
      m.rotation.set((Math.random() - 0.5) * 0.4 + Math.sin(a) * 0.35, Math.random() * 6, (Math.random() - 0.5) * 0.4 - Math.cos(a) * 0.35);
      const y0 = m.position.y;
      add(fx, m, life, (k2) => {
        const up = k2 < 0.12 ? k2 / 0.12 : k2 > 0.75 ? 1 - (k2 - 0.75) / 0.25 : 1;
        m.position.y = y0 - (1 - up) * hh * (ice ? 1.4 : 1);
        if (ice) mat.opacity = 0.88 * Math.min(1, up * 1.5);
      });
    });
  }
}
// Leuchtende Kuppel (Schild) um eine Figur
function dome(fx, ent, { r = 1.6, c = '#7fb0ff', life = 1.4, hex = true } = {}) {
  const g = new THREE.Group();
  const sph = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), glowMat(c, { opacity: 0.25 }));
  g.add(sph);
  if (hex) { const t = TEX.hex(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); const hx = new THREE.Mesh(new THREE.SphereGeometry(r * 1.01, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), glowMat(c, { map: t, opacity: 0.8 })); g.add(hx); }
  add(fx, g, life, (k) => {
    g.position.copy(pos(ent)).add(V(0, -r * 0.25, 0));
    const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : k < 0.2 ? 1.1 - ((k - 0.12) / 0.08) * 0.1 : 1;
    g.scale.setScalar(pop);
    g.rotation.y += 0.02;
    const a = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    g.children.forEach((m, i) => { m.material.opacity = (i ? 0.8 : 0.25) * a * (0.85 + Math.sin(k * 40) * 0.15); });
  });
}
// gezackter Blitz zwischen zwei Punkten (mehrfach flackernd)
function bolt(fx, a, b, { c = '#fff06a', life = 0.6, w = 0.1, flicks = 4 } = {}) {
  for (let f = 0; f < flicks; f++) later(f * 90, () => {
    const pts = [];
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const t = k / n, j = k === 0 || k === n ? 0 : 0.6;
      pts.push(V(a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j));
    }
    const g = new THREE.Group();
    for (let k = 0; k < n; k++) {
      const p = pts[k], q = pts[k + 1], L = p.distanceTo(q);
      for (const [rad, col] of [[w * 2.6, c], [w, '#ffffff']]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, L, 5, 1, true), glowMat(col));
        m.position.copy(p).add(q).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize());
        g.add(m);
      }
    }
    add(fx, g, life * 0.6, (k) => g.children.forEach((m) => { m.material.opacity = 1 - k; }));
    fx.particle({ x: b.x, y: b.y, z: b.z, c, s: 1.5, s1: 3, life: 0.2 });
  });
}
// Lichtsäule vom Himmel
function beam(fx, x, z, { c = '#fff2a0', w = 1.2, h = 30, life = 1.0 } = {}) {
  const y = H(fx, x, z);
  const g = new THREE.Group();
  for (const [ww, col, op] of [[w * 1.5, c, 0.45], [w, c, 0.8], [w * 0.45, '#ffffff', 1]]) {
    const geo = new THREE.CylinderGeometry(ww, ww, h, 24, 1, true); geo.translate(0, h / 2, 0);
    g.add(new THREE.Mesh(geo, glowMat(col, { opacity: op, map: glowTex('#ffffff') })));
  }
  g.position.set(x, y, z);
  add(fx, g, life, (k) => {
    const s = k < 0.1 ? k / 0.1 : k > 0.6 ? Math.max(0.01, 1 - (k - 0.6) / 0.4) : 1;
    g.scale.set(s * (1 + Math.sin(k * 50) * 0.05), 1, s * (1 + Math.sin(k * 50) * 0.05));
  });
  fx.ring(x, z, c, 0.3, w * 2.4, life * 0.6);
}
// Engelsflügel hinter einer Figur (zur Kamera ausgerichtet, schlagen langsam)
function wings(fx, ent, { c = '#fff6c0', life = 1.6, size = 2.2 } = {}) {
  const ws = [-1, 1].map((s) => {
    const sp = new THREE.Sprite(addMat(new THREE.SpriteMaterial({ map: TEX.wing(), color: c, blending: THREE.AdditiveBlending })));
    fx.scene.add(sp);
    return { sp, s };
  });
  const holder = new THREE.Group();
  add(fx, holder, life, (k) => {
    const cam = fx.game.s3d.camera, right = V(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize();
    const base = pos(ent).add(V(0, headOf(ent) * 0.62, 0));
    const flap = Math.sin(k * Math.PI * 4) * 0.12;
    const a = k < 0.15 ? k / 0.15 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    for (const w of ws) {
      w.sp.position.copy(base).addScaledVector(right, w.s * size * 0.48).add(V(0, size * 0.12, 0));
      w.sp.scale.set(-w.s * size * (1 + flap), size * (1 - flap * 0.5), 1);
      w.sp.material.opacity = a;
      if (k >= 0.99) { fx.scene.remove(w.sp); w.sp.material.dispose(); }
    }
  });
}
// Symbol über dem Kopf (springt hoch, wippt, verblasst)
function icon(fx, ent, tex, { c = '#ffffff', life = 1.2, size = 1.2, normal = true } = {}) {
  const sp = new THREE.Sprite(addMat(new THREE.SpriteMaterial({ map: tex, color: c, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending })));
  add(fx, sp, life, (k) => {
    sp.position.copy(pos(ent)).add(V(0, headOf(ent) + 0.6 + Math.sin(k * 12) * 0.08 + k * 0.4, 0));
    const pop = k < 0.12 ? (k / 0.12) * 1.3 : k < 0.22 ? 1.3 - ((k - 0.12) / 0.1) * 0.3 : 1;
    sp.scale.set(size * pop * (tex.image.width / tex.image.height), size * pop, 1);
    sp.material.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
  });
}
// Teilchen, die um eine Figur kreisen (z. B. Betäubungssterne, Runen)
function orbit(fx, ent, tex, { n = 4, r = 0.7, y = null, c = '#ffe066', life = 1.2, size = 0.4, speed = 6, normal = false } = {}) {
  const sps = [];
  for (let k = 0; k < n; k++) {
    const sp = new THREE.Sprite(addMat(new THREE.SpriteMaterial({ map: tex, color: c, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending })));
    sp.scale.setScalar(size);
    fx.scene.add(sp);
    sps.push(sp);
  }
  add(fx, new THREE.Group(), life, (k, dt, d) => {
    const base = pos(ent).add(V(0, y ?? headOf(ent) * 0.9, 0));
    sps.forEach((sp, i) => {
      const a = d.t * speed + (i / n) * Math.PI * 2;
      sp.position.set(base.x + Math.cos(a) * r, base.y + Math.sin(a * 2) * 0.08, base.z + Math.sin(a) * r);
      sp.material.opacity = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
      if (k >= 0.98) { fx.scene.remove(sp); sp.material.dispose(); }
    });
  });
}
// aufsteigende Sprites (Herzen, Pluszeichen, Blätter, Flammen …)
function rise(fx, x, y, z, tex, { n = 8, r = 0.9, c = '#ffffff', size = 0.5, vy = 2, life = 1.2, normal = true, spin = 0, spread = 0, delay = 30 } = {}) {
  n = Math.max(2, Math.round(n * fx.q));
  for (let k = 0; k < n; k++) later(k * delay, () => {
    const a = Math.random() * Math.PI * 2, d = Math.random() * r;
    fx.particle({ map: tex, tint: c, x: x + Math.cos(a) * d, y: y + Math.random() * 0.5, z: z + Math.sin(a) * d, vx: Math.cos(a) * spread, vz: Math.sin(a) * spread, vy: vy * (0.7 + Math.random() * 0.6), s: size * (0.7 + Math.random() * 0.6), s1: size * 0.3, life: life * (0.8 + Math.random() * 0.4), normal, spin: spin * (Math.random() - 0.5) * 2, rot: Math.random() * 6 });
  });
}
// fallende Federn
function feathers(fx, x, y, z, { n = 12, r = 1.6, c = '#fff6c0' } = {}) {
  n = Math.max(3, Math.round(n * fx.q));
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * r;
    fx.particle({ map: TEX.feather(), tint: c, x: x + Math.cos(a) * d, y: y + 2 + Math.random() * 2.5, z: z + Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.8, vy: -0.9, vz: (Math.random() - 0.5) * 0.8, s: 0.45, s1: 0.35, life: 2 + Math.random(), normal: true, spin: (Math.random() - 0.5) * 3, rot: Math.random() * 6 });
  }
}
// Spieler in der Nähe (für Gruppen-Fertigkeiten)
// ------------------------------------------------------------------ Wucht-Bausteine
// Feste (nicht nur leuchtende) Formen mit dunklem Rand: wirken auch auf hellem Boden und geben Treffern Gewicht.
const DARK = 'rgba(34,18,8,1)';
// Comic-Einschlag: gezackter Stern (weiß, wird eingefärbt) mit dunklem Rand
const starPath = (x, cx, cy, n, r0, r1, seed) => {
  let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  x.beginPath();
  for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * Math.PI * 2, r = k % 2 ? r1 * (0.8 + rnd() * 0.4) : r0 * (0.75 + rnd() * 0.5); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  x.closePath();
};
const WTEX = {
  bang: () => ctex('w_bang', 256, 256, (x) => { starPath(x, 128, 128, 16, 126, 34, 7); x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(110,110,110,0.9)'; x.stroke(); }),
  bangCore: () => ctex('w_bangc', 256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 4, 128, 128, 80); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    starPath(x, 128, 128, 12, 90, 26, 3); x.fillStyle = g; x.fill();
  }),
  // Fokuslinien (Anime-Speedlines) rund um ein Loch in der Mitte
  focus: () => ctex('w_focus', 256, 256, (x) => {
    for (let k = 0; k < 44; k++) {
      const a = (k / 44) * Math.PI * 2 + Math.sin(k * 7.3) * 0.05, r0 = 70 + Math.abs(Math.sin(k * 3.1)) * 34, w = 0.012 + Math.abs(Math.sin(k * 5.7)) * 0.014;
      x.beginPath(); x.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      x.lineTo(128 + Math.cos(a - w) * 128, 128 + Math.sin(a - w) * 128); x.lineTo(128 + Math.cos(a + w) * 128, 128 + Math.sin(a + w) * 128); x.closePath();
      x.fillStyle = 'rgba(255,255,255,0.8)'; x.fill();
    }
  }),
  // Sichel: dunkler Rand, helle Kante innen; öffnet sich nach rechts
  crescent: () => ctex('w_cres', 256, 256, (x) => {
    const layer = (out, inn, dx, col) => {
      const c = makeCanvas(256, 256), y = c.getContext('2d');
      y.fillStyle = col; y.beginPath(); y.arc(128, 128, out, 0, Math.PI * 2); y.fill();
      y.globalCompositeOperation = 'destination-out'; y.beginPath(); y.arc(128 + dx, 128, inn, 0, Math.PI * 2); y.fill();
      x.drawImage(c, 0, 0);
    };
    layer(124, 100, 34, '#8a8a8a');   // Rand: dunklere Stufe der eigenen Farbe statt Schwarz
    layer(118, 104, 30, '#d8d8d8');
    layer(114, 110, 24, '#ffffff');
  }),
  // weiches Wölkchen (weiß, wird eingefärbt) für Staub
  puff: () => ctex('w_puff', 64, 64, (x) => {
    const g = x.createRadialGradient(30, 28, 3, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.6, 'rgba(240,240,240,0.6)'); g.addColorStop(1, 'rgba(230,230,230,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }),
  // Bodenriss: Krater und gezackte Risse (dunkel), innen leuchtende Linie (weiß, wird eingefärbt)
  crack: () => ctex('w_crack', 512, 512, (x) => {
    const g = x.createRadialGradient(256, 256, 10, 256, 256, 150);
    g.addColorStop(0, 'rgba(40,24,12,0.75)'); g.addColorStop(0.6, 'rgba(60,40,20,0.35)'); g.addColorStop(1, 'rgba(60,40,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    let s = 11; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const lines = [];
    for (let k = 0; k < 10; k++) {
      let a = (k / 10) * Math.PI * 2 + rnd() * 0.4, px = 256, py = 256; const pts = [[px, py]];
      const L = 150 + rnd() * 100;
      for (let d = 0; d < L; d += 22) { a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * 22; py += Math.sin(a) * 22; pts.push([px, py]); }
      lines.push(pts);
    }
    for (const [w, col] of [[16, 'rgba(34,18,8,0.95)'], [5, 'rgba(255,255,255,0.95)']]) for (const pts of lines) {
      for (let i = 1; i < pts.length; i++) { x.lineWidth = w * (1 - i / pts.length * 0.8); x.strokeStyle = col; x.lineCap = 'round'; x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); }
    }
  }),
  // langer Spalt im Boden (entlang +X)
  fissure: () => ctex('w_fiss', 512, 128, (x) => {
    let s = 5; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const pts = []; for (let px = 8; px <= 504; px += 18) pts.push([px, 64 + (rnd() - 0.5) * 26]);
    const branch = []; for (let k = 0; k < 9; k++) { const i = 2 + Math.floor(rnd() * (pts.length - 4)); const [bx, by] = pts[i]; branch.push([[bx, by], [bx + (rnd() - 0.3) * 50, by + (rnd() > 0.5 ? 1 : -1) * (20 + rnd() * 30)]]); }
    for (const [w, col] of [[22, 'rgba(34,18,8,0.95)'], [7, 'rgba(255,255,255,1)']]) {
      x.lineWidth = w; x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke();
      x.lineWidth = w * 0.5; for (const [a, b] of branch) { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
    }
  }),
};
// Einschlag-Stern: springt groß auf, steht kurz, schrumpft weg
function bang(fx, x, y, z, { c = '#ffcf5a', size = 2.4, life = 0.32, delay = 0 } = {}) {
  later(delay, () => {
    snd(fx, size > 3 ? 'heavy' : 'hit', 0.8, x, z);
    const rot = Math.random() * 6.28;
    const body = new THREE.Sprite(new THREE.SpriteMaterial({ map: WTEX.bang(), color: c, transparent: true, depthWrite: false, depthTest: false, rotation: rot }));
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: WTEX.bangCore(), color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, rotation: rot + 0.3 }));
    body.renderOrder = core.renderOrder = 20; core.renderOrder = 21;
    const g = new THREE.Group(); g.add(body, core); g.position.set(x, y, z);
    add(fx, g, life, (k) => {
      const sc = k < 0.12 ? 0.35 + (k / 0.12) * 0.75 : k < 0.55 ? 1.1 - (k - 0.12) * 0.25 : 1 - (k - 0.55) * 1.6;
      body.scale.setScalar(size * Math.max(0.05, sc)); core.scale.setScalar(size * 0.62 * Math.max(0.05, sc));
      body.material.opacity = core.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    });
  });
}
// Fokuslinien rund um einen Punkt (kurz, wie im Manga)
function focusLines(fx, x, y, z, { c = '#ffffff', size = 5, life = 0.28, delay = 0 } = {}) {
  later(delay, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: WTEX.focus(), color: c, transparent: true, depthWrite: false, depthTest: false, rotation: Math.random() * 6.28 }));
    sp.renderOrder = 19; sp.position.set(x, y, z);
    add(fx, sp, life, (k) => { sp.scale.setScalar(size * (1.25 - k * 0.35)); sp.material.opacity = 0.75 * (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8); });
  });
}
// feste Sichel mit Leuchtsaum: schwingt einmal durch (vertical: senkrecht zur Kamera)
function crescent(fx, x, y, z, { yaw = 0, tilt = 0.3, r = 2.6, c = '#ffcf5a', life = 0.34, spin = 1.3, roll = 0, vertical = false, delay = 0, glow = true } = {}) {
  later(delay, () => {
    snd(fx, 'swing', 0.9, x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
    const mk = (blend, op, sc) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: WTEX.crescent(), color: c, transparent: true, depthWrite: false, depthTest: !vertical, side: THREE.DoubleSide, blending: blend, opacity: op }));   // senkrechte Hiebe nicht im Boden abschneiden
      m.rotation.x = vertical ? 0 : -Math.PI / 2 + tilt; m.scale.setScalar(r * sc); m.renderOrder = 18; g.add(m); return m;
    };
    const body = mk(THREE.NormalBlending, 1, 1);
    const halo = glow ? mk(THREE.AdditiveBlending, 0.55, 1.12) : null;
    add(fx, g, life, (k) => {
      const e = 1 - Math.pow(1 - Math.min(1, k / 0.3), 3);
      const a = roll + spin * (e - 0.5) + (k > 0.3 ? (k - 0.3) * 0.4 * Math.sign(spin) : 0);
      body.rotation.z = a; if (halo) halo.rotation.z = a;
      const s = r * (0.7 + e * 0.35 + Math.max(0, k - 0.3) * 0.2);
      body.scale.setScalar(s); if (halo) halo.scale.setScalar(s * 1.12);
      const op = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
      body.material.opacity = op; if (halo) halo.material.opacity = op * 0.55;
    });
  });
}
// Bodenriss (rund) oder langer Spalt (dir = Richtung), bleibt kurz liegen
function crack(fx, x, z, { r = 3, c = '#ffb04a', life = 2.4, dir = null, len = 8, delay = 0 } = {}) {
  later(delay, () => {
    snd(fx, 'quake', 1, x, z);
    const line = dir !== null;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(line ? len : 2 * r, line ? len * 0.25 : 2 * r), new THREE.MeshBasicMaterial({ map: line ? WTEX.fissure() : WTEX.crack(), color: c, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; if (line) m.rotation.z = -dir;
    const px = line ? x + Math.sin(dir) * len / 2 : x, pz = line ? z + Math.cos(dir) * len / 2 : z;
    m.position.set(px, H(fx, px, pz) + 0.07, pz);
    add(fx, m, life, (k) => { const grow = Math.min(1, k / 0.06); m.scale.set(line ? grow : 0.4 + grow * 0.6, line ? 1 : 0.4 + grow * 0.6, 1); m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; });
  });
}
// Staubwolke: dichte (nicht leuchtende) Wölkchen, die nach außen rollen
function dust(fx, x, z, { r = 2, n = 14, c = '#fff2dc', sp = 5, size = 1.4, life = 0.9 } = {}) {
  n = Math.max(5, Math.round(n * fx.q));
  const y = H(fx, x, z) + 0.3;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, v = sp * (0.6 + Math.random() * 0.6);
    fx.particle({ map: WTEX.puff(), x: x + Math.cos(a) * r * 0.4, y: y + Math.random() * 0.3, z: z + Math.sin(a) * r * 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.6 + Math.random(), g: -0.8, s: size, s1: size * 2.4, life: life * (0.8 + Math.random() * 0.4), normal: true, a: 0.75, tint: c, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 2 });
  }
}
// Windstreifen, die um einen Punkt kreisen (Wirbel)
function swirl(fx, x, y, z, { r = 3, n = 12, c = '#ffffff', up = 1.5, speed = 7, life = 0.5 } = {}) {
  n = Math.max(4, Math.round(n * fx.q));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.28;
    fx.particle({ map: TEX.wind(), x: x + Math.cos(a) * r, y: y + Math.random() * 1.4, z: z + Math.sin(a) * r, vx: -Math.sin(a) * speed, vz: Math.cos(a) * speed, vy: up, s: 1.6, s1: 0.7, life, rot: -a + Math.PI / 2, tint: c });
  }
}
// ein Faustschlag-Treffer: Stern, Funken, Licht
function punchHit(fx, x, y, z, { c = '#ff9a3a', size = 2.2, delay = 0, big = false } = {}) {
  later(delay, () => {
    snd(fx, big ? 'crit' : 'punch', 0.9, x, z);
    bang(fx, x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.3) * 0.6, z + (Math.random() - 0.5) * 0.4, { c, size: big ? size * 1.5 : size });
    fx.sparks(x, y, z, big ? '#fff2c0' : c, big ? 22 : 10, big ? 9 : 6);
    if (big) { fx.flash(x, y, z, c, 4, 0.22); fx.shakeCam(0.55); } else fx.shakeCam(0.18);
  });
}

function alliesNear(fx, src, r = 10) {
  const out = [];
  for (const e of fx.game.ents.values()) if (e.k === 'p' && !e.dead && Math.hypot(e.rx - src.rx, e.rz - src.rz) <= r) out.push(e);
  return out.length ? out : [src];
}

// ------------------------------------------------------------------ Fertigkeiten
// Rückgabe true = komplett hier gezeichnet
export function skillVfx(fx, def, src, dst) {
  const s = pos(src), y = s.y;
  const T0 = dst || src, t = pos(T0), th = t.y + Math.min(1.3, headOf(T0) * 0.45);
  const yawTo = dst ? Math.atan2(dst.rx - src.rx, dst.rz - src.rz) : 0;
  const col = def.icon?.c || '#ffffff';
  switch (def.id) {
    // ---------------- Vagabund
    case 'v_hieb':   // goldener Doppel-Sichelhieb
      if (!dst) return true;
      crescent(fx, t.x, th, t.z, { vertical: true, r: 2.2, c: '#ffcf5a', roll: 0.6, spin: -1.6 });
      crescent(fx, t.x, th + 0.1, t.z, { vertical: true, r: 1.9, c: '#fff4d0', roll: 2.6, spin: 1.6, delay: 110 });
      bang(fx, t.x, th, t.z, { c: '#ffcf5a', size: 2.2, delay: 60 });
      fx.sparks(t.x, th, t.z, '#ffe066', 16, 7);
      fx.shakeCam(0.3);
      return true;
    case 'v_verschnaufen':   // Herzen und Pluszeichen steigen auf
      rise(fx, s.x, y + 0.6, s.z, TEX.heart(), { n: 9, r: 1, size: 0.6, vy: 1.6, life: 1.4 });
      rise(fx, s.x, y + 0.4, s.z, TEX.plus(), { n: 6, r: 1.1, size: 0.45, vy: 2, life: 1.1 });
      fx.rune(s.x, s.z, '#ff9ab8', 1.8, 1.2);
      return true;
    case 'v_wirbel': {   // Tornado aus Sichelhieben
      const R = def.radius || 3.3;
      for (let k = 0; k < 5; k++) arc(fx, s.x, y + 0.6 + k * 0.25, s.z, { yaw: k * 1.3, tilt: (k % 2 ? 0.25 : -0.2), r: R * (0.75 + k * 0.08), c: k % 2 ? '#ffffff' : '#ffe08a', th: 3.6, life: 0.45, sweep: 2.5, delay: k * 45 });
      for (let k = 0; k < Math.round(10 * fx.q); k++) { const a = (k / 10) * 6.28; fx.particle({ map: TEX.wind(), x: s.x + Math.cos(a) * R * 0.7, y: y + 0.4 + Math.random(), z: s.z + Math.sin(a) * R * 0.7, vx: -Math.sin(a) * 6, vz: Math.cos(a) * 6, vy: 1.5, s: 1.4, s1: 0.6, life: 0.4, rot: a }); }
      fx.burst(s.x, y + 0.2, s.z, '#e8d8b8', 20, 5, 0.8, 0.5, 0.3);
      return true;
    }
    case 'v_mut':   // orange Kampfgeist: Flammensäule und Pfeile nach oben
      fx.pillar(s.x, s.z, '#ff8a3a', 5, 0.9, 0.9);
      rise(fx, s.x, y, s.z, TEX.flame(), { n: 24, r: 0.9, size: 1.6, vy: 4, life: 0.9, normal: false, c: '#ffb060', delay: 20 });
      rise(fx, s.x, y + 0.5, s.z, TEX.arrowUp(), { n: 5, r: 0.8, size: 0.5, vy: 2.6, life: 1, c: '#ff8a3a', delay: 80 });
      fx.ring(s.x, s.z, '#ff9a4a', 0.4, 2.6, 0.5);
      return true;
    // ---------------- Krieger
    case 'k_spott':   // rotes Ausrufezeichen über dem Ziel, rote Kette zum Krieger
      if (dst) {
        icon(fx, dst, TEX.excl(), { size: 1.4, life: 1.4 });
        bolt(fx, s.clone().add(V(0, 1.2, 0)), t.clone().add(V(0, 1.2, 0)), { c: '#ff3a2a', w: 0.06, flicks: 2, life: 0.5 });
        fx.ring(t.x, t.z, '#ff3a2a', 0.3, 2.2, 0.5);
      }
      fx.ring(s.x, s.z, '#ff3a2a', 0.5, 3, 0.5);
      return true;
    case 'k_schildschlag':   // blaues Schild blitzt auf, Betäubungssterne kreisen
      if (!dst) return true;
      fx.particle({ map: TEX.shield(), x: t.x, y: th + 0.3, z: t.z, s: 2, s1: 3.6, life: 0.6, normal: true });
      bang(fx, t.x, th, t.z, { c: '#8fc0ff', size: 2.6 });
      focusLines(fx, t.x, th, t.z, { size: 5 });
      fx.ring(t.x, t.z, '#9ec5ff', 0.3, 2.4, 0.4);
      fx.shakeCam(0.45);
      fx.sparks(t.x, th, t.z, '#bfe0ff', 16, 7);
      orbit(fx, dst, TEX.star4(), { n: 4, r: 0.55, c: '#ffe066', life: 1.1, size: 0.45 });
      return true;
    case 'k_erdstoss':   // Felsdornen brechen im Kreis aus dem Boden
      spikes(fx, s.x, s.z, { n: Math.round(14 * fx.q) + 4, r0: 1.2, r1: def.radius || 4, c: '#a87a4a', h: 2.2, delayStep: 18 });
      crack(fx, s.x, s.z, { r: (def.radius || 4) * 0.8, c: '#ffb04a' });
      bang(fx, s.x, y + 0.4, s.z, { c: '#d69a5a', size: 3.2 });
      dust(fx, s.x, s.z, { r: 2, n: 16, sp: 6 });
      fx.debris(s.x, y + 0.3, s.z, 16, 7);
      fx.shock(s.x, s.z, '#d6a05a', def.radius || 4, 2, 100);
      fx.shakeCam(0.9);
      return true;
    case 'k_bollwerk':   // blaue Wabenkuppel
      dome(fx, src, { r: 1.7, c: '#7fb0ff', life: 1.6 });
      fx.rune(s.x, s.z, '#7fb0ff', 2.2, 1.6);
      rise(fx, s.x, y, s.z, TEX.star4(), { n: 10, r: 1.4, size: 0.35, vy: 2, life: 1.2, normal: false, c: '#bfe0ff' });
      return true;
    case 'k_schrei':   // roter Kampfschrei: Schallwellen, Flammen auf allen Verbündeten
      for (let k = 0; k < 4; k++) later(k * 110, () => fx.ring(s.x, s.z, k % 2 ? '#ffd0a0' : '#ff5a2a', 0.5, 7 + k, 0.55, 0.3 + k * 0.1));
      for (const a of alliesNear(fx, src)) {
        const p = pos(a);
        rise(fx, p.x, p.y, p.z, TEX.flame(), { n: 10, r: 0.7, size: 0.9, vy: 3, life: 0.7, normal: false, c: '#ff6a3a' });
        rise(fx, p.x, p.y + 0.6, p.z, TEX.arrowUp(), { n: 3, r: 0.5, size: 0.45, vy: 2.4, c: '#ff5a2a', delay: 90 });
      }
      fx.shakeCam(0.4);
      return true;
    // ---------------- Krieger mit Großschwert
    case 'k_spalter': {   // riesiger senkrechter Hieb von oben, der Boden reißt in Schlagrichtung auf
      if (!dst) return true;
      crescent(fx, t.x, th + 1.2, t.z, { vertical: true, r: 3.6, c: '#cfe4ff', roll: 1.2, spin: -2.4, life: 0.4 });
      later(140, () => {
        crack(fx, s.x, s.z, { dir: yawTo, len: 9, c: '#8fc8ff' });
        bang(fx, t.x, t.y + 0.5, t.z, { c: '#bfe0ff', size: 3.6 });
        focusLines(fx, t.x, th, t.z, { size: 7 });
        spikes(fx, t.x + Math.sin(yawTo) * 2, t.z + Math.cos(yawTo) * 2, { n: Math.round(6 * fx.q) + 3, r0: 0.3, r1: 1.8, c: '#9a8a7a', h: 1.4, life: 0.9 });
        dust(fx, t.x, t.z, { r: 1.6, n: 12, sp: 5 });
        fx.debris(t.x, t.y + 0.3, t.z, 14, 6);
        fx.flash(t.x, th, t.z, '#bfe0ff', 5, 0.25);
        fx.shakeCam(1.1);
      });
      return true;
    }
    case 'k_klingensturm': {   // drei feste Klingenringe drehen sich um den Krieger, Wind und Staub
      const R = def.radius || 4.4;
      for (let k = 0; k < 3; k++) crescent(fx, s.x, y + 0.7 + k * 0.35, s.z, { yaw: k * 2.1, tilt: k % 2 ? 0.18 : -0.12, r: R * (0.85 + k * 0.1), c: k === 1 ? '#ffffff' : '#bcd8ff', spin: 5.5, life: 0.5, delay: k * 90 });
      later(60, () => swirl(fx, s.x, y + 0.3, s.z, { r: R * 0.7, n: 14, speed: 9, c: '#e8f2ff' }));
      later(200, () => swirl(fx, s.x, y + 0.6, s.z, { r: R * 0.9, n: 10, speed: 10, c: '#ffffff' }));
      dust(fx, s.x, s.z, { r: R * 0.6, n: 18, sp: 7, size: 1.2 });
      fx.sparks(s.x, y + 1, s.z, '#e8f2ff', 30, 12);
      fx.shakeCam(0.6);
      return true;
    }
    // ---------------- Faustkämpfer (Ki: orange-gold)
    case 'f_serie': {   // fünf schnelle Treffer, der letzte kracht
      if (!dst) return true;
      focusLines(fx, t.x, th, t.z, { size: 6.5, life: 0.5, c: '#fff2d8' });
      for (let k = 0; k < 4; k++) punchHit(fx, t.x, th, t.z, { c: k % 2 ? '#ffd23a' : '#ff8a2a', size: 1.7, delay: k * 75 });
      punchHit(fx, t.x, th, t.z, { c: '#ff6a1a', size: 2.4, delay: 330, big: true });
      later(330, () => fx.shock(t.x, t.z, '#ff9a3a', 2.6, 2, 70));
      return true;
    }
    case 'f_haken': {   // Aufwärtshaken: Sichel nach oben, Windsäule, Stern über dem Kopf, Betäubung
      if (!dst) return true;
      crescent(fx, t.x, th + 0.3, t.z, { vertical: true, r: 2.4, c: '#ffd23a', roll: -0.4, spin: 2.6, life: 0.35 });
      punchHit(fx, t.x, th + 0.4, t.z, { c: '#ffb020', size: 2.2, big: true, delay: 70 });
      for (let k = 0; k < Math.round(10 * fx.q) + 3; k++) { const a = Math.random() * 6.28; fx.particle({ map: TEX.wind(), x: t.x + Math.cos(a) * 0.6, y: t.y + 0.2, z: t.z + Math.sin(a) * 0.6, vy: 9 + Math.random() * 4, s: 1.4, s1: 0.5, life: 0.4, rot: Math.PI / 2, tint: '#fff2c0' }); }
      bang(fx, t.x, t.y + headOf(dst) + 0.9, t.z, { c: '#ffe066', size: 1.8, delay: 180 });
      orbit(fx, dst, TEX.star4(), { n: 4, r: 0.55, c: '#ffe066', life: 1.3, size: 0.45 });
      return true;
    }
    case 'f_beben': {   // Faust in den Boden: Krater, Risse, Felsen, Staubwalze
      const R = def.radius || 3.8;
      later(80, () => {
        crack(fx, s.x, s.z, { r: R * 0.85, c: '#ff8a2a' });
        bang(fx, s.x, y + 0.3, s.z, { c: '#ff8a2a', size: 3.6 });
        spikes(fx, s.x, s.z, { n: Math.round(10 * fx.q) + 4, r0: 1.4, r1: R, c: '#9a7a5a', h: 1.3, delayStep: 14, life: 0.9 });
        dust(fx, s.x, s.z, { r: R * 0.5, n: 20, sp: 7, size: 1.5 });
        fx.debris(s.x, y + 0.3, s.z, 18, 8);
        fx.shock(s.x, s.z, '#ff9a3a', R, 3, 90);
        fx.flash(s.x, y + 0.5, s.z, '#ff8a2a', 5, 0.25);
        fx.shakeCam(1.2);
      });
      return true;
    }
    case 'f_rausch': {   // Kampfrausch: lodernde Ki-Aura, Fokuslinien, Bodenstoß
      fx.pillar(s.x, s.z, '#ff6a1a', 4.5, 1.1, 1.1);
      for (let k = 0; k < 4; k++) later(k * 160, () => rise(fx, s.x, y, s.z, TEX.flame(), { n: 12, r: 0.8, size: 1.5, vy: 4.5, life: 0.7, normal: false, c: k % 2 ? '#ffb020' : '#ff4a1a', delay: 15 }));
      bang(fx, s.x, y + 1.1, s.z, { c: '#ff6a1a', size: 3 });
      focusLines(fx, s.x, y + 1.1, s.z, { size: 7, life: 0.45, c: '#ffe0b0' });
      dust(fx, s.x, s.z, { r: 1.2, n: 12, sp: 4, size: 1.1 });
      fx.ring(s.x, s.z, '#ff8a2a', 0.4, 3.2, 0.5);
      fx.shakeCam(0.5);
      return true;
    }
    case 'f_tornado': {   // Wirbelfaust: Ki-Ringe, Schläge ringsum, Windhose
      const R = def.radius || 4.6;
      for (let k = 0; k < 2; k++) crescent(fx, s.x, y + 0.8 + k * 0.5, s.z, { yaw: k * 3, tilt: k ? 0.2 : -0.15, r: R * 0.8, c: k ? '#ffd23a' : '#ff8a2a', spin: 6.5, life: 0.55, delay: k * 120 });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + 0.3; punchHit(fx, s.x + Math.cos(a) * R * 0.6, y + 1, s.z + Math.sin(a) * R * 0.6, { c: k % 2 ? '#ffd23a' : '#ff8a2a', size: 1.6, delay: 40 + k * 45 }); }
      later(40, () => swirl(fx, s.x, y + 0.3, s.z, { r: R * 0.55, n: 16, speed: 10, up: 3.5, c: '#fff0d0' }));
      dust(fx, s.x, s.z, { r: R * 0.5, n: 16, sp: 6 });
      later(400, () => { bang(fx, s.x, y + 1.4, s.z, { c: '#ff6a1a', size: 3.2 }); fx.shakeCam(0.8); });
      return true;
    }
    // ---------------- Magier
    case 'm_frostnova':   // Eiskristalle schießen ringförmig nach außen
      for (let ring = 0; ring < 3; ring++) later(ring * 90, () => spikes(fx, s.x, s.z, { n: Math.round((8 + ring * 4) * fx.q) + 3, r0: 1 + ring * 1.2, r1: 1.6 + ring * 1.2, c: '#bff0ff', h: 1.8 - ring * 0.3, ice: true, life: 1.3 }));
      fx.rune(s.x, s.z, '#bfefff', (def.radius || 4) * 1.1, 1.3);
      rise(fx, s.x, y + 0.3, s.z, TEX.snow(), { n: 16, r: def.radius || 4, size: 0.55, vy: 1.2, life: 1.4, normal: false, c: '#e0f8ff', spin: 3 });
      fx.burst(s.x, y + 0.4, s.z, '#e8fbff', 30, 7, 0.7, 0.8, 0.4);
      fx.flash(s.x, y + 1, s.z, '#8fe8ff', 5);
      return true;
    case 'm_manaschild':   // violette Kugel mit kreisenden Runen
      dome(fx, src, { r: 1.5, c: '#9a8cff', life: 1.6, hex: false });
      orbit(fx, src, TEX.star4(), { n: 5, r: 1.2, y: 1.1, c: '#c8b8ff', life: 1.6, size: 0.55, speed: 3 });
      fx.rune(s.x, s.z, '#9a8cff', 2.2, 1.6);
      return true;
    case 'm_meteor': return false;   // eigener Bodeneffekt (Feuerball vom Himmel)
    // ---------------- Waldläufer
    case 'w_gezielt':   // Fadenkreuz auf dem Ziel
      if (dst) icon(fx, dst, TEX.crosshair(), { c: '#ffb020', size: 1.6, life: 0.9 });
      return true;
    case 'w_gift': return true;   // Wirkung beim Einschlag
    case 'w_salto':   // Windbögen und Federn
      for (let k = 0; k < 3; k++) arc(fx, s.x, y + 0.8 + k * 0.3, s.z, { yaw: k * 2, tilt: 1.2, r: 1.6, c: '#9fe0ff', th: 3.2, life: 0.4, delay: k * 50 });
      feathers(fx, s.x, y, s.z, { n: 8, r: 1, c: '#e8f8ff' });
      fx.burst(s.x, y + 0.2, s.z, '#e8e0d0', 14, 4, 0.6, 0.4, 0.3);
      return true;
    case 'w_adlerauge':   // goldenes Auge über dem Kopf, Fadenkreuz-Ring zieht sich zusammen
      icon(fx, src, TEX.eye(), { size: 1.1, life: 1.5 });
      { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat('#ffd45a', { map: TEX.crosshair() })); m.rotation.x = -Math.PI / 2; add(fx, m, 0.8, (k) => { m.position.set(src.rx, (src.ry || 0) + 0.1, src.rz); m.scale.setScalar(3.4 - k * 2.4); m.rotation.z = k * 2; m.material.opacity = 1 - k * 0.8; }); }
      rise(fx, s.x, y, s.z, TEX.star4(), { n: 10, r: 1, size: 0.3, vy: 2.5, normal: false, c: '#fff0a0' });
      return true;
    // ---------------- Priester
    case 'p_heilung':   // grüne Lichtsäule, Blätter und Pluszeichen
      beam(fx, t.x, t.z, { c: '#7dff9a', w: 0.9, life: 0.9 });
      rise(fx, t.x, t.y + 0.3, t.z, TEX.plus(), { n: 7, r: 0.8, size: 0.45, vy: 2.2 });
      rise(fx, t.x, t.y + 0.3, t.z, TEX.leaf(), { n: 8, r: 1, size: 0.4, vy: 1.6, spin: 4, spread: 0.8 });
      return true;
    case 'p_licht':   // heiliger Strahl vom Himmel auf das Ziel
      if (!dst) return true;
      later(120, () => {
        beam(fx, t.x, t.z, { c: '#ffd860', w: 1.4, life: 0.9 });
        fx.particle({ map: TEX.cross(), x: t.x, y: th + 0.3, z: t.z, s: 1.5, s1: 4, life: 0.35 });
        fx.sparks(t.x, th, t.z, '#fff6c0', 20, 8);
        feathers(fx, t.x, t.y, t.z, { n: 6, r: 1 });
      });
      return true;
    case 'p_segen':   // goldene Flügel an allen Verbündeten
      for (const a of alliesNear(fx, src)) {
        wings(fx, a, { c: '#ffe07a', life: 1.8, size: 2.2 });
        const p = pos(a);
        rise(fx, p.x, p.y, p.z, TEX.star4(), { n: 8, r: 0.9, size: 0.35, vy: 2.4, normal: false, c: '#fff0a0' });
      }
      feathers(fx, s.x, y, s.z, { n: 14, r: 3, c: '#fff6c0' });
      fx.rune(s.x, s.z, '#ffe07a', 3, 1.6);
      return true;
    case 'p_heilkreis': {   // großer grüner Zauberkreis mit Blütenregen
      const R = def.radius || 8;
      fx.rune(s.x, s.z, '#9affb8', R, 1.6);
      fx.rune(s.x, s.z, '#ffffff', R * 0.55, 1.4);
      rise(fx, s.x, y + 0.2, s.z, TEX.petal(), { n: 30, r: R, size: 0.4, vy: 1.4, life: 1.8, spin: 4 });
      rise(fx, s.x, y + 0.2, s.z, TEX.plus(), { n: 12, r: R * 0.8, size: 0.4, vy: 2.2, life: 1.3 });
      for (const a of alliesNear(fx, src, R)) beam(fx, a.rx, a.rz, { c: '#9affb8', w: 0.6, life: 0.8 });
      return true;
    }
    case 'p_wiederbeleben':   // gewaltige Lichtsäule, Engelsflügel, Federregen
      if (!dst) return true;
      beam(fx, t.x, t.z, { c: '#fff6c0', w: 1.8, life: 1.8 });
      wings(fx, dst, { c: '#ffffff', life: 2.2, size: 2.8 });
      feathers(fx, t.x, t.y, t.z, { n: 20, r: 2 });
      fx.spiral(t.x, t.y, t.z, '#ffffff', 50, 1.6, 6);
      fx.screenFlash('#fffbe0', 0.35, 400);
      return true;
  }
  return false;
}

// Einschlag von Geschossen je Fertigkeit
export function skillHit(fx, def, src, dst) {
  if (!dst) return;
  const t = pos(dst), th = t.y + Math.min(1.3, headOf(dst) * 0.45);
  switch (def.id) {
    case 'v_stein':
      fx.debris(t.x, th, t.z, 10, 4);
      fx.burst(t.x, th, t.z, '#b9b2a6', 12, 3, 0.6, 0.4);
      fx.particle({ map: TEX.star4(), x: t.x, y: th, z: t.z, s: 0.8, s1: 2, life: 0.18, tint: '#ffffff' });
      break;
    case 'm_feuerball':   // Feuerexplosion: Flammen, Rauch, Funken
      rise(fx, t.x, t.y, t.z, TEX.flame(), { n: 22, r: 1.2, size: 2, vy: 3.5, life: 0.8, normal: false, c: '#ffb060', delay: 12 });
      fx.ring(t.x, t.z, '#ff8a2a', 0.3, 3, 0.45);
      rise(fx, t.x, t.y + 0.8, t.z, TEX.smoke(), { n: 8, r: 0.8, size: 1.6, vy: 1.4, life: 1.3, delay: 40 });
      fx.burst(t.x, th, t.z, '#ff8a2a', 26, 6, 0.9, 0.6);
      fx.flash(t.x, th, t.z, '#ff8a2a', 5, 0.3);
      fx.scorch(t.x, t.z, 1.6, '#2a1008', 2.5);
      break;
    case 'w_gezielt':   // goldener Durchschuss
      fx.particle({ map: TEX.star4(), x: t.x, y: th, z: t.z, s: 1, s1: 3.2, life: 0.25, tint: '#ffe066' });
      fx.sparks(t.x, th, t.z, '#ffe066', 18, 8);
      { const d = V(t.x - src.rx, 0, t.z - src.rz).normalize(); bolt(fx, V(t.x, th, t.z), V(t.x + d.x * 4, th, t.z + d.z * 4), { c: '#ffd45a', w: 0.05, flicks: 1, life: 0.3 }); }
      break;
    case 'w_gift':   // Giftblasen und grüne Wolke
      rise(fx, t.x, t.y + 0.4, t.z, TEX.bubble(), { n: 12, r: 0.8, size: 0.45, vy: 1.2, life: 1.4, delay: 50 });
      fx.burst(t.x, th, t.z, '#8fe35a', 18, 3, 0.9, 0.7, 0.4);
      break;
    case 'p_licht': break;   // schon beim Wirken (Strahl vom Himmel)
    default:
      fx.burst(t.x, th, t.z, def.icon?.c || '#ffffff', 14, 4, 0.6, 0.4);
  }
}

// Kettenblitz: echte Blitze statt Kugel
export function chainBolt(fx, a, b) {
  bolt(fx, V(a.rx, (a.ry || 0) + 1.2, a.rz), V(b.rx, (b.ry || 0) + 1.1, b.rz), { c: '#fff06a', w: 0.1, flicks: 4 });
  fx.flash(b.rx, (b.ry || 0) + 1.1, b.rz, '#fff06a', 3.5, 0.3);
  fx.particle({ map: TEX.star4(), x: b.rx, y: (b.ry || 0) + 1.1, z: b.rz, s: 1, s1: 3, life: 0.3, tint: '#fff6a0' });
  fx.sparks(b.rx, (b.ry || 0) + 1.1, b.rz, '#fff6a0', 14, 7);
}
