// Speichern & Laden der Accounts als JSON-Dateien (nur Node).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WORLD, PERSISTENT } from './paths.js';
import { snapshot, seal } from './archive.js';
import { promisify } from 'node:util';
import { accNames } from './chars.js';

export { PERSISTENT };
const DIR = path.join(WORLD, 'accounts');
if (process.env.WORLD_DIR && !fs.existsSync(DIR) && process.env.WH_NEW_WORLD !== '1') {
  throw Error('WORLD_DIR enthält keine Kontenablage. Pfad oder Import prüfen.');
}
fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
for (const dir of [WORLD, DIR]) fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK | fs.constants.X_OK);

const fileFor = (name) => path.join(DIR, encodeURIComponent(name.toLowerCase()) + '.json');

export function loadAccount(name) {
  const f = fileFor(name);
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENAMETOOLONG') return null; throw e; }
  try { return JSON.parse(text); } catch { return rescue(f); }
}
// Beschädigte Kontodatei: letzte Sicherung nehmen. Nie so tun, als gäbe es das Konto nicht, sonst würde es überschrieben.
function rescue(f) {
  for (const day of backups().reverse()) {
    try {
      const acc = JSON.parse(fs.readFileSync(path.join(SAFE, day, path.basename(f)), 'utf8'));
      fs.renameSync(f, f + '.defekt');
      saveAccount(acc);
      console.error('Konto aus Sicherung', day, 'wiederhergestellt:', path.basename(f));
      return acc;
    } catch { /* ältere Sicherung versuchen */ }
  }
  throw new Error('Kontodatei beschädigt, keine Sicherung: ' + path.basename(f));
}

// ------------------------------------------------------------ Tägliche Sicherung (die letzten 7 Tage)
const SAFE = path.join(WORLD, 'sicherung');
const KEEP_DAYS = 7;
const backups = () => { try { return fs.readdirSync(SAFE).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort(); } catch { return []; } };
const external = process.env.WH_BACKUP_DIR;
let runningBackup;
export function backup() {
  return runningBackup ||= dailyBackup().finally(() => { runningBackup = null; });
}

async function dailyBackup() {
  const day = new Date().toISOString().slice(0, 10), to = path.join(SAFE, day);
  let made = false;
  if (!fs.existsSync(to)) {
    await fs.promises.mkdir(SAFE, { recursive: true, mode: 0o700 });
    const part = await fs.promises.mkdtemp(to + '.teil-');
    try {
      // Nur unveränderliche Dateien kopieren. Fehler dürfen keine fertige Sicherung vortäuschen.
      const files = (await fs.promises.readdir(DIR)).filter(f => f.endsWith('.json'));
      for (const f of files) {
        const dest = path.join(part, f);
        await fs.promises.copyFile(path.join(DIR, f), dest);
        JSON.parse(await fs.promises.readFile(dest, 'utf8'));
      }
      if (fs.existsSync(BOARD)) await fs.promises.copyFile(BOARD, path.join(part, 'rangliste.bak'));
      await fs.promises.rename(part, to);
    } catch (e) {
      await fs.promises.rm(part, { recursive: true, force: true });
      throw Error('Tageskopie unvollständig: ' + (e.code || 'Spielstand prüfen'));
    }
    for (const old of backups().slice(0, -KEEP_DAYS)) await fs.promises.rm(path.join(SAFE, old), { recursive: true, force: true });
    made = true;
  }
  if (external) {
    // Ein fehlender Mount darf nicht stillschweigend durch ein lokales Verzeichnis ersetzt werden.
    if (!path.isAbsolute(external) || !fs.statSync(external).isDirectory()) throw Error('WH_BACKUP_DIR prüfen');
    const file = path.join(external, 'wolkenhain-' + day + '.whb');
    if (!fs.existsSync(file) && (await fs.promises.readdir(DIR)).some(f => f.endsWith('.json'))) {
      await seal(snapshot(DIR), file);
      console.log('Verschlüsselte Tageskopie geprüft.');
    }
  }
  return made;
}

// Nur in der geschützten Serverablage. Keine Chatprotokolle und keine IP-Adressen.
export function report(entry) {
  const dir = path.join(WORLD, 'meldungen');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, entry.at.slice(0, 7) + '.jsonl');
  fs.appendFileSync(file, JSON.stringify(entry) + '\n', { mode: 0o600 });
}

export function saveAccount(acc) {
  const f = fileFor(acc.name);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(acc), { mode: 0o600 });
  fs.renameSync(tmp, f);
  remember(acc);
}

// Name (klein) -> Kontoname. Wird beim ersten Zugriff aus allen Konten aufgebaut und beim Speichern ergänzt.
let owners = null;
function remember(acc) { if (owners) for (const n of accNames(acc)) owners.set(n.toLowerCase(), acc.name); }
export function ownerOf(name) {
  if (!owners) {
    owners = new Map();
    for (const f of fs.readdirSync(DIR)) {
      if (!f.endsWith('.json')) continue;
      try { remember(loadAccount(decodeURIComponent(f.slice(0, -5)))); } catch (e) { console.error('Konto nicht lesbar', f, e.message); }
    }
  }
  return owners.get(String(name).toLowerCase()) || null;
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

// ------------------------------------------------------------ Passwörter online
// scrypt braucht bewusst viel Rechenzeit. Höchstens zwei rechnen gleichzeitig neben dem Spiel, der Rest wartet in einer kurzen Schlange.
const scrypt = promisify(crypto.scrypt);
let running = 0;
const queue = [];
async function hashAsync(pass, salt) {
  if (queue.length >= 40) return null;   // überlastet
  if (running >= 2) await new Promise((r) => queue.push(r)); else running++;
  try { return (await scrypt(String(pass), salt, 32)).toString('hex'); } finally { const next = queue.shift(); if (next) next(); else running--; }
}
export async function checkPassAsync(acc, pass) {
  const h = await hashAsync(pass, acc.salt);
  return h === null ? null : crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(acc.pass, 'hex'));
}
export async function createAccountAsync(name, pass) {
  const salt = crypto.randomBytes(16).toString('hex'), h = await hashAsync(pass, salt);
  return h === null ? null : { name, salt, pass: h, created: Date.now(), char: null };
}
// Regeln für neue Konten. Bestehende Konten kommen mit ihrem alten Passwort weiter hinein.
const COMMON = /^(passwor[dt]\d*|p[ao]ss?wort\d*|qwert[zy]u?i?o?p?\d*|abc\w{0,3}123\w*|12345678\d*|87654321|iloveyou\d*|wolkenhain\d*|hallo\d*|(.)\2+)$/i;
export function weakPass(name, pass) {
  if (pass.length < 8) return 'Diesen Namen gibt es noch nicht. Für ein neues Konto braucht das Passwort mindestens 8 Zeichen.';
  if (COMMON.test(pass) || pass.toLowerCase().includes(name.toLowerCase())) return 'Dieses Passwort ist zu leicht zu erraten. Bitte wähle ein anderes.';
  return null;
}
