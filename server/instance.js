// Instanzen: die Oberwelt (dauerhaft) und Dungeon-Instanzen (pro Gruppe).
import { tickTrial } from './trials.js';
import { wegInit, wegInfo, wegTick, wegGate, wegKilled, wegValue, huntTick } from './wege.js';
import { prologInit, prologInfo, prologTick, prologKilled } from './prolog.js';
import { G, sendAll } from './game.js';
import { Mob, Npc, Chest, nextId } from './entities.js';
import { getMap, instDef, ZONES, zoneAt, TOWN } from '../shared/maps.js';
const TOWN_X = TOWN.x, TOWN_Z = TOWN.z;
import { MOBS, CHAMPS, CHAMP_CHANCE, NIGHT_MOBS } from '../shared/data/mobs.js';
import { isNight } from '../shared/worldtime.js';
import { findPath, moveWithCollision } from '../shared/path.js';
import { VIEW_RADIUS, ST_COMBAT } from '../shared/constants.js';
import { addThreat, damageMob, tickDamage, damagePlayer, mobAttack, playerAutoAttack, finishCast } from './combat.js';
import { bossTick, walkerTick, fieldTick, bossEnd } from './boss.js';
import { iceTick, thawPlayer } from './freeze.js';
import { roomFor } from './arena.js';
import { petTick } from './pets.js';
import { bearTick, dropBear } from './bears.js';
import { drainDot, stockTick } from './builds.js';
import * as board from './board.js';

// Zufällig einen Champion daraus machen (nur normale Oberwelt-Monster)
function rollChamp(m) {
  if (m.def.boss || m.def.rare || m.def.elite || m.def.night || Math.random() >= CHAMP_CHANCE) { m.setChamp(null); return; }
  const types = Object.keys(CHAMPS);
  m.setChamp(types[Math.floor(Math.random() * types.length)]);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r1 = (v) => Math.round(v * 10) / 10;
let NEXT_INST = 1;

export class Instance {
  constructor(mapId, opts = {}) {
    this.id = NEXT_INST++;
    this.mapId = mapId;
    this.map = getMap(mapId);
    // Dungeon mit Siegeltoren: eigene Sicht auf die Karte, damit jede Instanz ihre Tore selbst öffnet
    if (this.map.doors) { this.map = Object.create(this.map); this.map.doorOpen = new Set(); this.sealed = false; }
    this.players = new Map();
    this.bears = new Map();   // Bären der Bärenhüter (server/bears.js)
    this.mobs = new Map();
    this.drops = new Map();
    this.npcs = new Map();
    this.chests = new Map();
    this.timers = [];
    this.telegraphs = [];
    this.fields = [];   // bleibende Gefahren am Boden (server/boss.js)
    this.dungeon = this.map.isDungeon
      ? { id: mapId, def: instDef(mapId), cleared: false, partyId: opts.partyId || 0, owner: opts.owner || 0, emptySince: Date.now(), started: Date.now(), size: Math.max(1, Math.min(5, opts.size || 1)), tier: Math.max(1, opts.tier || 1), hard: !!opts.hard }
      : null;
    for (const n of this.map.npcs) {
      const e = new Npc(n.npc, n.x, n.z, n.f);
      this.npcs.set(e.id, e);
    }
    if (this.dungeon) {
      this.map.packs.forEach((pack, packIdx) => {
        const group = [];
        for (const [mob, x, z] of pack) {
          const m = new Mob(mob, x, z, this);
          m.pack = group;
          m.packIdx = packIdx;
          group.push(m);
          this.addMob(m);
        }
      });
      if (this.map.def.weg) wegInit(this);
      if (this.map.def.prolog) prologInit(this);
      this.updateDoors();
    } else {
      // viele Monster, aber mit Abstand zueinander: man kann einzeln kämpfen oder bewusst mehrere ziehen
      for (const sp of this.map.spawns)
        for (let k = 0; k < (MOBS[sp.mob].rare ? sp.n : Math.round(sp.n * 1.2)); k++) {
          const pos = this.placeIn(sp);
          if (!pos) continue;
          const [x, z] = pos;
          const m = new Mob(sp.mob, x, z, this);
          m.area = sp;
          if (!this.map.sky) rollChamp(m);
          this.addMob(m);
        }
    }
    G.instances.set(this.id, this);
  }

  // Platz im Gebiet mit Mindestabstand zu anderen Monstern (bezogen auf ihren Heimatpunkt)
  placeIn(sp, self = null, minD = 6) {
    let best = null, bd = -1;
    for (let k = 0; k < 30; k++) {
      const [x, z] = this.randomIn(sp);
      let d = Infinity;
      for (const o of this.mobs.values()) {
        if (o === self || !o.home) continue;
        const dd = Math.hypot(o.home.x - x, o.home.z - z);
        if (dd < d) { d = dd; if (d < 1) break; }
      }
      if (d >= minD) return [x, z];
      if (d > bd) { bd = d; best = [x, z]; }
    }
    return bd >= minD * 0.8 || self ? best || [sp.x, sp.z] : null;   // Lager voll: lieber ein Monster weniger als ein Knäuel
  }

  randomIn(sp) {
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sp.r;
      const x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r;
      if (this.map.walkable(x, z)) return [x, z];
    }
    return [sp.x, sp.z];
  }

  later(ms, fn) {
    this.timers.push({ at: G.now + ms, fn });
  }

  near(e, msg, range = 55) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values())
      if (Math.abs(p.x - e.x) <= range && Math.abs(p.z - e.z) <= range && p.sock.readyState === 1) p.sock.send(s);
  }

  all(msg) {
    const s = JSON.stringify(msg);
    for (const p of this.players.values()) if (p.sock.readyState === 1) p.sock.send(s);
  }

  mobsNear(x, z, r) {
    const out = [];
    for (const m of this.mobs.values()) if (!m.dead && Math.hypot(m.x - x, m.z - z) <= r + m.radius) out.push(m);
    return out;
  }

  who(id) { return this.players.get(id) || this.bears.get(id); }   // wen ein Monster angreifen kann

  addMob(m) {
    m.inst = this;
    this.mobs.set(m.id, m);
  }

  addDrop(d) {
    this.drops.set(d.id, d);
  }

  addPlayer(p, x, z) {
    p.inst = this;
    p.trapHit = null;
    [p.x, p.z] = this.map.walkable(x, z) ? [x, z] : this.map.nearestWalkable(x, z);
    p.known.clear();
    p.target = null;
    p.casting = null;
    this.players.set(p.id, p);
    if (this.dungeon) this.dungeon.emptySince = 0;
    p.send({
      t: 'welcome', you: p.id, map: this.mapId, x: p.x, z: p.z, now: Date.now() + (G.clockShift || 0), w: G.weatherForce || null,
      dungeon: this.dungeon ? { name: this.dungeon.def.name, cleared: this.dungeon.cleared, hard: this.dungeon.hard } : null,
    });
    if (this.map.doors) p.send({ t: 'doors', open: [...this.map.doorOpen] });
    if (this.weg) { this.weg.vals.delete(p.id); p.send(wegInfo(this)); }
    if (this.prolog) p.send(prologInfo(this));
    if (this.room) p.send(roomFor(this));
    p.dirtyMe = true;
    p.lastVitals = '';
    p.wegVal = null;
    if (p.party) p.party.dirty = true;
  }

  removePlayer(p) {
    thawPlayer(p);
    if (p.bear) dropBear(p.bear);
    this.players.delete(p.id);
    for (const m of this.mobs.values()) {
      m.threat.delete(p.id);
      if (m.tauntBy === p.id) m.tauntUntil = 0;
    }
    if (this.dungeon && this.players.size === 0) this.dungeon.emptySince = G.now;
    p.inst = null;
  }

  addTelegraph(t) {
    t.id = nextId();
    t.at = G.now + t.delay;
    this.telegraphs.push(t);
    this.near(t, { t: 'tele', id: t.id, sh: t.sh, x: r1(t.x), z: r1(t.z), r: t.r, r0: t.r0, ang: t.ang, len: t.len, w: t.w, dur: t.delay, fol: t.fol, need: t.need }, 80);
  }

  // ------------------------------------------------------------ Siegeltore (Dungeon-Abschnitte)
  // Ein Tor geht auf, wenn alle Monster seiner Gruppen besiegt sind. Siegel-Tore schließen sich während des Endbosskampfs.
  updateDoors() {
    const doors = this.map.doors;
    if (!doors) return;
    const alive = new Set();
    for (const m of this.mobs.values()) if (!m.dead && m.packIdx !== undefined) alive.add(m.packIdx);
    const next = new Set();
    doors.forEach((g, gi) => {
      const done = (g.need || []).every((k) => !alive.has(k)) && wegGate(this, g);
      if (done && !(g.seal && this.sealed)) next.add(gi);
    });
    const old = this.map.doorOpen;
    const changed = next.size !== old.size || [...next].some((g) => !old.has(g));
    if (!changed) return;
    const opened = [...next].filter((g) => !old.has(g));
    this.map.doorOpen = next;
    this.all({ t: 'doors', open: [...next] });
    // Wer genau im zufallenden Tor steht, wird zur Bossseite hin herausgeschoben
    const boss = [...this.mobs.values()].find((m) => m.def.boss === 'final' && !m.dead);
    for (const p of this.players.values()) {
      if (p.dead || this.map.walkable(p.x, p.z)) continue;
      let best = null, bd = Infinity;
      for (let dz = -5; dz <= 5; dz += 0.5)
        for (let dx = -5; dx <= 5; dx += 0.5) {
          const x = p.x + dx, z = p.z + dz;
          if (!this.map.walkable(x, z)) continue;
          const d = Math.hypot(dx, dz) + (boss ? Math.hypot(x - boss.x, z - boss.z) * 0.5 : 0);
          if (d < bd) { bd = d; best = [x, z]; }
        }
      [p.x, p.z] = best || this.map.nearestWalkable(p.x, p.z);
      p.version++;
      p.send({ t: 'tp', x: p.x, z: p.z });
    }
    for (const gi of opened) if (!doors[gi].tide && doors[gi].msg !== '' && (!doors[gi].seal || !this.unsealing)) this.all({ t: 'note', msg: doors[gi].msg || 'Ein Siegel ist gebrochen – der Weg ist frei!', kind: 'quest' });
  }
  setSeal(on) {
    if (!this.map.doors || this.sealed === on) return;
    this.sealed = on;
    this.unsealing = !on;
    if (on) this.all({ t: 'note', msg: 'Das Tor fällt zu – kein Zurück, bis der Kampf entschieden ist!', kind: 'warn' });
    this.updateDoors();
    this.unsealing = false;
  }

  resolveTelegraph(t) {
    // folgende Markierungen hängen am Spieler: Einschlag dort, wo er jetzt steht
    if (t.fol) { const f = this.players.get(t.fol); if (f) { t.x = f.x; t.z = f.z; } }
    this.near(t, { t: 'fx', fx: 'boom', sh: t.sh === 'l' ? 'l' : 'c', x: t.x, z: t.z, r: t.r, r0: t.r0, ang: t.ang, len: t.len, w: t.w, kind: t.sh, ice: t.ice }, 80);
    if (t.src.dead || t.sh === 'eis') return;
    const alive = [...this.players.values()].filter((p) => !p.dead);
    const inside = alive.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= t.r + 0.3);
    if (t.sh === 'soak') {
      // Kreis besetzen: steht niemand darin, trifft es die ganze Gruppe hart; sonst teilen sich die Spieler darin den Treffer
      if (inside.length >= (t.need || 1)) for (const p of inside) damagePlayer(t.src, p, t.dmg / inside.length, { unavoidable: true });
      else { this.near(t, { t: 'note', msg: 'Ein Kreis blieb leer – die Gruppe wird getroffen!', kind: 'warn' }, 80); for (const p of alive) damagePlayer(t.src, p, t.dmg * 0.9, { unavoidable: true }); }
      return;
    }
    for (const p of [...alive, ...this.bears.values()]) {
      if (p.dead) continue;
      let hit = false;
      if (t.sh === 'c') hit = Math.hypot(p.x - t.x, p.z - t.z) <= t.r + 0.3;
      else if (t.sh === 'o') { const d = Math.hypot(p.x - t.x, p.z - t.z); hit = d > t.r0 + 0.3 && d <= t.r; }   // Ring: innen sicher
      else if (t.sh === 'l') {
        const dx = p.x - t.x, dz = p.z - t.z;
        const along = dx * Math.sin(t.ang) + dz * Math.cos(t.ang);
        const side = dx * Math.cos(t.ang) - dz * Math.sin(t.ang);
        hit = along >= -0.5 && along <= t.len && Math.abs(side) <= t.w / 2 + 0.3;
      }
      if (hit) damagePlayer(t.src, p, (t.pct ? p.s.maxHp * t.pct : t.dmg) * (p.kind === 'b' ? 0.3 : 1),   // der Bär kann nicht ausweichen, darum trifft es ihn kaum
        { unavoidable: true, interrupt: true, raw: !!t.pct });
    }
  }

  // ------------------------------------------------------------ Simulation
  update(now, dt) {
    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= now);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.at > now);
        for (const t of due) {
          try { t.fn(); } catch (e) { console.error('Timer-Fehler', e); }
        }
      }
    }
    if (this.telegraphs.length) {
      const due = this.telegraphs.filter((t) => t.at <= now);
      if (due.length) {
        this.telegraphs = this.telegraphs.filter((t) => t.at > now);
        for (const t of due) this.resolveTelegraph(t);
      }
    }
    if (this.map.trial) tickTrial(this, now);
    fieldTick(this, now);
    wegTick(this, now, dt);
    if (this.prolog) prologTick(this, now, dt);
    for (const p of this.players.values()) { this.updatePlayer(p, now, dt); bearTick(this, p, now, dt); }
    for (const m of this.mobs.values()) this.updateMob(m, now, dt);
    for (const d of this.drops.values()) if (now > d.expire) this.drops.delete(d.id);
    petTick(this, now);
    if (this.mapId === 'welt') { this.invasionTick(now); this.goblinTick(now); this.nightTick(now); }
  }

  // ------------------------------------------------------------ Nachtwesen: nachts mischen sich stärkere Wesen unter die Tiere der Lager
  nightTick(now) {
    const night = isNight(now + (G.clockShift || 0));
    if (night === !!this.nightOn) {
      // am Tag verschwinden übrige Nachtwesen, sobald niemand mehr mit ihnen kämpft
      if (!night && this.nightMobs?.length) this.nightMobs = this.nightMobs.filter((m) => {
        if (m.dead) return false;
        if (m.threat.size) return true;
        m.dead = true; m.diedAt = now; m.removeAt = now + 500;
        this.near(m, { t: 'fx', fx: 'summon', x: m.x, z: m.z });
        this.near(m, { t: 'die', id: m.id });
        return false;
      });
      return;
    }
    this.nightOn = night;
    if (night) {
      this.nightMobs = [];
      for (const sp of this.map.spawns) {
        const def = MOBS[sp.mob];
        const base = NIGHT_MOBS[zoneAt(sp.x, sp.z)];
        if (!base || def.rare || def.boss || sp.n < 2) continue;
        // eine Stufe stärker als die Tiere des Lagers
        const L = def.lvl + 1, id = `${base}_n${L}`;
        MOBS[id] ||= { ...MOBS[base], lvl: L };
        for (let k = 0; k < Math.max(1, Math.round(sp.n * 0.2)); k++) {
          const pos = this.placeIn(sp);
          if (!pos) continue;
          const m = new Mob(id, pos[0], pos[1], this);
          m.area = sp;
          m.night = true;
          this.addMob(m);
          this.nightMobs.push(m);
        }
      }
      if (this.players.size) this.all({ t: 'note', msg: '🌙 Die Nacht bricht herein – Nachtwesen streifen zwischen den Lagern umher!', kind: 'quest' });
    } else if (this.players.size) this.all({ t: 'note', msg: '☀️ Der Morgen graut. Die Nachtwesen ziehen sich zurück.', kind: 'info' });
  }

  // ------------------------------------------------------------ Schatzkobold: alle paar Minuten bei einem Spieler in der Wildnis
  goblinTick(now) {
    if (!this.goblinAt) this.goblinAt = now + (4 + Math.random() * 4) * 60000;
    if (this.goblin && !this.goblin.dead && this.mobs.has(this.goblin.id)) {
      if (now > this.goblin.fleeUntil) {   // entkommen
        const g = this.goblin; g.dead = true; g.removeAt = now; this.near(g, { t: 'die', id: g.id });
        this.near(g, { t: 'chat', ch: 'world', from: '💨', msg: 'Der Schatzkobold ist mit seiner Beute entkommen!' }, 80);
        this.goblin = null;
      }
      return;
    }
    if (now < this.goblinAt || !this.players.size) return;
    this.goblinAt = now + (7 + Math.random() * 6) * 60000;
    const cand = [...this.players.values()].filter((p) => !p.dead && Math.hypot(p.x - TOWN_X, p.z - TOWN_Z) > 35);
    if (!cand.length) return;
    const p = cand[Math.floor(Math.random() * cand.length)];
    let x = p.x, z = p.z;
    for (let k = 0; k < 20; k++) { const a = Math.random() * 6.28; const tx = p.x + Math.cos(a) * 11, tz = p.z + Math.sin(a) * 11; if (this.map.walkable(tx, tz)) { x = tx; z = tz; break; } }
    const L = Math.max(1, p.c.level);
    const id = 'schatzkobold_' + L;
    MOBS[id] ||= { ...MOBS.schatzkobold, lvl: L, gold: [L * 30, L * 55] };
    const m = new Mob(id, x, z, this);
    m.fleeUntil = now + 45000;
    this.addMob(m);
    this.goblin = m;
    const zone = ZONES[zoneAt(x, z)]?.name || 'der Wildnis';
    sendAll({ t: 'chat', ch: 'world', from: '💰', msg: `Ein Schatzkobold ist in ${zone} aufgetaucht! Schnell, bevor er abhaut!` });
    this.near(m, { t: 'fx', fx: 'goblin', id: m.id }, 80);
  }

  // ------------------------------------------------------------ Invasion: Monsterwelle mit Champion-Anführer
  invasionTick(now) {
    if (!this.invasionAt) this.invasionAt = now + 6 * 60000;
    const inv = this.invasion;
    if (inv && now > inv.until) {
      for (const m of inv.mobs) if (!m.dead) { m.dead = true; m.removeAt = now; this.near(m, { t: 'die', id: m.id }); }
      this.all({ t: 'event', kind: 'end', name: inv.name });
      this.invasion = null;
      this.invasionAt = now + (10 + Math.random() * 8) * 60000;
    }
    if (this.invasion || now < this.invasionAt || !this.players.size) return;
    // Gebiet passend zur Stufe der Spieler
    const lv = [...this.players.values()].map((p) => p.c.level).sort((a, b) => a - b);
    const L = lv[Math.floor(lv.length / 2)];
    const spawns = this.map.spawns.filter((sp) => !MOBS[sp.mob].rare);
    spawns.sort((a, b) => Math.abs(MOBS[a.mob].lvl - L) - Math.abs(MOBS[b.mob].lvl - L));
    const sp = spawns[Math.floor(Math.random() * Math.min(3, spawns.length))];
    const def = MOBS[sp.mob];
    const mobs = [];
    for (let k = 0; k < 14; k++) {
      const [x, z] = this.randomIn({ x: sp.x, z: sp.z, r: sp.r + 3 });
      const m = new Mob(sp.mob, x, z, this);
      m.respawnAt = 0;
      m.invasion = true;
      if (k === 0) m.setChamp(['wuetend', 'riesig'][Math.floor(Math.random() * 2)]);
      else if (Math.random() < 0.15) m.setChamp('golden');
      m.def = { ...def, respawn: 0 };
      this.addMob(m);
      mobs.push(m);
    }
    const zone = ZONES[zoneAt(sp.x, sp.z)]?.name || 'der Wildnis';
    this.invasion = { mobs, until: now + 4 * 60000, name: `${def.name}-Invasion`, x: sp.x, z: sp.z };
    this.all({ t: 'event', kind: 'start', name: this.invasion.name, zone, x: sp.x, z: sp.z, ms: 4 * 60000 });
    sendAll({ t: 'chat', ch: 'world', from: '⚠', msg: `${def.name}-Invasion in ${zone}! Besiegt den Anführer für fette Beute!` });
  }

  updatePlayer(p, now, dt) {
    if (p.ice) iceTick(p, now);
    if (p.dead) return;
    stockTick(p, now);
    if (p.buffs.length && p.buffs.some((b) => b.until <= now)) {
      for (const b of p.buffs) if (b.until <= now && b.shield) p.shield = 0;
      p.buffs = p.buffs.filter((b) => b.until > now);
      p.recalc();
    }
    if (!p.regenAt || now >= p.regenAt) {
      p.regenAt = now + 1000;
      const fight = p.combatUntil > now;
      const mul = p.sit ? 3 : 1;
      if (!fight) {
        p.hp = Math.min(p.s.maxHp, p.hp + p.s.maxHp * 0.012 * mul + p.s.vit * 0.25);
        p.mp = Math.min(p.s.maxMp, p.mp + p.s.maxMp * 0.02 * mul + p.s.int * 0.12);
      } else {
        p.mp = Math.min(p.s.maxMp, p.mp + p.s.maxMp * 0.005 + p.s.int * 0.05);
      }
    }
    if (p.casting && now >= p.casting.until) finishCast(p);
    if (p.target && !p.casting && !p.ice) {
      const m = this.mobs.get(p.target);
      if (!m || m.dead) p.target = null;
      else if (now >= p.nextAttack && dist(p, m) <= p.s.range + 1.0 + m.radius) {
        const rush = p.rush.until > now ? p.rush.n * (p.s.fx.rush || 0) / 100 : 0;   // Tempo-Rausch
        p.nextAttack = now + p.s.interval * (1 - Math.min(0.5, rush)) * 1000;
        p.sit = false;
        playerAutoAttack(p, m);
      }
    }
  }

  moveToward(m, tx, tz, speed, dt, now) {
    const map = this.map;
    let gx = tx, gz = tz;
    if (!map.los(m.x, m.z, tx, tz)) {
      if (!m.path || now > m.pathAt + 700) {
        m.path = findPath(map, m.x, m.z, tx, tz, 2500);
        m.pathAt = now;
      }
      if (m.path && m.path.length) {
        if (Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.z) < 0.4) m.path.shift();
        if (m.path.length) [gx, gz] = m.path[0];
      }
    } else m.path = null;
    const dx = gx - m.x, dz = gz - m.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) { m.moving = false; return; }
    const step = Math.min(d, speed * dt);
    [m.x, m.z] = moveWithCollision(map, m.x, m.z, (dx / d) * step, (dz / d) * step);
    m.f = Math.atan2(dx, dz);
    m.moving = true;
  }

  updateMob(m, now, dt) {
    if (m.dead) {
      if (m.night && !this.nightOn && !m.removeAt) m.removeAt = now;   // Nachtwesen kommen am Tag nicht wieder
      if (m.removeAt && now >= m.removeAt) this.mobs.delete(m.id);
      else if (m.respawnAt && now >= m.respawnAt) {
        const [x, z] = m.area ? this.placeIn(m.area, m) : [m.home.x, m.home.z];
        m.x = x; m.z = z; m.home = { x, z };
        m.respawnAt = 0;
        if (this.mapId === 'welt') rollChamp(m);
        m.hp = m.maxHp;
        m.reset();
        m.version++;
        if (m.def.rare) sendAll({ t: 'chat', ch: 'world', from: '❗', msg: `${m.def.name} ist in ${ZONES[zoneAt(m.x, m.z)]?.name || 'der Wildnis'} erschienen!` });
      }
      return;
    }
    if (m.hunt) { huntTick(this, m, now, dt); return; }
    if (m.dots.length) {
      for (const d of m.dots) {
        if (now >= d.next && d.until >= now - 50) {
          d.next += 1000;
          if (d.src.inst === this) {
            tickDamage(d.src, m, d.dmg, { skill: d.k });
            if (d.drain) drainDot(d, m);
            if (d.leech && !d.src.dead) d.src.hp = Math.min(d.src.s.maxHp, d.src.hp + d.dmg * d.leech / 100);
          }
          if (m.dead) return;
        }
      }
      m.dots = m.dots.filter((d) => d.until > now);
    }
    if (m.def.boss) bossTick(m, now);
    if (m.cineUntil > now) { m.moving = false; return; }
    if (m.def.static) { m.moving = false; return; }   // Schutzkristalle und Ähnliches: stehen nur da
    // Fliehende Monster (Schatzkobold): rennen vor dem nächsten Spieler weg, greifen nie an
    if (m.def.flee) {
      let near = null, nd = 13;
      for (const p of this.players.values()) { if (p.dead) continue; const d = dist(p, m); if (d < nd) { nd = d; near = p; } }
      if (near && !(now < m.stunUntil)) {
        const dx = m.x - near.x, dz = m.z - near.z, d = Math.hypot(dx, dz) || 1;
        const wob = Math.sin(now / 700 + m.id) * 0.8;
        const ax = dx / d + (-dz / d) * wob, az = dz / d + (dx / d) * wob;
        this.moveToward(m, m.x + ax * 3, m.z + az * 3, m.def.speed * (m.slowUntil > now ? m.slowF : 1), dt, now);
      } else m.moving = false;
      return;
    }
    if (now < m.stunUntil || now < m.channelUntil) { m.moving = false; return; }
    if (m.goal && walkerTick(this, m, now, dt)) return;

    for (const pid of m.threat.keys()) {
      const p = this.who(pid);
      if (!p || p.dead) m.threat.delete(pid);
    }
    let t = null;
    if (m.tauntUntil > now) {
      const p = this.who(m.tauntBy);
      if (p && !p.dead) t = p;
    }
    if (!t && m.threat.size) {
      let best = -1;
      // Bosse wechseln ihr Ziel erst bei deutlich mehr Bedrohung, sonst springen sie zwischen zwei Spielern hin und her
      for (const [pid, v0] of m.threat) { const v = m.def.boss && pid === m.focus ? v0 * 1.2 : v0; if (v > best) { best = v; t = this.who(pid); } }
      m.focus = t?.id;
    }
    if (!t && m.def.aggro && m.state !== 'return') {
      const range = m.def.boss ? 9 : 4.5;   // kleiner Sichtkreis: man zieht nur, wen man ziehen will
      let bd = range;
      for (const p of this.players.values()) {
        if (p.dead || p.c.level >= m.level + 10) continue;
        const d = dist(p, m);
        if (d < bd) { bd = d; t = p; }
      }
      if (t) addThreat(m, t, 1);
    }
    const speed = m.def.speed * (m.slowUntil > now ? m.slowF : 1) * (m.speedMul || 1);
    if (t) {
      m.state = 'chase';
      const leash = m.leash || (this.dungeon ? 45 : 26);
      if (!m.def.boss && Math.hypot(m.x - m.home.x, m.z - m.home.z) > leash) {
        m.threat.clear();
        m.tauntUntil = 0;
        m.state = 'return';
        return;
      }
      const d = dist(m, t);
      const reach = m.def.range + m.radius + 0.35;
      // Bosse lassen sich nicht im Kreis herumführen: wer zu lange auf Abstand bleibt, wird angesprungen
      if (m.def.boss && !m.def.ranged) {
        if (d > reach + 2.5) {
          m.farSince ||= now;
          if (now - m.farSince > 1400 && now > (m.kiteAt || 0)) {
            m.kiteAt = now + 9000; m.farSince = 0;
            const tx = t.x, tz = t.z;
            this.addTelegraph({ sh: 'c', x: tx, z: tz, r: 3.2, delay: 1300, dmg: m.atk * 1.4, src: m });
            this.near(m, { t: 'shout', id: m.id, msg: 'Du entkommst mir nicht!' }, 60);
            m.channelUntil = now + 1350;
            this.later(1250, () => {
              if (m.dead) return;
              const [x, z] = this.map.walkable(tx, tz) ? [tx, tz] : this.map.nearestWalkable(tx, tz);
              this.near(m, { t: 'fx', fx: 'leap', id: m.id, x, z });
              m.x = x; m.z = z; m.version++;
            });
            return;
          }
        } else m.farSince = 0;
      }
      // Sprungangriff: aus mittlerer Distanz auf das Ziel springen
      if (m.def.leap && d > 3.5 && d < 9 && now > (m.leapAt || 0)) {
        m.leapAt = now + 7000 + Math.random() * 3000;
        const k = Math.max(0, (d - 1.4) / d);
        const tx = m.x + (t.x - m.x) * k, tz = m.z + (t.z - m.z) * k;
        this.near(m, { t: 'fx', fx: 'leap', id: m.id, x: tx, z: tz });
        m.channelUntil = now + 450;
        this.later(420, () => {
          if (m.dead) return;
          [m.x, m.z] = moveWithCollision(this.map, m.x, m.z, tx - m.x, tz - m.z);
          m.version++;
          if (!t.dead && t.inst === this && dist(m, t) < 2.6) damagePlayer(m, t, m.atk * 1.4);
        });
        return;
      }
      m.f = Math.atan2(t.x - m.x, t.z - m.z);
      if (d > reach) this.moveToward(m, t.x, t.z, speed, dt, now);
      else {
        m.moving = false;
        if (now >= m.nextAttack) {
          m.nextAttack = now + (m.interval || m.def.interval) * 1000;
          mobAttack(m, t);
        }
      }
      // Auseinanderschieben, damit sich Monster nicht stapeln
      for (const o of this.mobs.values()) {
        if (o === m || o.dead) continue;
        const dx = m.x - o.x, dz = m.z - o.z;
        const dd = Math.hypot(dx, dz);
        const min = m.radius + o.radius + 0.2;
        if (dd > 0.001 && dd < min) {
          const push = (min - dd) * 0.3;
          const [nx, nz] = moveWithCollision(this.map, m.x, m.z, (dx / dd) * push, (dz / dd) * push);
          m.x = nx; m.z = nz;
        }
      }
      return;
    }
    if (m.state === 'chase') m.state = 'return';
    if (m.state === 'return') {
      this.moveToward(m, m.home.x, m.home.z, speed * 1.4, dt, now);
      if (Math.hypot(m.x - m.home.x, m.z - m.home.z) < 0.7) {
        m.state = 'idle';
        m.moving = false;
        m.hp = m.maxHp;
        m.tag = null;
        m.dots = []; m.marks = null;
        this.near(m, { t: 'hp', id: m.id, hp: m.hp, mhp: m.maxHp });
      }
      return;
    }
    const patrol=this.map.trial?.patrols[m.packIdx];
    if(patrol) {
      const [dx,dz,min,max]=patrol;
      const phase=(now-this.dungeon.started)/1000*1.65/(max-min);
      const offset=min+(max-min)*Math.abs(1-Math.abs(phase%2));
      this.moveToward(m,m.home.x+dx*offset,m.home.z+dz*offset,2.1,dt,now);
      return;
    }
    // Herumwandern
    if (now >= m.wanderAt) {
      m.wanderAt = now + 4000 + Math.random() * 6000;
      if (m.area) m.wanderTo = this.randomIn({ x: m.home.x, z: m.home.z, r: 1.8 });   // nur wenig umherlaufen, damit der Abstand bleibt
      else if (!m.def.boss && Math.random() < 0.5) m.wanderTo = [m.home.x + (Math.random() - 0.5) * 2.5, m.home.z + (Math.random() - 0.5) * 2.5];
    }
    if (m.wanderTo) {
      this.moveToward(m, m.wanderTo[0], m.wanderTo[1], speed * 0.45, dt, now);
      if (Math.hypot(m.x - m.wanderTo[0], m.z - m.wanderTo[1]) < 0.3) { m.wanderTo = null; m.moving = false; }
    } else m.moving = false;
  }

  // ------------------------------------------------------------ Dungeon-Ereignisse
  onMobKilled(mob) {
    if (!this.dungeon) return;
    if (this.prolog) return prologKilled(this, mob);
    wegKilled(this, mob);
    this.updateDoors();
    if (mob.def.boss !== 'final' || this.dungeon.cleared) return;
    this.dungeon.cleared = true;
    this.setSeal(false);
    bossEnd(this, mob);
    // übrig gebliebene Helfer verschwinden
    for (const o of this.mobs.values()) if (!o.dead && o.leash === 60) { o.dead = true; o.removeAt = G.now; this.near(o, { t: 'die', id: o.id }); }
    // Die Truhe fällt erst nach der Zeitlupe vom Himmel
    const [cx, cz] = this.map.walkable(mob.x, mob.z + 1) ? [mob.x, mob.z + 1] : this.map.nearestWalkable(mob.x, mob.z + 1);
    this.later(3200, () => { const c = new Chest(cx, cz, this.dungeon.id); c.hard = this.dungeon.hard; this.chests.set(c.id, c); });
    const secs = Math.round((G.now - this.dungeon.started) / 1000);
    this.all({ t: 'dclear', name: this.dungeon.def.name, boss: mob.def.name, secs });
    const names = [...this.players.values()].map((p) => p.name).join(', ');
    const T = this.dungeon.tier || 1, hard = this.dungeon.hard, rec = hard ? 'dhard' : 'dtier';
    // Stufe geschafft: nächste Stufe freischalten (für alle, die dabei sind)
    for (const p of this.players.values()) {
      p.c[rec] ||= {};
      if ((p.c[rec][this.dungeon.id] || 0) < T) {
        p.c[rec][this.dungeon.id] = T;
        p.send({ t: 'note', msg: `${hard ? 'Schwer: ' : ''}Dungeon-Stufe ${T} geschafft! Stufe ${T + 1} ist freigeschaltet.`, kind: 'level' });
      }
      p.dirtyMe = true;
      board.update(p);
    }
    sendAll({ t: 'chat', ch: 'world', from: '⚔', msg: `${names} ${this.players.size > 1 ? 'haben' : 'hat'} ${mob.def.name} ${(this.dungeon.def.acc || '').startsWith('den') ? 'im' : 'in der'} ${this.dungeon.def.name}${hard ? ' (Schwer)' : ''}${T > 1 ? ` (Stufe ${T})` : ''} besiegt!` });
  }

  // ------------------------------------------------------------ Netzwerk-Snapshot
  snapshot(now) {
    for (const p of this.players.values()) {
      const spawns = [], ents = [], gone = [];
      const seen = new Set();
      const R = VIEW_RADIUS;
      const visit = (e, mover, always) => {
        if (!always && (Math.abs(e.x - p.x) > R || Math.abs(e.z - p.z) > R)) return;
        seen.add(e.id);
        if (p.known.get(e.id) !== e.version) {
          spawns.push(e.full());
          p.known.set(e.id, e.version);
        }
        if (mover && e !== p) {
          const st = e.kind === 'n' ? 0 : e.kind === 'p' ? e.state() : e.state_bits();
          ents.push([e.id, r1(e.x), r1(e.z), Math.round(e.f * 100) / 100, st, Math.max(0, Math.round(e.hp || 0)), e.moving ? 1 : 0]);
        }
      };
      for (const o of this.players.values()) visit(o, true);
      for (const b of this.bears.values()) visit(b, true);
      for (const m of this.mobs.values()) {
        if (m.dead && now - m.diedAt > 2500) continue;
        visit(m, true, m.def.boss === 'final' && (m.bs || m.dead));   // Endboss im Kampf sieht jeder, sonst fehlen Auftritt und Finale
      }
      for (const d of this.drops.values()) visit(d, false);
      for (const n of this.npcs.values()) visit(n, n.walk);
      for (const c of this.chests.values()) visit(c, false);
      for (const id of p.known.keys()) if (!seen.has(id)) { gone.push(id); p.known.delete(id); }
      const msg = { t:'s', e:ents, time:now };
      const val = this.weg && wegValue(this, p);
      if (val !== undefined && val !== p.wegVal) msg.w = p.wegVal = val;
      if (G.whale) msg.whale=G.whale.start;
      if (spawns.length) msg.a = spawns;
      if (gone.length) msg.d = gone;
      const vit = [Math.round(p.hp), Math.round(p.mp), p.s.maxHp, p.s.maxMp, Math.round(p.shield)];
      const key = vit.join(',');
      if (key !== p.lastVitals) { msg.v = vit; p.lastVitals = key; }
      p.send(msg);
    }
  }
}

export function inCombatBits(m) {
  return m.threat.size ? ST_COMBAT : 0;
}
