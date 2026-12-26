// Landschaft der Oberwelt: Geländekacheln, Meer, Moortümpel, Eisseen, Nebelbänke und Lichtstrahlen im Wald.
import * as THREE from 'three';
import { mulberry32, smoothstep } from '../../shared/rng.js';
import { WORLD, SEA_Y, PONDS, zoneWeights, zoneAt, seaAt, pondAt, distToPaths } from '../../shared/maps.js';
import { PLANTS, regionLandmark, iceCrystalGeo, iceThroneGeo } from './biomes.js';
import { glowSprite, glowTex } from './world.js';
import { makeCanvas } from './paint.js';

// Gelände in 7 × 7 Kacheln: die Grafikkarte zeichnet nur, was im Bild ist
export function buildGround(world, h, material) {
  const N = 336, T = 7, Q = N / T, geo = new THREE.PlaneGeometry(WORLD, WORLD, N, N);
  geo.rotateX(-Math.PI / 2); geo.translate(WORLD / 2, 0, WORLD / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, h(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const n = Q + 1, g = new THREE.BufferGeometry(), idx = [];
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const src = geo.attributes[name].array, out = new Float32Array(n * n * size);
      for (let j = 0; j < n; j++) { const a = ((tj * Q + j) * (N + 1) + ti * Q) * size; out.set(src.subarray(a, a + n * size), j * n * size); }
      g.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.userData.noSee = true;
    world.group.add(m);
  }
  geo.dispose();
  // Fernfläche unter dem tiefsten Punkt, in der Farbe der angrenzenden Region
  const far = new THREE.PlaneGeometry(1100, 1100, 44, 44); far.rotateX(-Math.PI / 2);
  const fp = far.attributes.position, col = new Float32Array(fp.count * 3), c = new THREE.Color(), COL = { meadow: '#5a9a48', coast: '#1c7ea4', autumn: '#c08a3a', forest: '#22423a', hills: '#b8663e', moor: '#3c463a', frost: '#c8daf0' };
  for (let i = 0; i < fp.count; i++) { const k = zoneAt(Math.max(1, Math.min(WORLD - 1, fp.getX(i) + WORLD / 2)), Math.max(1, Math.min(WORLD - 1, fp.getZ(i) + WORLD / 2))); c.set(COL[k] || COL.meadow); col.set([c.r, c.g, c.b], i * 3); }
  far.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const outer = new THREE.Mesh(far, new THREE.MeshLambertMaterial({ vertexColors: true }));
  outer.position.set(WORLD / 2, -9, WORLD / 2); outer.userData.noSee = true; outer.renderOrder = -1;
  world.group.add(outer);
}

// Licht und Nebel der Szene für eigene Wasser-Shader
export function waterLight(world) {
  if (world.waterU) return world.waterU;
  const U = world.waterU = { t: { value: 0 }, uLight: { value: 1 }, uFogC: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(60, 150) } };
  world.animated.push((dt, t) => {
    const s = world.s3d, f = s.scene.fog;
    U.t.value = t; U.uLight.value = Math.min(1, 0.12 + (s.hemi.intensity + s.sun.intensity) / 4.9);
    if (f) { U.uFogC.value.copy(f.color); U.uFog.value.set(f.near, f.far); }
  });
  return U;
}
const NOISE = `float hash(vec2 v){ vec3 h = fract(v.xyx*vec3(.1031,.1030,.0973)); h += dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
  float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }`;
const VERT = `uniform float t; attribute float depth; varying vec2 p; varying float d; varying float vz;
  void main(){ vec3 v = position; p = v.xz; float w = .05*sin(dot(p,vec2(.42,.63))+t*1.1)+.03*cos(p.x*.9-p.y*.5+t*.8); v.y += w*WAVE; d = depth + w*WAVE; vec4 mv = modelViewMatrix*vec4(v,1.); vz = -mv.z; gl_Position = projectionMatrix*mv; }`;
const TAIL = `c *= uLight; float fg = smoothstep(uFog.x,uFog.y,vz); gl_FragColor = vec4(mix(c,uFogC,fg), mix(a,1.,fg*step(.001,a)));
  #include <colorspace_fragment>`;
const HEAD = `varying vec2 p; varying float d; varying float vz; uniform float t; uniform float uLight; uniform vec3 uFogC; uniform vec2 uFog; ${NOISE}`;

// Das Meer: türkis im Flachen, tiefblau draußen, Brandungswellen laufen auf den Strand
export function buildSea(world, h) {
  const U = waterLight(world), xs = [], zs = [];
  for (let x = -230; x < -10; x += 40) xs.push(x); for (let x = -10; x <= WORLD + 10; x += 2) xs.push(x); for (let x = WORLD + 30; x < WORLD + 300; x += 45) xs.push(x);
  for (let z = 256; z <= WORLD + 10; z += 2) zs.push(z); for (let z = WORLD + 30; z < WORLD + 300; z += 45) zs.push(z);
  const nx = xs.length, pos = new Float32Array(nx * zs.length * 3), dep = new Float32Array(nx * zs.length), idx = [];
  zs.forEach((z, j) => xs.forEach((x, i) => { const k = j * nx + i, inside = x > 0 && z > 0 && x < WORLD && z < WORLD; pos.set([x, SEA_Y, z], k * 3); dep[k] = inside ? SEA_Y - h(x, z) : seaAt(x, z) > 0 ? 6 : -4; }));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; if (Math.max(dep[a], dep[a + 1], dep[b], dep[b + 1]) > -0.3) idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.BufferAttribute(dep, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: VERT.replaceAll('WAVE', '1.'), fragmentShader: `${HEAD}
    void main(){
      if (d < -.12) discard;
      vec2 q = p*.16 + vec2(t*.05,t*.03); float n = noise(q)+.5*noise(q*2.3-t*.06), sw = noise(vec2(p.x*.09+t*.05,p.y*.3-t*.16));
      vec3 c = mix(vec3(.13,.72,.66),vec3(.02,.38,.62),smoothstep(.15,1.9,d+n*.35)); c = mix(c,vec3(.012,.17,.42),smoothstep(1.8,5.2,d+n*.7));
      // Lichtnetz im Flachen, wandernde Glanzlichter draußen
      float net = abs(noise(p*.85+t*.25)-noise(p*.85-t*.21+7.)); c += vec3(.30,.36,.24)*(1.-smoothstep(.0,.09,net))*(1.-smoothstep(.25,1.6,d));
      c += vec3(.05,.10,.12)*smoothstep(.62,.8,sw); float gl = noise(vec2(p.x*1.1,p.y*3.6)+vec2(t*.5,-t*.7)); c += vec3(.55,.6,.55)*smoothstep(.86,.95,gl)*smoothstep(.5,2.,d);
      // drei Brandungslinien, die auf den Strand zulaufen und dort auslaufen
      float foam = 0.; for (int i=0;i<3;i++){ float ph = fract(t*.07+float(i)/3.+noise(p*.05)*.5), at = mix(1.35,-.02,ph); foam += (1.-smoothstep(.02,.05+.10*ph,abs(d-at-(noise(p*.7+t*.2)-.5)*.16)))*smoothstep(0.,.35,ph)*(1.-smoothstep(.9,1.,ph)); }
      float lace = smoothstep(.35,.6,noise(p*2.2+t*.15)); foam = foam*(.45+.55*lace) + (1.-smoothstep(.03,.10,d+.05*(n-.7)))*.75;
      c = mix(c,vec3(.95,1.,1.),clamp(foam,0.,1.)*.88);
      float a = mix(.30,.96,smoothstep(0.,1.1,d)); a = max(a,clamp(foam,0.,1.)*.85)*smoothstep(-.1,.0,d);
      ${TAIL} }` });
  const m = new THREE.Mesh(g, mat); m.userData.noSee = true; m.frustumCulled = false; m.renderOrder = 3;
  world.group.add(m);
  // Möwen kreisen über der Brandung
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.16, 0, 0, -0.16, 0.75, 0.05, -0.05]), 3)); wing.computeVertexNormals();
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), birds = [];
  for (let k = 0; k < 14; k++) { const b = new THREE.Group(), l = new THREE.Mesh(wing, white), r = new THREE.Mesh(wing, white); r.scale.x = -1; b.add(l, r); b.scale.setScalar(1.3); b.traverse((o) => { o.userData.noSee = o.userData.noOutline = true; }); world.group.add(b); birds.push({ b, l, r, x: 30 + k * 30, z: 392 - (k > 11 ? 90 : 0), a: k * 1.7, R: 7 + (k % 4) * 3, y: 5.5 + (k % 3) * 1.6 }); }
  world.animated.push((dt, t) => { for (const o of birds) { const a = o.a + t * 0.42; o.b.position.set(o.x + Math.cos(a) * o.R, o.y + Math.sin(t * 0.6 + o.a), o.z + Math.sin(a) * o.R); o.b.rotation.y = -a; const f = Math.sin(t * 7 + o.a) * 0.45 * (Math.sin(t * 0.7 + o.a) > -0.2 ? 1 : 0.15); o.l.rotation.z = f; o.r.rotation.z = -f; } });
}

// Moortümpel (dunkel, Blasen, Entengrütze) und zugefrorene Seen (Risse, Glanz)
export function buildPonds(world, h) {
  const U = waterLight(world);
  const make = (body) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: VERT.replaceAll('WAVE', '.25'), fragmentShader: `${HEAD} void main(){ if (d < -.03) discard; ${body} ${TAIL} }` });
  const bog = make(`float n = noise(p*.55+t*.04), s = noise(p*2.6-t*.03); vec3 c = mix(vec3(.10,.15,.09),vec3(.035,.075,.075),smoothstep(.05,.4,d)); c = mix(c,vec3(.20,.27,.08),smoothstep(.55,.7,n)*(.4+.6*s)*.8);
    vec2 ce = floor(p/1.7), f = fract(p/1.7)-.5; float ph = fract(t*.22+hash(ce)); c += vec3(.22,.32,.24)*(1.-smoothstep(.012,.03,abs(length(f)-ph*.4)))*(1.-ph)*step(.72,hash(ce+3.)); c += vec3(.16,.22,.22)*smoothstep(.7,.8,noise(vec2(p.x*.6,p.y*2.)+t*.12)); float a = mix(.5,.93,smoothstep(0.,.25,d));`);
  const ice = make(`float n = noise(p*.35), e = min(abs(noise(p*.55)-.5),abs(noise(p*.9+9.)-.5)*1.3); vec3 c = mix(vec3(.36,.62,.82),vec3(.62,.82,.94),n); c = mix(c,vec3(.93,.98,1.),1.-smoothstep(.0,.022,e)); c = mix(c,vec3(.9,.95,1.),smoothstep(.6,.78,noise(p*.22+4.))*.75); c += vec3(.3)*smoothstep(.93,.99,noise(p*4.)*(.75+.25*sin(t*1.6+p.x))); float a = .94*smoothstep(-.03,.03,d);`);
  for (const o of PONDS) {
    const R = o.r + (o.ice ? 1.2 : 2.6), g = new THREE.CircleGeometry(R, 40, 0); const rings = [new Float32Array([0, 0, 0])], idx = [], N = 32, M = 9;
    for (let j = 1; j <= M; j++) { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) a.set([Math.cos(k / N * 6.2832) * R * j / M, 0, Math.sin(k / N * 6.2832) * R * j / M], k * 3); rings.push(a); }
    for (let k = 0; k < N; k++) { idx.push(0, 1 + (k + 1) % N, 1 + k); for (let j = 1; j < M; j++) { const a = 1 + (j - 1) * N, b = a + N, k1 = (k + 1) % N; idx.push(a + k, a + k1, b + k, b + k, a + k1, b + k1); } }
    const y = o.ice ? o.y + 0.04 : o.y - 0.02, pos = new Float32Array((1 + N * M) * 3), dep = new Float32Array(1 + N * M); let q = 0;
    for (const ring of rings) for (let i = 0; i < ring.length; i += 3, q++) { const x = o.x + ring[i], z = o.z + ring[i + 2]; pos.set([x, y, z], q * 3); dep[q] = y - h(x, z); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.BufferAttribute(dep, 1)); g.setIndex(idx); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, o.ice ? ice : bog); m.userData.noSee = true; m.renderOrder = 2; world.group.add(m);
  }
}

// Nebelbänke ziehen durch Moor und Wald, Lichtstrahlen fallen tagsüber durchs Blätterdach
export function buildMist(world, h) {
  const r = mulberry32(6060), c = makeCanvas(128, 128), g = c.getContext('2d');
  for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = r() * 30, R = 14 + r() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  // weich auslaufender Rand, sonst sieht man die Kante der Fläche
  g.globalCompositeOperation = 'destination-in'; const rim = g.createRadialGradient(64, 64, 18, 64, 64, 62); rim.addColorStop(0, '#000'); rim.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rim; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c), banks = [], quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const mats = { moor: '#b4c4a6', forest: '#78b0a6', frost: '#eef6ff' }, M = {};
  for (const k in mats) M[k] = new THREE.MeshBasicMaterial({ map: tex, color: mats[k], transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  for (let k = 0; k < 900 && banks.length < 105; k++) {
    const x = 12 + r() * (WORLD - 24), z = 12 + r() * 205, zone = zoneAt(x, z);
    if (!M[zone] || (zone === 'frost' && r() < 0.6)) continue;
    const m = new THREE.Mesh(quad, M[zone]), s = 11 + r() * 13;
    m.position.set(x, Math.max(h(x, z), h(x + s * 0.35, z), h(x - s * 0.35, z), h(x, z + s * 0.25), h(x, z - s * 0.25)) + 0.5 + r() * 0.8, z); m.scale.set(s, 1, s * 0.7); m.rotation.y = r() * 6.28; m.renderOrder = 6; m.userData.noSee = true;
    world.group.add(m); banks.push({ m, x, z, a: r() * 6.28 });
  }
  world.animated.push((dt, t, f) => {
    const L = 0.3 + 0.7 * (world.waterU?.uLight.value ?? 1);
    for (const k in M) { M[k].color.set(mats[k]).multiplyScalar(L); M[k].opacity = k === 'moor' ? 0.62 : k === 'forest' ? 0.38 : 0.3; }
    for (const b of banks) { b.m.visible = !f || Math.abs(b.x - f.x) + Math.abs(b.z - f.z) < 95; if (b.m.visible) { b.m.position.x = b.x + Math.sin(t * 0.07 + b.a) * 5; b.m.position.z = b.z + Math.cos(t * 0.05 + b.a) * 3; } }
  });
  // Lichtstrahlen
  const sc = makeCanvas(64, 128), sg = sc.getContext('2d'), v = sg.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.25, 'rgba(255,255,255,.75)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = v; sg.fillRect(0, 0, 64, 128); sg.globalCompositeOperation = 'destination-in'; const e = sg.createLinearGradient(0, 0, 64, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = e; sg.fillRect(0, 0, 64, 128);
  const beam = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), color: '#d8f0a8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), pool = new THREE.MeshBasicMaterial({ map: glowTex('#d8f0a8'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const shaft = new THREE.PlaneGeometry(1, 1), lit = [];
  for (let k = 0; k < 600 && lit.length < 34; k++) {
    const x = 14 + r() * 100, z = 92 + r() * 110;
    if (zoneAt(x, z) !== 'forest' || lit.some((l) => Math.hypot(l[0] - x, l[1] - z) < 11)) continue;
    lit.push([x, z]); const y = h(x, z);
    for (let q = 0; q < 3; q++) { const m = new THREE.Mesh(shaft, beam), w = 1 + r() * 1.6; m.scale.set(w, 13, 1); m.position.set(x + (q - 1) * 1.3 - 2, y + 5.6, z + (q - 1) * 0.5); m.rotation.set(0, (q - 1) * 0.35, -0.36); m.renderOrder = 7; m.userData.noSee = true; world.group.add(m); }
    const p = new THREE.Mesh(quad, pool); p.scale.set(6.5, 1, 5); p.position.set(x, y + 0.12, z); p.renderOrder = 4; p.userData.noSee = true; world.group.add(p);
  }
  world.animated.push((dt, t) => { const L = smoothstep(0.55, 0.95, world.waterU?.uLight.value ?? 1), s = 1 + Math.sin(t * 0.5) * 0.15; beam.opacity = 0.3 * L * s; pool.opacity = 0.34 * L * s; });
}

// Pflanzen und Felsen der Regionen
export function buildPlants(world, byType) {
  for (const items of Object.values(byType)) {
    const P = PLANTS[items[0].t];
    if (P) world.addInstanced(items, P.geo(items[0].v ?? 0), { shadow: !!P.shadow, colorVar: P.vary || 0 });
  }
  const ice = world.map.decor.filter((d) => d.t === 'icecrystal');
  world.iceMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a72b8', emissiveIntensity: 0.45 });
  for (const v of [0, 1, 2]) world.addInstanced(ice.filter((d) => d.v === v), iceCrystalGeo(5 + v, 1.7 + v * 0.35, 0.55, v), { mat: world.iceMat });
}

// Bewegte und leuchtende Teile der neuen Wahrzeichen. Rückgabe: Form (oder null)
export function dressLandmark(world, d, g, glow) {
  const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (d.t === 'iceThrone') {
    put(iceThroneGeo(), world.iceMat); glow('#9fd8ff', 13, 0, 5, 0, 0.45); glow('#e0f4ff', 5, 0, 8.5, 0, 0.5);
    const ring = []; for (let k = 0; k < 9; k++) { const m = put(iceCrystalGeo(1, 0.7, 0, k), world.iceMat); ring.push(m); }
    world.animated.push((dt, t) => ring.forEach((m, k) => { const a = t * 0.35 + k / 9 * 6.283; m.position.set(Math.cos(a) * 5.6, 4 + Math.sin(t + k * 2) * 0.7, Math.sin(a) * 5.6); m.rotation.y = t + k; }));
  } else if (d.t === 'heartTree') {
    const heart = glow('#8affc0', 7, 0, 2.6, 0.6, 0.9), core = glow('#f0ffd0', 2.6, 0, 2.6, 0.8, 1); glow('#5fe0c0', 12, 0, 1, 0, 0.35);
    world.animated.push((dt, t) => { const b = Math.pow(Math.max(0, Math.sin(t * 2.1)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 2.1 - 0.7)), 6); heart.material.opacity = 0.45 + b * 0.5; core.scale.setScalar(2.2 + b * 1.4); });
  } else if (d.t === 'greatMaple') for (const [a, h] of [[0.6, 2.2], [2.2, 1.5], [3.7, 2.6], [5.2, 1.8]]) glow('#ffc86a', 1.9, Math.cos(a) * 3.4, 7.8 - h, Math.sin(a) * 3.4, 0.75, true);
  else if (d.t === 'chapel') { glow('#ffc86a', 3.4, -2.7, 1.5, 0.2, 0.5); glow('#9fe0b0', 8, 0, 1.4, 0, 0.3); }
  else if (d.t === 'pier') for (const z of [11, 29]) for (const s of [-1, 1]) glow('#ffe9a0', 1.8, s * 1.4, 3.1, z, 0.7);
  else if (d.t === 'lighthouse') {
    glow('#fff0b0', 5, 0, 13.6, 0, 0.9);
    const m = new THREE.MeshBasicMaterial({ color: '#ffeeb0', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), sc = makeCanvas(128, 64), q = sc.getContext('2d'), im = q.createImageData(128, 64);
    // Lichtkegel, der nach außen breiter und schwächer wird, mit weichen Rändern
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const u = x / 127, w = 0.06 + u * 0.92, e = Math.abs(y - 31.5) / 31.5 / w; im.data.set([255, 255, 255, 255 * Math.max(0, 1 - e * e) ** 2 * (1 - u) ** 1.2], (y * 128 + x) * 4); }
    q.putImageData(im, 0, 0); m.map = new THREE.CanvasTexture(sc);
    const cone = new THREE.PlaneGeometry(36, 11); cone.rotateX(-Math.PI / 2); cone.translate(18, 0, 0);
    const piv = new THREE.Group(); piv.position.y = 13.6; for (const a of [0, Math.PI]) { const c = new THREE.Mesh(cone, m); c.rotation.y = a; c.userData.noSee = c.userData.noOutline = true; piv.add(c); } g.add(piv);
    world.animated.push((dt, t) => { piv.rotation.y = t * 0.5; m.opacity = 0.12 + 0.6 * (1 - (world.waterU?.uLight.value ?? 1)); });
  }
  return regionLandmark(d.t);
}
