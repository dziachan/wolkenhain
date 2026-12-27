// Einstieg: Login, Charaktererstellung, Spielstart.
import { loadBestiary } from './render/bestiary.js';
import { loadMounts } from './render/mount.js';
import { installCursors } from './render/cursors.js';
import { Net, LOCAL, ONLINE_URL } from './net.js';
import { renderChibi, FS } from './render/chibi.js';
import { ITEMS } from '../shared/data/items.js';
import { loadAvatars, avatarsReady, makeAvatar, renderAvatarImage } from './render/avatar.js';
import { Sound } from './audio.js';
import { emoNode } from './ui/glyphs.js';
import { CLASSES } from '../shared/data/classes.js';
import { PATHS } from '../shared/data/paths.js';
import { initLang, flags } from './i18n.js';

document.getElementById('login-form').insertAdjacentHTML('afterend', flags());   // Sprachwahl direkt unter dem Anmeldefenster
emoNode(document.body);
await initLang();

// Ton schon ab dem ersten Klick auf dem Anmeldebildschirm (Browser erlauben ihn erst nach einer Eingabe)
const sound = new Sound();
for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => sound.unlock());

installCursors();

// 3D-Figur schon beim Login im Hintergrund laden (bei Fehler: 2D-Figuren)
const avatarLoad = loadAvatars().catch(() => null);
loadMounts().catch(err => console.warn('Reittiere nicht geladen', err));
loadBestiary().catch(err => console.warn('Ersatzmodelle für Monster', err));
const waitAvatars = (ms) => Promise.race([avatarLoad, new Promise((r) => setTimeout(r, ms))]);

const $ = (id) => document.getElementById(id);
const net = new Net();
let game = null;
let connecting = null;

const SCREENS = ['login', 'chars', 'create', 'loading'];
const show = (id) => {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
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
      $('l-err').textContent = n ? `${n} ${n === 1 ? 'Konto' : 'Konten'} geladen.` : 'Keine Spielstände in der Datei.';
    } catch { $('l-err').textContent = 'Datei konnte nicht gelesen werden.'; }
    $('l-file').value = '';
  };
}
if ($('l-name').value) $('l-pass').focus(); else $('l-name').focus();

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('l-name').value.trim(), pass = $('l-pass').value;
  if (await login({ name, pass })) localStorage.setItem('wh-name', name);
});

async function login(cred) {
  $('l-err').textContent = '';
  try {
    if (!net.open) { connecting = connecting || net.connect(); await connecting; }
  } catch {
    $('l-err').textContent = 'Spielserver nicht erreichbar. Bitte versuche es erneut.';
    connecting = null;
    return false;
  }
  net.send({ t: 'auth', sel: 1, ...cred });
  $('l-pass').value = '';
  return true;
}

// Charakterwechsel: Der Server meldet die Figur ab und gibt eine einmal gültige Fahrkarte mit.
// Neu laden räumt das ganze Spiel auf, danach geht es ohne Passwort direkt zur Auswahl.
net.on('ticket', (m) => { sessionStorage.setItem('wh-ticket', m.id); location.reload(); });
{
  const ticket = sessionStorage.getItem('wh-ticket');
  sessionStorage.removeItem('wh-ticket');
  if (ticket) { show('loading'); login({ ticket }).then((ok) => { if (!ok) show('login'); }); }
}

const passwordForm = $('password-form');
if (!LOCAL) $('pw-open').classList.remove('hidden');
$('pw-open').onclick = () => {
  passwordForm.reset();
  const closed = passwordForm.classList.toggle('hidden');
  $('pw-open').textContent = closed ? 'Passwort ändern' : 'Abbrechen';
  $('ch-err').textContent = '';
  if (!closed) $('pw-old').focus();
};
passwordForm.onsubmit = e => {
  e.preventDefault();
  if ($('pw-new').value !== $('pw-repeat').value) {
    $('ch-err').textContent = 'Die neuen Passwörter stimmen nicht überein.';
    return;
  }
  if (!net.open) return;
  net.send({ t: 'password', current: $('pw-old').value, next: $('pw-new').value });
  passwordForm.reset();
};
net.on('password', m => {
  if (m.ok && !passwordForm.classList.contains('hidden')) $('pw-open').click();
  $('ch-err').textContent = m.msg;
});
net.on('autherr', (m) => { $('l-err').textContent = m.msg; show('login'); });

net.on('charerr', (m) => { for (const id of ['c-err', 'ch-err']) $(id).textContent = m.msg; });

// ---------------------------------------------------------------- Charakterauswahl
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
net.on('chars', async (m) => {
  await waitAvatars(8000);
  const { figureImg } = await import('./ui/hud.js');
  const box = $('ch-list');
  box.innerHTML = '';
  $('ch-err').textContent = '';
  $('ch-count').textContent = `${m.list.length} von ${m.max} Charakteren`;
  for (const c of m.list) {
    const card = el('div', 'char-card' + (c.last ? ' last' : ''));
    const pic = el('div', 'cc-pic');
    try { pic.append(figureImg(c.look, 130, 138)); } catch (e) { console.warn('Bild der Figur', e); }
    const nm = el('b', '', c.name); nm.translate = false;
    card.append(pic, nm,
      el('small', '', `Stufe ${c.lvl}${c.par ? ` (+${c.par})` : ''} · ${CLASSES[c.cls]?.name || c.cls}${PATHS[c.path] ? ` · ${PATHS[c.path].name}` : ''}`));
    const row = el('div', 'cc-row');
    row.append(button('btn', 'Spielen', () => net.send({ t: 'play', name: c.name })), button('btn small red', 'Löschen', () => askDelete(card, c)));
    card.append(button('btn small blue cc-edit', 'Aussehen', () => openEditor(m.opts, c.name, true, c)), row);
    box.append(card);
  }
  if (m.list.length < m.max) {
    const add = button('char-card char-new', '', () => openEditor(m.opts, '', true));
    add.append(el('i', '', '+'), 'Neuer Charakter');
    box.append(add);
  }
  passwordForm.reset();
  passwordForm.classList.add('hidden');
  $('pw-open').textContent = 'Passwort ändern';
  show('chars');
  (box.querySelector('.last .cc-row .btn') || box.querySelector('button')).focus({ preventScroll: true });
});
$('ch-out').onclick = () => location.reload();

function askDelete(card, c) {
  const f = el('form'), input = el('input');
  input.maxLength = 14; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Name zur Bestätigung');
  f.append(`${c.name} (Stufe ${c.lvl}) mit allen Gegenständen löschen? Gib zur Bestätigung den Namen ein.`, input);
  const row = el('div', 'cc-row'), go = el('button', 'btn small red', 'Endgültig löschen');
  go.disabled = true;
  input.oninput = () => { go.disabled = input.value.trim().toLowerCase() !== c.name.toLowerCase(); };
  row.append(go, button('btn small blue', 'Zurück', () => f.remove()));
  f.append(row);
  f.onsubmit = (e) => { e.preventDefault(); if (!go.disabled) net.send({ t: 'delchar', name: c.name, confirm: input.value.trim() }); };
  card.append(f);
  input.focus();
}

// ---------------------------------------------------------------- Charaktererstellung
let look = null, editing = null;
const hairNames = ['Kastanie', 'Espresso', 'Goldblond', 'Rosa', 'Himmelblau', 'Schneeweiß', 'Feuerrot', 'Apfelgrün', 'Violett', 'Orange',
  'Mitternachtsblau', 'Bordeaux', 'Kupfer', 'Honigblond', 'Flieder', 'Silbergrau', 'Indigo', 'Petrol', 'Minze', 'Himbeere'];
function previewLook() {
  const outfit = editing?.look || { body: ITEMS.leinenhemd.look, weapon: ITEMS.holzknueppel.look, feet: ITEMS.sandalen.look, cls: 'vagabund' };
  return { ...outfit, ...look, head: $('c-hat').checked ? outfit.head : null };
}
net.on('needchar', (m) => openEditor(m.opts, m.name, false));
$('c-back').onclick = () => net.send({ t: 'chars' });

async function openEditor(o, name, back, character = null) {
  await waitAvatars(8000);
  show('create');
  $('c-err').textContent = '';
  $('c-back').classList.toggle('hidden', !back);
  editing = character;
  $('create').querySelector('.panel-title').textContent = editing ? 'Aussehen von ' + name : 'Erschaffe deinen Charakter';
  $('c-go').textContent = editing ? 'Speichern' : 'Abenteuer beginnen!';
  $('c-hat').checked = false;
  $('c-hat').parentElement.classList.toggle('hidden', !editing?.look.head);
  $('c-hint').classList.toggle('hidden', !!editing);
  $('c-name').value = name || '';
  $('c-name').closest('.opt').classList.toggle('hidden', !!editing);
  if (!name) $('c-name').focus();
  if (editing) {
    const { hc, ec, sk, g } = editing.look;
    look = { hc, ec, sk, g };
  } else {
    look = { hc: pick(o.HAIR), ec: pick(o.EYES), sk: o.SKIN[Math.floor(Math.random() * 3)], g: Math.random() < 0.5 ? 'f' : 'm' };
  }
  const build = (id, items, key, render) => {
    const box = $(id);
    box.innerHTML = '';
    items.forEach((v, index) => {
      const b = document.createElement('button');
      render(b, v);
      if (!b.textContent) {
        b.title = key === 'hc' ? hairNames[index] || v : (key === 'ec' ? 'Augenfarbe ' : 'Hautton ') + (index + 1);
        b.setAttribute('aria-label', b.title);
      }
      const select = (btn, on) => {
        btn.classList.toggle('sel', on);
        btn.setAttribute('aria-pressed', String(on));
      };
      select(b, look[key] === v);
      b.onclick = () => { look[key] = v; for (const c of box.children) select(c, c === b); };
      box.appendChild(b);
    });
  };
  build('c-g', ['f', 'm'], 'g', (b, v) => (b.textContent = v === 'f' ? 'Weiblich' : 'Männlich'));
  build('c-hc', o.HAIR, 'hc', (b, v) => (b.style.background = v));
  build('c-ec', o.EYES, 'ec', (b, v) => (b.style.background = v));
  build('c-sk', o.SKIN, 'sk', (b, v) => (b.style.background = v));
  previewLoop();
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

let previewRaf = 0;
function previewLoop() {
  if (avatarsReady()) return previewLoop3d();
  const cv = $('c-preview');
  cv.width = 320; cv.height = 360;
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
    const L = previewLook();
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
  let angle = null, startX, startAngle;
  cv.title = 'Zum Drehen ziehen, Doppelklick für die automatische Vorschau';
  cv.onpointerdown = e => {
    cv.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startAngle = angle = av.root.rotation.y;
  };
  cv.onpointermove = e => {
    if (cv.hasPointerCapture(e.pointerId)) angle = startAngle + (e.clientX - startX) * .018;
  };
  cv.ondblclick = () => { angle = null; };
  let last = performance.now(), t = 0, cheered = -1;
  const step = (now) => {
    if ($('create').classList.contains('hidden')) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
    const L = previewLook();
    av.setLook(L);
    const seg = editing || angle !== null ? 0 : Math.floor(t / 4) % 3;
    av.setBase(seg === 1 ? 'run' : 'idle');
    if (seg === 2 && cheered !== Math.floor(t / 12)) { cheered = Math.floor(t / 12); av.fire('cheer', 1.6); }
    av.update(dt);
    const yaw = angle ?? (editing ? .18 + Math.sin(t * .6) * .32 : .28 + Math.sin(t * .5) * .82);
    renderAvatarImage(L, 480, 540, { avatar: av, canvas: cv, yaw });
    previewRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(previewRaf);
  previewRaf = requestAnimationFrame(step);
}

$('c-go').addEventListener('click', () => net.send(editing ? { t: 'appearance', name: editing.name, look } : { t: 'create', name: $('c-name').value.trim(), look, prolog: !new URLSearchParams(location.search).has('stadt') }));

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
  for (const s of SCREENS) $(s).classList.add('hidden');
});
net.on('closed', () => {
  if (!game) { $('l-err').textContent = 'Verbindung getrennt.'; connecting = null; return; }
  const d = document.createElement('div');
  d.className = 'screen';
  d.innerHTML = '<div class="panel popup" style="position:relative;left:auto;top:auto;transform:none"><div class="panel-title">Verbindung getrennt</div><p>Die Verbindung zum Server wurde unterbrochen.</p><button class="btn big">Neu verbinden</button></div>';
  d.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(d);
});
