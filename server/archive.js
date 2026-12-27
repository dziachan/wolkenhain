// Nur Node. Weltarchiv v1. JSON-Daten statt beliebiger Dateipfade im Archiv.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { validName } from './account.js';

const header = Buffer.from('WHWORLD1');
const maxBytes = 256 * 1024 * 1024;
const filename = name => encodeURIComponent(name.toLowerCase()) + '.json';
const names = dir => fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort();
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function key() {
  const value = process.env.WH_KEY_FILE ? fs.readFileSync(process.env.WH_KEY_FILE, 'utf8').trim() : process.env.WH_BACKUP_KEY;
  if (!/^[a-f0-9]{64}$/i.test(value || '')) throw Error('Separaten Sicherungsschlüssel über WH_KEY_FILE oder WH_BACKUP_KEY setzen.');
  return Buffer.from(value, 'hex');
}

function validate(data) {
  if (data.version !== 1 || !Array.isArray(data.accounts) || !data.accounts.length) throw Error('Leere oder unbekannte Welt.');
  if (data.board !== null && (!data.board?.players || typeof data.board.players !== 'object' || Array.isArray(data.board.players))) throw Error('Ungültige Rangliste.');
  const owners = new Map();
  let chars = 0;
  for (const acc of data.accounts) {
    if (!validName(acc?.name) || !/^[0-9a-f]{64}$/i.test(acc.pass) || !/^[0-9a-f]{24,64}$/i.test(acc.salt)
        || owners.has(acc.name.toLowerCase())) throw Error('Ungültiges oder doppeltes Konto.');
    const figures = [acc.char, ...(acc.alts || [])].filter(Boolean);
    const seen = new Set();
    for (const c of figures) {
      if (!validName(c.name) || !Array.isArray(c.inv) || !c.equip || !Number.isInteger(c.level) || seen.has(c.name.toLowerCase())) throw Error('Ungültiger Charakter.');
      seen.add(c.name.toLowerCase());
      chars++;
    }
    for (const n of [acc.name, ...seen, ...(acc.gone || [])]) {
      if (!validName(n) || (owners.has(n.toLowerCase()) && owners.get(n.toLowerCase()) !== acc)) throw Error('Namenskonflikt im Archiv.');
      owners.set(n.toLowerCase(), acc);
    }
  }
  return { zeit: data.created, konten: data.accounts.length, charaktere: chars, rangliste: Object.keys(data.board?.players || {}).length };
}

// Serverseitige Dateien werden durch Umbenennen ersetzt. Für den Umzug alle
// Schreibvorgänge vorher stoppen. Ein laufender Wechsel der Quelle bricht ab.
export function snapshot(dir, boardFile = path.join(path.dirname(dir), 'bestenliste.json')) {
  const files = names(dir);
  const revision = file => {
    const s = fs.statSync(file, { throwIfNoEntry: false });
    return s && [s.ino, s.mtimeMs, s.size].join('/');
  };
  const revisions = () => [revision(boardFile), ...files.map(f => revision(path.join(dir, f)))].join('|');
  const before = revisions();
  const accounts = files.map(f => {
    const acc = read(path.join(dir, f));
    if (filename(acc.name) !== f) throw Error('Kontoname und Datei stimmen nicht überein.');
    return acc;
  });
  const board = fs.existsSync(boardFile) ? read(boardFile) : null;
  if (before !== revisions() || files.join('|') !== names(dir).join('|')) throw Error('Welt wurde verändert. Bitte Schreibzugriffe stoppen.');
  return { version: 1, created: new Date().toISOString(), accounts, board };
}

export async function seal(data, file) {
  const info = validate(data), secret = key();
  const raw = Buffer.from(JSON.stringify(data));
  if (raw.length > maxBytes) throw Error('Die Welt ist zu groß für dieses Archivformat.');
  const compressed = await promisify(gzip)(raw);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', secret, iv);
  cipher.setAAD(header);
  const body = Buffer.concat([header, iv, cipher.update(compressed), cipher.final(), cipher.getAuthTag()]);
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  fs.writeFileSync(tmp, body, { flag: 'wx', mode: 0o600, flush: true });
  try {
    await unseal(tmp);
    fs.linkSync(tmp, file); // atomar und ohne Überschreiben
  } finally { fs.unlinkSync(tmp); }
  return info;
}

export async function unseal(file) {
  if (fs.statSync(file).size > maxBytes + 1024 * 1024) throw Error('Archiv zu groß.');
  const buf = fs.readFileSync(file);
  if (!header.equals(buf.subarray(0, 8)) || buf.length <= 36) throw Error('Unbekanntes Archiv.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), buf.subarray(8, 20));
  decipher.setAAD(header);
  decipher.setAuthTag(buf.subarray(-16));
  const compressed = Buffer.concat([decipher.update(buf.subarray(20, -16)), decipher.final()]);
  const data = JSON.parse(await promisify(gunzip)(compressed, { maxOutputLength: maxBytes }));
  return { data, info: validate(data) };
}

export async function restore(file, target) {
  if (!target || !path.isAbsolute(target) || fs.existsSync(target)) throw Error('Ziel muss ein neuer absoluter Pfad sein.');
  const { data, info } = await unseal(file);
  const stage = fs.mkdtempSync(target + '.import-');
  try {
    const accounts = path.join(stage, 'accounts');
    fs.mkdirSync(accounts, { mode: 0o700 });
    const write = (f, obj) => fs.writeFileSync(f, JSON.stringify(obj), { flag: 'wx', mode: 0o600, flush: true });
    for (const acc of data.accounts) write(path.join(accounts, filename(acc.name)), acc);
    if (data.board) write(path.join(stage, 'bestenliste.json'), data.board);
    const check = snapshot(accounts);
    validate(check);
    if (JSON.stringify(check.accounts) !== JSON.stringify(data.accounts) || JSON.stringify(check.board) !== JSON.stringify(data.board)) throw Error('Importprüfung fehlgeschlagen.');
    if (fs.existsSync(target)) throw Error('Ziel bereits belegt.');
    fs.renameSync(stage, target);
  } catch (e) {
    fs.rmSync(stage, { recursive: true, force: true });
    throw e;
  }
  return info;
}
