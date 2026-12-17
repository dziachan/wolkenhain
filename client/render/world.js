// Baut die 3D-Darstellung einer Karte: Boden, Wasser, Requisiten, Gras, Licht, Partikel.
import * as THREE from 'three';
import { mulberry32, fbm } from '../../shared/rng.js';
import { distToPaths, TOWN, LAKE, zoneWeights } from '../../shared/maps.js';
import * as P from './props.js';
import { paintOverworldGround, paintDungeonFloor, wallTexture, houseWallTexture, roofTexture, glowTexture } from './textures.js';
import { makeCanvas } from './paint.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTLINE } from './toon.js';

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

export function glowSprite(color, size, opacity = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.set(size, size, 1);
  return s;
}

function grassTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const r = mulberry32(3);
  for (let k = 0; k < 9; k++) {
    const x = 8 + r() * 48;
    const g = ctx.createLinearGradient(0, 64, 0, 10);
    g.addColorStop(0, '#3f8a2e');
    g.addColorStop(1, '#a8ec6a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 3, 64);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 10, 34, x + (r() - 0.5) * 16, 8 + r() * 14);
    ctx.quadraticCurveTo(x + 2, 40, x + 3, 64);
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
    const w = r > 4 ? 0.07 : r > 1.5 ? 0.045 : 0.03;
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

  addInstanced(items, geo, { mat = this.propMat, shadow = true, receive = true, yOff = 0, colorVar = 0 } = {}) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    items.forEach((o, i) => {
      e.set(0, o.r ?? o.rot ?? 0, 0);
      q.setFromEuler(e);
      const sc = o.s || 1;
      s.set(sc, sc, sc);
      p.set(o.x, this.map.heightAt(o.x, o.z) + yOff + (o.y || 0), o.z);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (colorVar) {
        const c = new THREE.Color().setHSL(0, 0, 1 - colorVar / 2 + ((i * 7919) % 100) / 100 * colorVar);
        mesh.setColorAt(i, c);
      }
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
    return mesh;
  }

  // ---------------------------------------------------------------- Oberwelt
  buildOverworld(h) {
    const map = this.map;
    this.s3d.setMood('overworld');
    // Boden
    const geo = new THREE.PlaneGeometry(200, 200, 200, 200);
    geo.rotateX(-Math.PI / 2);
    geo.translate(100, 0, 100);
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
    outer.position.set(100, 3.5, 100);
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
    for (const d of map.decor) (byType[d.t + (d.v ?? '')] ||= []).push(d);
    const geoFor = {
      tree: P.treeGeo, pine: P.pineGeo, blossom: P.blossomGeo, deadtree: P.deadTreeGeo, rock: P.rockGeo, bush: P.bushGeo,
      bigshroom: P.bigShroomGeo, reed: P.reedGeo, fence: P.fenceGeo, lamp: P.lampGeo, barrel: P.barrelGeo, crate: P.crateGeo,
      bench: P.benchGeo, anvil: P.anvilGeo, flowerbed: P.flowerbedGeo, stall: P.stallGeo, sign: P.signGeo, ruin: P.ruinGeo,
      glowshroom: null, crystal: null,
    };
    for (const [key, items] of Object.entries(byType)) {
      const t = items[0].t, v = items[0].v ?? 0;
      if (geoFor[t]) this.addInstanced(items, geoFor[t](v), { shadow: !['bush', 'reed', 'flowerbed', 'fence'].includes(t), colorVar: ['tree', 'pine', 'bush', 'blossom'].includes(t) ? 0.16 : 0 });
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
    // Häuser
    for (const hs of map.decor.filter((d) => d.t === 'house')) {
      const tex = { front: canvasTex(houseWallTexture(true, hs.v)), side: canvasTex(houseWallTexture(false, hs.v)), roof: canvasTex(roofTexture(hs.roof), true) };
      const house = P.makeHouse(hs, tex);
      house.position.y = h(hs.x, hs.z);
      // Tür zeigt zum Platz: Vorderseite (+Z der Box) in Blickrichtung
      this.group.add(house);
    }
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
    for (let k = 0; k < 16000; k++) {
      const x = 6 + rnd() * 188, z = 6 + rnd() * 188;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 17.5 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1) continue;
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
    ['#ffffff', '#ffe066', '#ff9ac0', '#c8a0ff'].forEach((col, i) => {
      const fm = windMaterial(canvasTex(flowerTexture(col)));
      this.windMats.push(fm);
      this.addInstanced(flowers[i], crossQuad(0.55, 0.6), { mat: fm, shadow: false });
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
