// Boss-Mechaniken: markierte Bodeneffekte (Telegraphs), Adds, Phasen, Raserei.
import { G } from './game.js';
import { Mob } from './entities.js';
import { bossIntro, phase, arenaTick, arenaEnd } from './arena.js';
import { MOBS } from '../shared/data/mobs.js';
import { moveWithCollision } from '../shared/path.js';
import { summonBrood } from './prolog.js';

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
    shout(m, { pilzkoenig: 'Meine Knollen! Das werdet ihr büßen!', nerissa: 'Meine Perlen … Die Flut wird euch holen!', glazius: 'Mein ewiges Eis … zerbrochen?!' }[m.def.id] || 'Meine Kristalle! Das werdet ihr büßen!');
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

const ENRAGE = { pilzkoenig: 240000, knochenkoenig: 300000, nerissa: 270000, glazius: 330000 };
const START_SHOUT = {
  gewitterkeiler: 'GRRRROOOOARR!',
  pilzkoenig: 'Wer trampelt durch MEIN Reich?!',
  knochenkoenig: 'Die Lebenden... in meiner Gruft? Ihr werdet mir dienen!',
  nerissa: 'Ihr bringt Staub in mein Heiligtum? Die Flut wird euch reinwaschen!',
  glazius: 'Wärme... wie lästig. Ich werde euch zu ewigem Eis machen.',
};
// Fächer aus Linien vom Boss weg, mit einer Lücke: wer die Lücke findet, bleibt trocken
function fanWithGap(m, n, len, w, delay, mult) {
  const gap = rnd() * Math.PI * 2, half = Math.PI / n * 1.1;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    let d = Math.abs(a - gap) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d;
    if (d < half) continue;
    lineAng(m, a, len, w, delay, mult);
  }
}
const SCRIPTS = {
  // Donnerhauer (Prolog): stürmt in gerader Linie los. Kracht er dabei gegen den Fels, liegt er kurz benommen da.
  gewitterkeiler: {
    init: () => ({ rush: 2500, bolt: 6000, brood: 0, phase2: false, last: 0 }),
    tick(m, bs, now) {
      const t = now - bs.t0, list = engaged(m), p = list[0], dt = Math.min(0.2, (now - (bs.last || now)) / 1000);
      bs.last = now;
      if (bs.dash) {
        const D = bs.dash;
        if (now < D.from) return;
        const step = 20 * dt, [x, z] = moveWithCollision(m.inst.map, m.x, m.z, Math.sin(D.a) * step, Math.cos(D.a) * step);
        const went = Math.hypot(x - m.x, z - m.z);
        m.x = x; m.z = z; m.f = D.a; m.moving = true; m.channelUntil = now + 250;
        const crash = dt > 0 && went < step * 0.5;
        if (crash || now > D.until) {
          bs.dash = null; m.moving = false;
          if (crash) {
            m.channelUntil = m.stunUntil = now + 2600;
            m.inst.near(m, { t: 'prolog', krach: 1, x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10, id: m.id }, 80);
          }
        }
        return;
      }
      if (!p || now < m.stunUntil) return;
      if (t > bs.rush) {
        bs.rush = t + (bs.phase2 ? 6500 : 8000);
        const a = Math.atan2(p.x - m.x, p.z - m.z), wait = bs.phase2 ? 1150 : 1400, len = Math.min(26, Math.hypot(p.x - m.x, p.z - m.z) + 9), run = len / 20 * 1000;   // bis knapp hinter das Ziel, damit er in der Arena bleibt
        shout(m, 'Donnerhauer scharrt mit den Hufen!');
        m.inst.addTelegraph({ sh: 'l', x: m.x, z: m.z, ang: a, len, w: 3.6, delay: wait, dmg: m.atk * 2.6, src: m });
        m.channelUntil = now + wait + run; m.f = a;
        bs.dash = { a, from: now + wait, until: now + wait + run };
        return;
      }
      if (t > bs.bolt) {
        bs.bolt = t + (bs.phase2 ? 2600 : 7000);
        circleAt(m, p.x, p.z, 2.6, 1500, 1.5, 'blitz');
        if (bs.phase2) for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, d = 3 + rnd() * 8, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (m.inst.map.walkable(x, z)) circleAt(m, x, z, 2.6, 1500 + k * 250, 1.5, 'blitz'); }
      }
      if (!bs.phase2 && m.hp < m.maxHp * 0.5) { bs.phase2 = true; bs.rush = t + 3500; bs.bolt = t + 2500; phase(m, 2, now); summonBrood(m, 5); }
    },
  },
  orkan: {
    init: () => ({ next:G.now+2600, beat:0 }),
    tick(m,b,now) {
      if(now<b.next) return;
      b.next=now+(m.hp<m.maxHp*.45?5200:6800);
      if(++b.beat%3===0) {
        shout(m,'Schließt die Blaslöcher! Ein Wächter je Strudel!');
        soak(m,Math.min(5,engaged(m).length),6,2.4,4000,1.8);
        return;
      }
      // Zwei gegenläufige Fontänen wandern in drei Wellen über den Rücken.
      shout(m,'Der Wal holt Luft! Weicht zwischen die Fontänen aus!');
      const x=m.x,z=m.z;
      for(let i=0;i<3;i++) for(let j=-2;j<=2;j++) {
        const a=x+j*5.8, c=z+(i-1)*5*(b.beat%2?1:-1);
        if((j+i)%2 && m.inst.map.walkable(a,c)) circleAt(m,a,c,3,1550+i*680,1.65,'Walfontäne');
      }
    },
  },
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
  // ---------------- Korallentempel
  // Panzerkrabbe Knacks: Scherenschnapp nach vorn, gräbt sich ein und taucht unter einem Spieler wieder auf
  knacks: {
    init: () => ({ snap: 4000, dig: 11000, soak: 17000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.snap) { bs.snap += 7000; const p = pickPlayer(m); if (p) { shout(m, 'Knack-knack!'); m.channelUntil = now + 1300; lineTo(m, p, 9, 4, 1300, 2.0); } }
      if (t > bs.dig) {
        bs.dig += 14000;
        const p = pickPlayer(m, true);
        if (p) {
          shout(m, 'Knacks gräbt sich ein …');
          circleAt(m, p.x, p.z, 3.4, 2200, 2.0);
          m.channelUntil = now + 2300;
          m.inst.later(2100, () => { if (m.dead) return; const [x, z] = m.inst.map.walkable(p.x, p.z) ? [p.x, p.z] : m.inst.map.nearestWalkable(p.x, p.z); m.inst.near(m, { t: 'fx', fx: 'leap', id: m.id, x, z }); m.x = x; m.z = z; m.version++; });
        }
      }
      if (t > bs.soak) { bs.soak += 20000; shout(m, 'Perlenkreise – stellt euch hinein!'); soak(m, Math.min(2, Math.max(1, engaged(m).length)), 6, 2.1, 3800, 2.4); }
    },
  },
  // Korallenkoloss: wachsende Korallenringe, Splitterregen, Markierung
  korallenkoloss: {
    init: () => ({ ring: 6000, rain: 10000, mark: 15000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.ring) { bs.ring += 13000; shout(m, 'Korallen wachsen!'); m.channelUntil = now + 2000; circleAt(m, m.x, m.z, 4.2, 1800, 1.8); ring(m, 8, 12, 2, 3200, 1.5, t * 0.001); }
      if (t > bs.rain) {
        bs.rain += 12000;
        shout(m, 'Splitterregen!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.5, 1700, 1.4);
      }
      if (t > bs.mark) { bs.mark += 17000; mark(m, 4.2, 4000, 1.7); }
    },
  },
  // Gezeitenkönigin Nerissa: Flutfächer mit Lücke, Strudel, Perlenkreise, Gezeitenbund, Perlenaugen-Schild, Flut-Phase
  nerissa: {
    init: () => ({ fan: 9000, whirl: 6000, soak: 16000, stack: 24000, adds: 20000, mark: 0, shield: false, flood: false, rage: false }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      const pct = m.hp / m.maxHp;
      if (t > bs.whirl) { bs.whirl += bs.flood ? 7000 : 9500; shout(m, 'Strudel!'); for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.6, 1800, 1.35); }
      if (t > bs.fan) {
        bs.fan += bs.flood ? 13000 : 17000;
        shout(m, 'Gezeitenwelle! Sucht die Lücke!');
        m.channelUntil = now + 2600;
        fanWithGap(m, 14, 24, 3.2, 2600, 2.4);
      }
      if (t > bs.soak) { bs.soak += 23000; shout(m, 'Perlenkreise! Wer hält die Flut auf?'); soak(m, Math.min(3, Math.max(1, engaged(m).length)), 8, 2.3, 4000, 3.0); }
      if (t > bs.stack) { bs.stack += 26000; shout(m, 'Gezeitenbund – teilt euch die Last!'); stack(m, 3.6, 4200, 3.2); }
      if (t > bs.adds) { bs.adds += 30000; shout(m, 'Flutlinge, zu mir!'); summon(m, 'flutling', 3); }
      if (pct < 0.65 && t > bs.mark) { bs.mark = t + 18000; shout(m, 'Die Tiefe ruft dich!'); mark(m, 4.4, 4200, 1.8); }
      if (!bs.shield && pct < 0.5) { bs.shield = true; shout(m, 'Perlenaugen, schützt eure Königin!'); shieldPhase(m, 'perlenauge', 3, 9); }
      if (!bs.flood && pct < 0.35) {
        bs.flood = true;
        m.interval = m.def.interval * 0.8;
        shout(m, 'DIE FLUT KOMMT!');
        phase(m, 2, now);
        ring(m, 6, 10, 2.2, 2200, 1.6, t * 0.001);
        ring(m, 11, 16, 2.2, 3600, 1.6, t * 0.001 + 0.2);
      }
      if (!bs.rage && pct < 0.15) { bs.rage = true; m.interval = m.def.interval * 0.6; shout(m, 'Ich ertränke euch alle!'); m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80); }
      hardEnrage(m, bs, t, ENRAGE.nerissa, 'Der Tempel versinkt – und ihr mit ihm!');
    },
  },
  // ---------------- Frostzitadelle
  // Eiswolf Fenrik: Heulen ruft Welpen, Frostbiss in Linie, springt Markierte an
  fenrik: {
    init: () => ({ bite: 4500, howl: 12000, mark: 9000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.bite) { bs.bite += 7000; const p = pickPlayer(m); if (p) { shout(m, 'Frostbiss!'); m.channelUntil = now + 1200; lineTo(m, p, 11, 3.6, 1200, 2.1); } }
      if (t > bs.howl) { bs.howl += 20000; shout(m, 'AUUUUUH!'); summon(m, 'frostwelpe', Math.min(4, 1 + engaged(m).length), 5); circleAt(m, m.x, m.z, 5, 1600, 1.5); }
      if (t > bs.mark) { bs.mark += 15000; mark(m, 4.5, 3800, 1.8); }
    },
  },
  // Frostwächter: Eisfaust nach vorn, Frostsiegel besetzen, Eisregen
  frostwaechter: {
    init: () => ({ fist: 5000, rain: 9000, soak: 15000 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.fist) { bs.fist += 8000; const p = pickPlayer(m); if (p) { shout(m, 'Eisfaust!'); m.channelUntil = now + 1500; lineTo(m, p, 13, 4, 1500, 2.3); } }
      if (t > bs.rain) {
        bs.rain += 11000;
        shout(m, 'Eisregen!');
        for (let k = 0; k < 8; k++) { const a = rnd() * Math.PI * 2, d = 2 + rnd() * 9; const x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; if (m.inst.map.walkable(x, z)) circleAt(m, x, z, 2.2, 1700, 1.5); }
      }
      if (t > bs.soak) { bs.soak += 19000; shout(m, 'Frostsiegel – besetzt sie!'); soak(m, Math.min(3, Math.max(1, engaged(m).length)), 7, 2.2, 3800, 2.8); }
    },
  },
  // Frostkönig Glazius: Frostlanzen, Eissturm, Eisgrab, Frostsiegel, gefrorene Kette, Eiskristall-Schild, Blizzard-Phase
  glazius: {
    init: () => ({ lance: 6000, storm: 11000, soak: 17000, stack: 25000, mark: 9000, adds: 22000, shield: false, blizzard: false, rage: false, bliz: 0 }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      const pct = m.hp / m.maxHp;
      if (t > bs.lance) {
        bs.lance += bs.blizzard ? 7000 : 9000;
        shout(m, 'Frostlanzen!');
        m.channelUntil = now + 1600;
        for (const p of engaged(m)) lineTo(m, p, 18, 2.6, 1600, 1.7);
      }
      if (t > bs.storm) {
        bs.storm += 14000;
        shout(m, 'Eissturm!');
        for (let w = 0; w < 3; w++) m.inst.later(w * 900, () => {
          if (m.dead) return;
          for (let k = 0; k < 6; k++) { const a = rnd() * Math.PI * 2, d = 2 + rnd() * 12; const x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; if (m.inst.map.walkable(x, z)) circleAt(m, x, z, 2.3, 1600, 1.4); }
        });
      }
      if (t > bs.mark) { bs.mark += 16000; shout(m, 'Eisgrab!'); mark(m, 4.6, 4200, 1.9); }
      if (t > bs.soak) { bs.soak += 24000; shout(m, 'Frostsiegel! Stellt euch hinein!'); soak(m, Math.min(3, Math.max(1, engaged(m).length)), 8, 2.4, 4200, 3.2); }
      if (t > bs.stack) { bs.stack += 27000; shout(m, 'Gefrorene Kette – zusammen!'); stack(m, 3.6, 4400, 3.4); }
      if (t > bs.adds) { bs.adds += 32000; shout(m, 'Erhebt euch, meine Wölfe!'); summon(m, 'frostwelpe', 3); }
      if (!bs.shield && pct < 0.55) { bs.shield = true; shout(m, 'Ewiges Eis, umhülle mich!'); shieldPhase(m, 'eiskristall', 3, 9); }
      if (!bs.blizzard && pct < 0.35) {
        bs.blizzard = true;
        bs.bliz = t + 2000;
        m.interval = m.def.interval * 0.8;
        shout(m, 'BLIZZARD!');
        phase(m, 2, now);
      }
      // Blizzard: abwechselnd innen und außen – nah am König oder weit weg ist man sicher
      if (bs.blizzard && t > bs.bliz) {
        bs.bliz += 16000;
        m.channelUntil = now + 2400;
        if (Math.floor(bs.bliz / 16000) % 2) { circleAt(m, m.x, m.z, 6.5, 2400, 2.4); ring(m, 12, 16, 2.4, 4200, 1.8, t * 0.001); }
        else { ring(m, 6.5, 10, 2.2, 2400, 1.8, t * 0.001); circleAt(m, m.x, m.z, 3.2, 4200, 2.6); }
      }
      if (!bs.rage && pct < 0.15) { bs.rage = true; m.interval = m.def.interval * 0.6; shout(m, 'GEFRIERT!'); m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80); }
      hardEnrage(m, bs, t, ENRAGE.glazius, 'Die Zitadelle erstarrt – für immer!');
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
        phase(m, 2, now);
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
        phase(m, 2, now);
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
      arenaEnd(m.inst);
      m.inst.near(m, { t: 'boss', ev: 'end', id: m.id }, 200);
      if (m.shields) { m.shields = null; m.inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 0 }, 80); }
      if (m.def.boss === 'final') { m.inst.setSeal?.(false); m.inst.near(m, { t: 'bossinfo', id: m.id, left: 0 }, 120); }
      // beschworene Helfer verschwinden
      for (const o of m.inst.mobs.values()) if (o.leash === 60 && !o.dead) { o.dead = true; o.removeAt = now; m.inst.near(o, { t: 'die', id: o.id }); }
    }
    return;
  }
  if (!m.bs) {
    const wait = m.def.boss === 'final' ? bossIntro(m, now, START_SHOUT[m.def.id]) : 0;
    m.bs = { ...sc.init(m), t0: now + wait };
    if (m.def.boss === 'final') {
      m.inst.setSeal?.(true);
      if (ENRAGE[m.def.id]) m.inst.near(m, { t: 'bossinfo', id: m.id, left: ENRAGE[m.def.id] + wait }, 120);
      if (!wait) shout(m, START_SHOUT[m.def.id]);
    } else m.inst.near(m, { t: 'boss', ev: 'mini', id: m.id }, 60);
  }
  if (m.cineUntil > now) return;
  arenaTick(m, now);
  sc.tick(m, m.bs, now);
  checkShields(m);
}

export function bossEnd(inst, mob) { inst.telegraphs = inst.telegraphs.filter((t) => t.src !== mob); arenaEnd(inst); }

export function bossPull(mob, p) {
  G.now = Date.now();
}
