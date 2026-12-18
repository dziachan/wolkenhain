// Speichern & Laden der Accounts als JSON-Dateien (nur Node).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// DATA_DIR: dauerhafter Speicher beim Hoster (z. B. Railway-Volume unter /data)
const DIR = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'accounts') : path.join(ROOT, 'data', 'accounts');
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
