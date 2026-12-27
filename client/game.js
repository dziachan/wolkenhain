// Spiel-Client: Welt, Figuren, Eingabe, Netzwerk-Nachrichten.
import { Wege } from './render/wege.js';
import { Prolog, arrival } from './render/prolog.js';
import { Cinema } from './cinema.js';
import { Arena } from './render/arena.js';
import * as THREE from 'three';
import { Scene3D } from './render/scene.js';
import { WorldView } from './render/world.js';
import { makeEnt, toScreen, PlayerEnt } from './render/entity.js';
import { BearEnt } from './render/bear.js';
import { FX } from './render/fx.js';
import { moveKey } from './render/moves.js';
import { TargetMarker, pickEntity } from './render/target.js';
import { HUD, SETTINGS_KEY, portraitImg } from './ui/hud.js';
import { Sound } from './audio.js';
import { getMap, DUNGEONS, zoneAt, ZONES } from '../shared/maps.js';
import { Ambient } from './render/ambient.js';
import { LiftMenu } from './ui/lifts.js';
import { findPath, moveWithCollision } from '../shared/path.js';
import { SKILLS } from '../shared/data/skills.js';
import { KIT, STATES, hitAt, kitDef, kitFor, kitReach } from '../shared/data/paths.js';
import { CLASSES } from '../shared/data/classes.js';
import { refineColor } from '../shared/data/refine.js';
import { ITEMS } from '../shared/data/items.js';
import { MOBS, CHAMPS } from '../shared/data/mobs.js';
import { NPCS } from '../shared/data/npcs.js';
import { PLAYER_SPEED, PICKUP_RANGE, ST_SIT, ST_DEAD, ST_CAST } from '../shared/constants.js';

// Puffer für flüssige Bewegung anderer: online etwas größer, damit Netz-Schwankungen nicht ruckeln
const INTERP_MS = /\.github\.io$/.test(location.hostname) || /[?&]lokal\b/.test(location.search) ? 110 : 220;
const ZONE_NAMES = Object.fromEntries(Object.entries(ZONES).map(([k, v]) => [k, [v.name, v.lvl]]));

export class Game {
  constructor(net, dev, sound = null) {
    this.net = net;
    this.dev = dev;
    const root = document.getElementById('game');
    this.s3d = new Scene3D(root);
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'labels';
    root.appendChild(this.labelLayer);
    this.fxLayer = document.createElement('div');
    this.fxLayer.className = 'labels fx';
    root.appendChild(this.fxLayer);
    this.fx = new FX(this);
    this.marker = new TargetMarker(this.s3d.scene);
    this.sound = sound || new Sound();
    this.ents = new Map();
    this.me = null;
    this.myId = 0;
    this.data = null;          // eigene Charakterdaten ('me')
    this.vit = [1, 1, 1, 1, 0];
    this.target = null;        // Ent (Monster, Spieler oder NPC)
    this.intent = null;        // {kind:'attack'|'npc'|'pick'|'skill'|'move', ...}
    this.path = null;
    this.keys = {};
    this.lastSend = 0;
    this.lastSent = '';
    this.mouse = { x: 0, y: 0, overWorld: false, rdown: false, rdrag: 0, ldown: false };
    this.hover = null;
    this.party = null;
    this.cds = {};
    this.gcdUntil = 0;
    this.serverOffset = 0;
    this.hud = new HUD(this);
    this.lifts = new LiftMenu(this);
    this.diag = { net: [], frame: [], pings: [], visibleAt: 0 };
    document.addEventListener('visibilitychange', () => { this.diag.visibleAt = performance.now(); });
    this.cinema = new Cinema(this);
    this.arena = new Arena(this);
    this.bindNet();
    this.bindInput();
    this.lastT = performance.now();
    this.t = 0;
    this.frames = 0;
    this.fpsT = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  heightAt(x, z) { return this.map ? this.map.heightAt(x, z) : 0; }
  send(m) {
    if (m.t === 'skill' && this.skillDef(m.k)?.cast) this.castGuard = performance.now() + Math.min(1500, 250 + (this.ping || 100) * 1.5);   // bis der Server den Zauber bestätigt, nicht loslaufen
    this.net.send(m);
  }

  // ------------------------------------------------------------------ Karte betreten
  enterMap(m) {
    const newMap = !this.map || this.map.id !== m.map;
    for (const e of this.ents.values()) e.dispose();
    this.ents.clear();
    this.me = null;
    this.drift = null;
    this.hold = null;   // nicht gleich wieder zum Portal zurücklaufen
    this.setHover(null);
    this.fx.clear();
    this.cinema.end();
    this.cinema.fight = null;
    this.sound.bossMusic(null);
    this.arena.set(null);
    this.target = null;
    this.intent = null;
    this.path = null;
    this.hud.setTarget(null);
    this.attacking = false;
    this.myId = m.you;
    if (m.now) { this.clockOff = m.now - Date.now(); this.forceWeather = m.w || null; }   // Weltuhr: Versatz zur Serverzeit
    if (newMap) {
      if (this.world) this.world.dispose();
      this.ambient?.dispose();
      this.world?.wege?.dispose();
      this.prolog?.dispose();
      this.prolog = null;
      this.ambient = null;
      this.map = getMap(m.map);
      this.world = new WorldView(this.s3d, this.map);
      if (this.map.def?.weg) this.world.wege = new Wege(this, this.world);
      if (this.map.def?.prolog) this.prolog = new Prolog(this, this.world, portraitImg);
      // Tag, Nacht und Wetter nur in der Oberwelt
      if (m.map === 'welt') this.ambient = new Ambient(this, this.world);
      this.world.setQuality(this.s3d.q);
      this.s3d.onQuality = (q) => this.world && this.world.setQuality(q);
    }
    if(this.map.sky && !this.skyView) this.skyView={tilt:this.s3d.tilt};
    if(!this.map.sky && this.skyView) {this.s3d.tilt=this.skyView.tilt;this.skyView=null;}
    this.dungeon = m.dungeon;
    this.px = m.x; this.pz = m.z;
    this.s3d.target.set(m.x, this.heightAt(m.x, m.z), m.z);
    this.s3d.distTarget = this.map.isDungeon ? 26 : zoneAt(m.x, m.z) === 'town' ? 39 : 30;
    if (this.map.sky) {
      this.zoneKey = this.map.id;
      this.s3d.tilt = -.27;
      this.hud.zone(this.map.name, m.map==='wal'?'Weltereignis · Stufe 27–30':'Windhafen · Stufe 18–30');
      this.sound.music('sky');
    } else if (this.prolog) {
      this.zoneKey = this.map.id;
      this.sound.music('moor');
    } else if (this.map.isDungeon) {
      this.hud.zone(this.map.name, m.dungeon?.cleared ? 'Bereits gesäubert' : m.dungeon?.hard ? 'Schwer · Stufe 30' : `Dungeon · empfohlen Stufe ${this.map.def.rec}`);
      this.zoneKey = this.map.id;
      this.sound.music(this.map.theme);
    } else {
      this.zoneKey = null;
      this.sound.music(zoneAt(m.x, m.z));
    }
    this.hud.setMap(this.map);
    this.hud.hideDialogs();
  }

  // ------------------------------------------------------------------ Netzwerk
  bindNet() {
    const on = (t, f) => this.net.on(t, f.bind(this));
    on('me', (m) => { const old = this.data; this.data = m; this.hud.onMe(m, old); this.speed = PLAYER_SPEED * (m.d?.speedMul || 1); });
    on('s', this.onSnap);
    on('drift', m=>{
      this.drift={t:1,fall:m.fall};
      this.fx.pillar(this.px,this.pz,'#94ffff',10,1.3);
      this.sound.play('teleport');
    });
    on('h', this.onHit);
    on('heal', (m) => { const d = this.ents.get(m.d); if (d) { this.fx.heal(d, m.v); if (d.k === 'p' || d.k === 'b') d.hp = m.hp; } });
    on('stock', (m) => { const e = this.ents.get(m.id); if (!e) return; if (e === this.me && m.n > (e.stk || 0)) this.sound.play('ready', 0.12); e.setStock?.(m.n); });   // Felsplatten, Seelen
    on('atk', this.onAtk);
    on('die', (m) => {
      const e = this.ents.get(m.id);
      if (!e) return;
      e.st |= ST_DEAD;
      e.hp = 0;
      if (e.k === 'm') {
        this.sound.play(e.def.boss ? 'bossdie' : 'die');
        const sz = e.def.scale || 1;
        this.cinema.over(e);
        const s = m.s && this.ents.get(m.s), L = s && e.launch(s, m.w || 0.6);
        if (e.def.boss === 'final') this.cinema.finish(e);
        else if (L) {
          setTimeout(() => { this.fx.burst(L.x, this.heightAt(L.x, L.z) + 0.2, L.z, '#e8dcc0', 7, 2.6, 0.7, 0.4, 0.3); if (m.w > 1.2) this.sound.play('hit', 0.4); }, L.land);
          setTimeout(() => this.fx.pop(L.x, this.heightAt(L.x, L.z) + 0.5 * sz, L.z, e.def.c, sz), L.pop);
          this.fx.flash(e.rx, (e.ry || 0) + 0.8, e.rz, '#fff2c0', 2 + m.w, 0.16);
          this.fx.ring(e.rx, e.rz, '#ffffff', 0.3, 1.4 + m.w * 0.6, 0.22);
          if (s === this.me) { this.stop(e, 45 + m.w * 45); this.s3d.shake = Math.max(this.s3d.shake, 0.12 + m.w * 0.16); }
        } else setTimeout(() => this.fx.pop(e.rx, (e.ry || 0) + 0.6 * sz, e.rz, e.def.c, sz), 1100);
        this.fx.stars(e.rx, (e.ry || 0) + 0.8, e.rz, 5);
        if (this.me && Math.hypot(e.rx - this.me.rx, e.rz - this.me.rz) < 22) this.fx.orbs(e.rx, (e.ry || 0) + 1, e.rz, this.me, e.def.boss ? 30 : 7);
      }
      if (this.target === e && e.k === 'm') {
        this.intent = null;
        const auto = this.attacking;
        this.attacking = false;
        // Weiter grinden: nächstes Monster in der Nähe automatisch angreifen
        setTimeout(() => {
          // Nur wer gerade angreift, sucht sich das nächste Ziel. Wer nur zaubert, weckt niemanden auf.
          if (this.target !== e || this.intent || this.path || !auto || !this.isAlive()) { if (this.target === e) this.setTarget(null); return; }
          const next = this.nearestMob(7);
          if (next) this.attack(next); else this.setTarget(null);
        }, 350);
      }
    });
    on('rev', (m) => { const e = this.ents.get(m.id); if (e) { e.st &= ~ST_DEAD; e.hp = m.hp; this.fx.pillar(e.rx, e.rz, '#fff6b0', 6, 1.4); } });
    on('dead', (m) => { this.path = null; this.intent = null; this.hud.death(m); this.sound.play('death'); });
    on('alive', (m) => { this.hud.alive(); this.px = m.x; this.pz = m.z; });
    on('tp', (m) => {
      this.dash = null; if (this.me) this.me.airY = null;
      this.px = m.x; this.pz = m.z; this.path = null;
      if (m.fx) { this.fx.pillar(m.x, m.z, '#8fe8ff', 7, 1.2); this.sound.play('teleport'); this.s3d.target.set(m.x, this.heightAt(m.x, m.z), m.z); this.intent = null; this.hud.hideDialogs(); }
    });
    on('xp', (m) => { this.hud.xpGain(m.v, m.partyExtra); });
    on('gold', (m) => { this.hud.goldGain(m.v, m.sold); this.sound.play('coin'); });
    on('got', (m) => { this.hud.got(m); this.sound.play(m.buy ? 'coin' : 'pickup'); });
    on('lvl', (m) => {
      const e = this.ents.get(m.id);
      if (e && m.par !== undefined) e.par = m.par;
      if (m.id === this.myId && m.par !== undefined) { this.fx.levelUp(this.me); this.sound.play('levelup'); }
      else if (m.id === this.myId) {
        if (m.cls) { this.fx.pillar(this.px, this.pz, '#c08cff', 10, 2.2, 1.6); this.sound.play('levelup'); }
        else { this.fx.levelUp(this.me); this.sound.play('levelup'); this.hud.note(`Stufe ${m.lvl}!`, 'level'); }
      } else if (e) this.fx.levelUp(e);
    });
    on('cast', (m) => {
      if (m.s === this.myId) this.castGuard = performance.now() + m.dur + 60;
      const e = this.ents.get(m.s);
      if (e && KIT[m.k]) {
        e.castRune = this.fx.rune(e.rx, e.rz, KIT[m.k].icon.c, KIT[m.k].ult ? 2.4 : 1.2, m.dur / 1000 + 0.1, e);
        if (KIT[m.k].type === 'ground' && m.x !== undefined) this.fx.rune(m.x, m.z, KIT[m.k].icon.c, KIT[m.k].radius, m.dur / 1000 + 0.6);
        if (e === this.me) this.hud.cast(m.v, m.dur);
        e.f = Math.atan2(m.x - e.rx, m.z - e.rz);
        const target = m.d ? this.ents.get(m.d) : null, def = { ...KIT[m.k], ...(m.k === 'feuer3' ? { look: 'meteor' } : null) };
        e.play('attack', m.dur + 80, { kit: def, charge: m.dur });
        this.fx.chargeVfx(def, e, target, m.x, m.z, m.dur);
        this.sound.charge(def, m.dur, m.s === this.myId ? 0.9 : 0.42 * Math.max(0, 1 - Math.hypot(e.rx - this.px, e.rz - this.pz) / 21));
        return;
      }
      const def = SKILLS[m.k];
      if (!e || !def) return;
      e.castRune = this.fx.rune(e.rx, e.rz, def.icon?.c || '#fff', 1.6, m.dur / 1000 + 0.1, e);
      if (m.s === this.myId) this.hud.cast(def.name, m.dur);
      this.fx.shout(e, def.name + '!!', 'skill');
      if (def.type === 'ground' && m.x !== undefined) this.fx.rune(m.x, m.z, '#ff8a2a', def.radius, m.dur / 1000 + 0.6);
    });
    on('castx', (m) => {
      if (m.s === this.myId) this.castGuard = 0;
      const e = this.ents.get(m.s);
      if (e && e.castRune) { e.castRune.t = e.castRune.life; e.castRune = null; }
      if (e) { e.charging = 0; e.avatar?.cancelCharge(); }
      if (m.s === this.myId) this.hud.castEnd(true);
    });
    on('sk', this.onSkill);
    on('cd', (m) => { this.cds[m.k] = performance.now() + m.ms; if (m.k !== 'potion') this.gcdUntil = performance.now() + Math.max(500, KIT[m.k] ? hitAt(KIT[m.k]) + 120 : 0); this.hud.cooldown(m.k, m.ms); });
    // Lebensentzug: solange Leben gesammelt ist, gibt der zweite Druck es weiter
    on('leben', (m) => { this.leben = m.ms > 0 ? { k: m.k, n: m.n, of: m.of, until: performance.now() + m.ms } : null; if (m.gcd) this.gcdUntil = performance.now() + m.gcd; else if (!m.ms) this.gcdUntil = Math.min(this.gcdUntil || 0, performance.now() + 450); this.hud.leben(this.leben); });
    on('mk', (m) => this.onMark(m));
    on('dash', (m) => this.onDash(m));
    // Eigenart ausgelöst: Fertigkeit ist sofort bereit und leuchtet
    on('bereit', (m) => { this.cds[m.k] = 0; this.hud.ready(m.k, m.ms); this.sound.play('ready', 0.5); });
    on('charge', (m) => this.hud.charge(m.ms));
    on('buff', (m) => this.hud.buff(m.k, m.ms));
    on('fx', this.onFx);
    on('tele', (m) => { this.fx.telegraph(m); this.sound.play('warn'); });
    on('clock', (m) => { this.clockOff = m.now - Date.now(); this.forceWeather = m.w || null; });
    // Endboss: Raserei-Countdown (Restzeit in ms, 0 = Kampf vorbei)
    on('boss', (m) => this.cinema.boss(m));
    on('prolog', (m) => { if (m.ankunft !== undefined) arrival(this, m.ankunft); else this.prolog?.set(m); });
    on('weg', (m) => this.world.wege?.set(m));
    on('imm', (m) => { const e = this.ents.get(m.id); if (e) this.fx.text(e, m.msg, 'missn', { static: true, life: 1.4 }); this.sound.play('error'); });
    on('room', (m) => this.arena.set(m.k ? m : null));
    // Siegeltore im Dungeon: offene Tore sind begehbar (gleiche Regel wie auf dem Server)
    on('doors', (m) => { if (this.map?.doors) { this.map.doorOpen = new Set(m.open); this.world.setDoors?.(this.map.doorOpen); } });
    on('shout', (m) => {
      const e = this.ents.get(m.id);
      if (e) this.fx.shout(e, m.msg, 'boss');
      this.hud.chat({ ch: 'boss', from: e?.name || 'Boss', msg: m.msg });
      this.sound.play('roar');
    });
    on('hp', (m) => { const e = this.ents.get(m.id); if (e) { e.hp = m.hp; e.mhp = m.mhp; } });
    on('chat', (m) => {
      this.hud.chat(m);
      if (m.ch === 'say' && m.id) { const e = this.ents.get(m.id); if (e) this.hud.bubble(e, m.msg); }
      if (m.ch === 'whisper') this.sound.play('whisper');
    });
    on('note', (m) => { this.hud.note(m.msg, m.kind); if (m.kind === 'quest') this.sound.play('quest'); });
    on('err', (m) => { this.castGuard = 0; this.hud.err(m.msg); this.sound.play('error'); });
    on('pty', (m) => { this.party = m.id ? m : null; this.hud.setParty(this.party); });
    on('pinv', (m) => { this.hud.invite(m); this.sound.play('whisper'); });
    on('blocked', m => {
      this.hud.blocked = m.names;
      if (this.hud.wins.friends) this.hud.renderFriends();
    });
    on('friends', (m) => this.hud.setFriends(m.list));
    on('board', (m) => { this.hud.board = m.cats; if (this.hud.wins.coll && this.hud.collTab === 'rank') this.hud.renderColl(); });
    on('freq', (m) => { this.hud.friendRequest(m); this.sound.play('whisper'); });
    on('pm', (m) => { this.hud.pm(m); if (!m.self) this.sound.play('whisper'); });
    on('treq', (m) => { this.hud.tradeRequest(m); this.sound.play('whisper'); });
    on('trade', (m) => this.hud.trade(m));
    on('dlg', (m) => { this.hud.dialog(m); this.sound.play('open'); });
    on('boutique', (m) => { this.hud.boutique(m); this.sound.play('open'); });
    on('shop', (m) => { this.hud.shop(m); this.sound.play('open'); });
    on('quests', (m) => { this.hud.questDialog(m); this.sound.play('open'); });
    on('qp', (m) => this.hud.questProgress(m));
    on('classdone', (m) => { this.hud.classDone(m.cls); });
    on('loot', (m) => {   // erst die Truhe, dann die Karten
      const best = Math.max(0, ...m.items.map((i) => i.r || 0));
      const c = [...this.ents.values()].find((e) => e.k === 'c');
      c?.open(best);
      setTimeout(() => { this.hud.loot(m); this.sound.play('chest'); }, c ? 1300 : 0);
    });
    on('refined', (m) => this.hud.refineResult(m));
    on('event', (m) => this.hud.event(m));
    on('dclear', (m) => setTimeout(() => { if (this.dungeon) this.dungeon.cleared = true; this.hud.dclear(m); this.sound.play('victory'); }, 3000));   // nach der Zeitlupe
    on('pong', (m) => { this.ping = performance.now() - m.ts; this.diag.pings.push([performance.now(), this.ping]); });
    setInterval(() => this.send({ t: 'ping', ts: performance.now() }), 2000);
  }

  onSnap(m) {
    const now = performance.now();
    // Diagnose: kommt vom Server länger als 0,35 s nichts, zählt das als Netz-Hänger
    // (nur wenn das Spiel in der Zeit flüssig weiterlief, sonst lag es am eigenen Rechner)
    const fr = this.diag.fc - (this.diag.snapFc || 0);
    if (this.lastSnapAt && now - this.lastSnapAt > 350 && fr >= 4 && !document.hidden && now - this.diag.visibleAt > 2000) this.diag.net.push(now);
    this.lastSnapAt = now; this.diag.snapFc = this.diag.fc;
    if (m.a) for (const d of m.a) {
      let e = this.ents.get(d.id);
      if (e && e.k === d.k && e.apply && d.k === 'b') { e.apply(d); continue; }
      if (e && e.k === d.k && e.apply && d.k === 'p') {
        e.apply(d);
        if (d.id === this.myId) this.hud.myLook(d.look);
        continue;
      }
      if (e) { e.dispose(); this.ents.delete(d.id); }
      e = d.k === 'b' ? new BearEnt(this, d) : makeEnt(this, d);
      if (!e) continue;
      e.buf.push({ t: now, x: d.x, z: d.z });
      this.ents.set(d.id, e);
      if (d.id === this.myId) {
        this.me = e;
        e.isMe = true;
        e.rx = this.px; e.rz = this.pz;
        this.hud.myLook(d.look);
      }
      // Beute: je seltener, desto lauter (Unikat mit Fanfare und kurzem Beben)
      if (d.k === 'd') {
        const t = e.tier || 0, near = this.me ? Math.hypot(d.x - this.me.rx, d.z - this.me.rz) < 25 : false;
        if (t >= 4 && near) { this.sound.play('jackpot'); this.s3d.shake = Math.max(this.s3d.shake, 0.5); this.fx.flash(d.x, this.heightAt(d.x, d.z) + 1, d.z, '#ffd23a', 6, 0.5); }
        else if (t >= 2 && near) this.sound.play('rare', t >= 3 ? 1 : 0.6);
        else this.sound.play('drop', 0.5);
      }
    }
    if (m.d) for (const id of m.d) {
      const e = this.ents.get(id);
      if (!e) continue;
      if (e === this.me) continue;
      e.dispose();
      this.ents.delete(id);
      if (this.target === e) this.setTarget(null);
      if (this.hover === e) this.setHover(null);
    }
    for (const r of m.e) {
      const e = this.ents.get(r[0]);
      if (!e) continue;
      if (e === this.me) { e.st = r[4]; continue; }
      e.pushPos(r[1], r[2], r[3], r[4], r[5], r[6], now);
    }
    this.lifts.sync(m);
    if (m.w !== undefined && this.world.wege) this.world.wege.val = m.w;
    if (m.v) {
      this.vit = m.v;
      if (this.me) { this.me.hp = m.v[0]; this.me.mhp = m.v[2]; }
      this.hud.vitals(m.v);
    }
  }

  onHit(m) {
    const d = this.ents.get(m.d), s = this.ents.get(m.by || m.s);   // by = der Bär schlägt für seinen Hüter zu
    if (!d) return;
    const mine = m.s === this.myId;
    if (m.m) { this.fx.miss(d); this.sound.play('miss', 0.6); return; }
    if (m.hp !== undefined) { d.hp = m.hp; if (m.mhp) d.mhp = m.mhp; }
    if (m.v === 0) return;
    if (m.ab) { this.fx.text(d, 'Absorbiert', 'missn', { static: true }); }
    this.fx.dmg(d, m.v, m.c, mine, m.dot, { side: m.sd, big: m.b && mine });
    d.hurt();
    if (d.hitFrom && !m.dot) d.hitFrom(s, m.c, mine);
    if (!m.dot) {
      if (s && s.k === 'p' && !m.k && !mine) this.fx.burst(d.rx, (d.ry || 0) + 0.9, d.rz, m.c ? '#ffe066' : '#ffffff', m.c ? 8 : 4, 2.5, 0.4, 0.25);
      // eigene Treffer: kleiner, sauberer Treffereffekt (Funken + kurzer Hieb), kein Bildschirmwackeln
      if (mine && !m.sd) this.fx.impact(d.rx, (d.ry || 0) + Math.min(1.4, d.headY ? d.headY() * 0.4 : 1), d.rz, !!m.c);
      if (m.c && !m.sd) this.fx.stars(d.rx, (d.ry || 0) + 1, d.rz, 5);
      // Treffergeräusch passend zur eigenen Waffe (Fäuste dumpf, Klingen scharf), Fertigkeiten haben eigene Klänge
      if (m.by) { if (!m.sd) this.sound.play('heavy', mine ? 0.35 : 0.15); }
      else if (mine && !m.k) { const w = this.me?.avatar?.wtype; this.sound.play(m.c ? 'crit' : w === 'knuckle' || w === 'fist' ? 'punch' : w === 'greatsword' ? 'heavy' : ['sword', 'club'].includes(w) ? 'slash' : 'hit', 0.85); }
      else if (d === this.me) this.sound.play('hurt', 0.6);
      else if (s && s.k === 'p' && !m.k && this.me && Math.hypot(d.rx - this.me.rx, d.rz - this.me.rz) < 14) this.sound.play('hit', 0.25);
    }
    // Treffer-Stopp: beide Beteiligten frieren für einen Wimpernschlag ein, dadurch wirkt der Schlag schwer
    if (mine && !m.dot && !m.sd && !m.by && d.k === 'm') this.stop(d, m.b ? 150 : m.c ? 80 : this.me.avatar?.wtype === 'greatsword' ? 55 : 32);
    if (d === this.me) this.hud.hurtFlash();
    if (mine && d.k === 'm' && !this.target) this.setTarget(d);
  }

  stop(e, ms) {
    const now = performance.now();
    if (now < (this.stopNext || 0)) ms = Math.min(ms, 25);   // schnelle Skills sollen nicht ruckeln
    this.stopNext = now + ms + 140;
    e.stopUntil = Math.max(e.stopUntil || 0, now + ms);
    if (this.me) this.me.stopUntil = Math.max(this.me.stopUntil || 0, now + ms * 0.8);
  }
  // Zeitlupe für alles außer der eigenen Steuerung (Boss-Tod)
  slowmo(ms, k = 0.25) { this.slow = { until: performance.now() + ms, k }; }

  onAtk(m) {
    const s = this.ents.get(m.s), d = this.ents.get(m.d);
    if (!s) return;
    if (d && s !== this.me) s.f = Math.atan2(d.rx - s.rx, d.rz - s.rz);
    s.play('attack', 380);
    if (s.k === 'b') return;
    // Der Server kann den ersten Schlag schon kurz vor dem Ende des Anlaufwegs bestätigen.
    if (s === this.me && this.intent?.kind === 'attack' && this.intent.e === d) {
      this.intent.strikeUntil = s.action.until;
    }
    if (d && s.avatar?.wtype === 'bow') s.action.aim = d;
    if (m.p && d && s.k === 'p') this.fx.autoShot(s, d, m.p, m.tt || 300);
    else if (m.p && d) this.fx.projectile(s, d, m.p, m.tt || 300);
    else if (d && s.k === 'p' && s !== this.me) setTimeout(() => this.fx.slash(d.rx, (d.ry || 0) + 0.9, d.rz, '#ffffff', 1.3), 120);
    if (m.s === this.myId) this.sound.play(m.p === 'arrow' ? 'bow' : m.p ? 'cast' : 'swing', 0.5);
  }

  onSkill(m) {
    const s = this.ents.get(m.s);
    if (KIT[m.k]) return this.onKit(m, s);
    const def = SKILLS[m.k];
    if (!s || !def) return;
    const d = m.d ? this.ents.get(m.d) : null;
    if (s.castRune) { s.castRune.t = s.castRune.life; s.castRune = null; }
    if (m.s === this.myId) this.hud.castEnd(false);
    const castAnim = def.proj || def.magic || def.type === 'ally' || def.type === 'party';
    s.play(castAnim ? 'cast' : 'attack', 420, moveKey(def.id) ? { kit: { ...def, id: def.id } } : def.proj && def.magic ? 'castp' : castAnim ? 'cast' : 'skill');
    if (s.avatar?.wtype === 'bow') {
      if (d && d !== s) s.action.aim = d;
      else if (def.type === 'ground') s.action.aim = { rx: m.x, rz: m.z };
      else s.action.kind = 'buff';
    }
    if (d && s !== this.me) s.f = Math.atan2(d.rx - s.rx, d.rz - s.rz);
    if (!def.cast) this.fx.shout(s, def.name + '!!', 'skill');
    // Geschosse je Fertigkeit: Kettenblitz als echter Blitz, Heiliges Licht als Strahl vom Himmel, Pfeile mit Leuchtspur
    if (def.proj && d) {
      {
        this.fx.projectile(s, d, def.proj, Math.max(180, Math.hypot(d.rx - s.rx, d.rz - s.rz) / 20 * 1000), () => this.fx.skillHit(def, s, d));
      }
    }
    this.fx.skillFx(def, s, d, m.x, m.z);
    const distance = Math.hypot(s.rx - this.px, s.rz - this.pz);
    this.sound.skill(def.id, m.s === this.myId ? .9 : .42 * Math.max(0, 1 - distance / 21));
  }

  // Weg-Fertigkeit: m.v beschreibt den Ausbau (pathCode), m.b = durch die Eigenart verstärkt
  onKit(m, s) {
    const def = kitDef(m.k, m.v);
    if (!s || !def) return;
    const d = m.d ? this.ents.get(m.d) : null, mine = s === this.me;
    if (s.castRune) { s.castRune.t = s.castRune.life; s.castRune = null; }
    if (mine) { this.hud.castEnd(false); this.hud.kitUsed(def, m.b); }
    if (m.x !== undefined && def.type !== 'self') s.f = Math.atan2(m.x - s.rx, m.z - s.rz);
    s.charging = 0;
    s.play('attack', 420, { kit: def });   // eigene Bewegung je Fertigkeit (client/render/moves.js)
    if (s.avatar?.wtype === 'bow' && m.x !== undefined && def.type !== 'self') s.action.aim = d || { rx: m.x, rz: m.z };
    if (def.cd >= 9 && !def.ult) this.fx.shout(s, def.name + '!', 'skill');
    this.fx.mainVfx(def, s, d, m.x, m.z);   // Geschosse fliegen darin selbst los (magicfx.js)
    if (m.b) this.fx.sparkleUp(s.rx, s.ry || 0, s.rz, def.icon.c, 14, 0.8);
    const distance = Math.hypot(s.rx - this.px, s.rz - this.pz);
    this.sound.main(def, mine ? 0.9 : 0.42 * Math.max(0, 1 - distance / 21));
  }
  myKit(id) { const m = this.data; return m?.build ? kitFor({ cls: m.cls, level: m.lvl, build: m.build }, id) : null; }
  skillDef(id) { return KIT[id] ? this.myKit(id) : SKILLS[id]; }
  // Zustände auf einem Ziel, die für meine Fertigkeiten zählen (vom Server, nur für mich)
  onMark(m) {
    const e = this.ents.get(m.id);
    if (!e) return;
    e.marks ||= {};
    if (m.n) e.marks[m.k] = { n: m.n, until: performance.now() + m.ms }; else delete e.marks[m.k];
  }
  hasState(e, k) {
    if (k === 'schild') return this.vit[4] > 0;
    if (!e || e.dead || e.k !== 'm') return false;
    if (k === 'low') return e.hp < e.mhp * 0.35;
    const x = e.marks?.[k];
    return x && x.until > performance.now() ? x.n : 0;
  }
  onDash(m) {
    const e = this.ents.get(m.id);
    if (!e) return;
    this.fx.dashTrail(e, m.x, m.z, m.ms);
    if (e !== this.me) return;
    this.path = null;
    this.dash = { x0: this.px, z0: this.pz, x: m.x, z: m.z, t: performance.now(), ms: m.ms };
  }

  onFx(m) {
    if (this.world?.wege?.fx(m)) return;
    if (this.fx.buildFx(m)) { if (m.fx === 'path') this.sound.play('levelup', m.id === this.myId ? 1 : 0.4); return; }
    switch (m.fx) {
      case 'boom': this.fx.boom(m); this.prolog?.boomAt(m); this.sound.play('boom'); break;
      case 'goblin': { const e = this.ents.get(m.id); if (e) { this.fx.shout(e, 'Schatzkobold!', 'multi'); this.fx.pillar(e.rx, e.rz, '#ffd23a', 6, 1.2, 1); } this.sound.play('rare'); break; }
      case 'multi': { const e = this.ents.get(m.id); if (e) { this.fx.shout(e, `${m.n}× Mehrfach-Kill! +${m.pct} % EP`, 'multi'); this.fx.ring(e.rx, e.rz, '#ffd23a', 0.5, 3 + m.n * 0.3, 0.5); } this.sound.play(m.n >= 5 ? 'levelup' : 'coin'); break; }
      case 'summon': this.fx.summon(m.x, m.z); break;
      // Begleiter hat etwas eingesammelt: Beute fliegt als Funken zu ihm
      case 'petpick': {
        const e = this.ents.get(m.id), d = this.ents.get(m.d);
        if (d) d.group.visible = false;
        if (e?.pet) { this.fx.orbs(m.x, this.heightAt(m.x, m.z) + 0.4, m.z, e.pet, 5, '#fff3a0'); e.pet.hop(); }
        if (m.id === this.myId) this.sound.play('pickup', 0.35);
        break;
      }
      case 'petnew': { const e = this.ents.get(m.id); if (e) { this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, '#fff3a0', 24, 1); this.fx.ring(e.rx, e.rz, '#fff3a0', 0.4, 2.4, 0.5); } if (m.id === this.myId) this.sound.play('quest'); break; }
      case 'bshield': { const e = this.ents.get(m.id); if (e) { this.fx.bossShield(e, m.on); if (m.on) this.sound.play('warn'); } break; }
      case 'chain': { const a = this.ents.get(m.a), b = this.ents.get(m.b); if (a && b) this.fx.chainBolt(a, b, m.k); break; }
      case 'chest': { const e = this.ents.get(m.id); e?.open(0); break; }
      case 'mana': { const e = this.ents.get(m.id); if (e) this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, '#8fb8ff', 12); break; }
      case 'equip': { const e = this.ents.get(m.id); if (e) this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, '#ffffff', 8, 0.6); if (m.id === this.myId) this.sound.play('equip'); break; }
      case 'refine': { const e = this.ents.get(m.id); if (e) { const c = refineColor(m.u); this.fx.pillar(e.rx, e.rz, c, 5 + m.u * 0.5, 1.1, 0.9 + m.u * 0.05); this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, c, 10 + m.u * 4, 1); } break; }
      case 'mount': { const e = this.ents.get(m.id); if (e) { this.fx.burst(e.rx, (e.ry || 0) + 0.8, e.rz, '#ffffff', 16, 2.5, 0.9, 0.6, 0.6); this.fx.ring(e.rx, e.rz, '#ffffff', 0.5, 2.2, 0.4); } if (m.id === this.myId) this.sound.play(m.on ? 'equip' : 'click'); break; }
      case 'gather': { const n = this.ents.get(m.n); if (n) { this.fx.sparkleUp(n.rx, n.ry || 0, n.rz, '#9dff7a', 16, 0.7); if (m.id === this.myId) { n.picked = performance.now(); this.hud.guide.gathered(n); } } if (m.id === this.myId) this.sound.play('pickup'); break; }
      case 'quest': { const e = this.ents.get(m.id); if (e) { this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, '#ffe066', 22, 1); this.fx.ring(e.rx, e.rz, '#ffe066', 0.5, 2.6, 0.6); } if (m.id === this.myId) this.sound.play('quest'); break; }
      case 'proc': { if (m.k === 'boom') { this.fx.ring(m.x, m.z, '#ffb03a', 0.4, 3.4, 0.35, 0.15); this.fx.burst(m.x, this.heightAt(m.x, m.z) + 0.8, m.z, '#ffcf5a', 16, 5, 0.6, 0.4); } break; }
      case 'leap': { const e = this.ents.get(m.id); if (e) { this.fx.ring(m.x, m.z, '#ff5a3a', 1.2, 0.3, 0.45, 0.12); this.fx.burst(e.rx, (e.ry || 0) + 0.3, e.rz, '#d8c8a8', 10, 3, 0.5, 0.4); } break; }
      case 'rush': { const e = this.ents.get(m.id); if (e) { this.fx.text(e, `Rausch ×${m.n}`, 'shoutn rush', { static: true, life: 0.9, rise: 25 }); this.fx.ring(e.rx, e.rz, '#ff7a3a', 0.4, 1.8, 0.3); } break; }
      case 'potion': case 'heal': { const e = this.ents.get(m.id); if (e) this.fx.sparkleUp(e.rx, e.ry || 0, e.rz, '#ff8fa0', 12); break; }
      default: if (m.x !== undefined) this.fx.groundFx(m.fx, m.x, m.z, m.r, m.w);
    }
  }

  // Eisgrab: ich kann nichts tun, bis die Gruppe mich befreit oder das Eis taut
  freeze(ms) {
    this.iced = true;
    this.icedUntil = performance.now() + ms;
    this.stopAttack();
    this.dash = null; if (this.me) this.me.airY = null;
    this.fx.screenFlash('#c8ecff', 0.4, 600);
    this.hud.note(ms > 5000 ? 'Du steckst im Eis – deine Gruppe muss dich freischlagen!' : 'Du steckst im Eis – gleich taust du auf!', 'warn');
  }

  // ------------------------------------------------------------------ Ziel & Aktionen
  setTarget(e) {
    this.target = e;
    this.hud.setTarget(e);
    if (e && e.k === 'm') this.sound.play('target', 0.3);
  }

  toggleMount() { if (this.isAlive()) this.send({ t: 'mount' }); }

  // Weltuhr (Serverzeit) für Tag, Nacht und Wetter
  serverNow() { return Date.now() + (this.clockOff || 0); }

  isAlive() { return this.me && !this.cinema?.active && !(this.me.st & ST_DEAD) && this.vit[0] > 0; }

  rangeTo(e) {
    const d = this.data?.d;
    const r = d ? d.range : 1.6;
    return r + 0.6 + (e.def?.scale ? 0.45 * e.def.scale : 0.45);
  }

  // Einfacher Klick: nur anvisieren. Das Monster merkt davon nichts, der nächste Zauber kann in Ruhe der erste Treffer sein.
  // Doppelklick, Rechtsklick oder F greifen an.
  clickMob(e) {
    const now = performance.now(), L = this.lastPick;
    this.lastPick = { id: e.id, at: now };
    if (L?.id === e.id && now - L.at < 420) { this.lastPick = null; return this.attack(e); }
    if (this.target === e) { if (!this.attacking) this.attackHint(); return; }
    this.stopAttack();
    this.setTarget(e);
    this.fx.ring(e.rx, e.rz, '#ffe08a', 0.4 * (e.scale || 1), 1.4 * (e.scale || 1), 0.3, 0.08);
    this.attackHint();
  }
  attackHint() {
    const n = +localStorage.getItem('wh-hint-atk') || 0, now = performance.now();
    if (n >= 3 || now < (this.hintAt || 0)) return;
    this.hintAt = now + 20000;
    localStorage.setItem('wh-hint-atk', n + 1);
    this.hud.note('Anvisiert. Doppelklick oder Rechtsklick greift an.', 'info');
  }

  attack(e) {
    if (!e || e.dead || !this.isAlive()) return;
    // Rückmeldung bei jedem Klick: Monster blitzt auf, roter Ring, Klick-Ton
    e.flashUntil = performance.now() + 180;
    this.fx.ring(e.rx, e.rz, '#ff5a4a', 0.4 * (e.scale || 1), 1.6 * (e.scale || 1), 0.3, 0.1);
    if (this.target === e) this.sound.play('target', 0.3);
    this.setTarget(e);
    this.intent = { kind: 'attack', e };
    this.send({ t: 'atk', id: e.id });
    this.attacking = true;
    if (this.data && this.me && (this.me.st & ST_SIT)) this.send({ t: 'sit', v: 0 });
  }

  // Laufen beendet den Angriff (sonst haut die Figur weiter, sobald sie wieder in Reichweite ist)
  stopAttack() {
    // Auch ein kurzer Schritt nach dem Sieg beendet die verzögerte Zielsuche.
    if (this.target?.k === 'm' && this.target.dead) this.setTarget(null);
    if (this.intent && (this.intent.kind === 'attack' || this.intent.kind === 'skill')) this.intent = null;
    if (this.attacking) { this.send({ t: 'atk', id: 0 }); this.attacking = false; }
  }

  // Kurz vor Ablauf gedrückt? Dann merken und auslösen, sobald es geht.
  queueSkill(id, wait) { this.queued = { id, at: performance.now() + wait, until: performance.now() + wait + 400 }; }
  runQueue() {
    const q = this.queued, now = performance.now();
    if (!q || now < q.at) return;
    this.queued = null;
    if (now < q.until && this.isAlive()) this.useSkill(q.id);
  }
  useKit(id, def) {
    const t = this.target, R = kitReach(def, this.data.d.range);
    if (def.type === 'self') return this.send({ t: 'skill', k: id, id: def.wardOne && (t?.k === 'p' || t?.k === 'b') && !t.dead ? t.id : undefined });
    let e = t?.k === 'm' && !t.dead ? t : this.nearestMob(Math.max(12, R));
    const away = e ? Math.hypot(e.rx - this.px, e.rz - this.pz) - 0.45 * (e.def?.scale || 1) : 99;
    if (def.type === 'burst' || (def.type === 'aoeSelf' && (!e || def.waves > 4 || def.noTarget || away <= R || this.data.d.range > 5))) return this.send({ t: 'skill', k: id, id: e?.id });
    if (!e) {
      if (def.noTarget) return this.send({ t: 'skill', k: id });
      return this.hud.err('Kein Ziel in der Nähe');
    }
    if (e !== t) this.setTarget(e);
    this.intent = { kind: 'skill', k: id, e, range: Math.max(1.6, R) + (def.type === 'melee' ? 0.6 : 0.3) + 0.45 * (e.def?.scale || 1) };
  }
  // Nach einer Fertigkeit schlagen Nahkämpfer und Schützen von selbst weiter. Magier und Priester nur, wenn sie schon angegriffen haben.
  afterSkill(e, cast) {
    if (e?.k !== 'm') { this.intent = null; return; }
    if (!this.attacking && CLASSES[this.data.cls]?.auto) { this.intent = null; return; }
    this.intent = { kind: 'attack', e, strikeUntil: performance.now() + (cast ? cast * 1000 + 350 : 0) };   // erst zu Ende zaubern, dann näher heran
    this.send({ t: 'atk', id: e.id });
    this.attacking = true;
  }

  useSkill(id) {
    const def = this.skillDef(id);
    if (!def || !this.isAlive() || !this.data) return;
    if ((this.data.skills[id] | 0) < 1) return this.hud.err('Fertigkeit noch nicht gelernt');
    if (this.leben?.k === id && this.leben.n && this.leben.until > performance.now()) return this.send({ t: 'skill', k: id });   // zweiter Druck: geben
    const now = performance.now(), wait = Math.max(this.cds[id] || 0, this.gcdUntil || 0) - now;
    if (wait > 550) return this.hud.err('Noch nicht bereit');
    if (wait > 0 || this.me.castRune) return this.queueSkill(id, Math.max(wait, this.me.castRune ? 60 : 0) + 20);
    if (KIT[id]) return this.useKit(id, def);
    const t = this.target;
    if (def.type === 'melee' || def.type === 'target') {
      const e = t && t.k === 'm' && !t.dead ? t : this.nearestMob(12);
      if (!e) return this.hud.err('Kein Ziel ausgewählt');
      if (e !== t) this.setTarget(e);
      const range = def.type === 'melee' ? this.rangeTo(e) : def.range + 0.6 + 0.45 * (e.def.scale || 1);
      this.intent = { kind: 'skill', k: id, e, range };
      return;
    }
    if (def.type === 'ally') {
      let e = t && (t.k === 'p' || (t.k === 'b' && !def.dead)) ? t : this.me;
      if (def.dead && (!t || t.k !== 'p' || !t.dead)) return this.hud.err('Wähle einen gefallenen Verbündeten');
      this.intent = { kind: 'skill', k: id, e, range: def.range };
      return;
    }
    if (def.type === 'ground') {
      let x, z;
      if (t && t.k === 'm' && !t.dead) { x = t.rx; z = t.rz; }
      else { const g = this.s3d.groundAt(this.mouse.x, this.mouse.y, this.heightAt.bind(this), this.map); x = g.x; z = g.z; }
      this.intent = { kind: 'skill', k: id, x, z, range: def.range };
      return;
    }
    this.send({ t: 'skill', k: id });
  }

  useHotbar(i) {
    const h = this.data?.hotbar?.[i];
    if (!h) return;
    this.hud.flashSlot(i);
    if (h.s) this.useSkill(h.s);
    else if (h.i) this.useItemId(h.i);
  }
  useItemId(id) {
    const def = ITEMS[id];
    if (!def) return;
    if ((this.cds.potion || 0) > performance.now() && def.use && (def.use.hp || def.use.mp)) return this.hud.err('Noch nicht bereit');
    this.send({ t: 'use', id });
    if (def.use?.hp || def.use?.mp) this.sound.play('potion');
  }

  nearestMob(r) {
    let best = null, bd = r;
    for (const e of this.ents.values()) {
      if (e.k !== 'm' || e.dead) continue;
      const d = Math.hypot(e.rx - this.px, e.rz - this.pz);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  tabTarget() {
    const list = [...this.ents.values()].filter((e) => e.k === 'm' && !e.dead && Math.hypot(e.rx - this.px, e.rz - this.pz) < 18)
      .sort((a, b) => Math.hypot(a.rx - this.px, a.rz - this.pz) - Math.hypot(b.rx - this.px, b.rz - this.pz));
    if (!list.length) return;
    const i = list.indexOf(this.target);
    this.setTarget(list[(i + 1) % list.length]);
  }
  pickupNearest() {
    let best = null, bd = 6;
    for (const e of this.ents.values()) {
      if (e.k !== 'd') continue;
      const d = Math.hypot(e.rx - this.px, e.rz - this.pz);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) this.intent = { kind: 'pick', e: best };
  }
  toggleSit() {
    if (!this.me || !this.isAlive()) return;
    const sitting = (this.me.st & ST_SIT) !== 0;
    this.path = null;
    this.intent = null;
    this.send({ t: 'sit', v: sitting ? 0 : 1 });
  }

  walkTo(x, z) {
    const p = findPath(this.map, this.px, this.pz, x, z, 6000);
    if (p && p.length) { this.path = p; return true; }
    this.path = null;
    return false;
  }

  // ------------------------------------------------------------------ Eingabe
  pick(mx, my) {
    return pickEntity(this.s3d.camera, this.ents.values(), this.me, mx, my);
  }

  setHover(e) {
    if (this.hover === e) return;
    this.hover = e;
    this.s3d.canvas.dataset.over = e?.k || '';
  }

  bindInput() {
    const cv = this.s3d.canvas;
    cv.addEventListener('mouseenter', (e) => {
      this.mouse.overWorld = true;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    });
    cv.addEventListener('mouseleave', () => { this.mouse.overWorld = false; this.setHover(null); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('mousedown', (e) => {
      this.sound.unlock();
      this.hud.closeCtx();
      if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
      if (e.button === 2 || e.button === 1) { this.mouse.rdown = true; this.mouse.rdrag = 0; this.mouse.rx = e.clientX; this.mouse.ry = e.clientY; return; }
      if (e.button !== 0 || !this.map || !this.isAlive()) return;
      this.mouse.ldown = true;
      this.hold = { at: performance.now(), x: e.clientX, y: e.clientY, free: !this.clickAt(e.clientX, e.clientY, e.shiftKey) };
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.mouse.ldown = false; this.hold = null; }
      if ((e.button === 2 || e.button === 1) && this.mouse.rdown) {
        this.mouse.rdown = false;
        if (this.mouse.rdrag >= 6) this.s3d.canvas.style.cursor = '';
        if (this.mouse.rdrag < 6 && e.button === 1) this.s3d.resetView();   // Mittelklick: Blick nach Norden
        else if (this.mouse.rdrag < 6 && e.target === cv) {
          const hit = this.pick(e.clientX, e.clientY);
          if (hit && hit.k === 'p') this.hud.ctxMenu(hit, e.clientX, e.clientY);
          else if (hit && hit.k === 'm') this.attack(hit);
        }
      }
    });
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (this.hold && !(e.buttons & 1)) { this.mouse.ldown = false; this.hold = null; }   // außerhalb des Fensters losgelassen
      if (this.mouse.rdown) {
        const dx = e.clientX - this.mouse.rx, dy = e.clientY - this.mouse.ry;
        this.mouse.rdrag += Math.abs(dx) + Math.abs(dy);
        this.mouse.rx = e.clientX; this.mouse.ry = e.clientY;
        // erst ab ein paar Pixeln drehen, damit ein normaler Rechtsklick (Menü, Angriff) ein Klick bleibt
        if (this.mouse.rdrag > 6) { this.s3d.rotate(dx, dy); this.s3d.canvas.style.cursor = 'grabbing'; }
      }
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.s3d.zoom(e.deltaY > 0 ? 1.1 : 0.9);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      const inSettings = e.target?.closest?.('.settings-window, .settings-open');
      if (inSettings && (k.startsWith('arrow') || [' ', 'enter', 'tab', 'home', 'end', 'pageup', 'pagedown'].includes(k))) return;
      if (!inSettings && e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (e.key === SETTINGS_KEY) {
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        if (!e.repeat) this.hud.toggle('settings');
        return;
      }
      this.sound.unlock();
      this.keys[k] = true;
      // Auch ein kurzes Antippen zwischen zwei Bildern stoppt den automatischen Lauf.
      if (this.path && ['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
        this.path = null;
        this.intent = null;
        this.stopAttack();
      }
      if (k === 'enter') { e.preventDefault(); this.hud.focusChat(); return; }
      if (k === '/') { e.preventDefault(); this.hud.focusChat('/'); return; }
      if (/^[0-9]$/.test(k)) { this.useHotbar(k === '0' ? 9 : Number(k) - 1); return; }
      if (k === 'tab') { e.preventDefault(); this.tabTarget(); return; }
      if (k === ' ') { e.preventDefault(); this.pickupNearest(); return; }
      if (k === 'u') {
        if (!e.repeat) {
          this.hud.note(this.sound.toggleMusic() ? 'Musik und Umgebung an' : 'Musik und Umgebung aus');
          this.hud.syncSettings();
        }
        return;
      }
      if (k === 'x') { this.toggleSit(); return; }
      if (k === 'r') { this.toggleMount(); return; }
      if (k === 'escape') { if (!this.hud.closeTop()) { this.stopAttack(); this.setTarget(null); this.intent = null; this.path = null; } return; }
      if (k === 'f' && this.target && this.target.k === 'm') { this.attack(this.target); return; }
      if (k === '+' || k === 'pageup') { this.s3d.zoom(0.88); return; }
      if (k === '-' || k === 'pagedown') { this.s3d.zoom(1.14); return; }
      if (this.hud.hotkey(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.rdown = this.mouse.ldown = false; this.hold = null; });
  }

  // Heiler dürfen Bären anwählen, für alle anderen geht der Klick durch sie hindurch
  mayHeal() { return ['priester', 'magier'].includes(this.data?.cls); }
  // Meldet true, wenn der Klick jemandem oder etwas galt, sonst war es ein Laufbefehl
  clickAt(mx, my, shift) {
    const hit = this.pick(mx, my);
    if (hit) {
      if (hit.k === 'm') { this.clickMob(hit); return true; }
      if (hit.k === 'n' || hit.k === 'c') { this.setTarget(hit.k === 'n' ? hit : null); this.intent = { kind: 'npc', e: hit }; return true; }
      if (hit.k === 'd') { this.intent = { kind: 'pick', e: hit }; return true; }
      if (hit.k === 'p' || (hit.k === 'b' && this.mayHeal())) { this.setTarget(hit); return true; }   // ein fremder Bär steht sonst nur im Weg
    }
    const g = this.s3d.groundAt(mx, my, this.heightAt.bind(this), this.map);
    this.stopAttack();
    this.intent = null;
    if (this.me && (this.me.st & ST_SIT)) this.send({ t: 'sit', v: 0 });
    if (this.walkTo(g.x, g.z)) this.fx.ring(g.x, g.z, '#ffffff', 0.9, 0.2, 0.35, 0.1);
  }

  // Linke Maustaste gehalten: Die Figur läuft ständig zum Mauszeiger. Gibt eine Richtung zurück, wenn sie nur an
  // einem Hindernis entlanggleiten kann, sonst wird der Weg in this.path gesetzt.
  followMouse() {
    const H = this.hold, now = performance.now(), m = this.mouse;
    if (!H || now - H.at < 170) return null;
    // Auf Monster, Figur oder Beute gedrückt: erst folgen, wenn die Maus deutlich weggezogen wird
    if (!H.free && Math.hypot(m.x - H.x, m.y - H.y) < 40) return null;
    H.free = true;
    // Fertigkeiten und Aufheben gehen vor, danach läuft die Figur von selbst weiter
    if ((this.me.st & ST_CAST) || now < (this.castGuard || 0) || this.intent?.kind === 'skill' || this.intent?.kind === 'pick') return null;
    let { x, z } = this.s3d.groundAt(m.x, m.y, this.heightAt.bind(this), this.map);
    const ray = this.s3d.raycaster.ray.direction;
    if (ray.y > -0.05) { const l = Math.hypot(ray.x, ray.z) || 1; x = this.px + ray.x / l * 20; z = this.pz + ray.z / l * 20; }   // Zeiger am Himmel
    const dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz);
    this.stopAttack();
    this.intent = null;
    if (this.me.st & ST_SIT) this.send({ t: 'sit', v: 0 });
    H.rest = d < (H.rest ? 1 : 0.4);   // steht schon unter dem Zeiger: erst wieder los, wenn er deutlich weiter weg ist
    if (H.rest) { this.path = null; return null; }
    if (this.map.walkable(x, z) && this.map.los(this.px, this.pz, x, z)) { this.path = [[x, z]]; H.next = 0; return null; }
    if (now >= (H.next || 0)) {   // kurzer Umweg um ein Hindernis, sonst daran entlang
      H.next = now + 150;
      const p = findPath(this.map, this.px, this.pz, x, z, 1500);
      let len = 0, ax = this.px, az = this.pz;
      for (const [bx, bz] of p || []) { len += Math.hypot(bx - ax, bz - az); ax = bx; az = bz; }
      H.slide = !(len > 0.3 && len < d * 1.6 + 5);
      this.path = H.slide ? null : p;
    }
    if (!H.slide) return null;
    this.path = null;
    return [dx / d, dz / d];
  }

  // ------------------------------------------------------------------ Bewegung des eigenen Charakters
  stepMe(dt) {
    if (!this.me || !this.map) return;
    if(this.drift) {
      const d=this.drift;
      d.t=Math.max(0,d.t-dt);
      this.me.airY=this.heightAt(this.px,this.pz)+(d.fall?12*d.t*d.t:4*Math.sin(Math.PI*d.t));
      if(!d.t) { this.drift=null; this.me.airY=null; }
    }
    this.runQueue();
    if (this.iced && performance.now() < this.icedUntil && this.isAlive()) { this.path = null; this.intent = null; this.me.moving = false; return false; }   // im Eisgrab
    if (this.dash) {   // Sprung einer Fertigkeit: der Server hat das Ziel schon festgelegt
      const D = this.dash, k = Math.min(1, (performance.now() - D.t) / D.ms), e = 1 - (1 - k) * (1 - k);
      this.px = D.x0 + (D.x - D.x0) * e; this.pz = D.z0 + (D.z - D.z0) * e;
      this.me.rx = this.px; this.me.rz = this.pz; this.me.airY = this.heightAt(this.px, this.pz) + (this.me.action?.kind?.kit ? 0 : Math.sin(k * Math.PI) * 0.7);   // Nahkampf-Bewegungen springen selbst
      if (k >= 1) { this.dash = null; this.me.airY = null; this.lastSent = ''; }
      return false;
    }
    let moving = false;
    const alive = this.isAlive();
    const spd = (this.data?.d?.speed || PLAYER_SPEED) * (this.data?.d?.slow ? 0.6 : 1);
    // WASD relativ zur Kamera
    let ix = 0, iz = 0;
    if (this.keys['w'] || this.keys['arrowup']) iz -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) iz += 1;
    if (this.keys['a'] || this.keys['arrowleft']) ix -= 1;
    if (this.keys['d'] || this.keys['arrowright']) ix += 1;
    const casting = (this.me.st & ST_CAST) !== 0;
    if (alive && (ix || iz)) {
      this.path = null;
      this.stopAttack();
      this.intent = null;
      const yaw = this.s3d.yaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);   // vorwärts (vom Spieler weg)
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      let dx = fx * -iz + rx * ix, dz = fz * -iz + rz * ix;
      const l = Math.hypot(dx, dz);
      dx /= l; dz /= l;
      if(this.map.sky && performance.now()>(this.fellAt||0)+450) {
        const x=this.px+dx*spd*dt,z=this.pz+dz*spd*dt;
        if(this.map.voidAt(x,z)) {
          this.fellAt=performance.now();
          this.send({t:'mv',x:this.px,z:this.pz,m:0,f:this.me.f});
          this.send({t:'fall',x,z});
          return;
        }
      }
      [this.px, this.pz] = moveWithCollision(this.map, this.px, this.pz, dx * spd * dt, dz * spd * dt);
      this.me.f = Math.atan2(dx, dz);
      moving = true;
      if (this.me.st & ST_SIT) this.send({ t: 'sit', v: 0 });
    }
    else if (alive) {
      const dir = this.followMouse();
      if (dir) {
        const [x, z] = moveWithCollision(this.map, this.px, this.pz, dir[0] * spd * dt, dir[1] * spd * dt);
        moving = Math.hypot(x - this.px, z - this.pz) > spd * dt * 0.15;   // frontal vor der Wand: stehen bleiben
        this.px = x; this.pz = z;
        this.me.f = Math.atan2(dir[0], dir[1]);
      }
    }
    // Absichten (angreifen, ansprechen, aufheben, Fertigkeit)
    const I = this.intent;
    if (alive && I && !moving) {
      if (I.e && (!this.ents.has(I.e.id) || (I.e.k === 'm' && I.e.dead))) { this.intent = null; }
      else {
        const tx = I.e ? I.e.rx : I.x, tz = I.e ? I.e.rz : I.z;
        const d = Math.hypot(tx - this.px, tz - this.pz);
        let need = 2;
        if (I.kind === 'attack') need = this.rangeTo(I.e);
        else if (I.kind === 'npc') need = I.e?.k === 'c' ? 3.4 : 4.5;
        else if (I.kind === 'pick') need = PICKUP_RANGE - 0.2;
        else if (I.kind === 'skill') need = Math.max(1.2, I.range - 0.3);
        // Nur den automatischen Anlauf für den bestätigten Schlag beenden.
        // Ein neuer Laufbefehl löscht diese Absicht sofort.
        if (d > need && performance.now() >= (I.strikeUntil || 0)) {
          if (!this.path || !this.pathGoal || Math.hypot(this.pathGoal[0] - tx, this.pathGoal[1] - tz) > 1.2) {
            this.walkTo(tx, tz);
            this.pathGoal = [tx, tz];
          }
        } else {
          this.path = null;
          if (I.e && I.e !== this.me) this.me.f = Math.atan2(tx - this.px, tz - this.pz);
          if (I.kind === 'npc') {
            const npc = I.e || [...this.ents.values()].find(e => e.npc === I.npc && Math.hypot(e.rx-tx, e.rz-tz) < .5);
            if (npc) {
              if (I.npc) this.setTarget(npc);
              this.me.f = Math.atan2(tx - this.px, tz - this.pz);
              this.send({ t: 'npc', id: npc.id });
            }
            this.intent = null;
          }
          else if (I.kind === 'pick') { this.send({ t: 'pick', id: I.e.id }); this.intent = null; }
          else if (I.kind === 'skill') {
            if (!casting && performance.now() > Math.max(this.gcdUntil, this.cds[I.k] || 0)) {
              const def = this.skillDef(I.k);
              if (!def) { this.intent = null; return false; }
              const msg = { t: 'skill', k: I.k };
              if (I.e) msg.id = I.e.id;
              if (def.type === 'ground') { msg.x = I.x; msg.z = I.z; }
              // Erst den Standort melden: eine verspätete Laufmeldung würde den Zauber gleich wieder abbrechen.
              this.send({ t: 'mv', x: this.px, z: this.pz, m: 0, f: this.me.f });
              this.send(msg);
              this.gcdUntil = performance.now() + 450;
              this.afterSkill(I.e, def.cast);
            }
          }
        }
      }
    }
    // Pfad abgehen
    if (alive && this.path && !moving && !casting) {
      let budget = spd * dt;
      while (budget > 0 && this.path.length) {
        const [tx, tz] = this.path[0];
        const dx = tx - this.px, dz = tz - this.pz;
        const d = Math.hypot(dx, dz);
        if (d <= budget) { this.px = tx; this.pz = tz; budget -= d; this.path.shift(); }
        else { this.px += (dx / d) * budget; this.pz += (dz / d) * budget; this.me.f = Math.atan2(dx, dz); budget = 0; }
        moving = true;
      }
      if (!this.path.length) this.path = null;
    }
    const distance = alive && moving ? Math.hypot(this.px - this.me.rx, this.pz - this.me.rz) : 0;
    this.me.moving = moving;
    this.me.rx = this.px; this.me.rz = this.pz;
    // ans Server melden
    const now = performance.now();
    if (now - this.lastSend > 100) {
      const key = `${this.px.toFixed(2)},${this.pz.toFixed(2)},${moving ? 1 : 0}`;
      if (key !== this.lastSent || now - this.lastSend > 1000) {
        // Beim Runden nie auf die andere Seite einer Mauerkante wechseln.
        const x = Math.round(this.px * 100) / 100, z = Math.round(this.pz * 100) / 100;
        const pos = this.map.walkable(x, z) ? { x, z } : { x: this.px, z: this.pz };
        this.send({ t: 'mv', ...pos, f: Math.round(this.me.f * 100) / 100, m: moving ? 1 : 0 });
        this.lastSent = key;
        this.lastSend = now;
      }
    }
    return distance > 0 && distance <= 2;
  }

  // ------------------------------------------------------------------ Zonen
  checkZone() {
    if (!this.map || this.map.isDungeon || this.map.sky) return;
    const z = zoneAt(this.px, this.pz);
    if (z !== this.zoneKey) {
      const first = this.zoneKey === null;
      this.zoneKey = z;
      this.sound.music(z);
      const n = ZONE_NAMES[z] || [z, ''];
      this.hud.zone(n[0], n[1], first);
      this.hud.setZoneName(n[0], n[1]);
    }
  }

  // ------------------------------------------------------------------ Hauptschleife
  // Ein Fehler in einem Teil (Wetter, Raum, Anzeige …) darf nie das ganze Bild anhalten
  part(name, fn) {
    try { fn(); } catch (e) {
      const F = this.broken ||= {};
      if (!F[name]) { F[name] = 1; console.error('Bildfehler in ' + name, e); }
    }
  }
  loop() {
    requestAnimationFrame(this.loop);
    const tnow = performance.now();
    const dt = Math.min(0.1, (tnow - this.lastT) / 1000);
    // Diagnose: ein Bild, das länger als 0,25 s braucht, ist ein Hänger im eigenen Rechner
    if (tnow - this.lastT > 250 && !document.hidden && tnow - this.diag.visibleAt > 2000) this.diag.frame.push(tnow);
    this.lastT = tnow;
    this.diag.fc = (this.diag.fc || 0) + 1;
    this.t += dt;
    const now = performance.now();
    if (this.map) {
      const moved = this.stepMe(dt);
      this.checkZone();
      const rt = now - INTERP_MS, wdt = this.slow && now < this.slow.until ? dt * this.slow.k : dt;
      for (const e of this.ents.values()) {
        if (e !== this.me && e.buf.length) e.interp(rt);
        this.part('Figur ' + (e.def?.id || e.k), () => e.update(now < (e.stopUntil || 0) ? wdt * 0.04 : wdt, now));
      }
      if (moved && this.me.footfall) {
        this.sound.footstep(this.me.mountId, this.map.isDungeon ? this.map.theme : this.zoneKey, this.px, this.pz);
      }
      const f = this.me || { rx: this.px, rz: this.pz };
      this.s3d.update(dt, { x: f.rx, y: f.airY ?? this.heightAt(f.rx, f.rz), z: f.rz });
      // Für Vorschau und Klick dieselbe Kameraposition verwenden, auch während des Zoomens.
      this.s3d.camera.updateMatrixWorld();
      if (this.mouse.overWorld && !this.mouse.rdown) this.setHover(this.pick(this.mouse.x, this.mouse.y));
      const at = { x: f.rx, y: f.airY ?? this.heightAt(f.rx, f.rz), z: f.rz };
      this.part('Prolog', () => this.prolog?.update(dt, this.t, at));
      this.part('Dungeon', () => this.world.wege?.update(dt, this.t, at));
      this.part('Welt', () => this.world.update(dt, this.t, at));
      this.part('Wetter', () => this.ambient?.update(dt, this.t, at));
      this.part('Effekte', () => this.fx.update(wdt));
      this.part('Raum', () => this.arena.update(dt, now));
      this.part('Ziel', () => this.marker.update(dt, this.target, this.hover));
      this.part('Oberfläche', () => this.hud.frame(dt, now));
      this.part('Namen', () => this.updateLabels());
      this.s3d.render();
    }
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT > 1) {
      const fps = this.frames / this.fpsT;
      const cut = performance.now() - 60000, D = this.diag;
      D.net = D.net.filter((t) => t > cut); D.frame = D.frame.filter((t) => t > cut); D.pings = D.pings.filter((p) => p[0] > cut);
      const maxPing = D.pings.reduce((a, p) => Math.max(a, p[1]), 0);
      this.hud.fps(Math.round(fps), this.ping, this.s3d.q, { net: D.net.length, frame: D.frame.length, maxPing });
      this.autoQuality(fps);
      this.frames = 0; this.fpsT = 0;
    }
  }

  // Automatische Grafikstufe in den ersten Minuten: ruckelt es, wird sie gesenkt; läuft es locker, angehoben.
  // Sobald man selbst eine Stufe wählt (Klick auf die FPS-Anzeige), bleibt die eigene Wahl.
  autoQuality(fps) {
    if (!this.world || localStorage.getItem('wh-gfx-manual') || document.hidden) return;
    this.aq ||= { t0: performance.now(), win: [] };
    const age = (performance.now() - this.aq.t0) / 1000;
    if (age < 4 || age > 180) return;
    this.aq.win.push(fps);
    if (this.aq.win.length < 4) return;
    const avg = this.aq.win.reduce((a, b) => a + b, 0) / this.aq.win.length;
    this.aq.win = [];
    const order = ['niedrig', 'mittel', 'hoch'], i = order.indexOf(this.s3d.q);
    let next = null;
    if (avg < 32 && i > 0) next = order[i - 1];
    else if (avg > 57 && i < 2 && !this.aq.downed) next = order[i + 1];
    if (!next) return;
    if (order.indexOf(next) < i) this.aq.downed = true;
    this.s3d.setQuality(next);
    localStorage.setItem('wh-gfx', next);
  }

  cycleQuality() {
    const order = ['hoch', 'mittel', 'niedrig'];
    this.chooseQuality(order[(order.indexOf(this.s3d.q) + 1) % order.length]);
  }

  chooseQuality(q) {
    if (q === 'auto') {
      localStorage.removeItem('wh-gfx-manual');
      this.aq = null;
    } else {
      this.s3d.setQuality(q);
      localStorage.setItem('wh-gfx', q);
      localStorage.setItem('wh-gfx-manual', '1');
    }
    this.hud.fps(0, this.ping, this.s3d.q);
    this.hud.syncSettings();
  }

  updateLabels() {
    const cam = this.s3d.camera;
    const myLvl = this.data?.lvl || 1;
    for (const e of this.ents.values()) {
      if (!e.label) continue;
      const far = Math.hypot(e.rx - this.px, e.rz - this.pz) > 40;
      const s = far ? null : toScreen(cam, e.rx, (e.ry || 0) + e.headY(), e.rz);
      if (!s || (e.k === 'm' && e.dead && e.deadT > 0.5)) { e.label.show(false); if (e.bubble) e.bubble.show(false); continue; }
      e.label.show(true);
      e.label.place(s[0], s[1]);
      const sel = this.target === e, hov = this.hover === e;
      const objective = this.hud.guide.goal?.entity === e;
      let html = '';
      if (e.k === 'm') {
        const col = mobColor(myLvl, e.lvl);
        const special = e.champ || e.def.rare;
        const show = objective || sel || hov || e.hp < e.mhp || e.def.boss || e.def.elite || special;
        const hpPct = Math.max(0, Math.min(100, (e.hp / e.mhp) * 100));
        const ncol = e.def.skull ? '#ff8a7a' : e.def.rare ? '#ffd23a' : e.champ ? CHAMPS[e.champ].color : col;
        html = `<b style="color:${ncol}">${e.def.boss ? '★ ' : e.def.skull ? '💀 ' : e.def.rare ? '👑 ' : e.champ ? '⚡ ' : e.def.elite ? '◆ ' : ''}${e.name}</b> <small>Lv${e.lvl}</small>` + (show ? `<i class="hp"><i style="width:${hpPct.toFixed(1)}%"></i></i>` : '');
        // eigene Zustände auf dem Monster als kleine farbige Punkte mit Stapelzahl
        if (e.marks && !e.dead) {
          const t = performance.now(), on = Object.entries(e.marks).filter(([k, x]) => x.until > t && STATES[k]);
          if (on.length) html += `<span class="mk">${on.map(([k, x]) => `<u style="--c:${STATES[k].c}">${x.n > 1 ? x.n : ''}</u>`).join('')}</span>`;
        }
        e.label.el.className = 'wl name mob' + (hov ? ' hovered' : '') + (objective ? ' objective' : '') + (sel ? ' sel' : '') + (show ? '' : ' faint');
      } else if (e.k === 'p') {
        const party = this.party && this.party.m.some((m) => m.id === e.id);
        const hpPct = Math.max(0, Math.min(100, (e.hp / e.mhp) * 100));
        const cls = e.cls && e.cls !== 'vagabund' ? CLS_ICON[e.cls] || '' : '';
        html = (e.title ? `<small class="ttl ptitle">&lt;${e.title}&gt;</small>` : '') + `<b>${cls}${e.name}</b> <small>Lv${e.lvl}${e.par ? ` ✦${e.par}` : ''}</small>` + (e !== this.me && (party || sel) ? `<i class="hp ally"><i style="width:${hpPct.toFixed(1)}%"></i></i>` : '');
        e.label.el.className = 'wl name pl' + (e === this.me ? ' me' : '') + (party ? ' party' : '') + (sel ? ' sel' : '');
      } else if (e.k === 'b') {
        const mineB = e.own === this.myId, party = mineB || this.party?.m.some((m) => m.id === e.own);
        html = `<b>${e.name}</b> <small>${mineB ? '' : `Bär von ${e.von}`}${e.dead ? ' ruht sich aus' : ''}</small>` + (party || sel ? `<i class="hp ally"><i style="width:${Math.max(0, Math.min(100, e.hp / e.mhp * 100)).toFixed(1)}%"></i></i>` : '');
        e.label.el.className = 'wl name pl bear' + (party ? ' party' : '') + (sel ? ' sel' : '');
      } else if (e.k === 'n') {
        if (e.def.kind === 'gather') {
          // Sammelstellen nur zeigen, wenn ein Auftrag sie braucht oder die Maus drauf ist
          const want = this.hud.gatherActive?.has(e.def.gather);
          if (!want && !hov) { e.label.show(false); continue; }
          html = `<b>${want ? '✦ ' : ''}${e.name}</b>`;
          e.label.el.className = 'wl name npc gather' + (want ? ' want' : '') + (hov ? ' sel' : '');
          e.label.setHTML(html);
          continue;
        }
        const mark = this.hud.npcMarks?.[e.npc];
        html = (mark ? QMARK[mark] : '') + `<small class="ttl">&lt;${e.title}&gt;</small><b>${e.name}</b>`;
        if (mark && !e.label.el.onclick) e.label.el.onclick = () => {
          this.stopAttack();
          this.setTarget(e);
          this.intent = { kind: 'npc', e };
        };
        // Aus der Nähe groß, in der Ferne kleiner und blasser
        if (mark) { const near = Math.max(0, Math.min(1, (34 - Math.hypot(e.rx - this.px, e.rz - this.pz)) / 24)); e.label.el.style.setProperty('--q', (0.5 + near * 0.5).toFixed(2)); }
        e.label.el.className = 'wl name npc' + (mark ? ' has-quest' : '') + (sel || hov ? ' sel' : '');
      } else if (e.k === 'd') {
        const item = ITEMS[e.item];
        if (item?.cls && this.data && (e.fitClass !== this.data.cls || e.fitLevel !== this.data.lvl)) {
          e.fitClass = this.data.cls;
          e.fitLevel = this.data.lvl;
          const fit = this.hud.itemFit(item);
          e.label.setHTML(`${item.name} <strong class="drop-fit ${fit.status}">${fit.symbol} ${fit.names}</strong>`);
        }
        e.label.el.className = 'wl drop r' + e.r + (objective ? ' objective' : '') + (e.isSet ? ' set' : '') + (hov ? ' sel' : '');
        if (e.bubble) e.bubble.show(false);
        continue;
      } else { continue; }
      e.label.setHTML(html);
      if (e.bubble) {
        if (now() > e.bubbleUntil) { e.bubble.remove(); e.bubble = null; }
        else { e.bubble.show(true); e.bubble.place(s[0], s[1] - 30); }
      }
    }
  }
}

const now = () => performance.now();
// Auftragszeichen: goldenes Ausrufezeichen, grünes Fragezeichen zum Abgeben. Ruhig, ohne Hüpfen und Blinken.
const glyph = (cls, d, dot) => `<svg class="qmark ${cls}" viewBox="0 0 40 48"><g stroke-linejoin="round" stroke-linecap="round"><path class="o" d="${d}"/><circle class="o" cx="20" cy="${dot}" r="4.6"/><path class="f" d="${d}"/><circle class="f" cx="20" cy="${dot}" r="4.6"/></g></svg>`;
const QMARK = { '!': glyph('new', 'M13.5 7Q20 2.500 26.500 7L23.200 28Q20 30.500 16.800 28Z', 39.5), '?': glyph('turnin', 'M10 14.500Q10.500 4.500 20.500 4.500Q31 5 31 14Q31 19.500 26 22.800Q23.300 24.800 23.200 29H16.800Q16.500 22.500 20.500 19Q24 16.500 24 14Q23.700 11.200 20.500 11.200Q17.200 11.400 17 14.500Z', 39.5) };
const CLS_ICON = { krieger: '🛡 ', faust: '✊ ', magier: '✦ ', waldlaeufer: '➶ ', priester: '✚ ' };

function mobColor(pl, ml) {
  const d = ml - pl;
  if (d >= 5) return '#ff4d4d';
  if (d >= 3) return '#ff9a3a';
  if (d >= -2) return '#ffffff';
  if (d >= -6) return '#8fff8a';
  return '#b0b0b0';
}
