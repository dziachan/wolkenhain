// Karten: Oberwelt "Wolkenhain-Tal" und zwei Dungeons.
// Deterministisch generiert — Server und Client erhalten exakt dasselbe Laufgitter.
import { mulberry32, fbm, distToSegment, clamp } from './rng.js';
import { WORLD, S, TOWN, CAVE, CRYPT, TEMPLE, FROST, LAKE, SEA_Y, PATHS, distToPaths, zoneAt, seaAt, overworldHeight, walkHeight, onPier, PIER } from './regions.js';
import { plantWorld, closePockets } from './nature.js';
export { WORLD, TOWN, CAVE, CRYPT, TEMPLE, FROST, LAKE, SEA_Y, PONDS, PATHS, ZONES, REGIONS, distToPaths, pavedAt, zoneAt, zoneWeights, seaAt, pondAt, PIER } from './regions.js';
import { buildTown, NORTH_GATE } from './town.js';
import { TRIALS } from './trials.js';
import { WEGE, TIDE } from './wege.js';
import { buildSky } from './sky.js';
import { PROLOG, PROLOG_DEF } from './prolog.js';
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
// Regionen, Gelände und Straßen: shared/regions.js · Bewuchs: shared/nature.js
const T = (x, z) => [x - 100 + TOWN.x, z - 150 + TOWN.z];   // Stadt-Koordinaten (altes Raster) -> Welt
export const RESPAWN = { x: TOWN.x, z: TOWN.z - 6 };

function buildOverworld() {
  const W = WORLD, H = WORLD;
  const m = new GameMap('welt', 'Wolkenhain-Tal', W, H);
  m.theme = 'overworld';
  m.heightAt = walkHeight;
  m.groundAt = overworldHeight;
  m.respawn = { ...RESPAWN };
  m.water = { x: LAKE.x, z: LAKE.z, r: LAKE.r + 2, y: -1.24 };

  // Grundgitter
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i + 0.5, z = j + 0.5;
      const d = Math.min(x, z, W - x, W - z);
      let ok = d > 6;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - 0.5 || (seaAt(x, z) > 2 && !onPier(x, z, 0.2))) ok = false;   // bis zu den Knien darf man ins Meer
      m.grid[j * W + i] = ok ? 1 : 0;
    }

  // Alter Zustand des Weltgenerators nach dem Stadtbau. Die Wildnis bleibt unverändert.
  const rnd = mulberry32(2576132614);
  const deco = m.decor;
  const add = (o) => { deco.push(o); if (o.block) m.block(o.x, o.z, o.block); };
  buildTown(m, TOWN);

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
  // Reviere: jede Monsterart hat ihr eigenes Gebiet mit Abstand zum nächsten (Weltkoordinaten: x, z, Radius, Anzahl).
  // Reihenfolge der Stufen: Wiese im Süden (1–2), West-/Ostwiese (4), Wiese nördlich der Stadt (5), Wald (7–9),
  // Wiesen-Nordrand als Übergang (9–10), Kieselhügel (10–14), Nebelmoor (16–23). Ab 20 zusätzlich die Himmelsgärten.
  const CAMPS = [
    // Sonnenwiesen (Süden): Puschel direkt vor der Stadt, Hüpfpilze dahinter
    ['puschel', 160, 292, 18, 13], ['puschel', 116, 268, 17, 11], ['puschel', 205, 278, 16, 10],
    ['huepfpilz', 78, 292, 20, 13], ['huepfpilz', 36, 262, 17, 11], ['huepfpilz', 230, 310, 12, 7], ['huepfpilz', 125, 306, 12, 7],
    // Westwiese und Ostwiese: Blattlinge
    ['blattling', 70, 232, 18, 12], ['blattling', 18, 222, 12, 8], ['blattling', 222, 236, 17, 11], ['blattling', 296, 246, 14, 9],
    // Wiese nördlich der Stadt: Hornhasen
    ['hornhase', 136, 190, 18, 12], ['hornhase', 186, 186, 16, 11], ['hornhase', 148, 148, 18, 12], ['hornhase', 190, 150, 14, 9],
    // Flüsterwald: nur noch Wurzelwichte und Waldwölfe
    ['wurzelwicht', 92, 182, 16, 11], ['wurzelwicht', 52, 168, 17, 11], ['wurzelwicht', 98, 142, 15, 10],
    ['waldwolf', 24, 140, 16, 10], ['waldwolf', 74, 112, 16, 10], ['waldwolf', 22, 98, 13, 8],
    // Wiesen-Nordrand: Übergang zu Moor und Hügeln
    ['waldwolf', 138, 108, 16, 10], ['steinkrabbe', 188, 108, 15, 10],
    // Kieselhügel
    ['steinkrabbe', 232, 192, 16, 11], ['steinkrabbe', 282, 206, 15, 10],
    ['kobold', 240, 152, 17, 12], ['kobold', 294, 158, 14, 9],
    ['funkenkaefer', 232, 106, 16, 11], ['funkenkaefer', 268, 124, 13, 8],
    // Nebelmoor
    ['moorgeist', 38, 46, 20, 13], ['moorgeist', 92, 62, 17, 11], 
    ['knochenwicht', 138, 50, 16, 11], ['knochenwicht', 192, 66, 15, 10],
    ['schattenwolf', 212, 32, 17, 11], ['schattenwolf', 258, 24, 15, 10], ['schattenwolf', 302, 22, 12, 7],
    ['steingolem', 292, 64, 16, 10], ['steingolem', 248, 66, 12, 7],
    // Frostgipfel: das Gebirge im Osten
    ['steingolem', 344, 92, 15, 9], ['steingolem', 424, 96, 14, 8], ['schattenwolf', 350, 32, 16, 10], ['schattenwolf', 420, 32, 15, 9],
    // Kieselhügel: der große Canyon
    ['kobold', 336, 190, 15, 10], ['kobold', 424, 200, 15, 9], ['funkenkaefer', 376, 146, 15, 10], ['funkenkaefer', 334, 146, 12, 7], ['steinkrabbe', 388, 192, 14, 9],
    // Perlenküste: im Westen harmlos, am Ostufer hausen die großen Krabben
    ['huepfpilz', 44, 356, 18, 11], ['blattling', 104, 362, 17, 11], ['huepfpilz', 208, 376, 16, 10], ['blattling', 270, 372, 17, 11],
    ['blattling', 296, 316, 15, 9], ['steinkrabbe', 386, 330, 14, 9], ['steinkrabbe', 388, 280, 14, 9], ['steinkrabbe', 336, 262, 15, 10],
    // seltene Monster (je eines)
    ['flauschbart', 186, 312, 8, 1], ['altborke', 62, 140, 8, 1], ['graufang', 30, 190, 8, 1],
    ['kieselfuerst', 262, 176, 8, 1], ['irrlichtmutter', 70, 30, 8, 1], ['golemherz', 274, 44, 8, 1],
];
  // Lager rücken von den Toren der neuen Dungeons weg, damit man dort nicht mitten im Rudel steht
  const awayFromGates = (x, z, r) => {
    for (const [gx, gz] of [TEMPLE, FROST]) {
      const d = Math.hypot(x - gx, z - gz), need = r + 12;
      if (d < need) { const k = need / Math.max(0.1, d); x = gx + (x - gx) * k; z = gz + (z - gz) * k; }
    }
    return [x, z];
  };
  for (let [mob, x, z, r, n] of CAMPS) {
    [x, z] = awayFromGates(x, z, r);
    m.spawns.push({ mob, x, z, r, n }); SP.push([x, z, r]);
  }
  // Lücken füllen: überall, wo weit und breit kein Lager ist, kommt eins hin (dieselbe Art wie das nächste Lager der Region)
  const fr = mulberry32(9090);
  for (let gz = 20; gz < WORLD - 14; gz += 22)
    for (let gx = 20; gx < WORLD - 14; gx += 22) {
      const x = gx + (fr() - 0.5) * 10, z = gz + (fr() - 0.5) * 10;
      const zone = zoneAt(x, z);
      if (zone === 'town' || !m.walkable(x, z) || seaAt(x, z) > -12) continue;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 48 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 10) continue;
      if (Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) < 24 || Math.hypot(x - FROST[0], z - FROST[1]) < 24) continue;
      // Lücke gehört zum Revier des nächsten festen Lagers im selben Gebiet: so mischen sich die Arten nicht
      let near = null, nd = Infinity;
      for (const c of CAMPS) { if (c[4] < 2 || zoneAt(c[1], c[2]) !== zone) continue; const d = Math.hypot(c[1] - x, c[2] - z); if (d < nd) { nd = d; near = c; } }
      if (!near) continue;
      const mob = near[0];
      if (m.spawns.some((sp) => Math.hypot(sp.x - x, sp.z - z) < sp.r + (sp.mob === mob ? 16 : 22))) continue;
      m.spawns.push({ mob, x, z, r: 13, n: 8 }); SP.push([x, z, 13]);
    }
  // ---- Elite-Gegner: jeder allein, abseits der Lager und der Tore ----
  const ELITES = [['aldric', 212, 130], ['grollmar', 302, 186], ['azura', 140, 19], ['silkara', 104, 95], ['morwurz', 53, 200]];
  for (const [mob, x, z] of ELITES) {
    m.spawns.push({ mob, x, z, r: 2, n: 1 }); SP.push([x, z, 5]);
  }
  // ---- Sehenswürdigkeiten: jede Gegend hat etwas zu entdecken ----
  m.landmarks = [];
  for (const [t, x, z, rot, blk, name] of [
    ['giantTree', 130, 290, 0.4, 5, 'Uralter Weltenbaum'], ['stoneCircle', 255, 300, 0, 1.6, 'Steinkreis der Winde'],
    ['airship', 185, 215, 0.9, 4.2, 'Abgestürztes Luftschiff'], ['shrine', 35, 200, 1.57, 2.4, 'Vergessener Waldschrein'],
    ['mushgrove', 50, 190, 0, 2.6, 'Riesenpilzhain'], ['crystalSpire', 290, 180, 0.3, 3.4, 'Kristallnadeln'],
    ['goblinCamp', 268, 150, -0.5, 1.4, 'Koboldlager'], ['dragonBones', 200, 130, 0.7, 1.8, 'Drachengrab'],
    ['ruinedTower', 130, 30, 0, 3.6, 'Eingestürzter Magierturm'], ['witchHut', 188, 40, 2.4, 2.6, 'Hütte der Moorhexe'],
    ['greatMaple', 178, 169, 0.5, 2.6, 'Der Goldene Ahorn'], ['heartTree', 72, 158, 0, 3.6, 'Herz des Waldes'], ['chapel', 62, 71, 0.5, 4, 'Versunkene Kapelle'],
    ['iceThrone', 356, 58, 0, 4.4, 'Thron des Winters'], ['rockArch', 310, 146, 1.48, 0, 'Das Felsentor'], ['lighthouse', 382, 372, 0, 2.8, 'Leuchtturm am Kap'],
    ['wreck', 84, 388, 0.7, 4.6, 'Wrack der Morgenröte'], ['pier', PIER.x, PIER.z, 0, 0, 'Lange Landungsbrücke'],
    ['jetty', LAKE.x - LAKE.r - 1, LAKE.z, Math.PI / 2, 0, 'Fischersteg']]) {
    deco.push({ t, x, z, rot, lm: name });
    if (t === 'rockArch') for (const s of [-1, 1]) m.block(x + Math.cos(rot) * 6 * s, z - Math.sin(rot) * 6 * s, 1.8);
    if (blk) { if (t === 'stoneCircle' || t === 'goblinCamp' || t === 'dragonBones') { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; m.block(x + Math.cos(a) * 5, z + Math.sin(a) * 5, 0.9); } } else m.block(x, z, blk); }
    m.landmarks.push({ t, x, z, name });
  }

  const keepClear = (x, z) => {
    if (Math.abs(x - TOWN.x) < 20 && Math.abs(z - TOWN.z - NORTH_GATE) < 3) return true;
    if (distToPaths(x, z) < 3.4) return true;
    if (m.landmarks.some((l) => Math.hypot(l.x - x, l.z - z) < (l.t === 'giantTree' || l.t === 'greatMaple' ? 12 : 9))) return true;
    if (ELITES.some(([, ex, ez]) => Math.hypot(ex - x, ez - z) < 6)) return true;   // Elite-Gegner brauchen Platz zum Kämpfen
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < 30) return true;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) return true;
    if (Math.hypot(x - CAVE[0], z - CAVE[1] - 4) < 9 || Math.hypot(x - CRYPT[0], z - CRYPT[1] - 3) < 11) return true;
    if (Math.hypot(x - TEMPLE[0], z - TEMPLE[1] - 3) < 11 || Math.hypot(x - FROST[0], z - FROST[1] - 3) < 12) return true;
    return false;
  };
  plantWorld(m, SP, keepClear);

  // Die Ausfallstraßen laufen durch die vier Tore.
  m.gates = PATHS.slice(0, 4).map(([, [x, z]], index) => {
    const r = Math.atan2(x - TOWN.x, z - TOWN.z);
    const dx = Math.sin(r), dz = Math.cos(r);
    const gate = index === 0 ? { x: TOWN.x, z: TOWN.z + NORTH_GATE, r, clock: true }
      : { x: TOWN.x + dx * 30.5, z: TOWN.z + dz * 30.5, r };
    for (const side of [-3.5, 3.5]) m.block(gate.x + side * dz, gate.z - side * dx, .68);
    return gate;
  });

  m.lifts = m.gates;
  // ---- NPCs ----
  m.npcs = [
    ...[['bruno', 85, 141, 0.9], ['mira', 115, 141, -0.9], ['yuna', 107, 144, -0.92], ['lotte', 88, 160, 2.2], ['elara', 112, 160, -2.2], ['tobi', 100, 162, 3.14],
      ['hanni', 118, 150, -1.57], ['wache', 95, 124, 0], ['kristall', 100, 137.5, 0]].map(([npc, x, z, f]) => { const [px, pz] = T(x, z); return { npc, x: px, z: pz, f }; }),
    { npc: 'hoehlenportal', x: CAVE[0], z: CAVE[1] + 4.5, f: 0 },
    { npc: 'gruftportal', x: CRYPT[0], z: CRYPT[1] + 4.5, f: 0 },
    { npc: 'tempelportal', x: TEMPLE[0], z: TEMPLE[1] + 4.2, f: 0 },
    { npc: 'frostportal', x: FROST[0], z: FROST[1] + 4.8, f: 0 },
  ];
  for (const n of m.npcs) if (!n.npc.endsWith('portal')) m.block(n.x, n.z, n.npc === 'kristall' ? 1.2 : 0.4);
  closePockets(m, RESPAWN.x, RESPAWN.z);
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
  // Grundrisse, Gruppen, Tore und Spielweise stehen in shared/wege.js
  wurzelhoehle: { name: 'Wurzelhöhle', theme: 'cave', minLevel: 8, rec: '10–14', boss: 'pilzkoenig', entrance: { map: 'welt', x: S(30), z: S(66) + 8 }, ...WEGE.wurzelhoehle },
  gruft: { name: 'Gruft von Nachtfels', theme: 'crypt', minLevel: 17, rec: '18–24', boss: 'knochenkoenig', entrance: { map: 'welt', x: S(100), z: S(17) + 9 }, ...WEGE.gruft },
  korallentempel: { name: 'Korallentempel', acc: 'den Korallentempel', theme: 'temple', minLevel: 13, rec: '14–18', boss: 'nerissa', entrance: { map: 'welt', x: TEMPLE[0], z: TEMPLE[1] + 8 }, ...WEGE.korallentempel },
  frostzitadelle: { name: 'Frostzitadelle', theme: 'ice', minLevel: 24, rec: '25–30', boss: 'glazius', entrance: { map: 'welt', x: FROST[0], z: FROST[1] + 9 }, ...WEGE.frostzitadelle },
};

PROLOG_DEF.entrance = { map: 'welt', x: RESPAWN.x, z: RESPAWN.z + 3 };
export const instDef = (id) => (id === PROLOG ? PROLOG_DEF : DUNGEONS[id]);   // auch der Prolog ist eine eigene Instanz

function buildDungeon(id) {
  const D = instDef(id);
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
          } else if (s.o) { if (Math.hypot(x - s.o[0], z - s.o[1]) <= s.o[2]) ok = true; }
          else if (s.ring) { const d = Math.hypot(x - s.ring[0], z - s.ring[1]); if (d >= s.ring[2] && d <= s.ring[3]) ok = true; }
        }
      if (D.rects) for (const [x0, z0, x1, z1] of D.rects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) ok = true;
      if (D.walk?.(x, z)) ok = true;
      if (i < 1 || j < 1 || i >= D.w - 1 || j >= D.h - 1) ok = false;
      m.grid[j * D.w + i] = ok ? 1 : 0;
    }
  if (D.pillars) for (const [x, z] of D.pillars) { m.block(x, z, 1.1); m.decor.push({ t: 'pillar', x, z }); }
  if (D.pools) for (const [x, z, r] of D.pools) m.block(x, z, r);
  m.packs = D.packs;
  m.trial = D.prolog ? null : { ...TRIALS[id], traps: D.traps };
  // Höhen: groundAt = fester Boden, heightAt = worauf man steht oder schwimmt (tide setzt nur der Client)
  if (D.height) {
    m.groundAt = D.height;
    m.heightAt = (x, z) => Math.max(D.height(x, z), m.tide === undefined ? -99 : m.tide - TIDE.swim);
  }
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
  if (D.prolog) {
    for (const [x, z, , , r] of D.wagons) m.block(x, z, r);
    for (const [x, z, r] of D.rocks) m.block(x, z, r);
    for (const s of D.stones) m.block(s.x, s.z, 0.6);
    m.npcs = D.stones.map((s) => ({ npc: 'stein_' + s.cls, x: s.x, z: s.z, f: Math.atan2(D.stones[2].x - s.x, 60 - s.z) }));
    return m;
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
    else if (id === 'himmel' || id === 'wal') cache.set(id, buildSky(GameMap, id));
    else if (instDef(id)) cache.set(id, buildDungeon(id));
    else throw new Error('Unbekannte Karte ' + id);
  }
  return cache.get(id);
}
export const clampTo = clamp;
