// Server-Entitäten: Spieler, Monster, Bodenbeute, NPCs.
import { SKILLS } from '../shared/data/skills.js';
import { PATHS, MAIN } from '../shared/data/paths.js';
import { COSTUMES, wardrobe } from '../shared/data/costumes.js';
import { computeStats, mobStats } from '../shared/formulas.js';
import { ITEMS, fitsClass } from '../shared/data/items.js';
import { MOBS, CHAMPS } from '../shared/data/mobs.js';
import { ST_SIT, ST_DEAD, ST_CAST, ST_COMBAT, PLAYER_SPEED, INVENTORY_SIZE } from '../shared/constants.js';
import { completeSet, SET_OF } from '../shared/data/sets.js';
import { MOUNTS, MOUNT_SPEED } from '../shared/data/mounts.js';

let NEXT_ID = 1;
export const nextId = () => NEXT_ID++;

export class Player {
  constructor(sock, acc) {
    this.id = nextId();
    this.kind = 'p';
    this.sock = sock;
    this.acc = acc;
    this.c = acc.char;
    this.name = this.c.name;
    this.x = this.c.x;
    this.z = this.c.z;
    this.f = 0;
    this.inst = null;
    this.known = new Map();
    this.party = null;
    this.buffs = [];
    this.cd = {};
    this.gcdUntil = 0;
    this.potionUntil = 0;
    this.target = null;
    this.nextAttack = 0;
    this.casting = null;
    this.sit = false;
    this.dead = false;
    this.lastMove = Date.now();
    this.leapUntil = 0;
    this.combatUntil = 0;
    this.version = 1;
    this.shield = 0;
    this.dirtyMe = true;
    this.lastVitals = '';
    this.chestsOpened = new Set();
    // ältere Spielstände ergänzen
    while (this.c.inv.length < INVENTORY_SIZE) this.c.inv.push(null);
    // Alte Spielstände: Die vollständige Waffe mit Veredelung und Boni behalten.
    const weapon = this.c.equip.weapon;
    if (weapon && !fitsClass(ITEMS[weapon.id], this.c.cls)) {
      this.c.equip.weapon = null;
      this.c.returnWeapons = [...(this.c.returnWeapons || []), weapon];
    }
    this.returnWeapons();
    this.c.talents ||= {};
    // Frühere Klassenangriffe stecken jetzt im Hauptskill: Punkte zurückgeben, Leiste aufräumen
    for (const id of Object.keys(this.c.skills)) if (!SKILLS[id] && id !== MAIN) delete this.c.skills[id];
    this.c.hotbar = (this.c.hotbar || []).map((h) => (h?.s && !SKILLS[h.s] && h.s !== MAIN ? null : h));
    if (this.c.build && PATHS[this.c.build.path]?.cls !== this.c.cls) { this.c.build = null; delete this.c.skills[MAIN]; }
    this.c.kills ||= {};
    this.c.ach ||= {};
    this.c.found ||= {};
    Object.assign(this.c, wardrobe(this.c.costumes, this.c.costume));
    this.rush = { n: 0, until: 0 };
    this.recalc();
    this.hp = Math.min(this.c.hp ?? this.s.maxHp, this.s.maxHp) || this.s.maxHp;
    this.mp = Math.min(this.c.mp ?? this.s.maxMp, this.s.maxMp);
  }
  returnWeapons() {
    while (this.c.returnWeapons?.length) {
      const slot = this.c.inv.indexOf(null);
      if (slot < 0) return;
      this.c.inv[slot] = this.c.returnWeapons.shift();
      if (!this.c.returnWeapons.length) delete this.c.returnWeapons;
    }
  }
  recalc() {
    this.s = computeStats(this.c, this.buffs.map((b) => b.mods));
    if (this.c.riding && !MOUNTS[this.c.mount]) this.c.riding = false;
    this.s.speed = PLAYER_SPEED * (this.c.riding ? MOUNT_SPEED : 1);
    if (this.hp > this.s.maxHp) this.hp = this.s.maxHp;
    if (this.mp > this.s.maxMp) this.mp = this.s.maxMp;
    this.dirtyMe = true;
  }
  get maxHp() { return this.s.maxHp; }
  get level() { return this.c.level; }
  send(obj) {
    if (this.sock && this.sock.readyState === 1) this.sock.send(JSON.stringify(obj));
  }
  look() {
    const e = this.c.equip;
    // Prunkstufe 0–3 nach Stufe, Seltenheit, Set und Unikat (mehr Rahmen, Stacheln, Leuchten)
    const lk = (slot) => {
      const cosmetic = COSTUMES[this.c.costume[slot]]?.look[slot];
      if (cosmetic) return cosmetic;
      const it = e[slot], d = it && ITEMS[it.id];
      if (!d?.look) return null;
      let t = d.lvl < 6 ? 0 : d.lvl < 12 ? 1 : d.lvl < 18 ? 2 : 3;
      if (d.uniq || SET_OF[it.id] || it.r >= 3) t = Math.min(3, t + 1);
      return t ? { ...d.look, tier: t } : d.look;
    };
    return { ...this.c.look, body: lk('body'), head: lk('head'), weapon: lk('weapon'), feet: lk('feet'), cls: this.c.cls, r: e.weapon?.r || 0, wu: e.weapon?.u | 0, bu: e.body?.u | 0, mount: this.c.riding ? this.c.mount : null, set: completeSet(e), pet: this.c.pet && !this.c.pet.off ? this.c.pet.id : null };
  }
  state() {
    let st = 0;
    if (this.sit) st |= ST_SIT;
    if (this.dead) st |= ST_DEAD;
    if (this.casting) st |= ST_CAST;
    if (this.combatUntil > Date.now()) st |= ST_COMBAT;
    return st;
  }
  full() {
    return {
      id: this.id, k: 'p', name: this.name, cls: this.c.cls, lvl: this.c.level, par: this.c.paragon || 0, look: this.look(), title: this.c.title || '',
      x: this.x, z: this.z, f: this.f, hp: this.hp, mhp: this.s.maxHp, st: this.state(),
      pt: this.party ? this.party.id : 0, v: this.version,
    };
  }
  tagKey() {
    return this.party ? 'g' + this.party.id : 'p' + this.id;
  }
}

// Monsterwerte im Dungeon je nach Gruppengröße beim Betreten (1–5 Spieler)
export const DUNGEON_SCALE = [
  { hp: 0.32, atk: 0.62 },
  { hp: 0.5, atk: 0.74 },
  { hp: 0.67, atk: 0.84 },
  { hp: 0.84, atk: 0.92 },
  { hp: 1, atk: 1 },
];
// Bosse schrumpfen für kleine Gruppen viel weniger: der Endboss ist eine Gruppenaufgabe
export const BOSS_SCALE = {
  final: [{ hp: 0.55, atk: 0.88 }, { hp: 0.7, atk: 0.92 }, { hp: 0.84, atk: 0.96 }, { hp: 0.93, atk: 0.98 }, { hp: 1, atk: 1 }],
  mini: [{ hp: 0.5, atk: 0.8 }, { hp: 0.64, atk: 0.86 }, { hp: 0.78, atk: 0.91 }, { hp: 0.9, atk: 0.96 }, { hp: 1, atk: 1 }],
};

export class Mob {
  constructor(defId, x, z, inst) {
    this.id = nextId();
    this.kind = 'm';
    this.def = MOBS[defId];
    this.inst = inst;
    this.x = x;
    this.z = z;
    this.f = Math.random() * 6.28;
    this.home = { x, z };
    const st = mobStats(this.def);
    // Dungeons sind auf 5 Spieler ausgelegt; kleinere Gruppen bekommen schwächere Monster.
    const gi = (inst?.dungeon?.size || 5) - 1;
    const sc = (BOSS_SCALE[this.def.boss] || DUNGEON_SCALE)[gi];
    // Dungeon-Stufe: mehr Leben und Schaden, dafür mehr Erfahrung
    const T = inst?.dungeon?.tier || 1, th = 1 + 0.4 * (T - 1), ta = 1 + 0.15 * (T - 1), tx = 1 + 0.3 * (T - 1);
    this.base = { hp: Math.round(st.maxHp * sc.hp * th), atk: Math.round(st.atk * sc.atk * ta), xp: Math.round(st.xp * tx) };
    this.defv = st.def;
    this.level = this.def.lvl;
    this.version = 1;
    this.setChamp(null);
    this.reset();
  }
  // Champion-Variante (oder wieder normal)
  setChamp(type) {
    const C = type ? CHAMPS[type] : null;
    this.champ = C ? type : null;
    this.maxHp = Math.round(this.base.hp * (C?.hp || 1));
    this.hp = this.maxHp;
    this.atk = Math.round(this.base.atk * (C?.atk || 1));
    this.xp = Math.round(this.base.xp * (C ? 5 : 1));
    this.interval = C?.interval ? this.def.interval * C.interval : 0;
    this.speedMul = C?.speed || 1;
    this.radius = 0.45 * (this.def.scale || 1) * (C?.scale || 1);
  }
  reset() {
    this.dead = false;
    this.state = 'idle';
    this.target = null;
    this.threat = new Map();
    this.nextAttack = 0;
    this.wanderAt = Date.now() + 1000 + Math.random() * 5000;
    this.wanderTo = null;
    this.path = null;
    this.pathAt = 0;
    this.slowUntil = 0;
    this.slowF = 1;
    this.stunUntil = 0;
    this.dots = [];
    this.tauntUntil = 0;
    this.tauntBy = null;
    this.tag = null;
    this.channelUntil = 0;
    this.moving = false;
    this.bs = null; // Boss-Skriptzustand
  }
  inCombat() {
    return this.threat.size > 0 || this.state === 'chase';
  }
  state_bits() {
    let st = 0;
    if (this.dead) st |= ST_DEAD;
    if (this.threat.size > 0) st |= ST_COMBAT;
    if (this.channelUntil > Date.now()) st |= ST_CAST;
    return st;
  }
  full() {
    return {
      id: this.id, k: 'm', mob: this.def.id, lvl: this.level, x: this.x, z: this.z, f: this.f,
      hp: this.hp, mhp: this.maxHp, st: this.state_bits(), v: this.version, ch: this.champ || undefined,
    };
  }
}

export class Drop {
  constructor(item, x, z, owner) {
    this.id = nextId();
    this.kind = 'd';
    this.item = item; // {id, n, r, b}
    this.x = x;
    this.z = z;
    this.owner = owner;
    this.ownerUntil = Date.now() + 25000;
    this.expire = Date.now() + 90000;
    this.version = 1;
  }
  full() {
    return { id: this.id, k: 'd', item: this.item.id, r: this.item.r || 0, n: this.item.n || 1, x: this.x, z: this.z, v: 1 };
  }
}

export class Npc {
  constructor(npc, x, z, f) {
    this.id = nextId();
    this.kind = 'n';
    this.npc = npc;
    this.x = x;
    this.z = z;
    this.f = f || 0;
    this.version = 1;
  }
  full() {
    return { id: this.id, k: 'n', npc: this.npc, x: this.x, z: this.z, f: this.f, v: 1, walk: this.walk };
  }
}

export class Chest {
  constructor(x, z, dungeon) {
    this.id = nextId();
    this.kind = 'c';
    this.x = x;
    this.z = z;
    this.dungeon = dungeon;
    this.version = 1;
  }
  full() {
    return { id: this.id, k: 'c', x: this.x, z: this.z, v: 1, kiste: this.kiste ? 1 : undefined };
  }
}
