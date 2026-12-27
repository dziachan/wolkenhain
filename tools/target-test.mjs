// Bei laufendem Server: node tools/target-test.mjs 8091
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${Number(process.argv[2] || 8091)}/client/?lokal`);
  const result = await page.evaluate(async () => {
    const { PerspectiveCamera } = await import('three');
    const { Game } = await import('./game.js');
    const { MobEnt, toScreen } = await import('./render/entity.js');
    const { Mob3D } = await import('./render/mob3d.js');
    const { loadBestiary } = await import('./render/bestiary.js');
    await loadBestiary();
    const { MOBS } = await import('../shared/data/mobs.js');
    const check = (v, msg) => { if (!v) throw new Error(msg); };
    const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 1, 500);
    const canvas = document.querySelector('#game').appendChild(document.createElement('canvas'));
    const game = Object.assign(Object.create(Game.prototype), { s3d: { camera, canvas }, ents: new Map() });
    function zoom(d) {
      const pitch = .7 + .3 * (d - 10) / 36;
      camera.position.set(0, d * Math.sin(pitch), d * Math.cos(pitch));
      camera.lookAt(0, .8, 0);
      camera.updateMatrixWorld();
    }
    function center(e) {
      const a = toScreen(camera, e.rx, .1, e.rz);
      const b = toScreen(camera, e.rx, e.headY(), e.rz);
      return [(a[0]+b[0])/2, (a[1]+b[1])/2];
    }
    let checks = 0;
    for (const def of Object.values(MOBS).filter((d) => d.kind !== 'ice')) {
      const e = { id: 1, k: 'm', rx: 0, rz: 0, scale: def.scale, def, headY: MobEnt.prototype.headY };
      game.ents.set(e.id, e);
      for (const model of [null, new Mob3D(def)]) {
        if (model) check(model.sculpted, def.id + ' Blender-Modell fehlt');
        e.m3 = model;
        for (const d of [10, 30, 46]) {
          zoom(d);
          const [x,y] = center(e);
          for (const dx of [-51,0,51]) for (const dy of [-51,0,51]) {
            check(game.pick(x+dx,y+dy) === e, def.id + ' Zoom ' + d);
            checks++;
          }
          const head = toScreen(camera, 0, e.headY(), 0);
          check(game.pick(...head) === e, def.id + ' Kopf');
        }
      }
    }
    const a = { k: 'm', rx: 0, rz: 0, id: 1, headY: () => 1.5 };
    const b = { ...a, rx: 1.2, id: 2 };
    const [x, y] = center(a);
    for (const pair of [[a,b], [b,a]]) {
      game.ents = new Map(pair.map(e => [e.id, e]));
      check(game.pick(x+5,y) === a && game.pick(...center(b)) === b, 'Überlappung');
    }
    a.dead = true;
    check(game.pick(x,y) === b, 'Totes Monster');
    game.ents.delete(b.id);
    check(!game.pick(x,y), 'Leeres Feld');
    a.dead = false;
    check(!game.pick(x+60,y), 'Bewegung neben einem Monster');
    // Einfacher Klick visiert nur an, erst der Doppelklick auf dasselbe Monster greift an
    let attacked, sent = 0;
    Object.assign(game, { attack: e => { attacked = e; }, setTarget: e => { game.target = e; }, send: () => { sent++; }, fx: { ring() {} }, hud: { note() {} } });
    game.clickAt(x + 48, y);
    check(game.target === a && !attacked && !sent, 'Anvisieren am Rand der Klickfläche, ohne Angriff');
    game.lastPick.at -= 1000;
    game.clickAt(x, y);
    check(!attacked, 'Zwei langsame Klicks sind kein Doppelklick');
    game.clickAt(x + 48, y);
    check(attacked === a, 'Doppelklick greift an');
    attacked = null;
    game.ents.set(b.id, b);
    game.clickAt(...center(b)); game.clickAt(x, y);
    check(!attacked && game.target === a, 'Zwei Klicks auf verschiedene Monster');
    game.ents.delete(b.id);
    for (const k of ['d','c','p','n']) {
      const e = { ...b, k };
      game.ents.set(e.id, e);
      check(game.pick(...center(e)) === e, 'Direkt anklickbar ' + k);
    }
    const art = new Set();
    const overlay = document.querySelector('#ui').appendChild(document.createElement('div'));
    for (const cls of ['zone-title', 'notes', 'err-pop', 'dclear', 'menu-buttons']) {
      overlay.className = cls;
      check(getComputedStyle(overlay).pointerEvents === (cls === 'menu-buttons' ? 'auto' : 'none'), cls);
    }
    for (const [k, key] of [['m','attack'], ['n','talk'], ['d','loot'], ['c','loot'], ['p','action'], [null,'world']]) {
      game.setHover(k ? { k } : null);
      const style = getComputedStyle(canvas).cursor;
      const expected = getComputedStyle(document.documentElement).getPropertyValue('--cursor-' + key).trim();
      check(style === expected && style.includes('2 2,'), key + ' Hotspot');
      const img = new Image();
      img.src = style.split('"')[1];
      await img.decode();
      check(img.naturalWidth === 40 && img.naturalHeight === 40, key + ' Größe');
      art.add(img.src);
    }
    return { monsters: Object.values(MOBS).filter((d) => d.kind !== 'ice').length, checks, cursors: art.size };
  });
  assert.equal(result.cursors, 5);
  console.log('Trefferflächen, Prioritäten und Mauszeiger geprüft', result);
} finally { await browser.close(); }
