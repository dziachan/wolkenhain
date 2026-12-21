import { G, sendAll, notice } from './game.js';
import { WHALE_DURATION, WHALE_PERIOD, whaleAt } from '../shared/sky.js';
import { FLIGHT_LEVEL, MOUNTS } from '../shared/data/mounts.js';
import { cancel as cancelTrade } from './trade.js';
import { revivePlayer } from './combat.js';

const clamp = (x,l,h) => Math.max(l, Math.min(h,x));
const distance = (p,b) => Math.hypot(p.x-b.x,p.z-b.z);
const warn = (p,text) => notice(p,text,'warn');
const announce = msg => sendAll({t:'chat', ch:'world', from:'☁ Windwacht', msg});

function transfer(p,to,landing=to.map.respawn,fall=false) {
  cancelTrade(p,'Reise begonnen');
  p.flight=null;
  p.sit=p.moving=false;
  p.version++;
  p.inst.removePlayer(p);
  to.addPlayer(p,landing.x,landing.z);
  p.send({t:'drift',fall});
  if(p.dead) revivePlayer(p,.5,p.x,p.z);
}

// Feste UTC-Fenster, auch bei Neustart oder einem späteren Login.
export function whaleTick(now,Instance) {
  const phase=now%WHALE_PERIOD;
  const start=G.testWhale ?? (now-phase);
  const age=now-start;
  if(G.whale && (age>=WHALE_DURATION || G.whale.start!==start)) {
    for(const p of G.whale.players.values()) transfer(p,G.overworld,undefined,true);
    G.instances.delete(G.whale.id);
    G.whale=null;
    G.testWhale=null;
    announce('Der Wolkenwal taucht ab. Seine Gäste landen sanft im Tal.');
  }
  if(age>=0 && age<WHALE_DURATION && !G.whale) {
    G.whale=new Instance('wal');
    G.whale.start=start;
    announce('Der Wolkenwal ist da! Die Aufwinde an den Stadttoren tragen euch auf seinen Rücken.');
  }
  if(!G.whale && phase>=WHALE_PERIOD-300000 && G.warned!==start) {
    G.warned=start;
    announce('Der Ruf des Wolkenwals! In wenigen Minuten erreicht er die Stadt. Sammelt euch an den Windtoren!');
  }
  if(G.whale && !G.whale.diving && age>WHALE_DURATION-60000) {
    G.whale.diving=true;
    announce('Noch eine Minute bis der Wal abtaucht. Sammelt eure Beute ein!');
  }
}

export function travel(p,m,Instance) {
  const map=p.inst.map;
  if(p.dead || p.inst.dungeon || p.casting) return;
  if(m.t==='fall') {
    if(!map.sky || p.flight || !Number.isFinite(m.x) || !Number.isFinite(m.z)
      || distance(p,m)>1.65 || !map.voidAt(m.x,m.z)) return;
    if(map.id==='himmel' && p.z<82) {
      // Erst auf die mittlere Terrasse, dann in den Hafen.
      return transfer(p,p.inst,p.z<40?{x:60,z:70}:map.respawn,true);
    }
    return transfer(p,G.overworld,undefined,true);
  }
  if(p.combatUntil>G.now) return warn(p,'Erst nach dem Kampf möglich.');
  const near=map.lifts.some(a=>distance(p,a)<(p.flight?9:5.5));
  if(m.wal && map.id==='welt' && G.whale) {
    const over=p.flight?.y>=20 && distance(p,whaleAt(G.now-G.whale.start))<18;
    if(over || (near && !p.flight)) return transfer(p,G.whale);
    return warn(p,'Flieg über den Wal oder nutze einen Aufwind.');
  }
  if(!near || m.wal) return;
  if(map.sky) return transfer(p,G.overworld,undefined,true);
  G.gardens ||= new Instance('himmel');
  transfer(p,G.gardens);
}

export function steer(p,m) {
  const a=p.flight;
  if(!a || ![m.dx,m.dz,m.dy,m.yaw].every(Number.isFinite)) return;
  const len=Math.max(1,Math.hypot(m.dx,m.dz));
  a.dx=m.dx/len;
  a.dz=m.dz/len;
  a.dy=clamp(m.dy,-1,1);
  a.at=G.now;
  p.f=Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw));
}

export function toggleFlight(p) {
  const map=p.inst.map;
  if(p.flight) {
    if(!map.walkable(p.x,p.z)) return warn(p,'Zum Landen brauchst du festen, freien Boden.');
    p.flight.landing=!p.flight.landing;
    return;
  }
  if(p.dead || p.casting || p.c.level<FLIGHT_LEVEL || p.inst.dungeon || map.id==='wal') return;
  if(p.combatUntil>G.now) return warn(p,'Du kannst erst nach dem Kampf abheben.');
  cancelTrade(p,'Flug begonnen');
  p.target=null;
  p.sit=p.c.riding=p.moving=false;
  p.flight={mount:p.c.mounts?.includes(p.c.mount) && MOUNTS[p.c.mount]?.fly ? p.c.mount : 'wolke',y:map.heightAt(p.x,p.z),dx:0,dz:0,dy:0};
  p.version++;
  p.recalc();
}

function clearance(map,x,z) {
  const h=map.heightAt(x,z);
  if(map.sky) return h+4;
  // Weicher Steigflug vor Dächern und Stadttoren.
  return Math.max(h+5,clamp((53-Math.hypot(x-160,z-240))*1.15,0,20));
}

export function flyTick(p,now,dt) {
  const a=p.flight,map=p.inst.map;
  dt=clamp(dt,0,.2);
  if(a.landing) {
    if(!map.walkable(p.x,p.z)) { a.landing=false; return; }
    a.y-=dt*16;
    if(a.y<=map.heightAt(p.x,p.z)) {
      p.flight=null;
      p.version++;
      p.moving=false;
      p.moveBudget=0;
      p.lastMoveAt=now;
      p.send({t:'tp',x:p.x,z:p.z,fx:1});
    }
    return;
  }
  if(!a.at || now-a.at>600) a.dx=a.dz=a.dy=0;
  const x=clamp(p.x+dt*13*a.dx,1,map.w-1),z=clamp(p.z+dt*13*a.dz,1,map.h-1);
  const floor=clearance(map,x,z);
  a.y=clamp(a.y+clamp(Math.max(a.dy*dt*9,floor-a.y),-9*dt,16*dt),-5,46);
  if(a.y>=floor-.65) { p.x=x; p.z=z; }
  p.moving=!!(a.dx||a.dz);
  p.lastMove=now;
}
