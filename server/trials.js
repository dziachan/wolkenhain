import { PAD_RADIUS, HOLD_MS, TRAP_RADIUS, trapPhase, firing } from '../shared/trials.js';
import { damagePlayer } from './combat.js';

export function tickTrial(inst,now) {
  const d=inst.dungeon,t=inst.map.trial;
  if(!t || !inst.players.size) return;
  const live=[...inst.players.values()].filter(p=>!p.dead);
  for(const [i,[x,z]] of t.traps.entries()) {
    const phase=trapPhase(now,i);
    if(!firing(phase)) continue;
    const pulse=now-phase;
    for(const p of live) {
      if(p.dead || Math.hypot(p.x-x,p.z-z)>TRAP_RADIUS || p.trapHit===pulse) continue;
      p.trapHit=pulse;
      damagePlayer({id:0,name:t.name},p,p.s.maxHp*.25+p.s.def*.45,{unavoidable:true});
    }
  }
  if(d.unlocked || !d.ready) return;
  const solo=inst.players.size===1;
  if(!d.until || !solo || !live.length || d.holder!==live[0].id) d.until=[0,0];
  d.holder=solo?live[0]?.id:null;
  d.pads=t.pads.map(([x,z],i)=>{
    const held=live.some(p=>!p.dead && Math.hypot(p.x-x,p.z-z)<=PAD_RADIUS);
    if(solo && held) d.until[i]=now+HOLD_MS;
    return held || (solo && d.until[i]>now);
  });
  if(d.pads.every(Boolean)) {
    d.unlocked=true;
    inst.updateDoors();
  }
}

export function trialInfo(inst,now) {
  const d=inst.dungeon;
  if(!d.ready || d.unlocked) return null;
  const solo=inst.players.size===1;
  const left=solo?Math.max(0,Math.ceil((Math.max(...(d.until||[0]))-now)/1000)):0;
  return {pads:d.pads||[false,false],solo,left};
}
