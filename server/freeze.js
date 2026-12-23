// Eisgrab (Glazius): ein Spieler steckt im Eisblock fest, bis die anderen ihn zerschlagen oder die Zeit um ist.
import { G } from './game.js';
import { Mob } from './entities.js';
import { cancelCast, damagePlayer } from './combat.js';
import { MOBS } from '../shared/data/mobs.js';

export const isFrozen = (p) => !!p.ice;

export function freezePlayer(boss, p, ms, pct) {
  const inst = p.inst, id = 'eisgrab_' + boss.level;
  MOBS[id] ||= { ...MOBS.eisgrab, lvl: boss.level };
  if (p.casting) cancelCast(p);
  p.target = null;
  p.moving = false;
  const ice = new Mob(id, p.x, p.z, inst);
  ice.leash = 60;   // verschwindet mit dem Bosskampf
  inst.addMob(ice);
  p.ice = { mob: ice, until: G.now + ms, next: G.now + 1000, pct, boss };
  p.send({ t: 'tp', x: p.x, z: p.z });
  inst.near(p, { t: 'fx', fx: 'eisgrab', id: p.id, ice: ice.id, ms }, 80);
  return ice;
}
export function thawPlayer(p) {
  if (!p.ice) return;
  const { mob } = p.ice;
  p.ice = null;
  if (!mob.dead) { mob.dead = true; mob.removeAt = G.now + 300; mob.inst.near(mob, { t: 'die', id: mob.id }, 80); }
  p.inst?.near(p, { t: 'fx', fx: 'eisfrei', id: p.id }, 80);
}
export function iceTick(p, now) {
  const I = p.ice;
  if (I.mob.dead || now >= I.until || I.boss.dead) return thawPlayer(p);
  if (now < I.next) return;
  I.next = now + 1000;
  damagePlayer(I.boss, p, p.s.maxHp * I.pct, { unavoidable: true, raw: true });
}
