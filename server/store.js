// Speichern & Laden der Accounts (ein Charakter pro Account) als JSON-Dateien.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { INVENTORY_SIZE, HOTBAR_SIZE } from '../shared/constants.js';
import { RESPAWN } from '../shared/maps.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'accounts');
fs.mkdirSync(DIR, { recursive: true });

const fileFor = (name) => path.join(DIR, encodeURIComponent(name.toLowerCase()) + '.json');

export function validName(name) {
  return typeof name === 'string' && /^[A-Za-zÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß_-]{2,13}$/.test(name);
}

export function loadAccount(name) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(name), 'utf8'));
  } catch {
    return null;
  }
}

export function saveAccount(acc) {
  const f = fileFor(acc.name);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(acc));
  fs.renameSync(tmp, f);
}

export function hashPass(pass, salt) {
  return crypto.scryptSync(String(pass), salt, 32).toString('hex');
}

export function createAccount(name, pass) {
  const salt = crypto.randomBytes(12).toString('hex');
  return { name, salt, pass: hashPass(pass, salt), created: Date.now(), char: null };
}

export function checkPass(acc, pass) {
  const h = hashPass(pass, acc.salt);
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(acc.pass, 'hex'));
}

const HAIR = ['#5a3a24', '#2a2320', '#f3cf66', '#ff8fb1', '#5fb4ff', '#e8ecff', '#d0453b', '#7cc95a', '#9a6cff', '#ff9a3a'];
const EYES = ['#3a7aff', '#4fb36a', '#8a5a2b', '#9a6cff', '#e0453b', '#e8a33a', '#2ab0b0'];
const SKIN = ['#ffe6d2', '#f7d2b0', '#e8b890', '#c68c5f', '#8d5a3c'];

export function sanitizeLook(l = {}) {
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  return {
    hs: Math.max(0, Math.min(5, l.hs | 0)),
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
    hotbar,
    quests: { active: {}, done: {} },
    map: 'welt', x: RESPAWN.x + (Math.random() - 0.5) * 4, z: RESPAWN.z + 3 + Math.random() * 2,
    hp: null, mp: null,
    playtime: 0,
  };
}
