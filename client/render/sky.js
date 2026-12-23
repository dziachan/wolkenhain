import * as T from 'three';
import { mulberry32, fbm } from '../../shared/rng.js';
import { BRIDGES, ISLES, whaleAt } from '../../shared/sky.js';
import { part, merge, ico, cyl, box, beam } from './props.js';

const tau=Math.PI*2, gold='#f5c162', ivory='#fff3d4', teal='#2698a5', indigo='#345085';
const gem=(c,x,y,z,s,sy=s*1.6)=>part(new T.OctahedronGeometry(1),c,{x,y,z,sx:s,sz:s,sy});
const oval=(c,x,y,z,sx,sy,sz,rz=0,ry=0)=>part(ico(1),c,{x,y,z,sx,sy,sz,rz,ry,smooth:true});
function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,mat);
  m.position.set(x,y,z);
  m.userData.noOutline=true;
  parent.add(m);
  return m;
}
function batch(w,parts,x=0,y=0,z=0) {
  return mesh(w.group,merge(parts),w.propMat,x,y,z);
}

// Die Ränder bilden konzentrische, nach unten spitz zulaufende Felsschichten.
function island(w,x,z,r,rz,idx,wal) {
  const map=w.map, rand=mulberry32(103+idx);
  const pos=[],rgb=[],ids=[], N=80;
  const grass=['#a4ca6b','#bbd66a','#68c9ab','#af9bca','#92dece'][idx];
  function ring(radius,depth,color,top=false) {
    for(let i=0;i<N;i++) {
      const a=i*tau/N,d=radius*(1+(depth>1?.09*rand():0));
      const u=x+Math.sin(a)*r*d,v=z+Math.cos(a)*rz*d;
      const k=pos.length/3, n=i===N-1?k-N+1:k+1;
      const c=new T.Color(color);
      if(top) {
        const path=wal? Math.abs(Math.hypot((u-x)*1.6,v-z)-17):Math.min(Math.abs(u-60),Math.abs(v-59));
        const trail=wal?'#91edec':'#ecd398';
        c.lerp(new T.Color(trail), Math.max(0,Math.min(1,(2.3-path+rand()*.45)*1.7))*.84);
        c.multiplyScalar(.72+.46*fbm(u/5,v/5,3,7)+rand()*.12);
      } else c.multiplyScalar(.79+.26*rand());
      pos.push(u,map.heightAt(u,v)-depth,v);
      rgb.push(c.r,c.g,c.b);
      if(k>=N) ids.push(k-N,k,n,n,n-N,k-N);
    }
  }
  for(let i=0;i<=28;i++) ring(i*1.018/28,0,wal?'#489bc3':grass,true);
  ring(1.02,.52,wal?teal:'#67986d');
  ring(.91,2.1,wal?indigo:'#9684a4');
  ring(.74,5,wal?'#63b3dd':'#786687');
  ring(.52,8,wal?ivory:'#635b84');
  ring(0,wal?11:16,wal?'#d9faff':'#494779');
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const top=mesh(w.group,geo,new T.MeshLambertMaterial({vertexColors:true}));
  top.receiveShadow=true;
  top.userData.noSee=true;
  if(wal) return;
  const rocks=[], detail=[];
  for(let i=0;i<38;i++) {
    const a=rand()*tau,u=x+Math.sin(a)*r*.9,v=z+Math.cos(a)*r*.9;
    const h=map.heightAt(u,v);
    rocks.push(part(cyl(1.4+rand(),.14,5+rand()*7,5),i%4?'#797497':'#6dc8cf',{x:u,y:h-5.8,z:v,rz:.23*Math.sin(a),rx:-.23*Math.cos(a)}));
    if(i%4===0) rocks.push(gem('#85ebed',u,h-11-rand()*3,v,.49));
  }
  for(let i=0;i<170;i++) {
    const a=rand()*tau,d=Math.sqrt(rand())*(r-1),u=x+d*Math.sin(a),v=z+d*Math.cos(a),y=map.heightAt(u,v);
    if(Math.abs(u-60)<2.6 || Math.abs(v-59)<2.6) continue;
    for(let j=0;j<3;j++) detail.push(part(cyl(.01,.08,.28+rand()*.34,3),j?'#7db854':'#daea77',{x:u+.15*j,y:y+.13,z:v,rz:(j-1)*.52}));
    if(i%3===0) detail.push(gem(i%2?ivory:'#ff87a8',u,y+.43,v,.15,.13));
  }
  for(let i=0;i<9;i++) {
    const a=i*tau/9+.31,u=x+Math.sin(a)*(r-2.3),v=z+Math.cos(a)*(r-2.3),h=map.heightAt(u,v);
    if(Math.abs(u-60)<3.4 || Math.abs(v-59)<3.4) continue;
    if(i%3===1) { rocks.push(gem('#76e3f0',u,h+.75,v,.63,1.7),gem('#dcfbef',u+.7,h+.32,v,.42,.8));continue; }
    const s=.62+rand()*.61;
    rocks.push(part(cyl(.11,.34,3.8*s), '#785553',{x:u,y:h+1.6*s,z:v}));
    for(let j=0;j<5;j++) {
      const k=j===0?0:1.04*s;
      rocks.push(oval(['#ffaaa6','#ffc469','#6ad9ca','#bb94e1','#bbf7ec','#ffe9b0'][idx],u+Math.sin(j*1.57)*k,h+(j?3.2+rand():4.5)*s,v+Math.cos(j*1.57)*k,1.67*s,1.37*s,1.54*s));
    }
  }
  batch(w,rocks).castShadow=true;
  const flowers=batch(w,detail);
  w.animated.push((dt,t,f)=>{flowers.visible=Math.hypot(f.x-x,f.z-z)<(w.q==='hoch'?82:w.q==='mittel'?47:27);});
  landmark(w,map.landmarks[idx],idx);
  cascade(w,x+r*.808,z+r*.59);
}

function landmark(w,{x,z},i) {
  const y=w.map.heightAt(x,z), p=[];
  const h=[4,5,3.6,6,9,5.2][i];
  for(let j=0;j<6;j++) {
    const a=j*tau/6,X=3.15*Math.sin(a),Z=3.15*Math.cos(a);
    for(const [v,r,H,c] of [[.06,.62,.75,indigo],[.49,.55,.16,gold],[h*.5,.34,h,ivory],[h-.3,.4,.32,teal],[h,.57,.26,gold]])
      p.push(part(cyl(r,r,H),c,{x:X,y:v,z:Z}));
    if(i===2 || i===3) p.push(gem(i===3?'#ffc459':'#a2edfe',X,h+1,Z,.5,1.26));
  }
  if(i===0 || i===4) {
    for(const [v,r,b,H,c] of [[h+.2,4,4.4,.4,gold],[h+1.6,1,4.3,2.65,teal],[h+3,.35,1.37,.7,indigo],[h+4,0,.42,2,gold]])
      p.push(part(cyl(r,b,H,12),c,{y:v}));
  }
  batch(w,p,x,y,z).castShadow=true;
  const jewel=batch(w,[gem('#5dedfc',0,0,0,.74),part(new T.TorusGeometry(1.45,.09,6,32),gold,{}),
    part(new T.TorusGeometry(1.8,.055,6,32),ivory,{rx:1.05})],x,y+2,z);
  w.animated.push((dt,t)=>{jewel.rotation.y=t*.66;jewel.position.y=y+h*.52+.32*Math.sin(t*1.8);});
}

function cascade(w,x,z) {
  const y=w.map.heightAt(x,z);
  const water=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v; uniform float time;
      void main(){
        float band=sin(v.x*110.+sin(v.y*14.+time*3.));
        float mist=smoothstep(.72,1.,sin(v.y*34.+time*6.+band*1.3));
        gl_FragColor=vec4(mix(vec3(.13,.74,.96),vec3(.95,1.,1.),mist*.56+band*.12+.18),smoothstep(.15,.83,v.y)*.87);
        #include <colorspace_fragment>
      }`
  });
  mesh(w.group,cyl(1.46,2.55,36,16),water,x,y-17.86,z);
  batch(w,Array.from({length:8},(_,i)=>oval('#c9ffff',x+Math.sin(i*.79)*1.25,y+.11,z+Math.cos(i*.79)*1.25,.67,.23,.47)));
  w.animated.push((dt,t)=>{water.uniforms.time.value=t;});
}

function bridges(w) {
  const parts=[];
  for(const [x,z,u,v] of BRIDGES) {
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
    const h=w.map.heightAt;
    for(let j=0;j<len;j++) {
      const X=x+dx*(j+.5),Z=z+dz*(j+.5),y=h(X,Z);
      const slope=h(X+dx*.5,Z+dz*.5)-h(X-dx*.5,Z-dz*.5);
      parts.push(part(box(dx?1.06:4.15,.22,dx?4.15:1.12),j%2?'#b46c45':'#d18b53',{x:X,y:y-.09,z:Z,rx:-dz*Math.atan(slope),rz:dx*Math.atan(slope)}));
    }
    for(const s of [-1,1]) {
      let last;
      for(let j=0;j<=len;j++) if(j%3===0 || j===len) {
        const X=x+dx*j+s*dz*1.97,Z=z+dz*j-s*dx*1.97,y=h(X,Z);
        parts.push(part(cyl(.12,.17,1.8),'#76453a',{x:X,y:y+.49,z:Z}),gem(gold,X,y+1.49,Z,.2));
        if(last) parts.push(beam(last,[X,y+1.2,Z],.063,ivory));
        last=[X,y+1.2,Z];
      }
    }
  }
  batch(w,parts).castShadow=true;
}

function atmosphere(w) {
  const sky=w.map.sky, rand=mulberry32(325);
  const skyGeo=new T.SphereGeometry(380,32,16);
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:'varying float h;void main(){h=position.y/380.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying float h;void main(){
      gl_FragColor=vec4(mix(vec3(.527,.745,.973),vec3(.08,.38,.84),smoothstep(-.16,.65,h)),1.);
      #include <colorspace_fragment>
    }`});
  const dome=mesh(w.group,skyGeo,mat);
  dome.renderOrder=-5;
  const clouds=[];
  for(let i=0;i<(sky?112:64);i++) {
    const x=sky?rand()*230-55:rand()*340,z=sky?rand()*230-55:rand()*340;
    const y=sky && i<90?-14-rand()*13:60+rand()*15;
    if(y>0 && sky && x>0 && z>0 && x<120 && z<150) continue;
    for(let j=0;j<4;j++) clouds.push(oval('#f8ffff',x+j*4,y+rand()*2,z+rand()*3,5+rand()*4,2+rand()*3,6));
  }
  const bank=batch(w,clouds);
  const count=bank.geometry.attributes.position.count;
  bank.material=new T.MeshBasicMaterial({vertexColors:true});
  if(sky) {
    // Vereinfacht dieselben Orientierungspunkte wie im Tal: Stadt, See, Berge.
    const land=[part(new T.BoxGeometry(450,1,450,28,1,28),'#75af8c',{x:60,y:-53,z:60}),oval('#52bcdf',101,-52,105,14,1,13)];
    for(let i=0;i<80;i++) {
      const a=i*2.4,d=rand()*16;
      const x=60+Math.sin(a)*d,z=98+Math.cos(a)*d;
      land.push(part(box(2,2,2),ivory,{x,y:-52,z}),part(cyl(.1,2,1.8,4),'#d57949',{x,y:-50,z,ry:.785}));
      land.push(part(cyl(.1,8+rand()*13,rand()*34,7),'#548584',{x:rand()*185-35,y:-52,z:rand()*85-18}));
    }
    const valley=batch(w,land);
    valley.userData.noSee=true;
    valley.material=new T.MeshLambertMaterial({vertexColors:true});
  }
  w.animated.push((dt,t)=>{
    dome.position.copy(w.s3d.camera.position);
    bank.geometry.setDrawRange(0,Math.floor(count*(w.q==='niedrig'?.48:w.q==='mittel'?.75:1)/3)*3);
    bank.position.x=Math.sin(t*.022)*12;
  });
}

function whaleBody(root,mat) {
  // Elliptische Querschnitte vom Schwanzansatz bis zur Stirn, mit hellem Bauch.
  const ribs=[[-23,.24,.25,1.3],[-21,1.6,1,1.1],[-17,2.1,1.8,.6],[-13,3.8,3.3,.15],
    [-9,5.7,4.7,0],[-4,7.7,6,0],[1,8.9,6.8,0],[6,9,7,0],[10,8.4,6.6,0],
    [13,7.2,5.6,.1],[15.4,5.35,4.3,.2],[17.3,3,2.5,.3],[18,.05,.05,.3]];
  const xyz=[],rgb=[],idx=[], N=40;
  for(const [z,r,h,cy] of ribs) for(let j=0;j<N;j++) {
    const k=xyz.length/3, a=j*tau/N,n=j===N-1?k-N+1:k+1;
    const c=new T.Color(j===12||j===28?'#61dbdb':j===13||j===27?'#f8d48d':j>13&&j<27?'#fff5de':'#245291');
    if(Math.cos(a)>0) c.lerp(new T.Color('#44b5cc'),Math.cos(a)**3*.88);
    xyz.push(r*Math.sin(a),cy+h*Math.cos(a),z);
    rgb.push(c.r,c.g,c.b);
    if(k>=N) idx.push(k-N,k,n,n,n-N,k-N);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  mesh(root,geo,mat);
  const p=[];
  for(const s of [-1,1]) {
    // Augen mit Goldfassung und Lichtreflex
    p.push(oval(gold,s*7.58,.22,12,.85,1.02,1.12),
      oval('#10254b',s*7.74,.22,12.16,.83,.94,1.03),
      oval('#32c6cd',s*8.15,.22,12.42,.51,.73,.77),
      oval('#13214a',s*8.32,.29,12.48,.46,.56,.63),
      oval(ivory,s*8.58,.53,12.67,.24,.26,.24));
    for(const [z,r,h,cy] of ribs.slice(2,9)) {
      p.push(gem('#b5fff6',s*r,cy+.32,z,.29,.62));
      for(let j=1;j<=3;j++) {
        const a=.31*j;
        p.push(gem(j===2?gold:'#a9ffff',s*r*Math.cos(a),cy+h*Math.sin(a),z,.17,.23));
      }
    }
    for(let i=0;i<4;i++) p.push(oval('#71eceb',s*(5.75-i*.54),4.4+i*.44,9,.24,.23,1.7,-s*.35,s*.47));
  }
  for(const [z,,h,cy] of ribs.slice(1,6)) p.push(gem(teal,0,h+cy,z,.8,1.3));
  p.push(part(new T.TorusGeometry(1.42,.24,7,26),gold,{x:0,y:6.97,z:5,rx:Math.PI/2}),
    oval(indigo,0,6.87,5,1.4,.22,1.4));
  mesh(root,merge(p),mat);
}

function whaleDeck(w) {
  const parts=[], h=w.map.heightAt;
  // Ein Band aus zwei Sternbildern weist vom Schwanz zum Kampfplatz.
  for(const s of [-1,1]) {
    let last;
    for(let i=0;i<22;i++) {
      const z=28+i*3,x=60+s*(8+Math.sin(i*.72)*1.8);
      const p=[x,h(x,z)+.08,z];
      if(last) parts.push(beam(last,p,.045,'#a8f4fa'));
      parts.push(gem(i%3?'#97e3ee':ivory,...p,i%3?.22:.49,.12));
      last=p;
    }
    for(let j=0;j<14;j++) {
      const z=28+j*4.85,x=60+s*(Math.sqrt(1-((z-60)/41)**2)*22-.68),y=h(x,z);
      parts.push(gem('#6bc9de',x,y,z,1.14,2.7+1.5*Math.sin(j)),gem(gold,x,y+1,z,.82,.4));
    }
  }
  for(let i=0;i<16;i++) {
    const x=60+Math.sin(i*tau/16)*10,z=39+Math.cos(i*tau/16)*10,y=h(x,z);
    parts.push(gem('#f6d391',x,y,z,.62,.44),gem('#9afffa',x,y+.32,z,.45,1.09));
  }
  batch(w,parts);
}

function whale(w,deck) {
  const root=new T.Group();
  w.group.add(root);
  const fins=[], tail=[];
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  if(!deck) whaleBody(root,mat);
  else {
    whaleDeck(w);
    mesh(root,oval('#3186b5',0,-.7,-16,3.8,2.4,6.6),mat);
  }
  for(const s of [-1,1]) {
    fins.push(oval('#4387c4',s*11,-.32,-1,8.4,1.35,3,s*.12,s*.54),
      oval('#91e4f2',s*11,-.68,-.76,8.4,1.13,3,s*.12,s*.54));
    tail.push(oval(teal,s*4,0,-3,6,.86,2.4,s*.24,s*.56),oval('#93d8ef',s*4,-.17,-2.65,6,.7,2.4,s*.24,s*.56));
    for(let i=0;i<5;i++) fins.push(gem('#baf8ff',s*(9+i*1.35),.2+i*.14,-i*.73,.24,.14));
  }
  const fin=mesh(root,merge(fins),mat),fluke=mesh(root,merge(tail),mat,0,1,-21);
  root.traverse(o=>{o.userData.noSee=true;});
  if(deck) {
    root.position.set(60,0,60);
    root.scale.set(2.4,1,2.2);
    root.rotation.y=Math.PI;
  }
  let shadow;
  if(!deck) {
    root.visible=false;
    const g=new T.PlaneGeometry(24,49,12,24).rotateX(-Math.PI/2);
    shadow=mesh(w.group,g,new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.04,.09,.16,.52*(1.-smoothstep(.26,.5,length(v-.5))));}'}));
    shadow.visible=false;
  }
  w.animated.push((dt,t,f)=>{
    if(!deck) {
      root.visible=shadow.visible=!!w.whale;
      if(!w.whale) return;
      const {x,z,yaw}=whaleAt(Date.now()+w.clock-w.whale);
      root.position.set(x,29+Math.sin(t*.73),z);
      root.rotation.y=yaw;
      shadow.position.set(x,0,z);
      shadow.rotation.y=yaw;
      shadow.visible=Math.hypot(f.x-x,f.z-z)<80;
      if(shadow.visible) {
        const pos=shadow.geometry.attributes.position;
        for(let i=0;i<pos.count;i++) {
          const X=pos.getX(i),Z=pos.getZ(i),c=Math.cos(yaw),s=Math.sin(yaw);
          pos.setY(i,w.map.heightAt(x+X*c+Z*s,z+Z*c-X*s)+.14);
        }
        pos.needsUpdate=true;
      }
    }
    fluke.rotation.x=.4*Math.sin(t*1.52);
    fluke.position.y=(deck?0:1)+.95*Math.sin(t*1.52-.44);
    fin.position.y=Math.cos(t*1.4)*.72;
  });
}
function updraft(w,{x,z}) {
  const y=w.map.heightAt(x,z);
  const p=[];
  for(let i=0;i<3;i++) {
    const curve=[];
    for(let j=0;j<=32;j++) {
      const a=i*tau/3+j*.15,r=1.87-.61*Math.sin(j/10);
      curve.push(new T.Vector3(r*Math.sin(a),j*.16,r*Math.cos(a)));
    }
    p.push(part(new T.TubeGeometry(new T.CatmullRomCurve3(curve),32,.057,4),i===0?ivory:'#78f7ff'));
    p.push(gem('#fff3bc',curve[32].x,5.3,curve[32].z,.21,.45));
  }
  const m=batch(w,p,x,y,z);
  m.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.81,depthWrite:false});
  const ring=new T.MeshBasicMaterial({color:'#66fbff',side:T.DoubleSide});
  mesh(w.group,new T.RingGeometry(1.76,2,36),ring,x,y+.16,z).rotation.x=-Math.PI/2;
  w.animated.push((dt,t,f)=>{
    m.visible=Math.hypot(f.x-x,f.z-z)<70;
    m.rotation.y=-t*1.55;
    m.position.y=y+.22+.22*Math.sin(t*3);
  });
}
export function buildAir(w) {
  if(w.map.sky) {
    w.s3d.setMood('overworld');
    if(w.map.id==='wal') {
      island(w,60,60,22,41,0,true);
      whale(w,true);
    } else {
      ISLES.forEach(([x,z,r],i)=>island(w,x,z,r,r,i,false));
      bridges(w);
    }
  } else whale(w,false);
  for(const a of w.map.lifts) updraft(w,a);
  atmosphere(w);
}
