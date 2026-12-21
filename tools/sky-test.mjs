// Inselwege, Reittiere und Ereignis ohne Browser / ohne Wartezeiten.
import assert from 'node:assert/strict';
import { G } from '../server/game.js';
import { Instance } from '../server/instance.js';
import { handle } from '../server/handlers.js';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { whaleTick } from '../server/sky.js';
import { damagePlayer, damageMob } from '../server/combat.js';
import { WHALE_PERIOD, WHALE_DURATION, whaleAt } from '../shared/sky.js';
import { MOUNTS, MOUNT_SPEED } from '../shared/data/mounts.js';
import { PLAYER_SPEED } from '../shared/constants.js';
import { TRIALS } from '../shared/trials.js';
import { tickTrial } from '../server/trials.js';
import { findPath } from '../shared/path.js';

const events=[];
const world=G.overworld=new Instance('welt');
const send=(p,t,args={})=>handle(p,{t,...args});
function player(name,level) {
  const c=newChar(name,{});
  c.level=level;
  const p=new Player({readyState:1,send:s=>events.push(JSON.parse(s))},{char:c});
  G.players.set(p.id,p);
  world.addPlayer(p,160,209);
  return p;
}
function place(p,x,z) { p.x=x;p.z=z; }
const a=player('Lotte',19), b=player('Freya',30);
send(a,'fly');
assert.ok(!a.flight);
send(a,'lift');
const sky=a.inst;
assert.equal(sky.mapId,'himmel');
send(b,'lift');
assert.equal(b.inst.id, sky.id);
for(const n of [...sky.map.npcs,...sky.map.landmarks,...sky.map.spawns])
  assert.ok(findPath(sky.map,a.x,a.z,n.x,n.z)?.length,n.name||n.npc||n.mob);
place(a,60,2.1);
send(a,'fall',{x:60,z:1.9});
assert.equal(a.z,70);
place(a,46.1,57.9);
send(a,'fall',{x:45.8,z:56.9});
assert.equal(a.z,102);
place(a,60,114.95);
send(a,'fall',{x:60,z:115.1});
assert.equal(a.inst.id, world.id);
assert.ok(!a.dead);
// Auch ein alter Client kann keinen Flug mehr starten, weder mit noch ohne Reittier.
function staysGrounded(p) {
  const pos = [p.x, p.z, p.look().mount];
  send(p, 'fly');
  send(p, 'steer', { dx: 1, dz: 0, dy: 1, yaw: 2 });
  p.inst.updatePlayer(p, G.now += 50, .05);
  assert.ok(!p.flight);
  assert.deepEqual([p.x, p.z, p.look().mount], pos);
}
staysGrounded(b);
b.c.mounts = Object.keys(MOUNTS);
assert.equal(b.c.mounts.length, 3);
for (const id of b.c.mounts) {
  b.c.mount = id;
  send(b, 'mount');
  assert.equal(b.look().mount, id);
  assert.equal(b.s.speed, PLAYER_SPEED * MOUNT_SPEED);
  staysGrounded(b);
  send(b, 'mount');
  assert.equal(b.look().mount, null);
  assert.equal(b.s.speed, PLAYER_SPEED);
}
b.c.mount = 'hase'; // Schlüssel des Frostdrachen in alten Spielständen
send(b,'mount');
send(b,'mv',{x:61,z:101});
assert.equal(b.x,61);
const hp=b.hp;
damagePlayer({id:0},b,5,{unavoidable:true});
assert.ok(b.hp < hp);
send(b,'lift');
assert.equal(b.inst.id, sky.id); // im Kampf gesperrt
G.now += 6100;
place(b,60,106);
send(b,'lift');
assert.equal(b.inst.id, world.id);
assert.equal(b.look().mount,'hase');
assert.equal(world.map.lifts.length,4);
for (const gate of world.map.lifts) {
  assert.ok(world.map.walkable(gate.x,gate.z));
  place(b,gate.x,gate.z);
  staysGrounded(b);
  send(b,'lift');
  assert.equal(b.inst.id, sky.id);
  assert.equal(b.look().mount,'hase');
  send(b,'lift');
  assert.equal(b.inst.id, world.id);
}
send(b,'mount');
const start = Math.ceil((G.now + 60000) / WHALE_PERIOD) * WHALE_PERIOD;
whaleTick(G.now=start-55000,Instance);
assert.ok(events.some(e=>e.from?.includes('Windwacht')));
whaleTick(G.now=start,Instance);
assert.equal(G.whale.mapId,'wal');
const wal=G.whale;
place(a,160,209);
send(a,'lift',{wal:true});
assert.equal(a.inst.id, wal.id);
// Direkt unter dem Wal ist kein Einstieg möglich. Nur die Stadttore führen hinauf.
const over=whaleAt(0);
place(b,over.x,over.z);
staysGrounded(b);
send(b,'lift',{wal:true});
assert.equal(b.inst.id, world.id);
place(b,160,209);
send(b,'lift',{wal:true});
assert.equal(b.inst.id, wal.id);
send(b,'lift');
assert.equal(b.inst.id, world.id);
place(b,160,209);
send(b,'lift',{wal:true});
assert.equal(b.inst.id, wal.id);
const boss=[...wal.mobs.values()].find(m=>m.def.id==='orkan');
assert.ok(boss);
for(const p of [a,b]) {
  place(p,boss.x,boss.z+2);
  damageMob(p,boss,1);
}
for(let i=0;i<360;i++) {
  for(const p of [a,b]) p.hp=1e8;
  wal.update(G.now+=50,.05);
}
assert.ok(events.some(e=>e.msg?.includes('Fontänen')));
assert.ok(events.some(e=>e.msg?.includes('Blaslöcher')));
damageMob(a,boss,1e9);
assert.ok(a.c.kills.orkan && b.c.kills.orkan);
place(a,60,100.95);
send(a,'fall',{x:60,z:101.1});
assert.equal(a.inst.id, world.id);
whaleTick(G.now=start+WHALE_DURATION,Instance);
assert.equal(b.inst.id, world.id);
assert.ok(!G.instances.has(wal.id) && !b.dead);
console.log('Vier Aufwinde, drei Bodenreittiere, Inselwege, sichere Fälle, Walkampf und Abstieg geprüft.');

for(const [id,t] of Object.entries(TRIALS)) {
  const inst=new Instance(id);
  world.removePlayer(a);
  inst.addPlayer(a,...inst.map.def.start);
  send(a,'fly');
  assert.ok(!a.flight);
  for(const [x,z] of t.pads) {
    assert.ok(inst.map.walkable(x,z),id);
    assert.ok(findPath(inst.map,a.x,a.z,x,z,50000)?.length,id+' Schalter nicht erreichbar');
  }
  for(const [x,z] of t.traps) assert.ok(inst.map.walkable(x,z),id+' Falle '+x+' '+z);
  for(const m of inst.mobs.values()) {
    const route=t.patrols[m.packIdx];
    if(route) {
      const [dx,dz,lo,hi]=route;
      for(const s of [lo,hi]) assert.ok(inst.map.los(m.x,m.z,m.x+dx*s,m.z+dz*s),id+' Patrouille '+m.x+' '+m.z);
      // Die Weltzeit des Waltests ist simuliert. Jede Route gezielt an beiden
      // Wendepunkten abtasten, damit der Test unabhängig von der Uhrzeit bleibt.
      const start=inst.dungeon.started;
      inst.updateMob(m,start,.1);
      const offset=()=>dx*(m.x-m.home.x)+dz*(m.z-m.home.z);
      assert.ok(m.moving && offset()>0,id+' Hinweg');
      const forward=offset();
      inst.updateMob(m,start+1000*(hi-lo)/1.65,.1);
      assert.ok(m.moving && offset()<forward,id+' Rückweg');
    }
    m.dead=true;
  }
  inst.updateDoors();
  place(a,...t.traps[0]);
  a.hp=a.s.maxHp;
  tickTrial(inst,5100);
  assert.equal(a.hp,a.s.maxHp);
  tickTrial(inst,9300);
  const hurt=a.hp;
  assert.ok(hurt<a.s.maxHp);
  tickTrial(inst,9400);
  assert.equal(a.hp,hurt);
  place(a,...t.pads[0]);
  tickTrial(inst,10000);
  place(a,...t.pads[1]);
  tickTrial(inst,23000);
  assert.ok(!inst.map.doorOpen.has(0));
  place(a,...t.pads[0]);
  tickTrial(inst,25000);
  assert.ok(inst.map.doorOpen.has(0));
  inst.removePlayer(a);
  world.addPlayer(a,160,209);
  console.log(id+' · Schalterfenster, Fallen und Patrouillen geprüft.');
}
