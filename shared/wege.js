// Die vier Dungeons: Grundriss, Höhen und Spielweise. Server und Client rechnen mit denselben Werten.
//  finsternis  Wurzelhöhle      dunkles Labyrinth, Leuchtpilze anzünden, das eigene Licht verglimmt
//  jagd        Gruft            Varkh ist unverwundbar und jagt; vier Siegel in vier Flügeln brechen
//  gezeiten    Korallentempel   Ebbe öffnet tiefe Gänge, Flut trägt auf die Emporen
//  aufstieg    Frostzitadelle   Spirale um den Turm hinauf, von Feuer zu Feuer durch den Schneesturm
// Formen: rects [x0,z0,x1,z1] · shapes {e:[x,z,rx,rz]} Höhle, {c:[x1,z1,x2,z2,r]} Gang, {o:[x,z,r]} Kreis, {ring:[x,z,innen,außen]}
// Tore: need = Gruppen, die besiegt sein müssen · seal = zu während des Endkampfs · tide 1/-1 = nur Flut/Ebbe · lit = brennende Pilze
const r1 = (v) => Math.round(v * 10) / 10;
const lerp = (a, b, f) => a + (b - a) * f;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- Gezeiten
export const TIDE = { ebb: 24000, rise: 5000, flood: 24000, fall: 5000, lo: -2.1, hi: 2.1, swim: 0.85 };
export const TIDE_T = TIDE.ebb + TIDE.rise + TIDE.flood + TIDE.fall;
// ms seit Beginn der Ebbe → Wasserhöhe, Zustand (-1 Ebbe, 1 Flut, 0 dazwischen) und Zeit bis zum Wechsel
export function tideAt(ms) {
  const t = ((ms % TIDE_T) + TIDE_T) % TIDE_T, { ebb, rise, flood, fall, lo, hi } = TIDE;
  const s = (f) => f * f * (3 - 2 * f);
  if (t < ebb) return { y: lo, st: -1, left: ebb - t };
  if (t < ebb + rise) return { y: lerp(lo, hi, s((t - ebb) / rise)), st: 0, up: true, left: ebb + rise - t };
  if (t < ebb + rise + flood) return { y: hi, st: 1, left: ebb + rise + flood - t };
  return { y: lerp(hi, lo, s((t - ebb - rise - flood) / fall)), st: 0, up: false, left: TIDE_T - t };
}

// ---------------------------------------------------------------- Aufstieg: Spirale
const FC = 62, R0 = 52, PITCH = 12, HW = 3.9, TURNS = 2, RISE = 5, TOP = 14.5, TOPR = 17.5;
const TAU = Math.PI * 2;
export const SPIRAL = { c: FC, r0: R0, pitch: PITCH, hw: HW, turns: TURNS, top: TOP, topR: TOPR };
// Punkt auf der Spirale: u = zurückgelegte Umdrehungen, off = Abstand zur Wegmitte (nach außen positiv)
export function spiral(u, off = 0) { const a = u * TAU, r = R0 - PITCH * u + off; return [r1(FC + Math.sin(a) * r), r1(FC + Math.cos(a) * r)]; }
// Umkehrung: Umdrehungen und Abstand zur Wegmitte
function onSpiral(x, z) {
  const dx = x - FC, dz = z - FC, r = Math.hypot(dx, dz), a = ((Math.atan2(dx, dz) + TAU) % TAU) / TAU;
  return { r, a, k: (R0 - r) / PITCH - a };
}
const STAIR = [FC - 3.4, FC + TOPR - 2, FC + 3.4, FC + R0 - PITCH * TURNS + HW - 1];
const inStair = (x, z) => x >= STAIR[0] && x <= STAIR[2] && z >= STAIR[1] && z <= STAIR[3];
function frostWalk(x, z) {
  if (inStair(x, z) || Math.hypot(x - FC, z - FC) <= TOPR) return true;
  if (Math.hypot(x - FC, z - (FC + R0)) <= 6.5) return true;   // Vorplatz am Fuß
  const { r, a, k } = onSpiral(x, z), n = Math.round(k);
  return n >= 0 && n < TURNS && Math.abs(k - n) * PITCH <= HW && r > 0 && a >= 0;
}
function frostHeight(x, z) {
  const { r, a, k } = onSpiral(x, z), half = HW / PITCH;
  if (r <= TOPR + 0.6) return TOP;
  const foot = Math.hypot(x - FC, z - (FC + R0));
  if (inStair(x, z)) return lerp(TOP, RISE * TURNS, cl((z - STAIR[1] - 2) / (STAIR[3] - STAIR[1] - 6)));
  if (foot <= 6.6) return a < 0.5 ? RISE * a : 0;
  const n = Math.floor(k + 0.5), d = k - n;
  if (n >= TURNS || (n === TURNS - 1 && d > half)) return lerp(RISE * (a + TURNS - 1) + 1, TOP - 0.4, cl((k - (TURNS - 1) - half) / ((R0 - TOPR) / PITCH - a - (TURNS - 1) - half)));
  if (n < 0) return -14 * cl((-(k + half)) / 0.6) + RISE * a - 0.6;
  if (Math.abs(d) <= half) return RISE * (a + n);
  // Hang zwischen zwei Windungen: von der unteren Kante schräg hinauf zur oberen
  const f = ((d > 0 ? d : d + 1) - half) / (1 - 2 * half), low = d > 0 ? n : n - 1;
  if (low < 0) return RISE * a - 0.6 - 14 * cl((1 - f) / 0.9);
  return lerp(RISE * (a + low) + 1.3, RISE * (a + low + 1) - 0.2, cl(f));
}
const FIRES = [[0.02, 0], [0.17, 1.6], [0.33, -1.6], [0.5, 1.6], [0.67, -1.6], [0.84, 1.6], [1.0, 0], [1.17, 1.6], [1.33, -1.6], [1.5, 1.6], [1.67, -1.6], [1.84, 1.6], [1.985, -0.4]].map(([u, o]) => spiral(u, o));

// ---------------------------------------------------------------- Höhen im Tempel
const LVL = [[6, 60, 24, 94, -2.4], [10, 42, 30, 58, -2.4], [86, 60, 104, 94, 2.4], [80, 42, 100, 58, 2.4], [34, 26, 76, 38, 2.4]];
const RAMPS = [[24, 75, 38, 80, 'x', 26, 34, -2.4, 0], [30, 51, 44, 56, 'x', 32, 40, -2.4, 0], [72, 75, 86, 80, 'x', 78, 79.4, 0, 2.4], [66, 51, 80, 56, 'x', 72, 73.4, 0, 2.4], [53, 38, 57, 48, 'z', 42, 43.4, 2.4, 0], [53, 19, 57, 26, 'z', 20, 25, 0, 2.4]];
function templeHeight(x, z) {
  for (const [x0, z0, x1, z1, ax, a, b, h0, h1] of RAMPS) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return lerp(h0, h1, cl(((ax === 'x' ? x : z) - a) / (b - a)));
  for (const [x0, z0, x1, z1, h] of LVL) if (x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1) return h;
  return 0;
}

// ---------------------------------------------------------------- Wurzelhöhle: Knoten und Gänge des Labyrinths
const N = {
  S: [60, 107, 7, 6], A1: [15, 93, 7, 6], A2: [39, 89, 7, 6], A3: [62, 86, 6, 5], A4: [85, 93, 8, 6], A5: [106, 87, 7, 7],
  B1: [14, 67, 6, 7], B2: [37, 66, 7, 6], B3: [61, 65, 6, 5], B4: [83, 69, 7, 6], B5: [105, 61, 9, 9],
  C1: [15, 44, 7, 6], C2: [40, 47, 7, 5], C3: [62, 44, 6, 5], C4: [84, 45, 7, 6], C5: [107, 37, 6, 6],
  D3: [66, 21, 9, 7], D4: [88, 21, 6, 5], D5: [107, 14, 7, 7],
};
const E = ['S-A2', 'S-A4', 'A2-A1', 'A1-B1', 'B1-C1', 'A2-B2', 'B2-C2', 'A4-A5', 'A5-B5', 'B5-B4', 'B4-A3', 'B4-C4', 'C4-C3', 'C3-B3', 'C2-C3', 'C4-C5', 'C5-D5', 'D5-D4', 'D4-D3'];
const caveMid = [];
// leicht geschwungene Gänge: jede Verbindung läuft über einen versetzten Mittelpunkt
const caveShapes = [...Object.values(N).map((n) => ({ e: n })), ...E.flatMap((e, i) => {
  const [a, b] = e.split('-').map((k) => N[k]), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), s = (i % 2 ? 1 : -1) * 3.2;
  const m = [(a[0] + b[0]) / 2 - (dz / L) * s, (a[1] + b[1]) / 2 + (dx / L) * s];
  caveMid.push(m.map(r1));
  return [{ c: [a[0], a[1], m[0], m[1], 2.3] }, { c: [m[0], m[1], b[0], b[1], 2.3] }];
})];
// Leuchtpilze: einer je Höhlenkammer, am Rand
const SHROOMS = [['S', 4, -3], ['A2', -3, -3], ['A4', 3, -3], ['A1', -3, 2], ['A3', 0, 2], ['A5', 3, 2], ['B1', -3, 0], ['B2', 3, -2], ['B4', -3, -2], ['B5', 5, -4], ['C1', -2, -2], ['B3', 0, 2], ['C2', -3, 1], ['C3', 2, -2], ['C4', 3, 2], ['C5', 2, 0], ['D5', 2, -3], ['D4', 0, -2], ['D3', 4, -3]].map(([k, dx, dz]) => [N[k][0] + dx, N[k][1] + dz]);

export const WEGE = {
  wurzelhoehle: {
    w: 122, h: 122, arena: [31, 17, 17, 13], weg: 'finsternis',
    shrooms: SHROOMS, need: 10, shroomR: 8.5,
    shapes: [...caveShapes, { c: [60, 20, 44, 20, 3.2] }, { e: [31, 17, 17, 13] }],
    start: [60, 107], exit: [60, 111.5],
    packs: [
      [['leuchtpilz', 41, 91], ['moosschaber', 36, 88], ['moosschaber', 40, 86]],
      [['wurzelwaechter', 37, 64], ['moosschaber', 40, 67]],
      [['leuchtpilz', 13, 91], ['leuchtpilz', 17, 95], ['wurzelwaechter', 16, 91]],
      [['leuchtpilz', 13, 42], ['leuchtpilz', 17, 46], ['moosschaber', 14, 46]],
      [['leuchtpilz', 83, 92], ['moosschaber', 88, 94], ['leuchtpilz', 87, 91]],
      [['wurzelwaechter', 106, 88], ['moosschaber', 104, 85]],
      [['kristallkoloss', 105, 61], ['leuchtpilz', 101, 58], ['leuchtpilz', 109, 64]],
      [['moosschaber', 82, 68], ['moosschaber', 85, 71], ['leuchtpilz', 80, 71]],
      [['wurzelwaechter', 84, 44], ['leuchtpilz', 81, 47]],
      [['leuchtpilz', 41, 46], ['moosschaber', 38, 48], ['moosschaber', 43, 48]],
      [['leuchtpilz', 105, 13], ['leuchtpilz', 109, 16], ['moosschaber', 106, 17], ['wurzelwaechter', 108, 12]],
      [['dornenmutter', 66, 20], ['sporling', 61, 23], ['sporling', 71, 23]],
      [['pilzkoenig', 31, 13]],
    ],
    doors: [{ r: [50, 15, 51.9, 25], need: [6, 11], lit: 10, seal: true, msg: 'Das Licht erreicht die Herzwurzel. Die Dornen weichen, der Pilzkönig erwartet euch!' }],
    lights: [[33, 17, '#ffd26b'], [20, 22, '#8fd8ff'], [44, 22, '#8fd8ff'], [20, 9, '#ffd26b'], [42, 9, '#ffd26b']],
    traps: [0, 5, 7, 10, 15].map((i) => caveMid[i]),
  },
  gruft: {
    w: 120, h: 124, arena: [60, 58, 18, 18], weg: 'jagd',
    shapes: [{ o: [60, 58, 18] }, { ring: [60, 58, 26, 32] }],
    rects: [
      [52, 104, 68, 119], [57, 88, 63, 104],
      [57, 74, 63, 86], [57, 30, 63, 42], [32, 55, 44, 61], [76, 55, 88, 61],   // vier Zugänge zur Rundhalle
      [6, 88, 34, 112], [86, 88, 114, 112], [6, 6, 34, 32], [86, 6, 114, 32],      // vier Flügel
      [34, 97, 57, 101], [63, 97, 86, 101],
      [14, 32, 19, 88], [101, 32, 106, 88], [19, 55, 29, 61], [91, 55, 101, 61],  // West- und Ostgalerie
      [34, 17, 86, 22], [57, 22, 63, 28],
    ],
    pillars: [[60, 44.5], [69.5, 48.5], [73.5, 58], [69.5, 67.5], [50.5, 67.5], [46.5, 58], [50.5, 48.5],
      [12, 94], [28, 94], [12, 106], [28, 106], [92, 94], [108, 94], [92, 106], [108, 106], [12, 12], [28, 12], [12, 26], [28, 26], [92, 12], [108, 12], [92, 26], [108, 26]],
    start: [60, 112], exit: [60, 116.5],
    // je Flügel: Wachen, dann das Siegel (guards = Gruppen, die es schützen)
    seals: [{ pack: 9, guards: [0, 1], name: 'Beinhaus' }, { pack: 10, guards: [2, 3], name: 'Kapelle' }, { pack: 11, guards: [4, 5], name: 'Ossars Kammer' }, { pack: 12, guards: [6, 7], name: 'Grabkammern' }],
    ways: [[20, 98], [100, 98], [20, 20], [100, 20], [16.5, 60], [103.5, 60], [60, 19.5], [60, 99], [60, 87], [31, 58], [89, 58], [60, 29]],
    packs: [
      [['gruftwicht', 24, 97], ['gruftwicht', 26, 103], ['gruftspinne', 20, 100]],
      [['geisterritter', 12, 100], ['gruftspinne', 15, 109]],
      [['gruftwicht', 95, 97], ['gruftwicht', 94, 103], ['gruftspinne', 99, 100]],
      [['schattenpriesterin', 107, 100], ['gruftspinne', 104, 109]],
      [['gruftwicht', 24, 27], ['gruftwicht', 29, 20], ['gruftspinne', 22, 22]],
      [['ossar', 13, 19], ['gruftwicht', 17, 9]],
      [['geisterritter', 95, 20], ['gruftspinne', 97, 27]],
      [['geisterritter', 107, 19], ['gruftwicht', 103, 9], ['gruftwicht', 111, 27]],
      [['gruftwicht', 50, 19.5], ['gruftwicht', 70, 19.5]],
      [['seelensiegel', 9, 100]], [['seelensiegel', 111, 100]], [['seelensiegel', 9, 19]], [['seelensiegel', 111, 19]],
      [['knochenkoenig', 60, 58]],
    ],
    doors: [
      { r: [57, 78, 63, 79.9], need: [], seal: true, msg: '' }, { r: [57, 36, 63, 37.9], need: [], seal: true, msg: '' },
      { r: [38, 55, 39.9, 61], need: [], seal: true, msg: '' }, { r: [80, 55, 81.9, 61], need: [], seal: true, msg: '' },
    ],
    lights: [[60, 111, '#ffb35a'], [60, 96, '#c08cff'], [20, 98, '#ff6a8a'], [100, 98, '#c08cff'], [20, 21, '#ff6a8a'], [100, 21, '#c08cff'], [48, 58, '#c08cff'], [72, 58, '#c08cff'], [16.5, 45, '#ffb35a'], [103.5, 45, '#ffb35a'], [60, 20, '#ffb35a'], [31, 72, '#ffb35a'], [89, 72, '#ffb35a']],
    traps: [[60, 93], [45, 99], [75, 99], [16.5, 72], [103.5, 72]],
  },
  korallentempel: {
    w: 110, h: 120, arena: [55, 11, 27, 9], weg: 'gezeiten', height: templeHeight, levels: LVL, ramps: RAMPS,
    rects: [
      [47, 100, 63, 114], [53, 88, 57, 100], [38, 68, 72, 88],
      [24, 75, 38, 80], [6, 60, 24, 94],       // tiefer Westschrein (Knacks), nur bei Ebbe
      [72, 75, 86, 80], [86, 60, 104, 94],     // hoher Ostschrein (Korallenkoloss), nur bei Flut
      [53, 60, 57, 68], [44, 48, 66, 60],      // Gezeitenkammer
      [30, 51, 44, 56], [10, 42, 30, 58],      // Perlengrotte (Ebbe)
      [66, 51, 80, 56], [80, 42, 100, 58],     // Korallenempore (Flut)
      [53, 38, 57, 48], [34, 26, 76, 38],      // Vorhalle der Perlen (Flut)
      [53, 19, 57, 26], [28, 2, 82, 20],
    ],
    pillars: [[42, 72], [68, 72], [42, 84], [68, 84], [10, 64], [20, 64], [10, 90], [20, 90], [90, 64], [100, 64], [90, 90], [100, 90],
      [38, 29], [72, 29], [38, 35], [72, 35], [33, 6], [77, 6], [33, 16], [77, 16], [44, 5], [66, 5]],
    pools: [[55, 78, 4.2]],
    start: [55, 107], exit: [55, 111.5],
    packs: [
      [['tempelkrabbe', 45, 74], ['tempelkrabbe', 65, 74], ['muschelkaefer', 50, 85]],
      [['gezeitengeist', 14, 70], ['tempelkrabbe', 17, 86], ['tempelkrabbe', 20, 80]],
      [['knacks', 13, 73], ['muschelkaefer', 10, 80]],
      [['korallenwaechter', 92, 72], ['gezeitengeist', 97, 87]],
      [['korallenkoloss', 97, 70], ['gezeitengeist', 91, 82]],
      [['tempelkrabbe', 49, 52], ['muschelkaefer', 61, 52], ['gezeitengeist', 55, 57]],
      [['korallenwaechter', 17, 50], ['gezeitengeist', 21, 54], ['tempelkrabbe', 22, 46]],
      [['korallenwaechter', 92, 50], ['gezeitengeist', 88, 54], ['muschelkaefer', 88, 46]],
      [['korallenwaechter', 44, 32], ['korallenwaechter', 66, 32], ['gezeitengeist', 55, 30]],
      [['nerissa', 55, 9]],
    ],
    doors: [
      { r: [28, 75, 30.9, 80], tide: -1 }, { r: [77, 75, 79.9, 80], tide: 1 },
      { r: [53, 65, 57, 66.9], need: [0, 1, 2, 3, 4], msg: 'Beide Schreine sind gereinigt. Die Gezeitenkammer öffnet sich!' },
      { r: [35, 51, 37.9, 56], tide: -1 }, { r: [71, 51, 73.9, 56], tide: 1 }, { r: [53, 41, 57, 43.9], tide: 1 },
      { r: [53, 22, 57, 23.9], need: [6, 7, 8], seal: true, msg: 'Die Perlenwächter sind gefallen. Nerissa erwartet euch …' },
    ],
    lights: [[55, 104, '#5ff0ff'], [55, 72, '#5ff0ff'], [15, 77, '#7fffd0'], [95, 77, '#ffd08a'], [55, 32, '#ff9fd0'],
      [55, 12, '#5ff0ff'], [36, 12, '#ff9fd0'], [74, 12, '#ff9fd0'], [55, 54, '#5ff0ff'], [20, 50, '#7fffd0'], [90, 50, '#ffd08a']],
    traps: [[55, 95], [46, 78], [64, 78], [55, 71], [50, 57]],
  },
  frostzitadelle: {
    w: 124, h: 124, arena: [FC, FC, TOPR, TOPR], weg: 'aufstieg', height: frostHeight, walk: frostWalk, open: true,
    fires: [[FC, FC - 11], [FC + 11, FC], [FC, FC + 11], [FC - 11, FC]], camps: FIRES,
    start: [FC, FC + R0 + 2], exit: [FC, FC + R0 + 5],
    packs: [
      [['frostwolf', ...spiral(0.15, 1)], ['frostwolf', ...spiral(0.165, -2)], ['eisgeist', ...spiral(0.18, 1)]],
      [['frostskelett', ...spiral(0.31, 1)], ['frostskelett', ...spiral(0.33, 2)], ['eisgeist', ...spiral(0.35, -1)]],
      [['eisgolem', ...spiral(0.5, -1)], ['frostskelett', ...spiral(0.52, 2)]],
      [['fenrik', ...spiral(0.69, 1)], ['frostwolf', ...spiral(0.66, 2)], ['frostwolf', ...spiral(0.72, -2)]],
      [['frostwolf', ...spiral(0.84, -2)], ['frostwolf', ...spiral(0.855, 2)], ['eisgeist', ...spiral(0.87, 0)]],
      [['eisgolem', ...spiral(1.02, -1)], ['frostskelett', ...spiral(1.04, 2)]],
      [['frostskelett', ...spiral(1.18, -2)], ['eisgeist', ...spiral(1.2, 1)], ['eisgeist', ...spiral(1.16, -1)]],
      [['frostwaechter', ...spiral(1.35, 0)], ['frostskelett', ...spiral(1.32, 2)]],
      [['eisgolem', ...spiral(1.52, 0)], ['frostwolf', ...spiral(1.49, -2)]],
      [['frostskelett', ...spiral(1.69, 1)], ['frostskelett', ...spiral(1.71, -2)], ['eisgeist', ...spiral(1.66, 1)]],
      [['eisgolem', ...spiral(1.87, -1)], ['eisgeist', ...spiral(1.89, 2)], ['frostskelett', ...spiral(1.85, 2)]],
      [['glazius', FC, FC - 4]],
    ],
    // Tore quer über den Weg, dort wo er genau nach Norden oder Süden bzw. Osten oder Westen zeigt
    doors: [
      { r: [FC + 1, FC - (R0 - PITCH * 0.5) - 5, FC + 2.9, FC - (R0 - PITCH * 0.5) + 5], need: [0, 1], msg: 'Das erste Eistor schmilzt. Weiter hinauf!' },
      { r: [FC - (R0 - PITCH * 0.75) - 5, FC + 5, FC - (R0 - PITCH * 0.75) + 5, FC + 6.9], need: [2, 3], msg: 'Fenrik ist gefallen, der Weg um den Turm ist frei.' },
      { r: [FC + 1, FC - (R0 - PITCH * 1.5) - 5, FC + 2.9, FC - (R0 - PITCH * 1.5) + 5], need: [5, 6, 7], msg: 'Der Frostwächter fällt. Der Gipfel ist nah!' },
      { r: [FC - 3.4, FC + TOPR + 1, FC + 3.4, FC + TOPR + 2.9], need: [8, 9, 10], seal: true, msg: 'Die letzte Wache schweigt. Glazius erhebt sich von seinem Thron …' },
    ],
    lights: [[FC - 9, FC - 9, '#8fd8ff'], [FC + 9, FC - 9, '#bfe8ff']],
    pillars: [[FC - 13, FC - 9], [FC + 13, FC - 9], [FC - 13, FC + 9], [FC + 13, FC + 9], [FC - 5, FC - 15.5], [FC + 5, FC - 15.5]],
    traps: [0.09, 0.25, 0.42, 0.6, 0.92, 1.1, 1.26, 1.43, 1.6, 1.78].map((u, i) => spiral(u, i % 2 ? 1.2 : -1.2)),
  },
};
// Der Jäger und das eigene Licht bzw. die Kälte: Zahlen, die auch die Anzeige braucht
export const HUNT = { roam: 3, chase: 4.5, perSeal: 0.3, see: 15, hit: 0.45, reach: 3.7 };
export const DARK = { full: 9.5, min: 4, ms: 48000, hurt: 0.03 };
export const COLD = { ms: 27000, gust: 2.2, warm: 0.4, fireR: 5.5, every: 24000, gustMs: 7000, hurt: 0.06 };
export const gustAt = (ms) => { const t = ms % COLD.every; return t > COLD.every - COLD.gustMs; };
