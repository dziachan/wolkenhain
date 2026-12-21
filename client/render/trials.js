import * as T from 'three';
import { PAD_RADIUS, TRAP_RADIUS, firing, trapPhase } from '../../shared/trials.js';
import { merge, part, cyl } from './props.js';

export function buildTrials(w) {
  const trial=w.map.trial;
  const disc=(x,z,r,color,inner=0)=>{
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
    const o=new T.Mesh(new T.RingGeometry(inner,r,32),mat);
    o.rotation.x=-Math.PI/2;
    o.position.set(x,.085+(inner?.014:0),z);
    o.userData.noOutline=true;
    w.group.add(o);
    return o;
  };
  trial.pads.forEach(([x,z],i)=>{
    const base=disc(x,z,PAD_RADIUS,'#2d4566');
    const rim=disc(x,z,PAD_RADIUS,'#ffe074',PAD_RADIUS-.16);
    const rune=disc(x,z,.83,'#ffec91',.61);
    rune.scale.set(.73,1,1);
    const arrow=new T.Mesh(new T.OctahedronGeometry(.4),rim.material);
    w.group.add(arrow);
    w.animated.push((dt,t)=>{
      arrow.visible=!!w.trial && !w.trial.pads[i];
      arrow.position.set(x,2+.35*Math.sin(t*4),z);
      arrow.scale.y=1.6;
      arrow.rotation.y=t*2;
      const active=w.trial?.pads[i] || w.map.doorOpen.has(0);
      base.material.color.set(active?'#16968c':'#283957');
      rim.material.color.set(active?'#80ffcc':w.trial?'#ffcd46':'#bea892');
      rune.rotation.z=t;
    });
  });
  const spikes=[];
  for(let j=0;j<13;j++) {
    const a=j*2.4,r=Math.sqrt(j/12)*1.45;
    const h=(j?2:3)*(1+Math.sin(j)*.22);
    const water=w.map.theme==='temple';
    const color=j%3?trial.color:'#fff8ca';
    spikes.push(part(cyl(water?.19:.008,.29,h,5),color,
      {x:Math.sin(a)*r,y:h/2,z:Math.cos(a)*r,rz:r*.15*Math.cos(a),grad:.65}));
  }
  const geo=merge(spikes);
  trial.traps.forEach(([x,z],i)=>{
    const plate=disc(x,z,TRAP_RADIUS,trial.color);
    const rim=disc(x,z,TRAP_RADIUS,'#ff923f',TRAP_RADIUS-.13);
    const warning=disc(x,z,TRAP_RADIUS,'#ff572c',TRAP_RADIUS-.19);
    warning.position.y+=.04;
    const burst=new T.Mesh(geo,w.propMat);
    burst.position.set(x,.11,z);
    w.group.add(burst);
    w.animated.push(()=>{
      const phase=trapPhase(Date.now()+(w.clock||0),i);
      const hit=firing(phase);
      const charging=phase>2200 && phase<4200;
      rim.material.color.set(charging||hit?'#ff8447':trial.color);
      plate.material.opacity=hit?.89:charging?.56:.19;
      warning.visible=charging;
      warning.scale.setScalar(Math.max(.01,(4200-phase)/2000));
      burst.visible=hit;
      if(hit) burst.scale.y=.35+.95*Math.sin((phase-4200)/650*Math.PI);
    });
  });
}
