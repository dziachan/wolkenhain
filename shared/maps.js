// Karten: Oberwelt "Wolkenhain-Tal" und zwei Dungeons.
// Deterministisch generiert — Server und Client erhalten exakt dasselbe Laufgitter.
import { mulberry32, fbm, smoothstep, lerp, distToSegment, clamp } from './rng.js';
import { GATHER } from './data/npcs.js';

export class GameMap {
  constructor(id, name, w, h) {
    this.id = id;
    this.name = name;
    this.w = w;
    this.h = h;
    this.grid = new Uint8Array(w * h); // 1 = begehbar
    this.decor = [];
    this.npcs = [];
    this.spawns = [];   // Oberwelt: {mob, x, z, r, n}
    this.packs = [];    // Dungeon: [[mob,x,z], ...]
    this.portals = [];
    this.isDungeon = false;
  }
  walkableCell(i, j) {
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return false;
    const k = j * this.w + i;
    if (this.grid[k] !== 1) return false;
    // Siegeltore im Dungeon: geschlossen, solange ihre Nummer nicht in doorOpen steht (Server und Client setzen das)
    if (this.doorOf) { const g = this.doorOf[k]; if (g >= 0 && !this.doorOpen?.has(g)) return false; }
    return true;
  }
  walkable(x, z) {
    return this.walkableCell(Math.floor(x), Math.floor(z));
  }
  block(x, z, r = 0.5) {
    const i0 = Math.floor(x - r), i1 = Math.floor(x + r), j0 = Math.floor(z - r), j1 = Math.floor(z + r);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const cx = i + 0.5, cz = j + 0.5;
        if (r <= 0.6 || Math.hypot(cx - x, cz - z) <= r + 0.35) this.grid[j * this.w + i] = 0;
      }
  }
  blockRect(cx, cz, w, d, rot) {
    // gedrehtes Rechteck blockieren
    const c = Math.cos(rot), s = Math.sin(rot);
    const R = Math.ceil(Math.hypot(w, d) / 2) + 1;
    for (let j = Math.floor(cz - R); j <= cz + R; j++)
      for (let i = Math.floor(cx - R); i <= cx + R; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const dx = i + 0.5 - cx, dz = j + 0.5 - cz;
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) <= w / 2 + 0.2 && Math.abs(lz) <= d / 2 + 0.2) this.grid[j * this.w + i] = 0;
      }
  }
  // Jede vom Weg geschnittene Zelle prüfen. Stichproben überspringen schmale
  // Ecken und der Server setzt die Figur beim Laufen an genau diesen Stellen zurück.
  los(x0, z0, x1, z1) {
    if (!this.walkable(x1, z1) || !this.walkable(x0, z0)) return false;
    let i = Math.floor(x0), j = Math.floor(z0);
    const endI = Math.floor(x1), endJ = Math.floor(z1);
    const dx = x1 - x0, dz = z1 - z0, sx = Math.sign(dx), sz = Math.sign(dz);
    while (i !== endI || j !== endJ) {
      // Anteil der Strecke bis zur nächsten senkrechten bzw. waagerechten Gitterlinie.
      const tx = i === endI ? Infinity : (i + (sx > 0 ? 1 : 0) - x0) / dx;
      const tz = j === endJ ? Infinity : (j + (sz > 0 ? 1 : 0) - z0) / dz;
      if (Math.abs(tx - tz) < 1e-10) {
        if (!this.walkableCell(i + sx, j) || !this.walkableCell(i, j + sz)) return false;
        i += sx; j += sz;
      } else if (tx < tz) i += sx;
      else j += sz;
      if (!this.walkableCell(i, j)) return false;
    }
    return true;
  }
  nearestWalkable(x, z) {
    if (this.walkable(x, z)) return [x, z];
    for (let r = 1; r < 12; r++)
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
        if (this.walkable(px, pz)) return [px, pz];
      }
    return [x, z];
  }
  heightAt() {
    return 0;
  }
}

// =====================================================================
// OBERWELT
// =====================================================================
// Weltgröße: Die Oberwelt ist 1,6-mal so groß wie früher (320 × 320). Gebiete, Wege, Lager und Orte werden
// mitgestreckt – weite Felder zum Leveln –, die Stadt selbst behält ihre Größe.
export const WORLD = 320;
const K = WORLD / 200;
const S = (v) => v * K;
export const TOWN = { x: S(100), z: S(150) };
const T = (x, z) => [x - 100 + TOWN.x, z - 150 + TOWN.z];   // Stadt-Koordinaten (altes Raster) -> Welt
export const CAVE = [S(30), S(66)], CRYPT = [S(100), S(17)];
// neue Dungeons (schon in Weltkoordinaten): versunkener Tempel am Glitzersee, Eisfestung am Gebirgsrand im Nordosten
export const TEMPLE = [264, 262], FROST = [298, 100];
export const LAKE = { x: S(151), z: S(170), r: 16 };
export const RESPAWN = { x: TOWN.x, z: TOWN.z - 6 };

export const PATHS = [
  [[100, 150], [100, 128], [97, 110], [100, 90], [103, 70], [100, 50], [100, 30], [100, 24]],
  [[100, 150], [82, 147], [66, 135], [53, 119], [43, 101], [35, 87], [30, 75]],
  [[100, 150], [118, 147], [134, 137], [147, 124], [156, 110], [163, 94], [170, 76]],
  [[100, 150], [100, 172], [97, 192]],
  [[53, 119], [36, 124], [20, 120]],
  [[100, 50], [72, 40], [50, 30]],
  [[100, 50], [130, 36], [165, 30]],
].map((path) => path.map(([x, z]) => [S(x), S(z)]));

export const ZONES = {
  town: { name: 'Wolkenhain', lvl: '' },
  meadow: { name: 'Sonnenwiesen', lvl: 'Stufe 1–5' },
  forest: { name: 'Flüsterwald', lvl: 'Stufe 5–10' },
  hills: { name: 'Kieselhügel', lvl: 'Stufe 10–15' },
  moor: { name: 'Nebelmoor', lvl: 'Stufe 15–24' },
};

export function distToPaths(x, z) {
  let m = 1e9;
  for (const p of PATHS)
    for (let i = 0; i < p.length - 1; i++) {
      const d = distToSegment(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
      if (d < m) m = d;
    }
  return m;
}

export function zoneAt(x, z) {
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < 25) return 'town';
  x /= K; z /= K;   // Gebietsgrenzen im alten Raster
  const n = (fbm(x / 26, z / 26, 7, 3) - 0.5) * 26;
  const wx = x + n, wz = z + n * 0.8;
  if (wz < 52) return 'moor';
  if (wx < 74 && wz < 130) return 'forest';
  if (wx > 127 && wz < 130) return 'hills';
  return 'meadow';
}

// Zonengewichte für weiche Übergänge am Boden (Client)
export function zoneWeights(x, z) {
  x /= K; z /= K;
  const n = (fbm(x / 26, z / 26, 7, 3) - 0.5) * 26;
  const wx = x + n, wz = z + n * 0.8;
  const moor = 1 - smoothstep(44, 60, wz);
  const forest = (1 - smoothstep(66, 82, wx)) * (1 - smoothstep(122, 138, wz)) * (1 - moor);
  const hills = smoothstep(119, 135, wx) * (1 - smoothstep(122, 138, wz)) * (1 - moor);
  const meadow = Math.max(0, 1 - moor - forest - hills);
  return { moor, forest, hills, meadow };
}

function overworldHeight(x, z) {
  const W = WORLD;
  const zw = zoneWeights(x, z);
  const amp = zw.meadow * 1.0 + zw.forest * 1.4 + zw.hills * 2.6 + zw.moor * 0.9;
  let h = (fbm(x / (22 * K), z / (22 * K), 3, 4) - 0.45) * 2.8 * amp;
  const d = Math.min(x, z, W - x, W - z);
  if (d < 14) h += Math.pow(14 - d, 1.45) * 0.42;
  const dt = Math.hypot(x - TOWN.x, z - TOWN.z);
  h *= smoothstep(17, 32, dt);
  const dp = distToPaths(x, z);
  h *= lerp(0.45, 1, smoothstep(2, 7, dp));
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (dl < LAKE.r + 7) h = lerp(-1.7, h, smoothstep(LAKE.r - 3, LAKE.r + 5, dl));
  return h;
}

function buildOverworld() {
  const W = WORLD, H = WORLD;
  const m = new GameMap('welt', 'Wolkenhain-Tal', W, H);
  m.theme = 'overworld';
  m.heightAt = overworldHeight;
  m.respawn = { ...RESPAWN };
  m.water = { x: LAKE.x, z: LAKE.z, r: LAKE.r + 2, y: -1.24 };

  // Grundgitter
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i + 0.5, z = j + 0.5;
      const d = Math.min(x, z, W - x, W - z);
      let ok = d > 6;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - 0.5) ok = false;
      m.grid[j * W + i] = ok ? 1 : 0;
    }

  const rnd = mulberry32(1337);
  const deco = m.decor;
  const add = (o) => { deco.push(o); if (o.block) m.block(o.x, o.z, o.block); };

  // ---- Stadt: kleiner Platz, dicht bebaut, verwinkelt (Ghibli-artig) ----
  add({ t: 'fountain', x: TOWN.x, z: TOWN.z, block: 3.2 });
  const NPC_SPOTS = [[85, 141], [115, 141], [106, 147], [88, 160], [112, 160], [100, 162], [95, 124], [100, 137.5], [120, 150], [100, 144]].map(([x, z]) => T(x, z));
  const MILL = T(70, 182);
  const WALLS = ['#f6e8cc', '#f4d2b2', '#eeb898', '#fbf2e0', '#f6dc96', '#f2c4b4', '#fce2c2'];
  const ROOFS = ['#c96050', '#a94b4a', '#41959b', '#d87a59', '#507a98'];
  const houses = [];
  const hrnd = mulberry32(777);
  const fits = (x, z, w, d) => {
    const r = Math.hypot(w, d) / 2;
    if (distToPaths(x, z) < r + 1.4) return false;
    if (NPC_SPOTS.some(([a, b]) => Math.hypot(a - x, b - z) < r + 2.2)) return false;
    if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < (r + Math.hypot(h.w, h.d) / 2) * 0.82)) return false;
    return Math.hypot(x - MILL[0], z - MILL[1]) > r + 5;
  };
  for (let tries = 0; tries < 900 && houses.length < 16; tries++) {
    const a = hrnd() * Math.PI * 2, rad = 15 + hrnd() * 11;
    const x = TOWN.x + Math.cos(a) * rad, z = TOWN.z + Math.sin(a) * rad;
    const w = 5 + Math.floor(hrnd() * 4), d = 4.5 + Math.floor(hrnd() * 3);
    if (!fits(x, z, w, d)) continue;
    const rot = Math.atan2(TOWN.x - x, TOWN.z - z) + (hrnd() - 0.5) * 0.25;   // Tür zum Platz
    const v = houses.length;
    houses.push({ t: 'house', x, z, w, d, rot, v, floors: 1 + Math.floor(hrnd() * 2.4), wall: WALLS[v % WALLS.length], roof: ROOFS[Math.floor(hrnd() * ROOFS.length)],
      tower: hrnd() < 0.2, balcony: hrnd() < 0.6, vines: hrnd() < 0.7, awning: hrnd() < 0.5 ? ['#e0584a', '#4a90c8', '#f0bc40', '#5cb06a'][v % 4] : null });
  }
  for (const h of houses) { deco.push(h); m.blockRect(h.x, h.z, h.w, h.d, h.rot); }
  m.houses = houses;
  add({ t: 'windmill', x: MILL[0], z: MILL[1], block: 3.2 });
  // Laternen um den Platz
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const x = TOWN.x + Math.cos(a) * 11.5, z = TOWN.z + Math.sin(a) * 11.5;
    if (distToPaths(x, z) < 2.2 || NPC_SPOTS.some(([p, q]) => Math.hypot(p - x, q - z) < 2)) continue;
    add({ t: 'lamp', x, z, block: 0.4 });
  }
  // Wimpelketten zwischen benachbarten Häusern (über die Gassen)
  m.bunting = [];
  for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) {
    const A = houses[i], B = houses[j], dd = Math.hypot(A.x - B.x, A.z - B.z);
    if (dd > 6 && dd < 15 && m.bunting.length < 10 && Math.hypot((A.x + B.x) / 2 - TOWN.x, (A.z + B.z) / 2 - TOWN.z) < 24) m.bunting.push([A.x, A.z, B.x, B.z, 2.6 + A.floors * 1.2]);
  }
  // Kleinkram: Marktstände, Fässer, Kisten, Topfpflanzen, Bänke
  const props = [
    ['anvil', 86, 138], ['barrel', 82, 137], ['crate', 81.5, 139.5], ['stall', 113, 138, -0.4], ['stall', 87, 162, 1.9], ['stall', 116, 163, -2.2],
    ['bench', 93, 155, 0], ['bench', 107, 155, 0], ['flowerbed', 91, 146], ['flowerbed', 109, 146],
  ];
  for (const [t, x0, z0, rot] of props) {
    const [x, z] = T(x0, z0);
    if (!houses.some((h) => Math.hypot(h.x - x, h.z - z) < Math.hypot(h.w, h.d) / 2 + 0.8)) add({ t, x, z, rot: rot ?? rnd() * 6.28, block: t === 'flowerbed' ? 1.2 : t === 'stall' ? 1.4 : 0.7 });
  }
  // Topfpflanzen und Fässer an den Hauswänden
  for (const h of houses) {
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1, ca = Math.cos(h.rot), sa = Math.sin(h.rot);
      const lx = s * (h.w / 2 + 0.6), lz = h.d / 2 - 0.3;
      const x = h.x + lx * ca + lz * sa, z = h.z - lx * sa + lz * ca;
      if (distToPaths(x, z) < 1.6 || NPC_SPOTS.some(([p, q]) => Math.hypot(p - x, q - z) < 1.6)) continue;
      deco.push({ t: rnd() < 0.6 ? 'pot' : 'barrel', x, z, r: rnd() * 6.28, v: Math.floor(rnd() * 3) });
      m.block(x, z, 0.5);
    }
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    const x = TOWN.x + Math.cos(a) * (26 + rnd() * 3), z = TOWN.z + Math.sin(a) * (26 + rnd() * 3);
    if (distToPaths(x, z) < 4 || houses.some((h) => Math.hypot(h.x - x, h.z - z) < 7)) continue;
    add({ t: k % 3 ? 'tree' : 'blossom', x, z, s: 0.8 + rnd() * 0.4, r: rnd() * 6.28, v: k % 3, block: 0.7 });
  }

  // ---- Dungeon-Eingänge ----
  add({ t: 'cave', x: CAVE[0], z: CAVE[1], block: 0 });
  for (const [dx, dz, r] of [[-5, 0, 2.6], [5, 0, 2.6], [-3, -3, 3], [3, -3, 3], [0, -4, 3]]) m.block(CAVE[0] + dx, CAVE[1] + dz, r);
  add({ t: 'cryptgate', x: CRYPT[0], z: CRYPT[1], block: 0 });
  for (const [dx, dz, r] of [[-6, 0, 2.2], [6, 0, 2.2], [0, -4, 4]]) m.block(CRYPT[0] + dx, CRYPT[1] + dz, r);
  add({ t: 'templegate', x: TEMPLE[0], z: TEMPLE[1], block: 0 });
  for (const [dx, dz, r] of [[-5.5, 0, 1.6], [5.5, 0, 1.6], [0, -3.5, 3.6]]) m.block(TEMPLE[0] + dx, TEMPLE[1] + dz, r);
  add({ t: 'frostgate', x: FROST[0], z: FROST[1], block: 0 });
  for (const [dx, dz, r] of [[-6, 0, 2.2], [6, 0, 2.2], [0, -4.5, 4.2]]) m.block(FROST[0] + dx, FROST[1] + dz, r);
  // Ruinen im Moor
  const ruins = [[86, 30], [114, 30], [80, 44], [122, 42], [58, 22], [140, 20], [92, 10], [108, 10]];
  for (const [x0, z0] of ruins) for (const [x, z] of [[S(x0), S(z0)]]) add({ t: 'ruin', x, z, s: 0.8 + rnd() * 0.5, r: rnd() * 6.28, v: Math.floor(rnd() * 3), block: 1 });

  // ---- Natur (zonenabhängig) ----
  const SP = [];
  const spawnDefs = [
    ['puschel', 102, 187, 10, 8], ['puschel', 62, 165, 10, 6], ['puschel', 136, 124, 9, 5],
    ['huepfpilz', 64, 131, 10, 7], ['huepfpilz', 128, 188, 9, 6],
    ['blattling', 82, 113, 11, 7], ['blattling', 120, 113, 10, 6],
    ['hornhase', 56, 122, 10, 7], ['hornhase', 62, 100, 9, 5],
    ['wurzelwicht', 42, 96, 10, 8], ['wurzelwicht', 58, 76, 9, 6],
    ['waldwolf', 24, 108, 9, 6], ['waldwolf', 46, 60, 9, 5],
    ['steinkrabbe', 166, 145, 9, 7], ['steinkrabbe', 150, 108, 9, 5],
    ['kobold', 172, 96, 10, 8], ['kobold', 148, 82, 9, 6],
    ['funkenkaefer', 176, 62, 10, 7], ['funkenkaefer', 142, 62, 9, 6],
    ['moorgeist', 70, 38, 12, 8], ['moorgeist', 40, 24, 9, 6],
    ['knochenwicht', 100, 38, 10, 7],
    ['schattenwolf', 130, 26, 10, 7], ['schattenwolf', 160, 18, 9, 5],
    ['steingolem', 180, 38, 10, 6],
    // seltene Monster (je eines)
    ['flauschbart', 112, 186, 5, 1], ['altborke', 50, 86, 5, 1], ['graufang', 30, 100, 5, 1],
    ['kieselfuerst', 170, 128, 5, 1], ['irrlichtmutter', 56, 30, 5, 1], ['golemherz', 176, 30, 5, 1],
  ];
  // Lager weiter auseinander: größerer Radius, etwas mehr Monster, aber viel lockerer verteilt
  // Lager rücken von den Toren der neuen Dungeons weg, damit man dort nicht mitten im Rudel steht
  const awayFromGates = (x, z, r) => {
    for (const [gx, gz] of [TEMPLE, FROST]) {
      const d = Math.hypot(x - gx, z - gz), need = r + 12;
      if (d < need) { const k = need / Math.max(0.1, d); x = gx + (x - gx) * k; z = gz + (z - gz) * k; }
    }
    return [x, z];
  };
  for (const [mob, x0, z0, r0, n0] of spawnDefs) {
    const r = n0 > 1 ? r0 * 1.9 : r0 * 1.6, n = n0 > 1 ? Math.round(n0 * 2.6) : 1;
    const [x, z] = awayFromGates(S(x0), S(z0), r);
    m.spawns.push({ mob, x, z, r, n }); SP.push([x, z, r]);
  }
  // zusätzliche Lager in den neuen, weiten Gebieten (bereits in Weltkoordinaten)
  for (let [mob, x, z, r, n] of [['puschel', 160, 284, 12, 8], ['huepfpilz', 206, 246, 12, 7], ['puschel', 45, 290, 18, 10], ['blattling', 230, 240, 18, 8], ['waldwolf', 30, 132, 16, 8], ['hornhase', 30, 245, 18, 9],
    ['steinkrabbe', 300, 215, 16, 8], ['kobold', 300, 125, 16, 8], ['moorgeist', 20, 55, 18, 9], ['knochenwicht', 115, 25, 16, 8], ['schattenwolf', 300, 20, 14, 7]]) {
    [x, z] = awayFromGates(x, z, r);
    m.spawns.push({ mob, x, z, r, n }); SP.push([x, z, r]);
  }
  // Lücken füllen: überall, wo weit und breit kein Lager ist, kommt eins hin (Monster passend zum Gebiet)
  const ZONE_MOBS = { meadow: ['puschel', 'huepfpilz', 'blattling', 'hornhase'], forest: ['hornhase', 'wurzelwicht', 'waldwolf'],
    hills: ['steinkrabbe', 'kobold', 'funkenkaefer'], moor: ['moorgeist', 'knochenwicht', 'schattenwolf', 'steingolem'] };
  const fr = mulberry32(9090);
  for (let gz = 20; gz < WORLD - 14; gz += 22)
    for (let gx = 20; gx < WORLD - 14; gx += 22) {
      const x = gx + (fr() - 0.5) * 10, z = gz + (fr() - 0.5) * 10;
      const zone = zoneAt(x, z);
      if (!ZONE_MOBS[zone] || !m.walkable(x, z)) continue;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 48 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 10) continue;
      if (Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) < 24 || Math.hypot(x - FROST[0], z - FROST[1]) < 24) continue;
      if (m.spawns.some((sp) => Math.hypot(sp.x - x, sp.z - z) < sp.r + 16)) continue;
      const list = ZONE_MOBS[zone];
      // auf der Wiese: je weiter von der Stadt, desto stärker
      const k = zone === 'meadow' ? Math.min(list.length - 1, Math.floor(Math.hypot(x - TOWN.x, z - TOWN.z) / 45)) : Math.floor(fr() * list.length);
      const mob = list[k];
      m.spawns.push({ mob, x, z, r: 13, n: 11 }); SP.push([x, z, 13]);
    }
  // ---- Sehenswürdigkeiten: jede Gegend hat etwas zu entdecken ----
  m.landmarks = [];
  for (const [t, x, z, rot, blk, name] of [
    ['giantTree', 130, 290, 0.4, 5, 'Uralter Weltenbaum'], ['stoneCircle', 255, 300, 0, 1.6, 'Steinkreis der Winde'],
    ['airship', 185, 215, 0.9, 4.2, 'Abgestürztes Luftschiff'], ['shrine', 35, 200, 1.57, 2.4, 'Vergessener Waldschrein'],
    ['mushgrove', 50, 190, 0, 2.6, 'Riesenpilzhain'], ['crystalSpire', 290, 180, 0.3, 3.4, 'Kristallnadeln'],
    ['goblinCamp', 268, 150, -0.5, 1.4, 'Koboldlager'], ['dragonBones', 200, 130, 0.7, 1.8, 'Drachengrab'],
    ['ruinedTower', 130, 30, 0, 3.6, 'Eingestürzter Magierturm'], ['witchHut', 255, 60, 2.4, 2.6, 'Hütte der Moorhexe'],
    ['jetty', LAKE.x - LAKE.r - 1, LAKE.z, Math.PI / 2, 0, 'Fischersteg']]) {
    deco.push({ t, x, z, rot, lm: name });
    if (blk) { if (t === 'stoneCircle' || t === 'goblinCamp' || t === 'dragonBones') { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; m.block(x + Math.cos(a) * 5, z + Math.sin(a) * 5, 0.9); } } else m.block(x, z, blk); }
    m.landmarks.push({ t, x, z, name });
  }

  const keepClear = (x, z) => {
    if (distToPaths(x, z) < 3.4) return true;
    if (m.landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < (l.t === 'giantTree' ? 12 : 9))) return true;
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < 30) return true;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) return true;
    if (Math.hypot(x - CAVE[0], z - CAVE[1] - 4) < 9 || Math.hypot(x - CRYPT[0], z - CRYPT[1] - 3) < 11) return true;
    if (Math.hypot(x - TEMPLE[0], z - TEMPLE[1] - 3) < 11 || Math.hypot(x - FROST[0], z - FROST[1] - 3) < 12) return true;
    return false;
  };
  for (let gz = 2; gz < H - 2; gz += 3.2)
    for (let gx = 2; gx < W - 2; gx += 3.2) {
      const x = gx + rnd() * 2.6, z = gz + rnd() * 2.6;
      const edge = Math.min(x, z, W - x, W - z);
      const r1 = rnd(), r2 = rnd(), r3 = rnd();
      if (edge < 9) {
        // dichter Randwald (nur Optik, Rand ist ohnehin gesperrt)
        if (r1 < 0.75) deco.push({ t: zoneAt(x, z) === 'moor' ? 'deadtree' : r2 < 0.5 ? 'pine' : 'tree', x, z, s: 1.1 + r3 * 0.7, r: r2 * 6.28, v: Math.floor(r3 * 3) });
        continue;
      }
      if (keepClear(x, z)) continue;
      const zone = zoneAt(x, z);
      let inSpawn = false;
      for (const [sx, sz, sr] of SP) if (Math.hypot(x - sx, z - sz) < sr * 0.8) inSpawn = true;
      const dens = inSpawn ? 0.35 : 1;
      const v = Math.floor(r3 * 3);
      if (zone === 'forest') {
        if (r1 < 0.42 * dens) add({ t: r2 < 0.45 ? 'pine' : 'tree', x, z, s: 0.9 + r3 * 0.6, r: r2 * 6.28, v, block: 0.7 });
        else if (r1 < 0.47 * dens) add({ t: 'bigshroom', x, z, s: 0.8 + r3 * 0.6, r: r2 * 6.28, v, block: 0.8 });
        else if (r1 < 0.53 * dens) add({ t: 'rock', x, z, s: 0.6 + r3 * 0.7, r: r2 * 6.28, v, block: 0.8 });
        else if (r1 < 0.62) deco.push({ t: 'bush', x, z, s: 0.7 + r3 * 0.5, r: r2 * 6.28, v });
      } else if (zone === 'meadow') {
        if (r1 < 0.055 * dens) add({ t: r2 < .17 ? 'blossom' : 'tree', x, z, s: 1 + r3 * 0.5, r: r2 * 6.28, v, block: 0.7 });
        else if (r1 < 0.085 * dens) add({ t: 'rock', x, z, s: 0.5 + r3 * 0.6, r: r2 * 6.28, v, block: 0.7 });
        else if (r1 < 0.14) deco.push({ t: 'bush', x, z, s: 0.6 + r3 * 0.5, r: r2 * 6.28, v });
      } else if (zone === 'hills') {
        if (r1 < 0.05 * dens) add({ t: 'pine', x, z, s: 0.9 + r3 * 0.5, r: r2 * 6.28, v, block: 0.7 });
        else if (r1 < 0.2 * dens) add({ t: 'rock', x, z, s: 0.7 + r3 * 1.1, r: r2 * 6.28, v, block: 0.9 + r3 * 0.6 });
        else if (r1 < 0.23 * dens) add({ t: 'crystal', x, z, s: 0.7 + r3 * 0.6, r: r2 * 6.28, v, block: 0.7 });
        else if (r1 < 0.27) deco.push({ t: 'bush', x, z, s: 0.5 + r3 * 0.4, r: r2 * 6.28, v });
      } else if (zone === 'moor') {
        if (r1 < 0.12 * dens) add({ t: 'deadtree', x, z, s: 0.9 + r3 * 0.6, r: r2 * 6.28, v, block: 0.6 });
        else if (r1 < 0.18 * dens) add({ t: 'rock', x, z, s: 0.6 + r3 * 0.7, r: r2 * 6.28, v, block: 0.8 });
        else if (r1 < 0.22) deco.push({ t: 'reed', x, z, s: 0.7 + r3 * 0.5, r: r2 * 6.28, v });
        else if (r1 < 0.24) deco.push({ t: 'glowshroom', x, z, s: 0.6 + r3 * 0.5, r: r2 * 6.28, v });
      }
    }

  // Vier Windtore quer zu den Ausfallstraßen. Nur die beiden Sockel blockieren.
  m.gates = PATHS.slice(0, 4).map(([, [x, z]]) => {
    const r = Math.atan2(x - TOWN.x, z - TOWN.z);
    const dx = Math.sin(r), dz = Math.cos(r);
    const gate = { x: TOWN.x + dx * 30.5, z: TOWN.z + dz * 30.5, r };
    for (const side of [-3.5, 3.5]) m.block(gate.x + side * dz, gate.z - side * dx, .68);
    return gate;
  });

  // ---- NPCs ----
  m.npcs = [
    ...[['bruno', 85, 141, 0.9], ['mira', 115, 141, -0.9], ['yuna', 106, 147, -0.92], ['lotte', 88, 160, 2.2], ['elara', 112, 160, -2.2], ['tobi', 100, 162, 3.14],
      ['hanni', 120, 150, -1.57], ['wache', 95, 124, 0], ['kristall', 100, 137.5, 0]].map(([npc, x, z, f]) => { const [px, pz] = T(x, z); return { npc, x: px, z: pz, f }; }),
    { npc: 'hoehlenportal', x: CAVE[0], z: CAVE[1] + 4.5, f: 0 },
    { npc: 'gruftportal', x: CRYPT[0], z: CRYPT[1] + 4.5, f: 0 },
    { npc: 'tempelportal', x: TEMPLE[0], z: TEMPLE[1] + 4.2, f: 0 },
    { npc: 'frostportal', x: FROST[0], z: FROST[1] + 4.8, f: 0 },
  ];
  for (const n of m.npcs) if (!n.npc.endsWith('portal')) m.block(n.x, n.z, n.npc === 'kristall' ? 1.2 : 0.4);
  // Sammelstellen für Aufträge: fest verteilt (gleicher Zufall auf Server und Client)
  const gr = mulberry32(4242);
  const taken = [];
  for (const [gid, G] of Object.entries(GATHER)) {
    let placed = 0;
    for (let tries = 0; placed < G.n && tries < 4000; tries++) {
      const x = 12 + gr() * (WORLD - 24), z = 12 + gr() * (WORLD - 24);
      if (zoneAt(x, z) !== G.zone || (G.minZ && z < S(G.minZ)) || !m.walkable(x, z) || distToPaths(x, z) < 3) continue;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 30) continue;
      if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 9)) continue;
      taken.push([x, z]);
      m.npcs.push({ npc: 'g_' + gid, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, f: gr() * 6.28 });
      placed++;
    }
  }
  return m;
}

// =====================================================================
// DUNGEONS
// =====================================================================
export const DUNGEONS = {
  wurzelhoehle: {
    name: 'Wurzelhöhle', theme: 'cave', w: 120, h: 120, minLevel: 8, rec: '10–14', boss: 'pilzkoenig',
    entrance: { map: 'welt', x: S(30), z: S(66) + 8 },
    shapes: [
      { e: [50, 106, 9, 7] }, { c: [50, 100, 45, 87, 3.2] },
      { e: [44, 82, 11, 8] }, { c: [41, 76, 30, 62, 3] },
      { e: [28, 56, 10, 9] }, { c: [36, 52, 56, 48, 3] },
      // Ostflügel: Kristallgrotte und Wurzelhalle (Rundweg zurück zur Mitte)
      { c: [54, 82, 72, 84, 3] }, { e: [80, 84, 11, 9] }, { c: [84, 76, 92, 64, 3] },
      { e: [95, 55, 11, 9] }, { c: [86, 52, 74, 47, 3] },
      { e: [65, 46, 12, 9] }, { c: [65, 38, 64, 30, 3.2] },
      { e: [64, 24, 10, 7] },
      // Sporenkammer (Seitenhöhle hinter der Dornenmutter)
      { c: [73, 23, 90, 23, 3] }, { e: [99, 24, 11, 9] },
      { c: [56, 22, 46, 20, 3.4] },
      // große Thronhöhle des Pilzkönigs
      { e: [31, 17, 17, 13] },
    ],
    start: [50, 104], exit: [50, 110.5],
    packs: [
      [['leuchtpilz', 40, 81], ['leuchtpilz', 47, 80], ['moosschaber', 43, 85]],
      [['wurzelwaechter', 30, 52], ['moosschaber', 33, 55]],
      [['leuchtpilz', 22, 59], ['leuchtpilz', 25, 62], ['moosschaber', 20, 55]],
      [['leuchtpilz', 77, 81], ['moosschaber', 82, 87], ['leuchtpilz', 84, 81]],
      [['wurzelwaechter', 76, 88], ['moosschaber', 73, 85]],
      [['kristallkoloss', 96, 55], ['leuchtpilz', 91, 52], ['leuchtpilz', 100, 58]],
      [['leuchtpilz', 60, 44], ['leuchtpilz', 63, 48], ['moosschaber', 58, 48]],
      [['wurzelwaechter', 71, 44], ['moosschaber', 74, 48]],
      [['leuchtpilz', 95, 21], ['leuchtpilz', 101, 28], ['moosschaber', 97, 25], ['wurzelwaechter', 103, 21]],
      [['dornenmutter', 64, 21], ['sporling', 59, 24], ['sporling', 69, 24]],
      [['pilzkoenig', 31, 13]],
    ],
    // Siegeltore: Mitte erst, wenn beide Flügel frei sind; Norden nach der Mitte; Thronhöhle nach Sporenkammer + Dornenmutter
    doors: [
      { r: [48, 45, 49.9, 55], need: [0, 1, 2, 3, 4, 5], msg: 'Beide Flügel sind gesäubert – das Wurzelsiegel zur großen Höhle bricht!' },
      { r: [77, 43, 78.9, 53], need: [0, 1, 2, 3, 4, 5] },
      { r: [60, 33, 69, 34.9], need: [6, 7], msg: 'Der Weg nach Norden ist frei.' },
      { r: [50, 16, 51.9, 26], need: [8, 9], seal: true, msg: 'Die Dornen weichen – der Pilzkönig erwartet euch!' },
    ],
    lights: [[50, 102, '#7fd8ff'], [44, 82, '#8fffb0'], [28, 56, '#c08cff'], [80, 84, '#8fffb0'], [95, 55, '#7fd8ff'], [65, 46, '#7fd8ff'], [64, 24, '#ff8fd0'], [99, 24, '#c08cff'],
      [33, 17, '#ffd26b'], [20, 22, '#8fd8ff'], [44, 22, '#8fd8ff'], [20, 9, '#ffd26b'], [42, 9, '#ffd26b']],
  },
  gruft: {
    name: 'Gruft von Nachtfels', theme: 'crypt', w: 100, h: 116, minLevel: 17, rec: '18–24', boss: 'knochenkoenig',
    entrance: { map: 'welt', x: S(100), z: S(17) + 9 },
    rects: [
      [43, 100, 57, 112], [48, 86, 52, 100], [36, 70, 64, 86], [22, 76, 36, 80],
      [10, 54, 26, 84], [16, 42, 20, 54], [10, 26, 40, 42], [40, 32, 56, 36], [56, 8, 94, 46],
      // Beinhaus (West) und Kapelle (Ost) mit zweitem Zugang zur Thronhalle
      [26, 103, 43, 107], [6, 92, 26, 112],
      [64, 76, 74, 80], [74, 56, 96, 90], [83, 46, 87, 56],
    ],
    pillars: [[42, 74], [58, 74], [42, 82], [58, 82], [14, 60], [22, 60], [14, 78], [22, 78],
      [62, 14], [88, 14], [62, 40], [88, 40], [68, 27], [82, 27],
      [10, 96], [22, 96], [10, 108], [22, 108], [78, 61], [92, 61], [78, 85], [92, 85]],
    start: [50, 105], exit: [50, 109.5],
    packs: [
      [['gruftwicht', 46, 77], ['gruftwicht', 54, 77], ['gruftspinne', 50, 80]],
      [['gruftwicht', 13, 101], ['gruftwicht', 18, 106], ['gruftspinne', 16, 99], ['gruftspinne', 20, 103]],
      [['geisterritter', 18, 66], ['gruftspinne', 21, 69]],
      [['gruftwicht', 15, 74], ['gruftwicht', 20, 72], ['gruftspinne', 18, 70]],
      [['geisterritter', 82, 69], ['gruftwicht', 86, 73], ['gruftwicht', 80, 75]],
      [['schattenpriesterin', 86, 81], ['gruftspinne', 81, 86], ['gruftspinne', 91, 77]],
      [['ossar', 25, 31], ['gruftwicht', 20, 35], ['gruftwicht', 30, 35]],
      [['knochenkoenig', 75, 17]],
    ],
    // Siegeltore: Westflügel nach Halle + Beinhaus, Norden nach dem Westflügel, Thronhalle (zwei Zugänge) nach Ossar + Kapelle
    doors: [
      { r: [33, 75, 34.9, 81], need: [0, 1], msg: 'Das Knochensiegel zum Westflügel zerfällt.' },
      { r: [15, 49, 21, 50.9], need: [2, 3], msg: 'Der Weg zu Ossars Kammer ist frei.' },
      { r: [52, 31, 53.9, 37], need: [4, 5, 6], seal: true, msg: 'Ossar und die Priesterin sind gefallen – die Thronhalle öffnet sich!' },
      { r: [82, 50, 88, 51.9], need: [4, 5, 6], seal: true },
    ],
    lights: [[50, 104, '#ffb35a'], [50, 78, '#c08cff'], [18, 70, '#ffb35a'], [25, 34, '#ff6a8a'], [75, 27, '#c08cff'], [60, 10, '#c08cff'], [90, 10, '#c08cff'], [60, 44, '#ffb35a'], [90, 44, '#ffb35a'],
      [16, 102, '#ff6a8a'], [85, 73, '#c08cff'], [85, 52, '#ffb35a']],
  },
  // Versunkener Tempel unter dem Glitzersee: Korallen, Wasserbecken, türkises Licht
  korallentempel: {
    name: 'Korallentempel', acc: 'den Korallentempel', theme: 'temple', w: 110, h: 120, minLevel: 13, rec: '14–18', boss: 'nerissa',
    entrance: { map: 'welt', x: TEMPLE[0], z: TEMPLE[1] + 8 },
    rects: [
      [47, 100, 63, 114], [53, 88, 57, 100],
      [38, 68, 72, 88],                         // Halle der Becken
      [24, 75, 38, 80], [6, 60, 24, 94],        // Westschrein (Knacks)
      [72, 75, 86, 80], [86, 60, 104, 94],      // Ostschrein (Korallenkoloss)
      [53, 44, 57, 68],                         // Gezeitengang
      [34, 30, 76, 44],                         // Vorhalle der Perlen
      [53, 21, 57, 30],
      [28, 3, 82, 21],                          // Thronsaal der Gezeitenkönigin
    ],
    pillars: [[42, 72], [68, 72], [42, 84], [68, 84], [10, 64], [20, 64], [10, 90], [20, 90], [90, 64], [100, 64], [90, 90], [100, 90],
      [38, 33], [72, 33], [38, 41], [72, 41], [33, 7], [77, 7], [33, 17], [77, 17], [44, 6], [66, 6]],
    // Becken (nicht begehbar, mit Wasser): Mitte der Beckenhalle, Seitenschreine, Thronsaal
    pools: [[55, 78, 4.2], [15, 77, 3.4], [95, 77, 3.4], [44, 38.5, 2.2], [66, 38.5, 2.2]],
    start: [55, 107], exit: [55, 111.5],
    packs: [
      [['tempelkrabbe', 46, 74], ['tempelkrabbe', 64, 74], ['muschelkaefer', 50, 83], ['muschelkaefer', 60, 83]],
      [['gezeitengeist', 12, 70], ['tempelkrabbe', 17, 84], ['tempelkrabbe', 20, 70]],
      [['knacks', 15, 66], ['muschelkaefer', 10, 74], ['muschelkaefer', 20, 76]],
      [['korallenwaechter', 92, 70], ['gezeitengeist', 99, 84], ['muschelkaefer', 89, 86]],
      [['korallenkoloss', 95, 66], ['gezeitengeist', 90, 80], ['gezeitengeist', 100, 80]],
      [['korallenwaechter', 44, 34], ['gezeitengeist', 48, 41], ['tempelkrabbe', 40, 35.5]],
      [['korallenwaechter', 66, 34], ['gezeitengeist', 62, 41], ['tempelkrabbe', 70, 35.5]],
      [['nerissa', 55, 9]],
    ],
    doors: [
      { r: [53, 64, 57, 65.9], need: [0, 1, 2, 3, 4], msg: 'Beide Schreine sind gereinigt – der Gezeitengang öffnet sich!' },
      { r: [53, 25, 57, 26.9], need: [5, 6], seal: true, msg: 'Die Perlenwächter sind gefallen. Nerissa erwartet euch …' },
    ],
    lights: [[55, 104, '#5ff0ff'], [55, 78, '#5ff0ff'], [15, 77, '#7fffd0'], [95, 77, '#7fffd0'], [55, 37, '#ff9fd0'],
      [55, 12, '#5ff0ff'], [36, 12, '#ff9fd0'], [74, 12, '#ff9fd0'], [55, 94, '#7fffd0'], [55, 56, '#5ff0ff']],
  },
  // Eisfestung am Gebirgsrand: Brücke, Vorhof, große Halle, zwei Türme, Eisgalerie, Thron
  frostzitadelle: {
    name: 'Frostzitadelle', theme: 'ice', w: 120, h: 140, minLevel: 24, rec: '25–30', boss: 'glazius',
    entrance: { map: 'welt', x: FROST[0], z: FROST[1] + 9 },
    rects: [
      [50, 124, 70, 137], [57, 108, 63, 124],   // Torhof und Eisbrücke
      [42, 90, 78, 108],                        // Vorhof
      [57, 78, 63, 90],
      [34, 52, 86, 78],                         // Große Halle
      [18, 62, 34, 66], [4, 46, 18, 82],        // Westturm (Fenrik)
      [86, 62, 102, 66], [102, 46, 116, 82],    // Ostturm
      [57, 40, 63, 52],
      [38, 28, 82, 40],                         // Eisgalerie
      [57, 21, 63, 28],
      [28, 2, 92, 21],                          // Thronsaal des Frostkönigs
    ],
    pillars: [[46, 94], [74, 94], [46, 104], [74, 104], [40, 57], [80, 57], [40, 73], [80, 73], [52, 65], [68, 65],
      [8, 50], [14, 50], [8, 78], [14, 78], [106, 50], [112, 50], [106, 78], [112, 78],
      [44, 31], [76, 31], [44, 37], [76, 37], [33, 6], [87, 6], [33, 17], [87, 17]],
    start: [60, 131], exit: [60, 135.5],
    packs: [
      [['frostwolf', 52, 96], ['frostwolf', 68, 96], ['eisgeist', 60, 102]],
      [['frostskelett', 50, 104], ['frostskelett', 70, 104], ['eisgeist', 60, 93]],
      [['eisgolem', 44, 62], ['frostskelett', 48, 70], ['eisgeist', 40, 66]],
      [['eisgolem', 76, 62], ['frostskelett', 72, 70], ['eisgeist', 80, 66]],
      [['frostwaechter', 60, 58], ['frostskelett', 56, 54], ['frostskelett', 64, 54]],
      [['fenrik', 11, 52], ['frostwolf', 8, 60], ['frostwolf', 14, 60], ['frostwolf', 11, 70]],
      [['eisgolem', 109, 54], ['eisgeist', 105, 64], ['eisgeist', 113, 64], ['frostskelett', 109, 74]],
      [['frostskelett', 46, 34], ['frostskelett', 74, 34], ['eisgolem', 60, 31], ['eisgeist', 52, 37], ['eisgeist', 68, 37]],
      [['glazius', 60, 9]],
    ],
    doors: [
      { r: [57, 82, 63, 83.9], need: [0, 1], msg: 'Der Vorhof ist frei – das Eistor zur großen Halle schmilzt.' },
      { r: [57, 44, 63, 45.9], need: [2, 3, 4, 5, 6], msg: 'Halle und Türme sind gefallen. Weiter zur Eisgalerie!' },
      { r: [57, 23, 63, 24.9], need: [7], seal: true, msg: 'Die Galerie schweigt. Glazius erhebt sich von seinem Thron …' },
    ],
    lights: [[60, 130, '#bfe8ff'], [60, 99, '#8fd8ff'], [60, 65, '#bfe8ff'], [11, 64, '#8fd8ff'], [109, 64, '#8fd8ff'], [60, 34, '#d0c8ff'],
      [60, 12, '#bfe8ff'], [38, 12, '#8fd8ff'], [82, 12, '#8fd8ff'], [60, 116, '#8fd8ff']],
  },
};

function buildDungeon(id) {
  const D = DUNGEONS[id];
  const m = new GameMap(id, D.name, D.w, D.h);
  m.isDungeon = true;
  m.theme = D.theme;
  m.def = D;
  m.respawn = { x: D.start[0], z: D.start[1] };
  for (let j = 0; j < D.h; j++)
    for (let i = 0; i < D.w; i++) {
      const x = i + 0.5, z = j + 0.5;
      let ok = false;
      if (D.shapes)
        for (const s of D.shapes) {
          if (s.e) {
            const [cx, cz, rx, rz] = s.e;
            const n = (fbm(x / 5, z / 5, 11, 2) - 0.5) * 0.35;
            if (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1 + n) ok = true;
          } else if (s.c) {
            const [x1, z1, x2, z2, r] = s.c;
            if (distToSegment(x, z, x1, z1, x2, z2) < r) ok = true;
          }
        }
      if (D.rects) for (const [x0, z0, x1, z1] of D.rects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) ok = true;
      if (i < 1 || j < 1 || i >= D.w - 1 || j >= D.h - 1) ok = false;
      m.grid[j * D.w + i] = ok ? 1 : 0;
    }
  if (D.pillars) for (const [x, z] of D.pillars) { m.block(x, z, 1.1); m.decor.push({ t: 'pillar', x, z }); }
  if (D.pools) for (const [x, z, r] of D.pools) m.block(x, z, r);
  m.packs = D.packs;
  // Siegeltore: Rechtecke im Weg, die erst aufgehen, wenn die genannten Gruppen besiegt sind (need: Gruppen-Nummern).
  // seal: schließt sich zusätzlich, solange der Endboss kämpft.
  if (D.doors) {
    m.doors = D.doors;
    m.doorOf = new Int16Array(D.w * D.h).fill(-1);
    m.doorOpen = new Set();
    D.doors.forEach((g, gi) => {
      const [x0, z0, x1, z1] = g.r;
      for (let j = Math.floor(z0); j <= Math.floor(z1); j++)
        for (let i = Math.floor(x0); i <= Math.floor(x1); i++) if (i >= 0 && j >= 0 && i < D.w && j < D.h && m.grid[j * D.w + i] === 1) m.doorOf[j * D.w + i] = gi;
    });
  }
  m.npcs = [{ npc: 'ausgang', x: D.exit[0], z: D.exit[1], f: 0 }];

  // Deko (nicht blockierend) entlang der Wände – Tore zählen dabei als offen, sonst stünde Deko mitten im Gang
  if (m.doors) m.doorOpen = new Set(m.doors.map((_, i) => i));
  const rnd = mulberry32({ gruft: 77, korallentempel: 91, frostzitadelle: 33 }[id] || 55);
  const WALL_DECO = { cave: ['glowshroom', 'stalagmite'], crypt: ['bones', 'candles'], temple: ['coral', 'seaweed'], ice: ['icespike', 'icicle'] };
  const FLOOR_DECO = { cave: 'pebbles', crypt: 'bones', temple: 'shells', ice: 'snowdrift' };
  for (let j = 1; j < D.h - 1; j++)
    for (let i = 1; i < D.w - 1; i++) {
      if (!m.walkableCell(i, j)) continue;
      let wallN = 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.walkableCell(i + di, j + dj)) wallN++;
      const r = rnd();
      if (wallN > 0 && r < 0.07) {
        const pair = WALL_DECO[D.theme] || WALL_DECO.crypt;
        const t = rnd() < (D.theme === 'cave' ? 0.55 : 0.5) ? pair[0] : pair[1];
        m.decor.push({ t, x: i + 0.5, z: j + 0.5, s: 0.6 + rnd() * 0.6, r: rnd() * 6.28, v: Math.floor(rnd() * 3) });
      } else if (wallN === 0 && r < 0.012) {
        const t = FLOOR_DECO[D.theme] || 'bones';
        m.decor.push({ t, x: i + 0.5, z: j + 0.5, s: 0.5 + rnd() * 0.4, r: rnd() * 6.28, v: Math.floor(rnd() * 3) });
      }
    }
  if (m.doors) m.doorOpen = new Set();
  return m;
}

const cache = new Map();
export function getMap(id) {
  if (!cache.has(id)) {
    if (id === 'welt') cache.set(id, buildOverworld());
    else if (DUNGEONS[id]) cache.set(id, buildDungeon(id));
    else throw new Error('Unbekannte Karte ' + id);
  }
  return cache.get(id);
}
export const clampTo = clamp;
