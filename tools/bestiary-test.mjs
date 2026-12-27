// Vollständigkeit des Blender-Exports, Bewegungen und Modellansicht.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { MOBS } from '../shared/data/mobs.js';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[];
try {
  const page=await browser.newPage({locale:'de-DE',viewport:{width:1150,height:840}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text());});
  await page.goto('http://localhost:'+(process.argv[2]||8091)+'/client/bestiarium.html#fenrik');
  await page.waitForSelector('select:enabled');
  assert.equal(await page.locator('option').count(),Object.values(MOBS).filter((d) => d.kind !== 'ice').length);
  assert.equal(await page.locator('h2').textContent(),MOBS.fenrik.name);
  const stats=await page.evaluate(async()=>{
    const {Mob3D}=await import('./render/mob3d.js');
    const {MOBS}=await import('../shared/data/mobs.js');
    const {Box3,Vector3}=await import('three');
    let triangles=0,joints=0;
    for(const def of Object.values(MOBS).filter((d) => d.kind !== 'ice')){
      const model=new Mob3D(def),copy=new Mob3D(def);
      if(!model.sculpted || !model.meshes.length) throw Error(def.name+' fehlt');
      if(!model.body.getObjectByName('body')) throw Error(def.name+' Körper fehlt');
      for(const [j,m] of model.meshes.entries()) {
        if(m.geometry!==copy.meshes[j].geometry || m.parent===copy.meshes[j].parent) throw Error(def.name+' Gelenke');
        if(!m.geometry.attributes.color || !m.geometry.attributes.normal) throw Error(def.name+' Farben');
        triangles+=m.geometry.index.count/3;
        joints++;
      }
      model.root.scale.setScalar(1);
      model.t=0;
      const bounds=new Box3().setFromObject(model.root,true);
      if(Math.abs(bounds.max.y+(model.gait==='float'?.37:0)-model.height)>.01 || bounds.min.y+(model.gait==='float'?.37:0)<-.05)
        throw Error(def.name+' Höhenprüfung');
      const dims=bounds.getSize(new Vector3());
      if(dims.x<.4 || dims.z<.3 || dims.y<.56) throw Error(def.name+' zu klein');
      model.attack();
      for(let i=0;i<120;i++){
        if(i===17) model.knock(1,1);
        model.update(.025,i>=47 && i<113?'dead':'live',i<42,i*.05,25*i);
        model.root.updateMatrixWorld(true);
        for(const m of model.meshes) if(!m.matrixWorld.elements.every(Number.isFinite)) throw Error(def.name+' ungültige Pose');
      }
      if(model.pivot.scale.y!==1 || copy.atkT!==-1) throw Error(def.name+' Wiederbelebung');
    }
    return {triangles,joints};
  });
  const shot=async name=>{if(process.argv[3]) await page.screenshot({path:process.argv[3]+'/'+name+'.png'});};
  await shot('fenrik');
  await page.click('#walk');
  await page.click('#attack');
  await page.click('#rotate');
  assert.equal(await page.getAttribute('#walk','aria-pressed'),'true');
  await page.click('#next');
  await page.click('#prev');
  assert.equal(await page.locator('select').inputValue(),'fenrik');
  await page.selectOption('select','nerissa');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(500);
  await shot('nerissa');
  await page.setViewportSize({width:844,height:390});
  await page.selectOption('select','orkan');
  await page.waitForTimeout(500);
  await shot('orkan');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),844);
  assert.deepEqual(errors,[]);
  console.log(Object.values(MOBS).filter((d) => d.kind !== 'ice').length,'Modelle geprüft.',stats.joints,'Teile,',stats.triangles,'Dreiecke.');
} finally { await browser.close(); }
