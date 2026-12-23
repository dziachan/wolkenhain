// Eigene Modellansicht, ohne Login, Netzwerkspiel oder Änderungen am Spielstand.
import * as T from 'three';
import { loadBestiary } from './render/bestiary.js';
import { Mob3D } from './render/mob3d.js';
import { MOBS } from '../shared/data/mobs.js';

const $ = s => document.querySelector(s);
const stage = $('#stage'), menu = $('select');
const all = Object.values(MOBS).filter((d) => d.kind !== 'ice');   // der Eisblock von Glazius ist kein Monster
const renderer = new T.WebGLRenderer({ alpha:true, antialias:true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
stage.append(renderer.domElement);
const scene = new T.Scene();
const cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80);
const key = new T.DirectionalLight('#fff0dd', 2.45);
key.position.set(-4, 7, 5);
scene.add(key, new T.HemisphereLight('#fffaf1','#bbbdd9',1.96));

const pedestal = new T.Group();
scene.add(pedestal);
function disc(radius, y, height, color) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius*.98, height, 64),new T.MeshStandardMaterial({color}));
  mesh.position.y = y-height/2;
  pedestal.add(mesh);
}
disc(1.19, -.105, .096, '#244367');
disc(1.23, -.077, .035, '#f4c578');
disc(1.25, -.024, .061, '#2f6375');
disc(1.22, -.016, .018, '#ffdb91');
disc(1.20, -.005, .016, '#53928f');
const shade = new T.Mesh(new T.CircleGeometry(.65,32),new T.MeshBasicMaterial({color:'#11243b',transparent:true,opacity:.32}));
shade.rotation.x = -Math.PI/2;
shade.scale.y = .68;
pedestal.add(shade);
for(let i=0;i<16;i++){
  const a=i*Math.PI/8;
  const star=new T.Mesh(new T.OctahedronGeometry(i%4?.039:.078),new T.MeshBasicMaterial({color:'#ffde91'}));
  star.scale.set(.73,.19,1.34);
  star.rotation.y=a;
  star.position.set(Math.sin(a)*1.07,0,Math.cos(a)*1.07);
  pedestal.add(star);
}

let current, yaw, pitch, walking, rotating, last = performance.now(), drag;
function setSpin(v) {
  rotating = v;
  $('#rotate').setAttribute('aria-pressed',String(v));
}
function reset() {
  yaw = -.31;
  pitch = .225;
  setSpin(false);
  walking = false;
  $('#walk').setAttribute('aria-pressed','false');
}
function choose(index) {
  const i = (index+all.length)%all.length;
  const def = all[i];
  if(current) scene.remove(current.root);
  current = new Mob3D(def);
  // Bei gleicher Bühne bleiben auch die kleinsten Gegner gut erkennbar.
  current.root.scale.setScalar(1);
  const box = new T.Box3().setFromObject(current.root, true);
  const extent = box.getSize(new T.Vector3());
  current.root.scale.setScalar(Math.min(1.94/current.height, 2.32/extent.x, 2.35/extent.z));
  scene.add(current.root);
  reset();
  menu.selectedIndex=i;
  const kind=({mini:'Zwischenboss',final:'Endboss',world:'Weltboss'})[def.boss] || (def.rare?'Selten':'Monster');
  $('#meta').textContent=String(i+1).padStart(2,'0')+' / '+all.length+'   ✦   '+kind+' · Stufe '+def.lvl;
  $('h2').textContent=def.name;
  history.replaceState(null,'','#'+def.id);
}
function resize() {
  const w=stage.clientWidth, h=Math.max(1,stage.clientHeight);
  renderer.setSize(w,h,false);
  const half=Math.max(1.42,1.48*h/w);
  cam.top=half;cam.bottom=-half;cam.right=half*w/h;cam.left=-cam.right;
  cam.updateProjectionMatrix();
}
function render(now) {
  const dt=Math.min(.06,(now-last)/1000);
  last=now;
  if(rotating) yaw+=dt*.69;
  current.update(dt,'live',walking,yaw,now);
  pedestal.rotation.y=yaw;
  cam.position.set(0,.805+8*Math.sin(pitch),8*Math.cos(pitch));
  cam.lookAt(0,.805,0);
  renderer.render(scene,cam);
  requestAnimationFrame(render);
}

async function start() {
  if(await loadBestiary()!==all.length) throw Error('Bestiarium unvollständig');
  for(const d of all) menu.add(new Option(d.name,d.id));
  menu.disabled=false;
  const id=location.hash.slice(1)||'puschel';
  choose(Math.max(0,all.findIndex(d=>d.id===id)));
  menu.onchange=()=>choose(menu.selectedIndex);
  $('#prev').onclick=()=>choose(menu.selectedIndex-1);
  $('#next').onclick=()=>choose(menu.selectedIndex+1);
  $('#rotate').onclick=()=>setSpin(!rotating);
  $('#walk').onclick=e=>e.currentTarget.setAttribute('aria-pressed',String(walking=!walking));
  $('#attack').onclick=()=>current.attack();
  $('#reset').onclick=reset;
  stage.onpointerdown=e=>{
    stage.setPointerCapture(e.pointerId);
    drag=e;
    setSpin(false);
  };
  stage.onpointermove=e=>{
    if(!drag||drag.pointerId!==e.pointerId) return;
    yaw+=(e.clientX-drag.clientX)*.013;
    pitch=Math.max(.07,Math.min(1.15,pitch+(e.clientY-drag.clientY)*.008));
    drag=e;
  };
  stage.onlostpointercapture=()=>{drag=null;};
  window.onkeydown=e=>{
    if(e.target===menu) return;
    if(e.key==='ArrowRight') choose(menu.selectedIndex+1);
    if(e.key==='ArrowLeft') choose(menu.selectedIndex-1);
  };
  new ResizeObserver(resize).observe(stage);
  resize();
  requestAnimationFrame(render);
}
start().catch(e=>{ $('#meta').textContent='Laden fehlgeschlagen · Bitte neu laden'; console.error(e); });
