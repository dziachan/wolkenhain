// Nur für Node. Die bisherige Railway-Welt bleibt ohne Konfigurationsänderung aktiv.
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const env = process.env;
const base = env.RAILWAY_VOLUME_MOUNT_PATH || env.DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url));
const target = [env.RAILWAY_PROJECT_ID, env.RAILWAY_ENVIRONMENT_ID, env.RAILWAY_SERVICE_ID].join('/');
const live = env.RAILWAY_PUBLIC_DOMAIN === 'wolkenhain-production.up.railway.app'
  || crypto.createHash('sha256').update(target).digest('hex') === 'f2909986b5f4f545afe010ef6f53f2ea31c3539be33e59e516282e7df2cb2d4e';

if (env.WORLD_DIR && !path.isAbsolute(env.WORLD_DIR)) throw Error('WORLD_DIR muss ein absoluter Pfad sein.');
export const WORLD = path.resolve(env.WORLD_DIR || (live ? path.join(base, 'welt-2') : base));
// Kein Kontenverzeichnis unter einem öffentlichen HTTP-Pfad.
const project = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['client','server','shared','vendor','assets']) {
  const dir = path.join(project, name);
  if (WORLD === dir || WORLD.startsWith(dir + path.sep)) throw Error('Welt muss außerhalb der öffentlichen Dateien liegen.');
}
const volume = env.RAILWAY_VOLUME_MOUNT_PATH;
export const PERSISTENT = !env.RAILWAY_ENVIRONMENT || !!(volume && (WORLD === path.resolve(volume) || WORLD.startsWith(path.resolve(volume) + path.sep)));
