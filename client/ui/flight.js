import { FLIGHT_LEVEL } from '../../shared/data/mounts.js';
import { whaleAt, WHALE_DURATION } from '../../shared/sky.js';

export class Flight {
  constructor(g) {
    this.g=g;
    this.pad={};
    const dock=this.dock=document.createElement('div');
    dock.className='air-dock';
    g.hud.root.append(dock);
    const button=(name,action)=>{
      const b=document.createElement('button');
      b.textContent=name;
      b.hidden=true;
      b.onclick=()=>g.send(action);
      dock.append(b);
      return b;
    };
    this.fly=button('Fliegen · V',{t:'fly'});
    this.lift=button('Aufwind',{t:'lift'});
    this.board=button('Zum Wolkenwal',{t:'lift',wal:true});
    this.fly.title='V · Ab Stufe 20 auf dem Frostdrachen oder der Flugwolke';
    this.hint=document.createElement('span');
    dock.append(this.hint);
    this.touch=document.createElement('div');
    this.touch.className='air-touch';
    this.touch.hidden=true;
    g.hud.root.append(this.touch);
    for(const [key,text,title] of [['a','←','Links'],['w','↑','Vorwärts'],['d','→','Rechts'],['s','↓','Zurück'],[' ','＋','Steigen'],['shift','−','Sinken']]) {
      const b=document.createElement('button');
      b.textContent=text;
      b.setAttribute('aria-label',title);
      this.touch.append(b);
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.pad[key]=true;};
      b.onlostpointercapture=()=>{this.pad[key]=false;};
    }
    const cv=g.s3d.canvas;
    let drag;
    cv.addEventListener('pointerdown',e=>{
      if(!this.air || e.pointerType==='mouse') return;
      cv.setPointerCapture(e.pointerId);
      drag=e;
    });
    cv.addEventListener('pointermove',e=>{
      if(!drag || drag.pointerId!==e.pointerId) return;
      g.s3d.rotate(e.clientX-drag.clientX,e.clientY-drag.clientY);
      drag=e;
    });
    cv.addEventListener('lostpointercapture',()=>{drag=null;});
    window.addEventListener('blur',()=>{this.pad={};g.keys={};});
  }

  sync(m) {
    const g=this.g;
    g.world.clock=m.time-Date.now();
    g.world.whale=m.whale;
    for(const e of this.others||[]) e.airY=null;
    this.others=[];
    let own;
    for(const a of m.air||[]) {
      const e=g.ents.get(a[0]);
      if(e===g.me) own=a;
      else if(e) { e.airY=a[3]; this.others.push(e); }
    }
    if(!this.air && own) {
      this.view=[g.s3d.distTarget,g.s3d.tilt];
      g.s3d.distTarget=23;
      g.s3d.tilt=-.42;
      g.intent=g.path=null;
      g.setTarget(null);
      g.hud.hideDialogs();
      g.hud.note('Flugmodus · Landen mit V · Kampf nur am Boden');
    }
    if(this.air && !own) {
      [g.s3d.distTarget,g.s3d.tilt]=this.view;
      if(g.me) g.me.airY=null;
      this.pad={};
    }
    this.air=own;
    cvTouch(g.s3d.canvas,!!own);
    const map=g.map, alive=g.isAlive();
    const near=alive && map.lifts?.some(a=>Math.hypot(a.x-g.px,a.z-g.pz)<(own?9:5.5));
    if(this.touch.hidden!==!own) this.touch.hidden=!own;
    g.hud.root.classList.toggle('flying',!!own);
    this.fly.hidden=!alive || map.isDungeon || map.id==='wal' || !(g.data?.lvl>=FLIGHT_LEVEL);
    const flightLabel=own ? own[5]?'Abbrechen · V':'Landen · V':'☁ Fliegen · V';
    if(this.fly.textContent!==flightLabel) this.fly.textContent=flightLabel;
    this.lift.hidden=!near;
    const liftLabel=map.sky?'↓ Ins Tal':'↑ Himmelsgärten';
    if(this.lift.textContent!==liftLabel) this.lift.textContent=liftLabel;
    const age=m.time-m.whale, w=m.whale && whaleAt(age);
    g.world.whalePosition=w;
    this.board.hidden=!(w && map.id==='welt' && ((near && !own) || (own?.[3]>=20 && Math.hypot(w.x-g.px,w.z-g.pz)<18)));
    const remaining=Math.ceil((WHALE_DURATION-age)/60000);
    const hint=own?'WASD · Maus ziehen · Leertaste ↑ Shift ↓  ·  '+Math.round(own[3])+' m':
      w && !map.isDungeon && map.id!=='himmel'?'Wolkenwal · '+remaining+' Min.'+(map.sky?'':' · Windtore'): '';
    if(this.hint.textContent!==hint) this.hint.textContent=hint;
  }

  move(dt) {
    const g=this.g, a=this.air;
    const k=x=>+(!!g.keys[x]||!!this.pad[x]);
    const i=k('d')-k('a'), j=k('w')-k('s'), yaw=g.s3d.yaw;
    const dx=Math.cos(yaw)*i-Math.sin(yaw)*j,dz=-Math.sin(yaw)*i-Math.cos(yaw)*j;
    const dy=k(' ')-k('shift');
    if(!this.sent || performance.now()-this.sent>65) {
      this.sent=performance.now();
      g.send({t:'steer',dx,dz,dy,yaw:yaw+Math.PI});
    }
    const t=1-Math.exp(-dt*15);
    g.me.rx=g.px+=(a[1]-g.px)*t;
    g.me.rz=g.pz+=(a[2]-g.pz)*t;
    g.me.airY=(g.me.airY??a[3])*(1-t)+a[3]*t;
    g.me.f=yaw+Math.PI;
    g.me.moving=!!(i||j);
  }
}
function cvTouch(cv,on) { cv.style.touchAction=on?'none':''; }
