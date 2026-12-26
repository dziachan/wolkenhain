// Bewuchs der Oberwelt. Jede Region hat eigene Pflanzen und eigene Regeln: Große Dinge stehen in Gruppen,
// Lager und Straßen bleiben offen – so entstehen Lichtungen, Haine und Durchblicke statt gleichmäßig verstreuter Bäume.
import { mulberry32, fbm } from './rng.js';
import { WORLD, zoneAt, seaAt, pondAt, distToPaths } from './regions.js';

export function plantWorld(m, camps, keepClear) {
  const rnd = mulberry32(2576132614), big = [];
  const free = (x, z, d) => { for (const b of big) if (Math.hypot(b[0] - x, b[1] - z) < d + b[2]) return false; return true; };
  const put = (t, x, z, s, v = 0, block = 0, more) => {
    const o = { t, x, z, s, r: rnd() * 6.28, v, ...more };
    m.decor.push(o);
    if (block) m.block(x, z, block);
  };
  // große Einzelstücke halten Abstand voneinander
  const tall = (t, x, z, s, v, block, gap) => { if (!free(x, z, gap)) return false; big.push([x, z, gap]); put(t, x, z, s, v, block); return true; };

  for (let gz = 1.5; gz < WORLD - 1.5; gz += 3)
    for (let gx = 1.5; gx < WORLD - 1.5; gx += 3) {
      const x = gx + rnd() * 2.6, z = gz + rnd() * 2.6, a = rnd(), b = rnd(), c = rnd(), v = Math.floor(c * 3);
      const edge = Math.min(x, z, WORLD - x, WORLD - z), zone = zoneAt(x, z), sea = seaAt(x, z);
      if (edge < 9) {   // Rahmen der Welt, ohnehin gesperrt
        if (sea > -5) continue;
        if (zone === 'forest') { if (a < 0.4) tall('ancient', x, z, 1 + c * 0.4, v, 0, 2); }
        else if (zone === 'hills') { if (a < 0.5) tall('mesa', x, z, 1 + c * 0.5, v, 0, 3); }
        else if (zone === 'frost') { if (a < 0.35) tall('icepeak', x, z, 0.8 + c * 0.6, v, 0, 3); else if (a < 0.6) put('snowpine', x, z, 1.1 + c * 0.6, v); }
        else if (zone === 'coast') { if (a < 0.35) put('palm', x, z, 1 + c * 0.4, v); }
        else if (zone === 'moor') { if (a < 0.5) put(b < 0.4 ? 'willow' : 'deadtree', x, z, 1.2 + c * 0.7, v); }
        else if (a < 0.7) put(zone === 'autumn' ? 'maple' : b < 0.4 ? 'pine' : 'tree', x, z, 1.1 + c * 0.7, v);
        continue;
      }
      if (sea > -1.5) {   // Muscheln und Korallen im flachen Wasser
        if (sea < 9 && a < 0.1) put(b < 0.6 ? 'coral' : 'beachrock', x, z, 0.6 + c * 0.7, v);
        continue;
      }
      if (keepClear(x, z)) continue;
      let camp = 9;
      for (const [sx, sz, sr] of camps) camp = Math.min(camp, Math.hypot(x - sx, z - sz) / sr);
      const open = camp < 0.7, road = distToPaths(x, z), clump = fbm(x / 13, z / 13, 71, 3);
      const pond = pondAt(x, z, 1.5);
      if (pond) {
        const inside = Math.hypot(pond.x - x, pond.z - z) < pond.r - 1;
        if (pond.ice) { if (!inside && a < 0.35) put('icecrystal', x, z, 0.5 + c * 0.6, v); } else if (inside) { if (a < 0.5) put('lily', x, z, 0.8 + c * 0.6, v, 0, { y: 0.32 }); } else if (a < 0.7) put('reed', x, z, 0.9 + c * 0.7, v);
        continue;
      }
      switch (zone) {
        case 'forest':   // uralte Riesen in Gruppen, darunter Farne und leuchtende Pilze
          if (!open && road > 5.5 && clump > 0.44 && a < 0.5 && tall('ancient', x, z, 0.85 + c * 0.45, v, 1.7, 3.4)) break;
          if (!open && clump > 0.56 && a < 0.4) put('darkpine', x, z, 1 + c * 0.7, v, 0.7);
          else if (!open && a < 0.045) put('log', x, z, 0.9 + c * 0.4, v, 0.8);
          else if (a < 0.075) put('mossrock', x, z, 0.7 + c * 0.8, v, open ? 0 : 0.8);
          else if (a < 0.3) put('fern', x, z, 0.7 + c * 0.7, v);
          else if (a < 0.37) put('glowshroom', x, z, 0.25 + c * 0.4, v);
          else if (!open && a < 0.385) put('bigshroom', x, z, 0.8 + c * 0.6, v, 0.8);
          break;
        case 'autumn':   // goldene Haine, Kürbisse und Heuballen auf den Feldern
          if (!open && clump > 0.53 && a < 0.42) put(b < 0.3 ? 'birch' : 'maple', x, z, 0.95 + c * 0.5, v, 0.7);
          else if (!open && a < 0.03) put(b < 0.3 ? 'birch' : 'maple', x, z, 1.1 + c * 0.5, v, 0.7);
          else if (a < 0.05) put('haybale', x, z, 0.9 + c * 0.3, v, open ? 0 : 0.8);
          else if (a < 0.075) put('pumpkin', x, z, 0.7 + c * 0.6, v);
          else if (a < 0.15) put('leafpile', x, z, 0.7 + c * 0.7, v);
          else if (!open && a < 0.17) put('rock', x, z, 0.5 + c * 0.6, v, 0.7);
          break;
        case 'hills':   // roter Canyon: Tafelberge, Säulen, Kakteen, Kristalle
          if (!open && road > 7 && clump > 0.47 && a < 0.35 && tall('mesa', x, z, 0.75 + c * 0.6, v, 2.4 + c * 1.8, 4)) break;
          if (!open && clump > 0.5 && a < 0.42) put('redrock', x, z, 0.8 + c * 1.1, v, 0.9 + c * 0.6);
          else if (a < 0.03) put('redrock', x, z, 0.5 + c * 0.5, v, open ? 0 : 0.7);
          else if (a < 0.065) put('cactus', x, z, 0.8 + c * 0.6, v, open ? 0 : 0.6);
          else if (!open && a < 0.08) put('crystal', x, z, 0.7 + c * 0.6, v, 0.7);
          else if (a < 0.15) put('drybush', x, z, 0.6 + c * 0.6, v);
          break;
        case 'moor':   // Trauerweiden, tote Bäume, vergessene Gräber
          if (!open && road > 5 && clump > 0.52 && a < 0.22 && tall('willow', x, z, 0.9 + c * 0.4, v, 1, 2.6)) break;
          if (!open && clump > 0.45 && a < 0.2) put('deadtree', x, z, 0.9 + c * 0.7, v, 0.6);
          else if (!open && clump < 0.4 && a < 0.3) put('grave', x, z, 0.8 + c * 0.4, v, 0.5);
          else if (a < 0.03) put('mossrock', x, z, 0.6 + c * 0.7, v, open ? 0 : 0.8);
          else if (a < 0.11) put('reed', x, z, 0.7 + c * 0.6, v);
          else if (a < 0.14) put('glowshroom', x, z, 0.3 + c * 0.4, v);
          else if (a < 0.155) put('bones', x, z, 1 + c * 0.8, v);
          break;
        case 'frost':   // verschneite Tannen in Gruppen, Eisnadeln, Schneewehen
          if (!open && clump > 0.5 && a < 0.4) put('snowpine', x, z, 0.95 + c * 0.7, v, 0.7);
          else if (!open && a < 0.03) put('icecrystal', x, z, 0.8 + c * 0.9, v, 0.8);
          else if (a < 0.075) put('snowrock', x, z, 0.7 + c * 0.9, v, open ? 0 : 0.9);
          else if (a < 0.17) put('snowdrift', x, z, 1.4 + c * 1.6, v);
          else if (a < 0.18) put('icespike', x, z, 0.8 + c * 0.7, v);
          else if (!open && a < 0.183) put('snowman', x, z, 1, v, 0.6);
          break;
        case 'coast':   // Palmenhaine, Treibgut und Muscheln am Spülsaum
          if (sea > -12) { if (a < 0.05) put('shells', x, z, 1 + c * 0.6, v); else if (a < 0.07) put('driftwood', x, z, 0.9 + c * 0.5, v); else if (a < 0.085) put('beachrock', x, z, 0.8 + c * 0.8, v, open ? 0 : 0.8); else if (!open && a < 0.092) put('parasol', x, z, 1, v, 0.5); else if (!open && a < 0.098) put('boat', x, z, 1, v, 1.2); }
          else if (!open && clump > 0.47 && a < 0.2) put('palm', x, z, 0.9 + c * 0.5, v, 0.6);
          else if (a < 0.03) put('palm', x, z, 0.9 + c * 0.4, v, 0.5);
          else if (a < 0.055) put('beachrock', x, z, 0.6 + c * 0.8, v, open ? 0 : 0.7);
          else if (a < 0.12) put('bush', x, z, 0.6 + c * 0.5, v);
          break;
        case 'meadow':   // offene Blumenwiese mit lichten Baumgruppen
          if (!open && clump > 0.56 && a < 0.28) put(b < 0.2 ? 'blossom' : 'tree', x, z, 1 + c * 0.5, v, 0.7);
          else if (!open && a < 0.02) put(b < 0.4 ? 'blossom' : 'tree', x, z, 1.1 + c * 0.5, v, 0.7);
          else if (!open && a < 0.035) put('rock', x, z, 0.5 + c * 0.6, v, 0.7);
          else if (a < 0.09) put('bush', x, z, 0.6 + c * 0.5, v);
      }
    }
}

// Abgeschnittene Zellen sperren: niemand soll beim Einloggen oder Erscheinen eingeschlossen sein
export function closePockets(m, x0, z0) {
  const { w, h, grid } = m, seen = new Uint8Array(w * h), list = [Math.floor(z0) * w + Math.floor(x0)];
  seen[list[0]] = 1;
  while (list.length) {
    const k = list.pop(), i = k % w;
    for (const n of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < w * h && !seen[n] && grid[n] === 1) { seen[n] = 1; list.push(n); }
  }
  let shut = 0;
  for (let k = 0; k < grid.length; k++) if (grid[k] === 1 && !seen[k]) { grid[k] = 0; shut++; }
  return shut;
}
