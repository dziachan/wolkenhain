// Einstieg: Login, Charaktererstellung, Spielstart.
import { loadBestiary } from './render/bestiary.js';
import { installCursors } from './render/cursors.js';
import { Net, LOCAL, ONLINE_URL } from './net.js';
import { renderChibi, HAIR_STYLES, FS } from './render/chibi.js';
import { ITEMS } from '../shared/data/items.js';
import { loadAvatars, avatarsReady, makeAvatar, renderAvatarImage, HAIR_STYLES_3D } from './render/avatar.js';
import { Sound } from './audio.js';
import { emoNode } from './ui/glyphs.js';

emoNode(document.body);

// Ton schon ab dem ersten Klick auf dem Anmeldebildschirm (Browser erlauben ihn erst nach einer Eingabe)
const sound = new Sound();
for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => sound.unlock());

installCursors();

// 3D-Figur schon beim Login im Hintergrund laden (bei Fehler: 2D-Figuren)
const avatarLoad = loadAvatars().catch(() => null);
loadBestiary().catch(err => console.warn('Ersatzmodelle für Monster', err));
const waitAvatars = (ms) => Promise.race([avatarLoad, new Promise((r) => setTimeout(r, ms))]);

const $ = (id) => document.getElementById(id);
const net = new Net();
let game = null;
let connecting = null;

const show = (id) => {
  for (const s of ['login', 'create', 'loading']) $(s).classList.toggle('hidden', s !== id);
};

$('l-name').value = localStorage.getItem('wh-name') || '';
$('login-form').querySelector('.panel-title').textContent = LOCAL ? 'Einzelspieler · Anmelden' : 'Mehrspieler · Anmelden';

// Einzelspieler: Spielstand als Datei sichern / laden (z. B. Arbeit <-> Zuhause)
if (LOCAL) {
  $('l-local').classList.remove('hidden');
  $('l-online').href = ONLINE_URL;
  $('l-export').onclick = async () => {
    const { exportSaves } = await import('./local.js');
    const data = exportSaves();
    if (!Object.keys(data).length) { $('l-err').textContent = 'Noch kein Spielstand vorhanden.'; return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = 'wolkenhain-spielstand.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('l-import').onclick = () => $('l-file').click();
  $('l-file').onchange = async () => {
    const f = $('l-file').files[0];
    if (!f) return;
    try {
      const { importSaves } = await import('./local.js');
      const n = importSaves(JSON.parse(await f.text()));
      $('l-err').textContent = n ? `${n} Charakter geladen.` : 'Keine Spielstände in der Datei.';
    } catch { $('l-err').textContent = 'Datei konnte nicht gelesen werden.'; }
    $('l-file').value = '';
  };
}
if ($('l-name').value) $('l-pass').focus(); else $('l-name').focus();

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('l-err').textContent = '';
  const name = $('l-name').value.trim(), pass = $('l-pass').value;
  try {
    if (!net.open) { connecting = connecting || net.connect(); await connecting; }
  } catch {
    $('l-err').textContent = 'Spielserver nicht erreichbar. Bitte versuche es erneut.';
    connecting = null;
    return;
  }
  localStorage.setItem('wh-name', name);
  net.send({ t: 'auth', name, pass });
});

net.on('autherr', (m) => { $('l-err').textContent = m.msg; show('login'); });

// ---------------------------------------------------------------- Charaktererstellung
let look = null;
net.on('needchar', async (m) => {
  await waitAvatars(8000);
  show('create');
  const is3d = avatarsReady();
  // Mädchen/Junge gibt es beim 3D-Modell (noch) nicht
  $('c-g').closest('.opt').classList.toggle('hidden', is3d);   // ein Modell für alle
  $('c-name').textContent = m.name;
  const o = m.opts;
  look = { hs: Math.floor(Math.random() * 6), hc: pick(o.HAIR), ec: pick(o.EYES), sk: o.SKIN[Math.floor(Math.random() * 3)], g: Math.random() < 0.5 ? 'f' : 'm' };
  const build = (id, items, key, render) => {
    const box = $(id);
    box.innerHTML = '';
    items.forEach((v) => {
      const b = document.createElement('button');
      render(b, v);
      if (look[key] === v) b.classList.add('sel');
      b.onclick = () => { look[key] = v; for (const c of box.children) c.classList.remove('sel'); b.classList.add('sel'); };
      box.appendChild(b);
    });
  };
  build('c-g', ['f', 'm'], 'g', (b, v) => (b.textContent = v === 'f' ? 'Mädchen' : 'Junge'));
  build('c-hs', [0, 1, 2, 3, 4, 5], 'hs', (b, v) => (b.textContent = (is3d ? HAIR_STYLES_3D : HAIR_STYLES)[v]));
  build('c-hc', o.HAIR, 'hc', (b, v) => (b.style.background = v));
  build('c-ec', o.EYES, 'ec', (b, v) => (b.style.background = v));
  build('c-sk', o.SKIN, 'sk', (b, v) => (b.style.background = v));
  previewLoop();
});
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

let previewRaf = 0;
function previewLoop() {
  if (avatarsReady()) return previewLoop3d();
  const cv = $('c-preview');
  const ctx = cv.getContext('2d');
  const t0 = performance.now();
  const step = (now) => {
    if ($('create').classList.contains('hidden')) return;
    const t = (now - t0) / 1000;
    const seg = Math.floor(t / 2.5) % 4;
    const view = seg === 2 ? 'back' : 'front';
    const mirror = seg === 1 || seg === 3;
    const anim = seg === 3 ? 'walk' : 'idle';
    const n = anim === 'walk' ? 8 : 6;
    const frame = Math.floor(t * (anim === 'walk' ? 10 : 5)) % n;
    const L = { ...look, body: ITEMS.leinenhemd.look, weapon: ITEMS.holzknueppel.look, feet: ITEMS.sandalen.look, cls: 'vagabund' };
    const img = renderChibi(L, view, anim, frame);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.fillStyle = 'rgba(40,80,30,0.25)';
    ctx.beginPath(); ctx.ellipse(160, 322, 58, 14, 0, 0, Math.PI * 2); ctx.fill();
    const sc = 2.5 / FS;
    ctx.translate(160, 0);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(img, (-img.width * sc) / 2, 330 - img.height * sc * 0.94, img.width * sc, img.height * sc);
    ctx.restore();
    previewRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(previewRaf);
  previewRaf = requestAnimationFrame(step);
}

// 3D-Vorschau: dreht sich langsam, läuft zwischendurch und jubelt
let previewAv = null;
function previewLoop3d() {
  const cv = $('c-preview');
  if (!previewAv) previewAv = makeAvatar(null);
  const av = previewAv;
  let last = performance.now(), t = 0, cheered = -1;
  const step = (now) => {
    if ($('create').classList.contains('hidden')) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
    const L = { ...look, body: ITEMS.leinenhemd.look, weapon: ITEMS.holzknueppel.look, cls: 'vagabund' };
    av.setLook(L);
    const seg = Math.floor(t / 4) % 3;
    av.setBase(seg === 1 ? 'run' : 'idle');
    if (seg === 2 && cheered !== Math.floor(t / 12)) { cheered = Math.floor(t / 12); av.fire('cheer', 1.6); }
    av.update(dt);
    renderAvatarImage(L, cv.width, cv.height, { avatar: av, canvas: cv, yaw: 0.35 + Math.sin(t * 0.5) * 0.9 });
    previewRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(previewRaf);
  previewRaf = requestAnimationFrame(step);
}

$('c-go').addEventListener('click', () => net.send({ t: 'create', look, prolog: !new URLSearchParams(location.search).has('stadt') }));

// ---------------------------------------------------------------- Spielstart
net.on('ready', async (m) => {
  show('loading');
  net.hold();
  try {
    await waitAvatars(15000);
    const { Game } = await import('./game.js');
    if (!game) {
      game = new Game(net, m.dev, sound);
      window.__game = game;
    }
  } finally {
    net.release();
  }
});
net.on('welcome', (m) => {
  game.enterMap(m);
  for (const s of ['login', 'create', 'loading']) $(s).classList.add('hidden');
});
net.on('closed', () => {
  if (!game) { $('l-err').textContent = 'Verbindung getrennt.'; connecting = null; return; }
  const d = document.createElement('div');
  d.className = 'screen';
  d.innerHTML = '<div class="panel popup" style="position:relative;left:auto;top:auto;transform:none"><div class="panel-title">Verbindung getrennt</div><p>Die Verbindung zum Server wurde unterbrochen.</p><button class="btn big" onclick="location.reload()">Neu verbinden</button></div>';
  document.body.appendChild(d);
});
