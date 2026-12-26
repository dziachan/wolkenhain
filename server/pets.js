// Begleiter: schweben dem Spieler hinterher und sammeln Beute in der Nähe ein – nur, was der Spieler eingestellt hat.
import { notice, sendAll } from './game.js';
import { addItem } from './inventory.js';
import { checkAch } from './combat.js';
import { ITEMS } from '../shared/data/items.js';
import { SET_OF } from '../shared/data/sets.js';
import { PETS, PET_LEVEL, PET_PRICE, PET_RANGE, PET_FILTER_DEFAULT, petWants } from '../shared/data/companions.js';

// Einen Gegenstand vom Boden nehmen (Spieler selbst oder Begleiter). Gibt einen Fehlertext zurück oder null.
export function takeDrop(p, d, now) {
  const inst = p.inst;
  if (d.ownerUntil > now && d.owner !== p.tagKey() && d.owner !== 'p' + p.id) return 'Das gehört (noch) jemand anderem';
  if (!addItem(p.c, d.item)) return 'Inventar ist voll';
  inst.drops.delete(d.id);
  p.send({ t: 'got', item: d.item.id, r: d.item.r || 0, n: d.item.n || 1 });
  // Jackpot-Ansage im Weltchat: Unikate, epische Teile und Set-Teile
  const name = ITEMS[d.item.id]?.name;
  if (d.item.r === 4) sendAll({ t: 'chat', ch: 'world', from: '✦', msg: `${p.name} hat das Unikat „${name}“ gefunden!` });
  else if (d.item.r === 3) sendAll({ t: 'chat', ch: 'world', from: '⭐', msg: `${p.name} hat „${name}“ (Episch) gefunden!` });
  else if (SET_OF[d.item.id]) sendAll({ t: 'chat', ch: 'world', from: '🟢', msg: `${p.name} hat das Set-Teil „${name}“ gefunden!` });
  checkAch(p);
  p.dirtyMe = true;
  return null;
}

// Alle paar Zehntelsekunden: jeder Begleiter holt höchstens ein Teil (sieht schöner aus und verteilt die Last)
export function petTick(inst, now) {
  if (!inst.drops.size) return;
  for (const p of inst.players.values()) {
    const pet = p.c.pet;
    if (!pet?.id || pet.off || p.dead) continue;
    if (now < (p.petNext || 0)) continue;
    let best = null, bd = PET_RANGE;
    for (const d of inst.drops.values()) {
      const dd = Math.hypot(d.x - p.x, d.z - p.z);
      if (dd > bd || !petWants(pet.f, d.item, ITEMS, SET_OF)) continue;
      if (d.ownerUntil > now && d.owner !== p.tagKey() && d.owner !== 'p' + p.id) continue;
      best = d; bd = dd;
    }
    if (!best) continue;
    const x = best.x, z = best.z, id = best.id;
    const err = takeDrop(p, best, now);
    if (err) {
      // Inventar voll: einmal Bescheid sagen und eine Weile Ruhe geben
      if (!p.petFullAt || now - p.petFullAt > 30000) { p.petFullAt = now; notice(p, `${PETS[pet.id].name}: Dein Inventar ist voll!`, 'warn'); }
      p.petNext = now + 4000;
      continue;
    }
    p.petNext = now + 450;
    inst.near(p, { t: 'fx', fx: 'petpick', id: p.id, d: id, x, z }, 60);
  }
}

// Nachrichten aus dem Begleiter-Fenster
export function petAction(p, m) {
  const c = p.c;
  c.pets ||= [];
  if (m.a === 'sel') {
    if (!c.pets.includes(m.id)) return;
    c.pet = { ...(c.pet || {}), id: m.id, off: false, f: c.pet?.f || { ...PET_FILTER_DEFAULT } };
  } else if (m.a === 'off') {
    if (c.pet) c.pet.off = !c.pet.off;
  } else if (m.a === 'filter' && c.pet) {
    const f = { ...PET_FILTER_DEFAULT, ...(c.pet.f || {}) };
    for (const k of Object.keys(PET_FILTER_DEFAULT)) if (m.f && k in m.f) f[k] = k === 'minR' ? Math.max(0, Math.min(3, m.f.minR | 0)) : !!m.f[k];
    c.pet.f = f;
  } else return;
  p.version++;
  p.dirtyMe = true;
}

// Bei Stallmeisterin Hanni: Begleiter bekommen (der erste geschenkt)
export function petBuy(p, id) {
  const P = typeof id === 'string' && Object.hasOwn(PETS, id) && PETS[id];
  const c = p.c;
  c.pets ||= [];
  if (!P || p.c.level < PET_LEVEL || c.pets.includes(id)) return false;
  const price = c.pets.length ? PET_PRICE : 0;
  if (c.gold < price) { p.send({ t: 'err', msg: 'Nicht genug Gold' }); return false; }
  c.gold -= price;
  c.pets.push(id);
  c.pet = { id, off: false, f: c.pet?.f || { ...PET_FILTER_DEFAULT } };
  p.version++;
  p.dirtyMe = true;
  notice(p, `${P.icon} ${P.name} begleitet dich jetzt! Einstellen, was gesammelt wird: Taste J.`, 'level');
  p.inst.near(p, { t: 'fx', fx: 'petnew', id: p.id }, 60);
  return true;
}
