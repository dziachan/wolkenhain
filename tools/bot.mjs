// Test-Bot: spricht das Spielprotokoll per WebSocket (für bot-test.mjs und solo-test.mjs).
import { KIT } from '../shared/data/paths.js';
import WebSocket from 'ws';
import { getMap } from '../shared/maps.js';
import { findPath } from '../shared/path.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const G_NOW = () => Date.now();

export class Bot {
  // heal: 'cheat' = /heal (Dev), 'potion' = nur Heiltränke wie ein echter Spieler
  constructor(name, { port = 8091, heal = 'cheat' } = {}) {
    this.name = name;
    this.port = port;
    this.healMode = heal;
    this.ents = new Map();
    this.me = null;
    this.events = [];
    this.x = 0; this.z = 0;
  }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(process.env.WH_URL || `ws://localhost:${this.port}/ws`);   // WH_URL: z. B. wss://…/ws für den Online-Server
      this.ws.on('open', () => this.send({ t: 'auth', name: this.name, pass: 'spielprobe7' }));
      this.ws.on('error', rej);
      this.ws.on('message', (d) => {
        const m = JSON.parse(d);
        if (m.t !== 's') { this.events.push(m); if (this.events.length > 4000) this.events.splice(0, 1000); }
        if (m.t === 'needchar') this.send({ t: 'create', look: { hs: 2, hc: '#ff8fb1', ec: '#3a7aff', sk: '#ffe6d2', g: 'f' } });
        if (m.t === 'autherr') rej(new Error(m.msg));
        if (m.t === 'welcome') { this.map = m.map; this.x = m.x; this.z = m.z; this.ents.clear(); res(); }
        if (m.t === 'tp' || m.t === 'alive') { this.x = m.x; this.z = m.z; }
        if (m.t === 'me') this.me = m;
        if (m.t === 'pinv') this.lastInvite = m;
        if (m.t === 'tele') this.teles = (this.teles || 0) + 1;
        if (m.t === 'shout') (this.shouts ||= new Set()).add(m.msg);
        if (m.t === 'dclear') this.dclear = m;
        if (m.t === 'doors') { const map = getMap(this.map); map.doorOpen = new Set(m.open); this.doors = m.open; }
        if (m.t === 'loot') this.loot = m;
        if (m.t === 's') {
          for (const a of m.a || []) this.ents.set(a.id, { ...a });
          for (const id of m.d || []) this.ents.delete(id);
          for (const [id, x, z, f, st, hp] of m.e) { const e = this.ents.get(id); if (e) Object.assign(e, { x, z, st, hp }); }
          if (m.v) this.vit = m.v;
        }
        if (m.t === 'die') { const e = this.ents.get(m.id); if (e) e.dead = true; }
      });
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  heal() {
    if (this.healMode === 'cheat') return this.chat('/heal');
    if (G_NOW() - (this.lastPot || 0) < 1000) return;
    this.lastPot = G_NOW();
    const id = ['trank_gross', 'trank', 'trank_klein'].find((k) => this.me?.inv.some((s) => s && s.id === k));
    if (id) { this.send({ t: 'use', id }); this.potions = (this.potions || 0) + 1; }
  }
  chat(msg) { this.send({ t: 'chat', msg }); }
  nearestMob(filter = () => true) {
    let best = null, bd = 1e9;
    for (const e of this.ents.values()) {
      if (e.k !== 'm' || e.dead || (e.st & 2) || !filter(e)) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  async walkTo(tx, tz, stop = 0.5) {
    const map = getMap(this.map);
    let path = findPath(map, this.x, this.z, tx, tz, 20000) || [[tx, tz]];
    for (let k = 0; k < 600 && path.length; k++) {
      const [px, pz] = path[0];
      const last = path.length === 1;
      const dx = px - this.x, dz = pz - this.z, d = Math.hypot(dx, dz);
      if (Math.hypot(tx - this.x, tz - this.z) <= stop) return true;
      if (d < 0.3 && !last) { path.shift(); continue; }
      if (d < 0.05) return true;
      const step = Math.min(d, 0.5);
      this.x += (dx / d) * step; this.z += (dz / d) * step;
      this.send({ t: 'mv', x: this.x, z: this.z, f: Math.atan2(dx, dz), m: 1 });
      await sleep(95);
    }
    return Math.hypot(tx - this.x, tz - this.z) <= stop + 0.5;
  }
  async fight(mob, timeout = 30000) {
    const t0 = Date.now();
    this.send({ t: 'atk', id: mob.id });
    while (Date.now() - t0 < timeout) {
      const e = this.ents.get(mob.id);
      if (!e || e.dead || (e.st & 2)) return true;
      if (this.events.some((x) => x.t === 'dead' && !x.handled)) { for (const x of this.events) if (x.t === 'dead') x.handled = true; this.deaths = (this.deaths || 0) + 1; this.send({ t: 'respawn' }); await sleep(300); if (this.healMode === 'cheat') this.chat('/heal'); return false; }
      if (this.vit && this.vit[0] < this.vit[2] * 0.45) this.heal();
      // Telegraphs ausweichen (wie ein echter Spieler)
      for (const t of this.events) {
        if (t.t !== 'tele' || t.dodged) continue;
        t.dodged = true;
        let inside = false, ex = 0, ez = 0;
        if (t.sh === 'line') {
          const dx = Math.sin(t.ang), dz = Math.cos(t.ang);
          const px = this.x - t.x, pz = this.z - t.z, along = px * dx + pz * dz, side = px * dz - pz * dx;
          if (along > -1 && along < t.len + 1 && Math.abs(side) < t.w / 2 + 0.8) { inside = true; const sg = side >= 0 ? 1 : -1; ex = this.x + dz * sg * (t.w / 2 + 1.5 - Math.abs(side)); ez = this.z - dx * sg * (t.w / 2 + 1.5 - Math.abs(side)); }
        } else {
          const d = Math.hypot(this.x - t.x, this.z - t.z);
          if (d < t.r + 0.8) { inside = true; const a = d > 0.1 ? Math.atan2(this.z - t.z, this.x - t.x) : Math.random() * 6.28; ex = t.x + Math.cos(a) * (t.r + 1.6); ez = t.z + Math.sin(a) * (t.r + 1.6); }
        }
        if (inside) { this.dodges = (this.dodges || 0) + 1; await this.walkTo(ex, ez, 0.3); }
      }
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d > 1.8) await this.walkTo(e.x, e.z, 1.4);
      else await sleep(200);
      const kit = Object.keys(this.me?.skills || {}).filter((k) => KIT[k]);   // Weg-Fertigkeiten reihum
      if (kit.length) this.send({ t: 'skill', k: kit[(this.kitN = (this.kitN | 0) + 1) % kit.length], id: mob.id });
      else if (this.me && this.me.skills.v_hieb) this.send({ t: 'skill', k: 'v_hieb', id: mob.id });
      if (process.env.DBG && Math.random() < 0.05) console.log('   dbg', this.name, 'pos', this.x.toFixed(1), this.z.toFixed(1), 'mob', e.x, e.z, 'hp', e.hp, 'd', d.toFixed(2), 'hits', this.events.filter((x) => x.t === 'h').length, 'tp', this.events.filter((x) => x.t === 'tp').length, 'err', this.events.filter((x)=>x.t==='err').map(x=>x.msg).slice(-2));
    }
    return false;
  }
}
