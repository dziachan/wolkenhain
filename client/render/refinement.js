// Leuchtpunkte auf tatsächlichen Waffenflächen. Eine Geometrie und ein Zeichenaufruf pro Waffe.
import * as THREE from 'three';
import { refineColor } from '../../shared/data/refine.js';

const hulls = new WeakMap();
function lightCloud(mesh) {
  if (hulls.has(mesh)) return hulls.get(mesh);
  const position = mesh.attributes.position;
  const samples = [], points = [];
  let seed = 0;
  // Lange Schneiden und Stabschäfte haben oft nur an den Enden Eckpunkte.
  // Entlang der Dreieckskanten zusätzliche Kandidaten erzeugen.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  const index = mesh.index;
  for (let i = 0; i < (index?.count ?? position.count); i++) {
    const j = i % 3 === 2 ? i - 2 : i + 1;
    a.fromBufferAttribute(position, index ? index.getX(i) : i);
    b.fromBufferAttribute(position, index ? index.getX(j) : j);
    const n = Math.ceil(a.distanceTo(b) / .064);
    for (let k = 0; k < n; k++) {
      mid.lerpVectors(a, b, k / n);
      points.push(mid.x, mid.y, mid.z);
    }
  }
  const pos = new THREE.Float32BufferAttribute(points, 3);
  const dist = new Float32Array(pos.count).fill(Infinity);
  // Weit auseinanderliegende Eckpunkte decken auch die Spitzen und die Parierstange ab.
  for (let k = 0; k < 60; k++) {
    const x = pos.getX(seed), y = pos.getY(seed), z = pos.getZ(seed);
    samples.push(x, y, z, k);
    let far = 0;
    for (let i = 0; i < pos.count; i++) {
      const d = (x - pos.getX(i)) ** 2 + (y - pos.getY(i)) ** 2 + (z - pos.getZ(i)) ** 2;
      if (d < dist[i]) dist[i] = d;
      if (dist[i] > far) { far = dist[i]; seed = i; }
    }
    if (far < 0.005) break;
  }
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('anchor', new THREE.InstancedBufferAttribute(new Float32Array(samples), 4));
  geo.instanceCount = samples.length / 4;
  geo.__keep = true;
  hulls.set(mesh, geo);
  return geo;
}

export function weaponGlow(weapon, level) {
  const mesh = weapon.children.find(m => m.isMesh && m.geometry.attributes.color);
  if (!mesh) return null;
  const u = level / 10;
  const uniforms = {
    time: { value: 0 }, power: { value: Math.sqrt(u) }, hue: { value: new THREE.Color(refineColor(level)) },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, forceSinglePass: true, uniforms,
    vertexShader: `
      uniform float time, power, spread;
      attribute vec4 anchor;
      varying vec2 p;
      varying float flash, strength;
      void main() {
        vec4 v = modelViewMatrix * vec4(anchor.xyz, 1.);
        float scale = length(modelViewMatrix[0].xyz);
        float wave = sin(anchor.y * 8. - time * 4.);
        float phase = time * 3. + anchor.w * 9.17;
        flash = pow(max(0., cos(phase)), 16.) * smoothstep(.3, 1., power);
        strength = (.76 + .2 * wave + .04 * sin(phase)) * power;
        p = position.xy * 2.;
        v.xy += p * scale * spread * (.085 + .17 * power + .044 * flash);
        v.z += scale * .024;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 hue;
      uniform float power;
      varying vec2 p;
      varying float flash, strength;
      void main() {
        float r = length(p);
        if (r > 1.) discard;
        float mist = pow(1. - r, 2.) * (.1 + .21 * power);
        float ray = exp(-46. * min(abs(p.x), abs(p.y))) * pow(1. - r, 3.);
        float star = flash * (ray * 1.6 + exp(-r * 13.));
        gl_FragColor = vec4(mix(hue, vec3(1.), min(1., star)), (mist + star) * strength);
        #include <colorspace_fragment>
      }`,
  });
  // Die beiden langen Bogenarme haben weniger überlappende Lichtpunkte.
  mat.uniforms.spread = { value: weapon.userData.w === 'bow' ? 1.24 : 1 };
  const aura = new THREE.Mesh(lightCloud(mesh.geometry), mat);
  aura.frustumCulled = false;
  aura.renderOrder = 4;
  weapon.add(aura);
  return uniforms.time;
}

// Weiche Schulterlichter, aufsteigende Fäden und konzentrische Ringe am Handgelenk.
const maps = {};
function lightMap(kind) {
  if (maps[kind]) return maps[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const c = canvas.getContext('2d');
  if (kind === 'rays') {
    for (let i = 0; i < 29; i++) {
      const x = (i * 73) % 178 + 6, y = (i * 47) % 80;
      const g = c.createLinearGradient(0, y, 0, 192);
      g.addColorStop(0, '#9deaff00'); g.addColorStop(.7, '#acffff96'); g.addColorStop(1, '#53fcff00');
      c.fillStyle = g; c.fillRect(x, y, 1 + i % 4, 192 - y);
    }
  } else {
    const g = c.createRadialGradient(96, 96, 0, 96, 96, 96);
    const stops = kind === 'ring'
      ? [[0, '#afffff00'], [.54, '#58eaff33'], [.7, '#72efff55'], [.73, '#c6ffffec'], [.76, '#77ebff33'], [.86, '#94efff78'], [.88, '#91ffff11'], [1, '#68dfff00']]
      : [[0, '#fffffffa'], [.25, '#8efeffcb'], [.56, '#3adfff69'], [1, '#309cff00']];
    for (const [t, color] of stops) g.addColorStop(t, color);
    c.fillStyle = g; c.fillRect(0, 0, 192, 192);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.__keep = true;
  return maps[kind] = tex;
}

export function bodyAura(av, level) {
  const lights = [];
  function add(bone, kind, w, h, opacity, y, phase) {
    const mat = new THREE.SpriteMaterial({ map: lightMap(kind), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    // Den Lichtkern bis an die Oberfläche des Körperteils holen. Wände verdecken ihn weiterhin.
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('mvPosition.xy += rotatedPosition;', 'mvPosition.xy += rotatedPosition; mvPosition.z += 0.249;');
    };
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 5;
    sp.position.y = y;
    (bone ? av.bones['mixamorig' + bone] : av.model).add(sp);
    av.attached.push(sp);
    lights.push({ sp, kind, w, h, opacity, y, phase });
  }
  const u = level / 10;
  for (const side of ['Left', 'Right']) {
    const phase = side === 'Left' ? 0 : 1.3;
    add(side + 'Arm', 'mist', .45 + u * .31, .49 + u * .39, .12 + Math.sqrt(u) * .75, 0, phase);
    if (level >= 3) add(side + 'Arm', 'rays', .32 + .15 * u, .56 + u * .68, .31 + .29 * u, 0, phase);
    if (level >= 5) add(side + 'Hand', 'mist', .22 + u * .37, .25 + u * .42, u * .56, .04, phase);
    if (level >= 8) add(side + 'Hand', 'ring', .52 + .07 * (level - 8), .52 + .07 * (level - 8), .94, .04, phase);
    if (level >= 9) add(side + 'Leg', 'mist', .46, .98, u * .74, .15, phase);
  }
  if (level === 10) {
    add(null, 'rays', .88, 2.3, .42, 1.22, 0);
    add(null, 'rays', .67, 2.1, .47, 1.23, 2.2);
  }
  return lights;
}

export function animateAura(lights, t) {
  for (const { sp, kind, w, h, opacity, y, phase } of lights) {
    const k = .94 + .06 * Math.sin(t * 3 + phase);
    const correction = sp.parent.name.endsWith('Hand') ? 1 / sp.parent.scale.y : 1;
    sp.material.opacity = opacity * k;
    sp.scale.set(w * k, h * k, 1).multiplyScalar(correction);
    if (kind === 'rays') {
      sp.center.y = .4;
      sp.position.y = y + .07 * Math.sin(t * 2 + phase);
    }
  }
}
