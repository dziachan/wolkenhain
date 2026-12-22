// Gemalte Canvas-Texturen: Boden, Wände, Häuser, Effekte.
import { mulberry32, fbm, valueNoise, smoothstep } from '../../shared/rng.js';
import { PADDOCK } from '../../shared/town.js';
import { PATHS, TOWN, LAKE, WORLD, zoneWeights } from '../../shared/maps.js';
import { shade, mix, makeCanvas, circ, ell, fill, rrect, rgrad, vgrad } from './paint.js';

const GS = 2560;              // Kantenlänge der Bodentextur in Pixeln
const PX = GS / WORLD;        // Pixel pro Welteinheit

// ------------------------------------------------------------ Oberwelt-Boden
export function paintOverworldGround(map) {
  const S = GS;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  // 1) Grundfarben in niedriger Auflösung, weich hochskaliert
  const LR = 560;
  const low = makeCanvas(LR, LR);
  const lctx = low.getContext('2d');
  const img = lctx.createImageData(LR, LR);
  // gedämpfte, gemalte Töne (Salbeigrün, Ocker, Moos) statt Neon
  const meadow = [112, 158, 78], meadowL = [164, 178, 96], forest = [74, 118, 62], forestD = [50, 88, 54];
  const hillG = [150, 160, 98], rock = [176, 164, 138], moor = [92, 108, 88], moorD = [66, 84, 80], moorP = [108, 100, 116];
  const sand = [222, 200, 150], lakebed = [74, 132, 140];
  const ochre = [196, 170, 92], earth = [128, 112, 72];
  for (let j = 0; j < LR; j++)
    for (let i = 0; i < LR; i++) {
      const x = (i + 0.5) * (WORLD / LR), z = (j + 0.5) * (WORLD / LR);
      const w = zoneWeights(x, z);
      const n1 = fbm(x / 9, z / 9, 21, 3), n2 = valueNoise(x / 3.5, z / 3.5, 33);
      const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      let col = [0, 0, 0];
      const add = (cc, k) => { col[0] += cc[0] * k; col[1] += cc[1] * k; col[2] += cc[2] * k; };
      // Wiese mit Flecken aus gelbem Gras und dunklerem Klee
      const patch = fbm(x / 16, z / 16, 57, 3);
      add(mix3(mix3(meadow, meadowL, smoothstep(0.35, 0.75, n1)), ochre, smoothstep(0.58, 0.72, patch) * 0.55), w.meadow);
      add(mix3([0, 0, 0], earth, 0), 0);
      add(mix3(mix3(forestD, forest, smoothstep(0.3, 0.7, n1)), earth, smoothstep(0.62, 0.75, fbm(x / 6, z / 6, 61, 2)) * 0.45), w.forest);
      add(mix3(hillG, rock, smoothstep(0.5, 0.68, fbm(x / 7, z / 7, 44, 3))), w.hills);
      add(mix3(mix3(moorD, moor, n1), moorP, smoothstep(0.6, 0.8, n2) * 0.6), w.moor);
      const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
      if (dl < LAKE.r + 5) {
        const t = smoothstep(LAKE.r + 5, LAKE.r + 1.5, dl);
        col = mix3(col, sand, t);
        if (dl < LAKE.r) col = mix3(col, lakebed, smoothstep(LAKE.r, LAKE.r - 3, dl));
      }
      const edge = Math.min(x, z, WORLD - x, WORLD - z);
      if (edge < 10) col = mix3(col, [70, 120, 60], smoothstep(10, 4, edge) * 0.5);
      const v = (n2 - 0.5) * 14;
      const k = (j * LR + i) * 4;
      img.data[k] = col[0] + v; img.data[k + 1] = col[1] + v; img.data[k + 2] = col[2] + v * 0.6; img.data[k + 3] = 255;
    }
  lctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(low, 0, 0, S, S);

  const rnd = mulberry32(99);
  const P = (v) => v * PX;

  // 2) Grasbüschel, Blumen, Kleeblätter, Laub, Steinchen
  for (let k = 0; k < 62000; k++) {
    const x = rnd() * WORLD, z = rnd() * WORLD;
    const w = zoneWeights(x, z);
    const r = rnd();
    const px = P(x), pz = P(z);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2) continue;
    if (w.meadow + w.forest > 0.5) {
      if (r < 0.55) {
        ctx.strokeStyle = rnd() < 0.5 ? 'rgba(58,96,44,0.19)' : 'rgba(196,206,128,0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let b = 0; b < 3; b++) { ctx.moveTo(px + b * 2 - 2, pz); ctx.lineTo(px + b * 2 - 3 + rnd() * 2, pz - 4 - rnd() * 4); }
        ctx.stroke();
      } else if (r < 0.72 && w.forest > 0.5) {
        ell(ctx, px, pz, 3, 1.8, rnd() * 3); fill(ctx, rnd() < 0.5 ? 'rgba(200,140,60,0.32)' : 'rgba(120,90,40,0.5)');
      } else if (r < 0.75) {
        for (let p = 0; p < 3; p++) { circ(ctx, px + (p - 1) * 2.4, pz + (p === 1 ? -2 : 0), 2); fill(ctx, 'rgba(70,150,50,0.6)'); }
      }
    } else if (w.hills > 0.5) {
      if (r < 0.4) { ell(ctx, px, pz, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3); fill(ctx, rnd() < 0.5 ? 'rgba(150,140,120,0.7)' : 'rgba(215,205,180,0.7)'); }
      else if (r < 0.6) { ctx.strokeStyle = 'rgba(110,150,60,0.5)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(px + 1, pz - 5); ctx.moveTo(px + 2, pz); ctx.lineTo(px + 3.5, pz - 4); ctx.stroke(); }
    } else if (w.moor > 0.5) {
      if (r < 0.04) { ell(ctx, px, pz, 8 + rnd() * 14, 4 + rnd() * 7, rnd() * 3); fill(ctx, 'rgba(50,80,90,0.45)'); }
      else if (r < 0.4) { ctx.strokeStyle = 'rgba(40,70,60,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(px - 1, pz - 5); ctx.moveTo(px + 2, pz); ctx.lineTo(px + 2, pz - 6); ctx.stroke(); }
      else if (r < 0.45) { circ(ctx, px, pz, 1.2); fill(ctx, 'rgba(180,140,255,0.6)'); }
    }
  }

  // 3) Wege
  const strokePaths = (width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = P(width);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const path of PATHS) {
      ctx.beginPath();
      path.forEach(([x, z], i) => {
        // leicht geschwungen
        if (i === 0) ctx.moveTo(P(x), P(z));
        else {
          const [px0, pz0] = path[i - 1];
          const mx = (px0 + x) / 2 + (valueNoise(x, z, 5) - 0.5) * 3, mz = (pz0 + z) / 2 + (valueNoise(z, x, 6) - 0.5) * 3;
          ctx.quadraticCurveTo(P(mx), P(mz), P(x), P(z));
        }
      });
      ctx.stroke();
    }
  };
  strokePaths(6.6, 'rgba(120,110,70,0.28)');
  strokePaths(5.4, 'rgba(176,148,96,0.55)');
  strokePaths(4.6, '#c9ab7c');
  strokePaths(3.2, '#d6ba8c');
  for (const path of PATHS)
    for (let i = 0; i < path.length - 1; i++) {
      const [x1, z1] = path[i], [x2, z2] = path[i + 1];
      const L = Math.hypot(x2 - x1, z2 - z1);
      for (let k = 0; k < L * 1.4; k++) {
        const t = rnd();
        const x = x1 + (x2 - x1) * t + (rnd() - 0.5) * 4, z = z1 + (z2 - z1) * t + (rnd() - 0.5) * 4;
        ell(ctx, P(x), P(z), 1.2 + rnd() * 2, 1 + rnd(), rnd() * 3); fill(ctx, rnd() < 0.5 ? 'rgba(150,118,74,0.6)' : 'rgba(234,218,184,0.65)');
      }
    }

  // 4) Stadtplatz mit Pflastersteinen
  const tx = P(TOWN.x), tz = P(TOWN.z);
  // Stadtboden: gestampfte Erde mit Pflaster-Gassen, kleiner Platz in der Mitte
  for (let k = 0; k < 420; k++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 27, f = 1 - r / 29;
    ell(ctx, tx + Math.cos(a) * P(r), tz + Math.sin(a) * P(r), P(1.5 + rnd() * 3.5 * f + 1), P(1 + rnd() * 2.5 * f + 0.8), rnd() * 3);
    fill(ctx, rnd() < 0.7 ? `rgba(222,204,162,${0.3 * f + 0.08})` : `rgba(196,174,128,${0.22 * f + 0.05})`);
  }
  // Pflaster franst zum Stadtrand hin aus (einzelne Steine statt harter Kreisscheiben)
  const keepAt = (px, pz) => Math.max(0, Math.min(1, (25 - Math.hypot(px / PX - TOWN.x, pz / PX - TOWN.z)) / 7));
  const cobble = (cx, cz, R, cols, fade = false) => {
    ctx.save(); circ(ctx, cx, cz, R); ctx.clip();
    const st = P(1.0);
    for (let y = cz - R; y < cz + R; y += st)
      for (let x = cx - R + ((Math.round((y - cz) / st) & 1) * st) / 2; x < cx + R; x += st) {
        if (fade && rnd() > keepAt(x, y)) continue;
        rrect(ctx, x + 1, y + 1, st - 2 + rnd() * 1.5, st - 2.5 + rnd(), 4);
        fill(ctx, cols[Math.floor(rnd() * cols.length)]);
      }
    ctx.restore();
  };
  const STONE = ['#ece0c6', '#e2d4b6', '#f4ead4', '#dccaa8'];
  // Gassen entlang der Wege innerhalb der Stadt
  for (const path of PATHS) for (let i = 0; i < path.length - 1; i++) {
    const [x1, z1] = path[i], [x2, z2] = path[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1);
    for (let t = 0; t <= L; t += 1.6) {
      const x = x1 + (x2 - x1) * t / L, z = z1 + (z2 - z1) * t / L;
      const dT = Math.hypot(x - TOWN.x, z - TOWN.z);
      if (dT > 26) continue;
      circ(ctx, P(x), P(z), P(3.1)); fill(ctx, `rgba(206,190,160,${Math.min(1, (26 - dT) / 8)})`);
    }
  }
  for (const path of PATHS) for (let i = 0; i < path.length - 1; i++) {
    const [x1, z1] = path[i], [x2, z2] = path[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1);
    for (let t = 0; t <= L; t += 2.2) {
      const x = x1 + (x2 - x1) * t / L, z = z1 + (z2 - z1) * t / L;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) > 25) continue;
      cobble(P(x), P(z), P(2.7), STONE, true);
    }
  }
  circ(ctx, tx, tz, P(12.4)); fill(ctx, 'rgba(176,156,122,0.5)');
  circ(ctx, tx, tz, P(11.8)); fill(ctx, '#d6c6a6');
  cobble(tx, tz, P(11.8), STONE);
  // Ring aus größeren Steinen und Rosette um den Brunnen
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    rrect(ctx, tx + Math.cos(a) * P(11.3) - 6, tz + Math.sin(a) * P(11.3) - 6, 12, 12, 4);
    fill(ctx, '#c4b090');
  }
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 24 + ring * 8; k++) {
    const a = (k / (24 + ring * 8)) * Math.PI * 2, r = P(4.2 + ring * 1.3);
    rrect(ctx, tx + Math.cos(a) * r - 5, tz + Math.sin(a) * r - 5, 10, 10, 3);
    fill(ctx, ring % 2 ? '#e8a878' : '#f6ead2');
  }
  // Die Pferdeweide bleibt auch im Bereich der gestampften Stadtwege grün.
  const { left, right, back, front } = PADDOCK;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx + P(left), tz + P(back), P(right - left), P(front - back), P(.35));
  ctx.clip();
  ctx.fillStyle = '#85af50';
  ctx.fillRect(tx + P(left), tz + P(back), P(right - left), P(front - back));
  for (let i = 0; i < 160; i++) {
    ell(ctx, tx + P(left + rnd() * (right - left)), tz + P(back + rnd() * (front - back)),
      P(.38 + rnd()), P(.25 + rnd() * .41), rnd());
    fill(ctx, i % 2 ? '#d2e57050' : '#6892424c');
  }
  ctx.restore();

  return c;
}

// Feine Pinselstriche kacheln unabhängig von der großen Geländetextur.
// Helligkeitswerte liegen um 50 % und werden im Material um diesen Wert gewichtet.
export function groundDetail() {
  const size = 512, tile = makeCanvas(size, size), c = tile.getContext('2d');
  const random = mulberry32(39);
  c.fillStyle = '#808080'; c.fillRect(0, 0, size, size);
  for (let i = 0; i < 1450; i++) {
    const x = random() * size, y = random() * size;
    const r = 1.5 + random() ** 3 * 18, a = random() * 2 - 1;
    c.fillStyle = random() < .5 ? '#52525250' : '#bababa50';
    for (const dx of [0, x < 20 ? size : -size]) for (const dy of [0, y < 20 ? size : -size]) {
      const px = x + dx, py = y + dy;
      if (px < -r || py < -r || px > size + r || py > size + r) continue;
      ell(c, px, py, r, r * .42, a); c.fill();
    }
  }
  return tile;
}

// ------------------------------------------------------------ Dungeon-Boden
export function paintDungeonFloor(map) {
  const px = 12;
  const W = map.w * px, H = map.h * px;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rnd = mulberry32({ gruft: 7, korallentempel: 17, frostzitadelle: 29 }[map.id] || 3);
  const cave = map.theme === 'cave', temple = map.theme === 'temple', ice = map.theme === 'ice';
  ctx.fillStyle = '#0a0810';
  ctx.fillRect(0, 0, W, H);
  // begehbare Fläche
  for (let j = 0; j < map.h; j++)
    for (let i = 0; i < map.w; i++) {
      if (!map.walkableCell(i, j) && !map.def.open) continue;
      const n = fbm(i / 6, j / 6, 9, 3);
      if (cave) ctx.fillStyle = mix(mix('#4a3a30', '#3d4a2c', smoothstep(0.4, 0.7, n)), '#2f2a3a', smoothstep(0.65, 0.85, valueNoise(i / 3, j / 3, 4)) * 0.6);
      else if (temple) ctx.fillStyle = mix(mix('#c8b48a', '#a89a78', n), '#5a9a9a', smoothstep(0.6, 0.85, valueNoise(i / 4, j / 4, 6)) * 0.5);
      else if (ice) ctx.fillStyle = mix(mix('#cfe2ef', '#a8c4da', n), '#eef8ff', smoothstep(0.55, 0.8, valueNoise(i / 4, j / 4, 8)) * 0.7);
      else ctx.fillStyle = mix('#5e586c', '#4a4658', n);
      ctx.fillRect(i * px - 1, j * px - 1, px + 2, px + 2);
    }
  if (cave) {
    // Moos, leuchtende Flecken, Steinchen, Wurzeln
    for (let k = 0; k < map.w * map.h * 0.5; k++) {
      const x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      const r = rnd();
      if (r < 0.25) { ell(ctx, x * px, z * px, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3); fill(ctx, 'rgba(90,140,60,0.35)'); }
      else if (r < 0.32) { ctx.save(); ctx.shadowColor = '#7fd8ff'; ctx.shadowBlur = 6; circ(ctx, x * px, z * px, 1.3); fill(ctx, rnd() < 0.5 ? '#9fe8ff' : '#c8a0ff'); ctx.restore(); }
      else if (r < 0.6) { ell(ctx, x * px, z * px, 1 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3); fill(ctx, rnd() < 0.5 ? 'rgba(30,24,20,0.6)' : 'rgba(140,120,100,0.5)'); }
    }
    for (let k = 0; k < 120; k++) {
      let x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      ctx.beginPath(); ctx.moveTo(x * px, z * px);
      for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 2; z += (rnd() - 0.5) * 2; ctx.lineTo(x * px, z * px); }
      ctx.strokeStyle = 'rgba(90,60,40,0.7)'; ctx.lineWidth = 2 + rnd() * 2; ctx.lineCap = 'round'; ctx.stroke();
    }
  } else if (temple) {
    // große Sandsteinplatten mit türkisen Mosaikbändern, Sand und Muscheln
    const t = 3 * px;
    for (let y = 0; y < H; y += t)
      for (let x = 0; x < W; x += t) {
        if (!map.walkable(x / px + 1.5, y / px + 1.5)) continue;
        ctx.strokeStyle = 'rgba(90,70,40,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, t - 2, t - 2);
        if (rnd() < 0.18) { ctx.fillStyle = 'rgba(255,255,240,0.08)'; ctx.fillRect(x + 2, y + 2, t - 4, t - 4); }
        if ((x / t + y / t) % 6 === 0) { ctx.strokeStyle = 'rgba(40,170,180,0.55)'; ctx.lineWidth = 3; ctx.strokeRect(x + 6, y + 6, t - 12, t - 12); }
      }
    for (const [x0, z0, x1, z1] of [[53, 60, 57, 100], [53, 3, 57, 26]]) {
      ctx.fillStyle = 'rgba(30,140,160,0.55)'; ctx.fillRect(x0 * px, z0 * px, (x1 - x0) * px, (z1 - z0) * px);
      ctx.strokeStyle = '#ffd8a0'; ctx.lineWidth = 3; ctx.strokeRect(x0 * px + 4, z0 * px + 4, (x1 - x0) * px - 8, (z1 - z0) * px - 8);
    }
    for (let k = 0; k < map.w * map.h * 0.25; k++) {
      const x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      const r = rnd();
      if (r < 0.4) { ell(ctx, x * px, z * px, 3 + rnd() * 7, 2 + rnd() * 4, rnd() * 3); fill(ctx, 'rgba(230,210,160,0.35)'); }
      else if (r < 0.5) { ctx.save(); ctx.shadowColor = '#7fffe0'; ctx.shadowBlur = 6; circ(ctx, x * px, z * px, 1.2); fill(ctx, '#bffcff'); ctx.restore(); }
      else if (r < 0.56) { circ(ctx, x * px, z * px, 1.6); fill(ctx, rnd() < 0.5 ? '#ffd0c0' : '#ffe8f0'); }
    }
  } else if (ice) {
    // Eis und Schnee: Frostrisse, Schneeverwehungen, glatte Eisflächen
    for (let k = 0; k < map.w * map.h * 0.3; k++) {
      const x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      const r = rnd();
      if (r < 0.35) { ell(ctx, x * px, z * px, 4 + rnd() * 9, 2 + rnd() * 5, rnd() * 3); fill(ctx, 'rgba(255,255,255,0.45)'); }
      else if (r < 0.45) { ell(ctx, x * px, z * px, 6 + rnd() * 10, 4 + rnd() * 6, rnd() * 3); fill(ctx, 'rgba(120,180,230,0.25)'); }
    }
    for (let k = 0; k < 220; k++) {
      let x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      ctx.beginPath(); ctx.moveTo(x * px, z * px);
      for (let s = 0; s < 4; s++) { x += (rnd() - 0.5) * 2.5; z += (rnd() - 0.5) * 2.5; ctx.lineTo(x * px, z * px); }
      ctx.strokeStyle = 'rgba(90,140,190,0.5)'; ctx.lineWidth = 1 + rnd(); ctx.stroke();
    }
    // blauer Läufer durch Halle und Thron
    for (const [x0, z0, x1, z1] of (map.def.open ? [] : [[57, 4, 63, 28]])) {
      ctx.fillStyle = 'rgba(50,100,180,0.5)'; ctx.fillRect(x0 * px, z0 * px, (x1 - x0) * px, (z1 - z0) * px);
      ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 3; ctx.strokeRect(x0 * px + 4, z0 * px + 4, (x1 - x0) * px - 8, (z1 - z0) * px - 8);
    }
  } else {
    // Fliesen
    const t = 2 * px;
    for (let y = 0; y < H; y += t)
      for (let x = 0; x < W; x += t) {
        if (!map.walkable(x / px + 1, y / px + 1)) continue;
        ctx.strokeStyle = 'rgba(30,26,40,0.6)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, t - 2, t - 2);
        if (rnd() < 0.15) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 2, y + 2, t - 4, t - 4); }
        if (rnd() < 0.08) { ctx.beginPath(); ctx.moveTo(x + rnd() * t, y); ctx.lineTo(x + rnd() * t, y + t * 0.6); ctx.lineTo(x + rnd() * t, y + t); ctx.strokeStyle = 'rgba(20,16,30,0.6)'; ctx.lineWidth = 1; ctx.stroke(); }
      }
    // lila Teppich durch Räume
    const D = map.def;
    const runner = (x0, z0, x1, z1) => {
      ctx.fillStyle = '#5a2a6a'; ctx.fillRect(x0 * px, z0 * px, (x1 - x0) * px, (z1 - z0) * px);
      ctx.strokeStyle = '#d4a84a'; ctx.lineWidth = 3; ctx.strokeRect(x0 * px + 4, z0 * px + 4, (x1 - x0) * px - 8, (z1 - z0) * px - 8);
    };
    runner(58, 88, 62, 116);
    // Rundhalle: Ringe und Kreuz aus Teppich um den Thron
    for (const [r, wd] of [[16.5, 1.4], [9, 0.8], [4, 0.5]]) for (const [col, k] of [['#5a2a6a', 1], ['#d4a84a', 0.25]]) { ctx.beginPath(); ctx.arc(60 * px, 58 * px, r * px, 0, 7); ctx.strokeStyle = col; ctx.lineWidth = wd * px * k; ctx.stroke(); }
    // Knochenstaub
    for (let k = 0; k < 400; k++) {
      const x = rnd() * map.w, z = rnd() * map.h;
      if (!map.walkable(x, z)) continue;
      ell(ctx, x * px, z * px, 1 + rnd() * 2, 0.8 + rnd(), rnd() * 3); fill(ctx, 'rgba(220,210,190,0.35)');
    }
  }
  if (map.def.open) return c;
  // dunkler Rand an Wänden (Ambient Occlusion)
  for (let j = 0; j < map.h; j++)
    for (let i = 0; i < map.w; i++) {
      if (!map.walkableCell(i, j)) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (map.walkableCell(i + di, j + dj)) continue;
        const g = ctx.createLinearGradient((i + 0.5 + di * 0.5) * px, (j + 0.5 + dj * 0.5) * px, (i + 0.5 - di * 0.5) * px, (j + 0.5 - dj * 0.5) * px);
        g.addColorStop(0, 'rgba(0,0,0,0.55)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(i * px, j * px, px, px);
      }
    }
  return c;
}

// ------------------------------------------------------------ Wände
export function wallTexture(kind) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(kind === 'brick' ? 5 : kind === 'sandstone' ? 12 : kind === 'ice' ? 14 : 8);
  if (kind === 'sandstone') {
    ctx.fillStyle = '#9a8a68'; ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32)
      for (let x = (y / 32) % 2 ? -32 : 0; x < 128; x += 64) {
        const v = rnd();
        rrect(ctx, x + 2, y + 2, 60, 28, 3);
        fill(ctx, v < 0.3 ? '#d8c8a0' : v < 0.7 ? '#cbb98f' : '#e2d4b0');
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 3, y + 3, 58, 4);
      }
    // türkises Mosaikband und Korallen-/Algenbewuchs
    ctx.fillStyle = '#2fa8b8'; ctx.fillRect(0, 60, 128, 6);
    for (let x = 0; x < 128; x += 8) { ctx.fillStyle = (x / 8) % 2 ? '#ffd8a0' : '#7fffe0'; ctx.fillRect(x + 2, 61, 4, 4); }
    for (let k = 0; k < 8; k++) { ell(ctx, rnd() * 128, 100 + rnd() * 28, 6 + rnd() * 10, 3 + rnd() * 5); fill(ctx, rnd() < 0.5 ? 'rgba(255,120,110,0.45)' : 'rgba(50,160,110,0.45)'); }
  } else if (kind === 'ice') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#e8f6ff'); g.addColorStop(1, '#8fbce0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32)
      for (let x = (y / 32) % 2 ? -24 : 0; x < 128; x += 48) { ctx.strokeStyle = 'rgba(80,130,180,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, 46, 30); }
    for (let k = 0; k < 18; k++) { ctx.beginPath(); let x = rnd() * 128, y = rnd() * 128; ctx.moveTo(x, y); for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * 24; y += (rnd() - 0.5) * 24; ctx.lineTo(x, y); } ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke(); }
    for (let k = 0; k < 10; k++) { ell(ctx, rnd() * 128, rnd() * 128, 4 + rnd() * 8, 2 + rnd() * 4); fill(ctx, 'rgba(255,255,255,0.35)'); }
  } else if (kind === 'brick') {
    ctx.fillStyle = '#3a3448'; ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16)
      for (let x = (y / 16) % 2 ? -16 : 0; x < 128; x += 32) {
        const v = rnd();
        rrect(ctx, x + 1.5, y + 1.5, 29, 13, 2);
        fill(ctx, v < 0.3 ? '#6a6280' : v < 0.7 ? '#5e5772' : '#736b8a');
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 2, y + 2, 28, 3);
      }
    for (let k = 0; k < 6; k++) { ell(ctx, rnd() * 128, rnd() * 128, 6 + rnd() * 10, 3 + rnd() * 5); fill(ctx, 'rgba(70,110,60,0.35)'); }
  } else {
    ctx.fillStyle = '#5a4a40'; ctx.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 60; k++) { ell(ctx, rnd() * 128, rnd() * 128, 6 + rnd() * 14, 4 + rnd() * 9, rnd() * 3); fill(ctx, rnd() < 0.5 ? 'rgba(110,90,76,0.6)' : 'rgba(60,46,40,0.6)'); }
    for (let k = 0; k < 14; k++) { ctx.beginPath(); let x = rnd() * 128, y = rnd() * 128; ctx.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (rnd() - 0.5) * 20; y += rnd() * 14; ctx.lineTo(x, y); } ctx.strokeStyle = 'rgba(30,22,20,0.6)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    for (let k = 0; k < 10; k++) { ell(ctx, rnd() * 128, rnd() * 128, 5 + rnd() * 10, 3 + rnd() * 4); fill(ctx, 'rgba(90,140,70,0.45)'); }
  }
  return c;
}

// ------------------------------------------------------------ Häuser
export function houseWallTexture(front, v = 0) {
  const W = 256, H = 128;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const plaster = ['#fff4dc', '#fbe9cf', '#f4f0e6'][v % 3];
  ctx.fillStyle = plaster; ctx.fillRect(0, 0, W, H);
  const rnd = mulberry32(17 + v);
  for (let k = 0; k < 40; k++) { ell(ctx, rnd() * W, rnd() * H, 4 + rnd() * 10, 2 + rnd() * 5); fill(ctx, 'rgba(200,170,130,0.12)'); }
  // Steinsockel
  ctx.fillStyle = '#a89a86'; ctx.fillRect(0, H - 22, W, 22);
  for (let x = 0; x < W; x += 22) { rrect(ctx, x + 1, H - 20, 20, 9, 3); fill(ctx, '#bcae98'); rrect(ctx, x + 12, H - 10, 20, 9, 3); fill(ctx, '#b3a58f'); }
  // Fachwerk
  ctx.fillStyle = '#7a4a2a';
  ctx.fillRect(0, 0, W, 8); ctx.fillRect(0, H - 28, W, 7); ctx.fillRect(0, 0, 8, H); ctx.fillRect(W - 8, 0, 8, H);
  ctx.fillRect(W / 2 - 4, 0, 8, H - 22);
  ctx.save(); ctx.lineWidth = 7; ctx.strokeStyle = '#7a4a2a';
  ctx.beginPath(); ctx.moveTo(8, H - 28); ctx.lineTo(W / 2 - 4, 8); ctx.moveTo(W - 8, H - 28); ctx.lineTo(W / 2 + 4, 8); ctx.stroke();
  ctx.restore();
  const win = (x, y) => {
    rrect(ctx, x - 2, y - 2, 40, 36, 6); fill(ctx, '#7a4a2a');
    rrect(ctx, x + 2, y + 2, 32, 28, 4); fill(ctx, vgrad(ctx, y, y + 30, '#bfe8ff', '#5fa8e0'));
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x + 16, y + 2, 4, 28); ctx.fillRect(x + 2, y + 14, 32, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x + 5, y + 5, 6, 6);
    // Blumenkasten
    rrect(ctx, x - 3, y + 33, 42, 8, 3); fill(ctx, '#9b5a2a');
    for (let k = 0; k < 6; k++) { circ(ctx, x + 2 + k * 7, y + 32, 4); fill(ctx, ['#ff5a7a', '#ffe066', '#ff9ac0'][k % 3]); circ(ctx, x + 2 + k * 7, y + 32, 1.5); fill(ctx, '#fff'); }
  };
  if (front) {
    // Tür
    rrect(ctx, W / 2 - 24, H - 74, 48, 56, [24, 24, 0, 0]); fill(ctx, '#6a3a1a');
    rrect(ctx, W / 2 - 19, H - 69, 38, 51, [19, 19, 0, 0]); fill(ctx, vgrad(ctx, H - 69, H - 18, '#b0703a', '#8a5226'));
    ctx.fillStyle = '#6a3a1a'; ctx.fillRect(W / 2 - 1.5, H - 66, 3, 48);
    circ(ctx, W / 2 + 10, H - 42, 3); fill(ctx, '#ffd45a');
    win(30, 34); win(W - 70, 34);
  } else {
    win(W / 4 - 18, 34); win((W * 3) / 4 - 18, 34);
  }
  return c;
}

export function roofTexture(color) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = shade(color, -0.35); ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 14)
    for (let x = (y / 14) % 2 ? -8 : 0; x < 128; x += 16) {
      rrect(ctx, x + 1, y, 14, 16, [0, 0, 7, 7]);
      fill(ctx, vgrad(ctx, y, y + 16, shade(color, 0.15), shade(color, -0.15)));
    }
  return c;
}

// Ghibli-Putz: warme Grundfarbe, weiche Flecken, abgeplatzter Putz mit Ziegeln, Regenspuren (kachelbar, 4 m)
export function stuccoTexture(color, seed = 1) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(91 + seed);
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S);
  const wrap = (x, y, fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(x + ox, y + oy); };
  for (let k = 0; k < 90; k++) {
    const x = rnd() * S, y = rnd() * S, r = 8 + rnd() * 34, q = 0.4 + rnd() * 0.6, a = rnd() * 3, light = rnd() < 0.5;
    ctx.globalAlpha = 0.1 + rnd() * 0.12;
    wrap(x, y, (X, Y) => { ell(ctx, X, Y, r, r * q, a); fill(ctx, shade(color, light ? 0.28 : -0.07)); });
  }
  ctx.globalAlpha = 1;
  // Regenspuren
  for (let k = 0; k < 26; k++) {
    const x = rnd() * S, y = rnd() * S, L = 20 + rnd() * 70, w = 2 + rnd() * 5;
    wrap(x, y, (X, Y) => {
      const g = ctx.createLinearGradient(0, Y, 0, Y + L);
      g.addColorStop(0, 'rgba(110,80,60,0.05)'); g.addColorStop(1, 'rgba(110,80,60,0)');
      ctx.fillStyle = g; ctx.fillRect(X - w / 2, Y, w, L);
    });
  }
  // abgeplatzter Putz mit Ziegeln darunter
  for (let k = 0; k < 2; k++) {
    const x = 20 + rnd() * (S - 40), y = 20 + rnd() * (S - 40), R = 9 + rnd() * 13;
    const pts = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const r = R * (0.6 + rnd() * 0.5); pts.push([x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 0.8]); }
    const path = () => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
    ctx.save(); ctx.translate(1.5, 2); path(); ctx.fillStyle = shade(color, -0.28); ctx.fill(); ctx.restore();
    path(); ctx.fillStyle = '#9a6650'; ctx.fill();
    ctx.save(); path(); ctx.clip();
    for (let yy = y - R; yy < y + R; yy += 6)
      for (let xx = x - R * 1.5 + ((Math.round(yy) / 6) % 2) * 6; xx < x + R * 1.5; xx += 12) {
        rrect(ctx, xx + 1, yy + 1, 10, 4.5, 1.5); fill(ctx, ['#b8735a', '#a86650', '#c4846a', '#b07060'][Math.floor(rnd() * 4)]);
      }
    ctx.restore();
    ctx.save(); ctx.translate(-1, -1); path(); ctx.strokeStyle = shade(color, 0.3); ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }
  // Haarrisse und Sprenkel
  ctx.strokeStyle = shade(color, -0.35); ctx.lineWidth = 0.8; ctx.globalAlpha = 0.5;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); let x = rnd() * S, y = rnd() * S; ctx.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (rnd() - 0.5) * 14; y += 4 + rnd() * 8; ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (let k = 0; k < 500; k++) { const x = rnd() * S, y = rnd() * S; ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,250,235,0.25)' : 'rgba(80,60,40,0.12)'; ctx.fillRect(x, y, 1.5, 1.5); }
  return c;
}

// Mönch-und-Nonne-Ziegel (2 m pro Kachel); Reihen überlappen von oben nach unten
export function tileTexture(color, seed = 1) {
  const S = 128, cw = 16, rh = 16;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(51 + seed);
  ctx.fillStyle = shade(color, -0.45); ctx.fillRect(0, 0, S, S);
  for (let y = S; y > -rh; y -= rh)
    for (let x = 0; x < S; x += cw) {
      const g = ctx.createLinearGradient(x, 0, x + cw, 0);
      const tint = (rnd() - 0.5) * 0.22;
      const base = tint > 0 ? shade(color, tint) : shade(color, tint);
      g.addColorStop(0, shade(base, -0.32)); g.addColorStop(0.42, shade(base, 0.16)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -0.38));
      rrect(ctx, x + 0.5, y - 2, cw - 1, rh + 3, [2, 2, 7, 7]); ctx.fillStyle = g; ctx.fill();
      if (rnd() < 0.12) { rrect(ctx, x + 2, y + 4, cw - 4, rh - 6, 5); fill(ctx, 'rgba(118,132,86,0.35)'); }
      ctx.fillStyle = 'rgba(40,20,10,0.3)'; ctx.fillRect(x + 2, y + rh, cw - 4, 1.5);
    }
  return c;
}

// ------------------------------------------------------------ Effekte
export function blobTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(20,10,30,0.55)');
  g.addColorStop(0.6, 'rgba(20,10,30,0.35)');
  g.addColorStop(1, 'rgba(20,10,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.7)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

export function starTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.translate(32, 32);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const r = k % 2 ? 7 : 30;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

// Magischer Kreis (für Zauber und Boden-Telegraphs)
export function runeCircleTexture(color = '#ffffff') {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.translate(S / 2, S / 2);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.stroke();
  // Stern
  ctx.beginPath();
  for (let k = 0; k <= 5; k++) {
    const a = -Math.PI / 2 + ((k * 2) % 5) * ((Math.PI * 2) / 5);
    ctx.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
  }
  ctx.stroke();
  // Runen
  ctx.font = 'bold 18px serif';
  ctx.fillStyle = color;
  const runes = '✦◇✧◈✦◇✧◈✦◇✧◈';
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ctx.save(); ctx.rotate(a); ctx.fillText(runes[k], -6, -106); ctx.restore();
  }
  return c;
}

export function telegraphTexture() {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,60,40,0.18)');
  g.addColorStop(0.85, 'rgba(255,60,40,0.35)');
  g.addColorStop(0.95, 'rgba(255,90,60,0.9)');
  g.addColorStop(1, 'rgba(255,90,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

export function waterNormalCanvas() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 128, 128);
  const rnd = mulberry32(4);
  for (let k = 0; k < 40; k++) { ell(ctx, rnd() * 128, rnd() * 128, 6 + rnd() * 14, 2 + rnd() * 3); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.stroke(); }
  return c;
}
