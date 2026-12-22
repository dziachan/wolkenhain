// Prolog „Die Sturmnacht“ (Daten in shared/prolog.js): eine eigene Instanz je neuer Figur.
// Geborgte Kraft: p.c zeigt währenddessen auf eine Kopie. Die echte Figur (p.acc.char) bleibt unberührt und nur sie wird gespeichert.
import { G, notice } from './game.js';
import { Mob, Npc, Chest } from './entities.js';
import { PROLOG, SCHRITTE, AHNEN, STEINE_Z, ARENA_Z, TOR_Z, bend, stepNo } from '../shared/prolog.js';
import { PATHS } from '../shared/data/paths.js';
import { SKILLS } from '../shared/data/skills.js';
import { ITEMS } from '../shared/data/items.js';
import { RESPAWN } from '../shared/maps.js';
import { xpToNext } from '../shared/formulas.js';
import { INVENTORY_SIZE, HOTBAR_SIZE } from '../shared/constants.js';
import { addItem } from './inventory.js';
import { giveXp } from './combat.js';
import { bossEnd } from './boss.js';

const KLINGE = 'karawanenklinge';
const KLINGE_IT = () => ({ id: KLINGE, r: 1, b: { str: 2 } });
const GHOST_LEVEL = 25;
const HERO_LEVEL = 3;   // Mindeststufe bei der Ankunft
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const real = (p) => p.acc.char;
const has = (c, id) => c.inv.some((it) => it?.id === id) || Object.values(c.equip).some((it) => it?.id === id);
const hero = (inst) => inst.players.values().next().value;
const say = (inst, msg) => inst.all({ t: 'prolog', say: msg });

// ---------------------------------------------------------------- Anfang und Ende
export function startProlog(p, Instance) {
  const c = real(p), inst = new Instance(PROLOG, { owner: p.id });
  // Unter der geborgten Kraft gespeichert: an den Steinen weitermachen
  let st = Math.max(0, Math.min(SCHRITTE.length - 1, c.prolog | 0));
  if (st === stepNo('rotte') || st === stepNo('boss')) st = stepNo('steine');
  if (st > stepNo('kiste') && !has(c, KLINGE)) st = stepNo('kiste');
  inst.prolog.first = st === 0;
  const [x, z] = SCHRITTE[st].start;
  inst.addPlayer(p, x, z);
  p.f = Math.PI;
  if (st === 0) p.sit = true;
  setStep(inst, st);
}

export function prologInit(inst) {
  const [kx, kz] = SCHRITTE[0].goal;
  const k = new Npc('konrad', kx, kz - 1.5, 0);
  Object.assign(k, { walk: 1, radius: 0.45, moving: false, strikeAt: 0 });
  inst.npcs.set(k.id, k);
  inst.prolog = { st: 0, konrad: k, kills: 0, waves: [], first: false };
}

// Zustand für den Client: Schritt, Zähler, Ziel
export function prologInfo(inst) {
  const P = inst.prolog, S = SCHRITTE[P.st];
  return { t: 'prolog', st: P.st, n: P.kills, first: P.first ? 1 : 0, dawn: S.id === 'tor' ? 1 : 0 };
}
const tell = (inst) => inst.all(prologInfo(inst));

function setStep(inst, st) {
  const P = inst.prolog, p = hero(inst), S = SCHRITTE[st];
  Object.assign(P, { st, kills: 0, waves: [], at: G.now });
  if (p) real(p).prolog = st;
  const [gx, gz] = S.goal || [0, 0];
  if (S.id === 'kampf' || S.id === 'hieb') for (let k = 0; k < S.n; k++) {
    const a = k / S.n * Math.PI * 2 + 0.6, r = 2.2 + (k % 2) * 1.4;
    spawn(inst, 'sturmfrischling', gx + Math.sin(a) * r, gz - 1 + Math.cos(a) * r);
  }
  if (S.id === 'kiste') chest(inst, gx, gz, true);
  if (S.id === 'rotte') P.waves = [[1500, 6, 0], [6000, 6, 0], [11000, 6, 2]].map(([ms, n, big]) => ({ at: G.now + ms, n, big }));
  if (S.id === 'tor' && p && !real(p).prologTruhe) chest(inst, ...inst.map.nearestWalkable(bend(ARENA_Z - 4), ARENA_Z - 4));
  tell(inst);
  P.first = false;
}
const next = (inst) => setStep(inst, inst.prolog.st + 1);

function spawn(inst, id, x, z, p = null) {
  [x, z] = inst.map.nearestWalkable(x, z);
  const m = new Mob(id, x, z, inst);
  m.prolog = 1; m.leash = 70;
  inst.addMob(m);
  if (p) { m.threat.set(p.id, 30); inst.near(m, { t: 'fx', fx: 'summon', x, z }); }
  return m;
}
export function summonBrood(m, n) {
  const p = hero(m.inst);
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; const o = spawn(m.inst, 'blitzfrischling', m.x + Math.sin(a) * 5, m.z + Math.cos(a) * 5, p); o.brood = 1; }
}
function chest(inst, x, z, still = false) {
  const c = new Chest(x, z, PROLOG);
  c.kiste = still;
  inst.chests.set(c.id, c);
}

// In die Stadt: am Ende der Geschichte oder über „Überspringen“
export function endProlog(p, skipped = false) {
  const inst = p.inst;
  if (!inst?.prolog || p.leavingProlog) return;
  p.leavingProlog = true;
  returnPower(p);
  const c = real(p);
  delete c.prolog; delete c.prologTruhe;
  if (!has(c, KLINGE)) { if (c.equip.weapon?.id === 'holzknueppel') c.equip.weapon = KLINGE_IT(); else addItem(c, KLINGE_IT()); }
  if (!c.quests.done.q_ahnen) c.quests.active.q_ahnen ??= 0;
  p.dead = false; p.sit = false;
  p.recalc();
  p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  inst.removePlayer(p);
  G.instances.delete(inst.id);
  G.overworld.addPlayer(p, RESPAWN.x, RESPAWN.z + 3);
  p.f = Math.PI;
  p.version++;
  p.leavingProlog = false;
  p.send({ t: 'prolog', ankunft: skipped ? 0 : 1 });
  notice(p, 'Neuer Auftrag: Das Leuchten der Ahnen', 'quest');
  G.save?.(p);
}

// ---------------------------------------------------------------- Geborgte Kraft
export function borrowPower(p, cls) {
  const A = AHNEN[cls], c = real(p);
  const skills = Object.keys(SKILLS).filter((id) => SKILLS[id].cls === cls && SKILLS[id].req <= GHOST_LEVEL).slice(0, 2);
  const g = structuredClone(c);
  // Freunde und Aussehen gehören weiter zur echten Figur
  g.friends = c.friends;
  Object.assign(g, {
    cls, level: GHOST_LEVEL, xp: 0, paragon: 0, build: { path: A.path, form: 0, mod: 1 }, talents: {}, stats: { ...A.stats },
    skills: Object.fromEntries([...PATHS[A.path].kit, ...skills].map((id) => [id, 3])),
    equip: { weapon: null, head: null, body: null, feet: { id: 'lederstiefel' }, ring: null }, inv: new Array(INVENTORY_SIZE).fill(null), hotbar: new Array(HOTBAR_SIZE).fill(null), returnWeapons: undefined, riding: false,
  });
  for (const id of A.gear) g.equip[ITEMS[id].slot] = { id, r: 3, b: {}, u: 8 };
  g.inv[0] = { id: 'trank_gross', n: 10 }; g.inv[1] = { id: 'mana', n: 10 };
  [...PATHS[A.path].kit, ...skills].forEach((s, i) => { g.hotbar[i] = { s }; });
  g.hotbar[8] = { i: 'trank_gross' }; g.hotbar[9] = { i: 'mana' };
  swap(p, g, cls);
  p.inst.near(p, { t: 'prolog', kraft: cls, id: p.id });
}
function returnPower(p) { if (p.ghost) swap(p, real(p), null); }
function swap(p, c, ghost) {
  p.c = c; p.ghost = ghost;
  p.buffs = []; p.cd = {}; p.gcdUntil = 0; p.casting = null; p.shield = 0; p.autoN = 0; p.charge = null; p.empower = null; p.procAt = 0; p.rush = { n: 0, until: 0 };
  p.recalc();
  p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  p.version++; p.dirtyMe = true;
}

// ---------------------------------------------------------------- Eingriffe aus dem Spiel
// Anklicken: Konrad, Ahnensteine. Liefert true, wenn der Prolog das Gespräch übernimmt.
export function prologNpc(p, n) {
  const P = p.inst.prolog, cls = n.npc.startsWith('stein_') && n.npc.slice(6), id = SCHRITTE[P.st].id;
  if (!cls) return say(p.inst, SCHRITTE[P.st].say);
  if (id !== 'steine' && id !== 'rotte' && id !== 'boss') return notice(p, id === 'tor' ? 'Der Stein schweigt wieder.' : 'Der Stein ist kalt und still.', 'info');
  if (p.ghost === cls || p.dead) return;
  borrowPower(p, cls);
  if (id === 'steine') next(p.inst);
}
export function prologChest(p, c) {
  const P = p.inst.prolog, id = SCHRITTE[P.st].id;
  if (p.chestsOpened.has(c.id)) return;
  if (c.kiste) {
    if (id !== 'kiste') return;
    p.chestsOpened.add(c.id);
    const it = KLINGE_IT();
    addItem(p.c, it);
    p.send({ t: 'loot', id: c.id, items: [it], gold: 0 });
    p.dirtyMe = true;
    return next(p.inst);
  }
  if (id !== 'tor') return;
  p.chestsOpened.add(c.id);
  const items = [{ id: 'karawanenweste', r: 2, b: { vit: 2, dex: 1 } }, { id: 'trank_klein', n: 10 }];
  for (const it of items) addItem(p.c, it);
  p.c.gold += 120;
  p.c.prologTruhe = 1;
  p.send({ t: 'loot', id: c.id, items, gold: 120 });
  p.dirtyMe = true;
}
export function prologKilled(inst, mob) {
  const P = inst.prolog, S = SCHRITTE[P.st];
  if (mob.def.boss) return bossDown(inst, mob);
  if (mob.brood) return;
  P.kills++;
  tell(inst);
  if (S.n && S.id !== 'boss' && P.kills >= S.n) inst.later(900, () => { if (inst.prolog.st === stepNo(S.id)) next(inst); });
}
function bossDown(inst, mob) {
  const p = hero(inst);
  bossEnd(inst, mob);
  for (const o of inst.mobs.values()) if (!o.dead) { o.dead = true; o.diedAt = G.now; o.removeAt = G.now + 1500; inst.near(o, { t: 'die', id: o.id }); }
  if (!p) return;
  real(p).prolog = stepNo('tor');   // auch wer jetzt die Verbindung verliert, hat gewonnen
  inst.later(3400, () => {
    if (!inst.players.has(p.id)) return;
    returnPower(p);
    inst.all({ t: 'prolog', kraft: 0, id: p.id });
    setStep(inst, stepNo('tor'));
    let need = 0;
    for (let l = p.c.level; l < HERO_LEVEL; l++) need += xpToNext(l);
    if (need > p.c.xp) giveXp(p, need - p.c.xp);
  });
}
export const prologRespawn = (inst) => SCHRITTE[inst.prolog.st].start;

// ---------------------------------------------------------------- Takt
export function prologTick(inst, now, dt) {
  const P = inst.prolog, p = hero(inst), S = SCHRITTE[P.st];
  if (!p) return;
  konrad(inst, P, p, S, now, dt);
  if (p.dead) return;
  if (S.id === 'wach') { const [x, z] = S.goal; if (Math.hypot(p.x - x, p.z - z) < 5) next(inst); }
  if (S.id === 'anlegen' && p.c.equip.weapon?.id === KLINGE) next(inst);
  if (S.id === 'rotte') for (const w of P.waves) if (!w.done && now >= w.at) {
    w.done = true;
    for (let k = 0; k < w.n + w.big; k++) {
      const a = -1.1 + 2.2 * k / (w.n + w.big - 1), r = 14 + (k % 3);
      spawn(inst, k < w.n ? 'blitzfrischling' : 'sturmkeiler', p.x + Math.sin(a) * r * 0.8, Math.max(34, p.z - Math.cos(a) * r), p);
    }
    inst.all({ t: 'prolog', welle: 1 });
  }
  if (S.id === 'boss' && !P.boss && p.z < ARENA_Z + 18) { P.boss = spawn(inst, 'gewitterkeiler', bend(ARENA_Z - 5), ARENA_Z - 5); P.boss.f = 0; }
  if (S.id === 'boss' && P.boss && !P.boss.dead && !P.boss.threat.size && dist(p, P.boss) < 14) P.boss.threat.set(p.id, 1);
  if (S.id === 'tor' && p.z < TOR_Z + 4 && now - P.at > 1500) endProlog(p);
}

// Konrad läuft voraus, wartet am Ziel und schlägt bei Kämpfen mit
function konrad(inst, P, p, S, now, dt) {
  const k = P.konrad;
  let foe = null, best = 9;
  if (S.n) for (const m of inst.mobs.values()) { if (m.dead || m.def.boss || !m.threat.size) continue; const d = dist(k, m); if (d < best) { best = d; foe = m; } }
  let to;
  if (foe) to = [foe.x, foe.z];
  else if (S.id === 'boss') to = P.boss ? [bend(44), 44] : [p.x + 2.5, p.z + 1];
  else if (S.id === 'rotte') to = [bend(STEINE_Z) + 3, STEINE_Z + 3];
  else if (S.id === 'steine') to = [bend(STEINE_Z) + 2.5, STEINE_Z + 4];
  else if (S.id === 'anlegen') to = [p.x + 2, p.z - 1];
  else if (S.id === 'kiste') to = [S.goal[0] - 2.6, S.goal[1] + 1];
  else if (S.id === 'tor') to = p.z < 20 ? [bend(TOR_Z + 2) - 2.5, TOR_Z + 3] : [p.x + 2.5, p.z - 1];
  else to = [S.goal[0] - 2, S.goal[1] + (S.n ? 5 : -1.5)];
  const d = Math.hypot(to[0] - k.x, to[1] - k.z);
  if (d > (foe ? 1.7 : k.moving ? 0.4 : 1.6)) inst.moveToward(k, ...inst.map.nearestWalkable(...to), d > 9 ? 7.5 : 5.2, dt, now);
  else { k.moving = false; const o = foe || p; k.f = Math.atan2(o.x - k.x, o.z - k.z); }
  if (foe && d < 2.4 && now > k.strikeAt) {
    k.strikeAt = now + 1300;
    inst.near(k, { t: 'atk', s: k.id, d: foe.id });
    const v = Math.min(foe.hp - 1, Math.round(foe.maxHp * 0.08));   // hilft, nimmt aber niemandem den letzten Schlag
    if (v > 0) { foe.hp -= v; inst.near(foe, { t: 'h', s: k.id, d: foe.id, v, hp: foe.hp, mhp: foe.maxHp }); }
  }
}
