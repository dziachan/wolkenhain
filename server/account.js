// Charakter-Daten ohne Node-Abhängigkeiten (läuft auf dem Server und im Browser-Einzelspieler).
import { INVENTORY_SIZE, HOTBAR_SIZE } from '../shared/constants.js';
import { wardrobe } from '../shared/data/costumes.js';
import { RESPAWN } from '../shared/maps.js';

export function validName(name) {
  return typeof name === 'string' && /^[A-Za-zÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß_-]{2,13}$/.test(name);
}

export const ORIGINAL_HAIR = 6;
const HAIR = [
  '#5a3a24', '#2a2320', '#f3cf66', '#ff8fb1', '#5fb4ff', '#e8ecff', '#d0453b', '#7cc95a', '#9a6cff', '#ff9a3a',
  '#191d35', '#91334f', '#c46b48', '#f2d5a6', '#efdfff', '#a8b7cc', '#4b599b', '#167e85', '#76e5c4', '#ce5f9d',
];
const EYES = ['#3a7aff', '#4fb36a', '#8a5a2b', '#9a6cff', '#e0453b', '#e8a33a', '#2ab0b0'];
const SKIN = ['#ffe6d2', '#f7d2b0', '#e8b890', '#c68c5f', '#8d5a3c'];

export function sanitizeLook(l = {}) {
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  return {
    hs: ORIGINAL_HAIR,
    hc: pick(l.hc, HAIR),
    ec: pick(l.ec, EYES),
    sk: pick(l.sk, SKIN),
    g: l.g === 'm' ? 'm' : 'f',
  };
}
export const LOOK_OPTIONS = { HAIR, EYES, SKIN };

export function newChar(name, look) {
  const inv = new Array(INVENTORY_SIZE).fill(null);
  inv[0] = { id: 'trank_klein', n: 8 };
  inv[1] = { id: 'mana_klein', n: 3 };
  inv[2] = { id: 'heimkehr', n: 1 };
  const hotbar = new Array(HOTBAR_SIZE).fill(null);
  hotbar[0] = { s: 'v_hieb' };
  hotbar[8] = { i: 'trank_klein' };
  hotbar[9] = { i: 'mana_klein' };
  return {
    name, look: sanitizeLook(look), cls: 'vagabund', level: 1, xp: 0, gold: 50,
    stats: { str: 5, vit: 5, dex: 5, int: 5 },
    skills: { v_hieb: 1 },
    inv,
    equip: { weapon: { id: 'holzknueppel' }, body: { id: 'leinenhemd' }, feet: { id: 'sandalen' }, head: null, ring: null },
    hotbar, ...wardrobe(),
    quests: { active: {}, done: {} },
    map: 'welt', x: RESPAWN.x + (Math.random() - 0.5) * 4, z: RESPAWN.z + 3 + Math.random() * 2, wv: 2,
    hp: null, mp: null,
    playtime: 0,
  };
}
