import { TRAP_RADIUS, trapPhase, firing } from '../shared/trials.js';
import { damagePlayer } from './combat.js';

export function tickTrial(inst,now) {
  const t=inst.map.trial;
  if(!t || !inst.players.size) return;
  for(const [i,[x,z]] of t.traps.entries()) {
    const phase=trapPhase(now,i);
    if(!firing(phase)) continue;
    const pulse=now-phase;
    for(const p of inst.players.values()) {
      if(p.dead || Math.hypot(p.x-x,p.z-z)>TRAP_RADIUS || p.trapHit===pulse) continue;
      p.trapHit=pulse;
      damagePlayer({id:0,name:t.name},p,p.s.maxHp*.25+p.s.def*.45,{unavoidable:true});
    }
  }
}
