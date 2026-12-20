// Speichern & Laden der Accounts als JSON-Dateien (nur Node).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// DATA_DIR: dauerhafter Speicher beim Hoster (z. B. Railway-Volume unter /data)
// Railway setzt RAILWAY_VOLUME_MOUNT_PATH, sobald ein Volume angehängt ist – dann immer dorthin speichern
const BASE = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.DATA_DIR || path.join(ROOT, 'data');
// Auf dem Live-Server liegen Konten und Rangliste der neuen Welt getrennt von alten Spielständen.
const railwayTarget = [process.env.RAILWAY_PROJECT_ID, process.env.RAILWAY_ENVIRONMENT_ID, process.env.RAILWAY_SERVICE_ID].join('/');
const LIVE = process.env.RAILWAY_PUBLIC_DOMAIN === 'wolkenhain-production.up.railway.app'
  || crypto.createHash('sha256').update(railwayTarget).digest('hex') === 'f2909986b5f4f545afe010ef6f53f2ea31c3539be33e59e516282e7df2cb2d4e';
const WORLD = LIVE ? path.join(BASE, 'welt-2') : BASE;
const DIR = path.join(WORLD, 'accounts');
// Läuft der Server bei einem Hoster ohne dauerhaften Speicher, gehen Spielstände bei jedem Update verloren
export const PERSISTENT = !process.env.RAILWAY_ENVIRONMENT || !!process.env.RAILWAY_VOLUME_MOUNT_PATH;
fs.mkdirSync(DIR, { recursive: true });

const fileFor = (name) => path.join(DIR, encodeURIComponent(name.toLowerCase()) + '.json');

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

const BOARD = path.join(WORLD, 'bestenliste.json');
export function loadBoard() { try { return JSON.parse(fs.readFileSync(BOARD, 'utf8')); } catch { return null; } }
export function saveBoard(d) { fs.writeFileSync(BOARD + '.tmp', JSON.stringify(d)); fs.renameSync(BOARD + '.tmp', BOARD); }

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
