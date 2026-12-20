// Speichern & Laden der Accounts als JSON-Dateien (nur Node).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validName } from './account.js';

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

// Einmalig beim Übergang auf Welt 2, bevor ein Port geöffnet wird.
export function checkInitialState(core) {
  if (!LIVE) return false;
  const marker = path.join(WORLD, '.leerer-start');
  if (fs.existsSync(marker)) return fs.readFileSync(marker, 'utf8') === '0';
  if (!path.isAbsolute(BASE) || path.resolve(BASE) === '/' ||
      !process.env.RAILWAY_DEPLOYMENT_ID || Date.now() > Date.parse('2026-12-20T17:55:00Z')) {
    throw new Error('Ziel oder Zeitpunkt für den Neustart ungültig.');
  }
  const old = path.join(BASE, 'accounts');
  const board = path.join(BASE, 'bestenliste.json');
  const files = () => {
    const targets = [];
    if (fs.existsSync(old)) {
      if (!fs.lstatSync(old).isDirectory()) throw new Error('Ungültiger Kontenordner.');
      for (const name of fs.readdirSync(old)) {
        const match = /^(.+)\.json(?:\.tmp)?$/.exec(name);
        if (match && validName(decodeURIComponent(match[1]))) targets.push(path.join(old, name));
      }
    }
    for (const file of [board, board + '.tmp']) if (fs.existsSync(file)) targets.push(file);
    return targets;
  };
  const empty = () => fs.readdirSync(DIR).length === 0 && !fs.existsSync(BOARD) && !loadBoard();
  if (![WORLD, DIR].every(p => fs.lstatSync(p).isDirectory()) || !empty()) throw new Error('Welt 2 nicht leer.');
  const replies = [];
  const sock = { readyState: 1, send: msg => replies.push(JSON.parse(msg)) };
  core.message(sock, JSON.stringify({ t: 'auth', name: 'Startprobe', pass: crypto.randomUUID() }));
  if (replies[0]?.t !== 'needchar' || !empty()) throw new Error('Neuanmeldung fehlgeschlagen.');
  const targets = files();
  if (targets.some(p => !fs.lstatSync(p).isFile())) throw new Error('Unerwarteter Dateityp.');
  for (const p of targets) fs.unlinkSync(p);
  if (files().length || !empty()) throw new Error('Konten oder Bestenliste noch vorhanden.');
  fs.writeFileSync(marker, '0', { flag: 'wx', flush: true });
  return true;
}
