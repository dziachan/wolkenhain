// Benutzeroberfläche: Status, Ziel, Hotbar, Chat, Minikarte, Gruppe, Fenster & Dialoge.
import { locale, tr } from '../i18n.js';
import { COSTUMES, COSTUME_LABELS, COSTUME_SLOTS, costumePrice } from '../../shared/data/costumes.js';
import { ITEMS, WEAPON_TYPES, fitsClass, canUseItem } from '../../shared/data/items.js';
import { SKILLS, skillsForClass, skillDesc, skillValues, scaleText } from '../../shared/data/skills.js';
import { CLASSES, CLASS_ORDER } from '../../shared/data/classes.js';
import { QUESTS, NPCS, GATHER, questType, questGiver, questCount, questNeed, questAvailable } from '../../shared/data/npcs.js';
import { MOUNTS } from '../../shared/data/mounts.js';
import { MOBS } from '../../shared/data/mobs.js';
import { RARITY, STAT_NAMES, SLOT_NAMES, EQUIP_SLOTS, HOTBAR_SIZE, INVENTORY_SIZE, CLASS_LEVEL, PARTY_SHARE_RANGE, PARTY_XP_PERCENT } from '../../shared/constants.js';
import { itemStats, computeStats, estimateDps } from '../../shared/formulas.js';
import { zoneAt, seaAt, pondAt, TOWN } from '../../shared/maps.js';
import { glyphIcon, itemIcon, skillIcon } from '../render/icons.js';
import { renderPath, kitIcon, kitTip, pathOpen } from './buildtab.js';
import { KIT, PATHS, STOCKS, kitWants, pathCode, pathsFor, stockMax } from '../../shared/data/paths.js';
import { renderChibi, renderPortrait } from '../render/chibi.js';
import { avatarsReady, renderAvatarImage, renderWeaponIcon, renderMountIcon } from '../render/avatar.js';
import { SETS, SET_OF, SET_COLOR, setCounts, bonusText } from '../../shared/data/sets.js';
import { effectText, TALENT_TIERS } from '../../shared/data/effects.js';
import { ACHIEVEMENTS } from '../../shared/data/achievements.js';
import { REFINE_MAX, REFINE_CHANCE, REFINE_STONES, REFINE_SAFE, refineGold, refineColor } from '../../shared/data/refine.js';
import { Label } from '../render/entity.js';
import { QuestGuide } from './quest-guide.js';
import { WorldMap, skull } from './worldmap.js';
import { sourcesOf } from '../../shared/data/sources.js';
import { PETS, PET_LEVEL, PET_RANGE, PET_CATEGORIES, PET_RARITY, PET_FILTER_DEFAULT } from '../../shared/data/companions.js';
import { emo, gi } from './glyphs.js';
import { gearIcon, buildSettings, syncSettings } from './settings.js';

export const SETTINGS_KEY = 'F10';

// Bilder der Figur: 3D-Modell, falls geladen, sonst 2D-Chibi (doppelte Auflösung für scharfe Kanten)
export function portraitImg(look, size) {
  if (!avatarsReady()) return renderPortrait(look, size);
  const c = renderAvatarImage(look, size * 2, size * 2, { mode: 'portrait', yaw: 0.3 });
  c.style.width = c.style.height = '100%';
  return c;
}
export function figureImg(look, w, hgt) {
  if (avatarsReady()) {
    // Die Waffe in der breiten Ansicht zeigen, auch bei links geführten Bögen.
    const yaw = { bow: -0.62, staff: -0.28, scepter: 0.96, knuckle: 0.91, sword: 0.13 }[look.weapon?.w] ?? 0.45;
    const c = renderAvatarImage(look, w * 2, hgt * 2, { yaw });
    c.style.width = w + 'px'; c.style.height = hgt + 'px';
    return c;
  }
  const fr = renderChibi(look, 'front', 'idle', 0);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = hgt;
  const sc = (hgt / fr.height) * 1.05;
  cv.getContext('2d').drawImage(fr, w / 2 - (fr.width * sc) / 2, hgt + 4 - fr.height * sc, fr.width * sc, fr.height * sc);
  return cv;
}

const h = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = emo(html);
  return e;
};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function canvasCopy(src, w, hgt) {
  const c = document.createElement('canvas');
  c.width = w || src.width; c.height = hgt || src.height;
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const fmt = (n) => Math.round(n).toLocaleString(locale());
const STAT_KEYS = ['str', 'vit', 'dex', 'int'];
const STAT_HELP = { str: 'Nahkampf-Angriff', vit: 'Leben & Verteidigung', dex: 'Fernkampf, Krit, Tempo (auch von Zaubern), Treffen', int: 'Magie & Mana' };

export class HUD {
  constructor(game) {
    this.g = game;
    this.guide = new QuestGuide(game);
    this.root = document.getElementById('ui');
    this.root.innerHTML = '';
    this.wins = {};
    this.zTop = 10;
    this.cdUntil = {};
    this.cdDur = {};
    this.buffs = new Map();
    this.chatIdle = 0;
    this.build();
  }

  // ================================================================ Aufbau
  build() {
    const R = this.root;
    // Status
    this.status = h('div', 'status panel');
    this.status.innerHTML = `<div class="portrait"></div><div class="lvl-badge">1</div>
      <div class="status-info"><div class="status-name"><span class="nm" translate="no"></span><small class="cl"></small></div>
      <div class="bar hp"><i class="f"></i><i class="sh"></i><b></b></div><div class="bar mp"><i class="f"></i><b></b></div></div>`;
    R.appendChild(this.status);
    this.$hp = this.status.querySelector('.bar.hp');
    this.$mp = this.status.querySelector('.bar.mp');
    this.buffBox = h('div', 'buffs');
    R.appendChild(this.buffBox);
    // Ziel
    this.tframe = h('div', 'target-frame panel hidden', `<div class="tname"></div><div class="bar hp"><i class="f"></i><b></b></div>`);
    R.appendChild(this.tframe);
    this.bossbar = h('div', 'boss-bar panel hidden', `<div class="tname"></div><div class="bar hp"><i class="f"></i><b></b></div>`);
    R.appendChild(this.bossbar);
    // Hotbar
    this.hotbar = h('div', 'hotbar panel');
    this.hslots = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const s = h('div', 'slot empty', `<span class="key">${i === 9 ? 0 : i + 1}</span>`);
      s.dataset.i = i;
      s.addEventListener('click', () => this.g.useHotbar(i));
      s.addEventListener('contextmenu', (e) => { e.preventDefault(); this.g.send({ t: 'hb', i, v: null }); });
      s.draggable = true;
      s.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', 'hb:' + i));
      this.dropTarget(s, (d) => {
        if (d.startsWith('inv:')) { const it = this.me?.inv[+d.slice(4)]; if (it && ITEMS[it.id]?.slot === 'use') this.g.send({ t: 'hb', i, v: { i: it.id } }); }
        else if (d.startsWith('sk:')) this.g.send({ t: 'hb', i, v: { s: d.slice(3) } });
        else if (d.startsWith('hb:')) {
          const j = +d.slice(3), hb = this.me.hotbar;
          this.g.send({ t: 'hb', i, v: hb[j] }); this.g.send({ t: 'hb', i: j, v: hb[i] });
        }
      });
      this.tipOn(s, () => this.hotbarTip(i));
      this.hotbar.appendChild(s);
      this.hslots.push(s);
    }
    R.appendChild(this.hotbar);
    // EP
    this.xpbar = h('div', 'xpbar', '<i></i><b></b>');
    R.appendChild(this.xpbar);
    // Menüknöpfe
    this.menu = h('div', 'menu-buttons panel');
    const btns = [['inv', '🎒', 'I', 'Inventar'], ['char', '🧍', 'C', 'Charakter'], ['skills', '✨', 'K', 'Fertigkeiten'], ['quests', '📜', 'L', 'Aufträge'], ['map', '🗺', 'M', 'Karte'], ['party', '👥', 'P', 'Gruppe'], ['friends', '💬', 'N', 'Freunde & Nachrichten'], ['mount', '🐴', 'R', 'Reittier auf-/absteigen'], ['pet', '🐾', 'J', 'Begleiter'], ['coll', '🏆', 'O', 'Sammlung & Erfolge'], ['help', '❔', 'H', 'Hilfe']];
    if (this.g.dev) btns.unshift(['dev', '👗', 'G', 'Garderobe (Testmodus): alles anziehen']);
    this.menuBtn = {};
    for (const [id, ic, key, tip] of btns) {
      const b = h('button', '', `${ic}<small>${key}</small>`);
      b.title = `${tip} (${key})`; b.dataset.id = id;
      b.addEventListener('click', () => this.toggle(id));
      this.menu.appendChild(b);
      this.menuBtn[id] = b;
    }
    R.appendChild(this.menu);
    // Chat
    this.chatBox = h('div', 'chat idle', `<div class="chat-log"></div><input maxlength="200" placeholder="Enter zum Schreiben · /g Gruppe · /r Welt · /w Name">`);
    this.chatLog = this.chatBox.querySelector('.chat-log');
    this.chatIn = this.chatBox.querySelector('input');
    this.chatIn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const v = this.chatIn.value.trim();
        if (v) this.g.send({ t: 'chat', msg: v });
        this.chatIn.value = '';
        this.chatIn.blur();
        e.preventDefault();
      }
      e.stopPropagation();
    });
    this.chatIn.addEventListener('focus', () => this.chatBox.classList.remove('idle'));
    this.chatIn.addEventListener('blur', () => this.chatBox.classList.add('idle'));
    R.appendChild(this.chatBox);
    // Minikarte
    this.mini = h('div', 'minimap panel', `<div class="zone"></div><canvas width="174" height="174"></canvas><div class="coords"></div><div class="clock"></div>`);
    this.miniCv = this.mini.querySelector('canvas');
    this.miniCv.title = 'Große Karte öffnen (M)';
    this.miniCv.addEventListener('click', () => this.toggle('map'));
    this.worldMap = new WorldMap(this);
    const gear = this.menuBtn.settings = h('button', 'settings-open', gearIcon);
    gear.title = `Einstellungen (${SETTINGS_KEY})`;
    gear.setAttribute('aria-label', 'Einstellungen');
    gear.setAttribute('aria-keyshortcuts', SETTINGS_KEY);
    gear.setAttribute('aria-haspopup', 'dialog');
    gear.setAttribute('aria-expanded', 'false');
    gear.onclick = () => this.toggle('settings');
    this.mini.appendChild(gear);
    R.appendChild(this.mini);
    // Gruppe
    this.pframes = h('div', 'party-frames');
    R.appendChild(this.pframes);
    this.stockEl = h('div', 'stock hidden');
    R.appendChild(this.stockEl);
    // Zauberleiste
    this.castbar = h('div', 'castbar panel hidden', `<div class="cn"></div><div class="bar"><i class="f"></i></div>`);
    R.appendChild(this.castbar);
    this.zoneTitle = h('div', 'zone-title');
    R.appendChild(this.zoneTitle);
    this.notes = h('div', 'notes');
    R.appendChild(this.notes);
    this.fpsEl = h('div', 'fps');
    this.fpsEl.hidden = localStorage.getItem('wh-fps') === '0';
    this.fpsEl.title = 'Klicken: Grafikstufe wechseln (hoch / mittel / niedrig)';
    this.fpsEl.onclick = () => game.cycleQuality();
    R.appendChild(this.fpsEl);
    this.tip = h('div', 'tooltip hidden');
    document.body.appendChild(this.tip);
    this.flash = h('div', 'hurt-flash');
    R.appendChild(this.flash);
    window.addEventListener('mousemove', (e) => { if (!this.tip.classList.contains('hidden')) this.placeTip(e.clientX, e.clientY); });
  }

  // ================================================================ Hilfen: Tooltips, Drag&Drop, Fenster
  tipOn(el, fn) {
    el.addEventListener('mouseenter', (e) => { const html = fn(); if (!html) return; this.tip.innerHTML = emo(html); this.tip.classList.remove('hidden'); this.placeTip(e.clientX, e.clientY); });
    el.addEventListener('mouseleave', () => this.tip.classList.add('hidden'));
  }
  placeTip(x, y) {
    const r = this.tip.getBoundingClientRect();
    let px = x + 16, py = y + 16;
    if (px + r.width > innerWidth - 6) px = x - r.width - 12;
    if (py + r.height > innerHeight - 6) py = y - r.height - 12;
    this.tip.style.left = px + 'px';
    this.tip.style.top = Math.max(4, py) + 'px';
  }
  hideTip() { this.tip.classList.add('hidden'); }
  dropTarget(el, fn) {
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); const d = e.dataTransfer.getData('text/plain'); if (d) fn(d); });
  }
  window(id, title, x, y) {
    if (this.wins[id]) { this.front(this.wins[id]); return this.wins[id]; }
    const w = h('div', 'window panel');
    w.innerHTML = emo(`<div class="panel-title">${title}</div><button class="close">✕</button><div class="wbody"></div>`);
    w.style.left = x + 'px'; w.style.top = y + 'px';
    w.querySelector('.close').addEventListener('click', () => this.close(id));
    const t = w.querySelector('.panel-title');
    t.addEventListener('mousedown', (e) => {
      const ox = e.clientX - w.offsetLeft, oy = e.clientY - w.offsetTop;
      const mv = (ev) => { w.style.left = Math.max(0, Math.min(innerWidth - 80, ev.clientX - ox)) + 'px'; w.style.top = Math.max(0, Math.min(innerHeight - 40, ev.clientY - oy)) + 'px'; };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
    w.addEventListener('mousedown', () => this.front(w));
    this.root.appendChild(w);
    this.wins[id] = w;
    this.front(w);
    return w;
  }
  front(w) { w.style.zIndex = ++this.zTop; }
  close(id) {
    const w = this.wins[id];
    if (!w) return false;
    w.remove();
    delete this.wins[id];
    this.hideTip();
    if (id === 'settings') this.menuBtn.settings.setAttribute('aria-expanded', 'false');
    if (id === 'shop' || id === 'dlg' || id === 'qdlg') this.shopNpc = null;
    if (id === 'trade' && this.tradeData && !this.tradeClosing) this.g.send({ t: 'trade', a: 'cancel' });
    return true;
  }
  toggle(id) {
    if (id === 'mount') return this.g.toggleMount();
    if (this.wins[id]) return this.close(id);
    this.g.sound.play('open', 0.5);
    switch (id) {
      case 'inv': return this.renderInv(true);
      case 'char': return this.renderChar(true);
      case 'skills': return this.renderSkills(true);
      case 'quests': return this.renderQuests(true);
      case 'party': return this.renderParty(true);
      case 'map': return this.worldMap.show();
      case 'settings':
        this.g.sound.unlock();
        this.menuBtn.settings.setAttribute('aria-expanded', 'true');
        return buildSettings(this.window('settings', gearIcon + 'Einstellungen', 0, 0), this.g);
      case 'help': return this.renderHelp();
      case 'coll': return this.renderColl(true);
      case 'dev': return this.renderDev();
      case 'friends': return this.renderFriends();
      case 'pet': return this.renderPet(true);
    }
  }

  // ================================================================ Begleiter
  renderPet(open) {
    const me = this.me;
    const w = open ? this.window('pet', '🐾 Begleiter', Math.max(10, innerWidth / 2 - 170), 110) : this.wins.pet;
    if (!w || !me) return;
    const body = w.querySelector('.wbody');
    const pets = me.pets || [], cur = me.pet;
    if (!pets.length) {
      body.innerHTML = `<p class="pet-empty">Noch kein Begleiter.<br>Ab Stufe ${PET_LEVEL} bekommst du bei <b>Stallmeisterin Hanni</b> im Reitstall deinen ersten Begleiter geschenkt.</p>`;
      return;
    }
    const f = { ...PET_FILTER_DEFAULT, ...(cur?.f || {}) };
    let html = '<div class="pet-list">';
    for (const id of pets) {
      const P = PETS[id];
      html += `<button class="pet-pick${cur?.id === id && !cur.off ? ' on' : ''}" data-id="${id}" title="${esc(P.desc)}"><span>${P.icon}</span>${esc(P.name)}</button>`;
    }
    html += '</div><div class="pet-sub">Das soll er einsammeln:</div><div class="pet-filter">';
    for (const [k, label] of PET_CATEGORIES) {
      html += `<label><input type="checkbox" data-k="${k}"${f[k] ? ' checked' : ''}> ${label}</label>`;
      if (k === 'gear') html += `<select data-k="minR"${f.gear ? '' : ' disabled'}>${PET_RARITY.map((t, i) => `<option value="${i}"${(f.minR | 0) === i ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    }
    html += `</div><p class="pet-hint">Er sammelt im Umkreis von ${PET_RANGE} m alles ein, was dir gehört oder frei liegt.</p>`;
    html += `<button class="btn ${cur?.off ? 'blue' : ''} pet-off">${cur?.off ? 'Begleiter rufen' : 'Begleiter wegschicken'}</button>`;
    body.innerHTML = emo(html);
    body.querySelectorAll('.pet-pick').forEach((b) => b.addEventListener('click', () => this.g.send({ t: 'pet', a: 'sel', id: b.dataset.id })));
    body.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', () => this.g.send({ t: 'pet', a: 'filter', f: { [c.dataset.k]: c.checked } })));
    body.querySelector('select')?.addEventListener('change', (e) => this.g.send({ t: 'pet', a: 'filter', f: { minR: +e.target.value } }));
    body.querySelector('.pet-off').addEventListener('click', () => this.g.send({ t: 'pet', a: 'off' }));
  }
  // Uhrzeit und Wetter an der Karte
  setClock(txt) {
    const el = this.mini.querySelector('.clock');
    if (el && el.dataset.v !== txt) { el.dataset.v = txt; el.innerHTML = emo(esc(txt)); }
  }
  syncSettings() { syncSettings(this.wins.settings, this.g); }
  closeTop() {
    if (this.ctx) { this.closeCtx(); return true; }
    let top = null, z = -1;
    for (const [id, w] of Object.entries(this.wins)) if (+w.style.zIndex > z) { z = +w.style.zIndex; top = id; }
    if (top) { this.close(top); return true; }
    return false;
  }
  hotkey(k) {
    const map = { i: 'inv', b: 'inv', c: 'char', k: 'skills', l: 'quests', m: 'map', p: 'party', h: 'help', o: 'coll', n: 'friends', j: 'pet', ...(this.g.dev ? { g: 'dev' } : {}) };
    if (map[k]) { this.toggle(map[k]); return true; }
    return false;
  }
  hideDialogs() { for (const id of ['dlg', 'shop', 'qdlg', 'classpick', 'boutique']) this.close(id); }

  // ================================================================ Eigene Daten
  onMe(m, old) {
    this.me = m;
    const st = this.status;
    st.querySelector('.nm').textContent = m.name;
    st.querySelector('.cl').textContent = (CLASSES[m.cls]?.name || '') + (m.ghost ? ' · geborgt' : '');
    st.querySelector('.lvl-badge').textContent = 'Lv ' + m.lvl;
    // ab der Höchststufe füllt sich der Balken für die nächste Paragon-Stufe
    const par = m.pxpn > 0 && !(isFinite(m.xpn) && m.xpn);
    const pct = par ? (m.pxp / m.pxpn) * 100 : m.xpn === null || !isFinite(m.xpn) ? 100 : (m.xp / m.xpn) * 100;
    this.xpbar.classList.toggle('paragon', par);
    this.xpbar.querySelector('i').style.width = Math.min(100, pct) + '%';
    this.xpbar.querySelector('b').textContent = par ? `Paragon ${m.par || 0} · ${fmt(m.pxp)} / ${fmt(m.pxpn)} (${pct.toFixed(1)} %) · +${m.par || 0} % Schaden und Leben` : isFinite(m.xpn) && m.xpn ? `EP ${fmt(m.xp)} / ${fmt(m.xpn)} (${pct.toFixed(1)} %)` : 'Höchststufe';
    this.renderHotbar();
    if (this.wins.inv) this.renderInv();
    if (this.wins.char) this.renderChar();
    if (this.wins.skills) this.renderSkills();
    this.questTrack();
    if (this.wins.quests) this.renderQuests();
    if (this.wins.boutique) this.updateRack(this.wins.boutique);
    if (this.wins.dev) this.updateRack(this.wins.dev, true);
    if (this.wins.shop && this.shopMsg) this.shop(this.shopMsg, true);
    if (this.wins.refine) this.renderRefine();
    if (this.wins.coll) this.renderColl();
    if (this.wins.pet) this.renderPet();
    // Hinweis-Abzeichen
    this.badge('char', m.ghost ? 0 : m.fsp);
    this.badge('skills', m.ghost ? 0 : m.fkp || (m.lvl >= CLASS_LEVEL && pathOpen(m) ? '!' : 0));
    if (old && !m.ghost && m.lvl === CLASS_LEVEL && old.lvl < CLASS_LEVEL && m.cls === 'vagabund') this.note('Stufe 15! Besuche Meisterin Elara in der Stadt, um deine Klasse zu wählen.', 'class');
    this.buffSync(m.buffs);
  }
  badge(id, n) {
    const b = this.menuBtn[id];
    let s = b.querySelector('.badge');
    if (n) { if (!s) { s = h('span', 'badge'); b.appendChild(s); } s.textContent = n; }
    else if (s) s.remove();
  }
  myLook(look) {
    if (!look) return;
    this.look = look;
    const p = this.status.querySelector('.portrait');
    p.innerHTML = '';
    p.appendChild(portraitImg(look, 96));
    if (this.wins.char) this.renderChar();
  }
  vitals(v) {
    const [hp, mp, mhp, mmp, sh] = v;
    this.$hp.querySelector('.f').style.width = (hp / mhp) * 100 + '%';
    this.$hp.querySelector('.sh').style.width = Math.min(100, (sh / mhp) * 100) + '%';
    this.$hp.querySelector('b').textContent = `${fmt(hp)} / ${fmt(mhp)}` + (sh > 0 ? ` (+${fmt(sh)})` : '');
    this.$mp.querySelector('.f').style.width = (mp / Math.max(1, mmp)) * 100 + '%';
    this.$mp.querySelector('b').textContent = `${fmt(mp)} / ${fmt(mmp)}`;
    this.status.classList.toggle('low', hp / mhp < 0.25 && hp > 0);
    this.renderHotbarMp(mp);
  }
  xpGain(v, extra) {
    const bonus = extra ? ` (davon ${fmt(extra)} Gruppenbonus)` : '';
    this.chat({ ch: 'loot', msg: `+${fmt(v)} EP${bonus}` }, true);
  }
  goldGain(v, sold) { this.chat({ ch: 'loot', msg: sold ? `${sold} verkauft: +${fmt(v)} Gold` : `+${fmt(v)} Gold` }, true); }
  got(m) {
    const def = ITEMS[m.item];
    if (!def) return;
    const r = RARITY[m.r || 0];
    this.chat({ ch: 'loot', msg: `${m.buy ? 'Gekauft' : 'Erhalten'}: <span style="color:${r.color}">${esc(def.name)}</span>${m.n > 1 ? ' ×' + m.n : ''}${def.cls ? ' · ' + this.itemFit(def).text : ''}` }, true, true);
    if (SET_OF[m.item] && !m.buy) this.note(`Set-Teil gefunden: ${def.name} (${SETS[SET_OF[m.item]].name})!`, 'level');
    else if ((m.r || 0) >= 2) this.note(`${r.name}er Fund: ${def.name}!`, 'level');
  }

  // ================================================================ Hotbar
  renderHotbar() {
    const hb = this.me?.hotbar || [];
    this.hslots.forEach((s, i) => {
      const v = hb[i];
      const key = v ? (v.s ? 's:' + v.s : 'i:' + v.i) : '';
      const cnt = v && v.i ? this.countItem(v.i) : null;
      const sig = key + '|' + cnt + (KIT[v?.s] ? pathCode({ cls: this.me.cls, level: this.me.lvl, build: this.me.build }) : '');
      if (s.dataset.sig === sig) return;
      s.dataset.sig = sig;
      s.querySelectorAll('canvas,.cnt').forEach((n) => n.remove());
      s.classList.toggle('empty', !v);
      s.classList.toggle('kit', !!KIT[v?.s]); s.classList.toggle('ulti', !!KIT[v?.s]?.ult);
      if (!v) return;
      const cv = v.s ? canvasCopy(s.classList.contains('give') ? glyphIcon('give', '#2fd873', 2) : KIT[v.s] ? kitIcon(this.me, v.s) : skillIcon(v.s)) : canvasCopy(itemIcon(v.i));
      s.insertBefore(cv, s.firstChild);
      if (v.i) { const c = h('span', 'cnt', cnt); s.appendChild(c); s.classList.toggle('none', !cnt); }
    });
    this.renderHotbarMp(this.g.vit?.[1] ?? 999);
  }
  renderHotbarMp(mp) {
    const hb = this.me?.hotbar || [];
    this.hslots.forEach((s, i) => {
      const v = hb[i];
      if (v?.s && KIT[v.s]) s.classList.toggle('nomp', !this.me.skills[v.s] || mp < (this.g.vit?.[3] || 0) * (this.g.myKit(v.s)?.mp || 0));
      else if (v && v.s && SKILLS[v.s]) {
        const lv = this.me.skills[v.s] | 0;
        const need = skillValues(SKILLS[v.s], Math.max(1, lv)).mp;
        s.classList.toggle('nomp', mp < need || lv < 1);
      } else s.classList.remove('nomp');
    });
  }
  countItem(id) {
    let n = 0;
    for (const it of this.me?.inv || []) if (it && it.id === id) n += it.n || 1;
    return n;
  }
  flashSlot(i) { const s = this.hslots[i]; s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); }
  cooldown(k, ms) { this.cdUntil[k] = performance.now() + ms; this.cdDur[k] = ms; }
  hotbarTip(i) {
    const v = this.me?.hotbar?.[i];
    if (!v) return '<div class="tt-sub">Leerer Platz — ziehe Fertigkeiten (K) oder Tränke (I) hierher.</div>';
    if (v.s) return this.skillTip(v.s);
    return this.itemTip({ id: v.i, n: this.countItem(v.i) });
  }
  frameCooldowns(now) {
    const hb = this.me?.hotbar || [];
    this.hslots.forEach((s, i) => {
      const v = hb[i], give = !!v?.s && this.life?.k === v.s && this.life.n > 0 && this.life.until > now;
      if (s.classList.contains('give') !== give) { s.classList.toggle('give', give); s.dataset.sig = ''; this.renderHotbar(); }
      if (give) { s.style.setProperty('--fuell', Math.round(this.life.n / this.life.of * 100) + '%'); s.querySelector('.cd')?.remove(); s.querySelector('.cdt')?.remove(); s.dataset.n = ''; return; }
      let k = v ? (v.s ? v.s : ITEMS[v.i]?.use?.hp || ITEMS[v.i]?.use?.mp ? 'potion' : null) : null;
      let until = k ? this.cdUntil[k] || 0 : 0;
      let dur = k ? this.cdDur[k] || 1 : 1;
      if (v && v.s && this.g.gcdUntil > now && this.g.gcdUntil > until) { until = this.g.gcdUntil; dur = 500; }
      // Leuchten: durch die Eigenart bereit (golden) oder das Ziel hat genau den Zustand, auf den die Fertigkeit wartet
      const kit = v?.s && KIT[v.s], up = kit && !(this.cdUntil[k] > now);
      const hot = !!(up && this.readyUntil?.k === k && this.readyUntil.t > now);
      const def = up && !hot ? this.g.myKit(k) : null, st = def && kitWants(def).find((w) => this.g.hasState(this.targetEnt, w));
      const n = st && def.eat === st ? this.g.hasState(this.targetEnt, st) : 0;
      s.classList.toggle('hot', hot);
      s.classList.toggle('want', !!st || !!(up && !hot && this.chargeUntil > now && def?.dmg));
      if (s.dataset.n !== String(n || '')) { s.dataset.n = n || ''; }
      let cd = s.querySelector('.cd');
      if (until > now) {
        if (!cd) { cd = h('div', 'cd'); s.appendChild(cd); const t = h('div', 'cdt'); s.appendChild(t); }
        const left = until - now;
        const pct = (left / dur) * 360;
        cd.style.background = `conic-gradient(rgba(20,10,30,.62) ${pct}deg, rgba(0,0,0,0) ${pct}deg)`;
        s.querySelector('.cdt').textContent = left > 1500 ? Math.ceil(left / 1000) : '';
      } else if (cd) {
        cd.remove(); s.querySelector('.cdt')?.remove();
        if (kit && kit.cd >= 6) { s.classList.remove('fresh'); void s.offsetWidth; s.classList.add('fresh'); }   // wieder bereit
      }
    });
  }

  // ================================================================ Buffs
  buff(k, ms) { this.buffs.set(k, performance.now() + ms); this.renderBuffs(); }
  buffSync(list) {
    if (!list) return;
    const now = performance.now();
    for (const b of list) this.buffs.set(b.k, now + b.ms);
    for (const k of [...this.buffs.keys()]) if (!list.some((b) => b.k === k)) this.buffs.delete(k);
    this.renderBuffs();
  }
  renderBuffs() {
    this.buffBox.innerHTML = '';
    for (const [k, until] of this.buffs) {
      const d = h('div', 'buff');
      if (KIT[k]) d.appendChild(canvasCopy(kitIcon(this.me, k), 30, 30));
      else if (SKILLS[k]) d.appendChild(canvasCopy(skillIcon(k), 30, 30));
      d.appendChild(h('b', '', ''));
      d.dataset.k = k;
      this.tipOn(d, () => KIT[k] ? kitTip(this.me, k) : k === 'ward' ? '<div class="tt-name">Schutzschild</div><div class="tt-desc">Fängt Schaden ab, solange er hält.</div>' : SKILLS[k] ? `<div class="tt-name">${SKILLS[k].name}</div><div class="tt-desc">${skillDesc(SKILLS[k], this.me?.skills[k] || 1)}</div>` : k);
      this.buffBox.appendChild(d);
    }
  }
  frameBuffs(now) {
    for (const d of this.buffBox.children) {
      const until = this.buffs.get(d.dataset.k) || 0;
      const left = (until - now) / 1000;
      if (left <= 0) { this.buffs.delete(d.dataset.k); d.remove(); continue; }
      d.querySelector('b').textContent = left > 60 ? Math.ceil(left / 60) + 'm' : Math.ceil(left);
      d.style.opacity = left < 4 ? 0.5 + Math.sin(now / 100) * 0.3 : 1;
    }
  }

  // ================================================================ Ziel
  setTarget(e) { this.targetEnt = e; this.frameTarget(); }
  frameTarget() {
    const e = this.targetEnt;
    const boss = e && e.k === 'm' && e.def.boss && !e.dead;
    this.bossbar.classList.toggle('hidden', !boss);
    this.tframe.classList.toggle('hidden', !e || boss || e.k === 'd' || e.k === 'c');
    if (!e) return;
    const fr = boss ? this.bossbar : this.tframe;
    let name = '';
    if (e.k === 'm') name = `${e.def.boss ? '★ ' : e.def.elite ? '◆ ' : ''}${esc(e.name)} <small>Lv ${e.lvl}</small>`;
    else if (e.k === 'p') name = `${esc(e.name)} <small>Lv ${e.lvl} ${CLASSES[e.cls]?.name || ''}</small>`;
    else if (e.k === 'b') name = `${esc(e.name)} <small>Bär von ${esc(e.von || '')}</small>`;
    else if (e.k === 'n') name = `${esc(e.name)} <small>${esc(e.title || '')}</small>`;
    const tn = fr.querySelector('.tname');
    if (tn.dataset.v !== name) { tn.innerHTML = emo(name); tn.dataset.v = name; }
    const bar = fr.querySelector('.bar');
    bar.style.display = e.k === 'n' ? 'none' : '';
    if (e.hp !== undefined && e.mhp) {
      bar.querySelector('.f').style.width = Math.max(0, (e.hp / e.mhp) * 100) + '%';
      bar.querySelector('b').textContent = `${fmt(Math.max(0, e.hp))} / ${fmt(e.mhp)}` + (boss ? `  ·  ${Math.max(0, Math.round((e.hp / e.mhp) * 100))} %` : '');
    }
    if (boss) {
      fr.classList.toggle('shielded', !!e.shield);
    }
  }

  // ================================================================ Zauberleiste
  cast(name, dur) {
    this.castbar.classList.remove('hidden', 'fail');
    this.castbar.querySelector('.cn').textContent = name;
    this.castStart = performance.now();
    this.castDur = dur;
  }
  slotOf(k) { return this.hslots[(this.me?.hotbar || []).findIndex((v) => v?.s === k)]; }
  // Puls beim Auslösen; Entfesselung und verstärkte Fertigkeiten leuchten golden
  kitUsed(def, boost) {
    if (this.readyUntil?.k === def.id) this.readyUntil = null;
    const s = this.slotOf(def.id);
    if (!s) return;
    s.classList.remove('beat', 'ult'); void s.offsetWidth;
    s.classList.add('beat'); if (def.ult || boost) s.classList.add('ult');
  }
  ready(k, ms) {
    this.cdUntil[k] = 0;
    if (ms) this.readyUntil = { k, t: performance.now() + ms };
    const s = this.slotOf(k);
    if (s) { s.classList.remove('beat', 'ult'); void s.offsetWidth; s.classList.add('beat', 'ult'); }
  }
  leben(l) { this.life = l; }
  charge(ms) { this.chargeUntil = performance.now() + ms; }
  castEnd(fail) {
    if (!this.castDur) return;
    this.castDur = 0;
    if (fail) { this.castbar.classList.add('fail'); this.castbar.querySelector('.cn').textContent = 'Unterbrochen'; setTimeout(() => this.castbar.classList.add('hidden'), 500); }
    else this.castbar.classList.add('hidden');
  }

  // ================================================================ Chat & Hinweise
  chat(m, small = false, rawHtml = false) {
    const d = h('div', m.ch || 'sys');
    // Was Spieler schreiben, wird nie übersetzt. Meldungen vom Spiel tragen vorn ein Bildzeichen statt eines Namens.
    const human = /^\p{L}/u.test(m.from || '') && ['say', 'party', 'whisper', 'world'].includes(m.ch);
    const from = m.from ? `<b>${human ? `<span translate="no">${esc(m.from)}</span>` : esc(m.from)}${m.ch === 'party' ? ' [Gruppe]' : m.ch === 'world' ? ' [Welt]' : ''}:</b> ` : '';
    const body = rawHtml || (m.ch === 'loot' && small) ? m.msg : esc(m.msg);
    d.innerHTML = emo(from + (human ? `<span translate="no">${body}</span>` : body));
    const stick = this.chatLog.scrollTop + this.chatLog.clientHeight >= this.chatLog.scrollHeight - 20;
    this.chatLog.appendChild(d);
    while (this.chatLog.children.length > 150) this.chatLog.firstChild.remove();
    if (stick) this.chatLog.scrollTop = this.chatLog.scrollHeight;
  }
  focusChat(prefix) {
    this.chatIn.focus();
    if (prefix && !this.chatIn.value) this.chatIn.value = prefix;
  }
  bubble(e, msg) {
    if (e.bubble) e.bubble.remove();
    e.bubble = new Label(this.g.labelLayer, 'bubble');
    e.bubble.setHTML(`<span translate="no">${esc(msg)}</span>`);
    e.bubbleUntil = performance.now() + 5000;
  }
  note(msg, kind) {
    const n = h('div', 'note ' + (kind || ''), esc(msg));
    this.notes.appendChild(n);
    setTimeout(() => n.remove(), 4100);
    while (this.notes.children.length > 4) this.notes.firstChild.remove();
    if (kind !== 'level') this.chat({ ch: 'sys', msg });
  }
  err(msg) {
    if (this.errEl) this.errEl.remove();
    this.errEl = h('div', 'err-pop', esc(msg));
    this.root.appendChild(this.errEl);
    const el = this.errEl;
    setTimeout(() => el.remove(), 1700);
  }
  zone(name, sub, quiet) {
    this.zoneTitle.innerHTML = `${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
    this.zoneTitle.classList.add('show');
    clearTimeout(this.zt);
    this.zt = setTimeout(() => this.zoneTitle.classList.remove('show'), 2600);
    this.setZoneName(name, sub);
  }
  setZoneName(name, sub) { this.mini.querySelector('.zone').innerHTML = `${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}`; }
  hurtFlash() { this.flash.classList.remove('on'); void this.flash.offsetWidth; this.flash.classList.add('on'); }
  fps(n, ping, q, d) {
    let t = (n ? `${n} FPS` : '') + (ping ? ` · ${Math.round(ping)} ms` : '') + (q ? ` · Grafik: ${q}` : '');
    // Hänger der letzten Minute: Netz (Server/Internet) oder Bild (eigener Rechner)
    if (d && (d.net || d.frame)) t += ` · Hänger/Min: Netz ${d.net}, Bild ${d.frame}`;
    if (d && d.maxPing > 400) t += ` · Ping-Spitze ${Math.round(d.maxPing)} ms`;
    this.fpsEl.textContent = t;
  }

  // ================================================================ Kontextmenü (Spieler)
  ctxMenu(ent, x, y) {
    this.closeCtx();
    const m = h('div', 'ctxmenu panel');
    m.innerHTML = `<div class="ctx-title">${esc(ent.name)} · Lv ${ent.lvl}</div>`;
    const add = (label, fn) => { const b = h('button', '', label); b.addEventListener('click', () => { fn(); this.closeCtx(); }); m.appendChild(b); };
    add('👥 In Gruppe einladen', () => this.g.send({ t: 'party', a: 'invite', name: ent.name }));
    add('🤝 Handeln', () => this.g.send({ t: 'trade', a: 'req', name: ent.name }));
    add('💬 Flüstern', () => { this.chatIn.value = `/w ${ent.name} `; this.chatIn.focus(); });
    if (!(this.friends || []).some((f) => f.name.toLowerCase() === String(ent.name).toLowerCase())) add('⭐ Als Freund hinzufügen', () => this.g.send({ t: 'friend', a: 'add', name: ent.name }));
    else add('✉ Nachricht schreiben', () => this.openPm(ent.name));
    const blocked = this.blocked?.some(name => name.toLowerCase() === ent.name.toLowerCase());
    add(blocked ? 'Freigeben' : 'Blockieren', () => this.safety(blocked ? 'release' : 'block', ent.name));
    add('Spieler melden', () => this.safety('report', ent.name));
    add('🎯 Als Ziel wählen', () => this.g.setTarget(ent));
    if (this.g.party && this.g.party.leader === this.g.myId && this.g.party.m.some((p) => p.id === ent.id)) add('🚪 Aus Gruppe werfen', () => this.g.send({ t: 'party', a: 'kick', name: ent.name }));
    m.style.left = x + 'px'; m.style.top = y + 'px';
    document.body.appendChild(m);
    m.style.left = Math.max(2, Math.min(x, innerWidth - m.offsetWidth - 4)) + 'px';
    m.style.top = Math.max(2, Math.min(y, innerHeight - m.offsetHeight - 4)) + 'px';
    this.ctx = m;
  }
  closeCtx() { if (this.ctx) { this.ctx.remove(); this.ctx = null; } }

  // ================================================================ Gruppe
  // Eigener Bär: Rahmen über der Gruppe, wird laufend nachgeführt
  frameBear() {
    let b = null;
    for (const e of this.g.ents.values()) if (e.k === 'b' && e.own === this.g.myId) b = e;
    if (!b !== !this.bearEl) { this.bearEl?.remove(); this.bearEl = null; if (b) { this.bearEl = h('div', 'pmember panel bear', `<div>${gi('pfote')} <b class="bn"></b> <small></small></div><div class="bar hp"><i class="f"></i><b></b></div>`); this.pframes.prepend(this.bearEl); } }
    if (!b) return;
    const E = this.bearEl; E.classList.toggle('dead', b.dead); E.classList.toggle('ur', b.ur);
    const put = (q, t) => { const x = E.querySelector(q); if (x.textContent !== t) x.textContent = t; };
    put('.bn', b.name); put('small', b.dead ? 'ruht sich aus' : b.ur ? `Urbär ${Math.ceil((b.urUntil - performance.now()) / 1000)} s` : 'dein Bär'); put('.bar > b', b.dead ? 'schläft' : `${fmt(Math.max(0, b.hp))} / ${fmt(b.mhp)}`);
    E.querySelector('.f').style.width = `${Math.max(0, b.hp / b.mhp * 100)}%`; E.classList.toggle('low', !b.dead && b.hp / b.mhp < 0.35);
  }
  // Vorrat (Felsplatten, Seelen) als kleine Punkte über der Leiste
  frameStock() {
    const me = this.g.me, c = this.me, P = c?.build && PATHS[c.build.path], S = P?.stock, max = S ? stockMax({ cls: c.cls, level: c.lvl, build: c.build }) : 0, n = me?.stk || 0, key = S ? `${S.k}${n}/${max}` : '';
    if (key === this.stockKey) return;
    this.stockKey = key; this.stockEl.classList.toggle('hidden', !S); if (!S) return;
    this.stockEl.style.setProperty('--c', STOCKS[S.k].c); this.stockEl.classList.toggle('full', n >= max);
    this.stockEl.innerHTML = `<small>${STOCKS[S.k].name}</small>` + Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  }
  setParty(p) {
    this.partyData = p;
    this.pframes.innerHTML = '';
    if (this.bearEl) this.pframes.appendChild(this.bearEl);
    if (p) for (const m of p.m) {
      if (m.id === this.g.myId) continue;
      const f = h('div', 'pmember panel' + (m.dead ? ' dead' : '') + (m.map !== this.g.map?.id ? ' away' : ''));
      f.innerHTML = `<div>${m.id === p.leader ? `<span class="crown">${gi('krone')}</span> ` : ''}${esc(m.name)} <small>Lv${m.lvl} ${CLASSES[m.cls]?.name || ''}</small></div>
        <div class="bar hp"><i class="f" style="width:${(m.hp / m.mhp) * 100}%"></i><b>${m.dead ? 'Gefallen' : fmt(m.hp) + ' / ' + fmt(m.mhp)}</b></div>
        <div class="bar mp thin"><i class="f" style="width:${(m.mp / Math.max(1, m.mmp)) * 100}%"></i></div>${m.bear ? `<div class="bar bear thin" title="Brumm"><i class="f" style="width:${m.bear[0] / m.bear[1] * 100}%"></i></div>` : ''}`;
      f.querySelector('.bar.bear')?.addEventListener('click', (ev) => { const e = this.g.ents.get(m.bear[2]); if (e) { ev.stopPropagation(); this.g.setTarget(e); } });
      f.addEventListener('click', () => { const e = this.g.ents.get(m.id); if (e) this.g.setTarget(e); });
      f.addEventListener('contextmenu', (e) => { e.preventDefault(); const ent = this.g.ents.get(m.id) || { id: m.id, name: m.name, lvl: m.lvl }; this.ctxMenu(ent, e.clientX, e.clientY); });
      if (this.targetEnt && this.targetEnt.id === m.id) f.classList.add('sel');
      this.pframes.appendChild(f);
    }
    if (this.wins.party) this.renderParty();
    this.worldMap.group();
  }
  invite(m) {
    this.close('pinv');
    const w = this.window('pinv', 'Gruppeneinladung', innerWidth / 2 - 170, innerHeight * 0.3);
    w.classList.add('popup-win');
    const b = w.querySelector('.wbody');
    b.innerHTML = `<p style="text-align:center"><b>${esc(m.from)}</b> lädt dich in eine Gruppe ein!</p><div class="row" style="display:flex;gap:8px;justify-content:center"><button class="btn green">Annehmen</button><button class="btn red">Ablehnen</button></div>`;
    const [yes, no] = b.querySelectorAll('button');
    yes.addEventListener('click', () => { this.g.send({ t: 'party', a: 'accept', fid: m.fid }); this.close('pinv'); });
    no.addEventListener('click', () => { this.g.send({ t: 'party', a: 'decline', fid: m.fid }); this.close('pinv'); });
    clearTimeout(this.invT);
    this.invT = setTimeout(() => this.close('pinv'), 30000);
  }
  // ================================================================ Freunde & Messenger
  setFriends(list) {
    this.friends = list || [];
    if (this.wins.friends) this.renderFriends();
    for (const f of this.friends) { const w = this.wins['pm:' + f.name.toLowerCase()]; if (w) w.querySelector('.pm-st').className = 'pm-st ' + (f.on ? 'on' : 'off'); }
  }
  friendRequest(m) {
    this.close('freq');
    const w = this.window('freq', '⭐ Freundschaftsanfrage', innerWidth / 2 - 170, innerHeight * 0.3);
    w.classList.add('popup-win');
    const b = w.querySelector('.wbody');
    b.innerHTML = `<p style="text-align:center"><b>${esc(m.from)}</b> möchte dein Freund sein.</p><div class="row" style="display:flex;gap:8px;justify-content:center"><button class="btn green">Annehmen</button><button class="btn red">Ablehnen</button></div>`;
    const [yes, no] = b.querySelectorAll('button');
    yes.addEventListener('click', () => { this.g.send({ t: 'friend', a: 'accept', fid: m.fid }); this.close('freq'); });
    no.addEventListener('click', () => { this.g.send({ t: 'friend', a: 'decline', fid: m.fid }); this.close('freq'); });
  }
  safety(a, name) {
    if (!name) return this.note('Gib zuerst einen Namen ein.');
    const reason = a === 'report' ? prompt('Was ist vorgefallen? Maximal 300 Zeichen. Bitte keine persönlichen Daten angeben.')?.trim() : '';
    if (a === 'report' && !reason) return;
    if (a === 'block' && !confirm(name + ' für alle deine Charaktere blockieren? Chat und Einladungen werden gesperrt.')) return;
    this.g.send({ t: 'safety', a, name, reason });
  }
  renderFriends() {
    const w = this.window('friends', '💬 Freunde', innerWidth - 370, 120);
    const b = w.querySelector('.wbody');
    b.innerHTML = '';
    const add = h('div', 'fr-add', `<input maxlength="16" placeholder="Name des Spielers"><button class="btn small green">Hinzufügen</button>`);
    const inp = add.querySelector('input');
    const go = () => { const n = inp.value.trim(); if (n) { this.g.send({ t: 'friend', a: 'add', name: n }); inp.value = ''; } };
    add.querySelector('button').addEventListener('click', go);
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); });
    b.appendChild(add);
    const tools = h('div', 'fr-add');
    for (const [a, label] of [['block', 'Blockieren'], ['report', 'Melden']]) {
      const btn = h('button', 'btn blue small', label);
      btn.onclick = () => this.safety(a, inp.value.trim());
      tools.appendChild(btn);
    }
    b.appendChild(tools);
    const box = h('div', 'fr-list');
    for (const name of this.blocked || []) {
      const row = h('div', 'fr-row', '<div class="fr-info"><b>' + esc(name) + '</b><small>Blockiert</small></div>');
      const release = h('button', 'btn small blue', 'Freigeben');
      release.onclick = () => this.safety('release', name);
      row.appendChild(release);
      box.appendChild(row);
    }
    const list = [...(this.friends || [])].sort((a, c) => (c.on - a.on) || a.name.localeCompare(c.name));
    if (!list.length) box.appendChild(h('div', 'fr-empty', 'Noch keine Freunde. Füge Mitspieler über ihren Namen hinzu oder per Rechtsklick auf sie.'));
    for (const f of list) {
      const unread = this.pmUnread?.[f.name.toLowerCase()] || 0;
      const r = h('div', 'fr-row' + (f.on ? ' on' : ''), `<i class="dot"></i><div class="fr-info"><b>${esc(f.name)}</b>${unread ? `<span class="fr-new">${unread}</span>` : ''}<small>${f.on ? `Lv ${f.lvl} · ${esc(CLASSES[f.cls]?.name || '')} · ${esc(f.zone || '')}` : 'offline'}</small></div>`);
      const chat = h('button', 'btn small blue', '✉'); chat.title = 'Nachricht schreiben';
      chat.addEventListener('click', (e) => { e.stopPropagation(); this.openPm(f.name); });
      const rm = h('button', 'btn small red', '✕'); rm.title = 'Entfernen';
      rm.addEventListener('click', (e) => { e.stopPropagation(); if (confirm(`${f.name} aus der Freundesliste entfernen?`)) this.g.send({ t: 'friend', a: 'remove', name: f.name }); });
      r.appendChild(chat); r.appendChild(rm);
      r.addEventListener('dblclick', () => this.openPm(f.name));
      box.appendChild(r);
    }
    b.appendChild(box);
    b.appendChild(h('div', 'fr-hint', 'Doppelklick auf einen Freund öffnet den Chat.'));
  }
  // Verlauf je Freund (bleibt im Browser gespeichert)
  pmLog(name) {
    const key = 'wh-pm-' + (this.me?.name || '') + '-' + name.toLowerCase();
    this.pmCache ||= {};
    if (!this.pmCache[key]) { try { this.pmCache[key] = JSON.parse(localStorage.getItem(key) || '[]'); } catch { this.pmCache[key] = []; } }
    return { list: this.pmCache[key], save: () => { this.pmCache[key] = this.pmCache[key].slice(-80); localStorage.setItem(key, JSON.stringify(this.pmCache[key])); } };
  }
  openPm(name) {
    const id = 'pm:' + name.toLowerCase();
    const f = (this.friends || []).find((x) => x.name.toLowerCase() === name.toLowerCase());
    const real = f?.name || name;
    const n = Object.keys(this.wins).filter((k) => k.startsWith('pm:')).length;
    const w = this.window(id, `✉ <span class="pm-st ${f?.on ? 'on' : 'off'}"></span>${esc(real)}`, innerWidth - 640 - n * 24, 160 + n * 24);
    w.classList.add('pm-win');
    const b = w.querySelector('.wbody');
    if (!b.querySelector('.pm-log')) {
      b.innerHTML = `<div class="pm-log"></div><div class="pm-in"><input maxlength="300" placeholder="Nachricht …"><button class="btn small blue">Senden</button></div>`;
      const inp = b.querySelector('input');
      const send = () => { const v = inp.value.trim(); if (v) { this.g.send({ t: 'pm', to: real, msg: v }); inp.value = ''; } };
      b.querySelector('button').addEventListener('click', send);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') send(); if (e.key === 'Escape') inp.blur(); });
    }
    this.pmUnread ||= {}; this.pmUnread[name.toLowerCase()] = 0;
    this.updateFriendBadge();
    this.drawPm(real);
    setTimeout(() => b.querySelector('input')?.focus(), 0);
    if (this.wins.friends) this.renderFriends();
  }
  drawPm(name) {
    const w = this.wins['pm:' + name.toLowerCase()];
    if (!w) return;
    const logEl = w.querySelector('.pm-log');
    const { list } = this.pmLog(name);
    const t = (ts) => new Date(ts).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    logEl.innerHTML = list.map((m) => `<div class="pm-msg ${m.self ? 'me' : 'them'}"><div class="pm-bubble" translate="no">${esc(m.msg)}</div><small>${t(m.ts)}${m.off ? ' · wird zugestellt, sobald online' : ''}</small></div>`).join('') || '<div class="fr-empty">Noch keine Nachrichten.</div>';
    logEl.scrollTop = logEl.scrollHeight;
  }
  pm(m) {
    const name = m.self ? m.to : m.from;
    const L = this.pmLog(name);
    L.list.push({ msg: m.msg, ts: m.ts, self: !!m.self, off: m.off });
    L.save();
    const id = 'pm:' + name.toLowerCase();
    if (!this.wins[id] && !m.self) {
      // neue Nachricht: Fenster öffnet sich automatisch (wie ein Messenger), ohne den Fokus zu stehlen
      const focused = document.activeElement;
      this.openPm(name);
      if (focused && focused.tagName === 'INPUT') focused.focus(); else document.activeElement?.blur();
    } else if (this.wins[id]) this.drawPm(name);
    if (!m.self && !this.wins[id]) { this.pmUnread ||= {}; this.pmUnread[name.toLowerCase()] = (this.pmUnread[name.toLowerCase()] || 0) + 1; this.updateFriendBadge(); }
  }
  updateFriendBadge() {
    const b = this.menuBtn?.friends;
    if (!b) return;
    const n = Object.values(this.pmUnread || {}).reduce((a, c) => a + c, 0);
    b.querySelector('.badge')?.remove();
    if (n) b.appendChild(h('span', 'badge', String(n)));
  }

  // ================================================================ Handel
  tradeRequest(m) {
    this.close('treq');
    const w = this.window('treq', '🤝 Handelsanfrage', innerWidth / 2 - 170, innerHeight * 0.3);
    w.classList.add('popup-win');
    const b = w.querySelector('.wbody');
    b.innerHTML = `<p style="text-align:center"><b>${esc(m.from)}</b> möchte mit dir handeln.</p><div class="row" style="display:flex;gap:8px;justify-content:center"><button class="btn green">Handeln</button><button class="btn red">Ablehnen</button></div>`;
    const [yes, no] = b.querySelectorAll('button');
    yes.addEventListener('click', () => { this.g.send({ t: 'trade', a: 'accept', fid: m.fid }); this.close('treq'); });
    no.addEventListener('click', () => { this.g.send({ t: 'trade', a: 'decline', fid: m.fid }); this.close('treq'); });
    clearTimeout(this.treqT);
    this.treqT = setTimeout(() => this.close('treq'), 30000);
  }
  trade(m) {
    if (m.closed) {
      this.tradeClosing = true; this.close('trade'); this.tradeClosing = false;
      this.tradeData = null;
      if (m.msg) this.note(m.msg);
      if (this.wins.inv) this.renderInv();
      return;
    }
    this.tradeData = m;
    const w = this.window('trade', `🤝 Handel mit ${esc(m.partner)}`, innerWidth / 2 - 300, 110);
    w.classList.add('trade-win');
    const b = w.querySelector('.wbody');
    const goldFocus = document.activeElement?.classList?.contains('tgold');
    b.innerHTML = '';
    const col = (title, offer, mine) => {
      const c = h('div', 'trade-col' + (offer.ok ? ' ready' : ''));
      c.appendChild(h('div', 'trade-head', `${title} ${offer.ok ? '<span class="tok">✔ bereit</span>' : '<span class="twait">… wählt noch</span>'}`));
      const grid = h('div', 'trade-grid');
      for (let i = 0; i < 8; i++) {
        const e = offer.items[i];
        const it = mine ? e?.it : e;
        const s = this.slotEl(it || null, '', { equipped: true });
        if (it) {
          this.tipOn(s, () => this.itemTip(it, { hint: mine ? 'Klick: zurücknehmen' : '' }));
          if (mine) s.addEventListener('click', () => this.g.send({ t: 'trade', a: 'rm', slot: e.slot }));
        } else if (mine && i === offer.items.length) s.appendChild(h('span', 'lbl', '＋'));
        if (mine) this.dropTarget(s, (d) => { if (d.startsWith('inv:')) this.g.send({ t: 'trade', a: 'add', slot: +d.slice(4) }); });
        grid.appendChild(s);
      }
      c.appendChild(grid);
      if (mine) {
        const g = h('div', 'trade-gold', `💰 <input class="tgold" type="number" min="0" max="${this.me?.gold || 0}" value="${offer.gold}"> Gold <small>(du hast ${fmt(this.me?.gold || 0)})</small>`);
        const inp = g.querySelector('input');
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
        inp.addEventListener('change', () => this.g.send({ t: 'trade', a: 'gold', n: +inp.value || 0 }));
        c.appendChild(g);
      } else c.appendChild(h('div', 'trade-gold', `💰 <b>${fmt(offer.gold)}</b> Gold`));
      return c;
    };
    const row = h('div', 'trade-row');
    row.append(col('Du gibst', m.mine, true), col(`${esc(m.partner)} gibt`, m.theirs, false));
    b.appendChild(row);
    const btns = h('div', 'trade-btns');
    const ok = h('button', 'btn green' + (m.mine.ok ? ' off' : ''), m.mine.ok ? '✔ Bereit – warte auf Partner' : '✔ Handel bestätigen');
    ok.disabled = !!m.mine.ok;
    ok.addEventListener('click', () => this.g.send({ t: 'trade', a: 'ok', revision: m.revision }));
    const no = h('button', 'btn red', 'Abbrechen');
    no.addEventListener('click', () => this.close('trade'));
    btns.append(ok, no);
    b.appendChild(btns);
    b.appendChild(h('div', 'inv-legend', 'Gegenstände per Rechtsklick im Inventar (oder Ziehen) hinzufügen. Ändert jemand etwas, muss neu bestätigt werden. Getauscht wird erst, wenn beide bestätigen.'));
    if (goldFocus) b.querySelector('.tgold').focus();
    if (!this.wins.inv) this.renderInv(true);
    else this.renderInv();
  }

  renderParty(open) {
    const w = this.window('party', '👥 Gruppe', innerWidth - 600, 120);
    const b = w.querySelector('.wbody');
    const p = this.partyData;
    let html = '<div style="width:300px;font-size:13px">';
    html += `<p><b>+${PARTY_XP_PERCENT} % Monster-EP</b> je weiterem lebenden Mitglied im Umkreis von ${PARTY_SHARE_RANGE} m um den Gegner. Danach teilt ihr EP und Gold. <small>Für Weltbosse gelten eigene Regeln.</small></p>`;
    if (!p) html += '<p>Du bist in keiner Gruppe.<br><small>Rechtsklick auf einen Spieler → „In Gruppe einladen“, oder <b>/einladen Name</b>.</small></p>';
    else {
      for (const m of p.m) html += `<div class="quest-row">${m.id === p.leader ? '♛ ' : ''}<b>${esc(m.name)}</b> · Lv ${m.lvl} ${CLASSES[m.cls]?.name || ''} ${m.dead ? '· <span style="color:#d03">gefallen</span>' : ''}</div>`;
    }
    html += '</div><div style="display:flex;gap:6px;margin-top:6px"><input class="pinvname" placeholder="Name" style="flex:1;font-size:13px;padding:5px"><button class="btn small blue pinv">Einladen</button>' + (p ? '<button class="btn small red pleave">Verlassen</button>' : '') + '</div>';
    b.innerHTML = emo(html);
    b.querySelector('.pinv').addEventListener('click', () => { const n = b.querySelector('.pinvname').value.trim(); if (n) this.g.send({ t: 'party', a: 'invite', name: n }); });
    b.querySelector('.pinvname').addEventListener('keydown', (e) => e.stopPropagation());
    b.querySelector('.pleave')?.addEventListener('click', () => this.g.send({ t: 'party', a: 'leave' }));
  }

  // ================================================================ Gegenstands-Tooltips
  itemFit(def) {
    if (!def || !EQUIP_SLOTS.includes(def.slot)) return null;
    const cls = this.me?.cls;
    const names = def.cls?.map(k => CLASSES[k].name).join(' / ') || 'Alle Klassen';
    const match = !cls || fitsClass(def, cls);
    const ok = match && (!this.me || canUseItem(def, { cls, level: this.me.lvl }));
    const status = !match ? 'wrong' : ok ? 'fits' : 'later';
    const symbol = !match ? '×' : ok ? '✓' : '↑';
    const short = def.cls ? tr(CLASSES[def.cls[0]].name).slice(0, 3) : 'Alle';
    const label = !match ? 'Andere Klasse' : ok ? 'Tragbar' : 'Stufe zu niedrig';
    return { status, ok, match, names, symbol, badge: symbol + ' ' + (status === 'later' ? 'Lv' + def.lvl : short),
      text: `${symbol} ${names} · Lv ${def.lvl || 1}`, label };
  }
  itemTip(it, opts = {}) {
    const def = ITEMS[it.id];
    if (!def) return '';
    const r = RARITY[it.r || 0];
    const me = this.me;
    const setId = SET_OF[it.id];
    let s = `<div class="tt-name" style="color:${def.uniq ? '#ffd23a' : setId ? SET_COLOR : def.slot === 'etc' || def.slot === 'use' ? '#fff' : r.color}">${it.u ? `<span style="color:${refineColor(it.u)}">+${it.u}</span> ` : ''}${esc(def.name)}${it.n > 1 ? ' ×' + it.n : ''}</div>`;
    const sub = def.slot === 'use' ? 'Verbrauchsgut' : def.slot === 'etc' ? 'Beute' : `${SLOT_NAMES[def.slot]}${def.wtype ? ' · ' + WEAPON_TYPES[def.wtype].name : ''}${it.r ? ' · ' + r.name : ''}`;
    s += `<div class="tt-sub">${sub}</div>`;
    const fit = this.itemFit(def);
    if (fit) s += `<div class="tt-fit ${fit.status}"><strong>${fit.symbol} ${fit.label}</strong><br>${fit.names} · ab Stufe ${def.lvl || 1}</div>`;
    if (def.stats) {
      const st = itemStats({ id: it.id, r: it.r || 0, u: it.u | 0, b: {} });
      for (const [k, v] of Object.entries(st)) s += `<div>${STAT_NAMES[k] || k} +${v}</div>`;
      for (const [k, v] of Object.entries(it.b || {})) s += `<div class="tt-bonus">✦ ${STAT_NAMES[k] || k} +${v}</div>`;
      // Vergleich mit Angelegtem
      const cur = me?.equip?.[def.slot];
      if (cur && !opts.equipped && fit?.ok) {
        const a = itemStats(cur), bb = itemStats(it);
        const keys = new Set([...Object.keys(a), ...Object.keys(bb)]);
        const diffs = [];
        for (const k of keys) { const d = (bb[k] || 0) - (a[k] || 0); if (d) diffs.push(`<span class="${d > 0 ? 'tt-good' : 'tt-bad'}">${d > 0 ? '▲' : '▼'} ${STAT_NAMES[k] || k} ${d > 0 ? '+' : ''}${d}</span>`); }
        if (diffs.length) s += `<div class="tt-desc">Statt ${esc(ITEMS[cur.id].name)}:<br>${diffs.join('<br>')}</div>`;
      }
    }
    if (def.use) {
      const u = def.use;
      s += `<div>${u.hp ? `Heilt ${u.hp} Leben` : ''}${u.hp && u.mp ? ' · ' : ''}${u.mp ? `Stellt ${u.mp} Mana her` : ''}${u.home ? 'Teleportiert dich nach Wolkenhain' : ''}</div>`;
    }
    if (!fit && def.lvl > 1) s += `<div class="${me && me.lvl < def.lvl ? 'tt-bad' : ''}">Benötigt Stufe ${def.lvl}</div>`;
    const fxs = { ...(def.fx || {}) };
    for (const [k, v] of Object.entries(it.e || {})) fxs[k] = (fxs[k] || 0) + v;
    for (const [k, v] of Object.entries(fxs)) s += `<div class="tt-fx">◆ ${effectText(k, v)}</div>`;
    if (def.uniq) s += '<div class="tt-sub" style="color:#ffd23a">Legendäres Unikat</div>';
    if (def.lore) s += `<div class="tt-lore">„${esc(def.lore)}“</div>`;
    if (me && fit?.ok && !opts.equipped) {
      const d = this.dpsWith(def.slot, it);
      if (d) s += `<div class="tt-desc">Schaden/Sek: ${Math.round(d[0])} → <b class="${d[1] >= d[0] ? 'tt-good' : 'tt-bad'}">${Math.round(d[1])}</b></div>`;
    }
    if (def.stats) { const from = sourcesOf(it.id); if (from.length) s += `<div class="tt-from"><b>Fundort:</b> ${from.map(esc).join('<br>')}</div>`; }
    if (setId) s += this.setTip(setId);
    if (def.desc) s += `<div class="tt-desc">${esc(def.desc)}</div>`;
    if (opts.price) s += `<div class="tt-price">Preis: ${fmt(opts.price)} Gold</div>`;
    else if (def.price) s += `<div class="tt-price">Verkaufswert: ${fmt(sellValue(it))} Gold</div>`;
    if (opts.hint && (fit?.ok !== false || !opts.hint.includes('anlegen'))) s += `<div class="tt-sub" style="margin-top:4px">${opts.hint}</div>`;
    return s;
  }
  // geschätzter Schaden/Sek jetzt und mit einem anderen Teil im Slot
  charOf(equip) {
    const me = this.me;
    return { level: me.lvl, cls: me.cls, stats: me.stats, equip, talents: me.talents || {} };
  }
  dpsWith(slot, it) {
    const me = this.me;
    if (!me?.equip || !me.stats) return null;
    const a = estimateDps(computeStats(this.charOf(me.equip)));
    const b = estimateDps(computeStats(this.charOf({ ...me.equip, [slot]: it })));
    return [a, b];
  }
  // Set-Teile und Boni im Tooltip (angelegte Teile und aktive Boni hervorgehoben)
  setTip(setId) {
    const S = SETS[setId];
    const eq = this.me?.equip || {};
    const have = new Set(Object.values(eq).filter(Boolean).map((x) => x.id));
    const n = setCounts(eq)[setId] || 0;
    let s = `<div class="tt-set"><div class="tt-set-name">✦ ${esc(S.name)} (${n}/${S.items.length})</div>`;
    if (S.idea) s += `<div class="tt-sub">${esc(S.idea)}</div>`;
    for (const id of S.items) s += `<div class="${have.has(id) ? 'on' : 'off'}">${have.has(id) ? '✔' : '·'} ${esc(ITEMS[id].name)}</div>`;
    for (const [tier, b] of Object.entries(S.bonus)) s += `<div class="bon ${n >= +tier ? 'on' : 'off'}">(${tier}) ${bonusText(b)}</div>`;
    return s + '</div>';
  }
  skillTip(id) {
    if (KIT[id]) return kitTip(this.me, id);
    const def = SKILLS[id];
    if (!def) return '';
    const lv = this.me?.skills?.[id] | 0;
    const v = skillValues(def, Math.max(1, lv));
    const types = { melee: 'Nahkampf', target: `Ziel · ${def.range} m`, ally: `Verbündeter · ${def.range} m`, self: 'Selbst', aoeSelf: `Umkreis ${def.radius} m`, ground: `Gebiet · ${def.range} m`, party: `Gruppe · ${def.radius} m` };
    let s = `<div class="tt-name">${def.name} <small>${lv ? `Stufe ${lv}/${def.max}` : 'nicht gelernt'}</small></div>`;
    s += `<div class="tt-sub">${types[def.type] || ''} · ${v.mp} Mana · ${def.cast ? def.cast + ' s Zauber' : 'sofort'} · ${def.cd} s Abklingzeit</div>`;
    s += `<div class="tt-desc">${skillDesc(def, Math.max(1, lv))}</div>`;
    if (def.sc) s += `<div class="tt-sub" style="margin-top:4px;color:#b06a10">Profitiert von: ${scaleText(def)}</div>`;
    if (lv && lv < def.max) s += `<div class="tt-sub" style="margin-top:4px">Nächste Stufe: ${skillDesc(def, lv + 1)}</div>`;
    if (def.req > (this.me?.lvl || 1)) s += `<div class="tt-bad">Ab Stufe ${def.req}</div>`;
    return s;
  }

  // ================================================================ Inventar
  slotEl(it, cls = '', opts = {}) {
    const s = h('div', 'slot ' + cls + (it && it.r ? ' rar' + it.r : '') + (it && SET_OF[it.id] ? ' setitem' : ''));
    if (it) {
      const def = ITEMS[it.id];
      // Waffen zeigen ihr echtes 3D-Modell, alles andere das gezeichnete Symbol
      let icon = null;
      if (def?.slot === 'weapon') { try { icon = renderWeaponIcon(def.look, 96); } catch { icon = null; } }
      const cv = canvasCopy(icon || itemIcon(it.id), icon ? 96 : undefined, icon ? 96 : undefined);
      s.appendChild(cv);
      if (it.n > 1) s.appendChild(h('span', 'cnt', it.n));
      if (it.u) { const u = h('span', 'up', '+' + it.u); u.style.color = refineColor(it.u); s.appendChild(u); s.classList.add('glow' + Math.min(3, Math.ceil(it.u / 3))); }
      const fit = this.itemFit(def);
      if (fit) {
        s.setAttribute('aria-label', def.name + ' · ' + fit.text + ' · ' + fit.label);
        if (!fit.ok) s.classList.add('cant');
        s.appendChild(h('span', 'fit-mark ' + fit.status, fit.badge));
        if (fit.ok && !opts.equipped && this.isUpgrade(it)) s.appendChild(h('span', 'better', '▲'));
      }
    }
    return s;
  }
  // Wäre dieses Teil besser als das angelegte? (Schaden/Sek, bei Gleichstand Verteidigung und Leben)
  isUpgrade(it) {
    const def = ITEMS[it.id], me = this.me;
    if (!def || !me?.equip || !this.itemFit(def)?.ok) return false;
    const cur = me.equip[def.slot];
    if (!cur) return true;
    const d = this.dpsWith(def.slot, it);
    if (d && d[1] > d[0] * 1.01) return true;
    if (d && d[1] < d[0] * 0.99) return false;
    const val = (x) => { const st = itemStats(x); return (st.def || 0) * 2 + (st.hp || 0) / 5 + (st.mp || 0) / 10 + (st.heal || 0); };
    return val(it) > val(cur) + 0.5;
  }
  // Kategorie für die Filter im Inventar
  invCat(it) {
    const d = ITEMS[it.id];
    return !d ? 'etc' : EQUIP_SLOTS.includes(d.slot) ? 'equip' : d.slot === 'use' ? 'use' : 'etc';
  }
  equipItem(slot) {
    const def = ITEMS[this.me.inv[slot]?.id];
    const fit = this.itemFit(def);
    if (!fit) return;
    if (!fit.ok) return this.note(def.name + ' · ' + (fit.match ? 'Ab Stufe ' + def.lvl : 'Nur für ' + fit.names), 'warn');
    this.g.send({ t: 'equip', slot });
  }
  renderInv(open) {
    const w = this.window('inv', '🎒 Inventar', innerWidth - 400, 230);
    const b = w.querySelector('.wbody');
    b.innerHTML = '';
    // Filter und Sortieren
    const F = this.invFilter || 'all';
    const bar = h('div', 'inv-bar');
    for (const [k, label] of [['all', 'Alle'], ['equip', '⚔ Ausrüstung'], ['use', '🧪 Tränke'], ['etc', '📦 Beute']]) {
      const t = h('button', 'inv-tab' + (F === k ? ' on' : ''), label);
      t.addEventListener('click', () => { this.invFilter = k; this.renderInv(); });
      bar.appendChild(t);
    }
    const sortB = h('button', 'inv-tab sort', '⇅ Sortieren');
    sortB.title = 'Ausrüstung nach Platz und Qualität, dann Tränke, dann Beute';
    sortB.addEventListener('click', () => this.g.send({ t: 'sort' }));
    bar.appendChild(sortB);
    b.appendChild(bar);
    const grid = h('div', 'inv-grid');
    const inv = this.me?.inv || [];
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      const it = inv[i];
      const s = this.slotEl(it);
      if (it && F !== 'all' && this.invCat(it) !== F) s.classList.add('dim');
      if (it && this.tradeData?.mine?.items?.some((e) => e.slot === i)) s.classList.add('offered');
      s.draggable = !!it;
      s.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'inv:' + i); this.hideTip(); });
      this.dropTarget(s, (d) => {
        if (d.startsWith('inv:')) { const a = +d.slice(4); if (a !== i) this.g.send({ t: 'swap', a, b: i }); }
        else if (d.startsWith('eq:')) this.g.send({ t: 'unequip', es: d.slice(3) });
      });
      if (it) {
        const def = ITEMS[it.id];
        const act = () => {
          if (this.wins.trade && this.tradeData) return this.g.send({ t: 'trade', a: 'add', slot: i });
          if (this.wins.refine && EQUIP_SLOTS.includes(def.slot)) { this.refineSel = 's:' + i; this.refineMsg = null; return this.renderRefine(); }
          if (this.wins.shop) return this.sellAsk(i, it);
          if (def.slot === 'use') this.g.useItemId(it.id);
          else if (EQUIP_SLOTS.includes(def.slot)) this.equipItem(i);
        };
        s.addEventListener('dblclick', act);
        s.addEventListener('contextmenu', (e) => { e.preventDefault(); act(); });
        this.tipOn(s, () => this.itemTip(it, { hint: this.wins.shop ? 'Rechtsklick: verkaufen' : def.slot === 'use' ? 'Rechtsklick: benutzen · in Hotbar ziehen' : def.slot === 'etc' ? 'Beim Händler verkaufen' : 'Rechtsklick: anlegen' }));
      }
      grid.appendChild(s);
    }
    b.appendChild(grid);
    b.appendChild(h('div', 'inv-legend', '<span class="lg-better">✓ passt · ▲ stärker</span> &nbsp; ↑ Stufe fehlt &nbsp; <span class="lg-req">× andere Klasse</span>'));
    const g = h('div', 'gold', `<span>💰 <b>${fmt(this.me?.gold || 0)}</b> Gold</span><span class="trash" title="Gegenstand hierher ziehen zum Wegwerfen">🗑️</span>`);
    this.dropTarget(g.querySelector('.trash'), (d) => {
      if (!d.startsWith('inv:')) return;
      const i = +d.slice(4), it = this.me.inv[i];
      if (it && confirm(`${ITEMS[it.id].name} wirklich wegwerfen?`)) this.g.send({ t: 'trash', slot: i });
    });
    b.appendChild(g);
  }
  sellAsk(i, it) {
    if ((it.r || 0) >= 2 && !confirm(`${ITEMS[it.id].name} (${RARITY[it.r].name}) wirklich verkaufen?`)) return;
    this.g.send({ t: 'sell', slot: i });
  }

  // ================================================================ Charakter
  renderChar(open) {
    const w = this.window('char', '🧍 Charakter', 40, 120);
    const b = w.querySelector('.wbody');
    const me = this.me;
    if (!me) return;
    b.innerHTML = '';
    const body = h('div', 'char-body');
    const left = h('div', 'equip-col'), right = h('div', 'equip-col');
    const mk = (slot) => {
      const it = me.equip[slot];
      const s = this.slotEl(it, '', { equipped: true });
      if (!it) s.appendChild(h('span', 'lbl', SLOT_NAMES[slot]));
      s.draggable = !!it;
      s.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'eq:' + slot); this.hideTip(); });
      this.dropTarget(s, (d) => { if (d.startsWith('inv:')) this.equipItem(+d.slice(4)); });
      if (it) {
        s.addEventListener('contextmenu', (e) => { e.preventDefault(); this.g.send({ t: 'unequip', es: slot }); });
        s.addEventListener('dblclick', () => this.g.send({ t: 'unequip', es: slot }));
        this.tipOn(s, () => this.itemTip(it, { equipped: true, hint: 'Rechtsklick: ablegen' }));
      }
      return s;
    };
    left.append(mk('head'), mk('body'), mk('feet'));
    right.append(mk('weapon'), mk('ring'));
    const mid = h('div', 'char-mid');
    let cv;
    if (this.look) cv = figureImg(this.look, 150, 170);
    else { cv = document.createElement('canvas'); cv.width = 150; cv.height = 170; }
    mid.appendChild(cv);
    mid.appendChild(h('div', '', `<b>${esc(me.name)}</b> · Lv ${me.lvl} ${CLASSES[me.cls].name}`));
    body.append(left, mid, right);
    b.appendChild(body);
    w.classList.add('character-win');
    if (COSTUME_SLOTS.some(slot => me.costumes[slot].length)) {
      const closet = h('div', 'closet');
      const all = h('button', 'btn small', 'Alles ablegen');
      all.disabled = !COSTUME_SLOTS.some(slot => me.costume[slot]);
      all.onclick = () => this.g.send({ t: 'costume', outfit: null });
      closet.append(h('b', '', 'Kostüm'), all);
      for (const slot of COSTUME_SLOTS) {
        const select = h('select', 'costume-select');
        select.setAttribute('aria-label', 'Kostüm · ' + COSTUME_LABELS[slot]);
        select.dataset.slot = slot;
        select.add(new Option('Ausrüstung zeigen', ''));
        for (const id of me.costumes[slot]) select.add(new Option(COSTUMES[id].names[slot], id));
        select.value = me.costume[slot] || '';
        select.onchange = () => {
          this.g.send({ t: 'costume', slot, outfit: select.value || null });
          select.blur();
        };
        closet.append(h('span', '', COSTUME_LABELS[slot]), select);
      }
      b.appendChild(closet);
    }
    // Angelegte Teile auf einen Blick: Name in Qualitätsfarbe, Veredelung, wichtigste Werte
    const list = h('div', 'equip-list');
    const SHORT = { atk: 'ANG', matk: 'MAG', def: 'VER', hp: 'LP', mp: 'MP', str: 'STÄ', vit: 'AUS', dex: 'GES', int: 'INT', crit: 'KRIT', critdmg: 'KRIT-SCH', heal: 'HEIL', aspd: 'TEMPO' };
    for (const slot of ['weapon', 'head', 'body', 'feet', 'ring']) {
      const it = me.equip[slot];
      const row = h('div', 'eq-row' + (it ? '' : ' empty'));
      if (it) {
        const def = ITEMS[it.id], st = itemStats(it);
        const col = def.uniq ? RARITY[4].color : RARITY[it.r || 0].color;
        const main = Object.entries(st).filter(([, v]) => v).slice(0, 3).map(([k, v]) => `${SHORT[k] || k} ${v}`).join(' · ');
        row.innerHTML = `<span class="eq-slot">${SLOT_NAMES[slot]}</span><span class="eq-name" style="color:${col}">${esc(def.name)}${it.u ? ` <b style="color:${refineColor(it.u)}">+${it.u}</b>` : ''}${SET_OF[it.id] ? ' <small class="eq-set">Set</small>' : ''}</span><span class="eq-st">${main}</span>`;
        this.tipOn(row, () => this.itemTip(it, { equipped: true }));
      } else row.innerHTML = `<span class="eq-slot">${SLOT_NAMES[slot]}</span><span class="eq-name">— leer —</span><span class="eq-st"></span>`;
      list.appendChild(row);
    }
    b.appendChild(list);
    // Werte
    const d = me.d;
    const st = h('div', 'stats');
    let t = `<div class="sep"></div><div style="display:flex;justify-content:space-between"><span>Statuspunkte</span><b style="color:${me.fsp ? '#e07a10' : 'inherit'}">${me.fsp} frei</b></div><table>`;
    for (const k of STAT_KEYS) t += `<tr title="${STAT_HELP[k]}"><td>${STAT_NAMES[k]}</td><td>${me.stats[k]}${d[k] !== me.stats[k] ? ` <small style="color:#3a8ee6">(${d[k]})</small>` : ''}</td><td style="width:26px">${me.fsp > 0 ? `<button class="btn small plus" data-k="${k}">+</button>` : ''}</td></tr>`;
    t += '</table><div class="sep"></div><table class="derived">';
    const fxAll = Object.entries(d.fx || {}).map(([k, v]) => `<div class="tt-fx">◆ ${effectText(k, v)}</div>`).join('');
    const rows = [[d.auto < 1 ? 'Zauberkraft/Sek' : 'Schaden/Sek', Math.round(estimateDps(d))], ['Leben', d.maxHp], ['Mana', d.maxMp], ['Angriff', d.atk], ['Magie', d.matk], ['Verteidigung', d.def], ['Kritisch', d.crit.toFixed(1) + ' %'], ['Krit-Schaden', Math.round((d.critDmg || 1.8) * 100) + ' %'], d.auto < 1 ? ['Zaubertempo', '+' + Math.round((1 / d.cdMul - 1) * 100) + ' %'] : ['Angriffstempo', (1 / d.interval).toFixed(2) + ' /s'], ['Reichweite', d.range + ' m']];
    for (const [a, v] of rows) t += `<tr><td>${a}</td><td>${typeof v === 'number' ? fmt(v) : v}</td></tr>`;
    t += '</table>';
    if (fxAll) t += `<div class="sep"></div><div class="char-fx">${fxAll}</div>`;
    const sc = setCounts(me.equip);
    const sets = Object.entries(sc).filter(([, k]) => k >= 2);
    if (sets.length) {
      t += '<div class="sep"></div><div class="set-active">';
      for (const [sid, k] of sets) {
        const S = SETS[sid];
        const act = Object.entries(S.bonus).filter(([tier]) => k >= +tier).map(([, b]) => bonusText(b)).join(', ');
        t += `<div><b style="color:#2f9a22">✦ ${esc(S.name)} ${k}/${S.items.length}</b><br><small>${act}</small></div>`;
      }
      t += '</div>';
    }
    st.innerHTML = emo(t);
    st.querySelectorAll('.plus').forEach((btn) => btn.addEventListener('click', () => { this.g.send({ t: 'stat', k: btn.dataset.k }); this.g.sound.play('click'); }));
    b.appendChild(st);
  }

  // ================================================================ Fertigkeiten
  renderSkills(open) {
    const w = this.window('skills', '✨ Fertigkeiten', Math.max(8, Math.min(330, innerWidth - 620)), 60);
    const b = w.querySelector('.wbody');
    const me = this.me;
    if (!me) return;
    const scroll = b.querySelector('.skill-list')?.scrollTop || 0;
    b.innerHTML = `<div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px"><span>${CLASSES[me.cls].name}</span><b style="color:${me.fkp ? '#e07a10' : 'inherit'}">${me.fkp} Punkte frei</b></div>`;
    const list = h('div', 'skill-list');
    renderPath(this, list, me);
    // Talente: je Stufe eine Wahl aus drei
    list.appendChild(h('div', 'skill-head', 'Talente <small>(umlernen bei Meisterin Elara)</small>'));
    TALENT_TIERS.forEach((T, tier) => {
      const chosen = me.talents?.[tier];
      const row = h('div', 'talent-row' + (me.lvl < T.lvl ? ' locked' : ''));
      row.appendChild(h('div', 'tlv', `Stufe ${T.lvl}`));
      for (const o of T.opts) {
        const b2 = h('button', 'talent' + (chosen === o.id ? ' on' : chosen ? ' off' : ''), `<b>${o.name}</b><small>${o.desc}</small>`);
        b2.disabled = me.lvl < T.lvl || !!chosen;
        b2.addEventListener('click', () => { if (confirm(`Talent „${o.name}“ wählen?`)) this.g.send({ t: 'talent', tier, id: o.id }); });
        row.appendChild(b2);
      }
      list.appendChild(row);
    });
    const groups = me.cls === 'vagabund' ? ['vagabund'] : [me.cls, 'vagabund'];
    for (const cls of groups) {
      list.appendChild(h('div', 'skill-head', cls === 'vagabund' ? 'Vagabund' : `${CLASSES[cls].name} · Unterstützung`));
      for (const def of Object.values(SKILLS).filter((s) => s.cls === cls)) {
        const lv = me.skills[def.id] | 0;
        const locked = def.req > me.lvl;
        const row = h('div', 'skill-row' + (locked ? ' locked' : ''));
        const s = h('div', 'slot');
        s.appendChild(canvasCopy(skillIcon(def.id)));
        if (lv) { s.draggable = true; s.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'sk:' + def.id); this.hideTip(); }); s.addEventListener('click', () => this.g.useSkill(def.id)); }
        else s.style.filter = 'grayscale(1) brightness(.8)';
        this.tipOn(s, () => this.skillTip(def.id) + (lv ? '<div class="tt-sub" style="margin-top:4px">In die Hotbar ziehen</div>' : ''));
        row.appendChild(s);
        row.appendChild(h('div', 'sinfo', `<b>${def.name}</b><small>${locked ? `Ab Stufe ${def.req}` : skillDesc(def, Math.max(1, lv))}</small>`));
        const right = h('div', 'slv', `${lv}/${def.max}`);
        if (!locked && lv < def.max && me.fkp > 0) {
          const up = h('button', 'btn small green', '+');
          up.addEventListener('click', () => { this.g.send({ t: 'skup', k: def.id }); this.g.sound.play('click'); });
          right.appendChild(h('br'));
          right.appendChild(up);
        }
        row.appendChild(right);
        list.appendChild(row);
      }
    }
    if (me.cls === 'vagabund') list.appendChild(h('div', 'skill-head', `Ab Stufe ${CLASS_LEVEL} wählst du bei Meisterin Elara eine Klasse und deinen Pfad.`));
    b.appendChild(list);
    list.scrollTop = scroll;
  }

  // ================================================================ Aufträge
  renderQuests(open) {
    const w = this.window('quests', '📜 Aufträge', Math.max(6, Math.min(80, innerWidth-440)), Math.max(8, Math.min(96, innerHeight-560)));
    w.classList.add('journal');
    const b = w.querySelector('.wbody');
    const q = this.me.quests;
    const { active, available } = this.questLists();
    const later = Object.keys(QUESTS).filter(id => !q.done[id] && q.active[id] === undefined && !available.includes(id));
    const lists = { active, available, later };
    if (open || !this.questTab) this.questTab = active.length ? 'active' : 'available';
    const scroll = b.querySelector('.journal-list')?.scrollTop || 0;
    const tab = this.questTab;
    const buttons = Object.entries({ active: 'Aktiv', available: 'Verfügbar', later: 'Später' }).map(([k, title]) =>
      `<button data-tab="${k}" aria-pressed="${tab === k}">${title} <b>${lists[k].length}</b></button>`).join('');
    let html = `<div class="journal-tabs">${buttons}</div><div class="journal-list">`;
    if (!lists[tab].length) html += `<p>${tab === 'active' ? 'Unter „Verfügbar“ findest du neue Aufträge.' : 'Hier gibt es gerade keine Aufträge.'}</p>`;
    const priority = id => id === this.trackId ? 0 : QUESTS[id].lvl;
    for (const id of lists[tab].slice().sort((a,b) => priority(a) - priority(b))) {
      const d = QUESTS[id], n = q.active[id], giver = NPCS[questGiver(d)].name;
      const ready = tab === 'active' && this.questReady(id, n);
      const selected = id === this.trackId;
      const line = ready ? 'Fertig! Zurück zu ' + giver : this.questLine(id, n);
      const requires = d.after && !q.done[d.after] ? ' · nach „' + QUESTS[d.after].name + '“' : '';
      html += `<article class="quest-row${selected ? ' pinned' : ''}">
        <div class="journal-title"><b>${this.questIcon(d)} ${d.name}</b><small>Lv ${d.lvl}</small></div>
        <div class="journal-giver">${giver}${d.map==='himmel'?' · Windhafen über die Stadttore':''}${requires}</div>
        <div class="journal-task${ready ? ' ready' : ''}">${line}</div>
        <div class="qr">${this.questReward(d)}</div>
        ${tab === 'active' ? `<div class="journal-controls">
          <button class="abandon" data-abort="${id}">Abbrechen</button>
          <button class="btn small ${selected ? 'green' : 'blue'}" data-track="${id}">${selected ? '✓ Markiert' : 'Ziel markieren'}</button>
        </div>` : ''}</article>`;
    }
    const done = Object.keys(q.done).filter(id => QUESTS[id]).length;
    html += `</div><div class="journal-foot"><span>Abgeschlossen <b>${done} / ${Object.keys(QUESTS).length}</b></span><span><b>!</b> Neu &nbsp; <b>?</b> Abgeben</span></div>`;
    if (html !== b.journalHtml) {
      b.journalHtml = html;
      b.innerHTML = emo(html);
      b.querySelector('.journal-list').scrollTop = open ? 0 : scroll;
    }
    b.onclick = e => {
      const action = e.target.closest('button')?.dataset;
      if (!action) return;
      if (action.tab) {
        this.questTab = action.tab;
        this.renderQuests();
        b.querySelector('.journal-list').scrollTop = 0;
      }
      if (action.track && this.me.quests.active[action.track] !== undefined) {
        this.trackId = action.track;
        this.questsFolded = false;
        this.questTrack();
        this.close('quests');
      }
      if (action.abort && confirm(`Auftrag „${QUESTS[action.abort].name}“ abbrechen? Der Fortschritt geht verloren.`))
        this.g.send({ t: 'qabort', q: action.abort });
    };
  }
  questLists() {
    const me = this.me;
    const active = Object.keys(me.quests.active).filter(id => QUESTS[id]);
    const available = Object.keys(QUESTS).filter(id => questAvailable(QUESTS[id], id, { level: me.lvl, quests: me.quests }));
    return { active, available };
  }
  setQuestArrows(show) {
    this.guide.showArrows = show;
    localStorage.setItem('wh-quest-arrows', show ? '1' : '0');
    this.questTrack();
    this.syncSettings();
  }
  questTrack() {
    const me = this.me;
    if (!me) return;
    if (!this.qtrack) {
      this.qtrack = h('div', 'qtrack');
      this.root.appendChild(this.qtrack);
      this.qtrack.onclick = e => {
        const action = e.target.closest('button')?.dataset;
        if (action?.fold) { this.questsFolded = !this.questsFolded; this.questTrack(); }
        else if (action?.arrows) this.setQuestArrows(!this.guide.showArrows);
        else if (action?.walk) this.guide.walk();
        else if (action?.pin) { this.trackId = action.pin; this.questTrack(); }
        else this.toggle('quests');
      };
    }
    const { active, available } = this.questLists();
    const marks = {};
    for (const id of available) marks[questGiver(QUESTS[id])] = '!';
    for (const id of active) {
      const d = QUESTS[id];
      if (questType(d) === 'deliver') marks[d.to] = '?';
      else if (this.questReady(id, me.quests.active[id])) marks[questGiver(d)] = '?';
    }
    this.npcMarks = marks;
    this.gatherActive = new Set(active.filter(id => QUESTS[id].gather && me.quests.active[id] < QUESTS[id].n).map(id => QUESTS[id].gather));
    if (this.lastActive) {
      const added = active.find(id => !this.lastActive.has(id));
      if (added) { this.trackId = added; this.questsFolded = false; this.questTab = 'active'; }
    }
    this.lastActive = new Set(active);
    if (!active.includes(this.trackId)) {
      this.trackId = active.find(id => this.questReady(id, me.quests.active[id])) || active[0];
    }
    const id = this.trackId;
    this.qtrack.hidden = !id && !available.length;
    const folded = this.questsFolded;
    const show = this.guide.showArrows;
    let html = `<div class="qt-top"><button title="Auftragsbuch öffnen (L)">Aufträge <kbd>L</kbd><small>${active.length} aktiv · ${available.length} neu</small></button>
      ${id ? `<button data-fold="1" aria-expanded="${!folded}" title="Aufträge ${folded ? 'ausklappen' : 'einklappen'}">${folded ? '+' : '−'}</button>` : ''}</div>`;
    if (id) {
      const d = QUESTS[id], n = me.quests.active[id];
      const ready = this.questReady(id,n);
      const task = ready ? 'Auftrag abgeben' : this.questLine(id,n);
      const more = active.filter(key => key !== id).slice(0,2);
      html += `<div${folded ? ' hidden' : ''}>
        <button class="qt-current${ready ? ' ready' : ''}" title="Auftragsbuch öffnen">
        <b>${ready ? '✓' : this.questIcon(d)} ${d.name}</b><span>${task}</span></button>
        <button class="qt-guide" data-walk="1" title="Zum Ziel laufen · WASD zum Anhalten"><span class="guide-arrow">➤</span><strong class="guide-name"></strong><span class="guide-distance"></span></button>`;
      for (const key of more) {
        const other = QUESTS[key];
        html += `<button class="qt-other" data-pin="${key}"><span>${other.name}</span><b>${other.to ? '✉' : questCount(other,me.quests.active[key],me.inv)+'/'+questNeed(other)}</b></button>`;
      }
      html += `<button class="qt-arrows" data-arrows="1" role="switch" aria-checked="${show}" title="Wegpfeile ${show ? 'ausblenden' : 'einblenden'}">
        Wegpfeile <span aria-hidden="true">${show ? 'An' : 'Aus'}</span></button></div>`;
    }
    if (html !== this.qtrackHtml) { this.qtrackHtml = html; this.qtrack.innerHTML = emo(html); }
    this.guide.update(id, this.qtrack);
  }
  questProgress(m) {
    const d = QUESTS[m.q];
    if (!d || this.me?.quests.active[m.q] === undefined) return;
    this.me.quests.active[m.q] = m.n;
    this.chat({ ch: 'sys', msg: `${d.name}: ${m.n}/${m.of}` });
    this.questTrack();
    if (this.wins.quests) this.renderQuests();
  }

  // ================================================================ Hilfe
  renderHelp() {
    const w = this.window('help', '❔ Steuerung', innerWidth / 2 - 210, 90);
    w.querySelector('.wbody').innerHTML = `<div class="help-keys">
      Die türkisfarbenen Aufwinde an den vier Stadttoren führen zu den Himmelsgärten. Über die Brücken erreichst du alle fünf Inseln.<br>
      Während des Ereignisses bringen dich dieselben Aufwinde zum Wolkenwal.<br>
      <kbd>Linksklick</kbd> laufen · Monster anvisieren · NPC ansprechen<br>
      <kbd>Linke Maustaste halten</kbd> immer zum Mauszeiger laufen<br>
      <kbd>Doppelklick</kbd> oder <kbd>Rechtsklick</kbd> auf ein Monster: angreifen (oder <kbd>F</kbd> für das anvisierte)<br>
      <kbd>W A S D</kbd> laufen · <kbd>Mausrad</kbd> oder <kbd>+</kbd>/<kbd>-</kbd> Zoom<br>
      <kbd>Rechte Maustaste ziehen</kbd> Kamera drehen und neigen · <kbd>Mittelklick</kbd> Blick zurück nach Norden<br>
      <kbd>1</kbd>–<kbd>0</kbd> Hotbar · <kbd>Tab</kbd> nächstes Monster · <kbd>F</kbd> Ziel angreifen<br>
      <kbd>Leertaste</kbd> Beute aufheben · <kbd>X</kbd> hinsetzen (schnellere Erholung) · <kbd>R</kbd> Reittier (ab Stufe 10) · <kbd>J</kbd> Begleiter (ab Stufe 5, sammelt Beute ein)<br>
      <kbd>I</kbd> Inventar · <kbd>C</kbd> Charakter · <kbd>K</kbd> Fertigkeiten · <kbd>L</kbd> Aufträge · <kbd>P</kbd> Gruppe · <kbd>M</kbd> Karte (zeigt auch deine Gruppe)<br>
      <kbd>${SETTINGS_KEY}</kbd> Einstellungen · <kbd>U</kbd> Musik und Umgebung an/aus · <kbd>C</kbd> Kostümteile wechseln<br>
      <kbd>Enter</kbd> Chat · <kbd>Rechtsklick</kbd> auf Spieler: einladen/flüstern · <kbd>Esc</kbd> Fenster schließen<br>
      <div class="sep"></div>
      <b>Tipps</b><br>
      • Ein gelbes <b>!</b> zeigt neue Aufträge, ein grünes <b>?</b> die Abgabe. Markiere mit <kbd>L</kbd> einen aktiven Auftrag. Unter der Minikarte kannst du die Wegpfeile umschalten oder das Ziel anklicken, um hinzulaufen. WASD stoppt den Weg.<br>
      • Im Inventar steht ✓ für tragbar, ↑ für eine höhere Stufe und × für eine andere Klasse.<br>
      • Bei Yuna am Brunnen kannst du Mützen, Rüstungen und Schuhe frei kombinieren. Streetwear ist geschenkt.<br>
      • Monster jagen ist der schnellste Weg nach oben. In der Gruppe gibt es Bonus-EP.<br>
      • Ab Stufe ${CLASS_LEVEL}: Klassenwahl bei Meisterin Elara (Stadt).<br>
      • Dungeons: Wurzelhöhle (Flüsterwald, ab 8) und Gruft von Nachtfels (Nebelmoor, ab 17). Rote Kreise am Boden: rauslaufen!<br>
      • Chat: <b>/g</b> Gruppe · <b>/r</b> Welt · <b>/w Name</b> flüstern · <b>/einladen Name</b> · <b>/wer</b>
    </div>`;
  }

  // ================================================================ NPC-Dialoge
  npcHead(npcId) {
    const def = NPCS[npcId];
    if (!def || def.kind !== 'chibi') return '';
    return '';
  }
  dialog(m) {
    this.close('dlg'); this.close('shop'); this.close('qdlg');
    const w = this.window('dlg', esc(m.name) + (m.title ? ` <small style="opacity:.8">· ${esc(m.title)}</small>` : ''), innerWidth / 2 - 270, innerHeight - 380);
    w.classList.add('dialog-win');
    const b = w.querySelector('.wbody');
    b.innerHTML = `<div class="dlg-wrap"><div class="dlg-face"></div><div class="dtext">${esc(m.text)}</div></div><div class="dopts"></div>`;
    const def = NPCS[m.npc];
    if (def && def.look) {
      const c = portraitImg(def.look, 90);
      b.querySelector('.dlg-face').appendChild(c);
    } else b.querySelector('.dlg-face').remove();
    const opts = b.querySelector('.dopts');
    for (const o of m.opts) {
      const btn = h('button', 'btn' + (o.a === 'close' ? ' red' : o.a === 'enter' || o.a === 'classui' ? ' green' : ' blue'), esc(o.label));
      const mount = MOUNTS[o.m];
      if (mount && (o.a === 'mount_get' || o.a === 'mount_sel')) {
        btn.classList.add('mount-card');
        btn.title = mount.desc;
        btn.replaceChildren(canvasCopy(renderMountIcon(o.m)), h('b', null, esc(mount.name)),
          h('span', null, esc(o.detail ?? o.label)));
        if (o.active) btn.classList.replace('blue', 'green');
      }
      btn.addEventListener('click', () => {
        if (o.a === 'close') return this.close('dlg');
        if (o.a === 'classui') { this.close('dlg'); return this.classPick(m.id); }
        this.g.send({ t: 'npcact', id: m.id, a: o.a, dest: o.dest, m: o.m, tier: o.tier, hard: o.hard });
        this.close('dlg');
      });
      opts.appendChild(btn);
    }
    this.dlgNpc = m.id;
  }
  boutique(m) {
    this.hideDialogs();
    this.boutiqueNpc = m.id;
    const w = this.window('boutique', 'Kostüme bei ' + esc(m.name), Math.max(6, innerWidth / 2 - 295), 70);
    const b = w.querySelector('.wbody');
    b.innerHTML = '<div class="outfit-info"><b>Dein Kleiderschrank</b><strong></strong></div>' +
      '<div class="outfit-help">Kaufe einzelne Teile oder das Set zum Restpreis. Mit C kombinierst du sie jederzeit. Deine Werte bleiben gleich.</div>';
    this.costumeRack(b, false);
  }
  // Yuna und die Testgarderobe verwenden dieselben Plätze und dieselbe Vorschau.
  costumeRack(b, dev) {
    const rack = h('div', 'outfit-rack');
    for (const [id, def] of Object.entries(COSTUMES)) {
      const card = h('div', 'outfit-card');
      const controls = h('div', 'outfit-controls');
      controls.appendChild(h('b', '', esc(def.name)));
      for (const slot of [...COSTUME_SLOTS, undefined]) {
        const label = slot ? COSTUME_LABELS[slot] : 'Set';
        const button = h('button', 'outfit-part', '<span>' + label + '</span><strong></strong>');
        button.dataset.outfit = id;
        if (slot) button.dataset.slot = slot;
        button.onclick = () => {
          const active = button.getAttribute('aria-pressed') === 'true';
          const outfit = active ? null : id;
          if (dev) this.g.send({ t: 'devwear', outfit, slot });
          else if ((slot ? [slot] : COSTUME_SLOTS).every(s => this.me.costumes[s].includes(id))) {
            this.g.send({ t: 'costume', outfit, slot });
          } else this.g.send({ t: 'npcact', id: this.boutiqueNpc, a: 'outfit', outfit, slot });
        };
        controls.appendChild(button);
      }
      card.append(figureImg({ ...this.me.look, ...def.look }, 112, 145), controls);
      rack.appendChild(card);
    }
    b.appendChild(rack);
    this.updateRack(b, dev);
  }
  updateRack(w, dev = false) {
    const me = this.me;
    if (!dev) w.querySelector('.outfit-info strong').textContent = fmt(me.gold) + ' Gold';
    for (const btn of w.querySelectorAll('[data-outfit]')) {
      const { outfit: id, slot } = btn.dataset, def = COSTUMES[id];
      const slots = slot ? [slot] : COSTUME_SLOTS;
      const owned = dev || slots.every(s => me.costumes[s].includes(id));
      const active = slots.every(s => me.costume[s] === id);
      const price = costumePrice(me.costumes, id, slot);
      const action = active ? 'Ablegen' : owned ? 'Anziehen' : price ? fmt(price) + ' Gold' : 'Gratis';
      btn.disabled = !owned && me.gold < price;
      btn.querySelector('strong').textContent = action;
      btn.setAttribute('aria-pressed', String(active));
      btn.title = (slot ? def.names[slot] : def.name + ' komplett') + ' · ' + action;
      btn.setAttribute('aria-label', def.name + ' · ' + (slot ? COSTUME_LABELS[slot] : 'Set') + ' · ' + action);
      btn.classList.toggle('buy', !owned);
    }
  }
  shop(m, refresh) {
    this.shopMsg = m;
    if (!refresh) { this.close('dlg'); this.close('qdlg'); }
    const w = this.window('shop', '🛒 ' + esc(m.name), 60, 90);
    const b = w.querySelector('.wbody');
    const scroll = b.querySelector('.shop-list')?.scrollTop || 0;
    b.innerHTML = `<div class="dtext" style="font-size:13px;margin-bottom:8px;max-width:440px">${esc(m.text)}</div>`;
    if (NPCS[m.npc]?.refine) {
      const rb = h('button', 'btn green', '⚒ Ausrüstung veredeln (+1 bis +10)');
      rb.style.cssText = 'width:100%;margin-bottom:8px';
      rb.addEventListener('click', () => this.renderRefine(true));
      b.appendChild(rb);
    }
    const list = h('div', 'shop-list');
    const gold = this.me?.gold || 0;
    for (const id of m.items) {
      const def = ITEMS[id];
      const can = gold >= def.price;
      const row = h('div', 'shop-item' + (can ? '' : ' cant'));
      const s = this.slotEl({ id });
      row.appendChild(s);
      const fit = this.itemFit(def);
      row.appendChild(h('div', '', `<div>${esc(def.name)}</div><div class="price">${fmt(def.price)} Gold</div><small class="fit-text ${fit?.status || ''}">${fit?.text || (def.lvl > 1 ? 'Lv ' + def.lvl : '')}</small>`));
      row.addEventListener('click', (e) => {
        let n = 1;
        if (def.stack && e.shiftKey) n = Math.max(1, Math.min(99, parseInt(prompt('Wie viele?', '10') || '0', 10) || 0));
        if (!n) return;
        this.g.send({ t: 'buy', id: m.id, item: id, n });
      });
      this.tipOn(row, () => this.itemTip({ id }, { price: def.price, hint: def.stack ? 'Klick: kaufen · Shift+Klick: Menge' : 'Klick: kaufen' }));
      list.appendChild(row);
    }
    b.appendChild(list);
    list.scrollTop = scroll;
    const foot = h('div', 'gold', `<span>💰 <b>${fmt(gold)}</b> Gold</span><small>Verkaufen: Rechtsklick im Inventar</small>`);
    const junk = h('button', 'btn small', '🧹 Plunder verkaufen');
    junk.title = 'Verkauft alle Beute-Materialien und gewöhnliche Ausrüstung (nichts, was ein Auftrag braucht)';
    junk.addEventListener('click', () => this.g.send({ t: 'selljunk' }));
    foot.appendChild(junk);
    b.appendChild(foot);
    if (!refresh) {
      if (!this.wins.inv) this.renderInv(true);
      else this.renderInv();
    }
  }
  // ================================================================ Veredeln
  refineList() {
    const me = this.me;
    const out = [];
    for (const es of EQUIP_SLOTS) if (me.equip[es]) out.push({ ref: { es }, it: me.equip[es], eq: true });
    me.inv.forEach((it, i) => { if (it && EQUIP_SLOTS.includes(ITEMS[it.id]?.slot)) out.push({ ref: { slot: i }, it }); });
    return out;
  }
  renderRefine(open) {
    const me = this.me;
    if (!me) return;
    const w = this.window('refine', '⚒ Veredeln', 520, 90);
    const b = w.querySelector('.wbody');
    const list = this.refineList();
    const key = (r) => (r.es ? 'e:' + r.es : 's:' + r.slot);
    let sel = list.find((x) => this.refineSel && key(x.ref) === this.refineSel) || list[0];
    if (sel) this.refineSel = key(sel.ref);
    b.innerHTML = '';
    const wrap = h('div', 'refine');
    const left = h('div', 'refine-list');
    for (const x of list) {
      const def = ITEMS[x.it.id];
      const row = h('div', 'refine-row' + (x === sel ? ' sel' : ''));
      row.appendChild(this.slotEl(x.it));
      row.appendChild(h('div', '', `<div style="color:${RARITY[x.it.r || 0].color === '#f4f1ea' ? 'inherit' : RARITY[x.it.r || 0].color}">${x.it.u ? `<b style="color:${refineColor(x.it.u)};text-shadow:0 0 3px #000">+${x.it.u}</b> ` : ''}${esc(def.name)}</div><small>${x.eq ? 'angelegt' : 'Inventar'}</small>`));
      row.addEventListener('click', () => { this.refineSel = key(x.ref); this.renderRefine(); });
      this.tipOn(row, () => this.itemTip(x.it, { equipped: x.eq }));
      left.appendChild(row);
    }
    if (!list.length) left.appendChild(h('div', '', 'Keine Ausrüstung vorhanden.'));
    const right = h('div', 'refine-main');
    if (sel) {
      const it = sel.it, def = ITEMS[it.id], u = it.u | 0;
      const big = this.slotEl(it, 'big');
      if (this.refineFx) { big.classList.add(this.refineFx); }
      right.appendChild(big);
      right.appendChild(h('div', 'refine-name', `${u ? `<b style="color:${refineColor(u)}">+${u}</b> ` : ''}${esc(def.name)}`));
      if (u >= REFINE_MAX) {
        right.appendChild(h('div', 'refine-info', '<b>Maximal veredelt!</b><br>Mehr Glanz geht nicht.'));
      } else {
        const stones = REFINE_STONES[u], gold = refineGold(def, u);
        const have = this.countItem('funkelstein'), prots = this.countItem('schutzrolle');
        const now = itemStats({ ...it, b: {} }), next = itemStats({ ...it, u: u + 1, b: {} });
        const gain = Object.keys(next).filter((k) => next[k] !== now[k]).map((k) => `${STAT_NAMES[k] || k} ${now[k]} → <b class="tt-good">${next[k]}</b>`).join('<br>');
        const risky = u >= REFINE_SAFE;
        right.appendChild(h('div', 'refine-info', `
          <div class="refine-step">+${u} → <b style="color:${refineColor(u + 1)}">+${u + 1}</b></div>
          <div>${gain || ''}</div>
          <div class="refine-chance" style="--p:${REFINE_CHANCE[u]}%"><i></i><span>Erfolgschance ${REFINE_CHANCE[u]} %</span></div>
          <div class="${have < stones ? 'tt-bad' : ''}">💎 ${stones} Funkelstein${stones > 1 ? 'e' : ''} <small>(du hast ${have})</small></div>
          <div class="${(me.gold || 0) < gold ? 'tt-bad' : ''}">💰 ${fmt(gold)} Gold</div>
          <div class="refine-warn">${risky ? `Bei Misserfolg fällt es auf +${u - 1} zurück.` : 'Bei Misserfolg passiert nichts außer den Kosten.'}</div>`));
        let prot = null;
        if (risky) {
          const lab = h('label', 'refine-prot', `<input type="checkbox" ${prots ? '' : 'disabled'} ${this.refineProt && prots ? 'checked' : ''}> 📜 Schutzrolle benutzen <small>(du hast ${prots})</small>`);
          prot = lab.querySelector('input');
          prot.addEventListener('change', () => { this.refineProt = prot.checked; });
          right.appendChild(lab);
        }
        const go = h('button', 'btn green big', '⚒ Veredeln!');
        go.disabled = have < stones || (me.gold || 0) < gold;
        go.addEventListener('click', () => {
          if (u >= 7 && !(prot && prot.checked) && !confirm(`Wirklich riskieren? Bei Misserfolg fällt ${def.name} auf +${u - 1}.`)) return;
          go.disabled = true;
          this.g.send({ t: 'refine', ...sel.ref, prot: !!(prot && prot.checked) });
        });
        right.appendChild(go);
      }
      if (this.refineMsg) right.appendChild(h('div', 'refine-result ' + this.refineMsg.cls, this.refineMsg.html));
    }
    wrap.append(left, right);
    b.appendChild(wrap);
    if (open && !this.wins.inv) this.renderInv(true);
  }
  refineResult(m) {
    const def = ITEMS[m.id];
    if (m.ok) {
      this.refineMsg = { cls: 'ok', html: `✨ Erfolg! ${esc(def.name)} ist jetzt <b>+${m.u}</b>` };
      this.refineFx = 'flash-ok';
      this.g.sound.play('levelup');
    } else {
      this.refineMsg = { cls: 'fail', html: m.u < m.from ? `💥 Fehlgeschlagen… zurück auf +${m.u}` : m.prot ? '💥 Fehlgeschlagen – die Schutzrolle hat die Stufe gerettet.' : '💥 Fehlgeschlagen. Nichts passiert.' };
      this.refineFx = 'flash-fail';
      this.g.sound.play('error');
    }
    clearTimeout(this.refineT);
    this.refineT = setTimeout(() => { this.refineFx = null; }, 700);
    if (this.wins.refine) this.renderRefine();
  }

  // ================================================================ Sammlung & Erfolge
  // ================================================================ Garderobe (nur Testmodus)
  // Jede Ausrüstung sofort anziehen, ohne Stufe/Klasse – um Mid- und Endgame anzuschauen
  renderDev() {
    const me = this.me;
    if (!me) return;
    const w = this.window('dev', '👗 Garderobe (Testmodus)', 20, 70);
    const b = w.querySelector('.wbody');
    b.innerHTML = '';
    const st = this.devState ||= { tab: 'weapon', u: 0, r: 0 };
    const send = (m) => this.g.send({ t: 'devwear', ...m });
    const row = (label) => { const r = h('div', 'dev-row', `<b>${label}</b>`); b.appendChild(r); return r; };
    const btn = (r, text, on, fn) => { const x = h('button', 'btn small' + (on ? ' blue' : ''), text); x.addEventListener('click', fn); r.appendChild(x); return x; };
    let r = row('Klasse');
    for (const c of ['vagabund', ...CLASS_ORDER]) btn(r, CLASSES[c].name, me.cls === c, () => send({ cls: c }));
    r = row('Stufe');
    for (const L of [1, 5, 10, 15, 20, 25, 30]) btn(r, String(L), me.lvl === L, () => send({ lvl: L }));
    r = row('Veredelung');
    const sl = h('input'); sl.type = 'range'; sl.min = 0; sl.max = 10; sl.value = st.u; sl.style.width = '160px';
    const sv = h('span', 'dev-val', '+' + st.u);
    sl.addEventListener('input', () => { sv.textContent = '+' + sl.value; });
    sl.addEventListener('change', () => { st.u = +sl.value; send({ u: st.u }); });
    r.appendChild(sl); r.appendChild(sv);
    r = row('Seltenheit');
    RARITY.forEach((R, i) => { const x = btn(r, R.name, st.r === i, () => { st.r = i; this.renderDev(); }); x.style.color = R.color; });
    const tabs = h('div', 'coll-tabs');
    for (const [id, name] of [['weapon', 'Waffen'], ['head', 'Kopf'], ['body', 'Körper'], ['feet', 'Füße'], ['ring', 'Ringe'], ['sets', 'Sets'], ['outfits', 'Kostüme']]) {
      const t = h('button', 'btn small' + (st.tab === id ? ' blue' : ''), name);
      t.addEventListener('click', () => { st.tab = id; this.renderDev(); });
      tabs.appendChild(t);
    }
    b.appendChild(tabs);
    const box = h('div', 'dev-grid');
    if (st.tab === 'outfits') {
      const info = h('div', 'outfit-info', '<span>Teile frei kombinieren oder ein Set anziehen</span>');
      btn(info, 'Alles ablegen', false, () => send({ outfit: null }));
      b.appendChild(info);
      this.costumeRack(b, true);
      return;
    } else if (st.tab === 'sets') {
      for (const [sid, S] of Object.entries(SETS)) {
        const e = h('div', 'dev-set', `<b>${esc(S.name)}</b><small>Stufe ${S.lvl} · ${S.items.length} Teile</small>`);
        const x = h('button', 'btn small green', 'anziehen');
        x.addEventListener('click', () => send({ ids: S.items, u: st.u, r: st.r }));
        e.appendChild(x);
        box.appendChild(e);
      }
      box.classList.add('sets');
    } else {
      const list = Object.values(ITEMS).filter((d) => d.slot === st.tab).sort((a, c) => (a.lvl || 0) - (c.lvl || 0));
      const off = h('div', 'dev-item', '<div class="slot"></div><small>ausziehen</small>');
      off.addEventListener('click', () => send({ off: st.tab }));
      box.appendChild(off);
      for (const d of list) {
        const e = h('div', 'dev-item' + (me.equip?.[st.tab]?.id === d.id ? ' on' : ''));
        const sl2 = this.slotEl({ id: d.id, r: d.uniq ? 4 : st.r, u: st.u }, '', { equipped: true });
        sl2.classList.remove('cant'); sl2.querySelector('.fit-mark')?.remove();
        e.appendChild(sl2);
        e.appendChild(h('small', '', `${esc(d.name)}<br>Lv ${d.lvl || 1}${d.cls ? ' · ' + d.cls.map((c) => CLASSES[c]?.name || c).join('/') : ''}${SET_OF[d.id] ? ' · Set' : ''}${d.uniq ? ' · Legendär' : ''}`));
        e.addEventListener('click', () => send({ id: d.id, u: st.u, r: st.r }));
        this.tipOn(e, () => this.itemTip({ id: d.id, r: d.uniq ? 4 : st.r, u: st.u }));
        box.appendChild(e);
      }
    }
    b.appendChild(box);
  }

  renderColl(open) {
    const me = this.me;
    if (!me) return;
    const w = this.window('coll', '🏆 Sammlung & Erfolge', innerWidth / 2 - 260, 80);
    const b = w.querySelector('.wbody');
    const tab = this.collTab || 'ach';
    b.innerHTML = '';
    const tabs = h('div', 'coll-tabs');
    for (const [id, name] of [['ach', 'Erfolge'], ['sets', 'Sets'], ['uniq', 'Legendär'], ['rank', 'Bestenliste']]) {
      const t = h('button', 'btn small' + (tab === id ? ' blue' : ''), name);
      t.addEventListener('click', () => { this.collTab = id; this.renderColl(); });
      tabs.appendChild(t);
    }
    b.appendChild(tabs);
    const box = h('div', 'coll-list');
    const c = { level: me.lvl, kills: me.kills || {}, found: me.found || {} };
    if (tab === 'rank') {
      // Bestenliste vom Server holen und anzeigen
      if (!this.board || performance.now() - (this.boardAt || 0) > 15000) { this.boardAt = performance.now(); this.g.send({ t: 'board' }); }
      const B = this.board;
      if (!B) box.appendChild(h('div', 'fr-empty', 'Lade Bestenliste …'));
      else for (const [key, title, val] of [['level', '⭐ Höchste Stufe', (e) => `Lv ${e.lvl}${e.par ? ` · ✦ Paragon ${e.par}` : ''}`], ['dungeon', '⚔ Höchste Dungeon-Stufe', (e) => `${e.dh ? '☠ Schwer' : 'Stufe ' + e.dt}${e.dh && e.dt > 1 ? ' ' + e.dt : ''} · ${esc(e.dn)}`], ['kills', '💀 Meiste Monster', (e) => fmt(e.kills)]]) {
        const sec = h('div', 'rank-sec', `<h4>${title}</h4>`);
        const rows = B[key] || [];
        if (!rows.length) sec.appendChild(h('div', 'fr-empty', 'Noch niemand.'));
        rows.forEach((e, i) => sec.appendChild(h('div', 'rank-row' + (e.name === me.name ? ' me' : ''), `<span class="rank-n">${['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</span><b>${esc(e.name)}</b><small>${esc(CLASSES[e.cls]?.name || '')}</small><span class="rank-v">${val(e)}</span>`)));
        box.appendChild(sec);
      }
    } else if (tab === 'ach') {
      const tsel = h('div', 'coll-title', `Titel: <b>${esc(me.title || '—')}</b> `);
      const none = h('button', 'btn small', 'ohne Titel');
      none.addEventListener('click', () => this.g.send({ t: 'title', v: '' }));
      tsel.appendChild(none);
      box.appendChild(tsel);
      for (const a of ACHIEVEMENTS) {
        const done = me.ach?.[a.id];
        const v = Math.min(a.goal, a.stat(c));
        const row = h('div', 'ach-row' + (done ? ' done' : ''), `<div><b>${done ? '🏆' : '🔒'} ${a.name}</b><small>${a.desc} · Titel „${a.title}“</small></div><div class="ach-p"><i style="width:${(v / a.goal) * 100}%"></i><span>${v} / ${a.goal}</span></div>`);
        if (done) { const tb = h('button', 'btn small green', me.title === a.title ? '✓' : 'Titel'); tb.addEventListener('click', () => this.g.send({ t: 'title', v: a.title })); row.appendChild(tb); }
        box.appendChild(row);
      }
    } else if (tab === 'sets') {
      for (const S of Object.values(SETS)) {
        const got = S.items.filter((id) => c.found[id]).length;
        let html = `<div class="set-card"><b style="color:${SET_COLOR}">✦ ${esc(S.name)}</b> <small>ab Stufe ${S.lvl} · ${got}/${S.items.length} gefunden</small><div class="set-items">`;
        for (const id of S.items) html += `<span class="${c.found[id] ? 'on' : 'off'}">${c.found[id] ? '✔ ' + esc(ITEMS[id].name) : '? ???'}</span>`;
        html += `</div><small class="set-for">${esc(S.idea)}<br>Fundort: ${[...new Set(S.items.flatMap((id) => sourcesOf(id, 1)))].map(esc).join(' · ')}</small>`;
        for (const [tier, bb] of Object.entries(S.bonus)) html += `<div class="bon">(${tier}) ${bonusText(bb)}</div>`;
        box.appendChild(h('div', '', html + '</div>'));
      }
    } else {
      for (const d of Object.values(ITEMS).filter((x) => x.uniq)) {
        const f = c.found[d.id];
        const row = h('div', 'uniq-row' + (f ? '' : ' off'));
        row.appendChild(this.slotEl(f ? { id: d.id, r: 4 } : null));
        row.appendChild(h('div', '', `<b style="color:${f ? '#ffd23a' : 'inherit'}">${esc(d.name)}</b><small>Stufe ${d.lvl} · ${SLOT_NAMES[d.slot]}${d.wtype ? ' · ' + WEAPON_TYPES[d.wtype].name : ''}</small><small class="set-for">Fundort: ${sourcesOf(d.id, 1).map(esc).join('')}</small>`));
        if (f) this.tipOn(row, () => this.itemTip({ id: d.id, r: 4 }));
        box.appendChild(row);
      }
    }
    b.appendChild(box);
  }
  // Ereignis-Banner (Invasion)
  event(m) {
    if (!this.evBox) { this.evBox = h('div', 'event-banner hidden'); this.root.appendChild(this.evBox); }
    clearTimeout(this.evT);
    if (m.kind === 'start') {
      if (this.g.map?.isDungeon) return;   // im Dungeon nur Ablenkung
      this.evBox.innerHTML = gi('achtung') + ` <b>${esc(m.name)}</b> in ${esc(m.zone)}! <small>Besiegt den Anführer!</small>`;
      this.evBox.classList.remove('hidden');
      this.eventTarget = { x: m.x, z: m.z };
      this.g.sound.play('warn');
      this.evT = setTimeout(() => { this.evBox.classList.add('hidden'); this.eventTarget = null; }, m.ms);
    } else {
      this.evBox.innerHTML = `${esc(m.name)} ist vorbei.`;
      this.eventTarget = null;
      this.evT = setTimeout(() => this.evBox.classList.add('hidden'), 4000);
    }
  }

  // Fortschritt eines Auftrags als Text
  questLine(id, val) {
    const q = QUESTS[id];
    const c = questCount(q, val, this.me?.inv), n = questNeed(q);
    switch (questType(q)) {
      case 'bring': return `${ITEMS[q.item]?.name}: ${c} / ${n} <small>(im Inventar)</small>`;
      case 'gather': return `${GATHER[q.gather].name} gesammelt: ${c} / ${n}`;
      case 'explore': return c ? 'Ort gefunden ✔' : `Finde ${esc(q.where)}`;
      case 'deliver': return `Sprich mit ${NPCS[q.to].name}`;
      default: return `${MOBS[q.kill]?.name || q.kill}: ${c} / ${n}`;
    }
  }
  questReady(id, val) {
    const q = QUESTS[id];
    return questType(q) !== 'deliver' && questCount(q, val, this.me?.inv) >= questNeed(q);
  }
  questIcon(q) { return { kill: '⚔', bring: '🎒', gather: '🌿', explore: '🧭', deliver: '✉' }[questType(q)]; }
  questReward(q) {
    const it = q.items.map(([id, n]) => `${ITEMS[id]?.name}${n > 1 ? ' ×' + n : ''}`).join(', ');
    return `${q.xp} EP · ${q.gold} Gold${it ? ' · ' + it : ''}`;
  }
  questDialog(m) {
    this.close('dlg'); this.close('shop');
    const w = this.window('qdlg', '📜 ' + esc(m.name), innerWidth / 2 - 230, 110);
    const b = w.querySelector('.wbody');
    let html = `<div style="width:460px;max-height:460px;overflow:auto"><div class="dtext" style="font-size:13px;margin-bottom:8px">${esc(m.text)}</div>`;
    for (const [id, n] of Object.entries(m.active)) {
      const d = QUESTS[id];
      const done = this.questReady(id, n);
      html += `<div class="quest-row"><b>${this.questIcon(d)} ${d.name}</b><div class="qr">${this.questLine(id, n)}</div><div class="qbtn">${done ? `<button class="btn small green" data-done="${id}">Abgeben (${this.questReward(d)})</button>` : '<small>läuft…</small>'}</div></div>`;
    }
    for (const id of m.avail) {
      const d = QUESTS[id];
      html += `<div class="quest-row new"><b>${this.questIcon(d)} ${d.name}</b> <small>ab Lv ${d.lvl}</small><div class="qr">${esc(d.text)}</div><div class="qr">Belohnung: ${this.questReward(d)}</div><div class="qbtn"><button class="btn small blue" data-acc="${id}">Annehmen</button></div></div>`;
    }
    if (!m.avail.length && !Object.keys(m.active).length) html += '<p style="font-size:13px">Gerade habe ich nichts für dich. Geh lieber Monster jagen!</p>';
    html += '</div><div class="qdlg-foot"></div>';
    b.innerHTML = emo(html);
    const foot = b.querySelector('.qdlg-foot');
    if (m.shop) { const sb = h('button', 'btn blue', '🛒 Zum Laden'); sb.addEventListener('click', () => { this.close('qdlg'); this.g.send({ t: 'npcact', id: m.id, a: 'shop' }); }); foot.appendChild(sb); }
    if (m.more) { const mb = h('button', 'btn blue', NPCS[m.npc].stable ? 'Zum Stall' : 'Klasse & Talente'); mb.addEventListener('click', () => { this.close('qdlg'); this.g.send({ t: 'npcact', id: m.id, a: 'main' }); }); foot.appendChild(mb); }
    b.querySelectorAll('[data-acc]').forEach((btn) => btn.addEventListener('click', () => this.g.send({ t: 'npcact', id: m.id, a: 'qaccept', q: btn.dataset.acc })));
    b.querySelectorAll('[data-done]').forEach((btn) => btn.addEventListener('click', () => this.g.send({ t: 'npcact', id: m.id, a: 'qdone', q: btn.dataset.done })));
  }
  classPick(npcId) {
    const w = this.window('classpick', '★ Wähle deine Klasse', Math.max(10, innerWidth / 2 - 420), 60);
    const b = w.querySelector('.wbody');
    b.innerHTML = '<p style="text-align:center;font-size:14px;margin:0 0 10px">Diese Wahl ist endgültig. Deine Statuspunkte werden zurückgesetzt, damit du sie neu verteilen kannst.</p>';
    const grid = h('div', 'class-pick');
    for (const id of CLASS_ORDER) {
      const C = CLASSES[id];
      const card = h('div', 'class-card');
      const look = { ...(this.look || {}), cls: id };
      for (const it of C.starter || []) { const d = ITEMS[it]; if (d && d.look) look[d.slot] = d.look; }
      card.appendChild(figureImg(look, 150, 170));
      const sk = pathsFor(id).map((p) => `<b>${p.name}</b> ${p.role}`).join('<br>');
      card.appendChild(h('div', '', `<b>${C.name}</b><br><span class="role" style="background:${C.color}">${C.role}</span><p>${esc(C.desc)}</p><div class="sk">${sk}</div>`));
      const btn = h('button', 'btn green', 'Diese Klasse!');
      btn.addEventListener('click', () => {
        if (!confirm(`Wirklich ${C.name} werden? Das ist endgültig.`)) return;
        this.g.send({ t: 'npcact', id: npcId, a: 'class', cls: id });
        this.close('classpick');
      });
      card.appendChild(btn);
      grid.appendChild(card);
    }
    b.appendChild(grid);
  }
  classDone(cls) {
    const C = CLASSES[cls];
    this.note(`Du bist jetzt ${C.name}!`, 'class');
    this.note('Wähle jetzt deinen Weg · Statuspunkte neu verteilen (C)', 'quest');
    setTimeout(() => { if (!this.wins.skills || this.wins.skills.classList.contains('hidden')) this.toggle('skills'); }, 1400);
    this.g.sound.play('levelup');
  }

  // ================================================================ Tod, Beute, Dungeon
  death(m) {
    this.close('death');
    const w = h('div', 'death');
    w.innerHTML = `<div class="panel"><div class="panel-title">Du bist gefallen…</div><p>${m.by ? `Besiegt von <b>${esc(m.by)}</b>.` : ''}${m.lost ? `<br>Du verlierst ${fmt(m.lost)} EP.` : ''}</p><p><small>${this.g.party ? 'Ein Priester in deiner Gruppe kann dich wiederbeleben.' : ''}</small></p><button class="btn big blue">${this.g.prolog ? 'Wieder aufstehen' : this.g.dungeon ? { aufstieg: 'Am letzten Feuer erwachen', finsternis: 'Am letzten Leuchtpilz erwachen' }[this.map.def?.weg] || 'Am Dungeon-Eingang erwachen' : 'In Wolkenhain erwachen'}</button></div>`;
    w.querySelector('button').addEventListener('click', () => this.g.send({ t: 'respawn' }));
    this.root.appendChild(w);
    this.wins.death = w;
  }
  alive() { this.close('death'); }
  loot(m) {
    this.close('loot');
    // Karten decken sich nacheinander auf, das Beste zuletzt
    const w = h('div', 'loot-show', '<div class="lt">Schatztruhe</div><div class="cards"></div><div class="foot"></div>');
    const list = w.querySelector('.cards');
    const items = [...m.items].sort((a, b) => (a.r || 0) - (b.r || 0));
    items.forEach((it, i) => {
      const r = RARITY[it.r || 0], fit = this.itemFit(ITEMS[it.id]), delay = 250 + i * 420;
      const card = h('div', 'card r' + (it.r || 0), `<div class="back"></div><div class="front"><div class="pic"></div><b style="color:${it.r ? r.color : '#5a3a22'}">${esc(ITEMS[it.id]?.name)}${it.n > 1 ? ' ×' + it.n : ''}</b><small>${it.r ? r.name : ''}</small><small class="fit-text ${fit?.status || ''}">${fit?.text || ''}</small></div>`);
      card.style.setProperty('--c', it.r ? r.color : '#e8d2a0');
      card.style.setProperty('--d', delay + 'ms');
      card.querySelector('.pic').appendChild(this.slotEl(it));
      this.tipOn(card, () => this.itemTip(it));
      list.appendChild(card);
      setTimeout(() => { if (w.isConnected) this.g.sound.play(it.r >= 3 ? 'level' : it.r >= 1 ? 'quest' : 'click'); }, delay + 250);
    });
    const foot = w.querySelector('.foot');
    foot.innerHTML = `<span>+<b>${fmt(m.gold || 0)}</b> Gold</span><button class="btn">Einstecken</button>`;
    foot.querySelector('button').addEventListener('click', () => this.close('loot'));
    this.root.appendChild(w);
    this.wins.loot = w;
  }
  dclear(m) {
    const d = h('div', 'dclear', `<div class="big">${esc(m.boss)} besiegt!</div><div class="small">${esc(m.name)} gesäubert in ${Math.floor(m.secs / 60)}:${String(m.secs % 60).padStart(2, '0')} · Die Schatztruhe ist erschienen!</div>`);
    this.root.appendChild(d);
    setTimeout(() => d.remove(), 6500);
  }

  // ================================================================ Minikarte
  setMap(map) {
    this.map = map;
    const c = document.createElement('canvas');
    c.width = map.w; c.height = map.h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(map.w, map.h);
    const ZC = { town: [222, 205, 160], meadow: [128, 206, 92], forest: [44, 104, 86], hills: [214, 130, 88], moor: [96, 104, 80], autumn: [232, 178, 76], coast: [240, 220, 166], frost: [226, 238, 252] };
    for (let j = 0; j < map.h; j++)
      for (let i = 0; i < map.w; i++) {
        const k = (j * map.w + i) * 4;
        const walk = map.walkableCell(i, j);
        let col;
        if (map.sky) col = walk ? (map.id==='wal'?[79,169,182]:[150,197,129]) : [78,124,165];
        else if (map.def?.height) {
          // Höhe als Helligkeit: tief dunkel, hoch hell
          const y = map.groundAt(i + .5, j + .5), f = map.def.open ? .62 + y / 38 : .72 + y / 9;
          col = walk ? (map.def.prolog ? [206, 170, 122] : map.def.open ? [190, 210, 240] : [110, 190, 200]).map((v) => Math.min(255, v * f)) : map.def.prolog ? [52, 88, 60] : map.def.open ? [58, 72, 104] : [16, 34, 46];
        }
        else if (map.isDungeon) col = walk ? (map.theme === 'cave' ? [120, 100, 130] : [110, 100, 140]) : [30, 22, 38];
        else {
          col = ZC[zoneAt(i + 0.5, j + 0.5)] || [120, 200, 90];
          const pond = pondAt(i + 0.5, j + 0.5);
          if (pond) col = pond.ice ? [160, 206, 236] : [58, 78, 72];
          if (seaAt(i + 0.5, j + 0.5) > 0) col = [70, 178, 222];
          else if (!walk) col = col.map((v) => v * 0.62);
          if (map.water && Math.hypot(i - map.water.x, j - map.water.z) < map.water.r - 1.5) col = [90, 180, 240];
        }
        img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    this.miniBg = c;
    this.guide.update(this.trackId, this.qtrack);
    if (map.sky) this.setZoneName(map.name, map.id==='wal'?'Weltereignis':'Stufe 18–30');
    else if (map.isDungeon) this.setZoneName(map.name, map.def.prolog ? 'Auf der Straße nach Wolkenhain' : this.g.dungeon?.hard ? 'Schwer · Stufe 30' : `Empfohlen: Stufe ${map.def.rec}`);
    this.worldMap.mapChanged();
  }
  drawMinimap() {
    const cv = this.miniCv, ctx = cv.getContext('2d');
    const g = this.g;
    if (!this.miniBg) return;
    const S = cv.width, R = this.map.isDungeon ? 34 : 46;
    const sc = S / (R * 2);
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = this.map.def?.open ? '#3a4868' : this.map.isDungeon ? '#1a1220' : '#4a7a3a';
    ctx.fillRect(0, 0, S, S);
    ctx.translate(S / 2, S / 2);
    ctx.rotate(g.s3d.yaw);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.miniBg, -g.px * sc, -g.pz * sc, this.map.w * sc, this.map.h * sc);
    const wege = g.world?.wege;
    if (wege?.fog) ctx.drawImage(wege.fog, -g.px * sc, -g.pz * sc, this.map.w * sc, this.map.h * sc);
    const dot = (x, z, c, r) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc((x - g.px) * sc, (z - g.pz) * sc, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#0008'; ctx.lineWidth = 1; ctx.stroke(); };
    for (const e of g.ents.values()) {
      if (Math.abs(e.rx - g.px) > R * 1.5 || Math.abs(e.rz - g.pz) > R * 1.5) continue;
      if (e.k === 'm' && wege?.fog && Math.hypot(e.rx - g.px, e.rz - g.pz) > 10) continue;   // in der Finsternis nur, was im Licht steht
      if (e.k === 'm' && !e.dead) if (e.def.skull) skull(ctx, (e.rx - g.px) * sc, (e.rz - g.pz) * sc, 6); else dot(e.rx, e.rz, e.def.boss ? '#ff3a6a' : e.def.aggro ? '#ff8a3a' : '#ffd84a', e.def.boss ? 4.5 : 2.4);
      else if (e.k === 'n') {
        const nd = NPCS[e.npc];
        if (nd?.kind === 'gather') { if (this.gatherActive?.has(nd.gather)) dot(e.rx, e.rz, '#7dff6a', 3); }
        else dot(e.rx, e.rz, this.npcMarks?.[e.npc] ? '#ffe066' : nd?.kind === 'portal' ? '#c08cff' : '#5ad8ff', this.npcMarks?.[e.npc] ? 4.2 : 3.4);
      }
      else if (e.k === 'b') dot(e.rx, e.rz, e.own === g.myId ? '#ffb04a' : '#c89a6a', 2.6);
      else if (e.k === 'p' && e !== g.me) dot(e.rx, e.rz, g.party && g.party.m.some((m) => m.id === e.id) ? '#5aff8a' : '#ffffff', 3);
      else if (e.k === 'c') dot(e.rx, e.rz, '#ffd45a', 4);
    }
    if(this.map.id==='welt' && g.world?.whalePosition) {
      const w=g.world.whalePosition,dx=w.x-g.px,dz=w.z-g.pz;
      const k=Math.min(1,(R-4)/Math.max(.01,Math.hypot(dx,dz)));
      dot(g.px+k*dx,g.pz+k*dz,'#244480',7);
      dot(g.px+k*dx,g.pz+k*dz,'#83fff2',4);
    }
    for(const a of this.map.lifts||[]) {
      dot(a.x,a.z,'#c7ffff',5);
      dot(a.x,a.z,'#1695ce',2.6);
    }
    g.world?.wege?.drawMap(dot);
    if(this.map.trial && this.map.def.weg !== 'finsternis') {
      for(const [x,z] of this.map.trial.traps) dot(x,z,'#ff815e',3.3);
    }
    // Sehenswürdigkeiten als kleine Rauten
    for (const l of this.map.landmarks || []) {
      if (Math.abs(l.x - g.px) > R * 1.4 || Math.abs(l.z - g.pz) > R * 1.4) continue;
      const x = (l.x - g.px) * sc, z = (l.z - g.pz) * sc;
      ctx.beginPath(); ctx.moveTo(x, z - 5); ctx.lineTo(x + 4, z); ctx.lineTo(x, z + 5); ctx.lineTo(x - 4, z); ctx.closePath();
      ctx.fillStyle = '#d8a8ff'; ctx.fill(); ctx.strokeStyle = '#3a1a5a'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    this.guide.drawMap(ctx, sc, S / 2);
    // Auftraggeber unabhängig von der Sichtweite des Servers einzeichnen.
    for (const spot of this.map.npcs) {
      const mark = this.npcMarks?.[spot.npc];
      if (!mark) continue;
      const x = (spot.x-g.px)*sc, y = (spot.z-g.pz)*sc;
      if (Math.hypot(x,y) > S/2-5) continue;
      ctx.fillStyle = mark === '?' ? '#78ffad' : '#ffdb46';
      ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#533319'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Ereignisse am Kartenrand
    if (this.eventTarget) {
      const t = this.eventTarget;
      let dx = (t.x - g.px) * sc, dz = (t.z - g.pz) * sc;
      const L = Math.hypot(dx, dz), max = S / 2 - 8;
      if (L > max) { dx *= max / L; dz *= max / L; }
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 3 : 7; ctx.lineTo(dx + Math.cos(a) * r, dz + Math.sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = '#ffe066'; ctx.fill(); ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    // Pfadziel
    if (g.path && g.path.length) { const p = g.path[g.path.length - 1]; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc((p[0] - g.px) * sc, (p[1] - g.pz) * sc, 3, 0, 7); ctx.stroke(); }
    ctx.restore();
    // Spielerpfeil (Kamera-relativ)
    ctx.save();
    ctx.translate(S / 2, S / 2);
    const f = g.me ? g.me.f : 0;
    ctx.rotate(-(f - g.s3d.yaw) + Math.PI);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a1810'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    this.mini.querySelector('.coords').textContent = `${Math.round(g.px)}, ${Math.round(g.pz)}`;
  }

  // ================================================================ pro Frame
  frame(dt, now) {
    this.frameTarget();
    this.frameCooldowns(now);
    this.frameBuffs(now);
    this.frameBear();
    this.frameStock();
    this.miniT = (this.miniT || 0) + dt;
    if (this.miniT > 0.1) {
      this.miniT = 0;
      this.guide.update(this.trackId, this.qtrack);
      this.drawMinimap();
    }
    this.worldMap.frame(dt);
    this.guide.draw();
    if (this.castDur) {
      const k = Math.min(1, (now - this.castStart) / this.castDur);
      this.castbar.querySelector('.f').style.width = k * 100 + '%';
    }
    // Ladenfenster schließen, wenn man wegläuft
    if (this.wins.boutique) {
      const npc = this.g.ents.get(this.boutiqueNpc);
      if (!npc || Math.hypot(npc.rx - this.g.px, npc.rz - this.g.pz) > 7) this.close('boutique');
    }
    if ((this.wins.shop || this.wins.dlg || this.wins.qdlg) && this.g.target && this.g.target.k === 'n') {
      if (Math.hypot(this.g.target.rx - this.g.px, this.g.target.rz - this.g.pz) > 9) this.hideDialogs();
    }
  }
}

// Verkaufswert wie auf dem Server (inventory.js sellPrice)
function sellValue(it) {
  const def = ITEMS[it.id];
  if (!def) return 0;
  if (def.slot === 'etc') return def.sell ?? def.price;
  if (def.slot === 'use') return Math.max(1, Math.floor(def.price * 0.25));
  return Math.max(1, Math.floor(def.price * 0.3 * (1 + (it.r || 0) * 0.6) * (1 + (it.u | 0) * 0.25)));
}
