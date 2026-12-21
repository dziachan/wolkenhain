// Karte, Flug und Ereignis ohne Browser / ohne Wartezeiten.
import assert from 'node:assert/strict';
import { G } from '../server/game.js';
import { Instance } from '../server/instance.js';
import { handle } from '../server/handlers.js';
import { newChar } from '../server/account.js';
import { Player } from '../server/entities.js';
import { whaleTick } from '../server/sky.js';
import { damagePlayer, damageMob } from '../server/combat.js';
import { WHALE_PERIOD, WHALE_DURATION, whaleAt } from '../shared/sky.js';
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
assert.equal(b.inst,sky);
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
assert.equal(a.inst,world);
assert.ok(!a.dead);
b.c.mounts=['hase'];
b.c.mount='hase';
send(b,'fly');
assert.equal(b.flight.mount,'hase');
const hp=b.hp;
damagePlayer({id:0},b,1e6,{unavoidable:true});
assert.equal(hp,b.hp);
send(b,'mv',{x:61,z:101});
assert.equal(b.x,60);
send(b,'steer',{dx:1,dz:Infinity,dy:NaN,yaw:3});
assert.equal(b.flight.dx,0);
for(let i=0;i<120;i++) {
  send(b,'steer',{dx:99,dz:0,dy:1e6,yaw:3});
  const old=b.x;
  sky.updatePlayer(b,G.now+=50,.05);
  assert.ok(b.x<=old+.651 && b.x<=119 && b.flight.y<=46);
}
assert.equal(b.x,119);
send(b,'fly');
assert.ok(!b.flight.landing);
place(b,60,106);
send(b,'fly');
for(let i=0;i<70;i++) sky.updatePlayer(b,G.now+=50,.05);
assert.ok(!b.flight && sky.map.walkable(b.x,b.z));
send(b,'lift');
assert.equal(b.inst,world);
const start=WHALE_PERIOD*42000;
whaleTick(G.now=start-55000,Instance);
assert.ok(events.some(e=>e.from?.includes('Windwacht')));
whaleTick(G.now=start,Instance);
assert.equal(G.whale.mapId,'wal');
const wal=G.whale;
place(a,160,209);
send(a,'lift',{wal:true});
assert.equal(a.inst,wal);
send(b,'fly');
assert.equal(b.flight.mount,'hase');
send(b,'lift',{wal:true});
assert.equal(b.inst,world);
const over=whaleAt(0);
place(b,over.x,over.z);
b.flight.y=29;
send(b,'lift',{wal:true});
assert.equal(b.inst,wal);
assert.ok(!b.flight);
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
assert.equal(a.inst,world);
whaleTick(G.now=start+WHALE_DURATION,Instance);
assert.equal(b.inst,world);
assert.ok(!G.instances.has(wal.id) && !b.dead);
console.log('Aufwinde, sichere Fälle, Fluggrenzen, Walkampf und Abstieg geprüft.');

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
