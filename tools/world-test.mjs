// Tag und Nacht, Nachtwesen und Begleiter im Spielkern prüfen (ohne Browser, mit Zeitraffer).
// Aufruf: node tools/world-test.mjs
import assert from 'node:assert/strict';
import { setFogRange } from '../client/render/ambient.js';

// Die Welt muss auch bei maximalem Zoom und während des Wetterwechsels sichtbar bleiben.
for (const q of ['niedrig', 'mittel', 'hoch']) {
  for (const d of [10, 30, 39, 46]) for (const night of [0, 0.5, 1]) {
    for (const [regen, nebel, schnee] of [[0,0,0], [1,0,0], [0,1,0], [0,0,1], [0.5,0.5,0], [0,0.5,0.5]]) {
      const fog = {};
      setFogRange(fog, q, d, night, { regen, nebel, schnee });
      assert.ok(fog.near >= d, 'Spielfigur im Nebel');
      assert.ok(fog.far >= d + 35, 'Sichtweite für den Kampf zu kurz');
      assert.ok(fog.far > fog.near, 'Ungültiger Nebelbereich');
      if (nebel === 1) assert.ok(fog.far <= d + 45, 'Nebel in der Ferne fehlt');
    }
  }
}

let NOW = Date.now();
Date.now = () => NOW;
const { G } = await import('../server/game.js');
G.dev = true;
const { createCore } = await import('../server/core.js');
const { Drop } = await import('../server/entities.js');
const { makeItem } = await import('../server/inventory.js');
const { DAY_MS, dayTime, isNight } = await import('../shared/worldtime.js');
const accounts = new Map();
const core = createCore({
  loadAccount: (n) => structuredClone(accounts.get(n.toLowerCase())),
  createAccount: (name, pass) => ({ name, pass, char: null }),
  checkPass: (a, p) => a.pass === p,
  saveAccount: (a) => accounts.set(a.name.toLowerCase(), structuredClone(a)),
}, { log() {} });
const step = (ms) => { for (let t = 0; t < ms; t += 50) { NOW += 50; core.tick(); } };
const events = [];
const sock = { readyState: 1, send: (d) => events.push(JSON.parse(d)) };
const send = (m) => core.message(sock, JSON.stringify(m));
send({ t: 'auth', name: 'Weltprobe', pass: 'test123' });
send({ t: 'create', look: {} });
const p = sock.player;
assert.ok(p, 'Spieler angemeldet');
const inst = p.inst;
assert.ok(events.find((e) => e.t === 'welcome' && e.now), 'Begrüßung enthält die Serverzeit');

// ---- Tag und Nacht
const toPhase = (t) => { const base = Math.floor(NOW / DAY_MS) * DAY_MS; NOW = base + DAY_MS + t * DAY_MS; };
toPhase(0.5); step(200);
assert.ok(!isNight(NOW), 'Mittag ist Tag');
assert.equal([...inst.mobs.values()].filter((m) => m.night && !m.dead).length, 0, 'mittags keine Nachtwesen');
toPhase(0.95); step(200);
const nightMobs = [...inst.mobs.values()].filter((m) => m.night && !m.dead);
assert.ok(nightMobs.length > 20, `nachts Nachtwesen (${nightMobs.length})`);
const kinds = new Set(nightMobs.map((m) => m.def.id));
assert.deepEqual([...kinds].sort(), ['irrwisch', 'mondpuschel', 'nachtmahr', 'sternkaefer'], 'in jedem Gebiet sein Nachtwesen');
for (const m of nightMobs) assert.ok(m.level >= 2, 'Stufe passt zum Lager');
assert.ok(events.some((e) => e.t === 'note' && /Nacht bricht herein/.test(e.msg)), 'Ansage bei Einbruch der Nacht');
toPhase(0.5); step(1500);
assert.equal([...inst.mobs.values()].filter((m) => m.night && !m.dead).length, 0, 'morgens verschwinden die Nachtwesen');
assert.ok(events.some((e) => e.t === 'note' && /Morgen graut/.test(e.msg)), 'Ansage am Morgen');

// ---- Begleiter
send({ t: 'chat', msg: '/level 6' });
const hanni = [...inst.npcs.values()].find((n) => n.npc === 'hanni');
assert.ok(hanni, 'Stallmeisterin gefunden');
p.x = hanni.x + 1; p.z = hanni.z + 1;
send({ t: 'npc', id: hanni.id });
send({ t: 'npcact', id: hanni.id, a: 'main' });   // „Zum Stall“, falls Hanni zuerst Aufträge zeigt
const dlg = events.filter((e) => e.t === 'dlg').pop();
assert.ok(dlg?.opts?.some((o) => o.a === 'pet_get'), 'Hanni bietet Begleiter an: ' + JSON.stringify(dlg || events.filter((e) => e.t !== 's').slice(-4)));
const gold0 = p.c.gold;
send({ t: 'npcact', id: hanni.id, a: 'pet_get', m: 'woelkchen' });
assert.deepEqual(p.c.pets, ['woelkchen'], 'erster Begleiter');
assert.equal(p.c.gold, gold0, 'der erste ist geschenkt');
assert.equal(p.look().pet, 'woelkchen', 'andere sehen den Begleiter');
// Filter: keine Plunder, Ausrüstung nur ab Ungewöhnlich
send({ t: 'pet', a: 'filter', f: { etc: false, minR: 1 } });
assert.equal(p.c.pet.f.etc, false);
const drop = (id, r, n, dx) => { const it = id === 'pilzsporen' ? { id, n } : makeItem(id, 0, r); it.r = r; const d = new Drop(it, p.x + dx, p.z, p.tagKey()); inst.addDrop(d); return d; };
p.x = 160; p.z = 270;
const dTrash = drop('pilzsporen', 0, 3, 2), dCommon = drop('kurzschwert', 0, 1, -2), dGood = drop('eisenschwert', 1, 1, 3), dFar = drop('trank', 0, 1, 30);
step(3000);
const has = (id) => p.c.inv.some((s) => s && s.id === id);
assert.ok(has('eisenschwert'), 'ungewöhnliches Schwert eingesammelt');
assert.ok(!has('kurzschwert') && inst.drops.has(dCommon.id), 'gewöhnliches Schwert liegen gelassen (Filter)');
assert.ok(!has('pilzsporen') && inst.drops.has(dTrash.id), 'Plunder liegen gelassen (Filter)');
assert.ok(inst.drops.has(dFar.id), 'zu weit weg bleibt liegen');
assert.ok(events.some((e) => e.t === 'fx' && e.fx === 'petpick'), 'Einsammeln wird angezeigt');
send({ t: 'pet', a: 'filter', f: { etc: true, minR: 0 } }); step(2000);
assert.ok(has('pilzsporen') && has('kurzschwert'), 'nach Umstellen wird alles gesammelt');
send({ t: 'pet', a: 'off' });
assert.equal(p.look().pet, null, 'Begleiter weggeschickt');
const dLater = drop('trank', 0, 1, 1); step(2000);
assert.ok(inst.drops.has(dLater.id), 'weggeschickter Begleiter sammelt nichts');
send({ t: 'pet', a: 'off' });
// zweiter Begleiter kostet Gold
p.x = hanni.x + 1; p.z = hanni.z + 1; p.c.gold = 100;
send({ t: 'npcact', id: hanni.id, a: 'pet_get', m: 'moosling' });
assert.ok(!p.c.pets.includes('moosling'), 'ohne Gold kein zweiter Begleiter');
p.c.gold = 5000;
send({ t: 'npcact', id: hanni.id, a: 'pet_get', m: 'moosling' });
assert.ok(p.c.pets.includes('moosling') && p.c.gold === 3500, 'zweiter Begleiter für 1500 Gold');
send({ t: 'pet', a: 'sel', id: 'woelkchen' });
assert.equal(p.c.pet.id, 'woelkchen', 'Begleiter wechseln');
assert.equal(p.c.pet.f.minR, 0, 'Einstellungen bleiben beim Wechsel');
core.close(sock);
console.log('Tag und Nacht, Nachtwesen und Begleiter geprüft.');
process.exit(0);
