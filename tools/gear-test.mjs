// Prüft die GLB-Modelle am echten Spielerrig. Aufruf bei laufendem Server: node tools/gear-test.mjs 8091
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ locale: 'de-DE' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://localhost:${Number(process.argv[2] || 8091)}/client/?lokal`);
  const test = g => page.evaluate(async g => {
    const { loadAvatars, makeAvatar, riderY, renderWeaponIcon, renderMountIcon } = await import('./render/avatar.js');
    const { ITEMS, canUseItem } = await import('../shared/data/items.js');
    const { Box3, Vector3, Scene } = await import('three');
    const { Game } = await import('./game.js');
    const { PlayerEnt } = await import('./render/entity.js');
    const { ST_CAST } = await import('../shared/constants.js');
    const { MOUNTS } = await import('../shared/data/mounts.js');
    const { Mount, loadMounts } = await import('./render/mount.js');
    await loadMounts();
    const { COSTUMES } = await import('../shared/data/costumes.js');
    const { SETS } = await import('../shared/data/sets.js');
    const { clips } = await loadAvatars();
    const check = (v, label) => { if (!v) throw new Error(label); };
    const bySlot = slot => Object.values(ITEMS).filter(d => d.slot === slot);
    const weapons = bySlot('weapon'), bodies = bySlot('body'), boots = bySlot('feet'), hats = bySlot('head');
    const models = new Set(), cuts = new Map();
    const av = makeAvatar({ g });
    const dress = look => av.setLook({ g, ...look });
    check(av.figure && av.mesh.skeleton.bones.length === 56, 'Spielerskelett ' + g);
    check(av.mesh.geometry.attributes.position.count === (g === 'm' ? 2551 : 2937), 'Körper ' + g);
    const empty = av.mesh.geometry;
    // Unter Hüten liegt die Frisur eng an, ohne dass der Körper Punkte verliert
    const underHat = () => av.mesh.geometry.attributes.position !== av.figure.full.attributes.position && av.mesh.geometry.attributes.uv === av.figure.full.attributes.uv
      && av.mesh.geometry.attributes.position.count === av.figure.full.attributes.position.count;
    const onBone = key => av.attached.filter(o => !o.isSprite && o.parent === av.bones['mixamorig' + key]);
    const modeled = o => !!o.geometry?.attributes.color;
    const step = dt => {
      av.update(dt);
      av.root.updateMatrixWorld(true);
      for (const o of av.attached) check(o.matrixWorld.elements.every(Number.isFinite), o.name || 'Transformation');
    };
    // Geometrie, Farbtextur und Frisureinzug müssen beim Umschalten gemeinsam wechseln.
    const texture = av.mesh.material.map;
    av.setLook({ g: g === 'm' ? 'f' : 'm' });
    check(av.mesh.geometry !== empty && av.mesh.material.map !== texture, 'Modellwechsel');
    dress({ hs: 6 });
    const fullHair = av.mesh.geometry;
    check(fullHair === empty && av.mesh.material.map === texture, 'Originalfrisur');
    for (const hat of hats) {
      dress({ hs: 6, head: hat.look });
      if (hat.look.h === 'helm') check(underHat(), 'Spitzen unter dem Helm');
      check(av.bodyOutline.geometry === av.mesh.geometry, 'Kontur ' + hat.name);
    }
    dress({ hs: 6, cls: 'krieger', body: ITEMS.ritterruestung.look, weapon: ITEMS.kurzschwert.look });
    const animations = Object.keys(clips);
    check(animations.length >= 25, 'Fehlende Bewegungen');
    for (const key of animations) {
      const action = av.action(key);
      check(action && action.getClip().duration > 0, 'Animation ' + key);
      av.mixer.stopAllAction();
      action.reset().play();
      for (let frame = 0; frame < 5; frame++) {
        step(action.getClip().duration / 5);
        const box = new Box3().setFromObject(av.mesh, true);
        check(!box.isEmpty() && box.getSize(new Vector3()).length() < 5, 'Körpermaße ' + key);
        for (const bone of av.mesh.skeleton.bones) check(bone.matrixWorld.elements.every(Number.isFinite), key + bone.name);
      }
    }
    av.mixer.stopAllAction();
    av.setBase('run');
    step(.25);
    av.setBase('idle');
    step(.25);
    // Nach dem letzten Treffer darf kein Rest des Angriffs die Beine oder das Bogenziel festhalten.
    const game = Object.assign(Object.create(Game.prototype), {
      labelLayer: document.createElement('div'), s3d: { scene: new Scene(), yaw: 0 },
      map: { walkable: () => true, heightAt: () => 0 }, vit: [1], myId: 1, lastSend: Infinity,
      hud: { setTarget() {} }, sound: { play() {} }, send() {},
    });
    for (const id of ['kurzschwert', 'zweihaender', 'eisenfaeuste', 'wolkenreisser', 'sternenstab', 'lichtzepter']) {
      const player = new PlayerEnt(game, { id: 1, k: 'p', x: 0, z: 0, look: { g, weapon: ITEMS[id].look } });
      const rig = player.avatar;
      const tick = dt => player.update(dt, performance.now());
      tick(.3);
      const enemy = { id: 2, k: 'm', rx: 2.9, rz: 0 };
      Object.assign(game, { me: player, ents: new Map([[1, player], [2, enemy]]), keys: {}, px: 0, pz: 0,
        target: enemy, intent: { kind: 'attack', e: enemy }, attacking: true, path: [[enemy.rx, enemy.rz]] });
      game.onAtk({ s: 1, d: 2 });
      game.stepMe(.016);
      tick(.18);
      check(!player.moving && rig.shot, id + ' bestätigter Schlag beim Anlaufen');
      enemy.dead = true;
      game.keys.a = true;
      check(game.stepMe(1 / 60) && !game.target && !game.attacking, id + ' nach dem Sieg loslaufen');
      player.st = ST_CAST; // Die letzte Servermeldung zeigt noch den Zauber.
      tick(1 / 60);
      const running = rig.acts[rig.baseClip('run')];
      check(!rig.shot && rig.cur === running && running.time > 0 && player.f === -Math.PI / 2, id + ' erster Laufschritt');
      player.st = 0;
      player.hurt();
      player.play('attack', 380);
      tick(.08);
      check(rig.cur === running && running.getEffectiveWeight() > .99 && !rig.aiming, id + ' Laufen trotz Treffer');
      player.moving = false;
      tick(.1);
      check(!rig.shot && rig.cur === rig.acts[rig.baseClip('idle')], id + ' kein später Schlag');
      player.dispose();
    }
    // Die Schrittmeldung muss abwechselnd vom linken und rechten Stiefel kommen.
    for (const id of ['kurzschwert', 'zweihaender', 'wolkenreisser']) {
      const runner = makeAvatar({ g, weapon: ITEMS[id].look, feet: ITEMS.wanderstiefel.look });
      runner.setBase('run');
      runner.update(.3);
      const duration = runner.cur.getClip().duration;
      for (const [speed, frames] of [[1, 100], [.6, 12], [1.25, 9]]) {
        runner.setBase('run', speed);
        runner.cur.time = 0;
        let contacts = 0;
        for (let frame = 0; frame < 3 * frames; frame++) {
          runner.update(duration / (frames * speed));
          if (!runner.footfall) continue;
          if (frames === 100) {
            runner.root.updateMatrixWorld(true);
            const foot = runner.bones[contacts % 2 ? 'mixamorigRightFoot' : 'mixamorigLeftFoot'];
            const height = new Box3().setFromObject(foot, true).min.y;
            check(Math.abs(height) < .05, id + ' Bodenkontakt ' + height);
          }
          contacts++;
        }
        check(contacts === 6, id + ' Schritte ' + contacts);
      }
      runner.setBase('idle');
      for (let i = 0; i < 10; i++) {
        runner.update(.1);
        check(!runner.footfall, id + ' Stand');
      }
      runner.dispose();
    }
    const mountModels = new Set();
    for (const id of Object.keys(MOUNTS)) {
      const mount = new Mount(id), second = new Mount(id);
      mountModels.add(mount.rig.mesh.geometry);
      check(mount.rig.bones.head !== second.rig.bones.head && mount.rig.mesh.geometry === second.rig.mesh.geometry, id + ' unabhängige Gelenke');
      second.dispose();
      const icon = renderMountIcon(id);
      const pixels = icon.getContext('2d').getImageData(0, 0, icon.width, icon.height).data;
      check(pixels.some((v, i) => i % 4 === 3 && v > 0), id + ' Stallvorschau');
      const D = mount.D;
      check([D.chest, ...D.front, D.neck, D.head, ...(D.ears || []), ...D.tail].every(n => mount.rig.bones[n]), id + ' Reitmodell');
      const rider = makeAvatar({ g: 'm', cls: 'krieger', weapon: weapons[0].look, body: bodies[0].look });
      rider.root.position.set(0, riderY(mount.ride), 0);
      mount.bob.add(rider.root); rider.ride = mount.ride; rider.setBase('idle');
      const at = n => rider.bones['mixamorig' + n].getWorldPosition(new Vector3());
      const sit = (moving) => {
        mount.update(1 / 30, moving); rider.update(1 / 30); mount.root.updateMatrixWorld(true);
        const seat = mount.bob.getWorldPosition(new Vector3()), hip = at('LeftUpLeg').add(at('RightUpLeg')).multiplyScalar(.5);
        check(hip.distanceTo(seat) < .3, id + ' Hüfte auf dem Rücken ' + hip.distanceTo(seat).toFixed(2));
        for (const [i, side] of ['Right', 'Left'].entries()) {
          const foot = at(side + 'Foot'), hand = mount.bob.worldToLocal(at(side + 'Hand')).distanceTo(mount.ride.grip[i]);
          check(foot.y > .1 && Math.abs(foot.x) > .4, id + ' Fuß an der Flanke ' + foot.toArray().map(v => v.toFixed(2)));
          check(hand < .16, id + ' Hand im Fell ' + hand.toFixed(2));
        }
      };
      for (let i = 0; i < 20; i++) sit(false);
      for (let i = 0; i < 40; i++) sit(true);
      check(rider.weapon.userData.hand, id + ' Waffe auf dem Rücken');
      rider.ride = false; rider.update(.1);
      check(!rider.weapon.userData.hand && rider.weapon.parent === rider.bones.mixamorigRightHand, id + ' Waffe wieder in der Hand');
      rider.dispose?.(); rider.root.removeFromParent();
      mount.move = 1;
      let contacts = 0;
      for (let i = 0; i < 121; i++) {
        mount.update(mount.rig.run.getClip().duration / mount.D.tempo / 60, true);
        if (mount.footfall) contacts++;
      }
      check(contacts === 4, id + ' Landungen');
      mount.update(.1, false);
      check(!mount.footfall, id + ' Stand');
      mount.dispose();
    }
    check(mountModels.size === 3, 'Drei verschiedene Reittiere');
    for (const [i, d] of weapons.entries()) {
      const w = d.look.w;
      const body = bodies[i % bodies.length], feet = boots[i % boots.length];
      const both = w === 'knuckle' || w === 'greatsword' || (d.cls?.[0] === 'krieger' && ['sword', 'club'].includes(w));
      dress({ weapon: d.look, cls: d.cls?.[0], body: body.look, wu: 6,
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
      if (w === 'scepter') {
        check(d.cls?.length === 1 && canUseItem(d, { cls: 'priester', level: d.lvl }), d.name + ' Klassenbindung');
        const geo = av.weapon.children[0].geometry;
        geo.computeBoundingBox();
        check(geo.boundingBox.min.y < -.7 && geo.boundingBox.max.y > .7, d.name + ' Doppelkopf');
      }
      if (w === 'bow') {
        const points = av.weapon.children[0].geometry.attributes.position;
        for (const link of av.weapon.userData.string) {
          const p = new Vector3();
          let gap = Infinity;
          for (let j = 0; j < points.count; j++) {
            gap = Math.min(gap, p.fromBufferAttribute(points, j).distanceTo(link.userData.end));
          }
          check(gap < .028, 'Sehnenkerbe ' + d.name);
        }
      }
      if (w === 'bow' || w === 'scepter') {
        for (const pose of ['idle', 'sit', 'run']) {
          av.setBase(pose);
          for (let j = 0; j < 20; j++) {
            step(.04);
            const box = new Box3().setFromObject(av.weapon.children[0], true);
            check(box.min.y > 0, d.name + ' berührt den Boden bei ' + pose);
          }
        }
      }
      av.setBase('run');
      step(0.36);
      av.setBase('idle');
      step(0.42);
      const combat = makeAvatar({ g, weapon: d.look, body: body.look, feet: feet.look });
      combat.update(0.35);
      combat.attack(w === 'bow' && i % 2 ? 'cast' : 'auto', .7, 500);
      combat.update(0.27);
      combat.root.updateMatrixWorld(true);
      check(combat.weapon.matrixWorld.elements.every(Number.isFinite), d.name + ' Angriff');
      if (w === 'knuckle') {
        check(d.cls?.length === 1 && canUseItem(d, { cls: 'faust', level: d.lvl }), d.name + ' Klassenbindung');
        check(!canUseItem(d, { cls: 'faust', level: d.lvl - 1 }), d.name + ' Mindeststufe');
        for (let frame = 0; frame < 24; frame++) {
          combat.update(.035);
          combat.root.updateMatrixWorld(true);
          for (const fist of [combat.weapon, combat.secondFist]) {
            const wrist = fist.parent.getWorldPosition(new Vector3());
            const elbow = fist.parent.parent.getWorldPosition(new Vector3());
            const axis = new Vector3(0, 0, 1).transformDirection(fist.matrixWorld);
            check(axis.dot(elbow.sub(wrist).normalize()) > .999, d.name + ' Unterarm');
            const wristLocal = fist.worldToLocal(wrist);
            check(Math.hypot(wristLocal.x, wristLocal.y) < .001 && wristLocal.z > 0 && wristLocal.z < .1, d.name + ' Handgelenk');
          }
        }
      }
      if (w === 'scepter') {
        for (const kind of ['cast', 'castp']) {
          combat.attack(kind);
          for (let frame = 0; frame < 20; frame++) {
            combat.update(.035);
            combat.root.updateMatrixWorld(true);
            const box = new Box3().setFromObject(combat.weapon.children[0], true);
            check(box.min.y > 0, d.name + ' berührt den Boden bei ' + kind);
          }
        }
      }
      if (w === 'bow') {
        for (const yaw of [0, .8, -2.3, Math.PI]) {
          combat.root.rotation.y = yaw;
          combat.root.updateMatrixWorld(true);
          const target = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
          const dir = new Vector3(-1, 0, 0).transformDirection(combat.weapon.matrixWorld);
          check(dir.dot(target) > .999, 'Bogenrichtung ' + d.name);
          const pos = side => combat.bones['mixamorig' + side + 'Hand'].getWorldPosition(new Vector3());
          check(pos('Left').sub(pos('Right')).normalize().dot(target) > .94, 'Schussarm ' + d.name);
          const pull = combat.bones.mixamorigRightHand.localToWorld(new Vector3(0, .103, 0));
          for (const link of combat.weapon.userData.string) {
            const tip = combat.weapon.localToWorld(link.userData.end.clone());
            check(link.localToWorld(new Vector3(0, .5, 0)).distanceTo(tip) < .001, 'Sehnenende ' + d.name);
            check(link.localToWorld(new Vector3(0, -.5, 0)).distanceTo(pull) < .001, 'Sehnenzug ' + d.name);
          }
        }
      }
      combat.dispose();
    }
    check(models.size === weapons.length, 'Fehlendes oder geteiltes Waffenmodell');
    check(new Set(cuts.values()).size === 3, 'Unterschiedliche Handpositionen');
    for (let hs = 0; hs <= 6; hs++) {
      for (const h of [null, ...hats]) {
        dress({ hs, head: h?.look });
        step(.2);
        const parts = onBone('Head');
        check(h ? parts.length > 0 : parts.length === 0, 'Keine zusätzliche Frisur ' + hs);
        const free = !h || ['bunny', 'cat'].includes(h.look.h);
        check(free ? av.mesh.geometry.attributes.position === av.figure.full.attributes.position : underHat(), 'Originalfrisur ' + hs + ' ' + h?.name);
        check(!av.weapon && !av.secondFist, 'Ablegen');
      }
    }
    const costumes = Object.values(COSTUMES).map(c => c.look);
    // Weiche Rumpfteile dürfen weder am Gesicht noch an Unterarmen oder Fingern hängen, sonst verzieht sich die Brust.
    const names = av.mesh.skeleton.bones.map(b => b.name);
    for (const look of [...bodies.map(d => d.look), ...costumes.map(c => c.body)]) {
      dress({ body: look });
      for (const o of av.attached) if (o.isSkinnedMesh) {
        const { skinIndex, skinWeight } = o.geometry.attributes;
        for (let i = 0; i < skinIndex.count * 4; i++) if (skinWeight.array[i] > 0) {
          const name = names[skinIndex.array[i]];
          check(!/Head|head|ForeArm|Hand|Foot|Toe/.test(name), 'Rumpfteil hängt an ' + name);
        }
      }
    }
    const parts = new Map();
    const costumeParts = () => ({
      head: onBone('Head').at(-1).geometry,
      body: onBone('LeftUpLeg')[0].geometry,
      feet: onBone('LeftFoot')[0].geometry,
    });
    for (const look of costumes) {
      dress(look);
      const pieces = costumeParts();
      for (const slot of Object.keys(pieces)) {
        check(pieces[slot].attributes.color, 'Kostümteil ' + slot);
        parts.set(look[slot], pieces[slot]);
      }
    }
    check(new Set(parts.values()).size === costumes.length * 3, 'Eigene Modelle für alle Kostümteile');
    for (const { head } of costumes) for (const { body } of costumes) for (const { feet } of costumes) {
      const look = { head, body, feet };
      dress(look);
      step(.04);
      for (const [slot, geometry] of Object.entries(costumeParts())) {
        check(geometry === parts.get(look[slot]), 'Kostümteile vertauscht ' + slot);
      }
    }
    for (const id of ['snowboard', 'count', 'countess']) {
      for (const weapon of [null, ITEMS.kurzschwert.look, ITEMS.wolkenreisser.look]) {
        dress({ ...COSTUMES[id].look, weapon });
        step(.2);
        check(onBone('LeftHand').length === 1 && onBone('RightHand').length === 1, 'Handschuhe ' + id);
      }
    }
    for (const id of ['countess', 'count', 'shinobi']) {
      dress(COSTUMES[id].look);
      check(onBone('Spine2').some(o => o.userData.rigid), 'Flügel oder Kragen ' + id);
      check(onBone('Hips').some(o => o.userData.rigid) === (id === 'shinobi'), 'Seilgürtel ' + id);
    }
    const outfits = [...costumes];
    for (const set of Object.values(SETS)) {
      const look = {};
      for (const id of set.items) if (ITEMS[id].look) look[ITEMS[id].slot] = ITEMS[id].look;
      outfits.push(look);
    }
    const legs = new Set(), shields = new Set();
    for (const [i, look] of outfits.entries()) {
      dress({ ...look, cls: 'krieger', weapon: ITEMS.kurzschwert.look, bu: i, wu: i });
      step(.28);
      check(av.shield?.parent === av.bones.mixamorigLeftHand, 'Schildhand');
      check(av.shield.children.some(modeled), 'Hand am Schild');
      check(av.shield.position.distanceTo(av.weapon.position) < .02, 'Schildgriff');
      check(onBone('LeftUpLeg').some(modeled), 'Beinkleid');
      if (['sturm', 'nachtfels', 'koralle', 'frost'].includes(look.body.cut)) {
        const panel = av.shield.children[0];
        check(modeled(panel), 'Passender Schild');
        shields.add(panel.geometry);
      }
      legs.add(onBone('LeftUpLeg')[0].geometry);
      check((av.bGlow?.filter(b => b.kind === 'ring').length || 0) === (i >= 8 ? 2 : 0), 'Ringe');
      av.setBase('run'); step(.3);
      av.setBase('idle'); step(.3);
    }
    check(legs.size === outfits.length, 'Verschiedene Schnitte');
    check(shields.size === 7, 'Vier eigene Schildformen, drei davon auch als Ur-Set, sind ' + shields.size);
    av.dispose();
    return { Modell: g, Animationen: animations.length, Waffen: models.size, Oberteile: bodies.length, Schuhe: boots.length, Kostümteile: parts.size,
      Frisuren: 1, Kopfbedeckungen: hats.length };
  }, g);
  const result = [await test('f'), await test('m')];
  assert.deepEqual(errors, []);
  console.log('Anprobe bestanden', result);
} finally {
  await browser.close();
}
