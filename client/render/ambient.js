// Lebendige Oberwelt: Tageszeit (Licht, Himmel, Sonnenstand), Wetter je Gegend (Regen, Nebel, Wind, Schnee),
// Glühwürmchen und eine kleine Laterne um die eigene Figur bei Nacht.
// Uhr und Wetter kommen aus shared/worldtime.js – alle Spieler sehen dieselbe Tageszeit und dasselbe Wetter.
import * as THREE from 'three';
import { dayTime, daylight, weatherAt, weatherRegion, WEATHER, clockText } from '../../shared/worldtime.js';
import { zoneAt, zoneWeights, REGIONS } from '../../shared/maps.js';
import { glowTex, SEE } from './world.js';
import { AIR } from './biomes.js';

const C = (h) => new THREE.Color(h);
const DAY = { bg: C('#bfe2f2'), fog: C('#e2eedc'), hemi: C('#fff8e6'), ground: C('#a6b27a'), hi: 2.05, sun: C('#fff2d4'), si: 2.5 };
const DUSK = { bg: C('#f0ae88'), fog: C('#eec0a0'), hemi: C('#ffd2b0'), ground: C('#8a7466'), hi: 1.55, sun: C('#ff9454'), si: 1.75 };
const NIGHT = { bg: C('#0b1230'), fog: C('#273759'), hemi: C('#a2bcff'), ground: C('#58628c'), hi: 1.14, sun: C('#a8c5ff'), si: 0.74 };
const GREY = C('#7f8b96'), FOGDAY = C('#c4ccd4'), FOGNIGHT = C('#687fa7'), SNOWFOG = C('#eef4ff');
const tmp = C('#000000'), tmp2 = C('#000000');
const mixInto = (out, a, b, t) => out.copy(a).lerp(b, t);

export function setFogRange(fog, q, d, night, { regen, nebel, schnee }) {
  // Three.js misst die Tiefe ab der Kamera. Der Nebel darf erst hinter
  // der Figur beginnen, auch beim Herauszoomen und beim Wetterwechsel.
  const near = Math.max(d + 6, (q === 'hoch' ? 82 : q === 'mittel' ? 61 : 45) - night * 15);
  const far = (q === 'hoch' ? 200 : q === 'mittel' ? 150 : 108) - night * 25;
  const clear = 1 - regen - schnee - nebel;
  fog.near = near * clear + (d + 4) * (regen + schnee) + (d + 1) * nebel;
  fog.far = far * clear + (d + 60) * regen + (d + 54) * schnee + (d + 38) * nebel;
}

export class Ambient {
  constructor(game, world) {
    this.g = game;
    this.s3d = game.s3d;
    this.world = world;
    this.w = { regen: 0, nebel: 0, wind: 0, schnee: 0 };
    this.night = 0;
    const group = world.group;
    // Laterne: warmes Licht um die eigene Figur, nur nachts an (feste Lichtzahl, kein Umschalten der Shader)
    this.lamp = new THREE.PointLight('#ffcf8a', 0, 17, 1.4);
    group.add(this.lamp);
    const q = this.s3d.q === 'niedrig' ? 0.45 : this.s3d.q === 'mittel' ? 0.75 : 1;
    // Regen: kurze Striche, die schräg fallen
    const NR = Math.round(1300 * q);
    this.rainPos = new Float32Array(NR * 6);
    this.rain = [];
    for (let i = 0; i < NR; i++) this.rain.push({ x: (Math.random() - 0.5) * 50, y: Math.random() * 18, z: (Math.random() - 0.5) * 50, v: 18 + Math.random() * 6 });
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMesh = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, depthWrite: false }));
    this.rainMesh.frustumCulled = false;
    group.add(this.rainMesh);
    // Schnee und Blätter (Wind): weiche Punkte
    const flakes = (n, col, size) => {
      const pos = new Float32Array(n * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mesh = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: glowTex(col), color: col, transparent: true, opacity: 0, depthWrite: false }));
      mesh.frustumCulled = false;
      group.add(mesh);
      const data = [];
      for (let i = 0; i < n; i++) data.push({ x: (Math.random() - 0.5) * 50, y: Math.random() * 14, z: (Math.random() - 0.5) * 50, s: Math.random() * 6.28 });
      return { mesh, pos, data };
    };
    this.snow = flakes(Math.round(1000 * q), '#ffffff', 0.6);
    this.leaves = flakes(Math.round(180 * q), '#e8d890', 0.55);
    this.flies = flakes(Math.round(90 * q), '#d8ff7a', 0.34);
    this.flies.mesh.material.blending = THREE.AdditiveBlending;
    this.lastHud = 0;
    this.air = { sky: C('#bfe2f2'), fog: C('#e2eedc'), sunC: C('#fff2d4'), haze: 0, hemi: 1, sun: 1, sat: 1, see: 3, tint: new THREE.Vector3(1, 1, 1), w: {} };
  }

  // Luft der Region: am Übergang mischen sich beide Stimmungen, dazu folgt sie der Figur etwas verzögert
  breathe(dt, x, z) {
    const w = zoneWeights(x, z), A = this.air, k = this.airOn ? Math.min(1, dt * 1.6) : 1, sum = (f) => { let v = 0; for (const r of REGIONS) v += w[r] * f(AIR[r]); return v; };
    this.airOn = true;
    for (const c of ['sky', 'fog', 'sunC']) for (const q of ['r', 'g', 'b']) A[c][q] += (sum((a) => a[c][q]) - A[c][q]) * k;
    for (const q of ['haze', 'hemi', 'sun', 'sat', 'see']) A[q] += (sum((a) => a[q]) - A[q]) * k;
    ['x', 'y', 'z'].forEach((q, i) => { A.tint[q] += (sum((a) => a.tint[i]) - A.tint[q]) * k; });
    for (const r of REGIONS) A.w[r] = (A.w[r] || 0) + (w[r] - (A.w[r] || 0)) * k;
  }

  update(dt, t, focus) {
    const now = this.g.serverNow(), F = this.fix;   // fix: feste Tageszeit und festes Wetter (Prolog)
    const tday = F ? F.t : dayTime(now), dl = daylight(tday);
    this.night = 1 - dl;
    const zone = F ? 'forest' : zoneAt(focus.x, focus.z);
    const region = weatherRegion(zone);
    const wNow = F ? F.w : this.g.forceWeather || weatherAt(region, now);
    this.weather = wNow;
    // Wetter weich ein- und ausblenden
    for (const k of Object.keys(this.w)) this.w[k] += ((wNow === k ? 1 : F?.wind && k === 'wind' ? F.wind * 0.6 : 0) - this.w[k]) * Math.min(1, dt * (F?.speed || 0.35));
    const { regen, nebel, wind, schnee } = this.w;

    const air = F ? null : this.air, land = air?.w || {};
    if (air) this.breathe(dt, focus.x, focus.z);

    // ---- Licht und Himmel
    const s = this.s3d, sc = s.scene;
    const dusk = 4 * dl * (1 - dl) * 0.75;
    const lerpP = (key) => mixInto(tmp, NIGHT[key], DAY[key], dl).lerp(DUSK[key], dusk);
    const day = dl * (1 - dusk * 0.5);   // nachts bleibt nur ein Hauch der Regionsfarbe
    const own = (out, key, c) => { lerpP(key); return air ? out.copy(tmp).lerp(tmp2.copy(c).multiplyScalar(0.18 + 0.82 * dl), 0.25 + 0.7 * day) : out.copy(tmp); };
    own(sc.background, 'bg', air?.sky).lerp(GREY, regen * 0.45).lerp(SNOWFOG, schnee * 0.35);
    own(sc.fog.color, 'fog', air?.fog);
    const mist = mixInto(tmp2, FOGNIGHT, FOGDAY, dl);
    sc.fog.color.lerp(GREY, regen * 0.5).lerp(mist, nebel * 0.8).lerp(SNOWFOG, schnee * 0.45);
    setFogRange(sc.fog, this.world.q || s.q, s.dist, this.night, air ? { ...this.w, nebel: Math.max(nebel, Math.min(air.haze, 1 - regen - schnee)) } : this.w);
    s.hemi.color.copy(lerpP('hemi'));
    s.hemi.groundColor.copy(lerpP('ground'));
    s.hemi.intensity = (NIGHT.hi + (DAY.hi - NIGHT.hi) * dl + (DUSK.hi - DAY.hi) * dusk * dl) * (1 - regen * 0.28 - nebel * 0.10) + schnee * 0.25;
    s.sun.color.copy(lerpP('sun'));
    s.sun.intensity = (NIGHT.si + (DAY.si - NIGHT.si) * dl) * (1 - regen * 0.55 - nebel * 0.35 - schnee * 0.2);
    if (air) {
      s.sun.color.lerp(air.sunC, 0.7 * day);
      s.hemi.intensity *= 1 + (air.hemi - 1) * (0.25 + 0.75 * dl); s.sun.intensity *= 1 + (air.sun - 1) * (0.25 + 0.75 * dl);
      SEE.uSeeR.value = air.see;
      if (s.gradeMat) { s.gradeMat.uniforms.uSat.value = 1 + (air.sat - 1) * (0.4 + 0.6 * dl); s.gradeMat.uniforms.uTint.value.set(1, 1, 1).lerp(air.tint, 0.4 + 0.6 * dl); }
    }
    if (s.gradeMat) s.gradeMat.uniforms.uDark.value = this.night * 0.5 + regen * 0.12;
    // Sonne (tagsüber) und Mond (nachts) wandern über den Himmel: morgens lange Schatten nach Westen, abends nach Osten
    const arc = dl > 0.5 ? (tday - 0.2) / 0.62 : ((tday + 0.38) % 1) / 0.62;
    const a = Math.max(0, Math.min(1, arc)) * Math.PI;
    s.sunOffset.set(-22 + 30 * Math.cos(a), 14 + 26 * Math.sin(a), 16);

    // ---- Laterne und Lampen
    this.lamp.position.set(focus.x, focus.y + 4.2, focus.z);
    this.lamp.intensity = Math.max(0, this.night - 0.15) * 24;
    for (const gl of this.world.nightGlows || []) gl.material.opacity = gl.userData.base * (0.35 + this.night * 0.85);

    // ---- Wetter-Teilchen um die Kamera
    const fx = focus.x, fy = focus.y, fz = focus.z;
    const wx = 3 + wind * 6;   // Wind treibt Regen und Schnee schräg
    this.rainMesh.visible = regen > 0.02;
    if (this.rainMesh.visible) {
      this.rainMesh.material.opacity = regen * 0.7;
      const P = this.rainPos;
      this.rain.forEach((r, i) => {
        r.y -= r.v * dt; r.x += wx * 0.3 * dt;
        if (r.y < 0) { r.y = 16 + Math.random() * 4; r.x = (Math.random() - 0.5) * 50; r.z = (Math.random() - 0.5) * 50; }
        const x = fx + r.x, y = fy + r.y, z = fz + r.z;
        P[i * 6] = x; P[i * 6 + 1] = y; P[i * 6 + 2] = z;
        P[i * 6 + 3] = x - 0.12; P[i * 6 + 4] = y + 1.2; P[i * 6 + 5] = z;
      });
      this.rainMesh.geometry.attributes.position.needsUpdate = true;
    }
    this.moveFlakes(this.snow, Math.max(schnee, (land.frost || 0) * 0.45), dt, t, fx, fy, fz, (p) => { p.y -= dt * 1.9; p.x += (Math.sin(t * 0.8 + p.s) * 0.6 + wind * 2) * dt; p.z += Math.cos(t * 0.6 + p.s) * 0.3 * dt; }, 14);
    this.leaves.mesh.material.color.set('#e8d890').lerp(tmp.set('#ff7a2a'), land.autumn || 0).lerp(tmp.set('#ffb070'), (land.hills || 0) * 0.8);
    this.moveFlakes(this.leaves, Math.max(wind * (zone === 'moor' ? 0.3 : zone === 'frost' ? 0 : 1), (land.autumn || 0) * 0.9, (land.hills || 0) * 0.3), dt, t, fx, fy, fz, (p) => { p.x += (6 + Math.sin(t + p.s) * 2) * dt; p.y += Math.sin(t * 2 + p.s) * 0.8 * dt - 0.3 * dt; p.z += Math.cos(t * 1.3 + p.s) * dt; }, 10);
    const fliesOn = this.night * (zone === 'forest' || zone === 'meadow' || zone === 'moor' || zone === 'autumn' ? 1 : zone === 'frost' ? 0 : 0.3) * (1 - regen * 0.8);
    this.moveFlakes(this.flies, fliesOn, dt, t, fx, fy, fz, (p) => { p.x += Math.sin(t * 0.9 + p.s * 3) * 0.6 * dt; p.z += Math.cos(t * 0.7 + p.s * 2) * 0.6 * dt; p.y = 0.6 + Math.sin(t * 1.3 + p.s) * 0.8 + (p.s % 1.5); }, 5);
    if (this.flies.mesh.visible) this.flies.mesh.material.size = 0.3 + Math.sin(t * 6) * 0.06;

    // ---- Anzeige an der Karte und Geräusche (einmal pro Sekunde)
    if (t - this.lastHud > 1) {
      this.lastHud = t;
      this.g.sound.weather = wNow;
      if (this.g.sound.night !== (this.night > 0.6)) { this.g.sound.night = this.night > 0.6; this.g.sound.startMusic(5); }
      const W = WEATHER[wNow];
      const icon = wNow === 'klar' ? (this.night > 0.5 ? W.nightIcon : W.icon) : W.icon;
      this.g.hud.setClock?.(F ? (wNow === 'klar' ? '☀️ Morgen' : '🌧️ Sturmnacht') : `${icon} ${clockText(now)} · ${W.name}`);
    }
  }
  moveFlakes(F, on, dt, t, fx, fy, fz, step, top) {
    F.mesh.visible = on > 0.02;
    if (!F.mesh.visible) return;
    F.mesh.material.opacity = Math.min(1, on);
    F.data.forEach((p, i) => {
      step(p);
      if (p.y < 0) p.y = top;
      if (p.x > 25) p.x -= 50; if (p.x < -25) p.x += 50;
      if (p.z > 25) p.z -= 50; if (p.z < -25) p.z += 50;
      F.pos[i * 3] = fx + p.x; F.pos[i * 3 + 1] = fy + p.y; F.pos[i * 3 + 2] = fz + p.z;
    });
    F.mesh.geometry.attributes.position.needsUpdate = true;
  }
  // Grundzustand (Dungeons, Himmelsinseln): Wetter-Teilchen aus
  dispose() { SEE.uSeeR.value = 3; this.g.hud.setClock?.(''); this.g.sound.weather = null; this.g.sound.night = false; }
}
