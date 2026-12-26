// Boss-Mechaniken. Regeln (vom User so gewünscht):
//   Endboss = genau zwei Mechaniken, Zwischenboss = genau eine, jeder Boss etwas anderes.
//   Nie zwei gleichzeitig: takt() startet die nächste erst nach einer Ruhepause, in der der Boss nur den Tank verprügelt.
//   Unter 50 % Leben kommen dieselben zwei Mechaniken etwas kräftiger, nichts Neues.
import { G } from './game.js';
import { Mob } from './entities.js';
import { bossIntro, phase, arenaTick, arenaEnd, flood } from './arena.js';
import { crossHits } from '../shared/arena.js';
import { freezePlayer, thawPlayer } from './freeze.js';
import { MOBS } from '../shared/data/mobs.js';
import { moveWithCollision } from '../shared/path.js';
import { summonBrood } from './prolog.js';
import { damagePlayer } from './combat.js';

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
// wer einstecken kann: Spieler und Bären (Mechaniken zählen und treffen nur Spieler)
const front = (mob) => [...mob.threat.keys()].map((id) => mob.inst.who(id)).filter((p) => p && !p.dead);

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

// ---------------------------------------------------------------- Taktgeber
// Jede Mechanik gibt eine Funktion zurück: läuft sie noch? Erst wenn sie vorbei ist, beginnt die Ruhepause (gap, ms).
// Rollt die Pause ab, folgt die andere Mechanik.
const until = (t) => (now) => now < t;
function takt(m, bs, now, gap, ...mechs) {
  if (bs.act) {
    if (bs.act(now)) return;
    bs.act = null;
    bs.next = now + gap;
    return;
  }
  bs.next ??= bs.t0 + Math.min(gap, 7000);
  if (now < bs.next || now < m.stunUntil || !engaged(m).length) return;
  const mech = mechs[(bs.turn = (bs.turn ?? -1) + 1) % mechs.length];
  bs.act = mech(m, bs, now) || until(now);
  m.kiteAt = Math.max(m.kiteAt || 0, now + 9000);   // während einer Mechanik kein Sprung hinterher
}
// Unter der Hälfte: Ansage mit Zeitlupe, danach dieselben Mechaniken etwas kräftiger. Wartet, bis die laufende Mechanik vorbei ist.
function half(m, bs, now, text) {
  if (bs.phase2 || bs.act || m.hp > m.maxHp * 0.5) return;
  bs.phase2 = true;
  bs.next = Math.max(bs.next || 0, now + 5000);
  shout(m, text);
  phase(m, 2, now);
}
const groupSize = (m) => Math.max(1, engaged(m).length);
const tankOf = (m) => {
  let tank = null, best = -1;
  for (const p of front(m)) { const v = m.tauntUntil > G.now && m.tauntBy === p.id ? Infinity : m.threat.get(p.id) || 0; if (v > best) { best = v; tank = p; } }
  return tank;
};
// Zufälliger Spieler, wenn möglich nicht der Tank
const pickPlayer = (m) => {
  const list = engaged(m), rest = list.length > 1 ? list.filter((p) => p !== tankOf(m)) : list;
  return rest[Math.floor(rnd() * rest.length)];
};
// Fehler kosten einen festen Anteil des Lebens: für jede Klasse und Ausrüstung gleich verständlich
const tele = (m, t, pct) => m.inst.addTelegraph({ ...t, pct: Math.min(0.9, pct * mechMul(m)), dmg: 1, src: m });
// In der Gruppe heilt jemand mit, darum wiegt ein Fehler dort schwerer als allein.
const mechMul = (m) => Math.min(1.7, 1 + 0.05 * ((m.inst.dungeon?.tier || 1) - 1)) * (m.inst.dungeon?.hard ? 1.15 : 1) * (0.85 + 0.15 * Math.min(5, m.inst.dungeon?.size || 1));
const field = (m, f) => m.inst.fields.push({ src: m, every: 500, next: 0, ...f, pct: f.pct * mechMul(m) });
const walk = (m, x, z) => (m.inst.map.walkable(x, z) ? [x, z] : m.inst.map.nearestWalkable(x, z));

// Schutzschild: kaum Schaden am Boss, bis alle Helfer zerstört sind
function shieldPhase(m, baseId, n, R) {
  const inst = m.inst, id = baseId + '_' + m.level, rot = rnd() * 6.28;
  MOBS[id] ||= { ...MOBS[baseId], lvl: m.level };
  m.shields = [];
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2, [x, z] = walk(m, m.x + Math.cos(a) * R, m.z + Math.sin(a) * R);
    const c = new Mob(id, x, z, inst);
    c.leash = 60;
    inst.addMob(c);
    m.shields.push(c);
    inst.near(c, { t: 'fx', fx: 'summon', x, z });
  }
  inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 1 }, 80);
}
function dropShield(m) {
  m.shields = null;
  m.inst.near(m, { t: 'fx', fx: 'bshield', id: m.id, on: 0 }, 80);
}

// ---------------------------------------------------------------- Mechaniken der Endbosse
// Sporenkönig 1: Schild aus Wurzelpilzen
function pilzschild(m, bs) {
  shout(m, 'Wurzelpilze, schützt euren König!');
  m.inst.all({ t: 'note', msg: 'Zerschlagt die Wurzelpilze, sie halten seinen Schild!', kind: 'warn' });
  shieldPhase(m, 'sporenknolle', Math.min(4, (groupSize(m) > 1 ? 3 : 2) + (bs.phase2 ? 1 : 0)), 7.5);
  return () => {
    if (m.shields?.some((c) => !c.dead)) return true;
    dropShield(m);
    shout(m, 'Meine Pilze! Das werdet ihr büßen!');
    return false;
  };
}
// Sporenkönig 2: Giftwolken im ganzen Raum. Sie bleiben liegen, dazwischen ist immer Platz.
const CLOUD = { r: 3, warn: 2400, stay: 11000 };
function giftwolken(m, bs, now) {
  shout(m, 'Atmet meine Sporen!');
  const n = bs.phase2 ? 10 : 7, spots = [], [ax, az, rx, rz] = m.inst.map.def.arena;
  const put = (x, z, gap) => { if (m.inst.map.walkable(x, z) && spots.every(([a, b]) => Math.hypot(a - x, b - z) > gap)) spots.push([x, z]); };
  for (const p of engaged(m)) put(p.x, p.z, CLOUD.r * 1.7);   // die ersten landen dort, wo jemand steht
  for (let k = 0; k < 200 && spots.length < n; k++) put(ax + (rnd() * 2 - 1) * rx, az + (rnd() * 2 - 1) * rz, CLOUD.r * 2 + 1.6);
  for (const [x, z] of spots) {
    tele(m, { sh: 'c', x, z, r: CLOUD.r, delay: CLOUD.warn }, 0.2);
    m.inst.later(CLOUD.warn, () => {
      if (m.dead || !m.bs) return;
      const id = m.id * 1000 + Math.floor(rnd() * 1000);
      field(m, { id, until: G.now + CLOUD.stay, pct: 0.04, test: (px, pz) => Math.hypot(px - x, pz - z) < CLOUD.r });
      m.inst.near({ x, z }, { t: 'fx', fx: 'zone', k: 'giftwolke', id, x, z, r: CLOUD.r, ms: CLOUD.stay, boss: 1 }, 80);
    });
  }
  return until(now + CLOUD.warn + CLOUD.stay);
}
// Nerissa 1: eine Hälfte des Raums läuft voll, beim nächsten Mal die andere
function flut(m, bs, now) {
  bs.side = bs.side ? -bs.side : m.x > m.inst.map.def.arena[0] ? 1 : -1;
  shout(m, 'Die Flut kommt!');
  return until(now + flood(m, bs.side, now, bs.phase2 ? 4200 : 5000, bs.phase2 ? 11000 : 9000));
}
// Nerissa 2: Wellen in alle Richtungen, zwei Lücken liegen sich gegenüber (später nur noch eine)
function sternwelle(m, bs, now) {
  shout(m, 'Gezeitenwelle! Sucht die Lücke!');
  const delay = 3000, n = 14, gap = rnd() * Math.PI * 2, gaps = bs.phase2 ? [gap] : [gap, gap + Math.PI];
  m.channelUntil = now + delay;
  for (let k = 0; k < n; k++) {
    const a = gap + ((k + 0.5) / n) * Math.PI * 2;
    if (gaps.some((g) => Math.cos(a - g) > Math.cos(0.75))) continue;
    tele(m, { sh: 'l', x: m.x, z: m.z, ang: a, len: 26, w: 3.2, delay }, 0.4);
  }
  return until(now + delay);
}
// Varkh 1: vier Klingen aus Seelenfeuer drehen sich langsam um ihn. Einfach mitlaufen.
function grabeskreuz(m, bs, now) {
  shout(m, 'Grabeskreuz! Tanzt mit mir!');
  const c = { x: m.x, z: m.z, a0: rnd() * 1.57, w: 2, len: 26, sp: (rnd() < 0.5 ? -1 : 1) * 0.34, wait: 2500, ms: bs.phase2 ? 12000 : 9000, flip: bs.phase2 ? 1 : 0 };
  const end = now + c.wait + c.ms, id = m.id * 1000 + 999;
  m.channelUntil = end;
  field(m, { id, until: end, pct: 0.14, test: (x, z, t) => crossHits(c, x, z, t - now) });
  m.inst.near(m, { t: 'fx', fx: 'kreuz', id, ...c }, 80);
  return until(end);
}
// Varkh 2: Skelette schlurfen auf ihn zu und heilen ihn. Wer sich in den Weg stellt oder spottet, hält sie auf.
function seelenmarsch(m, bs, now) {
  shout(m, 'Meine Diener! Bringt mir eure Seelen!');
  m.inst.all({ t: 'note', msg: 'Fangt die Skelette ab, bevor sie Varkh heilen!', kind: 'warn' });
  const g = groupSize(m), n = Math.min(5, (g > 2 ? 4 : g > 1 ? 3 : 2) + (bs.phase2 ? 1 : 0)), rot = rnd() * 6.28, list = [];
  const id = 'seelentraeger_' + m.level;
  MOBS[id] ||= { ...MOBS.seelentraeger, lvl: m.level };
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * 6.28, [x, z] = walk(m, m.x + Math.cos(a) * 14, m.z + Math.sin(a) * 14), s = new Mob(id, x, z, m.inst);
    s.home = { ...m.home }; s.leash = 60; s.goal = m;
    m.inst.addMob(s);
    list.push(s);
    m.inst.near(s, { t: 'fx', fx: 'summon', x, z });
  }
  const end = now + 22000;
  return (t) => {
    const left = list.filter((s) => !s.dead);
    if (left.length && t < end) return true;
    for (const s of left) { s.dead = true; s.removeAt = t + 300; m.inst.near(s, { t: 'die', id: s.id }, 80); }   // Zeit um: der Rest zerfällt, damit nie zwei Mechaniken zusammenlaufen
    return false;
  };
}
// Glazius 1: schließt jemanden in Eis ein. Die anderen schlagen ihn frei, allein taut man von selbst auf.
function eisgrab(m, bs, now) {
  const g = groupSize(m), n = bs.phase2 && g > 3 ? 2 : 1, chosen = new Set();
  for (let k = 0; k < 20 && chosen.size < n; k++) chosen.add(pickPlayer(m));
  const warn = 1800, blocks = [];
  let done = false;
  for (const p of chosen) {
    shout(m, `${p.name}, erstarre!`);
    m.inst.addTelegraph({ sh: 'eis', fol: p.id, x: p.x, z: p.z, r: 1.6, delay: warn, dmg: 0, src: m });
  }
  m.inst.later(warn, () => {
    done = true;
    if (m.dead || !m.bs) return;
    for (const p of chosen) if (!p.dead && p.inst === m.inst) blocks.push(freezePlayer(m, p, g > 1 ? 14000 : 3500, 0.03 * mechMul(m)));
    if (g > 1) m.inst.all({ t: 'note', msg: `Schlagt ${[...chosen].map((p) => p.name).join(' und ')} aus dem Eis!`, kind: 'warn' });
    else m.channelUntil = G.now + 3500;   // allein gegen ihn: er sieht zu, statt auf Wehrlose einzuschlagen
  });
  return () => !done || blocks.some((b) => !b.dead);
}
// Glazius 2: Eissturm. Erst ist es nur dicht bei ihm sicher, dann nur weit weg (später noch einmal dicht bei ihm).
const STORM = { near: 6, far: 9, delay: 3000 };
function eissturm(m, bs, now) {
  const waves = bs.phase2 ? 3 : 2;
  m.channelUntil = now + STORM.delay * waves + 200;
  for (let k = 0; k < waves; k++) m.inst.later(k * STORM.delay + 1, () => {
    if (m.dead || !m.bs) return;
    shout(m, k % 2 ? 'Und jetzt: WEG VON MIR!' : 'Eissturm! Nur bei mir ist es still.');
    if (k % 2) tele(m, { sh: 'c', x: m.x, z: m.z, r: STORM.far, ice: 1, delay: STORM.delay - 100 }, 0.5);
    else tele(m, { sh: 'o', x: m.x, z: m.z, r0: STORM.near, r: 24, delay: STORM.delay - 100 }, 0.5);
  });
  return until(now + STORM.delay * waves + 200);
}

const START_SHOUT = {
  gewitterkeiler: 'GRRRROOOOARR!',
  pilzkoenig: 'Wer trampelt durch MEIN Reich?!',
  knochenkoenig: 'Die Lebenden... in meiner Gruft? Ihr werdet mir dienen!',
  nerissa: 'Ihr bringt Staub in mein Heiligtum? Die Flut wird euch reinwaschen!',
  glazius: 'Wärme... wie lästig. Ich werde euch zu ewigem Eis machen.',
};
const duo = (gap, text, a, b) => ({
  init: () => ({ phase2: false }),
  tick(m, bs, now) { half(m, bs, now, text); takt(m, bs, now, gap, a, b); },
});
const solo = (gap, mech) => ({ init: () => ({}), tick(m, bs, now) { takt(m, bs, now, gap, mech); } });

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
  // ---------------- Endbosse: je zwei Mechaniken im Wechsel, dazwischen Ruhe
  pilzkoenig: duo(8000, 'Spürt die Wurzeln der Tiefe!', giftwolken, pilzschild),
  nerissa: duo(8000, 'DER OZEAN GEHORCHT MIR!', sternwelle, flut),
  knochenkoenig: duo(8000, 'Ihr wagt es?! Spürt die ewige Nacht!', grabeskreuz, seelenmarsch),
  glazius: duo(8000, 'Der Winter endet NIE!', eissturm, eisgrab),
  // Weltboss: Strudel besetzen und wandernde Fontänen
  orkan: duo(8000, 'Der Himmel selbst bricht über euch herein!',
    (m, bs, now) => {
      // Zwei gegenläufige Fontänen wandern in drei Wellen über den Rücken.
      shout(m, 'Der Wal holt Luft! Weicht zwischen die Fontänen aus!');
      const dir = (bs.dir = -(bs.dir || -1));
      for (let i = 0; i < 3; i++) for (let j = -2; j <= 2; j++) {
        const x = m.x + j * 5.8, z = m.z + (i - 1) * 5 * dir;
        if ((j + i) % 2 && m.inst.map.walkable(x, z)) circleAt(m, x, z, 3, 1900 + i * 800, 1.65);
      }
      return until(now + 3600);
    },
    (m, bs, now) => {
      shout(m, 'Schließt die Blaslöcher! Ein Wächter je Strudel!');
      soak(m, Math.min(5, groupSize(m)), 6, 2.4, 4600, 1.8);
      return until(now + 4600);
    }),
  // ---------------- Zwischenbosse: je eine Mechanik
  dornenmutter: solo(9000, (m, bs, now) => {
    shout(m, 'Dornenfeld!');
    for (const p of engaged(m)) circleAt(m, p.x, p.z, 2.8, 2000, 1.4);
    return until(now + 2000);
  }),
  // Kristallstoß auf den Tank: wer daneben steht, geht zur Seite
  kristallkoloss: solo(8000, (m, bs, now) => {
    const p = tankOf(m);
    if (!p) return null;
    shout(m, 'Kristallstoß!');
    m.channelUntil = now + 1900; m.f = Math.atan2(p.x - m.x, p.z - m.z);
    lineTo(m, p, 14, 3.4, 1900, 2.2);
    return until(now + 1900);
  }),
  // Schattenring: dicht an sie heran oder weit weg
  schattenpriesterin: solo(9000, (m, bs, now) => {
    shout(m, 'Schattenkreis!');
    m.channelUntil = now + 2500;
    ring(m, 5, 9, 2, 2500, 1.6, rnd());
    return until(now + 2500);
  }),
  // Knacks gräbt sich ein und taucht unter jemandem wieder auf
  knacks: solo(9000, (m, bs, now) => {
    const p = pickPlayer(m);
    if (!p) return null;
    const [x, z] = walk(m, p.x, p.z);
    shout(m, 'Knacks gräbt sich ein …');
    circleAt(m, x, z, 3.4, 2400, 2.0);
    m.channelUntil = now + 2500;
    m.inst.later(2300, () => { if (m.dead) return; m.inst.near(m, { t: 'fx', fx: 'leap', id: m.id, x, z }); m.x = x; m.z = z; m.version++; });
    return until(now + 2500);
  }),
  // Korallen wachsen erst bei ihm, dann weiter draußen: raus und wieder hinein
  korallenkoloss: solo(9000, (m, bs, now) => {
    shout(m, 'Korallen wachsen!');
    m.channelUntil = now + 2000;
    circleAt(m, m.x, m.z, 4.2, 2000, 1.8);
    ring(m, 8, 12, 2, 4000, 1.5, rnd());
    return until(now + 4000);
  }),
  fenrik: solo(16000, (m, bs, now) => {
    shout(m, 'AUUUUUH!');
    summon(m, 'frostwelpe', Math.min(4, 1 + groupSize(m)), 5);
    return until(now + 2000);
  }),
  // Frostsiegel: je eines muss jemand besetzen
  frostwaechter: solo(12000, (m, bs, now) => {
    shout(m, 'Frostsiegel – besetzt sie!');
    soak(m, Math.min(3, groupSize(m)), 6.5, 2.4, 4600, 2.6);
    return until(now + 4600);
  }),
  ossar: solo(8500, (m, bs, now) => {
    shout(m, 'Knochenwirbel!');
    m.channelUntil = now + 2200;
    circleAt(m, m.x, m.z, 4.8, 2200, 1.9);
    return until(now + 2200);
  }),
};
// Kreise besetzen: je ein Spieler muss hinein, sonst trifft es alle
function soak(m, n, R, r, delay, mult) {
  const rot = rnd() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2, [x, z] = walk(m, m.x + Math.cos(a) * R, m.z + Math.sin(a) * R);
    m.inst.addTelegraph({ sh: 'soak', x, z, r, delay, dmg: m.atk * mult, src: m, need: 1 });
  }
}

// Diener, die zu ihrem Herrn schlurfen (seelenmarsch). true = Bewegung hier erledigt, sonst kämpft er ganz normal.
export function walkerTick(inst, m, now, dt) {
  if (m.tauntUntil > now) return false;
  let block = null, bd = 2.6;
  for (const p of [...inst.players.values(), ...inst.bears.values()]) { if (p.dead) continue; const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < bd) { bd = d; block = p; } }
  m.threat.clear();
  if (block) { m.threat.set(block.id, 1); return false; }
  const g = m.goal;
  if (g.dead || !g.bs) return true;
  if (Math.hypot(g.x - m.x, g.z - m.z) < g.radius + 0.9) {
    const v = Math.round(g.maxHp * 0.03);
    g.hp = Math.min(g.maxHp, g.hp + v);
    inst.near(g, { t: 'heal', s: m.id, d: g.id, v, hp: Math.round(g.hp) }, 80);
    m.dead = true; m.removeAt = now + 300;
    inst.near(m, { t: 'die', id: m.id }, 80);
    return true;
  }
  inst.moveToward(m, g.x, g.z, m.def.speed * (m.slowUntil > now ? m.slowF : 1), dt, now);
  return true;
}

// Bleibende Gefahren am Boden (Giftwolken, Grabeskreuz): Schaden alle halbe Sekunde, auch wenn sich mehrere überlappen nur einmal
export function fieldTick(inst, now) {
  if (!inst.fields.length) return;
  inst.fields = inst.fields.filter((f) => f.until > now);
  for (const p of inst.players.values()) {
    if (p.dead || now < (p.fieldAt || 0)) continue;
    const f = inst.fields.find((f) => f.test(p.x, p.z, now));
    if (!f) continue;
    p.fieldAt = now + f.every;
    damagePlayer(f.src, p, p.s.maxHp * f.pct, { unavoidable: true, raw: true });
  }
}
function clearFields(m) {
  for (const f of m.inst.fields) if (f.src === m) m.inst.near(m, { t: 'fx', fx: 'zoneoff', id: f.id }, 120);
  m.inst.fields = m.inst.fields.filter((f) => f.src !== m);
  for (const p of m.inst.players.values()) thawPlayer(p);
}

export function bossTick(m, now) {
  const sc = SCRIPTS[m.def.id];
  if (!sc) return;
  if (m.threat.size === 0) {
    if (m.bs) {
      // Kampf zurückgesetzt
      m.bs = null;
      clearFields(m);
      m.inst.telegraphs = m.inst.telegraphs.filter((t) => t.src !== m);
      m.interval = m.def.interval;
      m.speedMul = 1;
      m.atk = m.base.atk;
      m.hp = m.maxHp;
      m.inst.near(m, { t: 'h', s: m.id, d: m.id, v: 0, hp: m.hp, mhp: m.maxHp }, 80);
      arenaEnd(m.inst);
      m.inst.near(m, { t: 'boss', ev: 'end', id: m.id }, 200);
      if (m.shields) dropShield(m);
      if (m.def.boss === 'final') m.inst.setSeal?.(false);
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
      if (!wait) shout(m, START_SHOUT[m.def.id]);
    } else m.inst.near(m, { t: 'boss', ev: 'mini', id: m.id }, 60);
  }
  if (m.cineUntil > now) return;
  arenaTick(m, now);
  sc.tick(m, m.bs, now);
}

export function bossEnd(inst, mob) { clearFields(mob); inst.telegraphs = inst.telegraphs.filter((t) => t.src !== mob); arenaEnd(inst); }
