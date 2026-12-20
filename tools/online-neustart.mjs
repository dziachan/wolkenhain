// Nur für die einmalige Railway-Veröffentlichung vor dem Start des Spielservers.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { validName } from '../server/account.js';

const env = process.env;
const target = [env.RAILWAY_PROJECT_ID, env.RAILWAY_ENVIRONMENT_ID, env.RAILWAY_SERVICE_ID].join('/');
if (createHash('sha256').update(target).digest('hex') !== 'f2909986b5f4f545afe010ef6f53f2ea31c3539be33e59e516282e7df2cb2d4e') {
  throw new Error('Falscher Dienst oder falsche Umgebung');
}
const base = env.RAILWAY_VOLUME_MOUNT_PATH || env.DATA_DIR;
if (!base || !path.isAbsolute(base) || path.resolve(base) === '/') throw new Error('Speicherpfad fehlt');
const marker = path.join(base, '.wolkenhain-online-neustart-20261220-1725');
const dir = path.join(base, 'accounts');
const board = path.join(base, 'bestenliste.json');

function playerFiles() {
  const files = [];
  if (fs.lstatSync(dir).isSymbolicLink()) throw new Error('Unerwarteter Kontopfad');
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const match = /^(.+)\.json(?:\.tmp)?$/.exec(entry.name);
    if (!match || !validName(decodeURIComponent(match[1]))) continue;
    if (!entry.isFile()) throw new Error('Unerwarteter Kontodateityp');
    files.push(path.join(dir, entry.name));
  }
  for (const f of [board, board + '.tmp']) {
    const stat = fs.lstatSync(f, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile()) throw new Error('Unerwartete Ranglistendatei');
    files.push(f);
  }
  return files;
}

if (!fs.existsSync(marker)) {
  const now = Date.now();
  if (now < Date.parse('2026-12-20T17:25:00Z') || now > Date.parse('2026-12-20T17:45:00Z')) {
    throw new Error('Außerhalb des einmaligen Wartungsfensters');
  }
  fs.mkdirSync(dir, { recursive: true });
  const files = playerFiles();
  for (const file of files) fs.unlinkSync(file);
  if (playerFiles().length) throw new Error('Konten oder Rangliste noch vorhanden');
  fs.writeFileSync(marker, 'abgeschlossen\n', { flag: 'wx', flush: true });
  console.log('Online-Neustart abgeschlossen. Konten und Rangliste leer.');
}
await import('../server/index.js');
