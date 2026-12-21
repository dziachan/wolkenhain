import { G, sendAll, notice } from './game.js';
import { WHALE_DURATION, WHALE_PERIOD, nearLift } from '../shared/sky.js';
import { cancel as cancelTrade } from './trade.js';
import { revivePlayer } from './combat.js';

const distance = (p,b) => Math.hypot(p.x-b.x,p.z-b.z);
const warn = (p,text) => notice(p,text,'warn');
const announce = msg => sendAll({t:'chat', ch:'world', from:'☁ Windwacht', msg});

function transfer(p,to,landing=to.map.respawn,fall=false) {
  cancelTrade(p,'Reise begonnen');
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
    if(!map.sky || !Number.isFinite(m.x) || !Number.isFinite(m.z)
      || distance(p,m)>1.65 || !map.voidAt(m.x,m.z)) return;
    if(map.id==='himmel' && p.z<82) {
      // Erst auf die mittlere Terrasse, dann in den Hafen.
      return transfer(p,p.inst,p.z<40?{x:60,z:70}:map.respawn,true);
    }
    return transfer(p,G.overworld,undefined,true);
  }
  if(p.combatUntil>G.now) return warn(p,'Erst nach dem Kampf möglich.');
  if (!nearLift(map, p.x, p.z)) return warn(p,'Geh näher an einen Aufwind heran.');
  if (m.wal) {
    if (map.id !== 'welt' || !G.whale) return;
    return transfer(p,G.whale);
  }
  if(map.sky) return transfer(p,G.overworld,undefined,true);
  G.gardens ||= new Instance('himmel');
  transfer(p,G.gardens);
}
