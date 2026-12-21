// Boss-Mechaniken: markierte Bodeneffekte (Telegraphs), Adds, Phasen, Raserei.
import { G } from './game.js';
import { Mob } from './entities.js';
import { MOBS } from '../shared/data/mobs.js';

const rnd = Math.random;

function engaged(mob) {
  const inst = mob.inst;
  const out = [];
  for (const id of mob.threat.keys()) {
    const p = inst.players.get(id);
    if (p && !p.dead) out.push(p);
  }
  return out;
}

function shout(mob, text) {
  mob.inst.near(mob, { t: 'shout', id: mob.id, msg: text }, 80);
}

function summon(mob, defId, n, radius = 4) {
  const inst = mob.inst;
  const targets = engaged(mob);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd();
    let x = mob.x + Math.cos(a) * radius, z = mob.z + Math.sin(a) * radius;
    if (!inst.map.walkable(x, z)) { x = mob.x; z = mob.z; }
    const add = new Mob(defId, x, z, inst);
    add.home = { x: mob.home.x, z: mob.home.z };
    add.leash = 60;
    inst.addMob(add);
    const t = targets[Math.floor(rnd() * targets.length)];
    if (t) add.threat.set(t.id, 30);
    inst.near(add, { t: 'fx', fx: 'summon', x, z });
  }
}

function circleAt(mob, x, z, r, delay, mult, name) {
  mob.inst.addTelegraph({ sh: 'c', x, z, r, delay, dmg: mob.atk * mult, src: mob, name });
}

function lineTo(mob, p, len, w, delay, mult) {
  const ang = Math.atan2(p.x - mob.x, p.z - mob.z);
  mob.inst.addTelegraph({ sh: 'l', x: mob.x, z: mob.z, ang, len, w, delay, dmg: mob.atk * mult, src: mob });
}

function lineAng(mob, ang, len, w, delay, mult) {
  mob.inst.addTelegraph({ sh: 'l', x: mob.x, z: mob.z, ang, len, w, delay, dmg: mob.atk * mult, src: mob });
}
// Ring aus Kreisen um den Boss: nur direkt am Boss oder weit draußen ist man sicher
function ring(mob, R, n, r, delay, mult, rot = 0) {
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2;
    const x = mob.x + Math.cos(a) * R, z = mob.z + Math.sin(a) * R;
    if (mob.inst.map.walkable(x, z)) circleAt(mob, x, z, r, delay, mult);
  }
}
// ---------------------------------------------------------------- Gruppen-Mechaniken (ohne Unterbrechen)
const pickPlayer = (m, notTank = false) => {
  const list = engaged(m);
  if (notTank && list.length > 1) {
    let tank = null, best = -1;
    for (const p of list) { const v = m.threat.get(p.id) || 0; if (v > best) { best = v; tank = p; } }
    const rest = list.filter((p) => p !== tank);
    return rest[Math.floor(rnd() * rest.length)];
  }
  return list[Math.floor(rnd() * list.length)];
};
// Kreise besetzen: je ein Spieler muss hinein, sonst trifft es alle
function soak(m, n, R, r, delay, mult) {
  const rot = rnd() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2;
    let x = m.x + Math.cos(a) * R, z = m.z + Math.sin(a) * R;
    if (!m.inst.map.walkable(x, z)) [x, z] = m.inst.map.nearestWalkable(x, z);
    m.inst.addTelegraph({ sh: 'soak', x, z, r, delay, dmg: m.atk * mult, src: m, need: 1 });
  }
}
// Markierung: folgt einem Spieler und explodiert; wer daneben steht, wird hart getroffen
function mark(m, r, delay, mult) {
  const p = pickPlayer(m, true);
  if (p) { m.inst.addTelegraph({ sh: 'mark', fol: p.id, x: p.x, z: p.z, r, delay, dmg: m.atk * mult, src: m }); m.inst.near(m, { t: 'shout', id: m.id, msg: `${p.name}, du bist gezeichnet!` }, 80); }
}
// Gemeinsamer Treffer: alle stellen sich zusammen, dann teilt sich der Schaden auf
function stack(m, r, delay, mult) {
  const p = pickPlayer(m);
  if (p) m.inst.addTelegraph({ sh: 'stack', fol: p.id, x: p.x, z: p.z, r, delay, dmg: m.atk * mult, src: m });
}
// Schutzkristalle: der Boss nimmt kaum Schaden, bis die Kristalle zerstört sind
function shieldPhase(m, baseId, n, R) {
  const inst = m.inst;
  const id = baseId + '_' + m.level;
  MOBS[id] ||= { ...MOBS[baseId], lvl: m.level };
  m.shields = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.6;
    let x = m.x + Math.cos(a) * R, z = m.z + Math.sin(a) * R;
    if (!inst.map.walkable(x, z)) [x, z] = inst.map.nearestWalkable(x, z);
    const c = new Mob(id, x, z, inst);
    c.leash = 60;
    inst.addMob(c);
    m.shields.push(c);
    inst.near(c, { t: 'fx', fx: 'summon', x, z });
  }
  inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 1 }, 80);
}
function checkShields(m) {
  if (m.shields && m.shields.every((c) => c.dead)) {
    m.shields = null;
    m.inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 0 }, 80);
    shout(m, 'Meine Kristalle! Das werdet ihr büßen!');
  }
}

// Harte Raserei nach Zeitlimit: Gruppen mit zu wenig Schaden werden überrannt
function hardEnrage(m, bs, t, limit, text) {
  if (bs.hard || t < limit) return;
  bs.hard = true;
  m.atk = Math.round(m.atk * 1.7);
  m.interval = m.def.interval * 0.5;
  m.speedMul = 1.35;
  shout(m, text);
  m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80);
}

const ENRAGE = { pilzkoenig: 240000, knochenkoenig: 300000 };
const SCRIPTS = {
  dornenmutter: {
    init: (m) => ({ dorn: 6000, soak: 14000 }),
    tick(m, bs, now) {
      if (now > bs.t0 + bs.dorn) {
        bs.dorn += 9000;
        shout(m, 'Dornenfeld!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.8, 1800, 1.4);
      }
      if (now > bs.t0 + bs.soak) {
        bs.soak += 20000;
        shout(m, 'Blütenkreise! Wer steht darin?');
        soak(m, Math.min(2, Math.max(1, engaged(m).length)), 6, 2.1, 3600, 2.6);
      }
    },
  },
  // Kristallkoloss (Wurzelhöhle, Ostflügel): Frontalstoß auf den Tank, Kristallregen, Splitter verteilen
  kristallkoloss: {
    init: () => ({ front: 5000, rain: 9000, mark: 15000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.front) { bs.front += 8000; const p = pickPlayer(m); if (p) { shout(m, 'Kristallstoß!'); m.channelUntil = now + 1500; lineTo(m, p, 14, 3.4, 1500, 2.2); } }
      if (t > bs.rain) {
        bs.rain += 12000;
        shout(m, 'Kristallregen!');
        for (let k = 0; k < 6; k++) { const a = rnd() * Math.PI * 2, d = 2 + rnd() * 8; const x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; if (m.inst.map.walkable(x, z)) circleAt(m, x, z, 2.2, 1700, 1.4); }
      }
      if (t > bs.mark) { bs.mark += 16000; mark(m, 4, 4000, 1.6); }
    },
  },
  // Schattenpriesterin (Gruft, Kapelle): Fluch-Markierungen, Diener, Schattenring
  schattenpriesterin: {
    init: () => ({ mark: 7000, ring: 12000, adds: 18000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.mark) { bs.mark += 13000; mark(m, 4.5, 4200, 1.8); }
      if (t > bs.ring) { bs.ring += 15000; shout(m, 'Schattenkreis!'); m.channelUntil = now + 2200; ring(m, 5, 9, 2, 2200, 1.6, t * 0.001); }
      if (t > bs.adds) { bs.adds += 24000; shout(m, 'Erhebt euch, Kinder der Nacht!'); summon(m, 'knochenbrut', 2); }
    },
  },
  pilzkoenig: {
    init: () => ({ spore: 7000, stomp: 12000, ring: 26000, wave: 0, soak: 18000, mark: 0, adds70: false, adds40: false, phase2: false, enraged: false, shield: false }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      const pct = m.hp / m.maxHp;
      if (t > bs.spore) {
        bs.spore += bs.phase2 ? 8000 : 11000;
        shout(m, 'Sporenregen!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.8, 1900, 1.35);
      }
      if (t > bs.stomp) {
        bs.stomp += 15000;
        shout(m, 'Pilzstampfer!');
        m.channelUntil = now + 2300;
        circleAt(m, m.x, m.z, 5.6, 2300, 2.5);
      }
      if (t > bs.ring) {
        // Pilzring: zwei Ringe nacheinander – erst innen sicher, dann außen
        bs.ring += 19000;
        shout(m, 'Hexenring!');
        ring(m, 6.5, 10, 2.1, 2200, 1.6, t * 0.001);
        ring(m, 10.5, 14, 2.1, 3600, 1.6, t * 0.001 + 0.2);
      }
      if (t > bs.soak) {
        bs.soak += 22000;
        shout(m, 'Sporenkreise! Stellt euch hinein!');
        soak(m, Math.min(3, Math.max(1, engaged(m).length)), 7, 2.2, 3800, 3.0);
      }
      if (pct < 0.6 && t > bs.mark) { bs.mark = t + 17000; shout(m, 'Sporenbefall!'); mark(m, 4.2, 4200, 1.7); }
      if (!bs.shield && pct < 0.45) { bs.shield = true; shout(m, 'Wurzelknollen, schützt euren König!'); shieldPhase(m, 'sporenknolle', 2, 8); }
      if (!bs.adds70 && pct < 0.7) { bs.adds70 = true; shout(m, 'Erhebt euch, meine Sporlinge!'); summon(m, 'sporling', 3); }
      if (!bs.phase2 && pct < 0.5) {
        bs.phase2 = true;
        bs.wave = t + 20000;
        m.interval = m.def.interval * 0.85;
        shout(m, 'Spürt die Wurzeln der Tiefe!');
        summon(m, 'moosschaber', 1, 5);
      }
      if (bs.phase2 && t > bs.wave) { bs.wave += 28000; shout(m, 'Sporlinge, zu mir!'); summon(m, 'sporling', 2); }
      if (!bs.adds40 && pct < 0.4) { bs.adds40 = true; shout(m, 'Mehr Sporlinge!'); summon(m, 'sporling', 4); }
      if (!bs.enraged && pct < 0.2) {
        bs.enraged = true;
        m.interval = m.def.interval * 0.62;
        shout(m, 'GENUG! Ich zerquetsche euch!');
        m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80);
      }
      hardEnrage(m, bs, t, ENRAGE.pilzkoenig, 'Die Höhle gehört MIR! Niemand entkommt!');
    },
  },
  ossar: {
    init: () => ({ whirl: 7000, slam: 11000, chain: 16000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.whirl) {
        bs.whirl += 12000;
        shout(m, 'Knochenwirbel!');
        m.channelUntil = now + 1900;
        circleAt(m, m.x, m.z, 4.8, 1900, 1.9);
      }
      if (t > bs.slam) {
        bs.slam += 12000;
        const list = engaged(m);
        const p = list[Math.floor(rnd() * list.length)];
        if (p) { shout(m, 'Grabesstoß!'); lineTo(m, p, 16, 3, 1600, 1.6); }
      }
      if (t > bs.chain) { bs.chain += 18000; shout(m, 'Knochenlast! Tragt sie gemeinsam!'); stack(m, 3.4, 3600, 2.2); }
    },
  },
  knochenkoenig: {
    init: () => ({ fire: 6000, storm: 13000, line: 9000, cross: 0, night: 0, chain: 15000, curse: 0, seals: 0, s75: false, s50: false, s25: false, phase2: false, phase3: false, shield: false }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      const pct = m.hp / m.maxHp;
      if (t > bs.fire) {
        bs.fire += bs.phase2 ? 7500 : 9500;
        shout(m, 'Seelenfeuer!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 3, 1800, 1.35);
      }
      if (t > bs.storm) {
        bs.storm += 16000;
        shout(m, 'Knochensturm!');
        m.channelUntil = now + 2500;
        circleAt(m, m.x, m.z, 6.6, 2500, 2.7);
      }
      if (bs.phase2 && t > bs.line) {
        bs.line += 10000;
        const list = engaged(m);
        shout(m, 'Schattenlinien!');
        for (let k = 0; k < Math.min(3, list.length); k++) lineTo(m, list[k], 26, 3.2, 1700, 2.0);
      }
      if (bs.phase2 && t > bs.cross) {
        // Grabeskreuz: vier Linien, die sich bei jedem Wirken weiterdrehen
        bs.cross += 14000;
        shout(m, 'Grabeskreuz!');
        m.channelUntil = now + 2000;
        const rot = (t / 14000) * 0.7;
        for (let k = 0; k < 4; k++) lineAng(m, rot + (k * Math.PI) / 2, 24, 3.4, 2000, 2.2);
      }
      if (bs.phase3 && t > bs.night) {
        // Ewige Nacht: Einschläge überall in der Halle
        bs.night += 6500;
        for (let k = 0; k < 7; k++) {
          const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 12;
          const x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d;
          if (m.inst.map.walkable(x, z)) circleAt(m, x, z, 2.4, 1700, 1.5);
        }
      }
      if (t > bs.chain) { bs.chain += 21000; shout(m, 'Seelenkette! Steht zusammen!'); stack(m, 3.6, 3800, 2.4); }
      if (bs.phase2 && t > bs.curse) { bs.curse = t + 16000; mark(m, 4.6, 4200, 1.9); }
      if (pct < 0.4 && t > bs.seals) { bs.seals = t + 24000; shout(m, 'Grabsiegel! Besetzt sie, oder verbrennt!'); soak(m, Math.min(3, Math.max(1, engaged(m).length)), 8, 2.4, 4200, 3.0); }
      if (!bs.shield && pct < 0.6) { bs.shield = true; shout(m, 'Grabeskristalle, nährt mich!'); shieldPhase(m, 'grabkristall', 3, 9); }
      if (!bs.s75 && pct < 0.75) { bs.s75 = true; shout(m, 'Diener, zu mir!'); summon(m, 'knochenbrut', 3); }
      if (!bs.phase2 && pct < 0.5) {
        bs.phase2 = true;
        bs.line = t + 3000;
        bs.cross = t + 8000;
        bs.s50 = true;
        m.interval = m.def.interval * 0.8;
        m.speedMul = 1.2;
        shout(m, 'Ihr wagt es?! Spürt die Macht der ewigen Nacht!');
        m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80);
        summon(m, 'knochenbrut', 4);
        summon(m, 'geisterritter', 1, 6);
      }
      if (!bs.phase3 && pct < 0.25) {
        bs.phase3 = true;
        bs.s25 = true;
        bs.night = t + 2000;
        shout(m, 'Steht auf, steht auf! Die Nacht verschlingt euch!');
        summon(m, 'knochenbrut', 4);
      }
      hardEnrage(m, bs, t, ENRAGE.knochenkoenig, 'Eure Zeit ist abgelaufen. STERBT!');
    },
  },
};

export function bossTick(m, now) {
  const sc = SCRIPTS[m.def.id];
  if (!sc) return;
  if (m.threat.size === 0) {
    if (m.bs) {
      // Kampf zurückgesetzt
      m.bs = null;
      m.interval = m.def.interval;
      m.speedMul = 1;
      m.atk = m.base.atk;
      m.hp = m.maxHp;
      m.inst.near(m, { t: 'h', s: m.id, d: m.id, v: 0, hp: m.hp, mhp: m.maxHp }, 80);
      if (m.shields) { m.shields = null; m.inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 0 }, 80); }
      if (m.def.boss === 'final') { m.inst.setSeal?.(false); m.inst.near(m, { t: 'bossinfo', id: m.id, left: 0 }, 120); }
      // beschworene Helfer verschwinden
      for (const o of m.inst.mobs.values()) if (o.leash === 60 && !o.dead) { o.dead = true; o.removeAt = now; m.inst.near(o, { t: 'die', id: o.id }); }
    }
    return;
  }
  if (!m.bs) {
    m.bs = { ...sc.init(m), t0: now };
    if (m.def.boss === 'final') {
      m.inst.setSeal?.(true);
      if (ENRAGE[m.def.id]) m.inst.near(m, { t: 'bossinfo', id: m.id, left: ENRAGE[m.def.id] }, 120);
    }
    if (m.def.boss === 'final') shout(m, m.def.id === 'pilzkoenig' ? 'Wer trampelt durch MEIN Reich?!' : 'Die Lebenden... in meiner Gruft? Ihr werdet mir dienen!');
  }
  sc.tick(m, m.bs, now);
  checkShields(m);
}

export function bossPull(mob, p) {
  G.now = Date.now();
}
