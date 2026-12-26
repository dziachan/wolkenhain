// Wolkenhain – Sonderbauten, Ladenschilder und Leben auf den Straßen.
import * as T from 'three';
import { TOWN } from '../../shared/maps.js';
import { NORTH_GATE, PADDOCK } from '../../shared/town.js';
import { MOUNTS } from '../../shared/data/mounts.js';
import { Mount } from './mount.js';
import { part, merge, box, cyl, ico, beam, potParts, archGeo } from './props.js';

const dark = '#432738', wood = '#884938', gold = '#eda846', pale = '#ffedc5';
const stone = '#dba576', slate = '#304260', teal = '#20758a';
const sides = [-1, 1], PI = Math.PI;

// Ein statisches Netz je Baugruppe. Maße relativ zum jeweiligen Gebäude.
class Masonry {
  parts = [];
  block(color, x, y, z, w, h, d, rotation = {}) {
    this.parts.push(part(box(w, h, d), color, { x, y, z, grad: .12, ...rotation }));
  }
  round(color, x, y, z, top, base, height, n = 12, rotation = {}) {
    this.parts.push(part(cyl(top, base, height, n), color, { x, y, z, ...rotation }));
  }
  rod(color, r, a, b) { this.parts.push(beam(a, b, r, color)); }
  add(world, x, z, y = world.map.heightAt(x, z)) {
    const mesh = new T.Mesh(merge(this.parts), world.propMat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.olw = .017;
    world.group.add(mesh);
    return mesh;
  }
}

function spire(m, x, h, radius) {
  m.round(slate, x, h, 0, radius, radius, .19, 8);
  m.round(gold, x, h + .14, 0, radius, radius, .09, 8);
  m.round(teal, x, h + radius * .65, 0, radius * .37, radius, radius * 1.05, 8);
  m.round('#268c9a', x, h + radius * 1.63, 0, .06, radius * .4, radius, 8);
  m.round(gold, x, h + radius * 2.15, 0, .15, .16, .22);
  m.round(gold, x, h + radius * 2.55, 0, 0, .1, radius * .8);
}

function clockGate(world) {
  const m = new Masonry();
  // Durchfahrt mit sichtbaren Keilsteinen, darüber die Uhr.
  m.parts.push(part(archGeo(6, 6.5, 2.15, .64), stone, { z: -1.075 }));
  for (let i = -6; i <= 6; i++) {
    const a = PI * i / 13;
    for (const s of sides) m.block(i ? pale : gold, Math.sin(a) * 3.32, 3.5 + Math.cos(a) * 3.32, s * 1.1,
      .76, i ? .68 : 1, .32, { rz: -a });
  }
  m.block(pale, 0, 8.31, 0, 4.65, 4, 3.3);
  for (const s of sides) {
    const x = 4.3 * s;
    m.block(stone, x, 3.66, 0, 2.65, 8.9, 2.8);
    m.block(pale, x, 4.36, 0, 2.25, 7.2, 2.94);
    m.block(slate, x, .38, 0, 2.9, 1.28, 3.14);
    for (const y of [1.12, 5.85, 7.98]) m.block(gold, x, y, 0, 2.8, .2, 3.1);
    spire(m, x, 8.16, 1.99);
    for (const face of sides) {
      m.parts.push(part(archGeo(.67, 1.19, .14), slate, { x, y: 6.38, z: face * 1.47 - .07 }));
      m.block(teal, x, 4.2, face * 1.56, 1.65, 3.5, .08);
      m.block(gold, x, 2.46, face * 1.62, 1.65, .12, .09);
      m.block(gold, x, 4.38, face * 1.63, .84, .84, .1, { rz: PI / 4 });
      m.block(pale, x, 4.38, face * 1.71, .45, .45, .1, { rz: PI / 4 });
    }
    m.block(stone, 11 * s, 1, 0, 11.6, 4.4, 1.46);
    m.block(pale, 11 * s, 3.14, 0, 11.6, .36, 1.8);
    for (let i = 0; i < 8; i++) {
      const px = s * (6 + i * 1.38);
      m.block(pale, px, 3.64, 0, .82, .76, 1.55);
      m.block(slate, px, 4.04, 0, .92, .16, 1.76);
      if (i % 3 === 1) m.block(pale, px, .92, 0, .8, 4.05, 1.98);
    }
    m.round(pale, 17 * s, 1.93, 0, 1.55, 1.7, 6.1);
    spire(m, 17 * s, 5, 2.04);
    // Zifferblatt auf beiden Seiten des Torturms.
    for (const [radius, z, color] of [[2.03, 1.68, dark], [1.92, 1.78, gold], [1.74, 1.86, pale]]) {
      m.round(color, 0, 8.29, s * z, radius, radius, .14, 36, { rx: PI / 2 });
    }
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6;
      m.block(dark, Math.sin(a) * 1.44, 8.29 + Math.cos(a) * 1.44, 1.96 * s,
        .115, i % 3 ? .24 : .42, .08, { rz: -a });
    }
    m.rod(slate, .1, [0, 8.29, 2 * s], [-.77 * s, 8.82, 2 * s]);
    m.rod(dark, .079, [0, 8.29, 2 * s], [.92 * s, 9.18, 2 * s]);
    m.parts.push(part(ico(.18), gold, { y: 8.29, z: 2 * s }));
  }
  spire(m, 0, 10.36, 2.87);
  m.add(world, TOWN.x, TOWN.z + NORTH_GATE);
}

// Aufgesetzte goldene Piktogramme bleiben auch ohne Namensschilder sichtbar.
function sign(m, kind, x, z) {
  const y = 3.83;
  m.block(dark, x, y + 1.38, z - .62, .16, .18, 1.92);
  for (const s of sides) m.rod(gold, .042, [x + s * .55, y + .81, z], [x, y + 1.42, z]);
  for (const [r, c, d] of [[1.13, dark, 0], [1.07, gold, .07], [.966, '#533044', .14]]) {
    m.round(c, x, y, z + d, r, r, .13, 8, { rx: PI / 2, ry: PI / 8 });
  }
  const stroke = (a, b, c, d, r = .065, color = pale) =>
    m.rod(color, r, [x + a, y + b, z + .265], [x + c, y + d, z + .265]);
  const ring = (a, b, r) => m.parts.push(part(new T.TorusGeometry(r, .065, 6, 16), gold,
    { x: x + a, y: y + b, z: z + .265 }));
  if (kind === 'smith') {
    stroke(-.51, -.51, .49, .49, .114);
    stroke(-.56, .046, -.024, -.5, .09, gold);
    stroke(-.51, -.51, -.66, -.66, .107, gold);
  } else if (kind === 'tailor') {
    for (const s of sides) {
      ring(s * .282, -.358, .203);
      stroke(s * .155, -.204, -s * .412, .574);
    }
  } else if (kind === 'stable') {
    for (const s of sides) {
      stroke(s * .43, .48, s * .47, -.16, .126, gold);
      stroke(s * .47, -.16, s * .239, -.485, .115, gold);
    }
    stroke(-.285, -.478, .285, -.478, .116, gold);
  } else if (kind === 'inn') {
    ring(.326, 0, .287);
    m.block(gold, x - .12, y - .07, z + .28, .71, .86, .1);
    m.block(pale, x - .12, y + .35, z + .28, .8, .22, .15);
  } else if (kind === 'fashion') {
    ring(0, .326, .142);
    for (const s of sides) stroke(0, .14, s * .621, -.281);
    stroke(-.64, -.292, .64, -.292);
  } else {
    // Ähre der Backstube.
    stroke(0, -.64, 0, .591, .062, gold);
    for (const s of sides) for (let j = 0; j < 3; j++) {
      const v = -.339 + j * .245;
      stroke(0, v, s * (.32 - j * .04), v + .24, .093);
    }
  }
}

function shop(world, h, glow) {
  const m = new Masonry(), z = h.d / 2, kind = h.shop;
  const left = kind === 'smith' || kind === 'fashion';
  const x = left ? -2.02 : 2.02;
  sign(m, kind, x, z + 1.237);
  for (const side of sides) {
    m.block(wood, side * (h.w / 2 - .124), 1.43, z + .1, .2, 3, .24);
  }
  m.block(wood, 0, 2.9, z + .1, h.w + .11, .174, .23);
  if (h.floors > 1) {
    for (const side of sides) {
      const u = side * (h.w / 2 - .165);
      m.block(wood, u, 4.12, z + .094, .171, 2.46, .185);
      m.rod(wood, .097, [u, 4.35, z + .148], [u - side * .943, 5.269, z + .148]);
    }
    // Balkonkasten unter den Fenstern.
    const u = left ? 1.67 : -1.67;
    m.block(wood, u, 3.46, z + .28, 2.176, .262, .569);
    m.block(gold, u, 3.52, z + .58, 2.204, .065, .072);
    for (let i = -4; i <= 4; i++) {
      const dx = u + i * .235;
      m.parts.push(part(ico(.221, 0), i % 2 ? '#78a547' : '#446c36', { x: dx, y: 3.602, z: z + .533 }));
      m.parts.push(part(ico(.123, 0), i % 2 ? '#ff7785' : '#fff1bd', { x: dx, y: 3.74, z: z + .673 }));
    }
  }
  if (kind === 'smith') {
    m.block('#914739', x, 2.78, z + .434, 2.46, 5.56, 1.3);
    m.block(stone, x, 5.54, z + .434, 2.71, .32, 1.42);
    m.block(dark, x, 5.7, z + .434, 2.213, .047, .937);
    for (let row = 0; row < 7; row++) {
      for (const side of sides) m.block(row % 2 ? '#b05639' : '#d17448', x + side * 1.133,
        .29 + row * .42, z + 1.112, .341, .39, .212);
    }
    m.parts.push(part(archGeo(1.84, 2.24, .24, .26), slate, { x, y: .32, z: z + 1.039 }));
    m.parts.push(part(archGeo(1.84, 2.24, .12), '#682133', { x, y: .32, z: z + 1.08 }));
    for (let i = -2; i <= 2; i++) {
      m.round('#fc5b27', x + .293 * i, .968, z + 1.31, .035, .34, 1.42 - .31 * Math.abs(i), 6);
      m.round('#ffdb57', x + .293 * i, .742, z + 1.47, 0, .219, .95 - .28 * Math.abs(i), 6);
    }
    m.block(slate, x, .2, z + 1.12, 2.73, .42, 1);
    const fire = glow('#ff7932', 3.36, 1);
    fire.position.set(h.x + x, 1, h.z + z + 1.7);
    world.group.add(fire);
    world.flames.push(fire);
    for (let i = 0; i < 3; i++) {
      const dx = 1.395 + i * .47;
      m.block(slate, dx, .92, z + .49, .206, 1.548, .125);
      m.block(gold, dx, 1.61, z + .49, .473, .115, .169);
      m.block(dark, dx, 1.88, z + .49, .117, .428, .137);
    }
  } else if (kind === 'stable') {
    for (const dx of [-2.26, 0, 2.26]) {
      m.block(dark, dx, 1.25, z + .124, 2.08, 2.46, .22);
      for (let i = -2; i <= 2; i++) m.block(wood, dx + .39 * i, .524, z + .31, .378, 1.12, .19);
      m.block(stone, dx, .558, z + .457, 2, .125, .13, { rz: .46 });
      m.block(gold, dx, 1.046, z + .457, 2.15, .116, .2);
    }
  } else {
    const accent = h.awning;
    // Durchgehende Stoffdächer mit gewelltem Saum.
    const n = 13, w = h.w / n;
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? pale : accent, u = (i - 6) * w;
      m.block(color, u, 2.697, z + .729, w, .102, 1.65, { rx: .321 });
      m.round(color, u, 2.421, z + 1.508, w * .5, w * .5, .146, 12, { rx: PI / 2 });
    }
    if (kind === 'tailor') {
      for (let i = 0; i < 7; i++) {
        const color = [gold, teal, '#a02b56', pale, '#cc6c94', '#46bac3', slate][i];
        m.round(color, -2.9 + i * .355, .836, z + .799, .192, .184, 1.44 + (i % 3) * .17, 8, { rx: .18 });
      }
      m.block(wood, -1.823, .336, z + 1.032, 2.83, .67, .185);
    } else if (kind === 'fashion') {
      for (const s of sides) {
        const dx = 1.6 * s, c = s < 0 ? '#de3972' : '#50b9dc';
        m.round(wood, dx, .722, z + 1, .073, .08, 1.48);
        m.round(gold, dx, .086, z + 1, .364, .39, .142);
        m.round(c, dx, .888, z + 1, .254, .603, .78);
        m.round(c, dx, 1.483, z + 1, .41, .248, .497);
        m.round(pale, dx, 1.248, z + 1, .289, .289, .103);
        m.round(pale, dx, .511, z + 1, .597, .628, .095);
        m.parts.push(part(ico(.212), gold, { x: dx, y: 1.84, z: z + 1 }));
      }
    } else {
      for (const s of sides) m.parts.push(...potParts(0, s * 2.284, 0, z + .77, 1.363));
    }
  }
  m.add(world, h.x, h.z);
}

function paddock(world) {
  const m = new Masonry();
  const { left, right, back, front } = PADDOCK;
  function fence(x, z, dx, dz, n) {
    for (let i = 0; i < n; i++) {
      const px = x + dx * i / n, pz = z + dz * i / n;
      m.block(wood, px, .546, pz, .246, 1.21, .246);
      m.round(gold, px, 1.21, pz, .083, .221, .224, 4, { ry: PI / 4 });
      for (const y of [.342, .891]) m.block('#b66c43', px + dx / (2 * n), y, pz + dz / (2 * n),
        Math.abs(dx) / n + .1, .146, Math.abs(dz) / n + .1);
    }
  }
  fence(left, back, right - left, 0, 5);
  fence(right, back, 0, front - back, 5);
  fence(right, front, left - right, 0, 5);
  fence(left, front, 0, back - front, 5);
  for (const x of [left, right]) m.parts.push(...potParts(1, x, 0, front + .49, 1.28));
  m.add(world, TOWN.x, TOWN.z, 0);
}

function terrace(world, glow) {
  const m = new Masonry();
  for (const x of [-19.5, -15.5]) {
    const z = 5.5;
    m.round(wood, x, .827, z, .926, .955, .177);
    m.round(dark, x, .421, z, .183, .324, .84);
    for (const s of sides) {
      m.round(wood, x + s * 1.189, .375, z, .351, .316, .725);
      m.round(gold, x + s * .447, 1.088, z + .08 * s, .135, .148, .358);
      m.round(pale, x + s * .447, 1.287, z + .08 * s, .144, .143, .075);
    }
    m.round(dark, x, 1.213, z, .156, .183, .529);
    const light = glow('#ff9b40', 1.75, .91);
    light.position.set(TOWN.x + x, 1.447, TOWN.z + z);
    world.group.add(light);
  }
  m.add(world, TOWN.x, TOWN.z);
}

export function furnishTown(world, glow) {
  clockGate(world);
  paddock(world);
  terrace(world, glow);
  for (const h of world.map.houses) if (h.shop) shop(world, h, glow);
  const m = new Masonry();
  // Kontraststreifen am äußeren Rand der Laufwege, an jeder Kreuzung unterbrochen.
  for (const s of sides) {
    for (const [a, b] of [[-26, -8.8], [9, 24]]) {
      for (const [r, w, c] of [[3.46, .22, stone], [3.69, .1, teal]]) {
        m.block(c, s * r, .049, (a + b) / 2, w, .011, b - a);
      }
    }
    for (let i = 0; i < 10; i++) {
      const d = 9.5 + i * 1.58;
      m.block(pale, s * d, .056, -5, 1.51, .013, .28);
      m.block(stone, s * d, .056, -4.74, 1.51, .013, .178);
    }
  }
  const inlay = m.add(world, TOWN.x, TOWN.z);
  inlay.castShadow = false;
  inlay.userData.noOutline = true;
}

export function townLife(world) {
  // Stalltiere sind reine Kulisse, ohne Einfluss auf Besitz, Kämpfe oder die Wegsuche.
  const pen = PADDOCK;
  world.stableAnimals = [];
  for (const [i, id] of Object.keys(MOUNTS).entries()) {
    const animal = new Mount(id);
    world.stableAnimals.push(animal);
    animal.root.scale.setScalar(.78);
    animal.root.traverse(o => { o.userData.noOutline = true; });
    world.group.add(animal.root);
    const cx = TOWN.x + (pen.left + pen.right) / 2, cz = TOWN.z + (pen.back + pen.front) / 2;
    let phase = i * 2 * PI / 3;
    world.animated.push((dt, t) => {
      const pace = Math.min(1, Math.max(0, .8 + Math.sin(t * .53)));
      phase += dt * .461 * pace;
      const x = cx + Math.sin(phase) * 2.92, z = cz - Math.cos(phase) * 2.46;
      animal.root.position.set(x, world.map.heightAt(x, z), z);
      animal.root.rotation.y = Math.atan2(2.92 * Math.cos(phase), 2.46 * Math.sin(phase));
      animal.update(dt, pace > .15, .5, .5);
    });
  }

  // Die Schmetterlinge kreisen paarweise an den beiden Kirschbäumen.
  const wings = new T.InstancedMesh(new T.CircleGeometry(.128, 7),
    new T.MeshBasicMaterial({ side: T.DoubleSide }), 16);
  wings.userData.noOutline = true;
  wings.frustumCulled = false;
  const pivot = new T.Object3D();
  for (let i = 0; i < 16; i++) wings.setColorAt(i, new T.Color(['#fff9a4', '#78ebff', '#fc85a7', '#fffdf1'][i >> 1 & 3]));
  world.group.add(wings);
  world.animated.push((_, t) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + t * .826;
      for (const s of sides) {
        pivot.position.set(TOWN.x + (i < 4 ? -8.4 : 8.4) + 1.72 * Math.cos(a),
          1.731 + .59 * Math.sin(2.15 * a), TOWN.z + .45 + 1.79 * Math.sin(a));
        pivot.rotation.set(-1.13, -a, 0, 'YXZ');
        pivot.rotateY(s * (.51 + .67 * Math.sin(t * 18 + i)));
        pivot.translateX(s * .109);
        pivot.scale.set(.759, 1.1, 1);
        pivot.updateMatrix();
        wings.setMatrixAt(2 * i + (s > 0 ? 1 : 0), pivot.matrix);
      }
    }
    wings.instanceMatrix.needsUpdate = true;
  });
}
