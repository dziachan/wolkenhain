// Ziele aus derselben Karte und Beutetabelle wie auf dem Spielserver ableiten.
import { ST_SIT } from '../../shared/constants.js';
import { NPCS, QUESTS, GATHER, questGiver, questCount, questNeed, questType } from '../../shared/data/npcs.js';
import { MOBS } from '../../shared/data/mobs.js';
import { ITEMS } from '../../shared/data/items.js';
import { DUNGEONS, ZONES, zoneAt, getMap } from '../../shared/maps.js';
import { findPath } from '../../shared/path.js';

// Weg, als stünden alle Siegeltore offen: der Pfeil zeigt dann zum Tor, das als Nächstes aufgeht
function openDoorPath(map, px, pz, x, z) {
  if (!map.doors) return null;
  const shut = map.doorOpen;
  map.doorOpen = new Set(map.doors.map((_, i) => i));
  const r = findPath(map, px, pz, x, z, 50000);
  map.doorOpen = shut;
  return r;
}
import { toScreen } from '../render/entity.js';

const packs = Object.fromEntries(Object.entries(DUNGEONS).flatMap(([map, d]) =>
  d.packs.flat().map(([mob, x, z]) => [mob, { map, x, z }])));
const sources = new Map();
for (const m of Object.values(MOBS)) {
  for (const [item] of m.drops || []) {
    if (!sources.has(item)) sources.set(item, new Set());
    sources.get(item).add(m.id);
  }
}

// Beute, die es nur in einem Dungeon gibt: dann führt der Weg dorthin
const onlyInDungeon = new Map();
function dungeonOf(q) {
  if (q.kill) return packs[q.kill];
  if (!q.item) return null;
  if (!onlyInDungeon.has(q.item)) {
    const from = [...(sources.get(q.item) || [])], outside = ['welt', 'himmel'].some((m) => getMap(m).spawns.some((s) => from.includes(s.mob)));
    onlyInDungeon.set(q.item, outside ? null : packs[from.find((m) => packs[m])]);
  }
  return onlyInDungeon.get(q.item);
}

export function questGoal(id, g, picked = new Map()) {
  const q = QUESTS[id], { map, data, px, pz } = g;
  if (!q || !map || !data) return null;
  const n = data.quests.active[id];
  if (n === undefined) return null;
  const kind = questType(q);
  const ready = kind !== 'deliver' && questCount(q, n, data.inv) >= questNeed(q);
  const npc = (key, action) => {
    const spot = map.npcs.find(s => s.npc === key);
    return spot && { ...spot, name: NPCS[key].name, action };
  };
  const giver = questGiver(q);
  const dungeon = dungeonOf(q);
  if (map.isDungeon && (ready || dungeon?.map !== map.id)) return npc('ausgang', 'Dungeon verlassen');
  if ((q.map || 'welt') !== map.id && !map.isDungeon) {
    const lift = map.lifts?.reduce((a,b) => Math.hypot(a.x-px,a.z-pz)<Math.hypot(b.x-px,b.z-pz)?a:b);
    return lift && { x:lift.x,z:lift.z,action:'Aufwind',name:map.sky?'Zurück ins Tal':'Himmelsgärten' };
  }
  if (ready) return npc(giver, 'Abgeben');
  if (kind === 'deliver') return npc(q.to, 'Ansprechen');
  if (dungeon && !map.isDungeon) {
    const entrance = map.npcs.find(s => NPCS[s.npc].dungeon === dungeon.map);
    return npc(entrance.npc, q.hard ? 'Zum Eingang, Version „Schwer“' : 'Zum Eingang');
  }
  if (kind === 'explore') {
    // Das Zentrum des Sees ist nicht begehbar. Der Steg liegt im Suchradius.
    const spot = id === 'q_see' ? map.landmarks.find(l => l.t === 'jetty') : q.at;
    const [x, z] = map.nearestWalkable(spot.x, spot.z);
    const landmark = map.landmarks.find(l => l.x === spot.x && l.z === spot.z);
    return { x, z, name: landmark?.name || q.where, action: 'Erkunden' };
  }

  let best, distance = Infinity;
  function consider(x, z, name, extra) {
    const d = Math.hypot(px - x, pz - z);
    if (d >= distance) return;
    distance = d;
    best = { x, z, name, action: map.isDungeon || map.sky ? map.name : ZONES[zoneAt(x, z)].name, ...extra };
  }
  if (kind === 'gather') {
    for (const s of map.npcs) {
      if (NPCS[s.npc].gather !== q.gather || picked.get(s.x + '/' + s.z) > performance.now()) continue;
      consider(s.x, s.z, GATHER[q.gather].name, { npc: s.npc });
    }
    return best;
  }
  const matches = mob => q.kill ? mob === q.kill : sources.get(q.item)?.has(mob);
  // Bereits gefallene Beute hat Vorrang vor dem nächsten Monster.
  if (q.item) {
    for (const e of g.ents.values()) if (e.k === 'd' && e.item === q.item) consider(e.rx, e.rz, 'Beute aufheben', { entity: e });
    if (best) return best;
  }
  for (const e of g.ents.values()) {
    if (e.k === 'm' && !e.dead && matches(e.mob)) consider(e.rx, e.rz, e.name, { entity: e });
  }
  if (best) return best;
  if (dungeon) return { ...dungeon, action: map.name, name: q.kill ? MOBS[q.kill].name : ITEMS[q.item].name };
  for (const s of map.spawns) if (matches(s.mob)) consider(s.x, s.z, MOBS[s.mob].name);
  return best;
}

// Nur neu planen, wenn das Ziel wechselt oder man von der Spur abweicht.
export class QuestGuide {
  constructor(game) {
    this.g = game;
    this.showArrows = localStorage.getItem('wh-quest-arrows') !== '0';
    this.picked = new Map();
    this.trail = document.createElement('div');
    this.trail.className = 'quest-trail';
    this.trail.hidden = true;
    game.labelLayer.prepend(this.trail);
    this.dots = Array.from({ length: 10 }, () => this.trail.appendChild(document.createElement('i')));
  }
  gathered(e) {
    this.picked.set(e.rx + '/' + e.rz, performance.now() + 60000);
  }
  update(id, root) {
    const g = this.g, next = questGoal(id, g, this.picked);
    // Bei Abbruch nur den Lauf dieser Quest stoppen. Manuelle Laufbefehle bleiben erhalten.
    const walk = this.walking;
    if (walk && g.data.quests.active[walk.id] === undefined) {
      if (g.path === walk.path) g.path = null;
      if (walk.intent && g.intent === walk.intent) g.intent = null;
      this.walking = null;
    }
    this.id = id;
    this.goal = next;
    this.trail.hidden = true;
    if (!next) {
      this.route = null;
      if (id && root && g.data?.quests.active[id] !== undefined) {
        const label = root.querySelector('.guide-name');
        label.textContent = 'Warte auf neue Sammelstellen';
        root.querySelector('.guide-arrow').hidden = true;
        root.querySelector('.guide-distance').textContent = '';
      }
      return;
    }
    const { px, pz, map } = g;
    const dist = Math.hypot(px - next.x, pz - next.z);
    const text = root.querySelector('.guide-name');
    const label = next.action + ' · ' + next.name;
    if (text.textContent !== label) text.textContent = label;
    const near = dist <= (next.npc ? 4.5 : 2);
    const length = root.querySelector('.guide-distance');
    const hint = near ? (next.npc ? 'Anklicken' : 'Hier') : Math.round(dist) + ' m';
    if (length.textContent !== hint) length.textContent = hint;
    const arrow = root.querySelector('.guide-arrow');
    arrow.hidden = near || !this.showArrows;
    if (!this.showArrows) { this.route = null; return; }
    const [x, z] = map.nearestWalkable(next.x, next.z);
    if (!this.route || map !== this.map || Math.hypot(x - this.tx, z - this.tz) > 1.25 ||
        Math.hypot(px - this.sx, pz - this.sz) > 10 || !this.route.length) {
      this.map = map;
      this.sx = px; this.sz = pz; this.tx = x; this.tz = z;
      this.route = findPath(map, px, pz, x, z, 50000) || openDoorPath(map, px, pz, x, z) || [];
    }
    while (this.route.length > 1 && map.los(px, pz, ...this.route[1])) this.route.shift();
    const [ax, az] = this.route[0] || [x, z];
    if (this.route.length && !map.los(px, pz, ax, az)) this.sx = Infinity;
    arrow.style.transform = 'rotate(' + Math.atan2(az - pz, ax - px) + 'rad)';
    this.trail.hidden = near || map.def?.weg === 'finsternis';   // im Labyrinth zeigen nur Pilze den Weg
  }
  walk() {
    const g = this.g, goal = this.goal;
    if (!goal || g.data.quests.active[this.id] === undefined || !g.isAlive()) return;
    const { npc, x, z } = goal;
    const route = findPath(g.map, g.px, g.pz, x, z, 50000);
    if (!route?.length) return g.hud.note(openDoorPath(g.map, g.px, g.pz, x, z) ? 'Ein Siegeltor versperrt den Weg – besiege erst die Monster dieses Abschnitts.' : 'Von hier gibt es keinen freien Weg.', 'warn');
    g.stopAttack();
    g.setTarget(null);
    if (g.me.st & ST_SIT) g.send({ t: 'sit', v: 0 });
    g.hud.hideDialogs();
    // Bei entfernten Zielen liefert der Server die NPC-ID erst auf dem Weg.
    g.intent = npc ? { kind: 'npc', npc, x, z } : null;
    g.pathGoal = [x, z];
    g.path = route;
    this.walking = { id: this.id, path: route, intent: g.intent };
  }
  // Kleine Pfeile über den begehbaren Boden projizieren, nicht durch Häuser hindurch.
  draw() {
    if (this.trail.hidden || !this.route) return;
    const g = this.g;
    let x = g.px, z = g.pz, i = 0, step = 1.9;
    for (const [tx, tz] of this.route) {
      const dx = tx-x, dz = tz-z, d = Math.hypot(dx, dz);
      while (step < d && i < this.dots.length) {
        const a = x + dx * step/d, b = z + dz * step/d;
        const pos = toScreen(g.s3d.camera, a, g.heightAt(a,b)+.12, b);
        if (!pos) break;
        const dot = this.dots[i++];
        dot.hidden = false;
        dot.style.transform = `translate(${pos[0]|0}px,${pos[1]|0}px) rotate(${Math.atan2(dx,-dz)}rad)`;
        step += 1.7;
      }
      if (i === this.dots.length || step < d) break;
      step -= d; x = tx; z = tz;
    }
    for (;i < this.dots.length;i++) this.dots[i].hidden = true;
  }
  drawMap(ctx, sc, radius) {
    if (!this.route) return;
    const { px, pz } = this.g;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(0,0);
    for (const [x,z] of this.route) ctx.lineTo((x-px)*sc,(z-pz)*sc);
    ctx.strokeStyle = '#724522'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.strokeStyle = '#fff194'; ctx.lineWidth = 2; ctx.stroke();
    const x = (this.goal.x-px)*sc, z = (this.goal.z-pz)*sc;
    const d = Math.hypot(x,z);
    if (d > radius-12) {
      ctx.rotate(Math.atan2(x,-z));
      ctx.translate(0,-radius+10);
      ctx.beginPath(); ctx.moveTo(0,-8); ctx.lineTo(-7,6); ctx.lineTo(0,3); ctx.lineTo(7,6); ctx.closePath();
      ctx.fillStyle = '#ffdb46'; ctx.fill(); ctx.strokeStyle = '#583419'; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(x,z,10,0,Math.PI*2);
      ctx.lineWidth=4; ctx.strokeStyle='#654022'; ctx.stroke();
      ctx.lineWidth=2; ctx.strokeStyle='#fff9bc'; ctx.stroke();
    }
    ctx.restore();
  }
}
