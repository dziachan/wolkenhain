// Prüft die GLB-Modelle am echten Spielerrig. Aufruf bei laufendem Server: node tools/gear-test.mjs 8091
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://localhost:${Number(process.argv[2] || 8091)}/client/?lokal`);
  const result = await page.evaluate(async () => {
    const { loadAvatars, makeAvatar, HAIR_STYLES_3D, renderWeaponIcon } = await import('./render/avatar.js');
    const { ITEMS } = await import('../shared/data/items.js');
    await loadAvatars();
    const check = (v, label) => { if (!v) throw new Error(label); };
    const bySlot = slot => Object.values(ITEMS).filter(d => d.slot === slot);
    const weapons = bySlot('weapon'), bodies = bySlot('body'), boots = bySlot('feet'), hats = bySlot('head');
    const models = new Set(), cuts = new Map(), hair = new Map();
    const av = makeAvatar({});
    const empty = av.mesh.geometry;
    const onBone = key => av.attached.filter(o => o.parent === av.bones['mixamorig' + key]);
    const modeled = o => !!o.geometry?.attributes.color;
    const step = dt => {
      av.update(dt);
      av.root.updateMatrixWorld(true);
      for (const o of av.attached) check(o.matrixWorld.elements.every(Number.isFinite), o.name || 'Transformation');
    };
    for (const [i, d] of weapons.entries()) {
      const w = d.look.w;
      const body = bodies[i % bodies.length], feet = boots[i % boots.length];
      const both = w === 'knuckle' || w === 'greatsword';
      av.setLook({ weapon: d.look, cls: d.cls?.[0], body: body.look, wu: 6,
        feet: { ...feet.look, tier: feet.lvl >= 12 ? 2 : 0 } });
      step(0.35);
      check(av.weapon.children.some(modeled), d.name);
      models.add(av.weapon.children[0].geometry);
      check(onBone('LeftHand').length === Number(both || w === 'bow'), d.name + ' links');
      check(onBone('RightHand').length === Number(w !== 'bow'), d.name + ' rechts');
      check(!!av.secondFist === (w === 'knuckle') && !!av.leftGlow === !!av.secondFist, d.name);
      const cut = both ? 'beide' : w === 'bow' ? 'links' : 'rechts';
      if (!cuts.has(cut)) cuts.set(cut, av.mesh.geometry);
      check(av.mesh.geometry === cuts.get(cut) && av.mesh.geometry === av.bodyOutline.geometry, d.name);
      check(av.mesh.geometry.index.count < empty.index.count, d.name);
      check(av.attached.some(o => o.isSkinnedMesh && modeled(o) && o.skeleton === av.mesh.skeleton), body.name);
      for (const side of ['Left', 'Right']) for (const part of ['Leg', 'Foot']) {
        check(onBone(side + part).some(modeled), feet.name);
      }
      const icon = renderWeaponIcon(d.look, 96);
      const rgba = icon.getContext('2d').getImageData(0, 0, icon.width, icon.height).data;
      check(rgba.some((v, j) => j % 4 === 3 && v > 0), d.name + ' Symbol');
      av.setBase('run');
      step(0.36);
      av.setBase('idle');
      step(0.42);
      const combat = makeAvatar({ weapon: d.look, body: body.look, feet: feet.look });
      combat.update(0.35);
      combat.attack('auto');
      combat.update(0.27);
      combat.root.updateMatrixWorld(true);
      check(combat.weapon.matrixWorld.elements.every(Number.isFinite), d.name + ' Angriff');
      combat.dispose();
    }
    check(models.size === weapons.length, 'Fehlendes oder geteiltes Waffenmodell');
    check(new Set(cuts.values()).size === 3, 'Unterschiedliche Handpositionen');
    for (const hs of HAIR_STYLES_3D.keys()) {
      for (const h of [null, ...hats]) {
        av.setLook({ hs, head: h?.look });
        step(0.2);
        const parts = onBone('Head');
        check(modeled(parts[0]) && (!h || parts.length > 1), HAIR_STYLES_3D[hs]);
        if (!h) hair.set(hs, parts[0].geometry);
        if (h?.look.h === 'helm') check(parts[0].geometry !== hair.get(hs), h.name);
        check(av.mesh.geometry === empty && !av.weapon && !av.secondFist, 'Ablegen');
      }
    }
    check(new Set(hair.values()).size === HAIR_STYLES_3D.length, 'Fehlende Frisur');
    av.dispose();
    return { Waffen: models.size, Oberteile: bodies.length, Schuhe: boots.length,
      Frisuren: HAIR_STYLES_3D.length, Kopfbedeckungen: hats.length };
  });
  assert.deepEqual(errors, []);
  console.log('Anprobe bestanden', result);
} finally {
  await browser.close();
}
