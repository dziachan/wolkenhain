// Aufruf bei laufendem Server mit node tools/settings-test.mjs 8091
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage({ locale: 'de-DE' });
  await page.goto(`http://localhost:${Number(process.argv[2] || 8091)}/client/?lokal`);
  const result = await page.evaluate(async () => {
    const { Sound } = await import('./audio.js');
    localStorage.setItem('wh-music', '0');
    localStorage.setItem('wh-audio', '{"steps":-5,"effects":"80","skills":123,"ui":17}');
    const sound = new Sound();
    const before = [sound.musicOn, sound.levels.steps, sound.levels.effects, sound.levels.skills, sound.levels.ui];
    sound.setLevel('steps', 0);
    sound.unlock();
    await sound.stepLoad;
    const gain = key => sound.channels[key].gain.value;
    const initial = ['master', 'steps', 'music', 'ambience', 'skills'].map(gain);
    sound.toggleMusic();
    sound.setLevel('steps', 35);
    sound.theme = 'town';

    // Die Ziele der echten Web-Audio-Verbindungen prüfen, auch bei mehrteiligen Klängen.
    const routes = {};
    let outputs;
    const connect = AudioNode.prototype.connect;
    const channels = new Map(Object.entries(sound.channels).map(([k, node]) => [node, k]));
    AudioNode.prototype.connect = function (dest, ...args) {
      if (channels.has(dest)) outputs.add(channels.get(dest));
      return connect.call(this, dest, ...args);
    };
    try {
      for (const [key, play] of Object.entries({
        effects: () => { sound.play('slash'); sound.play('bossdie'); },
        ui: () => { sound.play('equip'); sound.play('rare'); },
        music: () => sound.preview('music'),
        ambience: () => sound.ambience(3),
        skills: () => sound.skill('v_hieb', .9),
        steps: () => sound.preview('steps'),
      })) {
        outputs = new Set();
        await play();
        routes[key] = [...outputs];
      }
    } finally { AudioNode.prototype.connect = connect; }
    sound.setLevel('skills', 0);
    sound.setMuted(true);
    const saved = new Sound();
    await sound.ctx.close();
    return { before, initial, routes, saved: [saved.muted, saved.musicOn, saved.levels.skills, saved.levels.steps] };
  });
  assert.deepEqual(result.before, [false, 35, 80, 80, 17]);
  assert.deepEqual(result.initial, [.5, 0, 0, 0, 1]);
  for (const [key, routes] of Object.entries(result.routes)) assert.deepEqual(routes, [key], key);
  assert.deepEqual(result.saved, [true, true, 0, 35]);
  console.log('Tonkanäle, Stummschaltung und gespeicherte Lautstärken geprüft.');
} finally { await browser.close(); }
