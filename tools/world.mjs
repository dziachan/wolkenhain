// Kein HTTP-Endpunkt. Nur in der geschützten Serverkonsole verwenden.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WORLD } from '../server/paths.js';
import { snapshot, seal, unseal, restore } from '../server/archive.js';

const [command, file, target] = process.argv.slice(2);
try {
  if (command === 'key' && file) {
    fs.writeFileSync(file, crypto.randomBytes(32).toString('hex') + '\n', { mode: 0o600, flag: 'wx', flush: true });
    console.log('Schlüssel erzeugt. Getrennt von den Archiven sicher aufbewahren.');
  } else if (command === 'export' && file) {
    console.log('Welt:', WORLD);
    console.log(await seal(snapshot(path.join(WORLD, 'accounts')), file));
  } else if (command === 'verify' && file) {
    console.log((await unseal(file)).info);
  } else if (command === 'import' && file && target) {
    console.log(await restore(file, target));
    console.log('Geprüft. Für den neuen Server WORLD_DIR setzen auf', target);
  } else throw Error('Aufruf: npm run world -- key DATEI | export ARCHIV | verify ARCHIV | import ARCHIV NEUES_ZIEL');
} catch (e) {
  console.error('Abbruch:', e instanceof SyntaxError ? 'Ungültige JSON-Datei.' : e.message);
  process.exitCode = 1;
}
