import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newChar } from '../server/account.js';
import { randomUUID } from 'node:crypto';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wolkenhain-transfer-'));
const env = { PATH: process.env.PATH, RAILWAY_PUBLIC_DOMAIN: 'wolkenhain-production.up.railway.app',
  RAILWAY_ENVIRONMENT: 'test', RAILWAY_VOLUME_MOUNT_PATH: root, WH_KEY_FILE: path.join(root, 'test.whkey'),
  WH_BACKUP_DIR: path.join(root, 'extern') };
const cli = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('./world.mjs', import.meta.url)), ...args], { env, stdio: 'pipe' });
const target = path.join(root, 'vps'), file = path.join(root, 'umzug.whb');
try {
  Object.assign(process.env, env);
  delete process.env.WORLD_DIR;
  const store = await import('../server/store.js');
  const password = randomUUID();
  const acc = await store.createAccountAsync('März', password);
  acc.char = newChar('Abend', {});
  acc.alts = [newChar('Wald', {})];
  acc.gone = ['Früher'];
  acc.char.level = 19;
  acc.char.gold = 420;
  acc.char.inv[0] = { id: 'funkelstein', n: 9 };
  acc.char.costume = { body: 'count' };
  const board = { players: { abend: { name: 'Abend', lvl: 19 } } };
  store.saveAccount(acc); store.saveBoard(board);
  assert(fs.existsSync(path.join(root, 'welt-2/accounts/m%C3%A4rz.json')));
  fs.mkdirSync(env.WH_BACKUP_DIR);
  cli('key', env.WH_KEY_FILE);
  assert.throws(() => cli('key', env.WH_KEY_FILE));
  await store.backup();
  const daily = path.join(env.WH_BACKUP_DIR, fs.readdirSync(env.WH_BACKUP_DIR)[0]);
  cli('verify', daily);
  assert.equal(await store.backup(), false);
  cli('export', file);
  assert.throws(() => cli('export', file));
  assert.match(String(cli('verify', file)), /charaktere: 2/);
  const bytes = fs.readFileSync(file);
  assert(!bytes.includes('Abend'));
  const damaged = file + '.damaged';
  bytes[bytes.length - 1] ^= 1;
  fs.writeFileSync(damaged, bytes);
  assert.throws(() => cli('import', damaged, target));
  assert(!fs.existsSync(target));
  const other = path.join(root, 'other.whkey');
  cli('key', other);
  const key = env.WH_KEY_FILE;
  env.WH_KEY_FILE = other;
  assert.throws(() => cli('verify', file));
  env.WH_KEY_FILE = key;
  cli('import', file, target);
  assert.throws(() => cli('import', file, target));
  delete process.env.RAILWAY_ENVIRONMENT;
  delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
  delete process.env.RAILWAY_PUBLIC_DOMAIN;
  process.env.WORLD_DIR = target;
  // Eigenständiger Prozess wie nach dem Umzug, ohne Railway-Variablen
  const verify = `
    import * as store from './server/store.js';
    import assert from 'node:assert/strict';
    const acc = store.loadAccount('März');
    assert(await store.checkPassAsync(acc, process.env.TEST_PASS));
    assert.equal(store.ownerOf('Wald'), acc.name);
    assert.equal(store.ownerOf('Früher'), acc.name);
    console.log(JSON.stringify([acc, store.loadBoard()]));
  `;
  const result = execFileSync(process.execPath, ['--input-type=module','-e', verify], {
    cwd: fileURLToPath(new URL('../', import.meta.url)), env: { PATH:env.PATH, WORLD_DIR: target, TEST_PASS: password } });
  assert.deepEqual(JSON.parse(result), JSON.parse(JSON.stringify([acc,board])));
  console.log('Serverwechsel, Anmeldung, externe Sicherung, Integrität und Überschreibschutz bestanden.');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
