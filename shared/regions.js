// Die sieben Regionen der Oberwelt: Lage, Übergänge, Gelände, Küste, Teiche und Straßen.
// Deterministisch, Server und Client rechnen dasselbe. Bewuchs steht in shared/nature.js, das Aussehen in client/render/biomes.js.
import { mulberry32, fbm, smoothstep, lerp, distToSegment } from './rng.js';
import { onStreet } from './town.js';

// Die Welt wuchs von 320 auf 448 Meter, und zwar nur nach Osten und Süden: alte Orte behalten ihre Koordinaten.
export const WORLD = 448;
const K = 1.6;   // altes Raster (200er-Karte) -> Weltkoordinaten
export const S = (v) => v * K;
export const TOWN = { x: S(100), z: S(150) };
export const CAVE = [S(30), S(66)], CRYPT = [S(100), S(17)];
export const TEMPLE = [338, 326], FROST = [392, 58];   // Meeresstrand im Südosten, Gebirge im Nordosten
export const LAKE = { x: S(151), z: S(170), r: 16 };
export const SEA_Y = -1.24;

export const PATHS = [
  ...[
    [[100, 150], [100, 128], [97, 110], [100, 90], [103, 70], [100, 50], [100, 30], [100, 24]],
    [[100, 150], [82, 147], [66, 135], [53, 119], [43, 101], [35, 87], [30, 75]],
    [[100, 150], [118, 147], [134, 137], [147, 124], [156, 110], [163, 94], [170, 76]],
    [[100, 150], [100, 172], [97, 192], [95, 212], [100, 232]],
    [[53, 119], [36, 124], [20, 120]],
    [[100, 50], [72, 40], [50, 30]],
    [[100, 50], [130, 36], [165, 30], [198, 35], [225, 42], [245, 43]],
  ].map((path) => path.map(([x, z]) => [S(x), S(z)])),
  // Küstenstraße: Strand, Tempel, Leuchtturm. Danach am Ostufer hinauf in den Canyon und weiter ins Gebirge.
  [[152, 340], [200, 353], [262, 350], [312, 344], [338, 338], [370, 358]],
  [[338, 338], [366, 306], [364, 256], [350, 212], [352, 168]],
  [[S(156), S(110)], [285, 164], [298, 147], [322, 146], [352, 168], [404, 168], [416, 128], [404, 88], [392, 69]],
];
export function distToPaths(x, z) {
  let m = 1e9;
  for (const p of PATHS)
    for (let i = 0; i < p.length - 1; i++) {
      const d = distToSegment(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
      if (d < m) m = d;
    }
  return m;
}
export function pavedAt(x, z, path = distToPaths(x, z)) {
  return onStreet(x - TOWN.x, z - TOWN.z) || (path < 2.8 && Math.hypot(x - TOWN.x, z - TOWN.z) < 29);
}

export const ZONES = {
  town: { name: 'Wolkenhain', lvl: '' },
  meadow: { name: 'Sonnenwiesen', lvl: 'Stufe 1–5' },
  coast: { name: 'Perlenküste', lvl: 'Stufe 2–14' },
  autumn: { name: 'Goldhain', lvl: 'Stufe 5–10' },
  forest: { name: 'Flüsterwald', lvl: 'Stufe 5–10' },
  hills: { name: 'Kieselhügel', lvl: 'Stufe 10–15' },
  moor: { name: 'Nebelmoor', lvl: 'Stufe 15–24' },
  frost: { name: 'Frostgipfel', lvl: 'Stufe 19–24' },
};
export const REGIONS = ['frost', 'moor', 'forest', 'hills', 'autumn', 'coast', 'meadow'];

// Anteile der Regionen an einem Ort (Summe 1). Die Grenzen schlängeln sich, die Übergänge sind 20 bis 30 Meter breit.
export function zoneWeights(x, z) {
  const n = (fbm(x / 41.6, z / 41.6, 7, 3) - 0.5) * 41.6;
  const wx = x + n, wz = z + n * 0.8;
  let rest = 1;
  const take = (v) => { const w = v * rest; rest -= w; return w; };
  const line = 84 + 44 * smoothstep(270, 335, wx);
  const frost = take(smoothstep(212, 236, wx) * (1 - smoothstep(line - 12, line + 12, wz)));
  const moor = take(1 - smoothstep(72, 96, wz));
  const forest = take((1 - smoothstep(106, 131, wx)) * (1 - smoothstep(195, 221, wz)));
  const hills = take(smoothstep(200, 226, wx) * (1 - smoothstep(204, 228, wz)));
  const autumn = take((1 - smoothstep(190, 212, wz)) * (1 - smoothstep(214, 234, wx)));
  const coast = take(Math.max(smoothstep(316, 340, wz), smoothstep(290, 314, wx)));
  return { frost, moor, forest, hills, autumn, coast, meadow: rest };
}
export function zoneAt(x, z) {
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < 25 || (Math.abs(x - TOWN.x) < 27 && z >= TOWN.z - 31 && z < TOWN.z + 24)) return 'town';
  const w = zoneWeights(x, z);
  let best = 'meadow';
  for (const k of REGIONS) if (w[k] > w[best]) best = k;
  return best;
}

// Meer im Süden und Südosten: Abstand zur Uferlinie, positiv = im Wasser
export function seaAt(x, z) {
  if (z < 235) return -99;
  const w = (fbm(x / 30, z / 30, 13, 3) - 0.5) * 24;
  return Math.max(z - 398, Math.min(x - 404, (z - 264) * 0.8)) + w;
}

// Das Hochland steigt in zwei Stufen an, dazwischen liegen ebene Flächen
const plateau = (z) => 5 * smoothstep(0, 17, 119 - z) + 7 * smoothstep(0, 19, 70 - z);

// Moortümpel (man watet hindurch) und zugefrorene Seen (man läuft darüber)
export const PONDS = [[322, 26, 15], [282, 27, 9], [424, 24, 11], [356, 14, 6]].map(([x, z, r]) => ({ x, z, r, y: plateau(z), ice: true }));
{
  const rnd = mulberry32(5150), keep = [[...CRYPT, 15], [140, 19, 8], [130, 30, 9], [188, 40, 9], [62, 71, 9]];
  for (let k = 0; k < 900 && PONDS.length < 34; k++) {
    const x = 14 + rnd() * 200, high = rnd() < 0.6, z = high ? 13 + rnd() * 36 : 73 + rnd() * 17, r = 3.5 + rnd() * 5;
    if (zoneWeights(x, z).moor < 0.8 || distToPaths(x, z) < r + 4) continue;
    if (keep.some(([a, b, d]) => Math.hypot(a - x, b - z) < d + r) || PONDS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r + 3)) continue;
    PONDS.push({ x, z, r, y: plateau(z) });
  }
}
export const pondAt = (x, z, extra = 0) => (z > 105 ? null : PONDS.find((p) => Math.hypot(p.x - x, p.z - z) < p.r + extra));

const AMP = { meadow: 1, coast: 0.8, autumn: 1.5, forest: 1.7, hills: 2.8, moor: 0.7, frost: 2.4 };
// Die Landungsbrücke: begehbar bis übers tiefe Wasser. y = Oberkante der Bretter
export const PIER = { x: 160, z: 376, half: 1.5, len: 29.6, y: SEA_Y + 0.95 };
export const onPier = (x, z, m = 0) => Math.abs(x - PIER.x) < PIER.half + m && z > PIER.z - m && z < PIER.z + PIER.len + m;
export const walkHeight = (x, z) => (onPier(x, z) ? Math.max(PIER.y, overworldHeight(x, z)) : overworldHeight(x, z));

export function overworldHeight(x, z) {
  const W = WORLD, zw = zoneWeights(x, z);
  let amp = 0;
  for (const k of REGIONS) amp += zw[k] * AMP[k];
  let h = (fbm(x / (22 * K), z / (22 * K), 3, 4) - 0.45) * 2.8 * amp;
  const sea = seaAt(x, z), land = 1 - smoothstep(-64, -34, sea);
  const d = Math.min(x, z, W - x, W - z);
  if (d < 14) h += Math.pow(14 - d, 1.45) * 0.42 * land * (1 + zw.frost * 0.8);
  h *= smoothstep(30, 36, Math.hypot(x - TOWN.x, z - TOWN.z));
  h *= lerp(0.45, 1, smoothstep(2, 7, distToPaths(x, z)));
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (dl < LAKE.r + 7) h = lerp(-1.7, h, smoothstep(LAKE.r - 3, LAKE.r + 5, dl));
  // Flacher Strand, der gleichmäßig ins Meer läuft
  if (sea > -46) h = lerp(h, sea < 0 ? SEA_Y + Math.min(1.7, -sea * 0.075) : SEA_Y - Math.min(5, sea * 0.15), smoothstep(-46, -14, sea));
  h += plateau(z);
  const p = pondAt(x, z, 5);
  if (p) {
    const dp = Math.hypot(p.x - x, p.z - z) - p.r, bank = Math.max(h, p.y + 0.15);
    h = p.ice ? lerp(p.y, bank, smoothstep(-0.5, 5, dp)) : dp < 0 ? p.y - 0.42 * smoothstep(0, 2, -dp) : lerp(p.y, bank, smoothstep(0, 3, dp));
  }
  return h;
}
