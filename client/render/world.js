// Baut die 3D-Darstellung einer Karte: Boden, Wasser, Requisiten, Gras, Licht, Partikel.
import * as THREE from 'three';
import { mulberry32, fbm } from '../../shared/rng.js';
import { distToPaths, TOWN, LAKE, PATHS, WORLD, zoneWeights } from '../../shared/maps.js';
import * as P from './props.js';
import { paintOverworldGround, paintDungeonFloor, wallTexture, stuccoTexture, tileTexture, glowTexture } from './textures.js';
import { makeAvatar, avatarsReady } from './avatar.js';
import { makeCanvas } from './paint.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTLINE } from './toon.js';

let gradientMap = null;
export function toonGradient() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([95, 170, 255, 255]);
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

export function glowSprite(color, size, opacity = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1);
  return s;
}

function grassTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const r = mulberry32(3);
  // weiche, breite Halme mit hellen Spitzen (gemalter Wiesen-Look statt dunkler Stacheln)
  for (let k = 0; k < 12; k++) {
    const x = 6 + r() * 52, top = 6 + r() * 20;
    const g = ctx.createLinearGradient(0, 64, 0, top);
    g.addColorStop(0, '#5a8442');
    g.addColorStop(0.55, '#8fae5a');
    g.addColorStop(1, k % 4 === 0 ? '#e0d890' : '#c8d488');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 4, 64);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 10, 34, x + (r() - 0.5) * 18, top);
    ctx.quadraticCurveTo(x + 3, 40, x + 4, 64);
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
    m = new THREE.MeshBasicMaterial({ color: '#3a3428', side: THREE.BackSide });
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
    // Hintergrund wie gemalt (Anime): nur feine Linien, die Figuren davor behalten ihre kräftigen Umrisse
    const w = (o.userData.olw ?? (r > 4 ? 0.07 : r > 1.5 ? 0.045 : 0.03)) * 0.4;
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
    const h = map.heightAt.bind(map);
    if (map.theme === 'overworld') this.buildOverworld(h);
    else this.buildDungeon();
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
      p.set(o.x, this.map.heightAt(o.x, o.z) + yOff + (o.y || 0), o.z);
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
    const geo = new THREE.PlaneGeometry(WORLD, WORLD, 256, 256);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD / 2, 0, WORLD / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, h(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const groundTex = canvasTex(paintOverworldGround(map));
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: groundTex }));
    ground.receiveShadow = true;
    ground.userData.noSee = true;
    this.group.add(ground);
    // Umland
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: '#5a9a48' }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(WORLD / 2, 3.5, WORLD / 2);
    outer.userData.noSee = true;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: '#5a9a48' }));
    hole.visible = false;
    this.group.add(outer);
    outer.renderOrder = -1;
    outer.material.depthWrite = true;
    outer.position.y = -0.4;
    // Wasser
    const w = map.water;
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
        void main(){
          float r = length(vUv-0.5)*2.0;
          vec3 deep = vec3(0.16,0.55,0.86), shallow = vec3(0.45,0.85,0.98);
          vec3 c = mix(deep, shallow, smoothstep(0.35, 1.0, r));
          float wv = sin(vW.x*1.3+uTime*1.6)*sin(vW.z*1.1-uTime*1.2) + sin((vW.x+vW.z)*2.1+uTime*2.3)*0.5;
          c += smoothstep(1.05, 1.4, wv) * 0.45;
          c += smoothstep(0.86, 0.94, r) * 0.55 * (0.6+0.4*sin(uTime*2.0+vW.x));
          float a = 0.82 * (1.0 - smoothstep(0.96, 1.0, r));
          gl_FragColor = vec4(c, a);
        }`,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(w.r, 48), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(w.x, w.y, w.z);
    this.group.add(water);
    this.waterMat = waterMat;

    // Requisiten nach Typ gruppieren
    const byType = {};
    for (const d of map.decor) if (!d.lm) (byType[d.t + (d.v ?? '')] ||= []).push(d);
    const geoFor = {
      tree: P.treeGeo, pine: P.pineGeo, blossom: P.blossomGeo, deadtree: P.deadTreeGeo, rock: P.rockGeo, bush: P.bushGeo,
      bigshroom: P.bigShroomGeo, reed: P.reedGeo, fence: P.fenceGeo, lamp: P.lampGeo, barrel: P.barrelGeo, crate: P.crateGeo,
      bench: P.benchGeo, anvil: P.anvilGeo, flowerbed: P.flowerbedGeo, stall: P.stallGeo, sign: P.signGeo, ruin: P.ruinGeo, pot: P.potGeo,
      glowshroom: null, crystal: null,
    };
    for (const [key, items] of Object.entries(byType)) {
      const t = items[0].t, v = items[0].v ?? 0;
      if (geoFor[t]) this.addInstanced(items, geoFor[t](v), { shadow: !['bush', 'reed', 'flowerbed', 'fence'].includes(t), colorVar: ['tree', 'pine', 'bush', 'blossom'].includes(t) ? 0.16 : 0 });
    }
    // Sehenswürdigkeiten mit leuchtenden und bewegten Teilen
    for (const d of map.decor.filter((o) => o.lm)) {
      const y0 = h(d.x, d.z);
      const g = new THREE.Group();
      g.position.set(d.x, y0, d.z);
      g.rotation.y = d.rot || 0;
      const geo = P.landmarkGeo(d.t);
      if (geo) { const m = new THREE.Mesh(geo, this.propMat); m.castShadow = m.receiveShadow = true; g.add(m); }
      const glow = (col, size, x, y, z, op = 0.8, flame = false) => { const sp = glowSprite(col, size, op); sp.position.set(x, y, z); g.add(sp); if (flame) this.flames.push(sp); return sp; };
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
      this.group.add(g);
    }
    // Häuser (Ghibli: Putz, Terrakotta, Ranken) + Rauch, Türlaternen, Wimpel und Wäscheleinen
    this.buildTown(h);
    // Brunnen
    for (const f of map.decor.filter((d) => d.t === 'fountain')) {
      const m = new THREE.Mesh(P.fountainGeo(), this.propMat);
      m.position.set(f.x, h(f.x, f.z), f.z);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      this.fountain = { x: f.x, z: f.z, y: h(f.x, f.z) };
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

    // Gras & Blumen (nur Optik)
    const rnd = mulberry32(777);
    const grass = [], flowers = [[], [], [], []];
    for (let k = 0; k < 46000; k++) {
      const x = 6 + rnd() * (WORLD - 12), z = 6 + rnd() * (WORLD - 12);
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 12.5 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1) continue;
      if ((this.map.houses || []).some((hs) => Math.hypot(hs.x - x, hs.z - z) < Math.hypot(hs.w, hs.d) / 2 + 0.3)) continue;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 24 && rnd() < 0.6) continue;
      if (distToPaths(x, z) < 2.2) continue;
      const zw = zoneWeights(x, z);
      if (zw.hills > 0.6 && rnd() < 0.6) continue;
      const r = rnd();
      if (r < 0.88) grass.push({ x, z, r: rnd() * 6.28, s: 0.6 + rnd() * 0.7, y: -0.05 });
      else if (zw.meadow > 0.5 || (zw.forest > 0.5 && r > 0.97)) flowers[Math.floor(rnd() * 4)].push({ x, z, r: rnd() * 6.28, s: 0.5 + rnd() * 0.35, y: -0.03 });
    }
    const gm = windMaterial(canvasTex(grassTexture()));
    this.windMats.push(gm);
    const gmesh = this.addInstanced(grass, crossQuad(0.9, 0.7), { mat: gm, shadow: false, colorVar: 0.35 });
    this.grassMeshes = [...gmesh];
    ['#ffffff', '#ffe066', '#ff9ac0', '#c8a0ff'].forEach((col, i) => {
      const fm = windMaterial(canvasTex(flowerTexture(col)));
      this.windMats.push(fm);
      this.grassMeshes.push(...this.addInstanced(flowers[i], crossQuad(0.55, 0.6), { mat: fm, shadow: false }));
    });
  }

  // ---------------------------------------------------------------- Stadt-Leben
  buildTown(h) {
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
      const y = Math.min(A.floors, B.floors) * FH - 0.45;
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
    this.villagerSpots = this.townWaypoints();
  }

  // Wegpunkte für Dorfbewohner: Ring um den Brunnen + Gassen
  townWaypoints() {
    const map = this.map, pts = [];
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
      av.root.scale.setScalar(0.9);
      this.group.add(av.root);
      this.villagers.push({ av, x, z, tx: x, tz: z, wait: r() * 3, yaw: 0, r: mulberry32(77 + k) });
    }
  }

  // Grafikstufe: weniger Gras und Dorfbewohner auf schwächeren Rechnern
  setQuality(q) {
    this.q = q;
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
        const sp = 1.7;
        v.x += (dx / d) * Math.min(d, sp * dt); v.z += (dz / d) * Math.min(d, sp * dt);
        const want = Math.atan2(dx, dz);
        let diff = want - v.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        v.yaw += diff * Math.min(1, dt * 8);
        v.av.setBase('walk');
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
    const cave = map.theme === 'cave';
    this.s3d.setMood(map.theme);
    const floorTex = canvasTex(paintDungeonFloor(map));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.w, map.h), new THREE.MeshLambertMaterial({ map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(map.w / 2, 0, map.h / 2);
    floor.receiveShadow = true;
    floor.userData.noSee = true;
    this.group.add(floor);
    // Wände: jede gesperrte Zelle mit begehbarem Nachbarn
    const walls = [];
    const rnd = mulberry32(5);
    for (let j = 0; j < map.h; j++)
      for (let i = 0; i < map.w; i++) {
        if (map.walkableCell(i, j)) continue;
        let near = false;
        for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1; di++) if (map.walkableCell(i + di, j + dj)) { near = true; break; }
        if (!near) continue;
        walls.push({ x: i + 0.5, z: j + 0.5, r: rnd() * 6.28, s: cave ? 1.0 + rnd() * 0.55 : 1, y: 0 });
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
      const tex = canvasTex(wallTexture('brick'), true);
      const geo = new THREE.BoxGeometry(1, 3, 1);
      geo.translate(0, 1.5, 0);
      const mat = new THREE.MeshLambertMaterial({ map: tex });
      this.addInstanced(walls.map((w) => ({ ...w, r: 0 })), geo, { mat, shadow: false });
      const cap = new THREE.BoxGeometry(1.08, 0.25, 1.08);
      cap.translate(0, 3.1, 0);
      this.addInstanced(walls.map((w) => ({ ...w, r: 0 })), cap, { mat: new THREE.MeshLambertMaterial({ color: '#4a4460' }), shadow: false });
    }
    // Deko
    const byT = {};
    for (const d of map.decor) (byT[d.t] ||= []).push(d);
    if (byT.pillar) this.addInstanced(byT.pillar, P.pillarGeo());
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
      L.position.set(x, 3.2, z);
      this.group.add(L);
      this.lights.push({ L, base: 28, ph: Math.random() * 6 });
      if (cave) {
        const m = new THREE.Mesh(P.crystalClusterGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, color: col, emissive: col, emissiveIntensity: 0.8 }));
        m.position.set(x + 1.5, 0, z - 1);
        m.scale.setScalar(1.4);
        this.group.add(m);
        const g = glowSprite(col, 4, 0.5); g.position.set(x + 1.5, 1.2, z - 1); this.group.add(g);
      } else {
        const m = new THREE.Mesh(P.brazierGeo(), this.propMat);
        m.position.set(x, 0, z);
        this.group.add(m);
        const g = glowSprite(col, 2.6, 0.95); g.position.set(x, 1.9, z); this.group.add(g); this.flames.push(g);
      }
    }
  }

  // ---------------------------------------------------------------- Partikel (Blüten, Glühwürmchen, Staub)
  buildParticles() {
    const N = 160;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    this.pdata = [];
    for (let i = 0; i < N; i++) this.pdata.push({ x: Math.random() * 60 - 30, y: Math.random() * 10, z: Math.random() * 60 - 30, s: Math.random() * 6.28 });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = this.map.theme === 'overworld' ? '#ffd0e8' : this.map.theme === 'cave' ? '#9fe8ff' : '#d8b8ff';
    const mat = new THREE.PointsMaterial({ size: this.map.theme === 'overworld' ? 0.28 : 0.2, map: glowTex(col), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: col });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  update(dt, t, focus) {
    if (focus) SEE.uFocus.value.set(focus.x, focus.y + 1.0, focus.z);
    for (const fn of this.animated) fn(dt, t);
    this.updateVillagers(dt);
    for (const m of this.windMats) if (m.userData.shader) m.userData.shader.uniforms.uTime.value = t;
    if (this.waterMat) this.waterMat.uniforms.uTime.value = t;
    for (const l of this.lights) l.L.intensity = l.base * (0.85 + Math.sin(t * 7 + l.ph) * 0.08 + Math.sin(t * 13 + l.ph) * 0.05);
    for (const f of this.flames) { const s = f.userData.base || (f.userData.base = f.scale.x); f.scale.setScalar(s * (0.9 + Math.sin(t * 11 + f.id) * 0.08 + Math.random() * 0.06)); }
    if (this.points && focus) {
      const arr = this.points.geometry.attributes.position.array;
      const over = this.map.theme === 'overworld';
      this.pdata.forEach((p, i) => {
        if (over) { p.y -= dt * 0.6; p.x += Math.sin(t + p.s) * dt * 0.8; p.z += dt * 0.3; }
        else { p.y += Math.sin(t * 0.8 + p.s) * dt * 0.2; p.x += Math.cos(t * 0.5 + p.s) * dt * 0.3; }
        if (p.y < 0 || p.y > 11) p.y = over ? 10 : Math.random() * 4;
        if (p.x > 30) p.x -= 60; if (p.x < -30) p.x += 60;
        if (p.z > 30) p.z -= 60; if (p.z < -30) p.z += 60;
        arr[i * 3] = focus.x + p.x; arr[i * 3 + 1] = (over ? focus.y : 0) + p.y; arr[i * 3 + 2] = focus.z + p.z;
      });
      this.points.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.s3d.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map && !m.map.__shared) m.map.dispose(); m.dispose(); }
    });
  }
}
