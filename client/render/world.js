// Baut die 3D-Darstellung einer Karte: Boden, Wasser, Requisiten, Gras, Licht, Partikel.
import * as THREE from 'three';
import { mulberry32, fbm, valueNoise } from '../../shared/rng.js';
import { distToPaths, TOWN, LAKE, PATHS, WORLD, REGIONS, pavedAt, zoneAt, zoneWeights, seaAt, pondAt, PIER } from '../../shared/maps.js';
import { GRASS, GRASS_AMOUNT } from './biomes.js';
import { buildGround, buildSea, buildPonds, buildMist, buildPlants, dressLandmark, waterLight } from './land.js';
import * as P from './props.js';
import { STREETS } from '../../shared/town.js';
import { furnishTown, townLife } from './town.js';
import { buildTrials } from './trials.js';
import { buildSturmnacht } from './prolog.js';
import { buildTower, buildLevels, addBoxes } from './wege.js';
import { buildAir } from './sky.js';
import { buildLake } from './lake.js';
import { groundDetail, paintOverworldGround, paintDungeonFloor, wallTexture, stuccoTexture, tileTexture, glowTexture } from './textures.js';
import { makeAvatar, avatarsReady, dequant } from './avatar.js';
import { makeCanvas } from './paint.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTLINE } from './toon.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const GATE_URL = new URL('../../assets/models/welt/windtor.glb', import.meta.url).href;
const FOUNTAIN_URL = new URL('../../assets/models/welt/brunnen.glb', import.meta.url).href;

let gradientMap = null;
export function toonGradient() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([90, 150, 210, 255]);
  gradientMap = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

function canvasTex(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

const glowCache = new Map();
export function glowTex(color) {
  if (!glowCache.has(color)) {
    const c = new THREE.Color(color);
    const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    const t = canvasTex(glowTexture(`rgba(${rgb},1)`, `rgba(${rgb},0)`));
    t.__shared = true;
    glowCache.set(color, t);
  }
  return glowCache.get(color);
}

const DOOR_COLOR = { cave: '#8fffb0', crypt: '#c08cff', temple: '#5ff0ff', ice: '#bfe8ff' };
// Siegelwand: senkrechte Lichtfäden mit Runenband, läuft seitlich durch (Textur wird verschoben)
function doorTexture(col) {
  const c = makeCanvas(256, 128), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0.55)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 18; k++) {
    const x = (k * 14.2 + (k % 3) * 5) % 256, w = 1 + (k % 4);
    const lg = g.createLinearGradient(0, 0, 0, 128);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.8)'); lg.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = lg; g.fillRect(x, 0, w, 128);
  }
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.font = 'bold 22px serif';
  const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ';
  for (let k = 0; k < 8; k++) g.fillText(runes[k % runes.length], 8 + k * 32, 78);
  return c;
}
function sigilTexture(col) {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = '#ffffff'; g.shadowColor = col; g.shadowBlur = 14;
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 110, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 88, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 4; g.beginPath();
  for (let k = 0; k <= 5; k++) { const a = (k * 2 * Math.PI * 2) / 5 - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 86, Math.sin(a) * 86); }
  g.stroke();
  g.font = 'bold 20px serif'; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const runes = 'ᛟᛞᛒᛖᛗᛚᛜᛝ';
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.fillText(runes[k], Math.cos(a) * 99, Math.sin(a) * 99); }
  return c;
}
export function glowSprite(color, size, opacity = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1);
  return s;
}

function grassTexture([low, mid, tip, light, wide]) {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const r = mulberry32(3);
  // weiche, breite Halme mit hellen Spitzen (gemalter Wiesen-Look statt dunkler Stacheln)
  for (let k = 0; k < 12; k++) {
    const x = 6 + r() * 52, top = 6 + r() * 20;
    const g = ctx.createLinearGradient(0, 64, 0, top);
    g.addColorStop(0, low);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, k % 4 === 0 ? light : tip);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - wide, 64);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 10, 34, x + (r() - 0.5) * 18, top);
    ctx.quadraticCurveTo(x + wide * 0.75, 40, x + wide, 64);
    ctx.fill();
  }
  return c;
}
function flowerTexture(col) {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#4a8a3a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(32, 64); ctx.quadraticCurveTo(30, 44, 32, 26); ctx.stroke();
  ctx.fillStyle = '#5aa83a';
  ctx.beginPath(); ctx.ellipse(24, 48, 7, 3, -0.6, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(32 + Math.cos(a) * 8, 22 + Math.sin(a) * 8, 7, 4.5, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffcf3a';
  ctx.beginPath(); ctx.arc(32, 22, 5, 0, Math.PI * 2); ctx.fill();
  return c;
}

// gekreuzte Billboards für Gras/Blumen
function crossQuad(w, h) {
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const b = a.clone();
  b.rotateY(Math.PI / 2);
  const g = new THREE.BufferGeometry();
  const pa = a.attributes.position.array, pb = b.attributes.position.array;
  const ua = a.attributes.uv.array, ub = b.attributes.uv.array;
  const pos = new Float32Array(pa.length + pb.length); pos.set(pa); pos.set(pb, pa.length);
  const uv = new Float32Array(ua.length + ub.length); uv.set(ua); uv.set(ub, ua.length);
  const ia = Array.from(a.index.array), ib = Array.from(b.index.array).map((i) => i + 4);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex([...ia, ...ib]);
  g.computeVertexNormals();
  // Normalen nach oben für weiches Licht
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

function windMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = { value: 0 };
    m.userData.shader = sh;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
      float sway = sin(uTime * 1.8 + wp.x * 0.35 + wp.z * 0.27) * 0.12 * position.y;
      transformed.x += sway; transformed.z += sway * 0.6;`);
  };
  return m;
}

// Durchsicht: Objekte zwischen Kamera und Spieler werden gerastert ausgeblendet (RO/NosTale-artig).
export const SEE = { uFocus: { value: new THREE.Vector3() }, uSeeR: { value: 3.0 } };
function seeThrough(m, hull = false) {
  if (m.userData.see || m.userData.shader) return;
  m.userData.see = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uFocus = SEE.uFocus;
    sh.uniforms.uSeeR = SEE.uSeeR;
    sh.vertexShader = 'varying vec3 vSeeW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 seeP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        seeP = instanceMatrix * seeP;
      #endif
      vSeeW = (modelMatrix * seeP).xyz;`);
    sh.fragmentShader = 'uniform vec3 uFocus; uniform float uSeeR; varying vec3 vSeeW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {
        vec3 toP = uFocus - cameraPosition; float L = length(toP); vec3 dir = toP / L;
        vec3 rel = vSeeW - cameraPosition; float t = dot(rel, dir);
        if (t < L ${hull ? '+ 4.0' : '- 1.2'} && vSeeW.y > uFocus.y - ${hull ? '1.3' : '0.9'}) {
          float d = length(rel - dir * t);
          float r = uSeeR * clamp(t / L, 0.45, 1.0);
          float k = d / r;
          float bayer = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2.0, 4.0) / 4.0;
          ${hull ? 'if (k < 1.15) discard;' : 'if (k < 0.8 || (k < 1.0 && bayer > (k - 0.8) / 0.2)) discard;'}   // sauberes Loch, nur der Rand gerastert (Umriss ganz weg)
        }
      }`);
  };
  const prevKey = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey : null;
  m.customProgramCacheKey = () => 'see' + (m.vertexColors ? 1 : 0) + (m.map ? 1 : 0) + (prevKey ? prevKey.call(m) : '');
  m.needsUpdate = true;
}

// Umrisse für die Welt (wie bei Figuren und Monstern): Rückseite, entlang weicher Normalen nach außen geschoben
const olMats = new Map();
function worldOutlineMat(w) {
  let m = olMats.get(w);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(normal) * ${w.toFixed(3)};`);
    };
    m.customProgramCacheKey = () => 'wol' + w;
    olMats.set(w, m);
    seeThrough(m, true);
  }
  return m;
}
const olGeos = new WeakMap();
function outlineGeo(g) {
  let o = olGeos.get(g);
  if (!o) {
    o = new THREE.BufferGeometry();
    o.setAttribute('position', g.attributes.position.clone());
    if (g.index) o.setIndex(g.index.clone());
    o = mergeVertices(o, 1e-3);
    o.computeVertexNormals();
    olGeos.set(g, o);
  }
  return o;
}
function addOutlines(root) {
  const list = [];
  root.traverse((o) => {
    if (!(o.isMesh || o.isInstancedMesh) || o.userData.noSee || o.userData.noOutline || o.userData.isOutline) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || m.alphaTest > 0 || m.isShaderMaterial || m.isMeshBasicMaterial || m.userData.shader) return;
    list.push(o);
  });
  for (const o of list) {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere.radius;
    const w = o.userData.olw ?? (r > 4 ? 0.07 : r > 1.5 ? 0.045 : 0.03);
    const og = outlineGeo(o.geometry);
    let ol;
    if (o.isInstancedMesh) {
      ol = new THREE.InstancedMesh(og, worldOutlineMat(w), o.count);
      ol.instanceMatrix = o.instanceMatrix;
      ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale);
      o.parent.add(ol);
    } else {
      ol = new THREE.Mesh(og, worldOutlineMat(w));
      o.add(ol);
    }
    ol.userData.isOutline = true;
    ol.frustumCulled = o.frustumCulled;
  }
}

export class WorldView {
  constructor(s3d, map) {
    this.s3d = s3d;
    this.map = map;
    this.group = new THREE.Group();
    s3d.scene.add(this.group);
    this.animated = [];
    this.windMats = [];
    this.lights = [];
    this.flames = [];
    this.propMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
    const h = map.groundAt || map.heightAt.bind(map);
    if (map.sky || map.theme==='overworld') {
      if(!map.sky) this.buildOverworld(h);
      buildAir(this);
    }
    else if (map.def.prolog) buildSturmnacht(this);
    else {
      // Boden und Wände so bauen, als stünden alle Siegeltore offen; die Tore selbst kommen als eigene Barrieren dazu
      const open = map.doorOpen;
      if (map.doors) map.doorOpen = new Set(map.doors.map((_, i) => i));
      this.buildDungeon();
      if(map.trial) buildTrials(this);
      if (map.doors) { map.doorOpen = open; this.buildDoors(); }
    }
    this.buildParticles();
    addOutlines(this.group);
    this.group.traverse((o) => {
      if (o.userData.isOutline) return;
      if (!(o.isMesh || o.isInstancedMesh) || o.userData.noSee) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.isMeshToonMaterial || m.isMeshLambertMaterial) seeThrough(m);
    });
  }

  heightAt(x, z) {
    return this.map.heightAt(x, z);
  }
  ground(x, z) { return (this.map.groundAt || this.map.heightAt)(x, z); }

  // Wasser im Brunnen: Becken- und Schalenflächen mit Wellen, Wasservorhänge von den Schalenrändern,
  // Strahlen aus den Fischmäulern, Schaumringe und Spritzer – alles animiert
  buildFountainWater(o) {
    const g = new THREE.Group(); g.position.copy(o); this.group.add(g);
    const T = { value: 0 };
    const surf = new THREE.ShaderMaterial({
      uniforms: { uTime: T, uR: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; uniform float uR; varying vec2 vP;
        void main(){
          float r = length(vP) / uR;
          // Ringwellen von der Mitte (fallendes Wasser) und von den Rändern, dazu Kreuzwellen
          float w = sin(r * 34.0 - uTime * 5.0) * 0.5 + sin((vP.x + vP.y) * 7.0 + uTime * 1.7) * 0.25 + sin((vP.x - vP.y) * 9.0 - uTime * 2.1) * 0.25;
          vec3 deep = vec3(.012, .31, .56), light = vec3(.13, .78, .76);
          vec3 c = mix(deep, light, smoothstep(.25, 1., r + w*.09));
          c += vec3(.33,.51,.49)*smoothstep(.62,.85,w);
          c += vec3(1.0) * smoothstep(0.72, 1.0, w) * 0.45;          // Lichtglanz auf den Wellenkämmen
          c += vec3(0.9, 1.0, 1.0) * smoothstep(0.9, 1.0, r) * 0.35; // heller Rand
          gl_FragColor = vec4(c, 0.88);
          #include <colorspace_fragment>
        }`,
    });
    const disc = (r, y, seg = 48, rot = 0) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, seg, rot), surf.clone()); m.material.uniforms.uTime = T; m.material.uniforms.uR = { value: r }; m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2; g.add(m); return m; };
    disc(2.93, 0.66, 8, Math.PI / 8);
    disc(1.47, 1.72);
    disc(0.86, 2.63);
    // Streifen-Textur für fallendes Wasser
    const cv = makeCanvas(64, 256), x = cv.getContext('2d');
    x.clearRect(0, 0, 64, 256);
    let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) { const u = rnd() * 64, w = 1 + rnd() * 3, a = 0.35 + rnd() * 0.6; const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.5, `rgba(220,245,255,${a * 0.6})`); gr.addColorStop(1, `rgba(255,255,255,${a})`); x.fillStyle = gr; x.fillRect(u, 0, w, 256); }
    const streak = new THREE.CanvasTexture(cv); streak.wrapS = streak.wrapT = THREE.RepeatWrapping;
    const fall = new THREE.ShaderMaterial({
      uniforms: { uTime: T, uMap: { value: streak }, uSpeed: { value: 1.6 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; uniform sampler2D uMap; uniform float uSpeed; varying vec2 vUv;
        void main(){
          vec4 t = texture2D(uMap, vec2(vUv.x * 6.0, vUv.y * 1.5 + uTime * uSpeed));
          vec4 t2 = texture2D(uMap, vec2(vUv.x * 9.0 + 0.37, vUv.y * 1.1 + uTime * uSpeed * 1.4));
          float a = max(t.a, t2.a * 0.8) * smoothstep(0.0, 0.12, vUv.y) * (0.55 + 0.45 * (1. - smoothstep(.7, 1., vUv.y)));
          gl_FragColor = vec4(mix(vec3(.035,.49,.79), vec3(.90,1.,1.), a*a), a * 0.64 + 0.13 * smoothstep(0.0, 0.1, vUv.y));
          #include <colorspace_fragment>
        }`,
    });
    const curtain = (r0, r1, y0, y1, speed) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, y0 - y1, 64, 1, true), fall.clone()); m.material.uniforms.uTime = T; m.material.uniforms.uSpeed = { value: speed }; m.position.y = (y0 + y1) / 2; m.renderOrder = 3; g.add(m); return m; };
    curtain(1.63, 1.9, 1.79, 0.67, 1.7);
    curtain(0.97, 1.08, 2.68, 1.73, 1.5);
    // Strahlen aus den vier Fischmäulern in hohem Bogen ins Becken
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, d = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      const p0 = d.clone().multiplyScalar(0.78).setY(0.94), p2 = d.clone().multiplyScalar(2.15).setY(0.66), p1 = d.clone().multiplyScalar(1.6).setY(1.35);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 20, 0.06, 8), fall.clone());
      tube.material.uniforms.uTime = T; tube.material.uniforms.uSpeed = { value: -2.2 }; tube.renderOrder = 3; g.add(tube);
    }
    // Schaumringe, wo das Wasser aufschlägt
    const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
    const foams = [];
    for (const [r, y] of [[1.9, 0.68], [1.08, 1.74]]) for (let k = 0; k < 2; k++) {
      const f = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r + 0.12, 64), foamMat.clone()); f.rotation.x = -Math.PI / 2; f.position.y = y + 0.01; f.renderOrder = 4; g.add(f); foams.push({ f, r, k });
    }
    // Spritzer: kleine Tropfen, die am Aufschlag hochspritzen
    const N = 90, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const drops = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#e8fbff', size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
    drops.renderOrder = 5; g.add(drops);
    const spawn = (i) => {
      const lower = Math.random() < 0.7, R = lower ? 1.9 : 1.08, Y = lower ? 0.68 : 1.74, a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * R; pos[i * 3 + 1] = Y; pos[i * 3 + 2] = Math.sin(a) * R;
      vel[i * 3] = Math.cos(a) * (0.3 + Math.random() * 0.8); vel[i * 3 + 1] = 1 + Math.random() * 1.6; vel[i * 3 + 2] = Math.sin(a) * (0.3 + Math.random() * 0.8);
      life[i] = 0.4 + Math.random() * 0.5;
    };
    for (let i = 0; i < N; i++) { spawn(i); life[i] = Math.random() * 0.8; }
    this.animated.push((dt, t) => {
      T.value = t;
      for (const { f, r, k } of foams) { const ph = ((t * 0.9 + k * 0.5) % 1); f.scale.setScalar(1 + ph * 0.12); f.material.opacity = 0.55 * (1 - ph); }
      for (let i = 0; i < N; i++) {
        life[i] -= dt;
        if (life[i] <= 0) { spawn(i); continue; }
        vel[i * 3 + 1] -= 9 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      pg.attributes.position.needsUpdate = true;
    });
  }

  // Viele gleiche Objekte (Bäume, Gras …) in 32-m-Kacheln aufteilen: so zeichnet die Grafikkarte nur,
  // was die Kamera (und die Schattenkamera) wirklich sieht, statt immer die ganze Karte.
  addInstanced(items, geo, opts = {}) {
    if (!items.length) return [];
    if (items.length < 40) return [this.addInstancedChunk(items, geo, opts, 0)];
    const tiles = new Map();
    items.forEach((o, i) => { const k = Math.floor(o.x / 32) * 1000 + Math.floor(o.z / 32); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push([o, i]); });
    return [...tiles.values()].map((list) => this.addInstancedChunk(list.map((e) => e[0]), geo, opts, list.map((e) => e[1])));
  }
  addInstancedChunk(items, geo, { mat = this.propMat, shadow = true, receive = true, yOff = 0, colorVar = 0 } = {}, idx = 0) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    items.forEach((o, j) => {
      const i = Array.isArray(idx) ? idx[j] : j;
      e.set(0, o.r ?? o.rot ?? 0, 0);
      q.setFromEuler(e);
      const sc = o.s || 1;
      s.set(sc, sc, sc);
      p.set(o.x, (this.map.theme === 'overworld' ? this.map.groundAt : this.map.heightAt)(o.x, o.z) + yOff + (o.y || 0), o.z);
      m.compose(p, q, s);
      mesh.setMatrixAt(j, m);
      if (colorVar) {
        const c = new THREE.Color().setHSL(0, 0, 1 - colorVar / 2 + ((i * 7919) % 100) / 100 * colorVar);
        mesh.setColorAt(j, c);
      }
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.group.add(mesh);
    return mesh;
  }

  // ---------------------------------------------------------------- Oberwelt
  buildOverworld(h) {
    const map = this.map;
    this.s3d.setMood('overworld');
    // Boden
    const groundTex = canvasTex(paintOverworldGround(map));
    const grain = this.groundGrain = canvasTex(groundDetail(), true);
    grain.colorSpace = THREE.NoColorSpace;
    const surface = new THREE.MeshLambertMaterial({ map: groundTex });
    surface.onBeforeCompile = shader => {
      shader.uniforms.grain = { value: grain };
      shader.fragmentShader = 'uniform sampler2D grain;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= .38 + texture2D(grain, vMapUv * 56.).r * 1.24;`);
    };
    buildGround(this, h, surface);
    waterLight(this);
    buildLake(this, map.water, h);
    buildSea(this, h);
    buildPonds(this, h);
    buildMist(this, h);

    // Requisiten nach Typ gruppieren
    const byType = {};
    for (const d of map.decor) if (!d.lm) (byType[d.t + (d.v ?? '')] ||= []).push(d);
    const geoFor = {
      tree: P.treeGeo, pine: P.pineGeo, blossom: P.blossomGeo, deadtree: P.deadTreeGeo, rock: P.rockGeo, bush: P.bushGeo,
      bigshroom: P.bigShroomGeo, reed: P.reedGeo, fence: P.fenceGeo, lamp: P.lampGeo, barrel: P.barrelGeo, crate: P.crateGeo,
      bench: P.benchGeo, anvil: P.anvilGeo, flowerbed: P.flowerbedGeo, stall: P.stallGeo, sign: P.signGeo, ruin: P.ruinGeo, pot: P.potGeo,
      glowshroom: null, crystal: null, bones: P.bonesGeo, coral: P.coralGeo, icespike: P.iceSpikeGeo, snowdrift: P.snowdriftGeo,
    };
    buildPlants(this, byType);
    for (const [key, items] of Object.entries(byType)) {
      const t = items[0].t, v = items[0].v ?? 0;
      if (geoFor[t]) this.addInstanced(items, geoFor[t](v), { shadow: !['bush', 'reed', 'flowerbed', 'fence', 'bones', 'snowdrift'].includes(t), colorVar: ['tree', 'pine', 'bush', 'blossom'].includes(t) ? 0.16 : 0 });
    }
    // Sehenswürdigkeiten mit leuchtenden und bewegten Teilen
    for (const d of map.decor.filter((o) => o.lm)) {
      const y0 = d.t === 'jetty' ? map.water.y + .05 : d.t === 'pier' ? PIER.y - 0.2 : h(d.x, d.z);
      const g = new THREE.Group();
      g.position.set(d.x, y0, d.z);
      g.rotation.y = d.rot || 0;
      const glow = (col, size, x, y, z, op = 0.8, flame = false) => { const sp = glowSprite(col, size, op); sp.position.set(x, y, z); g.add(sp); if (flame) this.flames.push(sp); return sp; };
      const geo = dressLandmark(this, d, g, glow) || P.landmarkGeo(d.t);
      if (geo) { const m = new THREE.Mesh(geo, this.propMat); m.castShadow = m.receiveShadow = true; g.add(m); }
      if (d.t === 'crystalSpire') {
        const cm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a8ac8', emissiveIntensity: 0.9 });
        const m = new THREE.Mesh(P.crystalSpireGeo(), cm); m.castShadow = true; g.add(m);
        glow('#8fe8ff', 9, 0, 4, 0, 0.55); glow('#c8a0ff', 5, 2, 2, 1, 0.5);
      } else if (d.t === 'stoneCircle') {
        // schwebender Runenstein über dem Altar
        const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshLambertMaterial({ color: '#9fe8ff', emissive: '#3ab8ff', emissiveIntensity: 1 }));
        g.add(rune); glow('#8fe8ff', 4, 0, 2.6, 0, 0.7);
        this.animated.push((dt, t) => { rune.position.y = 2.4 + Math.sin(t * 1.4) * 0.3; rune.rotation.y += dt; });
      } else if (d.t === 'giantTree') {
        for (let k = 0; k < 6; k++) { const a = k * 1.05; glow('#ffb8d8', 1.6, Math.cos(a) * 4, 11 + (k % 3), Math.sin(a) * 4, 0.6); }
      } else if (d.t === 'mushgrove') {
        glow('#ff8ad0', 6, 0, 5, 0, 0.45); glow('#c8a0ff', 3.5, -3.5, 3.2, 2.5, 0.5);
      } else if (d.t === 'goblinCamp') {
        glow('#ff9a3a', 3.2, 0, 0.8, 0, 0.9, true); glow('#ffdd6a', 1.6, 0, 1.2, 0, 0.9, true);
      } else if (d.t === 'ruinedTower') {
        glow('#c08cff', 7, 0, 6, 0, 0.6);
        const stones = [];
        for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + (k % 3) * 0.2, 0), this.propMat); st.castShadow = true; g.add(st); stones.push({ st, a: k * 1.05, r: 2 + (k % 2), y: 9.5 + (k % 3) * 0.8 }); }
        this.animated.push((dt, t) => { for (const o of stones) { const a = o.a + t * 0.3; o.st.position.set(Math.cos(a) * o.r, o.y + Math.sin(t + o.a) * 0.4, Math.sin(a) * o.r); o.st.rotation.x += dt * 0.5; } });
      } else if (d.t === 'witchHut') {
        glow('#7dff6a', 2.6, 3.6, 1.2, -1.6, 0.9, true);
        glow('#ffd86a', 1.4, 0, 4, 1.7, 0.7);
      } else if (d.t === 'shrine') {
        for (const s of [-1, 1]) glow('#ffd86a', 1.6, s * 2.4, 1.45, 0.2, 0.85, true);
      } else if (d.t === 'jetty') {
        glow('#ffe9a0', 1.8, 1, 2.5, 6.8, 0.8);
      } else if (d.t === 'airship') {
        glow('#ffcf8a', 2, -5.5, 2.2, 0, 0.4);
      }
      g.traverse((o) => { if (o.isMesh) o.userData.landmark = true; });
      this.group.add(g);
    }
    // Kristalle (leuchtend)
    const crystals = map.decor.filter((d) => d.t === 'crystal');
    if (crystals.length) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#9fe8ff', emissive: '#2a8ab0', emissiveIntensity: 0.9 });
      this.addInstanced(crystals, P.crystalClusterGeo(), { mat });
      for (const c of crystals.filter((_, i) => i % 2 === 0)) { const g = glowSprite('#7fd8ff', 2.4, 0.5); g.position.set(c.x, h(c.x, c.z) + 1, c.z); this.group.add(g); }
    }
    const glows = map.decor.filter((d) => d.t === 'glowshroom');
    if (glows.length) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5fd8ff', emissiveIntensity: 0.6 });
      this.addInstanced(glows, P.bigShroomGeo(1), { mat, yOff: 0 });
    }
    // Laternen-Leuchten
    for (const l of map.decor.filter((d) => d.t === 'lamp')) {
      const g = glowSprite('#ffe9a0', 2.2, 0.75);
      g.position.set(l.x, h(l.x, l.z) + 2.75, l.z);
      g.userData.base = 0.75;
      (this.nightGlows ||= []).push(g);   // nachts heller (Ambient)
      this.group.add(g);
    }
    // Häuser (Ghibli: Putz, Terrakotta, Ranken) + Rauch, Türlaternen, Wimpel und Wäscheleinen
    this.buildTown(h);
    // Brunnen
    for (const f of map.decor.filter((d) => d.t === 'fountain')) {
      // Steinbrunnen aus Blender (tools/blender/fountain.py); bis er geladen ist, der einfache Ersatz
      const m = new THREE.Mesh(P.fountainGeo(), this.propMat);
      m.position.set(f.x, h(f.x, f.z), f.z);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      this.fountain = { x: f.x, z: f.z, y: h(f.x, f.z) };
      new GLTFLoader().loadAsync(FOUNTAIN_URL).then((g) => {
        let geo = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh && !geo) geo = dequant(o.geometry.clone()).applyMatrix4(o.matrixWorld); });
        if (!geo || !m.parent) return;
        for (const c of [...m.children]) m.remove(c);   // alte Umrisslinie weg, sie gehört zur Ersatzform
        m.geometry = geo; m.material = this.fountainMat || (this.fountainMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() }));
        m.add(new THREE.Mesh(geo, worldOutlineMat(0.022)));
        this.buildFountainWater(m.position);
      }).catch((e) => console.warn('Brunnen', e));
    }
    // Windmühle
    for (const wm of map.decor.filter((d) => d.t === 'windmill')) {
      const body = new THREE.Mesh(P.windmillBodyGeo(), this.propMat);
      body.position.set(wm.x, h(wm.x, wm.z), wm.z);
      body.rotation.y = -0.4;
      body.castShadow = true;
      this.group.add(body);
      const blades = new THREE.Mesh(P.windmillBladesGeo(), this.propMat);
      blades.castShadow = true;
      const piv = new THREE.Group();
      piv.position.set(wm.x + Math.sin(-0.4) * 2.3, h(wm.x, wm.z) + 5.6, wm.z + Math.cos(-0.4) * 2.3);
      piv.rotation.y = -0.4;
      piv.add(blades);
      this.group.add(piv);
      this.animated.push((dt) => { blades.rotation.z += dt * 0.7; });
    }
    // Dungeon-Eingänge
    for (const c of map.decor.filter((d) => d.t === 'cave')) {
      const m = new THREE.Mesh(P.caveEntranceGeo(), this.propMat);
      m.position.set(c.x, h(c.x, c.z), c.z);
      m.castShadow = true;
      this.group.add(m);
      const dark = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0a0610' }));
      dark.position.set(c.x, h(c.x, c.z) + 0.1, c.z - 0.6);
      this.group.add(dark);
    }
    for (const c of map.decor.filter((d) => d.t === 'cryptgate')) {
      const m = new THREE.Mesh(P.cryptGateGeo(), this.propMat);
      m.position.set(c.x, h(c.x, c.z), c.z);
      m.castShadow = true;
      this.group.add(m);
      for (const s of [-1, 1]) { const g = glowSprite('#c08cff', 2.4, 0.8); g.position.set(c.x + s * 3.6, h(c.x, c.z) + 8.6, c.z); this.group.add(g); this.flames.push(g); }
    }
    for (const c of map.decor.filter((d) => d.t === 'templegate')) {
      const y = h(c.x, c.z);
      const m = new THREE.Mesh(P.templeGateGeo(), this.propMat);
      m.position.set(c.x, y, c.z);
      m.castShadow = true;
      this.group.add(m);
      // Wasserschimmer im Torbogen und leuchtende Perle im Giebel
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.6), new THREE.MeshBasicMaterial({ color: '#3fd8e8', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
      veil.position.set(c.x, y + 2.4, c.z - 0.45);
      this.group.add(veil);
      this.animated.push((dt, t) => { veil.material.opacity = 0.32 + Math.sin(t * 2.2) * 0.12; });
      const pearl = glowSprite('#7fffe0', 3, 0.85); pearl.position.set(c.x, y + 6.9, c.z + 0.5); this.group.add(pearl); this.flames.push(pearl);
    }
    for (const c of map.decor.filter((d) => d.t === 'frostgate')) {
      const y = h(c.x, c.z);
      const m = new THREE.Mesh(P.frostGateGeo(), this.propMat);
      m.position.set(c.x, y, c.z);
      m.castShadow = true;
      this.group.add(m);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.4), new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
      veil.position.set(c.x, y + 2.8, c.z - 0.45);
      this.group.add(veil);
      this.animated.push((dt, t) => { veil.material.opacity = 0.28 + Math.sin(t * 1.6) * 0.1; });
      for (const sx of [-1, 1]) { const g = glowSprite('#bfe8ff', 2.6, 0.85); g.position.set(c.x + sx * 4, y + 10.8, c.z); this.group.add(g); this.flames.push(g); }
    }

    // Gras & Blumen (nur Optik)
    const rnd = mulberry32(777);
    const grass = {}, flowers = [[], [], [], []];
    for (const k of REGIONS) grass[k] = [];
    for (let k = 0; k < 92000; k++) {
      const x = 6 + rnd() * (WORLD - 12), z = 6 + rnd() * (WORLD - 12), r = rnd(), r2 = rnd();
      if ((Math.abs(x - TOWN.x) < 32 && Math.abs(z - TOWN.z) < 32 && pavedAt(x, z)) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1) continue;
      if ((this.map.houses || []).some((hs) => Math.hypot(hs.x - x, hs.z - z) < Math.hypot(hs.w, hs.d) / 2 + 0.3)) continue;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 24 && r2 < 0.6) continue;
      if (distToPaths(x, z) < 2.2 || pondAt(x, z, 0.5)) continue;
      // Im Übergang mischen sich die Gräser beider Regionen
      const zw = zoneWeights(x, z); let q = rnd(), zone = 'meadow';
      for (const n of REGIONS) { if (q < zw[n]) { zone = n; break; } q -= zw[n]; }
      const [amount, size] = GRASS_AMOUNT[zone];
      if (r2 > amount || (zone === 'coast' && (seaAt(x, z) > -17 || valueNoise(x / 7, z / 7, 18) < 0.45))) continue;
      // Goldhain: hohes Korn auf zusammenhängenden Feldern
      const corn = zone === 'autumn' && valueNoise(x / 15, z / 15, 88) > 0.5;
      if (r < 0.82 || corn) grass[zone].push({ x, z, r: rnd() * 6.28, s: (corn ? 1.15 + rnd() * 0.5 : 0.6 + rnd() * 0.7) * size, y: -0.05 });
      else if (zone === 'meadow' || (zone === 'forest' && r > 0.94) || (zone === 'autumn' && r > 0.95)) flowers[zone === 'forest' ? 3 : zone === 'autumn' ? 1 : Math.floor(rnd() * 4)].push({ x, z, r: rnd() * 6.28, s: 0.5 + rnd() * 0.35, y: -0.03 });
    }
    // Blüteninseln an Feld- und Waldrändern, gelber Ginster im Gebirge,
    // blassviolette Blüten neben dem Schilf. Bei geringer Qualität mit dem Gras ausblendbar.
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * WORLD, z = rnd() * WORLD;
      const zone = zoneAt(x, z);
      if (zone === 'town' || zone === 'frost' || zone === 'coast' || (zone !== 'meadow' && i % 3) || !this.map.walkable(x, z) || distToPaths(x, z) < 3.1 || pondAt(x, z, 1)) continue;
      const color = { forest: 3, hills: 1, moor: 2 }[zone] ?? Math.floor(rnd() * 4);
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4, d = Math.sqrt(j) * .38;
        flowers[color].push({ x: x + d * Math.cos(a), z: z + d * Math.sin(a), r: a, s: .48 + rnd() * .48, y: -.022 });
      }
    }
    // Blumenfelder der Sonnenwiesen: weite Teppiche in einer Farbe
    for (let k = 0; k < 34000; k++) {
      const x = 8 + rnd() * 330, z = 190 + rnd() * 150, f = valueNoise(x / 12, z / 12, 301);
      if (f < 0.62 || rnd() > (f - 0.55) * 4 || zoneAt(x, z) !== 'meadow' || !this.map.walkable(x, z) || distToPaths(x, z) < 3 || Math.hypot(x - TOWN.x, z - TOWN.z) < 34) continue;
      flowers[Math.floor(valueNoise(x / 34, z / 34, 77) * 3.99)].push({ x, z, r: rnd() * 6.28, s: 0.75 + rnd() * 0.5, y: -0.03 });
    }
    // Kleine Gruppen entlang der Straßenränder, mit freier Fahrbahn.
    for (const path of PATHS) for (let j = 1; j < path.length; j++) {
      const [x0, z0] = path[j - 1], dx = path[j][0] - x0, dz = path[j][1] - z0;
      const len = Math.hypot(dx, dz);
      for (let k = 0; k < len; k += 2.2 + rnd() * 4) {
        const d = (rnd() < .5 ? -1 : 1) * (3.3 + rnd() * 1.3);
        const x = x0 + (dx * k - dz * d) / len, z = z0 + (dz * k + dx * d) / len;
        const zone = zoneAt(x, z);
        if (zone === 'town' || zone === 'frost' || zone === 'hills' || !this.map.walkable(x, z) || seaAt(x, z) > -14) continue;
        const color = { forest: 3, hills: 1, moor: 2 }[zone] ?? (rnd() < .5 ? 2 : 0);
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4, r = .34 * Math.sqrt(i);
          (i % 3 && zone !== 'coast' && zone !== 'moor' ? flowers[color] : grass[zone]).push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r: a, s: .59 + rnd() * .52, y: -.022 });
        }
      }
    }
    this.grassMeshes = [];
    for (const k of REGIONS) {
      const gm = windMaterial(canvasTex(grassTexture(GRASS[k])));
      this.windMats.push(gm);
      this.grassMeshes.push(...this.addInstanced(grass[k], crossQuad(0.9, 0.7), { mat: gm, shadow: false, colorVar: 0.35 }));
    }
    ['#ffffff', '#ffe066', '#ff9ac0', '#c8a0ff'].forEach((col, i) => {
      const fm = windMaterial(canvasTex(flowerTexture(col)));
      this.windMats.push(fm);
      this.grassMeshes.push(...this.addInstanced(flowers[i], crossQuad(.81, .78), { mat: fm, shadow: false }));
    });
  }

  // ---------------------------------------------------------------- Stadt-Leben
  // Stadtpflaster: scharfe Kopfstein-Kachel über Platz und Gassen (statt grob gemaltem Boden),
  // am Brunnen ein runder Platz mit Steinringen, Mosaikbändern und Sternstrahlen
  buildPaving(h) {
    const R = 33, N = 132, S = 2 * R;
    const geo = new THREE.PlaneGeometry(S, S, N, N);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv, uv1 = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = TOWN.x + pos.getX(i), z = TOWN.z + pos.getZ(i);
      pos.setXYZ(i, x, h(x, z) + 0.035, z);
      uv1[i * 2] = uv.getX(i); uv1[i * 2 + 1] = uv.getY(i);
      uv.setXY(i, x / 9.6, z / 7.2);   // längliche Pflastersteine
    }
    geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    geo.computeVertexNormals();
    // Maske: Platz und Gassen innerhalb der Stadt, weicher Rand
    const mc = makeCanvas(512, 512), mx = mc.getContext('2d'), P = (v) => (v + R) / S * 512;
    mx.fillStyle = '#000'; mx.fillRect(0, 0, 512, 512);
    mx.filter = 'blur(3px)';
    mx.fillStyle = '#fff';
    for (const [l, n, r, s] of STREETS) {
      mx.beginPath(); mx.roundRect(P(l), P(n), P(r) - P(l), P(s) - P(n), 10); mx.fill();
    }
    mx.strokeStyle = '#fff'; mx.lineCap = 'round'; mx.lineJoin = 'round';
    for (const path of PATHS) {
      mx.lineWidth = 5.6 / S * 512;
      mx.beginPath();
      path.forEach(([x, z], i) => { const px = P(x - TOWN.x), pz = P(z - TOWN.z); i ? mx.lineTo(px, pz) : mx.moveTo(px, pz); });
      mx.stroke();
    }
    mx.filter = 'none';
    const fade = mx.createRadialGradient(256, 256, 28 / S * 512, 256, 256, 32 / S * 512);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    mx.fillStyle = fade; mx.fillRect(0, 0, 512, 512);
    const mask = new THREE.CanvasTexture(mc); mask.channel = 1;  // Canvas-Norden entspricht der oberen UV-Kante der Ebene.
    // Kopfstein-Kachel (nahtlos)
    const tile = makeCanvas(1024, 1024), tx = tile.getContext('2d');
    const rnd = mulberry32(77);
    tx.fillStyle = '#8f7f66'; tx.fillRect(0, 0, 1024, 1024);
    const COLS = ['#cbb998', '#c1ae8c', '#d6c6a6', '#b8a482', '#c7b18c', '#d0bea0', '#bda98a'];
    const stone = (cx, cy, w, hh, col) => {
      for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
        const x = cx + ox, y = cy + oy;
        if (x < -w || x > 1024 + w || y < -hh || y > 1024 + hh) continue;
        tx.fillStyle = col;
        tx.beginPath(); tx.roundRect(x - w / 2, y - hh / 2, w, hh, Math.min(w, hh) * 0.32); tx.fill();
        const gr = tx.createLinearGradient(x - w / 2, y - hh / 2, x + w / 2, y + hh / 2);
        gr.addColorStop(0, 'rgba(255,250,235,0.28)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(60,40,20,0.22)');
        tx.fillStyle = gr; tx.fill();
      }
    };
    const rows = 16, rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * 30 + rnd() * 10;
      while (x < 1024) {
        const w = 44 + rnd() * 36;
        stone(x + w / 2, r * rh + rh / 2 + (rnd() - 0.5) * 4, w - 7, rh - 7, COLS[Math.floor(rnd() * COLS.length)]);
        x += w;
      }
    }
    for (let k = 0; k < 260; k++) { tx.fillStyle = `rgba(${90 + rnd() * 40},${110 + rnd() * 40},60,0.35)`; tx.fillRect(rnd() * 1024, Math.floor(rnd() * rows) * rh - 2, 3 + rnd() * 6, 3); }
    const map = new THREE.CanvasTexture(tile); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new THREE.MeshToonMaterial({ map, alphaMap: mask, transparent: true, depthWrite: false, gradientMap: toonGradient() });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.userData.noSee = true; mesh.userData.noOutline = true;
    this.group.add(mesh);
    // runder Brunnenplatz
    const D = 2048, RP = 9.3, pc = makeCanvas(D, D), px = pc.getContext('2d'), K = D / (2 * RP), c0 = D / 2;
    px.clearRect(0, 0, D, D);
    px.fillStyle = '#8f7f66'; px.beginPath(); px.arc(c0, c0, RP * K, 0, Math.PI * 2); px.fill();
    const ring = (r0, r1, cols, len = 0.62) => {
      const rr = (r0 + r1) / 2, n = Math.max(8, Math.round((2 * Math.PI * rr) / len));
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + .018 / rr, a1 = ((i + 1) / n) * Math.PI * 2 - .018 / rr;
        px.fillStyle = cols[Math.floor(rnd() * cols.length)];
        px.beginPath(); px.arc(c0, c0, (r1 - .018) * K, a0, a1); px.arc(c0, c0, (r0 + .018) * K, a1, a0, true); px.closePath(); px.fill();
        const g2 = px.createRadialGradient(c0, c0, r0 * K, c0, c0, r1 * K); g2.addColorStop(0, 'rgba(60,40,20,0.18)'); g2.addColorStop(1, 'rgba(255,250,235,0.18)');
        px.fillStyle = g2; px.fill();
      }
    };
    const TERRA = ['#368b90', '#4c9390', '#6ca399'], DARKS = ['#be755b', '#a66450', '#b07452'], LIGHT = ['#ddcdb0', '#e2d4b8', '#d6c6a8'];
    for (let r = 3.7; r < RP - 0.3; r += 0.52) {
      const band = (r > 5.4 && r < 6.5) ? TERRA : (r > 8.1 && r < 9.1) ? DARKS : COLS;
      ring(r, r + 0.5, band, band === COLS ? 0.6 : 0.42);
    }
    // acht Sternstrahlen aus hellem Stein zwischen den Bändern
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, w = 0.12;
      px.fillStyle = LIGHT[i % 3];
      px.beginPath(); px.moveTo(c0 + Math.cos(a - w) * 6.6 * K, c0 + Math.sin(a - w) * 6.6 * K); px.lineTo(c0 + Math.cos(a) * 8.4 * K, c0 + Math.sin(a) * 8.4 * K); px.lineTo(c0 + Math.cos(a + w) * 6.6 * K, c0 + Math.sin(a + w) * 6.6 * K); px.closePath(); px.fill();
      px.strokeStyle = 'rgba(120,100,70,0.8)'; px.lineWidth = 4; px.stroke();
      px.save(); px.translate(c0, c0); px.rotate(a);
      for (const [radius, col] of [[.61, '#a96934'], [.51, '#f8cc72'], [.42, TERRA[i % 3]], [.2, '#c7ffed']]) {
        px.fillStyle = col; px.beginPath(); px.moveTo((7.25 - radius) * K, 0);
        px.lineTo(7.25 * K, radius * K * .73); px.lineTo((7.25 + radius * 1.5) * K, 0); px.lineTo(7.25 * K, -radius * K * .73); px.fill();
      }
      px.restore();
    }
    const pg = px.createRadialGradient(c0, c0, (RP - 0.8) * K, c0, c0, RP * K); pg.addColorStop(0, 'rgba(0,0,0,0)'); pg.addColorStop(1, 'rgba(0,0,0,1)');
    px.globalCompositeOperation = 'destination-out'; px.fillStyle = pg; px.fillRect(0, 0, D, D); px.globalCompositeOperation = 'source-over';
    const pmap = new THREE.CanvasTexture(pc); pmap.colorSpace = THREE.SRGBColorSpace; pmap.anisotropy = 4;
    const dgeo = new THREE.CircleGeometry(RP, 96, 0, Math.PI * 2);
    dgeo.rotateX(-Math.PI / 2);
    const dp = dgeo.attributes.position;
    for (let i = 0; i < dp.count; i++) { const x = TOWN.x + dp.getX(i), z = TOWN.z + dp.getZ(i); dp.setXYZ(i, x, h(x, z) + 0.05, z); }
    const disc = new THREE.Mesh(dgeo, new THREE.MeshToonMaterial({ map: pmap, transparent: true, depthWrite: false, gradientMap: toonGradient() }));
    // CircleGeometry-UVs laufen gespiegelt in Z: Textur passend drehen
    pmap.flipY = false;
    disc.receiveShadow = true; disc.renderOrder = 2; disc.userData.noSee = true; disc.userData.noOutline = true;
    this.group.add(disc);
  }

  buildGates(h) { this.loadGate(this.map.gates, h); }
  loadGate(gates, h) {
    const group = new THREE.Group();
    this.group.add(group);
    new GLTFLoader().loadAsync(GATE_URL).then(({ scene }) => {
      if (!this.group.parent) return;
      scene.updateMatrixWorld(true);
      const model = scene.getObjectByName('Windtor');
      const geo = dequant(model.geometry.clone()).applyMatrix4(model.matrixWorld);
      for (const { x, z, r, clock } of gates) {
        if (clock) continue;
        const gate = new THREE.Mesh(geo, this.propMat);
        gate.userData.olw = .029;
        gate.position.set(x, h(x, z), z);
        gate.rotation.y = r;
        gate.receiveShadow = gate.castShadow = true;
        group.add(gate);
        for (const side of [-1, 1]) {
          const light = glowSprite('#ffcb75', 1.75, .68);
          light.position.set(side * 2.56, 4.05, 0);
          gate.add(light);
        }
      }
      addOutlines(group);
    }).catch(err => console.warn('Stadttor', err));
  }

  buildTown(h) {
    this.buildPaving(h);
    this.buildGates(h);
    furnishTown(this, glowSprite);
    const map = this.map;
    const houses = map.houses || map.decor.filter((d) => d.t === 'house');
    const wallMats = new Map(), roofMats = new Map();
    const grad = toonGradient();
    const wallMat = (c) => {
      if (!wallMats.has(c)) wallMats.set(c, new THREE.MeshToonMaterial({ map: canvasTex(stuccoTexture(c, wallMats.size), true), gradientMap: grad }));
      return wallMats.get(c);
    };
    const roofMat = (c) => {
      if (!roofMats.has(c)) roofMats.set(c, new THREE.MeshToonMaterial({ map: canvasTex(tileTexture(c, roofMats.size), true), gradientMap: grad }));
      return roofMats.get(c);
    };
    const chimneys = [];
    for (const hs of houses) {
      const house = P.makeHouse(hs, { wall: wallMat(hs.wall || '#e8c9a0'), roof: roofMat(hs.roof || '#b8583a'), detail: this.propMat });
      house.position.y = h(hs.x, hs.z);
      house.updateMatrix();
      this.group.add(house);
      chimneys.push(house.userData.chimney.clone().applyMatrix4(house.matrix));
      for (const l of house.userData.lamps) {
        const g = glowSprite('#ffd89a', 1.5, 0.55);
        g.position.copy(l).applyMatrix4(house.matrix);
        g.userData.base = 0.55;
        (this.nightGlows ||= []).push(g);
        this.group.add(g);
      }
    }
    // Rauch aus den Schornsteinen: weiche Wölkchen steigen auf und verwehen
    const puffTex = glowTex('#f4efe6');
    const puffs = [];
    chimneys.forEach((c, ci) => {
      if (ci % 3 === 2) return;
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, color: '#ece6dc' }));
        s.userData.noSee = true;
        this.group.add(s);
        puffs.push({ s, c, ph: k / 5 + ci * 0.13 });
      }
    });
    this.animated.push((dt, t) => {
      for (const p of puffs) {
        const u = ((t * 0.22 + p.ph) % 1 + 1) % 1;
        p.s.position.set(p.c.x + u * 1.6 + Math.sin(t + p.ph * 9) * 0.15, p.c.y + u * 3.2, p.c.z + u * 0.6);
        p.s.scale.setScalar(0.7 + u * 1.9);
        p.s.material.opacity = 0.55 * Math.sin(Math.PI * u) * (1 - u * 0.4);
      }
    });
    // Wimpelketten und Wäscheleinen zwischen den Häusern
    const FH = P.FLOOR_H;
    const exitT = (hs, dx, dz) => {
      const c = Math.cos(hs.rot), s = Math.sin(hs.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      return Math.min(hs.w / 2 / Math.max(1e-4, Math.abs(lx)), hs.d / 2 / Math.max(1e-4, Math.abs(lz)));
    };
    const find = (x, z) => houses.find((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01);
    const FLAG = ['#ee5a4a', '#ffc845', '#4a9ae0', '#fff6e6', '#5cc06a', '#ff8ab8'];
    const CLOTH = ['#ffffff', '#f6f2e8', '#cde4f6', '#ffd8d4', '#fff0b8', '#d4ecc4'];
    const pos = [], col = [], ropes = [];
    const tc = new THREE.Color();
    const quad = (a, b, c, d, color) => { tc.set(color); for (const q of [a, b, c, a, c, d]) { pos.push(q.x, q.y, q.z); col.push(tc.r, tc.g, tc.b); } };
    (map.bunting || []).forEach(([x1, z1, x2, z2], li) => {
      const A = find(x1, z1), B = find(x2, z2);
      if (!A || !B) return;
      const L = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / L, dz = (z2 - z1) / L;
      const ta = exitT(A, dx, dz), tb = exitT(B, -dx, -dz);
      if (L - ta - tb < 2) return;
      const y = Math.min(A.floors, B.floors) * FH - 0.25;
      const a = new THREE.Vector3(x1 + dx * ta, h(A.x, A.z) + y, z1 + dz * ta), b = new THREE.Vector3(x2 - dx * tb, h(B.x, B.z) + y, z2 - dz * tb);
      const span = a.distanceTo(b), sag = 0.25 + span * 0.06;
      const at = (u) => a.clone().lerp(b, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0));
      const pts = []; for (let k = 0; k <= 16; k++) pts.push(at(k / 16));
      ropes.push(new THREE.CatmullRomCurve3(pts));
      const side = new THREE.Vector3(dx, 0, dz);
      const laundry = li % 3 === 1;
      const r = mulberry32(400 + li);
      for (let u = 0.08; u < 0.93;) {
        const p = at(u);
        if (laundry) {
          const w = 0.4 + r() * 0.4, hh = 0.45 + r() * 0.5, du = w / span;
          const q = at(Math.min(0.95, u + du));
          const c = CLOTH[Math.floor(r() * CLOTH.length)];
          quad(p, q, q.clone().add(new THREE.Vector3(0, -hh, 0)), p.clone().add(new THREE.Vector3(0, -hh * (0.9 + r() * 0.15), 0)), c);
          u += du + (0.15 + r() * 0.3) / span;
        } else {
          const du = 0.34 / span;
          const q = at(Math.min(0.95, u + du));
          const tip = p.clone().lerp(q, 0.5).add(new THREE.Vector3(0, -0.42, 0));
          tc.set(FLAG[Math.floor(u * span * 2.6) % FLAG.length]);
          for (const v of [p, q, tip]) { pos.push(v.x, v.y, v.z); col.push(tc.r, tc.g, tc.b); }
          u += du + 0.16 / span;
        }
      }
      void side;
    });
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      m.userData.noOutline = true;
      this.group.add(m);
      const ropeMat = new THREE.MeshLambertMaterial({ color: '#5a4636' });
      for (const c of ropes) { const r = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.018, 4), ropeMat); r.userData.noOutline = true; this.group.add(r); }
    }
    this.buildCritters(h);
    this.villagers = [];
    townLife(this);
    this.villagerSpots = this.townWaypoints();
  }

  // Wegpunkte für Dorfbewohner: Ring um den Brunnen + Gassen
  townWaypoints() {
    const map = this.map, pts = [[-17, -6], [-12, -5], [12, -5], [17, -5], [-10, 4], [11, 4], [15, 2]]
      .map(([x, z]) => [TOWN.x + x, TOWN.z + z]);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; pts.push([TOWN.x + Math.cos(a) * 6.5, TOWN.z + Math.sin(a) * 6.5]); }
    for (const path of PATHS) for (let i = 0; i < path.length - 1; i++) {
      const [x1, z1] = path[i], [x2, z2] = path[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      for (let t = 0; t <= L; t += 4) { const x = x1 + ((x2 - x1) * t) / L, z = z1 + ((z2 - z1) * t) / L; if (Math.hypot(x - TOWN.x, z - TOWN.z) < 27) pts.push([x, z]); }
    }
    return pts.filter(([x, z]) => map.walkable(x, z));
  }

  spawnVillagers() {
    if (!this.villagerSpots || this.villagers.length || !avatarsReady()) return;
    const r = mulberry32(2024);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const HAIR = ['#5a3a24', '#2a2a2a', '#c8a060', '#8a4a2a', '#d8d0c0', '#6a3a2a'];
    const CLOTH = [['#e0785a', '#fff4dc'], ['#5a98d0', '#fff4dc'], ['#9cc05a', '#fff8ea'], ['#f0a060', '#6a4a36'], ['#f4d070', '#8a5e3c'], ['#e88ab0', '#fff8ec'], ['#6ab8a8', '#f4e8c8']];
    for (let k = 0; k < 7; k++) {
      const [c, c2] = pick(CLOTH);
      const g = r() < 0.5 ? 'f' : 'm';
      const look = { hs: Math.floor(r() * 6), hc: pick(HAIR), ec: pick(['#5a3a24', '#3a6a9a', '#4a7a4a']), sk: pick(['#f2c9a0', '#e8b890', '#ffe0c8', '#d8a07a']), g,
        body: { s: g === 'f' && r() < 0.6 ? 'robe' : pick(['shirt', 'vest']), c, c2 }, feet: { c: '#5a3a24' } };
      if (r() < 0.45) look.head = { h: pick(['straw', 'beanie', 'cap', 'flower']), c: pick(['#e8d090', '#c97a5a', '#6886a0']), c2: '#f2ead8' };
      const av = makeAvatar(look);
      if (!av) return;
      const [x, z] = pick(this.villagerSpots);
      av.root.scale.setScalar(k === 1 || k === 3 ? .67 : .9);
      this.group.add(av.root);
      this.villagers.push({ av, x, z, tx: x, tz: z, wait: r() * 3, yaw: 0, r: mulberry32(77 + k) });
    }
  }

  // Grafikstufe: weniger Gras und Dorfbewohner auf schwächeren Rechnern
  setQuality(q) {
    this.q = q;
    if(!this.map.isDungeon) {
      const fog=this.s3d.scene.fog;
      fog.color.set(this.map.sky?'#c0e0fc':'#e2eedc');
      fog.near=q==='hoch'?82:q==='mittel'?61:45;
      fog.far=q==='hoch'?200:q==='mittel'?150:108;
    }
    const k = q === 'hoch' ? 1 : q === 'mittel' ? 0.55 : 0.25;
    for (const m of this.grassMeshes || []) if (m) { m.userData.full ??= m.count; m.count = Math.floor(m.userData.full * k); }
    this.villagerMax = q === 'hoch' ? 7 : q === 'mittel' ? 4 : 2;
    (this.villagers || []).forEach((v, i) => { v.av.root.visible = i < this.villagerMax; });
  }

  updateVillagers(dt) {
    if (!this.villagers) return;
    if (!this.villagers.length) { this.spawnVillagers(); this.setQuality(this.q || 'mittel'); return; }
    const map = this.map;
    for (const [i, v] of this.villagers.entries()) {
      if (i >= (this.villagerMax ?? 7)) continue;
      const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz);
      if (d < 0.2) {
        v.wait -= dt;
        v.av.setBase('idle');
        if (v.wait <= 0) {
          // nächstes Ziel: erreichbarer Wegpunkt in der Nähe
          const opts = this.villagerSpots.filter(([x, z]) => { const e = Math.hypot(x - v.x, z - v.z); return e > 2 && e < 10 && map.los(v.x, v.z, x, z); });
          if (opts.length) { const [x, z] = opts[Math.floor(v.r() * opts.length)]; v.tx = x; v.tz = z; }
          v.wait = 1.5 + v.r() * 5;
        }
      } else {
        const child = i === 1 || i === 3;
        const sp = child ? 3.6 : 1.7;
        v.x += (dx / d) * Math.min(d, sp * dt); v.z += (dz / d) * Math.min(d, sp * dt);
        const want = Math.atan2(dx, dz);
        let diff = want - v.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        v.yaw += diff * Math.min(1, dt * 8);
        v.av.setBase(child ? 'run' : 'walk');
      }
      v.av.root.position.set(v.x, map.heightAt(v.x, v.z), v.z);
      v.av.root.rotation.y = v.yaw;
      v.av.update(dt);
    }
  }

  // Tauben über den Dächern, Schmetterlinge über den Wiesen
  buildCritters(h) {
    const birdMat = new THREE.MeshToonMaterial({ color: '#f2eee6', gradientMap: toonGradient() });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.14, 0.55, 0, -0.05], 3));
    wingGeo.computeVertexNormals();
    const bodyGeo = new THREE.SphereGeometry(0.13, 8, 6); bodyGeo.scale(1, 0.8, 2.1);
    const birds = [];
    for (let k = 0; k < 9; k++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bodyGeo, birdMat));
      const wl = new THREE.Mesh(wingGeo, new THREE.MeshToonMaterial({ color: '#e6e0d6', gradientMap: toonGradient(), side: THREE.DoubleSide }));
      const wr = wl.clone(); wr.scale.x = -1;
      g.add(wl, wr);
      g.traverse((o) => { o.userData.noSee = true; o.userData.noOutline = true; });
      this.group.add(g);
      g.scale.setScalar(0.75);
      birds.push({ g, wl, wr, a: (k / 9) * Math.PI * 2 + (k % 3) * 0.2, r: 12 + (k % 3) * 3, y: 10.5 + (k % 4) * 0.6, sp: 0.22 + (k % 3) * 0.03, ph: k });
    }
    const flyMats = ['#f4e6a0', '#f2eee6', '#e8b070', '#c8d8f0'].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    const fwGeo = new THREE.CircleGeometry(0.1, 6); fwGeo.translate(0.1, 0, 0);
    const flies = [];
    const r = mulberry32(55);
    for (let k = 0; k < 16; k++) {
      const a = r() * Math.PI * 2, d = 20 + r() * 40;
      const ax = TOWN.x + Math.cos(a) * d, az = TOWN.z + Math.sin(a) * d * 0.8;
      if (zoneWeights(ax, az).meadow < 0.4) continue;
      const g = new THREE.Group();
      const m = flyMats[k % flyMats.length];
      const l = new THREE.Mesh(fwGeo, m), rr = new THREE.Mesh(fwGeo, m); rr.scale.x = -1;
      l.rotation.x = rr.rotation.x = -Math.PI / 2;
      const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(l); wr.add(rr);
      g.add(wl, wr);
      g.traverse((o) => { o.userData.noSee = true; o.userData.noOutline = true; });
      this.group.add(g);
      flies.push({ g, wl, wr, ax, az, ph: r() * 10 });
    }
    this.animated.push((dt, t) => {
      for (const b of birds) {
        b.a += dt * b.sp;
        const x = TOWN.x + Math.cos(b.a) * b.r, z = TOWN.z + Math.sin(b.a) * b.r * 0.8;
        b.g.position.set(x, b.y + Math.sin(t * 0.7 + b.ph) * 0.8, z);
        b.g.rotation.y = Math.atan2(-Math.sin(b.a), Math.cos(b.a) * 0.8);
        b.g.rotation.z = -0.25;
        const f = Math.sin(t * 9 + b.ph) * 0.6 * (0.5 + 0.5 * Math.sin(t * 0.5 + b.ph));
        b.wl.rotation.z = f; b.wr.rotation.z = -f;
      }
      for (const f of flies) {
        const u = t * 0.35 + f.ph;
        const x = f.ax + Math.sin(u) * 2.5 + Math.sin(u * 2.3) * 0.8, z = f.az + Math.cos(u * 0.8) * 2.2;
        f.g.position.set(x, h(x, z) + 0.8 + Math.sin(u * 3.1) * 0.35, z);
        f.g.rotation.y = u;
        const fl = Math.sin(t * 16 + f.ph) * 0.9;
        f.wl.rotation.z = fl; f.wr.rotation.z = -fl;
      }
    });
  }

  // ---------------------------------------------------------------- Dungeon
  buildDungeon() {
    const map = this.map;
    const theme = map.theme;
    const cave = theme === 'cave';
    this.s3d.setMood(map.def.open ? 'storm' : map.theme);
    const floorTex = canvasTex(paintDungeonFloor(map));
    if (map.def.levels) buildLevels(this, floorTex);
    const tower = map.def.open && buildTower(this, floorTex);
    const floor = !map.def.height && new THREE.Mesh(new THREE.PlaneGeometry(map.w, map.h), new THREE.MeshLambertMaterial({ map: floorTex }));
    if (floor) {
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(map.w / 2, 0, map.h / 2);
      floor.receiveShadow = true;
      floor.userData.noSee = true;
      this.group.add(floor);
    }
    // Wände: jede gesperrte Zelle mit begehbarem Nachbarn
    const walls = [];
    const rnd = mulberry32(5);
    for (let j = 0; j < map.h; j++)
      for (let i = 0; i < map.w; i++) {
        if (map.walkableCell(i, j)) continue;
        // Becken und Säulen bekommen ihre eigene Optik, keine Wandklötze
        const cx = i + 0.5, cz = j + 0.5;
        if ((map.def.pools || []).some(([x, z, r]) => Math.hypot(cx - x, cz - z) < r + 0.9)) continue;
        if ((map.def.pillars || []).some(([x, z]) => Math.hypot(cx - x, cz - z) < 1.6)) continue;
        let near = false;
        for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1; di++) if (map.walkableCell(i + di, j + dj)) { near = true; break; }
        if (!near || map.def.open) continue;
        const wall = { x: i + 0.5, z: j + 0.5, r: rnd() * 6.28, s: cave ? 1.0 + rnd() * 0.55 : 1, y: 0 };
        if (!map.def.levels) { walls.push(wall); continue; }
        // verschiedene Höhen: Wand vom tiefsten Nachbarn bis über den höchsten (mindestens über die Flut)
        let lo = 9, hi = -9;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (map.walkableCell(i + di, j + dj)) { const y = map.groundAt(cx + di, cz + dj); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        const own = map.groundAt(cx, cz);
        for (let y = lo; ; y += 3) { const last = y + 3 >= Math.max(3, hi + 3); walls.push({ ...wall, y: (last ? Math.max(3, hi + 3) - 3 : y) - own, top: last }); if (last) break; }
      }
    if (cave) {
      const geo = P.rockGeo(1);
      const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), color: '#c8b8a8' });
      const g2 = new THREE.DodecahedronGeometry(0.9, 0);
      this.addInstanced(walls, geo, { mat, shadow: false });
      const tall = walls.filter((_, k) => k % 3 === 0).map((w) => ({ ...w, s: w.s * 1.3, y: 0.9 }));
      this.addInstanced(tall, P.stalagmiteGeo(), { mat, shadow: false });
      this.addInstanced(walls.map((w) => ({ ...w, y: 0.6, s: w.s * 1.1 })), (() => { const g = g2.clone(); const c = new Float32Array(g.attributes.position.count * 3).fill(0.42); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })(), { mat, shadow: false });
    } else {
      // Krypta: lila Ziegel · Tempel: heller Sandstein mit Korallenbewuchs · Eis: Eisblöcke mit Schneekappe
      const kind = theme === 'temple' ? 'sandstone' : theme === 'ice' ? 'ice' : 'brick';
      const tex = canvasTex(wallTexture(kind), true);
      const H = theme === 'ice' ? 3.3 : 3;
      const geo = new THREE.BoxGeometry(1, H, 1);
      geo.translate(0, H / 2, 0);
      const mat = theme === 'ice' ? new THREE.MeshLambertMaterial({ map: tex, emissive: '#16324a', emissiveIntensity: 0.6 }) : new THREE.MeshLambertMaterial({ map: tex });
      if (tower) {
        const rocks = new THREE.MeshLambertMaterial({ color: '#b8cce4', emissive: '#1a2c44', emissiveIntensity: 0.5 });
        addBoxes(this, tower.bricks, tower.unit, mat); addBoxes(this, tower.stones, tower.unit, rocks);
      }
      this.addInstanced(walls.map((w) => ({ ...w, r: 0 })), geo, { mat, shadow: false });
      const cap = new THREE.BoxGeometry(1.08, 0.25, 1.08);
      cap.translate(0, H + 0.1, 0);
      const capCol = { temple: '#cbb98f', ice: '#f4faff', crypt: '#4a4460' }[theme] || '#4a4460';
      this.addInstanced(walls.filter((w) => w.top !== false).map((w) => ({ ...w, r: 0 })), cap, { mat: new THREE.MeshLambertMaterial({ color: capCol, emissive: theme === 'ice' ? '#3a5a7a' : '#000000' }), shadow: false });
    }
    // Deko
    const byT = {};
    for (const d of map.decor) (byT[d.t] ||= []).push(d);
    if (byT.pillar) this.addInstanced(byT.pillar, theme === 'temple' ? P.templePillarGeo() : theme === 'ice' ? P.icePillarGeo() : P.pillarGeo());
    if (byT.coral) for (let v = 0; v < 3; v++) { const l = byT.coral.filter((d) => d.v === v); if (l.length) this.addInstanced(l, P.coralGeo(v), { shadow: false }); }
    if (byT.seaweed) this.addInstanced(byT.seaweed, P.seaweedGeo(), { shadow: false });
    if (byT.shells) this.addInstanced(byT.shells, P.shellsGeo(), { shadow: false });
    if (byT.icespike) this.addInstanced(byT.icespike, P.iceSpikeGeo(), { mat: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a5a8a', emissiveIntensity: 0.5 }), shadow: false });
    if (byT.icicle) this.addInstanced(byT.icicle.map((d) => ({ ...d, s: 1 })), P.icicleGeo(), { mat: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a6a9a', emissiveIntensity: 0.6 }), shadow: false });
    if (byT.snowdrift) this.addInstanced(byT.snowdrift, P.snowdriftGeo(), { shadow: false });
    // Wasserbecken im Tempel: leuchtendes Wasser mit Steinrand
    for (const [x, z, r] of map.def.pools || []) {
      const water = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshLambertMaterial({ color: '#1fa8c0', emissive: '#0f6a88', emissiveIntensity: 0.9, transparent: true, opacity: 0.88 }));
      water.rotation.x = -Math.PI / 2; water.position.set(x, 0.12, z);
      water.userData.noSee = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.15, 0.28, 6, 40), new THREE.MeshLambertMaterial({ color: '#d8c8a0' }));
      rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.18, z);
      const shine = new THREE.Mesh(new THREE.RingGeometry(r * 0.3, r * 0.95, 40), new THREE.MeshBasicMaterial({ color: '#9ff8ff', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
      shine.rotation.x = -Math.PI / 2; shine.position.set(x, 0.14, z);
      this.group.add(water, rim, shine);
      this.animated.push((dt, t) => { shine.material.opacity = 0.15 + Math.sin(t * 1.7 + x) * 0.1; shine.scale.setScalar(1 + Math.sin(t * 0.9 + z) * 0.05); });
      const g = glowSprite('#5ff0ff', r * 1.6, 0.35); g.position.set(x, 0.6, z); this.group.add(g);
    }
    if (byT.stalagmite) this.addInstanced(byT.stalagmite, P.stalagmiteGeo());
    if (byT.pebbles) this.addInstanced(byT.pebbles, P.pebblesGeo(), { shadow: false });
    if (byT.bones) this.addInstanced(byT.bones, P.bonesGeo(), { shadow: false });
    if (byT.candles) {
      this.addInstanced(byT.candles, P.candlesGeo(), { shadow: false });
      for (const c of byT.candles) { const g = glowSprite('#ffc86a', 0.9, 0.9); g.position.set(c.x, 0.55, c.z); this.group.add(g); this.flames.push(g); }
    }
    if (byT.glowshroom) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3fb8ff', emissiveIntensity: 0.9 });
      this.addInstanced(byT.glowshroom.map((d) => ({ ...d, s: d.s * 0.45 })), P.bigShroomGeo(1), { mat, shadow: false });
      for (const c of byT.glowshroom.filter((_, i) => i % 2 === 0)) { const g = glowSprite('#6fd8ff', 1.6, 0.55); g.position.set(c.x, 0.6, c.z); this.group.add(g); }
    }
    // Lichter
    for (const [x, z, col] of map.def.lights) {
      const L = new THREE.PointLight(col, 28, 22, 1.6);
      const y = map.heightAt(x, z);
      L.position.set(x, y + 3.2, z);
      this.group.add(L);
      this.lights.push({ L, base: 28, ph: Math.random() * 6 });
      if (cave || theme === 'ice' || theme === 'temple') {
        const m = new THREE.Mesh(theme === 'temple' ? P.coralGeo(1) : P.crystalClusterGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, color: col, emissive: col, emissiveIntensity: 0.8 }));
        m.position.set(x + 1.5, y, z - 1);
        m.scale.setScalar(1.4);
        this.group.add(m);
        const g = glowSprite(col, 4, 0.5); g.position.set(x + 1.5, y + 1.2, z - 1); this.group.add(g);
      } else {
        const m = new THREE.Mesh(P.brazierGeo(), this.propMat);
        m.position.set(x, 0, z);
        this.group.add(m);
        const g = glowSprite(col, 2.6, 0.95); g.position.set(x, 1.9, z); this.group.add(g); this.flames.push(g);
      }
    }
  }

  // ---------------------------------------------------------------- Siegeltore (Dungeon-Abschnitte)
  buildDoors() {
    const map = this.map;
    const base = DOOR_COLOR[map.theme] || '#c08cff', col = base;
    const wallTex = canvasTex(doorTexture(col));
    wallTex.wrapS = THREE.RepeatWrapping;
    const stone = new THREE.MeshToonMaterial({ color: { cave: '#6a6058', ice: '#a8bedc', temple: '#b8a884' }[map.theme] || '#4a4460', gradientMap: toonGradient() });
    this.doors = map.doors.map((d, gi) => {
      const col = d.tide ? (d.tide > 0 ? '#ffc86a' : '#3a8fff') : base;
      // begehbare Torzellen sammeln → Wand quer zum Gang
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < map.doorOf.length; k++) if (map.doorOf[k] === gi) { const i = k % map.w, j = (k / map.w) | 0; x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); z0 = Math.min(z0, j); z1 = Math.max(z1, j + 1); }
      if (x0 === Infinity) return null;
      const alongZ = (x1 - x0) < (z1 - z0);
      const span = alongZ ? z1 - z0 : x1 - x0;
      const g = new THREE.Group();
      g.position.set((x0 + x1) / 2, map.heightAt((x0 + x1) / 2, (z0 + z1) / 2) - (d.tide > 0 ? 0.6 : 0), (z0 + z1) / 2);
      if (alongZ) g.rotation.y = Math.PI / 2;
      const tex = wallTex.clone(); tex.needsUpdate = true; tex.repeat.set(span / 3, 1);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(span, 3.4), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      wall.position.y = 1.7;
      wall.userData.noSee = true;
      const floorLine = new THREE.Mesh(new THREE.PlaneGeometry(span, 0.5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
      floorLine.rotation.x = -Math.PI / 2; floorLine.position.y = 0.05;
      floorLine.userData.noSee = true;
      const sigil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: canvasTex(sigilTexture(col)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      sigil.position.set(0, 1.8, 0.02);
      sigil.userData.noSee = true;
      g.add(wall, floorLine, sigil);
      for (const sd of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 3.8, 6), stone);
        post.position.set(sd * (span / 2 + 0.15), 1.9, 0);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: col }));
        cap.position.set(sd * (span / 2 + 0.15), 4.1, 0);
        const glow = glowSprite(col, 1.1, 0.7); glow.position.copy(cap.position);
        g.add(post, cap, glow);
      }
      this.group.add(g);
      return { g, wall, floorLine, sigil, open: false, k: 1, tex };
    });
    this.setDoors(map.doorOpen || new Set(), true);
    this.animated.push((dt, t) => {
      for (const d of this.doors) {
        if (!d) continue;
        const goal = d.open ? 0 : 1;
        if (d.k !== goal) d.k = goal > d.k ? Math.min(1, d.k + dt * 2.5) : Math.max(0, d.k - dt * 1.2);
        d.g.visible = d.k > 0.01;
        if (!d.g.visible) continue;
        d.tex.offset.x = t * 0.15;
        d.wall.material.opacity = (0.6 + Math.sin(t * 3) * 0.15) * d.k;
        d.wall.scale.y = Math.max(0.01, d.k); d.wall.position.y = 1.7 * d.k;
        d.sigil.rotation.z = t * 0.6;
        d.sigil.material.opacity = d.k;
        d.sigil.scale.setScalar(0.4 + d.k * 0.6);
        d.floorLine.material.opacity = 0.9 * d.k;
      }
    });
  }
  setDoors(open, instant = false) {
    if (!this.doors) return;
    this.doors.forEach((d, gi) => { if (!d) return; d.open = open.has(gi); if (instant) d.k = d.open ? 0 : 1; });
  }

  // ---------------------------------------------------------------- Partikel (Blüten, Glühwürmchen, Staub)
  buildParticles() {
    const N = 160;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    this.pdata = [];
    for (let i = 0; i < N; i++) this.pdata.push({ x: Math.random() * 60 - 30, y: Math.random() * 10, z: Math.random() * 60 - 30, s: Math.random() * 6.28 });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = { nacht: '#cfe0ff', overworld: '#ffffff', cave: '#9fe8ff', temple: '#bffcff', ice: '#ffffff' }[this.map.theme] || '#d8b8ff';
    const mat = new THREE.PointsMaterial({ size: { overworld: 0.28, temple: 0.26, ice: 0.3 }[this.map.theme] || 0.2, map: glowTex(col), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: col });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  update(dt, t, focus) {
    if (focus) SEE.uFocus.value.set(focus.x, focus.y + 1.0, focus.z);
    for (const fn of this.animated) fn(dt, t, focus);
    this.updateVillagers(dt);
    for (const m of this.windMats) if (m.userData.shader) m.userData.shader.uniforms.uTime.value = t;
    for (const l of this.lights) l.L.intensity = l.base * (0.85 + Math.sin(t * 7 + l.ph) * 0.08 + Math.sin(t * 13 + l.ph) * 0.05);
    for (const f of this.flames) { const s = f.userData.base || (f.userData.base = f.scale.x); f.scale.setScalar(s * (0.9 + Math.sin(t * 11 + f.id) * 0.08 + Math.random() * 0.06)); }
    if (this.points && focus) {
      const arr = this.points.geometry.attributes.position.array;
      const over = this.map.theme === 'overworld';
      const zone = over && zoneAt(focus.x, focus.z);
      if (zone && this.particleZone !== zone) {
        this.particleZone = zone;
        const mat = this.points.material;
        mat.color.set({ town: '#ffb2ce', meadow: '#ffe389', forest: '#9dffa8', hills: '#ffb46a', moor: '#96ffea', autumn: '#ffb03a', coast: '#e8ffff', frost: '#ffffff' }[zone]);
        mat.size = zone === 'town' ? .4 : zone === 'moor' || zone === 'forest' ? .44 : .275;
      }
      this.pdata.forEach((p, i) => {
        if (zone === 'moor' || zone === 'forest') { p.y += dt * .34; p.x += Math.sin(t * 1.2 + p.s) * dt * .4; }
        else if (over) { p.y -= dt * 0.6; p.x += Math.sin(t + p.s) * dt * 0.8; p.z += dt * 0.3; }
        else if (this.map.theme === 'temple') { p.y += dt * (0.6 + (p.s % 1) * 0.6); p.x += Math.sin(t * 2 + p.s) * dt * 0.25; }   // Luftblasen steigen auf
        else if (this.map.theme === 'ice') { p.y -= dt * 0.9; p.x += Math.sin(t * 0.7 + p.s) * dt * 0.5; p.z += dt * 0.15; }   // Schneefall
        else { p.y += Math.sin(t * 0.8 + p.s) * dt * 0.2; p.x += Math.cos(t * 0.5 + p.s) * dt * 0.3; }
        if (this.map.theme === 'temple' && p.y > 8) p.y = 0;
        else if (this.map.theme === 'ice' && p.y < 0) p.y = 9;
        else if (p.y < 0 || p.y > 11) p.y = over ? (p.y < 0 ? 10 : 0) : Math.random() * 4;
        if (p.x > 30) p.x -= 60; if (p.x < -30) p.x += 60;
        if (p.z > 30) p.z -= 60; if (p.z < -30) p.z += 60;
        arr[i * 3] = focus.x + p.x; arr[i * 3 + 1] = (over || this.map.sky || this.map.def?.open ? focus.y : 0) + p.y; arr[i * 3 + 2] = focus.z + p.z;
      });
      this.points.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    // Die Geometrien der Stalltiere werden mit den Reittieren der Spieler geteilt.
    for (const animal of this.stableAnimals || []) animal.dispose();
    this.groundGrain?.dispose();
    this.s3d.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map && !m.map.__shared) m.map.dispose(); m.dispose(); }
    });
  }
}
