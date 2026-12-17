// A*-Wegfindung auf dem Laufgitter (8 Richtungen, keine Ecken schneiden) + Glättung.

class Heap {
  constructor() { this.a = []; }
  push(n, f) {
    const a = this.a; a.push([f, n]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top[1];
  }
  get size() { return this.a.length; }
}

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

export function findPath(map, sx, sz, tx, tz, maxNodes = 6000) {
  if (map.los(sx, sz, tx, tz) && map.walkable(tx, tz)) return [[tx, tz]];
  const W = map.w;
  let si = Math.floor(sx), sj = Math.floor(sz);
  let ti = Math.floor(tx), tj = Math.floor(tz);
  if (!map.walkableCell(ti, tj)) {
    const [nx, nz] = map.nearestWalkable(tx, tz);
    tx = nx; tz = nz; ti = Math.floor(nx); tj = Math.floor(nz);
    if (!map.walkableCell(ti, tj)) return null;
  }
  if (!map.walkableCell(si, sj)) {
    const [nx, nz] = map.nearestWalkable(sx, sz);
    si = Math.floor(nx); sj = Math.floor(nz);
  }
  const start = sj * W + si, goal = tj * W + ti;
  const g = new Map([[start, 0]]);
  const came = new Map();
  const open = new Heap();
  const h = (i, j) => { const dx = Math.abs(i - ti), dz = Math.abs(j - tj); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  open.push(start, h(si, sj));
  const closed = new Set();
  let n = 0, found = false;
  while (open.size && n++ < maxNodes) {
    const cur = open.pop();
    if (cur === goal) { found = true; break; }
    if (closed.has(cur)) continue;
    closed.add(cur);
    const ci = cur % W, cj = (cur - ci) / W;
    const cg = g.get(cur);
    for (const [di, dj, c] of DIRS) {
      const ni = ci + di, nj = cj + dj;
      if (!map.walkableCell(ni, nj)) continue;
      if (di && dj && (!map.walkableCell(ci + di, cj) || !map.walkableCell(ci, cj + dj))) continue;
      const nk = nj * W + ni;
      const ng = cg + c;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        came.set(nk, cur);
        open.push(nk, ng + h(ni, nj));
      }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = goal; k !== undefined && k !== start; k = came.get(k)) cells.push(k);
  cells.reverse();
  const pts = cells.map((k) => [(k % W) + 0.5, Math.floor(k / W) + 0.5]);
  if (pts.length) pts[pts.length - 1] = [tx, tz];
  // Glätten (String-Pulling)
  const out = [];
  let ax = sx, az = sz, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !map.los(ax, az, pts[j][0], pts[j][1])) j--;
    out.push(pts[j]);
    ax = pts[j][0]; az = pts[j][1];
    i = j + 1;
  }
  return out;
}

// Bewegung mit Gleiten an Hindernissen
export function moveWithCollision(map, x, z, dx, dz) {
  const nx = x + dx, nz = z + dz;
  if (map.walkable(nx, nz)) return [nx, nz];
  if (map.walkable(nx, z)) return [nx, z];
  if (map.walkable(x, nz)) return [x, nz];
  return [x, z];
}
