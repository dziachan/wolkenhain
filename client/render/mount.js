// Blick nach +Z. Jedes bewegliche Teil ist ein einzelnes Netz mit Vertexfarben.
// Nur die Gelenke werden pro Tier geklont, die Geometrie bleibt im Modellvorrat.
import * as T from 'three';
import { MOUNTS } from '../../shared/data/mounts.js';

const sides = [-1, 1], up = new T.Vector3(0, 1, 0);
const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 28, specular: 0x15141d });
const spheres = new Map(), models = new Map();
const vec = p => new T.Vector3(p[0], p[1], p[2]);
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

class Part {
  pos = [];
  colors = [];
  indices = [];

  vertex(p, color, light = 1) {
    this.pos.push(p.x, p.y, p.z);
    const c = new T.Color(color);
    this.colors.push(c.r * light, c.g * light, c.b * light);
  }

  oval(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, n = 12) {
    if (!spheres.has(n)) spheres.set(n, new T.SphereGeometry(1, n, Math.ceil(n * .7)));
    const g = spheres.get(n), start = this.pos.length / 3;
    const v = new T.Vector3(), scale = new T.Vector3(w, h, d), center = new T.Vector3(x, y, z);
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i);
      const shade = .91 + .21 * v.y;
      this.vertex(v.multiply(scale).applyQuaternion(q).add(center), c, shade);
    }
    for (const i of g.index.array) this.indices.push(start + i);
  }

  // Querschnitte entlang einer gebogenen Achse. Radius und Farbe können je Ring wechseln.
  sweep(c, path, n = 8, flat = 1) {
    const points = path.map(vec);
    let axis;
    for (let j = 0; j < path.length; j++) {
      const t = points[Math.min(j + 1, path.length - 1)].clone().sub(points[Math.max(0, j - 1)]).normalize();
      if (!axis) axis = Math.abs(t.y) > .94 ? new T.Vector3(1, 0, 0) : up.clone();
      const b = t.clone().cross(axis).normalize();
      axis = b.clone().cross(t);
      const k = this.pos.length / 3;
      for (let i = 0; i < n; i++) {
        const [u, v] = polar(i * 2 * Math.PI / n, path[j][3]);
        this.vertex(points[j].clone().addScaledVector(axis, u).addScaledVector(b, v * flat),
          path[j][4] ?? c, .94 + .18 * Math.cos(i * 2 * Math.PI / n));
        if (j) {
          const a = k + i, next = k + (i + 1) % n;
          this.indices.push(a - n, next - n, a, a, next - n, next);
        }
      }
    }
  }

  line(c, r, points) { this.sweep(c, points.map(p => [...p, r]), 6); }

  // Facetten mit getrennten Kanten für harte Lichtreflexe.
  crystal(a, b, r, tint = 0x8be4ff) {
    const base = vec(a), delta = vec(b).sub(base);
    const axis = delta.clone().normalize();
    const cross = axis.clone().cross(Math.abs(axis.y) > .95 ? new T.Vector3(1, 0, 0) : up).normalize();
    const side = axis.clone().cross(cross);
    const rim = i => {
      const [x, y] = polar(i * Math.PI / 3, r);
      return base.clone().addScaledVector(delta, .28).addScaledVector(cross, x).addScaledVector(side, y);
    };
    for (let i = 0; i < 6; i++) {
      const k = this.pos.length / 3, light = [1.35, .91, .62, 1.05, .72, 1.5][i];
      this.vertex(base, 0x24649b);
      this.vertex(rim(i), tint, light);
      this.vertex(rim(i + 1), 0x97afff, light);
      this.vertex(vec(b), 0xefffff, light);
      this.indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }

  attach(parent, name, x = 0, y = 0, z = 0) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

const ivory = 0xfffaff, ink = 0x211926, wool = 0xfff6e5, cream = 0xffe6d2;
const steel = 0x748299, slate = 0x505973, silver = 0xdfe9fa, rune = 0xfff3cd;
const blue = 0x53bde7, deep = 0x317eb5, frost = 0xb5f6ff;

function eyes(p, s, x, y, z, radius, yaw, dragon = false) {
  // Dunkler Wimpernrand, Iris mit hellem Unterrand und zwei Lichtpunkten.
  const layer = (c, u, v, w, h, depth, dz) => {
    dz *= .73;
    const dx = (u * Math.cos(yaw) + s * dz * Math.sin(yaw)) * radius;
    const off = (dz * Math.cos(yaw) - s * u * Math.sin(yaw)) * radius;
    p.oval(c, s * x + dx, y + v * radius, z + off, w * radius, h * radius, depth * radius * .78, 0, s * yaw, 0, 16);
  };
  layer(ink, 0, .055, .96, 1.08, .39, 0);
  layer(ivory, 0, -.025, .9, 1, .37, .07);
  layer(dragon ? 0x005578 : 0x42242b, -s * .08, .02, .77, .97, .35, .16);
  layer(dragon ? 0x25faff : 0xc07b44, -s * .08, -.204, .69, .71, .31, .23);
  layer(dragon ? 0x0387bf : 0x1c1221, -s * .09, .18, .684, .83, .28, .31);
  layer(0xffffff, -.31, .46, .209, .225, .09, .56);
  layer(0xffffff, .31, -.33, .10, .105, .055, .53);
}

function smile(p, lamb) {
  const z = lamb ? .628 : .739;
  p.oval(lamb ? 0xda797b : ink, 0, -.108, z, lamb ? .075 : .103, .061, .055);
  p.oval(lamb ? 0xffb7ac : 0x787581, -.02, -.084, z + .049, .029, .011, .008);
  p.line(ink, .009, [[0, -.13, z + .018], [0, -.193, z + .008]]);
  for (const s of sides) {
    p.sweep(ink, [[0, -.19, z + .01, .01], [s * .056, -.216, z, .011],
      [s * .11, -.216, z - .02, .01], [s * .158, -.185, z - .048, .001]]);
  }
}

function lambHead(body) {
  const p = new Part();
  p.oval(cream, 0, 0, 0, .68, .59, .553, 0, 0, 0, 28);
  p.oval(0xffeed9, 0, -.165, .478, .264, .168, .154);
  smile(p, true);
  for (const s of sides) {
    eyes(p, s, .266, .006, .502, .163, .36);
    p.oval(0xffb3a5, s * .404, -.166, .414, .126, .078, .022, .32, s * .69, 0, 16);
    p.sweep(0x9a6057, [[s * .158, .247, .481, .002], [s * .234, .277, .449, .018],
      [s * .302, .269, .42, .015], [s * .354, .239, .402, .002]]);
    for (let i = 0; i < 2; i++) {
      p.sweep(ink, [[s * .364, .083 + i * .027, .495, .017], [s * .45, .116 + i * .047, .469, .002]]);
    }
  }
  p.oval(wool, 0, .295, -.096, .72, .424, .623, 0, 0, 0, 20);
  for (let j = 0; j < 3; j++) {
    const n = [14, 11, 6][j];
    for (let i = 0; i < n; i++) {
      const [x, z] = polar((i + j * .5) * 2 * Math.PI / n, [.559, .456, .26][j]);
      const r = .165 + .021 * Math.cos(7 * i + j);
      p.oval(wool, x * 1.1, .332 + .143 * j + .033 * Math.sin(i * 8), z - .079, r, r, r, 0, 0, 0, 10);
    }
  }
  const head = p.attach(body, 'head', 0, 1.55, 1.05);
  for (const s of sides) {
    const e = new Part();
    e.oval(wool, s * .276, -.095, 0, .382, .158, .144, 0, 0, -s * .34, 18);
    e.oval(0xffae9d, s * .305, -.128, .071, .301, .104, .093, 0, 0, -s * .34, 18);
    e.attach(head, 'ear' + s, s * .526, .105, 0);
  }
}

// Verschlungene Mondrauten auf Stirn und Flanken.
function knot(p, point, r) {
  const stroke = (...points) => p.line(rune, r * .085, points.map(([x, y]) => point(x * r, y * r)));
  stroke([0, 1], [.64, .52], [.68, .33], [0, -.19], [-.68, .33], [-.64, .52], [0, 1]);
  stroke([0, .62], [.43, .32], [0, -.04], [.38, -.34], [0, -.88], [-.38, -.34],
    [0, -.04], [-.43, .32], [0, .62]);
  stroke([0, .62], [0, -.88]);
}

function wolfHead(body) {
  const p = new Part();
  p.oval(steel, 0, .044, -.028, .729, .663, .593, 0, 0, 0, 28);
  for (const s of sides) {
    p.oval(ivory, s * .301, -.062, .36, .262, .39, .219, -.124, s * .48, -s * .12, 20);
    p.oval(ivory, s * .246, -.216, .174, .424, .268, .415, 0, 0, s * .23, 18);
    for (let i = 0; i < 4; i++) {
      const y = .098 - i * .115, x = .85 - .034 * i;
      p.sweep(i < 2 ? steel : ivory, [[s * .44, y + .02, .02, .223],
        [s * .641, y - .032, .044, .146], [s * x, y - .062, .028, .002]], 9, 1.45);
    }
    eyes(p, s, .288, .016, .552, .164, .385);
  }
  p.oval(ivory, 0, -.19, .491, .308, .195, .248, 0, 0, 0, 20);
  smile(p, false);
  knot(p, (x, y) => [x, .399 + y, -.015 + .594 * Math.sqrt(1 - (x / .729) ** 2 - ((.355 + y) / .663) ** 2)], .19);
  const head = p.attach(body, 'head', 0, 1.538, 1.055);
  for (const s of sides) {
    const e = new Part();
    e.sweep(slate, [[0, -.08, 0, .243], [s * .06, .16, 0, .256],
      [s * .162, .46, -.02, .12], [s * .205, .565, -.026, .035], [s * .21, .583, -.03, 0]], 12, .635);
    e.sweep(0xffe3d6, [[s * .043, .048, .064, .14], [s * .074, .174, .096, .174],
      [s * .161, .351, .052, .083], [s * .193, .462, .044, 0]], 12, .562);
    for (let j = -1; j <= 1; j++) {
      e.sweep(ivory, [[s * .077, .05, .153, .088], [s * (.08 + .114 * j), .283 - .055 * Math.abs(j), .196, 0]]);
    }
    e.attach(head, 'ear' + s, s * .395, .369, -.046);
  }
}

function dragonHead(body) {
  const p = new Part();
  p.oval(blue, 0, .04, 0, .603, .514, .641, 0, 0, 0, 26);
  p.oval(frost, 0, -.233, .431, .407, .158, .413, 0, 0, 0, 20);
  p.oval(blue, 0, -.121, .462, .427, .233, .441, 0, 0, 0, 22);
  for (const s of sides) {
    eyes(p, s, .376, .045, .452, .143, .75, true);
    p.sweep(0x75dafa, [[s * .198, .156, .582, .022], [s * .365, .249, .43, .082],
      [s * .502, .274, .281, .086], [s * .678, .32, .09, 0]]);
    p.oval(deep, s * .148, -.054, .851, .036, .021, .034, 0, s * .39, s * .29);
    p.sweep(0x19547d, [[0, -.231, .855, .009], [s * .193, -.223, .812, .01],
      [s * .329, -.196, .706, .011], [s * .406, -.144, .59, .001]]);
    p.crystal([s * .231, .326, -.04], [s * .57, .857, -.365], .163);
    p.crystal([s * .356, .195, -.13], [s * .804, .554, -.446], .149);
    p.crystal([s * .43, .076, -.126], [s * .865, .204, -.425], .14);
    p.crystal([s * .429, -.087, -.123], [s * .796, -.078, -.447], .112);
    p.crystal([s * .245, .364, .228], [s * .343, .667, .076], .084);
    p.crystal([s * .472, -.105, .238], [s * .686, -.007, -.037], .08);
  }
  for (let i = 0; i < 3; i++) {
    p.crystal([0, .19 + .127 * i, .56 - .219 * i], [0, .46 + .234 * i, .432 - .312 * i], .075 + .03 * i);
  }
  p.attach(body, 'head', 0, 1.816, 1.416);
}

// Zwischen den Flügelfingern spannt sich eine beidseitig sichtbare, gebogene Flughaut.
function wing(body, s) {
  const p = new Part();
  const wrist = [s * .526, .573, -.262];
  const tips = [[s * 1.314, .781, -.889], [s * 1.175, .351, -1.007],
    [s * .932, .062, -.944], [s * .342, -.091, -.608]];
  for (let i = 0; i < tips.length; i++) {
    const a = vec(tips[i]), b = vec(tips[i + 1] || tips[i]), w = vec(wrist);
    const rib = [[...wrist, .062]];
    for (let j = 0; j <= 10; j++) {
      const t = j / 10;
      const v = w.clone().lerp(a, t);
      v.y += Math.sin(t * Math.PI) * .101;
      if (j) rib.push([...v.toArray(), (.048 - .046 * t) * (i ? 1 : 1.7)]);
      if (i === tips.length - 1) continue;
      for (let k = 0; k <= 6; k++) {
        const u = k / 6, curve = Math.sin(Math.PI * u);
        const point = v.clone().lerp(w.clone().lerp(b, t), u);
        point.y += u * Math.sin(t * Math.PI) * .101 + curve * t * .044;
        point.lerp(w, curve * t * t * .168);
        const color = new T.Color(0x227ab4).lerp(new T.Color(0xa6a7fc), t * t);
        const idx = p.pos.length / 3;
        p.vertex(point, color, .64 + .55 * curve);
        if (j && k) p.indices.push(idx - 8, idx - 7, idx, idx - 8, idx, idx - 1);
      }
    }
    p.sweep(i ? 0x7ce8ff : frost, rib);
  }
  p.sweep(blue, [[0, 0, 0, .121], [s * .28, .136, -.123, .087], [...wrist, .073]]);
  p.crystal([s * .45, .482, -.205], [s * .559, .836, -.348], .066);
  const mesh = p.attach(body, 'wing' + s, s * .323, 1.209, -.413);
  mesh.material = material.clone();
  mesh.material.side = T.DoubleSide;
}

function dragonBody(p, tail) {
  p.oval(blue, 0, 1, -.06, .498, .487, .953, 0, 0, 0, 22);
  p.sweep(blue, [[0, .803, .395, .429], [0, 1.047, .667, .463],
    [0, 1.389, .943, .36], [0, 1.772, 1.235, .361]], 18);
  for (let i = 0; i < 6; i++) {
    p.oval(i % 2 ? 0xe9f7ff : 0xc3ebff, 0, .724 + i * .148, .816 + .096 * i,
      .331 - i * .019, .218, .167, .526, 0, 0, 16);
  }
  for (let i = 0; i < 4; i++) {
    p.crystal([0, 1.23 + i * .142, .548 + i * .103], [0, 1.426 + i * .142, .361 + i * .103], .096);
  }
  for (const s of sides) {
    // Helle Schuppen an Hals und Flanke.
    for (let i = 0; i < 4; i++) {
      const z = .693 + i * .109, y = 1.065 + .114 * i, x = s * (.453 - .036 * i);
      p.sweep(0x74d9f7, [[x * .89, y + .084, z, .046], [x, y, z, .117], [x, y - .109, z, .006]], 6, .9);
    }
    for (let i = -1; i <= 1; i++) {
      p.crystal([s * .433, 1.151, i * .18], [s * .466, .915, i * .18 - .05], .083, 0x6bedff);
    }
  }
  tail.sweep(blue, [[0, 0, 0, .375], [0, -.03, -.34, .337], [.035, -.126, -.686, .259],
    [.09, -.173, -1.014, .182], [.19, -.087, -1.306, .123], [.29, .146, -1.484, .087],
    [.355, .474, -1.51, .051]], 14);
  for (let i = 0; i < 5; i++) {
    const x = .013 * i * i, y = .245 - .09 * i, z = -.192 - .212 * i;
    tail.crystal([x, y, z], [x, y + .24 - i * .022, z - .177], .092 - .009 * i);
  }
  tail.crystal([.289, .143, -1.482], [.423, .802, -1.573], .146);
  for (const s of sides) tail.crystal([.289, .159, -1.48], [.373 + .228 * s, .596, -1.557], .098);
}

function lambBody(p, tail) {
  p.oval(wool, 0, 1, 0, .478, .461, .876, 0, 0, 0, 20);
  for (let i = -3; i <= 3; i++) {
    const r = Math.sqrt(1 - (i / 4) ** 2);
    for (let j = 0; j < 10; j++) {
      const [x, y] = polar((j + .5 * i) * Math.PI / 5, r * .384);
      p.oval(wool, x, 1 + y, i * .243, .186, .19, .211, 0, 0, 0, 9);
    }
  }
  tail.oval(wool, 0, .074, -.193, .19, .208, .166);
  tail.oval(wool, 0, -.016, -.265, .144, .134, .145);
}

function wolfBody(p, tail) {
  p.oval(steel, 0, 1, 0, .468, .481, .993, 0, 0, 0, 24);
  p.oval(ivory, 0, .856, .163, .431, .365, .839);
  p.oval(silver, 0, 1.067, .628, .517, .518, .48);
  for (let i = -4; i <= 4; i++) {
    const [z, x] = polar(.382 * i, .492);
    const y = .458 + .068 * Math.abs(i) + (i % 2 ? .073 : 0);
    p.sweep(ivory, [[x * .79, 1.348, .659 + z * .68, .176],
      [x * 1.04, 1.049, .604 + z, .179], [x * 1.17, y + .214, .609 + z * .976, .13],
      [x * 1.086, y + .093, .584 + z * .97, .076], [x * .953, y, .536 + z * 1.047, 0]]);
  }
  for (const s of sides) {
    knot(p, (x, y) => [s * (.47 * Math.sqrt(1 - (.16 + x) ** 2 - ((y + .13) / .481) ** 2) + .002),
      1.13 + y, x + .16], .151);
  }
  tail.sweep(steel, [[0, 0, 0, .14], [.036, .168, -.313, .229], [.083, .344, -.494, .309],
    [.122, .551, -.542, .304], [.15, .658, -.515, .26, silver], [.193, .774, -.443, .225, ivory],
    [.233, .918, -.331, .144, ivory], [.217, 1.073, -.074, 0, ivory]], 15);
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const x = .124 + s * (.195 + .018 * j);
      tail.sweep(ivory, [[x, .451 + .021 * j, -.625 + .123 * j, .088, steel],
        [x + s * .015, .658, -.651 + .154 * j, .116, silver],
        [x + s * .038, .759, -.577 + .16 * j, .084],
        [x + s * .064, .845 + .051 * j, -.433 + .189 * j, 0]]);
    }
  }
}

const hipY = .883;
function leg(body, model, s, front) {
  const p = new Part(), lamb = model === 'lamm', wolf = model === 'wolf';
  const color = lamb ? cream : wolf ? silver : blue;
  const r = lamb ? .142 : .176;
  p.sweep(color, [[0, .03, 0, r], [0, -.263, -.027, r],
    [0, -.432, front ? -.028 : -.107, r * .895], [0, -.58, -.026, r * .82, wolf ? ivory : color],
    [0, -.767, 0, r * .74, wolf ? ivory : color]], 12);
  if (lamb) {
    p.oval(wool, 0, -.157, 0, .206, .309, .206);
    for (const a of sides) p.oval(0x513038, a * .065, -.785, .032, .086, .103, .152);
  } else {
    const rad = front ? .207 : .255;
    p.oval(wolf ? steel : deep, 0, .004, 0, rad, .369, rad * 1.11, 0, 0, 0, 18);
    if (wolf) {
      knot(p, (x, y) => [s * (rad * Math.sqrt(1 - (x / (rad * 1.11)) ** 2 - (y / .369) ** 2) + .004), y, x], .202);
    } else {
      for (let i = 0; i < 3; i++) {
        const y = .149 - .126 * i;
        p.sweep(blue, [[s * .079, y + .117, 0, .167], [s * .119, y, 0, .158],
          [s * (rad + .025), y - .169, -.035, 0]], 7);
      }
    }
    const foot = wolf ? ivory : blue;
    p.oval(foot, 0, -.734, .058, .194, .144, .233);
    for (let j = -1; j <= 1; j++) {
      const z = .202 - Math.abs(j) * .029;
      p.oval(foot, j * .116, -.788, z, .089, .096, .128);
      if (!wolf) p.crystal([j * .113, -.785, z + .064], [j * .14, -.871, z + .226], .062);
    }
  }
  const mesh = p.attach(body, 'leg', s * (lamb ? .264 : .338), hipY, front ? .549 : -.536);
  mesh.userData.phase = (s < 0) === front ? Math.PI : 0;
  mesh.userData.front = front;
  mesh.userData.toe = lamb ? .032 : .184;
}

function build(model) {
  const p = new Part(), tail = new Part(), root = new T.Group();
  const dragon = model === 'drache', lamb = model === 'lamm';
  const seat = lamb ? 1.557 : 1.478;
  if (model==='wolke') {
    for(let i=0;i<11;i++) {
      const a=i*2.4,r=i/11;
      p.oval(i%3===0?0xc0e2ff:0xfffdf1,Math.cos(a)*r,1-r*.32,Math.sin(a)*r*1.35,.67,.54-.15*r,.77);
    }
    for(const s of sides) for(let i=0;i<4;i++)
      p.oval(0x99dbff,s*(.42+.13*i),.76-.12*i,-1.2-.26*i,.22,.21,.65,.38);
    p.attach(root,'body').userData.seat=1.5;
    return root;
  }
  if (dragon) dragonBody(p, tail);
  else if (lamb) lambBody(p, tail);
  else wolfBody(p, tail);
  // Satteldecke mit Keder, Ledersitz.
  p.oval(0xe9b86a, 0, seat - .184, -.076, .498, .198, .415, 0, 0, 0, 20);
  p.oval(dragon ? 0x254588 : lamb ? 0xc04956 : 0x286571, 0, seat - .142, -.076, .486, .173, .387, 0, 0, 0, 20);
  p.oval(0x693a31, 0, seat - .054, -.076, .39, .117, .306);
  const body = p.attach(root, 'body');
  body.userData.seat = seat + .04;
  tail.attach(body, 'tail', 0, dragon ? .963 : 1.063, -.788);
  if (dragon) dragonHead(body);
  else if (lamb) lambHead(body);
  else wolfHead(body);
  for (const s of sides) {
    if (dragon) wing(body, s);
    leg(body, model, s, true);
    leg(body, model, s, false);
  }
  return root;
}

export class Mount {
  constructor(id) {
    const model = id==='wolke' ? id : MOUNTS[id]?.model || 'lamm';
    if (!models.has(model)) models.set(model, build(model));
    this.id = id;
    this.root = models.get(model).clone();
    this.bob = this.root.getObjectByName('body');
    this.head = this.root.getObjectByName('head');
    this.tail = this.root.getObjectByName('tail');
    this.legs = this.bob.children.filter(o => o.name === 'leg');
    this.dragon = model === 'drache';
    this.joints = sides.map(s => this.root.getObjectByName((this.dragon ? 'wing' : 'ear') + s));
    this.seatY = this.bob.userData.seat;
    this.gspeed = this.dragon ? 9 : model === 'wolf' ? 12 : 13;
    this.phase = this.move = 0;
    this.t = Math.random() * 10;
    this.update(0, false);
  }

  update(dt, moving, flying) {
    this.t += dt;
    if(this.id==='wolke' || (flying && this.dragon)) {
      this.footfall=false;
      this.bob.position.y=.12*Math.sin(this.t*3);
      if(this.dragon) {
        for(const l of this.legs) l.rotation.x=.84;
        for(let i=0;i<2;i++) this.joints[i].rotation.z=sides[i]*(.23+.72*Math.cos(this.t*6));
        this.tail.rotation.y=.23*Math.sin(this.t*3);
      }
      return;
    }
    this.move += ((moving ? 1 : 0) - this.move) * Math.min(1, dt * 10);
    const m = this.move, t = this.t, before = this.phase;
    const ph = this.phase += dt * this.gspeed * m;
    const stride = Math.sin(ph), leap = Math.max(0, stride);
    const idle = Math.sin(t * 2) * (1 - m);
    if (this.dragon) {
      this.footfall = moving && Math.sin(before) > 0 && stride <= 0;
      this.bob.position.y = leap * .219 * m + idle * .01;
      for (const l of this.legs) {
        l.rotation.x = (l.userData.front ? -.567 : .67) * stride * m;
        l.position.y = hipY + Math.min(0, stride) * .068 * m;
      }
    } else {
      this.footfall = moving && Math.floor(before / Math.PI) !== Math.floor(ph / Math.PI);
      this.bob.position.y = Math.abs(stride) * .065 * m + idle * .009;
      // Der Aufsatz der vorderen Pfote fällt mit dem hörbaren Schritt zusammen.
      // In der Standphase die Höhe des Fußes trotz Körperwippen ausgleichen.
      for (const l of this.legs) {
        const angle = ph + l.userData.phase;
        const swing = Math.max(0, -Math.sin(angle));
        const tilt = l.rotation.x = -Math.cos(angle) * .55 * m;
        const drop = (hipY - .1) * (1 - Math.cos(tilt)) - l.userData.toe * Math.sin(tilt);
        l.position.y = hipY - this.bob.position.y - drop + swing * .195 * m;
      }
    }
    for (let i = 0; i < 2; i++) {
      this.joints[i].rotation.z = sides[i] * (this.dragon
        ? .09 * idle + .402 * Math.cos(ph) * m
        : .048 * Math.sin(t * 3 + i) + .124 * Math.sin(ph * 2) * m);
    }
    this.head.rotation.x = -.208 + .034 * idle + .056 * Math.sin(ph * 2) * m;
    this.head.rotation.y = Math.sin(t * 1.1) * .046 * (1 - m);
    this.tail.rotation.y = Math.sin(t * 3) * .212 + stride * .216 * m;
    this.tail.rotation.x = .064 * idle + .093 * Math.sin(ph + .57) * m;
  }

  dispose() { this.root.removeFromParent(); }
}
