// Einstellungen gelten für diesen Browser, auch beim Wechsel der Spielfigur.
import { flags } from '../i18n.js';
const tracks = {
  master: 'Gesamtlautstärke', music: 'Musik', ambience: 'Umgebung', effects: 'Kampf',
  skills: 'Fertigkeiten', steps: 'Schritte', ui: 'Menü & Beute',
};

export const gearIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
  <path fill-rule="evenodd" d="M10 1h4l.7 3 1.5.6 2.6-1.6 2.3 2.4-1.6 2.5.6 1.5 2.9.7v3.8l-2.9.7-.6 1.5 1.6 2.5-2.3 2.4-2.6-1.6-1.5.6-.7 3h-4l-.7-3-1.5-.6L5.2 21l-2.3-2.4 1.6-2.5-.6-1.5-2.9-.7v-3.8l2.9-.7.6-1.5-1.6-2.5L5.2 3l2.6 1.6 1.5-.6zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0"/>
</svg>`;

export function syncSettings(w, game) {
  if (!w) return;
  const { sound, s3d, hud } = game;
  w.querySelector('[name="mute"]').checked = sound.muted;
  w.querySelector('[name="background"]').checked = sound.musicOn;
  w.querySelector('[name="shake"]').checked = s3d.shakeEnabled;
  w.querySelector('[name="fps"]').checked = !hud.fpsEl.hidden;
  w.querySelector('[name="questArrows"]').checked = hud.guide.showArrows;
  const quality = localStorage.getItem('wh-gfx-manual') ? s3d.q : 'auto';
  for (const b of w.querySelectorAll('[data-quality]')) {
    b.setAttribute('aria-pressed', b.dataset.quality === quality);
  }
  for (const input of w.querySelectorAll('input[type="range"]')) {
    const key = input.name, level = sound.levels[key];
    input.value = level;
    input.style.setProperty('--level', level + '%');
    input.setAttribute('aria-valuetext', level + ' %');
    const row = input.parentElement;
    row.querySelector('output').value = level + ' %';
    const silent = sound.muted || !sound.levels.master || !sound.gainFor(key);
    row.classList.toggle('silent', silent);
    row.querySelector('button').disabled = silent;
  }
}

export function buildSettings(w, game) {
  const { sound, hud, s3d } = game;
  w.classList.add('settings-window');
  w.style.left = 'max(8px, 50% - 228px)';
  w.style.top = 'max(8px, 50% - 300px)';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Einstellungen');
  w.querySelector('.close').setAttribute('aria-label', 'Einstellungen schließen');
  const body = w.querySelector('.wbody');
  const toggle = (key, title) => `<label class="pref-toggle"><input type="checkbox" name="${key}">${title}</label>`;
  body.innerHTML = `
    <div class="pref-title"><h3>Ton</h3>${toggle('mute', 'Alles stumm')}</div>
    <div class="pref-mix">
      ${Object.entries(tracks).map(([key, title]) => `
        <div class="pref-track">
          <label for="vol-${key}">${title}</label>
          <input type="range" min="0" max="100" step="1" id="vol-${key}" name="${key}">
          <output for="vol-${key}"></output>
          <button class="pref-play" title="${title} anhören" aria-label="Hörprobe für ${title}">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11L13 8Z" fill="currentColor"/></svg>
          </button>
        </div>`).join('')}
    </div>
    <div class="pref-background">${toggle('background', 'Musik und Umgebung')}<kbd>U</kbd></div>
    <div class="pref-title"><h3>Grafik</h3></div>
    <div class="pref-quality" role="group" aria-label="Grafikqualität">
      ${Object.entries({ auto: 'Auto', niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' }).map(
        ([key, title]) => `<button data-quality="${key}">${title}</button>`).join('')}
    </div>
    <div class="pref-options">${toggle('shake', 'Kamerawackeln')}${toggle('fps', 'FPS & Ping')}${toggle('questArrows', 'Wegpfeile')}</div>
    <div class="pref-title"><h3>Sprache</h3></div>
    ${flags()}
    <div class="pref-title"><h3>Konto</h3></div>
    <div class="pref-account"><button class="btn small blue pref-chars">Charakter wechseln</button><small>Du verlässt dabei Gruppe und Dungeon.</small></div>
    <div class="pref-footer">
      <button class="pref-reset">Zurücksetzen</button>
      <button class="btn blue pref-done">Fertig</button>
    </div>`;
  const sync = () => syncSettings(w, game);
  for (const input of body.querySelectorAll('input[type="range"]')) {
    input.oninput = () => { sound.setLevel(input.name, input.valueAsNumber); sync(); };
    input.parentElement.querySelector('button').onclick = () => sound.preview(input.name);
  }
  body.querySelector('[name="mute"]').onchange = e => { sound.setMuted(e.target.checked); sync(); };
  body.querySelector('[name="background"]').onchange = () => { sound.toggleMusic(); sync(); };
  for (const b of body.querySelectorAll('[data-quality]')) b.onclick = () => game.chooseQuality(b.dataset.quality);
  const display = (shake, fps) => {
    s3d.shakeEnabled = shake;
    hud.fpsEl.hidden = !fps;
    localStorage.setItem('wh-shake', shake ? '1' : '0');
    localStorage.setItem('wh-fps', fps ? '1' : '0');
  };
  body.querySelector('[name="shake"]').onchange = e => display(e.target.checked, !hud.fpsEl.hidden);
  body.querySelector('[name="fps"]').onchange = e => display(s3d.shakeEnabled, e.target.checked);
  body.querySelector('[name="questArrows"]').onchange = e => hud.setQuestArrows(e.target.checked);
  body.querySelector('.pref-reset').onclick = () => {
    sound.resetMix();
    display(true, true);
    hud.setQuestArrows(true);
    game.chooseQuality('auto');
  };
  body.querySelector('.pref-chars').onclick = (e) => { e.target.disabled = true; game.send({ t: 'tochars' }); };
  body.querySelector('.pref-done').onclick = () => hud.close('settings');
  sync();
  w.querySelector('.close').focus({ preventScroll: true });
}
