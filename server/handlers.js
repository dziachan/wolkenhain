// Verarbeitung aller Client-Nachrichten eines eingeloggten Spielers.
import { wegRespawn, wegSkip } from './wege.js';
import { prologNpc, prologChest, prologRespawn, endProlog, startProlog } from './prolog.js';
import { COSTUMES, COSTUME_SLOTS, costumePrice } from '../shared/data/costumes.js';
import { G, sysMsg, notice, sendAll } from './game.js';
import { Instance } from './instance.js';
import { Drop } from './entities.js';
import { chestGear } from './loot.js';
import * as friends from './friends.js';
import * as board from './board.js';
import { Mob } from './entities.js';
import { useSkill, cancelCast, revivePlayer, giveXp, paragonNeed, healPlayer, damageMob, addThreat, checkAch } from './combat.js';
import { TALENT_TIERS, TALENTS, talentRespecCost } from '../shared/data/effects.js';
import { ACH } from '../shared/data/achievements.js';
import { CHEST_LOOT, HARD_LOOT, HARD_LEVEL } from '../shared/data/chests.js';
import { completeSet, SET_OF, SETS } from '../shared/data/sets.js';
import { addItem, removeItem, freeSlots, makeItem, sellPrice, isEquip, countItem } from './inventory.js';
import * as party from './party.js';
import * as trade from './trade.js';
import { blocked, safety } from './social.js';
import { allow } from './guard.js';
import { ITEMS, canUseItem, fitsClass } from '../shared/data/items.js';
import { MOUNTS, MOUNT_LEVEL, MOUNT_PRICE } from '../shared/data/mounts.js';
import { PETS, PET_LEVEL, PET_PRICE } from '../shared/data/companions.js';
import { dayTime, DAY_MS, WEATHER } from '../shared/worldtime.js';
import { buildAction, syncKit, resetKit } from './builds.js';
import { KIT, KIT_MAX, PATHS } from '../shared/data/paths.js';
import { takeDrop, petAction, petBuy } from './pets.js';
import { REFINE_MAX, REFINE_CHANCE, REFINE_STONES, REFINE_SAFE, refineGold } from '../shared/data/refine.js';
import { SKILLS } from '../shared/data/skills.js';
import { CLASSES } from '../shared/data/classes.js';
import { NPCS, QUESTS, TELEPORTS, GATHER, questType, questGiver, questCount, questNeed, questAvailable } from '../shared/data/npcs.js';
import { DUNGEONS, RESPAWN } from '../shared/maps.js';
import { xpToNext, freeStatPoints, freeSkillPoints, BASE_STATS } from '../shared/formulas.js';
import { PLAYER_SPEED, PICKUP_RANGE, INVENTORY_SIZE, HOTBAR_SIZE, EQUIP_SLOTS, CLASS_LEVEL, MAX_LEVEL } from '../shared/constants.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const num = (v) => typeof v === 'number' && Number.isFinite(v);

export function meData(p) {
  const c = p.c;
  const now = G.now;
  return {
    t: 'me', name: c.name, cls: c.cls, lvl: c.level, xp: c.xp, xpn: xpToNext(c.level), gold: c.gold, par: c.paragon || 0, pxp: c.pxp || 0, pxpn: c.level >= MAX_LEVEL ? paragonNeed(c.paragon || 0) : 0,
    costumes: c.costumes, costume: c.costume,
    stats: c.stats, d: p.s, fsp: freeStatPoints(c), fkp: freeSkillPoints(c), skills: c.skills,
    inv: c.inv, equip: c.equip, hotbar: c.hotbar, quests: c.quests, look: c.look,
    talents: c.talents, kills: c.kills, ach: c.ach, found: c.found, title: c.title || '', rush: p.rush.until > now ? p.rush.n : 0,
    buffs: p.buffs.map((b) => ({ k: b.id, ms: Math.max(0, b.until - now) })),
    party: p.party ? p.party.id : 0,
    build: c.build || null,
    pets: c.pets || [], pet: c.pet || null, ghost: p.ghost || undefined,
  };
}

// ---------------------------------------------------------------- Instanz-Wechsel
import { travel } from './sky.js';

export function moveToInstance(p, inst, x, z) {
  if (p.inst) p.inst.removePlayer(p);
  inst.addPlayer(p, x, z);
}

// Dungeon-Stufen: jede geschaffte Stufe schaltet die nächste frei (stärkere Monster, bessere Beute)
export const DTIER_MAX = 25;
export const tierInfo = (t) => ({ hp: Math.round(40 * (t - 1)), atk: Math.round(15 * (t - 1)), loot: Math.round(12 * (t - 1)) });
// Schwere Version ab Stufe 30: alle Monster Stufe 30+, dafür Ur-Set in der Truhe. Eigene Stufenleiter (c.dhard).
const unlockedTier = (p, dId, hard) => Math.min(DTIER_MAX, (p.c[hard ? 'dhard' : 'dtier']?.[dId] || 0) + 1);
function enterDungeon(p, dId, tier = 1, hard = false) {
  const D = DUNGEONS[dId];
  if (p.dead) return;
  if (p.c.level < D.minLevel) return notice(p, `${D.name}: Mindeststufe ${D.minLevel}.`, 'warn');
  if (hard && p.c.level < HARD_LEVEL) return notice(p, `Die schwere Version ist erst ab Stufe ${HARD_LEVEL} offen.`, 'warn');
  tier = Math.max(1, Math.min(unlockedTier(p, dId, hard), tier | 0 || 1));
  let inst = null;
  const owner = p.party ? p.party : p;
  owner.dungeons = owner.dungeons || {};
  const old = owner.dungeons[dId] && G.instances.get(owner.dungeons[dId]);
  if (old && !(old.dungeon.cleared && old.players.size === 0) && (old.dungeon.tier || 1) === tier && old.dungeon.hard === hard) inst = old;
  else if (old && ((old.dungeon.tier || 1) !== tier || old.dungeon.hard !== hard) && old.players.size > 0) { inst = old; tier = old.dungeon.tier || 1; hard = old.dungeon.hard; sysMsg(p, `Deine Gruppe ist schon ${hard ? 'in der schweren Version, ' : 'in '}Stufe ${tier} – du kommst nach.`); }
  if (!inst) {
    inst = new Instance(dId, { partyId: p.party?.id, owner: p.id, size: p.party ? p.party.members.length : 1, tier, hard });
    owner.dungeons[dId] = inst.id;
    if (p.party) for (const m of p.party.members) if (m !== p) sysMsg(m, `${p.name} hat ${D.acc || "die " + D.name} betreten. Folge über das Portal!`);
  }
  p.target = null;
  moveToInstance(p, inst, D.start[0] + (Math.random() - 0.5) * 2, D.start[1] + (Math.random() - 0.5) * 2);
  const n = inst.dungeon.size;
  const T = inst.dungeon.tier || 1, ti = tierInfo(T);
  sysMsg(p, `Du betrittst ${D.acc || "die " + D.name}${T > 1 ? ` – Stufe ${T} (Monster +${ti.hp} % Leben, +${ti.atk} % Schaden, Beute +${ti.loot} %)` : ''}. ${hard ? 'SCHWER: alle Gegner ab Stufe 30' : `Empfohlene Stufe ${D.rec}`}. Monster angepasst für ${n} Spieler${n > 1 ? '' : ' (solo)'}. Der Endboss ist für Gruppen gedacht — nehmt euch in Acht!`);
}

export function leaveDungeon(p, toTown = false) {
  if (p.inst?.prolog) return endProlog(p, true);
  const D = p.inst?.dungeon?.def;
  const ow = G.overworld;
  if (toTown || !D) moveToInstance(p, ow, RESPAWN.x + (Math.random() - 0.5) * 3, RESPAWN.z + 2);
  else moveToInstance(p, ow, D.entrance.x, D.entrance.z);
}

// ---------------------------------------------------------------- Schatztruhe
function openChest(p, chest) {
  if (p.inst.prolog) return prologChest(p, chest);
  if (p.chestsOpened.has(chest.id)) return notice(p, 'Diese Truhe hast du schon geöffnet.', 'warn');
  const L = (chest.hard ? HARD_LOOT : CHEST_LOOT)[chest.dungeon];
  p.chestsOpened.add(chest.id);
  const got = [];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // Set dieses Dungeons: erhöhte Chance, aber nie sicher – und rein zufällig welches Teil (Doppelte möglich).
  // Ein volles Set soll man sich über viele Läufe erfarmen müssen.
  const S = SETS[L.set];
  if (S && Math.random() < 0.4) got.push(makeItem(pick(S.items), L.luck, L.minR));
  if (S && Math.random() < 0.06) got.push(makeItem(pick(S.items), L.luck, L.minR));
  const gear = chestGear(L, p.c.cls);
  if (gear) got.push(makeItem(gear, L.luck, L.minR));
  if (L.rare.length && Math.random() < 0.1) got.push(makeItem(pick(L.rare), L.luck, L.minR));
  for (const [id, n] of L.extra) got.push({ id, n });
  const gold = Math.round(L.gold[0] + Math.random() * (L.gold[1] - L.gold[0]));
  p.c.gold += gold;
  for (const it of got) {
    if (!addItem(p.c, it)) p.inst.addDrop(new Drop(it, p.x + (Math.random() - 0.5) * 2, p.z + 1, p.tagKey()));
  }
  p.send({ t: 'loot', items: got, gold });
  p.inst.near(p, { t: 'fx', fx: 'chest', id: chest.id, x: chest.x, z: chest.z });
  p.dirtyMe = true;
}

// ---------------------------------------------------------------- NPCs
// Auftrag abschließen: Belohnung, Gegenstände abgeben
function finishQuest(p, qid) {
  const q = QUESTS[qid];
  if (questType(q) === 'bring') removeItem(p.c, q.item, q.n);
  delete p.c.quests.active[qid];
  p.c.quests.done[qid] = true;
  p.c.gold += q.gold;
  for (const [id, k] of q.items) {
    const it = ITEMS[id] && !ITEMS[id].stack ? makeItem(id, 0, 1) : { id, n: k };
    if (!addItem(p.c, it)) p.inst.addDrop(new Drop(it, p.x, p.z + 1, p.tagKey()));
  }
  giveXp(p, q.xp);
  notice(p, `Auftrag abgeschlossen: ${q.name} (+${q.xp} EP, +${q.gold} Gold)`, 'quest');
  p.inst.near(p, { t: 'fx', fx: 'quest', id: p.id });
  p.dirtyMe = true;
}

// Sammelstelle anklicken
function gather(p, n, def) {
  const G = GATHER[def.gather];
  const qid = Object.keys(p.c.quests.active).find((id) => QUESTS[id]?.gather === def.gather && p.c.quests.active[id] < QUESTS[id].n);
  if (!qid) return notice(p, `${G.name}. Gerade brauchst du keins – vielleicht später für einen Auftrag.`, 'warn');
  p.gathered = p.gathered || new Map();
  if ((p.gathered.get(n.id) || 0) > G_NOW()) return p.send({ t: 'err', msg: 'Hier wächst gerade nichts nach' });
  p.gathered.set(n.id, G_NOW() + 60000);
  const q = QUESTS[qid];
  const v = ++p.c.quests.active[qid];
  p.inst.near(p, { t: 'fx', fx: 'gather', id: p.id, n: n.id });
  if (v >= q.n) notice(p, `Auftrag erfüllt: ${q.name} — zurück zu ${NPCS[questGiver(q)].name}!`, 'quest');
  else p.send({ t: 'qp', q: qid, n: v, of: q.n });
  p.dirtyMe = true;
}
const G_NOW = () => G.now;

// Orte erkunden (bei jeder Bewegung geprüft, nur für aktive Erkundungen)
export function exploreCheck(p) {
  if (p.inst?.dungeon) return;
  // Sehenswürdigkeiten entdecken: einmalig Erfahrung und Gold
  const lms = p.inst?.map?.landmarks;
  if (lms) {
    p.c.lm ||= {};
    for (const l of lms) {
      if (p.c.lm[l.t] || Math.hypot(p.x - l.x, p.z - l.z) > 13) continue;
      p.c.lm[l.t] = 1;
      const n = lms.filter(l => p.c.lm[l.t]).length;
      const xp = Math.round(20 + p.c.level * p.c.level * 2.5);
      giveXp(p, xp);
      p.c.gold += 20 + p.c.level * 5;
      notice(p, `Entdeckt: ${l.name}! (+${xp} EP · ${n}/${lms.length} Orte)`, 'quest');
      p.inst.near(p, { t: 'fx', fx: 'quest', id: p.id });
      p.dirtyMe = true;
    }
  }
  const act = p.c.quests.active;
  for (const qid in act) {
    const q = QUESTS[qid];
    if (!q || (q.map || 'welt') !== p.inst.map.id || questType(q) !== 'explore' || act[qid] >= 1) continue;
    if (Math.hypot(p.x - q.at.x, p.z - q.at.z) < q.at.r) {
      act[qid] = 1;
      notice(p, `${q.name}: Ort gefunden! Zurück zu ${NPCS[questGiver(q)].name}.`, 'quest');
      p.inst.near(p, { t: 'fx', fx: 'quest', id: p.id });
      p.dirtyMe = true;
    }
  }
}

// Aufträge dieses NPCs (annehmbar, laufend) – null, wenn er nichts hat
function questInfo(p, npcId) {
  const c = p.c;
  const avail = Object.keys(QUESTS).filter((q) => questGiver(QUESTS[q]) === npcId && questAvailable(QUESTS[q], q, c));
  const active = {};
  for (const q of Object.keys(c.quests.active)) if (QUESTS[q] && questGiver(QUESTS[q]) === npcId) active[q] = c.quests.active[q];
  return avail.length || Object.keys(active).length ? { avail, active } : null;
}

function npcDialog(p, n) {
  const def = NPCS[n.npc];
  const D = { t: 'dlg', id: n.id, npc: n.npc, name: def.name, title: def.title, text: def.greet || '', opts: [] };
  if (def.boutique) return p.send({ t: 'boutique', id: n.id, name: def.name });
  if (def.gather) return gather(p, n, def);
  // Botengänge: Ansprechen schließt den Auftrag ab
  for (const qid of Object.keys(p.c.quests.active)) {
    const q = QUESTS[qid];
    if (q && questType(q) === 'deliver' && q.to === n.npc) {
      finishQuest(p, qid);
      if (q.done) { D.text = q.done; D.opts.push({ a: 'close', label: 'Gern geschehen!' }); return p.send(D); }
    }
  }
  const qi = def.quests ? questInfo(p, n.npc) || { avail: [], active: {} } : questInfo(p, n.npc);
  if (qi) {
    p.send({ t: 'quests', id: n.id, npc: n.npc, name: def.name, text: def.greet, ...qi, shop: !!def.shop, more: !!(def.classMaster || def.stable) });
    return;
  }
  if (def.shop) {
    p.send({ t: 'shop', id: n.id, npc: n.npc, name: def.name, items: def.shop, text: def.greet });
    return;
  }
  return npcMain(p, n, def, D);
}

// Normales Gespräch (ohne Aufträge)
function npcMain(p, n, def, D) {
  if (def.classMaster) {
    if (p.c.cls === 'vagabund' && p.c.level >= CLASS_LEVEL) {
      D.text = 'Du bist bereit! Wähle weise — diese Entscheidung ist endgültig. Welcher Weg ruft dich?';
      D.opts.push({ a: 'classui', label: '★ Klasse wählen' });
    } else if (p.c.cls !== 'vagabund') {
      D.text = `Ah, ${CLASSES[p.c.cls].name}! Dein Weg ist gewählt. Werde stärker — die Gruft von Nachtfels wartet.`;
    } else {
      D.text = `${def.greet} Du bist Stufe ${p.c.level} — noch ${CLASS_LEVEL - p.c.level} Stufen.`;
    }
    if (Object.keys(p.c.talents).length) D.opts.push({ a: 'talentreset', label: `Talente neu wählen (${talentRespecCost(p.c.level)} Gold)` });
    D.opts.push({ a: 'close', label: 'Tschüss' });
  } else if (def.stable) {
    // Begleiter gibt es schon ab Stufe 5
    const pets = p.c.pets || [];
    if (p.c.level >= PET_LEVEL) for (const [id, P] of Object.entries(PETS)) {
      if (pets.includes(id)) continue;
      const detail = pets.length ? PET_PRICE + ' Gold' : 'Geschenkt!';
      D.opts.push({ a: 'pet_get', m: id, detail, label: `${P.icon} Begleiter ${P.name} – ${detail}` });
    }
    const own = p.c.mounts || [];
    if (p.c.level < MOUNT_LEVEL) {
      D.text = `${def.greet} Ab Stufe ${MOUNT_LEVEL} vertraue ich dir eines meiner Tiere an. Du bist Stufe ${p.c.level}, also noch ${MOUNT_LEVEL - p.c.level} Stufen!`;
    } else {
      D.text = own.length ? 'Schön, dich und dein Tier zu sehen! Willst du ein anderes reiten oder ein neues kaufen?\n(Aufsteigen und Absteigen: Taste R)'
        : 'Stufe 10! Zeit für dein erstes Reittier – such dir eins aus, das schenke ich dir. Danach steigst du mit R auf und ab.';
      for (const [id, M] of Object.entries(MOUNTS)) {
        const owned = own.includes(id), active = p.c.mount === id;
        const detail = owned ? (active ? 'Aktiv' : 'Reiten') : (own.length ? MOUNT_PRICE + ' Gold' : 'Geschenkt!');
        D.opts.push({ a: owned ? 'mount_sel' : 'mount_get', m: id, active, detail, label: `${M.icon} ${M.name} – ${detail}` });
      }
    }
    D.opts.push({ a: 'close', label: 'Tschüss' });
  } else if (def.teleport) {
    for (const t of TELEPORTS) D.opts.push({ a: 'tp', dest: t.id, label: t.name });
    D.opts.push({ a: 'close', label: 'Abbrechen' });
  } else if (def.dungeon) {
    const Dg = DUNGEONS[def.dungeon];
    const ptxt = p.party ? `Deine Gruppe (${p.party.members.length}) betritt eine gemeinsame Instanz.` : 'Du bist allein — mit einer Gruppe ist es viel leichter!';
    const U = unlockedTier(p, def.dungeon), best = p.c.dtier?.[def.dungeon] || 0;
    D.text = `${Dg.name}\nEmpfohlene Stufe ${Dg.rec} · Mindeststufe ${Dg.minLevel}\n${ptxt}\nAm Ende wartet ein mächtiger Boss.\nDungeon-Stufe: ${best ? `Rekord Stufe ${best}, freigeschaltet bis Stufe ${U}` : 'schaffe Stufe 1, um Stufe 2 freizuschalten'}.`;
    if (p.c.level >= HARD_LEVEL) {
      const H = unlockedTier(p, def.dungeon, true), S = SETS[HARD_LOOT[def.dungeon].set];
      D.text += `\n☠ Schwer (Stufe 30): In der Truhe liegt mit Glück ein Teil von „${S.name}“: ${S.idea}`;
      for (const t of [...new Set([H, H - 1, 1].filter((t) => t >= 1))]) D.opts.push({ a: 'enter', tier: t, hard: true, label: `☠ Schwer${t > 1 ? ` · Stufe ${t} · Monster +${tierInfo(t).hp} % · Beute +${tierInfo(t).loot} %` : ' betreten (Stufe 30)'}` });
    } else D.text += `\n☠ Eine schwere Version öffnet sich ab Stufe ${HARD_LEVEL}.`;
    for (const t of [...new Set([1, U - 2, U - 1, U].filter((t) => t >= 1))]) {
      const ti = tierInfo(t);
      D.opts.push({ a: 'enter', tier: t, label: t === 1 ? '⚔ Stufe 1 betreten' : `⚔ Stufe ${t} · Monster +${ti.hp} % · Beute +${ti.loot} %` });
    }
    D.opts.push({ a: 'close', label: 'Lieber nicht' });
  } else if (def.exit) {
    D.text = p.inst.dungeon?.cleared ? 'Der Dungeon ist geschafft! Zurück ans Tageslicht?' : 'Den Dungeon verlassen?';
    D.opts.push({ a: 'leave', label: 'Verlassen' }, { a: 'close', label: 'Bleiben' });
  } else D.opts.push({ a: 'close', label: 'Tschüss' });
  p.send(D);
}

function wearCostume(p, { outfit: id, slot }, mode = 'wear') {
  if (slot !== undefined && !COSTUME_SLOTS.includes(slot)) return;
  if (id !== null && (typeof id !== 'string' || !Object.hasOwn(COSTUMES, id))) return;
  const c = p.c, slots = slot ? [slot] : COSTUME_SLOTS;
  if (id === null && mode === 'buy') return;
  if (id && slots.some(s => !c.costumes[s].includes(id))) {
    if (mode === 'wear') return;
    if (mode === 'buy') {
      const price = costumePrice(c.costumes, id, slot);
      if (c.gold < price) return p.send({ t: 'err', msg: 'Nicht genug Gold.' });
      c.gold -= price;
    }
    for (const s of slots) if (!c.costumes[s].includes(id)) c.costumes[s].push(id);
  }
  if (slots.every(s => c.costume[s] === id)) return;
  for (const s of slots) c.costume[s] = id;
  p.version++;
  p.dirtyMe = true;
}

function npcAction(p, msg) {
  const n = p.inst.npcs.get(msg.id);
  if (!n || dist(p, n) > 7) return;
  const def = NPCS[n.npc];
  switch (msg.a) {
    case 'outfit':
      if (def.boutique) wearCostume(p, msg, 'buy');
      break;
    case 'enter':
      if (def.dungeon && allow(p, 'dungeon')) enterDungeon(p, def.dungeon, msg.tier, msg.hard === true);
      break;
    case 'leave':
      if (def.exit) leaveDungeon(p);
      break;
    case 'tp': {
      const t = TELEPORTS.find((x) => x.id === msg.dest);
      if (!def.teleport || !t) return;
      p.x = t.x; p.z = t.z;
      p.target = null;
      p.send({ t: 'tp', x: t.x, z: t.z, fx: 1 });
      exploreCheck(p);
      break;
    }
    case 'class': {
      if (!def.classMaster || p.c.cls !== 'vagabund' || p.c.level < CLASS_LEVEL) return;
      const cls = CLASSES[msg.cls];
      if (!cls?.starter) return;
      const slots = new Set(cls.starter.map(id => ITEMS[id].slot));
      const needed = cls.starter.length - [...slots].filter(slot => !p.c.equip[slot]).length;
      if (freeSlots(p.c) < needed) return p.send({ t: 'err', msg: `Für den Klassenwechsel brauchst du ${needed} freie Plätze im Inventar.` });
      p.c.cls = msg.cls;
      p.c.build = null;
      p.c.stats = { ...BASE_STATS };
      // Starter-Ausrüstung anlegen, alte Teile ins Inventar
      for (const id of cls.starter) {
        const d = ITEMS[id];
        const old = p.c.equip[d.slot];
        p.c.equip[d.slot] = { id, r: 1, b: {} };
        if (old) addItem(p.c, old);
      }
      p.recalc();
      p.hp = p.s.maxHp;
      p.mp = p.s.maxMp;
      p.version++;
      // neue Klassenfertigkeiten in leere Hotbar-Plätze legen
      p.c.hotbar = p.c.hotbar.map((h) => (h && h.s && SKILLS[h.s]?.cls !== 'vagabund' ? null : h));
      p.inst.near(p, { t: 'lvl', id: p.id, lvl: p.c.level, cls: 1 }, 60);
      p.send({ t: 'classdone', cls: msg.cls });
      sendAll({ t: 'chat', ch: 'world', from: '★', msg: `${p.name} ist jetzt ${cls.name}!` });
      p.dirtyMe = true;
      break;
    }
    case 'pet_get': {
      if (!def.stable) return;
      if (petBuy(p, msg.m)) npcMain(p, n, def, { t: 'dlg', id: n.id, npc: n.npc, name: def.name, title: def.title, text: def.greet || '', opts: [] });
      break;
    }
    case 'mount_get': case 'mount_sel': {
      const M = typeof msg.m === 'string' && Object.hasOwn(MOUNTS, msg.m) && MOUNTS[msg.m];
      if (!def.stable || !M || p.c.level < MOUNT_LEVEL) return;
      p.c.mounts = p.c.mounts || [];
      if (msg.a === 'mount_get' && !p.c.mounts.includes(msg.m)) {
        const price = p.c.mounts.length ? MOUNT_PRICE : 0;
        if (p.c.gold < price) return p.send({ t: 'err', msg: 'Nicht genug Gold' });
        p.c.gold -= price;
        p.c.mounts.push(msg.m);
        p.dirtyMe = true;
        notice(p, `Neues Reittier: ${M.name}! Mit R auf- und absteigen.`, 'level');
      }
      if (!p.c.mounts.includes(msg.m)) return;
      if (p.c.mount !== msg.m && p.c.riding) { p.c.mount = msg.m; p.version++; }
      p.c.mount = msg.m;
      setRiding(p, true);
      npcDialog(p, n);
      break;
    }
    case 'qaccept': {
      const q = QUESTS[msg.q];
      if (!q || questGiver(q) !== n.npc || !questAvailable(q, msg.q, p.c)) return;
      p.c.quests.active[msg.q] = 0;
      notice(p, `Neuer Auftrag: ${q.name}`, 'quest');
      p.dirtyMe = true;
      if (questType(q) === 'explore') exploreCheck(p);
      npcDialog(p, n);
      break;
    }
    case 'qdone': {
      const q = QUESTS[msg.q];
      if (!q || questGiver(q) !== n.npc || p.c.quests.active[msg.q] === undefined) return;
      if (questType(q) === 'deliver' || questCount(q, p.c.quests.active[msg.q], p.c.inv) < questNeed(q)) return;
      finishQuest(p, msg.q);
      if (q.done) { const D = { t: 'dlg', id: n.id, npc: n.npc, name: def.name, title: def.title, text: q.done, opts: [{ a: 'back', label: 'Weiter' }, { a: 'close', label: 'Tschüss' }] }; p.send(D); }
      else npcDialog(p, n);
      break;
    }
    case 'talentreset': {
      if (!def.classMaster || !Object.keys(p.c.talents).length) return;
      const cost = talentRespecCost(p.c.level);
      if (p.c.gold < cost) return p.send({ t: 'err', msg: 'Nicht genug Gold' });
      p.c.gold -= cost;
      p.c.talents = {};
      p.recalc();
      notice(p, 'Deine Talente sind zurückgesetzt. Wähle neu im Fertigkeiten-Fenster (K).', 'class');
      break;
    }
    case 'shop': if (def.shop) p.send({ t: 'shop', id: n.id, npc: n.npc, name: def.name, items: def.shop, text: def.greet }); break;
    case 'main': npcMain(p, n, def, { t: 'dlg', id: n.id, npc: n.npc, name: def.name, title: def.title, text: def.greet || '', opts: [] }); break;
    case 'back': npcDialog(p, n); break;
  }
}

// ---------------------------------------------------------------- Gegenstände
function useItem(p, slot) {
  const it = p.c.inv[slot];
  if (!it) return;
  const def = ITEMS[it.id];
  if (isEquip(def)) return equip(p, slot);
  if (def.slot !== 'use' || p.dead) return;
  if (def.lvl > p.c.level) return p.send({ t: 'err', msg: `Benötigt Stufe ${def.lvl}` });
  const now = G.now;
  if (def.use.home) {
    removeItem(p.c, it.id, 1);
    p.dirtyMe = true;
    if (p.inst.dungeon || p.inst.map.sky) leaveDungeon(p, true);
    else {
      p.x = RESPAWN.x; p.z = RESPAWN.z + 2;
      p.send({ t: 'tp', x: p.x, z: p.z, fx: 1 });
    }
    return;
  }
  if (p.potionUntil > now) return p.send({ t: 'err', msg: 'Noch nicht bereit' });
  p.potionUntil = now + 1500;
  if (def.use.hp) healPlayer(p, p, def.use.hp, 'potion');
  if (def.use.mp) {
    p.mp = Math.min(p.s.maxMp, p.mp + def.use.mp);
    p.inst.near(p, { t: 'fx', fx: 'mana', id: p.id });
  }
  removeItem(p.c, it.id, 1);
  p.send({ t: 'cd', k: 'potion', ms: 1500 });
  p.dirtyMe = true;
}

function equip(p, slot) {
  const it = p.c.inv[slot];
  if (!it) return;
  const def = ITEMS[it.id];
  if (!isEquip(def)) return;
  if (!canUseItem(def, p.c)) {
    const msg = fitsClass(def, p.c.cls) ? `Benötigt Stufe ${def.lvl}`
      : `${def.name} · Nur für ${def.cls?.map(c => CLASSES[c].name).join(', ') || 'freigegebene Klassen'}`;
    return p.send({ t: 'err', msg });
  }
  const old = p.c.equip[def.slot];
  p.c.equip[def.slot] = it;
  p.c.inv[slot] = old || null;
  p.recalc();
  if (completeSet(p.c.equip)) { p.c.kills._set = 1; checkAch(p); }
  p.version++;
  p.inst.near(p, { t: 'fx', fx: 'equip', id: p.id });
}

function unequip(p, es) {
  if (!EQUIP_SLOTS.includes(es) || !p.c.equip[es]) return;
  if (freeSlots(p.c) < 1) return p.send({ t: 'err', msg: 'Inventar ist voll' });
  addItem(p.c, p.c.equip[es]);
  p.c.equip[es] = null;
  p.recalc();
  p.version++;
}

// ---------------------------------------------------------------- Reiten
export function setRiding(p, on) {
  on = !!on && !!MOUNTS[p.c.mount] && !p.dead;
  if (!!p.c.riding === on) return;
  p.c.riding = on;
  p.sit = false;
  p.recalc();
  p.version++;
  p.inst.near(p, { t: 'fx', fx: 'mount', id: p.id, on: on ? 1 : 0 });
}

// ---------------------------------------------------------------- Veredeln
function refine(p, m) {
  const smith = [...p.inst.npcs.values()].find((n) => NPCS[n.npc].refine && dist(p, n) < 9);
  if (!smith) return p.send({ t: 'err', msg: 'Nur beim Schmied möglich' });
  const where = m.es ? 'equip' : 'inv';
  const it = m.es ? (EQUIP_SLOTS.includes(m.es) ? p.c.equip[m.es] : null) : p.c.inv[m.slot | 0];
  const def = it && ITEMS[it.id];
  if (!def || !isEquip(def)) return;
  const u = it.u | 0;
  if (u >= REFINE_MAX) return p.send({ t: 'err', msg: 'Schon auf +10!' });
  const stones = REFINE_STONES[u], gold = refineGold(def, u);
  if (countItem(p.c, 'funkelstein') < stones) return p.send({ t: 'err', msg: `Du brauchst ${stones} Funkelstein${stones > 1 ? 'e' : ''}` });
  if (p.c.gold < gold) return p.send({ t: 'err', msg: 'Nicht genug Gold' });
  const prot = !!m.prot && u >= REFINE_SAFE && countItem(p.c, 'schutzrolle') > 0;
  removeItem(p.c, 'funkelstein', stones);
  p.c.gold -= gold;
  const ok = Math.random() * 100 < REFINE_CHANCE[u];
  let nu = u;
  if (ok) nu = u + 1;
  else if (u >= REFINE_SAFE) {
    if (prot) removeItem(p.c, 'schutzrolle', 1);
    else nu = u - 1;
  }
  if (nu) it.u = nu; else delete it.u;
  p.c.kills._maxu = Math.max(p.c.kills._maxu || 0, nu);
  checkAch(p);
  if (where === 'equip') { p.recalc(); p.version++; }
  p.send({ t: 'refined', ok, u: nu, from: u, id: it.id, prot: !ok && prot });
  if (ok && nu >= 7) sendAll({ t: 'chat', ch: 'world', from: '★', msg: `${p.name} hat ${def.name} auf +${nu} veredelt!` });
  if (ok) p.inst.near(p, { t: 'fx', fx: 'refine', id: p.id, u: nu });
  p.dirtyMe = true;
}

function nearShop(p) {
  for (const n of p.inst.npcs.values()) if (NPCS[n.npc].shop && dist(p, n) < 9) return n;
  return null;
}

// ---------------------------------------------------------------- Chat & Befehle
function chat(p, raw) {
  const msg = String(raw || '').slice(0, 160).trim();
  if (!msg) return;
  if (!allow(p, 'chat')) return;
  if (msg[0] !== '/') {
    const line = { t: 'chat', ch: 'say', from: p.name, id: p.id, msg };
    for (const o of p.inst.players.values()) {
      if (Math.abs(p.x - o.x) <= 45 && Math.abs(p.z - o.z) <= 45 && !blocked(p, o)) o.send(line);
    }
    return;
  }
  const [cmd, ...rest] = msg.slice(1).split(' ');
  const arg = rest.join(' ');
  switch (cmd.toLowerCase()) {
    case 'g': case 'p': case 'gruppe': return party.partyChat(p, arg);
    case 'r': case 'welt': case 's':
      for (const o of G.players.values()) if (!blocked(p, o)) o.send({ t: 'chat', ch: 'world', from: p.name, msg: arg });
      return;
    case 'w': case 'f': case 'flüstern': {
      const [to, ...m] = rest;
      const t = G.byName.get(String(to || '').toLowerCase());
      if (!t || blocked(p, t)) return sysMsg(p, 'Dieser Spieler ist nicht erreichbar.');
      t.send({ t: 'chat', ch: 'whisper', from: p.name, msg: m.join(' ') });
      p.send({ t: 'chat', ch: 'whisper', from: '→ ' + t.name, msg: m.join(' ') });
      return;
    }
    case 'einladen': case 'invite': case 'inv': return allow(p, 'ask') && party.invite(p, rest[0]);
    case 'handeln': case 'handel': case 'trade': return allow(p, 'ask') && trade.request(p, rest[0]);
    case 'freund': case 'friend': return allow(p, 'ask') && friends.action(p, { a: 'add', name: rest[0] });
    case 'verlassen': case 'leave': return party.leave(p);
    case 'kick': return party.kick(p, rest[0]);
    case 'sitzen': case 'sit': p.sit = !p.sit; return;
    case 'wer': case 'who': return sysMsg(p, `Online (${G.players.size}): ` + [...G.players.values()].map((o) => `${o.name} (${o.c.level})`).join(', '));
    case 'block': case 'freigeben': case 'melden': case 'unblock': case 'report':
      return safety(p, { a: cmd.toLowerCase() === 'block' ? 'block' : ['melden', 'report'].includes(cmd.toLowerCase()) ? 'report' : 'release', name: rest[0], reason: rest.slice(1).join(' ') });
    case 'hilfe': case 'help':
      sysMsg(p, 'Befehle: /g Text (Gruppe) · /r Text (Welt) · /w Name Text (Flüstern) · /einladen Name · /handeln Name · /verlassen · /wer · /sitzen · /block Name · /freigeben Name · /melden Name Grund');
      if (G.dev) sysMsg(p, 'Dev: /level N · /gold N · /item id [anzahl] · /heal · /xp N · /dungeon id · /tp x z · /toeten (Ziel) · /boss [2|0] · /champ · /invasion · /kobold · /jackpot · /zeit 0–23 · /wetter regen|nebel|wind|schnee|klar|aus');
      return;
  }
  if (!G.dev) return sysMsg(p, 'Unbekannter Befehl. /hilfe');
  switch (cmd.toLowerCase()) {
    case 'level': {
      const L = Math.max(1, Math.min(MAX_LEVEL, parseInt(rest[0]) || 1));
      p.c.level = L; p.c.xp = 0; syncKit(p.c); p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.version++;
      p.inst.near(p, { t: 'lvl', id: p.id, lvl: L }, 60);
      p.dirtyMe = true;
      return;
    }
    // /pfad feuer 1 0 = Klasse, Pfad, Form und Vertiefung direkt setzen (mit passender Waffe)
    case 'pfad': {
      const P = PATHS[rest[0]];
      if (!P) return sysMsg(p, 'Wege: ' + Object.keys(PATHS).join(', '));
      p.c.cls = P.cls; p.c.build = { path: P.id };
      if (rest[1]) p.c.build.form = +rest[1] ? 1 : 0;
      if (rest[2]) p.c.build.mod = +rest[2] ? 1 : 0;
      if (!p.c.hotbar.some((h) => KIT[h?.s])) p.c.hotbar.fill(null, 0, 8);
      syncKit(p.c); resetKit(p);
      if (!fitsClass(ITEMS[p.c.equip.weapon?.id], P.cls)) p.c.equip.weapon = { id: CLASSES[P.cls].starter[0], r: 1, b: {} };
      p.combatUntil = 0; p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp; p.version++; p.dirtyMe = true;
      return;
    }
    case 'prolog': {   // Einstiegsabenteuer ab Schritt n (0 = Anfang)
      if (p.inst.prolog) endProlog(p, true);
      p.acc.char.prolog = parseInt(rest[0]) || 0;
      if (p.acc.char.prolog > 2 && !p.acc.char.inv.includes(null)) return;
      if (p.acc.char.prolog > 2) { p.acc.char.equip.weapon = { id: 'karawanenklinge', r: 1, b: {} }; p.recalc(); p.version++; }
      p.inst.removePlayer(p);
      startProlog(p, Instance);
      return;
    }
    case 'puppen': {   // Übungsziele, die viel aushalten und nicht zurückschlagen
      for (const m of p.inst.mobs.values()) if (m.puppe === p.id) { m.dead = true; m.removeAt = G.now; }
      for (let k = 0; k < Math.min(12, parseInt(rest[0]) || 5); k++) {
        const m = new Mob('puschel', p.x + (k % 3 - 1) * 1.6, p.z + 5 + Math.floor(k / 3) * 1.4, p.inst);
        m.maxHp = m.hp = 1e6; m.atk = 0; m.puppe = p.id; m.respawnAt = 0; p.inst.addMob(m);
      }
      return;
    }
    case 'boss': {   // direkt zum Endboss: /boss · /boss 2 (zweite Phase) · /boss 0 (besiegen)
      const b = [...p.inst.mobs.values()].find((m) => m.def.boss === 'final' && !m.dead);
      if (!b) return sysMsg(p, 'Hier ist kein Endboss');
      if (rest[0] === '0') { b.cineUntil = p.inst.cineUntil = 0; b.shields = null; p.target = b.id; damageMob(p, b, b.hp + 1, { dev: true }); return; }
      if (rest[0] === '2') { b.hp = Math.min(b.hp, b.maxHp * 0.34); return; }
      for (const m of p.inst.mobs.values()) if (m !== b && !m.dead) { m.dead = true; m.removeAt = G.now; }
      wegSkip(p.inst); p.inst.updateDoors();
      const [x, z] = p.inst.map.nearestWalkable(b.x, b.z + 5);
      p.x = x; p.z = z; p.send({ t: 'tp', x, z, fx: 1 }); addThreat(b, p, 10);
      return;
    }
    case 'xp': giveXp(p, parseInt(rest[0]) || 100); return;
    case 'gold': p.c.gold += parseInt(rest[0]) || 1000; p.dirtyMe = true; return;
    case 'heal': p.hp = p.s.maxHp; p.mp = p.s.maxMp; return;
    case 'toeten': case 'kill': { const m = p.inst.mobs.get(p.target); if (m && !m.dead) damageMob(p, m, m.hp + 1, { dev: true }); else sysMsg(p, 'Erst ein Monster angreifen'); return; }
    case 'dungeon': if (DUNGEONS[rest[0]]) enterDungeon(p, rest[0], +rest[1] || 1, rest.includes('schwer')); else sysMsg(p, 'Dungeons: ' + Object.keys(DUNGEONS).join(', ')); return;
    case 'tp': {
      const x = parseFloat(rest[0]), z = parseFloat(rest[1]);
      if (!num(x) || !num(z) || !p.inst.map.walkable(x, z)) return sysMsg(p, 'Ungültige Position');
      p.x = x; p.z = z; p.target = null;
      p.send({ t: 'tp', x, z, fx: 1 });
      exploreCheck(p);
      return;
    }
    case 'wal': G.testWhale=G.now-(rest[0]==='ende'?1080001:0); return;
    case 'zeit': {   // /zeit 22 – Uhrzeit im Spiel stellen (für alle)
      const hh = parseFloat(rest[0]);
      if (!num(hh) || hh < 0 || hh >= 24) return sysMsg(p, 'Uhrzeit 0–23, z. B. /zeit 22');
      const real = Date.now();
      G.clockShift = Math.round(((hh / 24 - dayTime(real)) % 1 + 1) % 1 * DAY_MS);
      sendAll({ t: 'clock', now: real + G.clockShift, w: G.weatherForce || null });
      return sysMsg(p, `Uhrzeit auf ${hh} Uhr gestellt.`);
    }
    case 'wetter': {   // /wetter regen|nebel|wind|schnee|klar – Wetter erzwingen, /wetter aus – wieder normal
      const w = rest[0];
      G.weatherForce = WEATHER[w] ? w : null;
      sendAll({ t: 'clock', now: Date.now() + (G.clockShift || 0), w: G.weatherForce });
      return sysMsg(p, G.weatherForce ? `Wetter: ${WEATHER[w].name}` : 'Wetter wieder normal.');
    }
    case 'invasion': if (!p.inst.dungeon) { p.inst.invasion = null; p.inst.invasionAt = 1; } return;
    case 'kobold': if (!p.inst.dungeon) { p.inst.goblin = null; p.inst.goblinAt = 1; } return;
    case 'jackpot': {   // Testbeute auf den Boden: je ein Teil jeder Seltenheit, ein Set-Teil, ein Unikat
      const pick = (f) => { const l = Object.values(ITEMS).filter(f); return l[Math.floor(Math.random() * l.length)]?.id; };
      const ids = [[pick((d) => d.slot === 'weapon' && !d.uniq && !SET_OF[d.id]), 1], [pick((d) => d.slot === 'body' && !d.uniq && !SET_OF[d.id]), 2], [pick((d) => d.slot === 'head' && !d.uniq && !SET_OF[d.id]), 3], [pick((d) => SET_OF[d.id]), 0], [pick((d) => d.uniq), 4]];
      ids.forEach(([id, r], k) => { if (!id) return; const it = makeItem(id, 0, r); if (r === 4) it.r = 4; const a = (k / ids.length) * Math.PI * 2; p.inst.addDrop(new Drop(it, p.x + Math.cos(a) * 2.2, p.z + Math.sin(a) * 2.2, p.tagKey())); });
      return;
    }
    case 'champ': { // nächstes Monster zum Champion machen
      let best = null, bd = 30;
      for (const m of p.inst.mobs.values()) { const d = dist(p, m); if (!m.dead && !m.def.boss && !m.def.rare && d < bd) { bd = d; best = m; } }
      if (best) { best.setChamp(rest[0] && ['wuetend', 'riesig', 'golden', 'flink'].includes(rest[0]) ? rest[0] : 'riesig'); best.version++; }
      return;
    }
    case 'item': {
      if (!ITEMS[rest[0]]) return sysMsg(p, 'Unbekanntes Item');
      const it = makeItem(rest[0], 0, parseInt(rest[2]) || 0);
      if (it.n) it.n = parseInt(rest[1]) || 1;
      addItem(p.c, it); p.dirtyMe = true;
      return;
    }
  }
  sysMsg(p, 'Unbekannter Befehl. /hilfe');
}

// ---------------------------------------------------------------- Garderobe (nur Testmodus)
// Anprobe ohne Mindeststufe. Bei einer Waffe wechselt die Vorschau zur passenden Klasse.
function devWear(p, m) {
  if (!G.dev) return;
  if (m.outfit !== undefined) return wearCostume(p, m, 'dev');
  if (m.cls !== undefined) {
    if (!CLASSES[m.cls]) return;
    p.c.cls = m.cls;
    if (p.c.equip.weapon && !fitsClass(ITEMS[p.c.equip.weapon.id], m.cls)) p.c.equip.weapon = null;
  }
  if (m.lvl !== undefined) { p.c.level = Math.max(1, Math.min(MAX_LEVEL, m.lvl | 0)); p.c.xp = 0; p.inst.near(p, { t: 'lvl', id: p.id, lvl: p.c.level }, 60); }
  const put = (id) => {
    const def = ITEMS[id];
    if (!def || !isEquip(def)) return;
    // In der Garderobe die passende Klasse mit anprobieren.
    if (def.slot === 'weapon' && !fitsClass(def, p.c.cls)) p.c.cls = def.cls[0];
    const it = makeItem(id, 0, Math.max(0, Math.min(4, m.r | 0)));
    it.u = Math.max(0, Math.min(10, m.u | 0));
    p.c.equip[def.slot] = it;
    if (COSTUME_SLOTS.includes(def.slot)) p.c.costume[def.slot] = null;
  };
  if (typeof m.id === 'string') put(m.id);
  if (Array.isArray(m.ids)) for (const id of m.ids.slice(0, 8)) put(id);
  if (m.off && EQUIP_SLOTS.includes(m.off)) {
    p.c.equip[m.off] = null;
    if (COSTUME_SLOTS.includes(m.off)) p.c.costume[m.off] = null;
  }
  if (m.u !== undefined && !m.id && !m.ids) for (const s of EQUIP_SLOTS) if (p.c.equip[s]) p.c.equip[s].u = Math.max(0, Math.min(10, m.u | 0));
  p.recalc(); p.hp = p.s.maxHp; p.mp = p.s.maxMp;
  p.version++; p.dirtyMe = true;
  p.inst.near(p, { t: 'fx', fx: 'equip', id: p.id });
}

// ---------------------------------------------------------------- Dispatcher
export function handle(p, m) {
  const now = G.now;
  const inst = p.inst;
  if (!inst) return;
  switch (m.t) {
    case 'lift': case 'fall': return travel(p,m,Instance);
    case 'mv': {
      if (p.dead || !num(m.x) || !num(m.z)) return;
      if (p.ice) { if (Math.hypot(m.x - p.x, m.z - p.z) > 0.3) p.send({ t: 'tp', x: p.x, z: p.z }); return; }   // im Eisgrab
      if (p.dashUntil > now) return;   // Sprung läuft: ältere Meldungen zählen nicht mehr
      const dt = Math.min(1, (now - (p.lastMoveAt || now)) / 1000);
      p.lastMoveAt = now;
      p.moveBudget = Math.min(8, (p.moveBudget ?? 2) + dt * (p.s.speed || PLAYER_SPEED) * 1.35);
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d > p.moveBudget + 0.6 || !inst.map.walkable(m.x, m.z)) {
        // Nur wiederholte große Korrekturen protokollieren. Netzwerkprobleme sind kein Sperrgrund.
        if (d > 8 && !G.dev && G.report) {
          if (!(p.moveWindow > now)) { p.moveWindow = now + 60000; p.corrections = 0; }
          if (++p.corrections === 12) console.warn('Häufige Positionskorrekturen', p.name);
        }
        p.send({ t: 'tp', x: p.x, z: p.z });
        return;
      }
      p.moveBudget = Math.max(-0.6, p.moveBudget - d);
      if (p.casting && Math.hypot(m.x - p.casting.sx, m.z - p.casting.sz) > 0.4) cancelCast(p);
      p.x = m.x; p.z = m.z;
      if (num(m.f)) p.f = m.f;
      p.moving = !!m.m;
      p.lastMove = now;
      if (d > 0.05) p.sit = false;
      exploreCheck(p);
      return;
    }
    case 'atk': {
      if (p.ice) return;
      const mob = inst.mobs.get(m.id);
      p.target = mob && !mob.dead ? mob.id : null;
      if (p.target) { p.sit = false; setRiding(p, false); }
      return;
    }
    case 'skill': setRiding(p, false); return useSkill(p, m.k, m.id, m.x, m.z);
    case 'costume': return wearCostume(p, m);
    case 'devwear': return devWear(p, m);
    case 'mount':
      if (!p.c.mounts?.length) return p.send({ t: 'err', msg: `Noch kein Reittier – ab Stufe ${MOUNT_LEVEL} bei Stallmeisterin Hanni` });
      if (p.casting) return;
      return setRiding(p, !p.c.riding);
    case 'cancel': return cancelCast(p);
    case 'prolog': if (m.a === 'skip') endProlog(p, true); return;
    case 'sit': if (!p.dead) { if (m.v) setRiding(p, false); p.sit = !!m.v; } return;
    case 'chat': return chat(p, m.msg);
    case 'respawn': {
      if (!p.dead) return;
      if (inst.prolog) revivePlayer(p, 1, ...inst.map.nearestWalkable(...prologRespawn(inst)));
      else if (inst.weg) { inst.weg.vals.delete(p.id); revivePlayer(p, 0.5, ...inst.map.nearestWalkable(...wegRespawn(inst))); }
      else if (inst.map.sky) revivePlayer(p, 0.5, inst.map.respawn.x, inst.map.respawn.z);
      else revivePlayer(p, 0.5, RESPAWN.x + (Math.random() - 0.5) * 3, RESPAWN.z + 1);
      p.send({ t: 'tp', x: p.x, z: p.z });
      return;
    }
    case 'npc': {
      const n = inst.npcs.get(m.id);
      const c = inst.chests.get(m.id);
      if (c) { if (dist(p, c) < 4.5) openChest(p, c); return; }
      if (!n) return;
      if (dist(p, n) > 7) return p.send({ t: 'err', msg: 'Zu weit entfernt' });
      if (inst.prolog) return prologNpc(p, n);
      return npcDialog(p, n);
    }
    case 'npcact': return npcAction(p, m);
    case 'qabort': {
      if (typeof m.q !== 'string' || p.c.quests.active[m.q] === undefined) return;
      delete p.c.quests.active[m.q];
      notice(p, `Auftrag abgebrochen: ${QUESTS[m.q]?.name || ''}`, 'warn');
      p.dirtyMe = true;
      return;
    }
    case 'pick': {
      const d = inst.drops.get(m.id);
      if (!d || p.dead) return;
      if (dist(p, d) > PICKUP_RANGE + 1) return p.send({ t: 'err', msg: 'Zu weit entfernt' });
      const err = takeDrop(p, d, now);
      if (err) p.send({ t: 'err', msg: err });
      return;
    }
    case 'pet': return petAction(p, m);
    case 'use': if (num(m.slot)) useItem(p, m.slot | 0); else if (m.id) { const i = p.c.inv.findIndex((s) => s && s.id === m.id); if (i >= 0) useItem(p, i); } p.dirtyMe = true; return;
    case 'equip': if (num(m.slot)) equip(p, m.slot | 0); p.dirtyMe = true; return;
    case 'unequip': unequip(p, m.es); p.dirtyMe = true; return;
    case 'swap': {
      const a = m.a | 0, b = m.b | 0;
      if (a < 0 || b < 0 || a >= INVENTORY_SIZE || b >= INVENTORY_SIZE) return;
      [p.c.inv[a], p.c.inv[b]] = [p.c.inv[b], p.c.inv[a]];
      p.dirtyMe = true;
      return;
    }
    case 'sort': {
      // Ausrüstung (nach Platz, Qualität, Stufe), dann Tränke, dann Beute; Lücken ans Ende
      const ORDER = { weapon: 0, head: 1, body: 2, feet: 3, ring: 4, use: 5, etc: 6 };
      const key = (it) => { const d = ITEMS[it.id] || {}; return [ORDER[d.slot] ?? 7, -(d.uniq ? 9 : it.r || 0), -(d.lvl || 0), d.name || it.id]; };
      const items = p.c.inv.filter(Boolean).sort((x, y) => { const a = key(x), b = key(y); for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; });
      p.c.inv = [...items, ...new Array(INVENTORY_SIZE - items.length).fill(null)];
      p.dirtyMe = true;
      return;
    }
    case 'trash': if (num(m.slot) && p.c.inv[m.slot | 0]) { p.c.inv[m.slot | 0] = null; p.dirtyMe = true; } return;
    case 'buy': {
      const n = inst.npcs.get(m.id);
      if (!n || dist(p, n) > 9) return;
      const def = NPCS[n.npc];
      if (!def.shop || !def.shop.includes(m.item)) return;
      const it = ITEMS[m.item];
      const cnt = it.stack ? Math.max(1, Math.min(99, m.n | 0 || 1)) : 1;
      const cost = it.price * cnt;
      if (p.c.gold < cost) return p.send({ t: 'err', msg: 'Nicht genug Gold' });
      if (!addItem(p.c, it.stack ? { id: it.id, n: cnt } : { id: it.id, r: 0 })) return p.send({ t: 'err', msg: 'Inventar ist voll' });
      p.c.gold -= cost;
      p.send({ t: 'got', item: it.id, n: cnt, buy: 1 });
      p.dirtyMe = true;
      return;
    }
    case 'sell': {
      const it = p.c.inv[m.slot | 0];
      if (!it || !nearShop(p)) return p.send({ t: 'err', msg: 'Kein Händler in der Nähe' });
      const v = sellPrice(it) * (it.n || 1);
      p.c.inv[m.slot | 0] = null;
      p.c.gold += v;
      p.send({ t: 'gold', v, sold: ITEMS[it.id].name });
      p.dirtyMe = true;
      return;
    }
    case 'refine': return refine(p, m);
    case 'talent': {
      const tier = m.tier | 0, T = TALENT_TIERS[tier], opt = TALENTS[m.id];
      if (!T || !opt || opt.tier !== tier || p.c.level < T.lvl || p.c.talents[tier]) return;
      p.c.talents[tier] = m.id;
      p.recalc();
      notice(p, `Talent gelernt: ${opt.name}`, 'level');
      return;
    }
    case 'title': {
      const t = String(m.v || '');
      if (t && !Object.keys(p.c.ach).some((id) => ACH[id]?.title === t)) return;
      p.c.title = t; p.version++; p.dirtyMe = true;
      return;
    }
    case 'selljunk': {
      if (!nearShop(p)) return p.send({ t: 'err', msg: 'Kein Händler in der Nähe' });
      // Plunder und gewöhnliche Ausrüstung verkaufen (nichts, was ein Auftrag braucht)
      const keep = new Set(['funkelstein', 'schutzrolle']);
      for (const qid of Object.keys(p.c.quests.active)) if (QUESTS[qid]?.item) keep.add(QUESTS[qid].item);
      let gold = 0, n = 0;
      p.c.inv.forEach((it, i) => {
        if (!it || keep.has(it.id)) return;
        const d = ITEMS[it.id];
        const junk = d.slot === 'etc' || (isEquip(d) && !(it.r > 0) && !it.u && !d.uniq && !SET_OF[it.id]);
        if (!junk) return;
        gold += sellPrice(it) * (it.n || 1); n++;
        p.c.inv[i] = null;
      });
      if (!n) return p.send({ t: 'err', msg: 'Kein Plunder im Inventar' });
      p.c.gold += gold;
      p.send({ t: 'gold', v: gold, sold: `${n}× Plunder` });
      p.dirtyMe = true;
      return;
    }
    case 'stat': {
      if (!['str', 'vit', 'dex', 'int'].includes(m.k) || freeStatPoints(p.c) < 1) return;
      p.c.stats[m.k]++;
      p.recalc();
      return;
    }
    case 'build': return buildAction(p, m);
    case 'skup': {
      if (p.ghost) return;
      if (Object.hasOwn(KIT, m.k)) {
        if (!p.c.skills[m.k] || p.c.skills[m.k] >= KIT_MAX || freeSkillPoints(p.c) < 1) return;
        p.c.skills[m.k]++; p.dirtyMe = true;
        return;
      }
      const def = SKILLS[m.k];
      if (!def || (def.cls !== 'vagabund' && def.cls !== p.c.cls)) return;
      if (def.req > p.c.level) return p.send({ t: 'err', msg: `Benötigt Stufe ${def.req}` });
      if ((p.c.skills[m.k] | 0) >= def.max || freeSkillPoints(p.c) < 1) return;
      p.c.skills[m.k] = (p.c.skills[m.k] | 0) + 1;
      if (p.c.skills[m.k] === 1) {
        const i = p.c.hotbar.findIndex((h) => !h);
        if (i >= 0 && i < 8) p.c.hotbar[i] = { s: m.k };
      }
      p.dirtyMe = true;
      return;
    }
    case 'hb': {
      const i = m.i | 0;
      if (i < 0 || i >= HOTBAR_SIZE) return;
      const v = m.v;
      if (!v) p.c.hotbar[i] = null;
      else if (v.s && (Object.hasOwn(SKILLS, v.s) || p.c.skills[v.s])) p.c.hotbar[i] = { s: v.s };
      else if (v.i && ITEMS[v.i]) p.c.hotbar[i] = { i: v.i };
      p.dirtyMe = true;
      return;
    }
    case 'safety': if (allow(p, 'ask')) safety(p, m); return;
    case 'trade': if (m.a === 'req' && !allow(p, 'ask')) return; return trade.action(p, m);
    case 'friend': if (m.a === 'add' && !allow(p, 'ask')) return; return friends.action(p, m);
    case 'board': if (!allow(p, 'board')) return; board.update(p); return p.send({ t: 'board', cats: board.top() });
    case 'pm': if (!allow(p, 'chat')) return; return friends.pm(p, m);
    case 'party': {
      if (m.a === 'invite') return allow(p, 'ask') && party.invite(p, m.name);
      if (m.a === 'accept') return party.accept(p, m.fid);
      if (m.a === 'decline') return party.decline(p, m.fid);
      if (m.a === 'leave') return party.leave(p);
      if (m.a === 'kick') return party.kick(p, m.name);
      return;
    }
    case 'ping': return p.send({ t: 'pong', ts: m.ts });
  }
}
