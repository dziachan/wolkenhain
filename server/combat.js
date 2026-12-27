// Kampf: Schaden, Heilung, Tod, Erfahrung, Beute, Fertigkeiten.
import { CLASSES } from '../shared/data/classes.js';
import { immune, lightBonus } from './wege.js';
import { G, notice, sysMsg, sendAll } from './game.js';
import { Drop } from './entities.js';
import { giveLife, dropLife, push, defOf, execKit, stanceHit, spreadDots, guardOf, thornsOf, nodeNews, procKit, empowered, vulnOf, dashTo, hurtStock, setStock } from './builds.js';
import { bearOf, bearFail, damageBear } from './bears.js';
import { KIT } from '../shared/data/paths.js';
import { mitigate, missChance, levelDiffXp, xpToNext, XP_RATE } from '../shared/formulas.js';
import { SKILLS, skillValues } from '../shared/data/skills.js';
import { QUESTS, NPCS } from '../shared/data/npcs.js';
import { PARTY_SHARE_RANGE, PARTY_XP_PERCENT, MAX_LEVEL, GCD, CLASS_LEVEL } from '../shared/constants.js';
import { makeItem, addItem } from './inventory.js';
import { GEAR_CHANCE, worldGear } from './loot.js';
import { ITEMS } from '../shared/data/items.js';
import { SET_OF } from '../shared/data/sets.js';
import { CHAMPS } from '../shared/data/mobs.js';
import { ACHIEVEMENTS } from '../shared/data/achievements.js';

// Erfolge prüfen und freischalten (Titel)
export function checkAch(p) {
  if (p.ghost) return;   // geborgte Kraft im Prolog zählt nicht
  const c = p.c;
  for (const a of ACHIEVEMENTS) {
    if (c.ach[a.id] || a.stat(c) < a.goal) continue;
    c.ach[a.id] = 1;
    notice(p, `🏆 Erfolg: ${a.name}! Neuer Titel: „${a.title}“`, 'level');
    sendAll({ t: 'chat', ch: 'world', from: '🏆', msg: `${p.name} hat den Erfolg „${a.name}“ errungen!` });
    p.dirtyMe = true;
  }
}

const rnd = Math.random;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- Schaden
export function physDamage(p, mob, mult) {
  const miss = rnd() < missChance(p.level, p.s.hitBonus, mob.level);
  const crit = !miss && rnd() * 100 < p.s.crit;
  let d = p.s.atk * mult * (0.9 + rnd() * 0.2);
  if (crit) d *= p.s.critDmg || 1.8;
  return { d: mitigate(d, mob.defv), crit, miss };
}

const spellCrit = (p) => p.s.crit * (CLASSES[p.c.cls]?.spellCrit ?? 0.85);
// Schaden über Zeit (Brand, Gift, Blutung, brennender Boden): kann kritisch treffen, damit gute Ausrüstung auch dafür zählt
export function tickDamage(p, mob, amount, o) {
  const crit = rnd() * 100 < (p.s.magic ? spellCrit(p) : p.s.crit);
  damageMob(p, mob, crit ? amount * (p.s.critDmg || 1.8) : amount, { ...o, dot: 1, crit });
}
export function magicDamage(p, mob, mult, noCrit) {
  const crit = !noCrit && rnd() * 100 < spellCrit(p);
  let d = p.s.matk * mult * (0.92 + rnd() * 0.16);
  if (crit) d *= p.s.critDmg || 1.8;
  return { d: mitigate(d, mob.defv * 0.5), crit, miss: false };
}

export function addThreat(mob, p, v) {
  if (mob.dead || p.dead) return;
  const had = mob.threat.size > 0;
  mob.threat.set(p.id, (mob.threat.get(p.id) || 0) + v);
  // der Hüter gehört immer zum Kampf seines Bären, auch wenn er noch nichts getan hat
  if (p.kind === 'b' && !p.owner.dead && !mob.threat.has(p.owner.id)) mob.threat.set(p.owner.id, 1);
  if (!had) onAggro(mob, p);
}
// Spott: das Monster greift sec Sekunden nur who an (Spieler oder Bär), danach liegt who in der Bedrohung vorn
export function taunt(mob, who, sec) {
  if (mob.dead || who.dead || mob.def.static) return;
  let top = 0;
  for (const v of mob.threat.values()) top = Math.max(top, v);
  mob.tauntBy = who.id;
  mob.tauntUntil = G.now + sec * 1000;
  addThreat(mob, who, Math.max(50, top * 1.25 - (mob.threat.get(who.id) || 0)));
}

function onAggro(mob, p) {
  if (mob.pack) for (const o of mob.pack) if (o !== mob && !o.dead && o.threat.size === 0) o.threat.set(p.id, 1);
  if (mob.def.boss && mob.inst.onBossPull) mob.inst.onBossPull(mob, p);
}

export function damageMob(p, mob, amount, o = {}) {
  if (mob.dead || mob.cineUntil > G.now) return;   // während der Vorstellung kämpft niemand
  const inst = mob.inst;
  const now = G.now;
  const why = !o.dev && immune(mob);
  if (why) {
    if (!(p.immAt > now)) { p.immAt = now + 1200; p.send({ t: 'imm', id: mob.id, msg: why }); }
    return;
  }
  p.combatUntil = now + 6000;
  if (o.miss) {
    inst.near(mob, { t: 'h', s: p.id, d: mob.id, m: 1, k: o.skill });
    addThreat(mob, p, 1);
    return;
  }
  const fx = p.s.fx || {};
  if (fx.exec && !o.proc && mob.hp < mob.maxHp * 0.3) amount *= 1 + fx.exec / 100;   // Henker; Explosion und Kettenblitz enthalten ihn schon
  if (!o.dev && mob.shields && mob.shields.some((c) => !c.dead)) amount *= 0.12;   // Schutzkristalle stehen noch
  if (inst.weg) amount *= lightBonus(inst, mob);
  if (mob.marks && !o.dev) amount *= 1 + vulnOf(p, mob);   // Beutezeichen, gebrochene Rüstung
  const v = Math.max(1, Math.round(amount));
  mob.hp -= v;
  if (!mob.tag) mob.tag = p.tagKey();
  addThreat(mob, o.by || p, v * (o.by ? 1 : p.s.threatMul) * (o.threat || 1));
  inst.near(mob, { t: 'h', s: p.id, d: mob.id, v, c: o.crit ? 1 : 0, k: o.skill, b: o.big ? 1 : undefined, sd: o.side ? 1 : undefined, dot: o.dot ? 1 : 0, by: o.by?.id, hp: Math.max(0, mob.hp), mhp: mob.maxHp });
  if (!o.by && p.bear?.pet.feed) { const b = bearOf(p); if (b && !b.dead) b.hp = Math.min(b.s.maxHp, b.hp + v * b.pet.feed); }   // Blutsbund
  if (!o.proc && !o.dot) procs(p, mob, v, o, fx);
  // Wucht: schwere Treffer werfen normale Monster zurück und bringen sie kurz aus dem Tritt
  const heavy = v / mob.maxHp;
  if (!o.dot && !o.proc && mob.hp > 0 && !mob.def.boss && !mob.def.static && (o.crit || o.big || heavy > 0.18) && now > (mob.pushedAt || 0) + 700) {
    mob.pushedAt = now;
    push(mob, p.x, p.z, (o.big ? 1.5 : 0.6) / Math.sqrt(mob.def.scale || 1));
    mob.nextAttack = Math.max(mob.nextAttack || 0, now + 350);
  }
  if (mob.hp <= 0) killMob(mob, p, o.dot ? 0.4 : Math.min(2.4, 0.5 + heavy * 0.9 + (o.crit ? 0.4 : 0) + (o.big ? 0.8 : 0)));
}

// Effekte bei eigenen Treffern
function procs(p, mob, v, o, fx) {
  const inst = mob.inst, now = G.now;
  if (fx.ls) p.hp = Math.min(p.s.maxHp, p.hp + v * fx.ls / 100);
  if (fx.mana) p.mp = Math.min(p.s.maxMp, p.mp + fx.mana);
  if (fx.boom && o.crit) {
    inst.near(mob, { t: 'fx', fx: 'proc', k: 'boom', x: mob.x, z: mob.z });
    for (const m of inst.mobs.values()) if (m !== mob && !m.dead && dist(m, mob) < 3.4) damageMob(p, m, v * fx.boom / 100, { proc: 1, skill: 'boom' });
  }
  if (fx.gift && !mob.dead) {   // Set-Gift: frischt sich auf, stapelt nicht
    const dmg = Math.max(1, Math.round(p.s.dex * fx.gift / 100));
    let D = mob.dots.find((x) => x.src === p && x.tag === 'setgift');
    if (!D) mob.dots.push(D = { src: p, k: 'setgift', tag: 'setgift', n: 1, next: now + 1000 });
    D.dmg = dmg; D.until = now + 4000;
  }
  if (fx.chain && rnd() * 100 < fx.chain) {
    const near = [...inst.mobs.values()].filter((m) => m !== mob && !m.dead && dist(m, mob) < 7).sort((a, b) => dist(a, mob) - dist(b, mob)).slice(0, 2);
    let from = mob;
    for (const m of near) {
      inst.near(mob, { t: 'fx', fx: 'chain', a: from.id, b: m.id });
      damageMob(p, m, v * 0.6, { proc: 1, skill: 'chain' });
      from = m;
    }
  }
}

export function damagePlayer(src, p, amount, o = {}) {
  if (p.dead || !p.inst || src.cineUntil > G.now || p.inst.cineUntil > G.now) return;
  if (p.kind === 'b') return damageBear(src, p, amount, o);
  const inst = p.inst;
  const now = G.now;
  if (!o.unavoidable && rnd() < Math.min(0.25, 0.03 + p.s.dex * 0.002)) {
    inst.near(p, { t: 'h', s: src.id, d: p.id, m: 1 });
    return;
  }
  let d = o.raw ? amount : mitigate(amount * (0.9 + rnd() * 0.2), p.s.def) * (1 - p.s.dmgTaken) * (1 - guardOf(p));
  const bond = p.bear?.pet.bond && !o.raw ? bearOf(p) : null;
  if (bond && !bond.dead) { damageBear(src, bond, d * bond.pet.bond, { raw: 1, bond: 1 }); d *= 1 - bond.pet.bond; }   // Blutsbund
  d = Math.max(1, Math.round(d));
  let ab = 0;
  if (p.shield > 0) {
    ab = Math.min(p.shield, d);
    p.shield -= ab;
    d -= ab;
    if (p.shield <= 0) {
      p.shield = 0;
      p.buffs = p.buffs.filter((b) => !b.shield);
      p.dirtyMe = true;
    }
  }
  p.hp -= d;
  if (p.s.fx?.thorns && src.kind === 'm' && !src.dead && d > 0) damageMob(p, src, d * p.s.fx.thorns / 100, { proc: 1, skill: 'thorns' });
  if (p.sit) { p.sit = false; }
  p.combatUntil = now + 6000;
  if (p.casting && o.interrupt) cancelCast(p);
  inst.near(p, { t: 'h', s: src.id, d: p.id, v: d, ab, hp: Math.max(0, p.hp), mhp: p.s.maxHp });
  if (src.kind === 'm' && d > 0) {
    const th = thornsOf(p);
    hurtStock(p);
    if (th && !src.dead) damageMob(p, src, d * th + p.s.atk * 0.3 * th, { proc: 1, skill: 'thorns' });
    procKit(p, 'hurt');
  }
  if (p.hp <= 0) killPlayer(p, src);
}

export function healPlayer(src, dst, amount, skill) {
  if (dst.dead) return;
  const v = Math.max(1, Math.round(Math.min(amount, dst.s.maxHp - dst.hp)));
  dst.hp = Math.min(dst.s.maxHp, dst.hp + amount);
  dst.inst.near(dst, { t: 'heal', s: src.id, d: dst.id, v: Math.round(amount), hp: Math.round(dst.hp), k: skill });
  // Heilung erzeugt Bedrohung bei Monstern, die gerade gegen das Ziel kämpfen
  if (src.kind === 'p') {
    for (const m of dst.inst.mobs.values()) {
      if (m.dead || !m.threat.size) continue;
      if (m.threat.has(dst.id) || m.threat.has(src.id)) addThreat(m, src, v * 0.45);
    }
  }
}

export function killPlayer(p, by) {
  p.dead = true;
  if (p.c.riding) { p.c.riding = false; p.recalc(); p.version++; }
  p.hp = 0;
  p.casting = null;
  p.target = null;
  p.sit = false;
  p.shield = 0;
  p.buffs = [];
  setStock(p, 0); dropLife(p);
  p.recalc();
  for (const m of p.inst.mobs.values()) {
    m.threat.delete(p.id);
    if (m.tauntBy === p.id) m.tauntUntil = 0;
  }
  p.inst.near(p, { t: 'die', id: p.id }, 60);
  let lost = 0;
  if (!p.inst.map.isDungeon && p.c.level >= 10) {
    lost = Math.floor(xpToNext(p.c.level) * 0.03);
    p.c.xp = Math.max(0, p.c.xp - lost);
  }
  p.send({ t: 'dead', lost, by: by?.def?.name || by?.name || '' });
  p.dirtyMe = true;
}

export function revivePlayer(p, pct, x, z) {
  p.dead = false;
  p.hp = Math.max(1, Math.round(p.s.maxHp * pct));
  p.mp = Math.max(p.mp, Math.round(p.s.maxMp * pct));
  if (x !== undefined) { p.x = x; p.z = z; }
  p.version++;
  p.inst.near(p, { t: 'rev', id: p.id, hp: p.hp, x: p.x, z: p.z }, 60);
  p.send({ t: 'alive', x: p.x, z: p.z });
  p.dirtyMe = true;
}

// ---------------------------------------------------------------- Tod eines Monsters
function creditGroup(mob, killer) {
  const inst = mob.inst;
  const key = mob.tag || killer.tagKey();
  if(mob.def.boss==='world') {
    const list=[...inst.players.values()].filter(p=>!p.dead && mob.threat.has(p.id) && dist(p,mob)<48);
    return {list,key};
  }
  let list = [];
  if (key[0] === 'g') {
    const party = G.parties.get(+key.slice(1));
    if (party) list = party.members.filter((m) => m.inst === inst && !m.dead && dist(m, mob) <= PARTY_SHARE_RANGE);
  } else {
    const p = G.players.get(+key.slice(1));
    if (p && p.inst === inst) list = [p];
  }
  if (!list.length && killer && killer.inst === inst) list = [killer];
  return { list, key };
}

// force = Wucht des letzten Treffers: so weit fliegt das Monster beim Client
export function killMob(mob, killer, force = 0.6) {
  const inst = mob.inst;
  const now = G.now;
  mob.dead = true;
  mob.hp = 0;
  mob.diedAt = now;
  spreadDots(mob);
  inst.near(mob, { t: 'die', id: mob.id, s: killer?.id, w: Math.round(force * 10) / 10 }, mob.def.boss === 'final' ? 400 : 60);
  const { list, key } = creditGroup(mob, killer);
  const n = list.length;
  if (n) {
    // Beim Weltboss teilen sich alle Beteiligten wie bisher die EP, auch ohne Gruppe.
    const worldBoss = mob.def.boss === 'world';
    const bonus = (n - 1) * (worldBoss ? 20 : PARTY_XP_PERCENT);
    for (const p of list) {
      const base = mob.xp * XP_RATE * levelDiffXp(p.c.level, mob.level) / n;
      const xp = Math.max(1, Math.round(base * (100 + bonus) / 100));
      const extra = worldBoss ? 0 : xp - Math.max(1, Math.round(base));
      giveXp(p, xp, extra);
      questProgress(p, mob.def.id, !!inst.dungeon?.hard);
      const K = p.c.kills;
      K[mob.def.id] = (K[mob.def.id] || 0) + 1;
      K._total = (K._total || 0) + 1;
      if (mob.champ) K._champ = (K._champ || 0) + 1;
      checkAch(p);
      if(mob.def.boss==='world' && rnd()<.35) {
        const ring=makeItem('walreif',.8,2);
        if(addItem(p.c,ring)) {
          notice(p,'Du erhältst den Reif des Wolkenwals!','quest');
          p.dirtyMe=true;
        } else inst.addDrop(new Drop(ring,p.x,p.z,'p'+p.id));
      }
    }
    if (mob.def.rare || mob.def.boss==='world') sendAll({ t: 'chat', ch: 'world', from: '⚔', msg: `${list.map((p) => p.name).join(', ')} ${n > 1 ? 'haben' : 'hat'} ${mob.def.name} besiegt!` });
    // Gold aufteilen
    const [gmin, gmax] = mob.def.gold;
    // normale Monster geben weniger Gold als früher: man besiegt pro Stufe viel mehr, die Preise bleiben gleich
    const gold = Math.round((gmin + rnd() * (gmax - gmin)) * (mob.def.boss ? 1 : 0.4) * (mob.champ ? CHAMPS[mob.champ].gold || 3 : 1) * (1 + 0.25 * ((mob.inst.dungeon?.tier || 1) - 1)));
    if (gold > 0) {
      const each = Math.max(1, Math.floor(gold / n));
      for (const p of list) {
        p.c.gold += each;
        p.send({ t: 'gold', v: each });
        p.dirtyMe = true;
      }
    }
  }
  // Mehrfach-Kill: mehrere Monster kurz hintereinander umgehauen -> Bonus-EP
  if (killer && killer.c && n) {
    const mk = killer.multi && now - killer.multi.t < 1300 ? killer.multi : (killer.multi = { n: 0, t: now });
    mk.n++; mk.t = now;
    if (mk.n >= 3) {
      const pct = Math.min(60, (mk.n - 2) * 15);
      giveXp(killer, Math.max(1, Math.round(mob.xp * XP_RATE * pct / 100)));
      killer.send({ t: 'fx', fx: 'multi', id: killer.id, n: mk.n, pct });
    }
  }
  // Tempo-Rausch für den, der den letzten Treffer gesetzt hat
  if (killer && killer.s?.fx?.rush) {
    killer.rush.n = killer.rush.until > now ? Math.min(3, killer.rush.n + 1) : 1;
    killer.rush.until = now + 5000;
    killer.send({ t: 'fx', fx: 'rush', id: killer.id, n: killer.rush.n });
  }
  if (inst.prolog) { mob.removeAt = now + 5000; return inst.onMobKilled(mob, killer); }   // im Prolog gibt es Beute nur aus den Kisten
  const drop = (it, spread = 1.2) => {
    const a = rnd() * Math.PI * 2, r = 0.4 + rnd() * spread;
    let x = mob.x + Math.cos(a) * r, z = mob.z + Math.sin(a) * r;
    if (!inst.map.walkable(x, z)) { x = mob.x; z = mob.z; }
    inst.addDrop(new Drop(it, x, z, key));
  };
  // Ein Wurf für die ganze Gruppe. Es zählen dieselben Spieler wie für die EP.
  const worldItem = (luck, minR) => {
    const def = worldGear(mob.level, list, rnd);
    return def && makeItem(def.id, luck, minR);
  };
  // Dungeon-Stufe: bessere Beute (mehr Ausrüstung, höhere Seltenheit, mehr Gold)
  const T = inst.dungeon?.tier || 1;
  if (T > 1 && rnd() < Math.min(0.6, 0.05 * (T - 1) + (mob.def.boss ? 0.5 : 0))) { const it = worldItem(Math.min(1.5, 0.15 * (T - 1)), T >= 8 ? 2 : T >= 4 ? 1 : 0); if (it) drop(it); }
  if (T > 1 && mob.def.boss && rnd() < Math.min(0.4, 0.03 * (T - 1))) { const u = uniqueFor(mob.level); if (u) drop({ id: u, r: 4, b: {} }); }
  // Allgemeine Beute: Ausrüstung passend zur Stufe (nur so gibt es bessere Ausrüstung als im Laden)
  const special = mob.champ || mob.def.rare;
  // Die höheren Chancen von Champions und Schatzkobolden bleiben separat.
  const chance = special || mob.def.flee ? 0.012 : GEAR_CHANCE;
  if ((special && (mob.def.rare || rnd() < 0.6)) || (!mob.def.boss && rnd() < chance)) {
    const it = worldItem(special ? 0.8 : 0.1, special ? 1 : 0);
    if (it) drop(it);
    if (mob.def.rare) { const it2 = worldItem(1, 2); if (it2) drop(it2); }
  }
  if (mob.champ && rnd() < 0.03) { const u = uniqueFor(mob.level); if (u) drop({ id: u, r: 4, b: {} }); }
  // Schatzkobold: Beuteregen (mehrere gute Teile, Chance auf Set und Unikat)
  if (mob.def.flee) {
    for (let k = 0; k < 3 + Math.floor(rnd() * 3); k++) { const it = worldItem(1, rnd() < 0.35 ? 3 : 2); if (it) drop(it, 2.2); }
    if (rnd() < 0.3) { const sets = Object.keys(SET_OF).filter((id) => Math.abs((ITEMS[id].lvl || 1) - mob.level) <= 5); if (sets.length) { const it = makeItem(sets[Math.floor(rnd() * sets.length)], 0.5, 1); if (it) drop(it, 2.2); } }
    if (rnd() < 0.08) { const u = uniqueFor(mob.level); if (u) drop({ id: u, r: 4, b: {} }, 2.2); }
    drop({ id: 'funkelstein', n: 2 + Math.floor(rnd() * 3) }, 2.2);
    sendAll({ t: 'chat', ch: 'world', from: '💰', msg: `${killer?.name || 'Jemand'} hat den Schatzkobold erwischt!` });
    if (inst.goblin === mob) inst.goblin = null;
  }
  if (special) drop({ id: 'funkelstein', n: 1 + Math.floor(rnd() * 2) });
  // Beute auf den Boden
  const luck = mob.def.boss ? 0.6 : mob.def.elite ? 0.25 : 0;
  for (const [id, ch] of mob.def.drops) {
    // Bosse lassen fallen wie angegeben. Bei normalen Monstern: Ausrüstung halb so oft, Set-Teile und Plunder seltener.
    const d = ITEMS[id];
    const gear = d && ['weapon', 'head', 'body', 'feet', 'ring'].includes(d.slot);
    const mul = mob.def.boss ? 1 : gear ? (SET_OF[id] ? 0.4 : d.uniq ? 1 : 0.5) : d?.slot === 'etc' ? 0.5 : 1;
    if (rnd() < ch * mul) {
      const it = makeItem(id, luck, mob.def.boss ? 1 : 0);
      if (!it) continue;
      const a = rnd() * Math.PI * 2, r = 0.4 + rnd() * 1.2;
      let x = mob.x + Math.cos(a) * r, z = mob.z + Math.sin(a) * r;
      if (!inst.map.walkable(x, z)) { x = mob.x; z = mob.z; }
      inst.addDrop(new Drop(it, x, z, key));
    }
  }
  // Funkelsteine zum Veredeln: selten bei allen Monstern, Bosse lassen mehrere fallen
  const stones = mob.def.boss ? 2 + Math.floor(rnd() * 3) : rnd() < (mob.def.elite ? 0.15 : 0.012) ? 1 : 0;
  if (stones) {
    const a = rnd() * Math.PI * 2;
    let x = mob.x + Math.cos(a) * 0.8, z = mob.z + Math.sin(a) * 0.8;
    if (!inst.map.walkable(x, z)) { x = mob.x; z = mob.z; }
    inst.addDrop(new Drop({ id: 'funkelstein', n: stones }, x, z, key));
  }
  if (mob.def.respawn > 0) mob.respawnAt = now + mob.def.respawn * 1000 * (0.8 + rnd() * 0.5);
  else mob.removeAt = now + 5000;
  if (inst.onMobKilled) inst.onMobKilled(mob, killer);
}

// Elite-Waffen gibt es nur bei ihrem Träger
const UNIQS = Object.values(ITEMS).filter((d) => d.uniq && !d.elite);
function uniqueFor(lvl) {
  const pool = UNIQS.filter((d) => d.lvl <= lvl + 4);
  return pool.length ? pool[Math.floor(rnd() * pool.length)].id : null;
}

// Paragon: nach der Höchststufe geht Erfahrung in Paragon-Stufen (je +1 % Schaden und +1 % Leben)
export const paragonNeed = (n) => 105000 + n * 11000;
export function giveXp(p, xp, partyExtra = 0) {
  p.c.xp += xp;
  p.send({ t: 'xp', v: xp, partyExtra: partyExtra || undefined });
  applyLevelUps(p);
  p.dirtyMe = true;
}

// Auch beim Login prüfen, falls gespeicherte EP die neue Stufengrenze überschreiten.
export function applyLevelUps(p) {
  const c = p.c, before = c.level;
  while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    c.level++;
  }
  if (c.level > before) {
    const gained = c.level - before;
    p.recalc();
    p.hp = p.s.maxHp;
    p.mp = p.s.maxMp;
    p.version++;
    p.inst.near(p, { t: 'lvl', id: p.id, lvl: p.c.level }, 60);
    notice(p, `Stufe ${p.c.level} erreicht! +${2 * gained} Statuspunkte, +${gained} Fertigkeitspunkt${gained === 1 ? '' : 'e'}`, 'level');
    if (before < CLASS_LEVEL && c.level >= CLASS_LEVEL && p.c.cls === 'vagabund') {
      notice(p, 'Du kannst jetzt deine Klasse wählen! Besuche Meisterin Elara in Wolkenhain.', 'class');
      sysMsg(p, '★ Stufe 15! Meisterin Elara in Wolkenhain wartet auf dich, um deine Klasse zu wählen.');
    }
    if (p.c.level % 5 === 0) sendAll({ t: 'chat', ch: 'world', from: '★', msg: `${p.name} hat Stufe ${p.c.level} erreicht!` });
    nodeNews(p, before);
    if ([8, 16, 24].some(lvl => before < lvl && lvl <= c.level)) notice(p, 'Neues Talent wählbar! Öffne die Fertigkeiten (K).', 'class');
    checkAch(p);
    if (p.party) p.party.dirty = true;
  }
  // Überschuss beim Erreichen der Höchststufe ebenfalls gutschreiben.
  if (c.level >= MAX_LEVEL && c.xp) {
    c.pxp = (c.pxp || 0) + c.xp;
    c.xp = 0;
    let up = 0;
    while (c.pxp >= paragonNeed(c.paragon || 0)) { c.pxp -= paragonNeed(c.paragon || 0); c.paragon = (c.paragon || 0) + 1; up++; }
    if (up) {
      p.recalc(); p.version++;
      p.inst.near(p, { t: 'lvl', id: p.id, lvl: c.level, par: c.paragon }, 60);
      notice(p, `Paragon ${c.paragon}! +1 % Schaden, +1 % Leben`, 'level');
      if (c.paragon % 5 === 0) sendAll({ t: 'chat', ch: 'world', from: '✦', msg: `${p.name} hat Paragon ${c.paragon} erreicht!` });
    }
  }
}

function questProgress(p, mobId, hard) {
  const act = p.c.quests.active;
  for (const qid of Object.keys(act)) {
    const q = QUESTS[qid];
    if (!q || q.type || q.kill !== mobId || (q.hard && !hard) || act[qid] >= q.n) continue;
    act[qid]++;
    if (act[qid] >= q.n) notice(p, `Auftrag erfüllt: ${q.name} — zurück zu ${NPCS[q.giver || 'tobi'].name}!`, 'quest');
    else p.send({ t: 'qp', q: qid, n: act[qid], of: q.n });
    p.dirtyMe = true;
  }
}

// ---------------------------------------------------------------- Angriffe
export function playerAutoAttack(p, mob) {
  const inst = p.inst;
  const s = p.s;
  p.combatUntil = G.now + 6000;
  if (s.ranged) {
    const tt = Math.round((dist(p, mob) / (s.proj === 'arrow' ? 24 : 17)) * 1000);
    inst.near(p, { t: 'atk', s: p.id, d: mob.id, p: s.proj, tt });
    // Bogen: je weiter weg, desto härter (bis +20 %). Zauberklassen: schwach und nie kritisch (CLASSES.auto)
    const mult = (s.wtype === 'bow' ? 1 + Math.min(0.2, Math.max(0, dist(p, mob) - 3) * 0.025) : 1) * s.auto;
    inst.later(tt + 120, () => {
      if (mob.dead || mob.inst !== inst || p.inst !== inst) return;
      const r = stanceHit(p, mob, s.magic ? magicDamage(p, mob, mult, s.auto < 1) : physDamage(p, mob, mult));
      damageMob(p, mob, r.d, r);
    });
  } else {
    inst.near(p, { t: 'atk', s: p.id, d: mob.id });
    inst.later(180, () => {
      if (mob.dead || mob.inst !== inst || p.inst !== inst) return;
      const r = stanceHit(p, mob, physDamage(p, mob, 1));
      damageMob(p, mob, r.d, r);
    });
  }
}

export function mobAttack(mob, p) {
  const inst = mob.inst;
  if (mob.def.ranged) {
    const tt = Math.round((dist(mob, p) / 13) * 1000);
    inst.near(mob, { t: 'atk', s: mob.id, d: p.id, p: mob.def.ranged, tt });
    inst.later(tt + 100, () => {
      if (p.dead || p.inst !== inst || mob.dead) return;
      damagePlayer(mob, p, mob.atk * mob.hit);
    });
  } else {
    inst.near(mob, { t: 'atk', s: mob.id, d: p.id });
    inst.later(220, () => {
      if (p.dead || p.inst !== inst || mob.dead) return;
      if (dist(mob, p) > mob.def.range + mob.radius + 2.2) return; // ausgewichen
      damagePlayer(mob, p, mob.atk * mob.hit);
    });
  }
}

// ---------------------------------------------------------------- Fertigkeiten
function fail(p, msg) {
  if (msg) p.send({ t: 'err', msg });
  return false;
}

export function partyNear(p, radius) {
  const list = p.party ? p.party.members.filter((m) => m.inst === p.inst && dist(m, p) <= radius) : [p];
  return list;
}
// dazu die Bären der Gruppe: für alles, was heilt oder schützt
export const alliesNear = (p, radius) => partyNear(p, radius).flatMap((q) => { const b = bearOf(q); return b && !b.dead ? [q, b] : [q]; });

export function useSkill(p, id, tid, x, z) {
  if (p.ice) return fail(p, 'Du bist eingefroren!');
  const def = defOf(p, id);
  if (!def) return fail(p, 'Unbekannte Fertigkeit');
  if (KIT[id]) return useKit(p, def, tid, x, z);
  const lv = p.c.skills[id] | 0;
  if (lv < 1) return fail(p, 'Fertigkeit noch nicht gelernt');
  if (def.cls !== 'vagabund' && def.cls !== p.c.cls) return fail(p, 'Falsche Klasse');
  if (p.dead) return false;
  const now = G.now;
  if ((p.cd[id] || 0) > now) return fail(p, 'Noch nicht bereit');
  if (p.gcdUntil > now || p.casting) return false;
  const vals = skillValues(def, lv);
  if (p.mp < vals.mp) return fail(p, 'Nicht genug Mana');
  const inst = p.inst;
  let target = null;
  if (def.type === 'melee' || def.type === 'target') {
    target = inst.mobs.get(tid);
    if (!target || target.dead) return fail(p, 'Kein gültiges Ziel');
    const range = def.type === 'melee' ? p.s.range + 1.0 + target.radius : def.range + 1 + target.radius;
    if (dist(p, target) > range) return fail(p, 'Zu weit entfernt');
  } else if (def.type === 'ally') {
    target = (tid && inst.who(tid)) || p;
    if (def.dead && target.kind === 'b') return fail(p, 'Brumm steht von selbst wieder auf');
    if (def.dead) {
      if (!target.dead) return fail(p, 'Ziel ist nicht gefallen');
    } else if (target.dead) target = p;
    if (dist(p, target) > def.range + 1) return fail(p, 'Zu weit entfernt');
  } else if (def.type === 'ground') {
    if (typeof x !== 'number' || typeof z !== 'number') {
      const t = inst.mobs.get(tid);
      if (t && !t.dead) { x = t.x; z = t.z; } else { x = p.x; z = p.z; }
    }
    if (Math.hypot(x - p.x, z - p.z) > def.range + 1) return fail(p, 'Zu weit entfernt');
  }
  if (p.sit) p.sit = false;
  if (def.cast > 0) {
    p.casting = { id, lv, tid: target?.id, x, z, until: now + def.cast * 1000 * p.s.cdMul, sx: p.x, sz: p.z };
    inst.near(p, { t: 'cast', s: p.id, k: id, dur: def.cast * 1000 * p.s.cdMul, d: target?.id, x, z });
    return true;
  }
  execSkill(p, def, lv, target, x, z);
  return true;
}

// Weg-Fertigkeiten: Ziel, Reichweite und Mana prüfen, dann zaubern oder sofort ausführen
const FREE = ['self', 'aoeSelf', 'burst'];
function kitTarget(p, def, tid, x, z, slack) {
  const inst = p.inst, free = FREE.includes(def.type), spot = def.type === 'ground' || def.type === 'trap';
  let target = inst.mobs.get(tid);
  if (target?.dead) target = null;
  if (target) {
    const d = dist(p, target);
    if (!free && d > Math.max(def.range, p.s.range) + slack + target.radius) return 'Zu weit entfernt';
    if (free && d > 20) target = null; else { x = target.x; z = target.z; }
  } else if (spot && typeof x === 'number' && typeof z === 'number') {
    if (Math.hypot(x - p.x, z - p.z) > def.range + slack) return 'Zu weit entfernt';
  } else if (def.noTarget) { x = p.x; z = p.z; }
  else if (!free) return 'Kein gültiges Ziel';
  if (!Number.isFinite(x) || !Number.isFinite(z)) { x = p.x + Math.sin(p.f); z = p.z + Math.cos(p.f); }
  return { target, x, z };
}
function useKit(p, def, tid, x, z) {
  const now = G.now, id = def.id;
  if (!p.c.skills[id]) return fail(p, 'Fertigkeit noch nicht gelernt');
  if (p.dead) return false;
  if (def.take && giveLife(p)) return true;   // zweiter Druck: das gesammelte Leben geben
  if ((p.cd[id] || 0) > now) return fail(p, 'Noch nicht bereit');
  if (p.gcdUntil > now || p.casting) return false;
  if (p.mp < p.s.maxMp * def.mp) return fail(p, 'Nicht genug Mana');
  const no = def.bear && bearFail(p, def.bear);
  if (no) return fail(p, no);
  p.ally = def.wardOne ? tid : null;
  const T = kitTarget(p, def, tid, x, z, 1.6);
  if (typeof T === 'string') return fail(p, T);
  p.sit = false;
  if (def.cast > 0 && !empowered(p, id)) {
    p.casting = { id, tid: T.target?.id, x: T.x, z: T.z, until: now + def.cast * 1000 * p.s.cdMul, sx: p.x, sz: p.z };
    p.inst.near(p, { t: 'cast', s: p.id, k: id, dur: def.cast * 1000 * p.s.cdMul, d: T.target?.id, x: T.x, z: T.z, v: def.name });
    return true;
  }
  execKit(p, def, T.target, T.x, T.z);
  return true;
}

export function cancelCast(p) {
  if (!p.casting) return;
  p.casting = null;
  p.inst.near(p, { t: 'castx', s: p.id });
}

export function finishCast(p) {
  const c = p.casting;
  p.casting = null;
  const def = defOf(p, c.id);
  const inst = p.inst;
  let target = null;
  if (!def) { inst.near(p, { t: 'castx', s: p.id }); return; }
  if (KIT[c.id]) {
    // Stirbt das Ziel während des Zauberns, geht der Zauber trotzdem auf die Stelle (nur bei Flächen)
    const T = kitTarget(p, def, c.tid, def.type === 'ground' ? c.x : undefined, c.z, 5);
    if (typeof T === 'string') { inst.near(p, { t: 'castx', s: p.id }); return; }
    execKit(p, def, T.target, T.x, T.z);
    return;
  }
  if (def.type === 'target' || def.type === 'melee') {
    target = inst.mobs.get(c.tid);
    if (!target || target.dead || dist(p, target) > def.range + 3 + target.radius) {
      inst.near(p, { t: 'castx', s: p.id });
      return;
    }
  } else if (def.type === 'ally') {
    target = inst.who(c.tid) || p;
    if (def.dead ? !target.dead : target.dead) { inst.near(p, { t: 'castx', s: p.id }); return; }
  }
  const vals = skillValues(def, c.lv);
  if (p.mp < vals.mp) { inst.near(p, { t: 'castx', s: p.id }); return; }
  execSkill(p, def, c.lv, target, c.x, c.z);
}

export function addBuff(p, id, mods, dur, shield = false) {
  p.buffs = p.buffs.filter((b) => b.id !== id);
  p.buffs.push({ id, until: G.now + dur * 1000, mods, shield });
  p.recalc();
  p.send({ t: 'buff', k: id, ms: dur * 1000 });
}

export function execSkill(p, def, lv, target, x, z) {
  const inst = p.inst;
  const now = G.now;
  const vals = skillValues(def, lv);
  p.mp -= vals.mp;
  p.cd[def.id] = now + def.cd * 1000 * p.s.cdMul;
  p.gcdUntil = now + GCD * 1000;
  p.combatUntil = def.type === 'ally' || def.type === 'party' || def.type === 'self' ? p.combatUntil : now + 6000;
  p.send({ t: 'cd', k: def.id, ms: def.cd * 1000 * p.s.cdMul });
  inst.near(p, { t: 'sk', s: p.id, k: def.id, d: target?.id, x, z });

  // Werte-Skalierung der Fertigkeit: Statuspunkte geben zusätzliche Grundkraft (siehe sc in skills.js)
  const scBonus = def.sc ? Object.entries(def.sc).reduce((a, [k, v]) => a + (p.s[k] || 0) * v, 0) : 0;
  const scK = (base) => (base > 0 ? 1 + scBonus / base : 1);
  const hitMob = (m, mult, extra = {}) => {
    mult *= scK(def.magic ? p.s.matk : p.s.atk);
    const r = def.magic ? magicDamage(p, m, mult) : physDamage(p, m, mult);
    damageMob(p, m, r.d, { crit: r.crit, miss: r.miss, skill: def.id, threat: def.threat || 1, ...extra });
    if (!r.miss && def.slow && !m.dead) { m.slowUntil = now + (def.slowDur || 3) * 1000; m.slowF = 1 - def.slow; }
    return r;
  };

  switch (def.type) {
    case 'melee': {
      inst.later(150, () => {
        if (target.dead || target.inst !== inst) return;
        const r = hitMob(target, vals.dmg);
        if (!r.miss && def.stun && !target.def.boss) target.stunUntil = G.now + def.stun * 1000;
      });
      break;
    }
    case 'target': {
      if (vals.taunt) {
        taunt(target, p, vals.taunt);
        p.combatUntil = now + 6000;
        break;
      }
      const tt = Math.round((dist(p, target) / 20) * 1000);
      inst.later(tt + 100, () => {
        if (target.dead || target.inst !== inst || p.inst !== inst) return;
        const r = hitMob(target, vals.dmg);
        if (def.dot && !r.miss) {
          target.dots = target.dots.filter((d) => d.src !== p || d.k !== def.id);
          target.dots.push({ src: p, k: def.id, dmg: Math.max(1, Math.round(mitigate(p.s.atk * vals.dot, target.defv))), next: G.now + 1000, until: G.now + def.dotDur * 1000 });
        }
        if (def.chain) {
          let from = target;
          const hit = new Set([target.id]);
          for (let k = 0; k < def.chain; k++) {
            let best = null, bd = 7;
            for (const m of inst.mobs.values()) {
              if (m.dead || hit.has(m.id)) continue;
              const d = dist(m, from);
              if (d < bd) { bd = d; best = m; }
            }
            if (!best) break;
            hit.add(best.id);
            inst.near(p, { t: 'fx', fx: 'chain', a: from.id, b: best.id });
            hitMob(best, vals.dmg * 0.7);
            from = best;
          }
        }
      });
      break;
    }
    case 'aoeSelf': {
      inst.later(120, () => {
        // Ziehen und Umhauen: je mehr Gegner getroffen werden, desto härter (bis +40 %)
        const list = inst.mobsNear(p.x, p.z, def.radius);
        const k = 1 + Math.min(0.4, 0.08 * Math.max(0, list.length - 1));
        for (const m of list) hitMob(m, vals.dmg * k);
      });
      break;
    }
    case 'ground': {
      const waves = def.waves || 1;
      const delay = (def.delay || 0.35) * 1000;
      for (let w = 0; w < waves; w++)
        inst.later(delay + w * 650, () => {
          if (p.inst !== inst) return;
          inst.near({ x, z }, { t: 'fx', fx: def.fx, x, z, r: def.radius, w });
          const list = inst.mobsNear(x, z, def.radius);
          const k = 1 + Math.min(0.4, 0.08 * Math.max(0, list.length - 1));
          for (const m of list) hitMob(m, vals.dmg * k);
        });
      break;
    }
    case 'self': {
      if (vals.healPct) healPlayer(p, p, p.s.maxHp * vals.healPct, def.id);
      if (def.leap) {   // weg vom Ziel, sonst rückwärts
        const m = inst.mobs.get(p.target);
        dashTo(p, m && !m.dead ? Math.atan2(p.x - m.x, p.z - m.z) : p.f + Math.PI, def.leap, 260);
      }
      if (vals.buff) {
        if (vals.buff.shieldPct) {
          p.shield = Math.round(p.s.maxHp * vals.buff.shieldPct);
          addBuff(p, def.id, {}, vals.buff.dur, true);
        } else addBuff(p, def.id, vals.buff, vals.buff.dur);
      }
      break;
    }
    case 'ally': {
      if (vals.revive && target.dead) {
        revivePlayer(target, vals.revive);
        sysMsg(target, `${p.name} hat dich wiederbelebt!`);
      } else if (vals.heal) {
        healPlayer(p, target, (p.s.matk + scBonus) * vals.heal + p.s.heal * 3, def.id);
      }
      break;
    }
    case 'party': {
      for (const m of alliesNear(p, def.radius)) {
        if (m.dead) continue;
        if (vals.heal) healPlayer(p, m, (p.s.matk + scBonus) * vals.heal + p.s.heal * 2, def.id);
        if (vals.buff && m.kind === 'p') addBuff(m, def.id, vals.buff, vals.buff.dur);
      }
      break;
    }
  }
  p.dirtyMe = true;
}
