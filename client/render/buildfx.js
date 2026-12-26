// Verteiler der Weg-Fertigkeiten: Nahkampf in meleefx.js, Zauber, Pfeile und Heilung in magicfx.js.
// d = fertige Definition aus shared/data/paths.js (id, look, icon, radius, range, waves, ult …), einmal je Einsatz aufgerufen.
import { TEX, snd, later, pos, headOf, icon, orbit, bang, dust } from './skillfx.js';
import { meleeVfx, spirit } from './meleefx.js';
import { soulServer } from './soulfx.js';
import { hopFx } from './hopfx.js';
import { graveCross, iceFree } from './bossfx.js';
import { chargeVfx, magicVfx, magicBurst, magicZone, magicChain, frozen, autoShot, blessing, sealShield } from './magicfx.js';

const far = (fx, x, z) => { const m = fx.game.me; return m ? Math.hypot(x - m.rx, z - m.rz) > 26 : false; };

// Wirkung beim Auslösen. x/z = Zielpunkt
export function mainVfx(fx, d, src, dst, x, z) {
  const s = pos(src);
  if (far(fx, s.x, s.z)) return;
  x ??= dst?.rx ?? s.x; z ??= dst?.rz ?? s.z;
  const o = { me: src === fx.game.me, yaw: x === s.x && z === s.z ? src.f || 0 : Math.atan2(x - s.x, z - s.z) };
  if (!meleeVfx(fx, d, src, dst, x, z, o)) magicVfx(fx, d, src, dst, x, z, o);
}
// während der Zauberzeit (ms = Dauer); endet mit src.charging = 0
export function castVfx(fx, d, src, dst, x, z, ms) {
  if (!far(fx, src.rx, src.rz)) chargeVfx(fx, d, src, dst, x ?? src.rx, z ?? src.rz, ms);
}
export function autoFx(fx, src, dst, kind, ms) { if (!far(fx, dst.rx, dst.rz)) autoShot(fx, src, dst, kind, ms); }
export function chainFx(fx, a, b, id) { if (!far(fx, a.rx, a.rz)) magicChain(fx, a, b, id); }

// Nachbilder und Wind beim Ansturm oder Sprung
export function dashTrail(fx, e, x, z, ms) {
  const y = e.ry || 0, c = '#ffffff', sx = e.rx, sz = e.rz, a = Math.atan2(x - sx, z - sz);
  if (far(fx, sx, sz)) return;
  dust(fx, sx, sz, { r: 0.8, n: 6, sp: 4 });
  if (e.avatar?.wtype === 'bow') spirit(fx, e, { c: '#c8ffd8', life: 0.35 });
  for (let k = 0; k < 5; k++) later(k * ms / 5, () => { const px = sx + (x - sx) * k / 5, pz = sz + (z - sz) * k / 5; fx.particle({ map: TEX.wind(), x: px, y: y + 0.8 + (k % 2) * 0.6, z: pz, vx: Math.sin(a) * 6, vz: Math.cos(a) * 6, s: 2, s1: 0.8, life: 0.35 }); fx.particle({ c, x: px, y: y + 1, z: pz, s: 1.3, s1: 0.2, life: 0.3 }); });
}

// Zusatzeffekte vom Server (fx-Nachrichten)
export function buildFx(fx, m) {
  const e = m.id && fx.game.ents.get(m.id);
  if (m.x === undefined || !far(fx, m.x, m.z)) { if (soulServer(fx, m, e)) return true; }
  switch (m.fx) {
    case 'hop': if (e && !far(fx, e.rx, e.rz)) hopFx(fx, m); return true;
    case 'zone': magicZone(fx, m, m.boss ? () => false : far); return true;
    case 'zoneoff': fx.zones?.get(m.id)?.(); return true;
    case 'kreuz': graveCross(fx, m); return true;
    case 'eisfrei': if (e) iceFree(fx, e); if (e === fx.game.me) fx.game.iced = false; return true;
    case 'eisgrab': if (e) { snd(fx, 'spell'); fx.shout(e, 'Eingefroren!', 'skill'); } if (e === fx.game.me) fx.game.freeze(m.ms); return true;
    case 'zuenden': return far(fx, m.x, m.z) || magicBurst(fx, m);
    case 'segen': if (e && !far(fx, e.rx, e.rz)) blessing(fx, m.x, m.z, e); return true;
    case 'siegelschild': if (e && !far(fx, e.rx, e.rz)) sealShield(fx, e); return true;
    case 'frozen': if (e) frozen(fx, e, m.ms / 1000); return true;
    case 'nerv': if (e) { bang(fx, m.x, (e.ry || 0) + headOf(e) * 0.7, m.z, { c: '#ffe05a', size: 2.8 }); orbit(fx, e, TEX.star4(), { n: 4, r: 0.55, life: 1, size: 0.45 }); fx.shakeCam(0.3); } return true;
    case 'path': if (e) { fx.pillar(e.rx, e.rz, m.c, 10, 1.6, 1.4); fx.rune(e.rx, e.rz, m.c, 3.4, 1.8); fx.spiral(e.rx, e.ry || 0, e.rz, m.c, 46, 1.6, 6); fx.shock(e.rx, e.rz, m.c, 6, 4, 110); } return true;
  }
  return false;
}
