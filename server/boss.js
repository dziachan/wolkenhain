// Boss-Mechaniken: markierte Bodeneffekte (Telegraphs), Adds, Phasen, Raserei.
import { G } from './game.js';
import { Mob } from './entities.js';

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

const SCRIPTS = {
  dornenmutter: {
    init: (m) => ({ dorn: 6000 }),
    tick(m, bs, now) {
      if (now > bs.t0 + bs.dorn) {
        bs.dorn += 9000;
        shout(m, 'Dornenfeld!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.8, 1800, 1.4);
      }
    },
  },
  pilzkoenig: {
    init: () => ({ spore: 7000, stomp: 12000, adds70: false, adds40: false, enraged: false }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      if (t > bs.spore) {
        bs.spore += 11000;
        shout(m, 'Sporenregen!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.6, 2000, 1.25);
      }
      if (t > bs.stomp) {
        bs.stomp += 15000;
        shout(m, 'Pilzstampfer!');
        m.channelUntil = now + 2300;
        circleAt(m, m.x, m.z, 5.6, 2300, 2.3);
      }
      const pct = m.hp / m.maxHp;
      if (!bs.adds70 && pct < 0.7) { bs.adds70 = true; shout(m, 'Erhebt euch, meine Sporlinge!'); summon(m, 'sporling', 3); }
      if (!bs.adds40 && pct < 0.4) { bs.adds40 = true; shout(m, 'Mehr Sporlinge!'); summon(m, 'sporling', 4); }
      if (!bs.enraged && pct < 0.2) {
        bs.enraged = true;
        m.interval = m.def.interval * 0.62;
        shout(m, 'GENUG! Ich zerquetsche euch!');
        m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80);
      }
    },
  },
  ossar: {
    init: () => ({ whirl: 7000, slam: 11000 }),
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
    },
  },
  knochenkoenig: {
    init: () => ({ fire: 6000, storm: 13000, line: 9000, s75: false, s50: false, s25: false, phase2: false }),
    tick(m, bs, now) {
      const t = now - bs.t0;
      const pct = m.hp / m.maxHp;
      if (t > bs.fire) {
        bs.fire += bs.phase2 ? 7500 : 9500;
        shout(m, 'Seelenfeuer!');
        for (const p of engaged(m)) circleAt(m, p.x, p.z, 3, 1800, 1.3);
      }
      if (t > bs.storm) {
        bs.storm += 16000;
        shout(m, 'Knochensturm!');
        m.channelUntil = now + 2500;
        circleAt(m, m.x, m.z, 6.6, 2500, 2.6);
      }
      if (bs.phase2 && t > bs.line) {
        bs.line += 10000;
        const list = engaged(m);
        shout(m, 'Schattenlinien!');
        for (let k = 0; k < Math.min(3, list.length); k++) lineTo(m, list[k], 26, 3.2, 1700, 2.0);
      }
      if (!bs.s75 && pct < 0.75) { bs.s75 = true; shout(m, 'Diener, zu mir!'); summon(m, 'knochenbrut', 3); }
      if (!bs.phase2 && pct < 0.5) {
        bs.phase2 = true;
        bs.line = t + 3000;
        bs.s50 = true;
        m.interval = m.def.interval * 0.8;
        m.speedMul = 1.2;
        shout(m, 'Ihr wagt es?! Spürt die Macht der ewigen Nacht!');
        m.inst.near(m, { t: 'fx', fx: 'enrage', id: m.id }, 80);
        summon(m, 'knochenbrut', 4);
      }
      if (!bs.s25 && pct < 0.25) { bs.s25 = true; shout(m, 'Steht auf, steht auf!'); summon(m, 'knochenbrut', 4); }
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
      m.hp = m.maxHp;
      m.inst.near(m, { t: 'h', s: m.id, d: m.id, v: 0, hp: m.hp, mhp: m.maxHp }, 80);
      // beschworene Helfer verschwinden
      for (const o of m.inst.mobs.values()) if (o.leash === 60 && !o.dead) { o.dead = true; o.removeAt = now; m.inst.near(o, { t: 'die', id: o.id }); }
    }
    return;
  }
  if (!m.bs) {
    m.bs = { ...sc.init(m), t0: now };
    if (m.def.boss === 'final') shout(m, m.def.id === 'pilzkoenig' ? 'Wer trampelt durch MEIN Reich?!' : 'Die Lebenden... in meiner Gruft? Ihr werdet mir dienen!');
  }
  sc.tick(m, m.bs, now);
}

export function bossPull(mob, p) {
  G.now = Date.now();
}
