import { Music } from './music.js';
import { MUSIK } from './musik.js';
import { TOWN, distToPaths, pavedAt } from '../shared/maps.js';

// Vier Aufnahmen pro Oberfläche in assets/audio/schritte.wav.
const STEP_SURFACE = { stone: 0, dirt: 1, grass: 2, leaves: 3, gravel: 4, wet: 5 };
const STEP_SLOT = .14;

// Ebenen: Aufnahme, Pegel, Verzögerung in Sekunden, Tonhöhenfaktor.
export const SKILL_SOUNDS = {
  v_hieb: [['whoosh', .42], ['slash', .42, .11]],
  v_stein: [['gravel', .48], ['hit', .34, .18, 1.4]],
  v_verschnaufen: [['wind', .34, 0, 1.6], ['holy', .17, .16, .6]],
  v_wirbel: [['whoosh', .44, 0, .8], ['whoosh', .34, .2, 1.1]],
  v_mut: [['power', .42], ['bell', .22, .25, .75]],
  k_spott: [['horn', .48, 0, .92], ['metal', .31, .12]],
  k_bollwerk: [['metal', .42, 0, .65], ['power', .32, .12, .8]],
  k_schrei: [['horn', .6], ['horn', .3, .18, 1.5]],
  f_rausch: [['power', .42, 0, 1.25], ['horn', .2, .14, 1.5]],
  f_atem: [['wind', .34, 0, 1.3], ['holy', .2, .14, .8]],
  f_konter: [['metal', .36, 0, .8], ['power', .34, .08, .8]],
  m_klarheit: [['magic', .34], ['bell', .24, .14, 1.3]],
  m_siphon: [['magic', .34, 0, .8], ['holy', .22, .14, 1.2]],
  w_kraeuter: [['leaves', .4], ['holy', .2, .14, 1.2]],
  m_manaschild: [['magic', .38, 0, .79], ['bell', .22, .23, 1.5]],
  w_salto: [['whoosh', .4, 0, .95], ['leaves', .45, .32]],
  w_adlerauge: [['bird', .27, 0, .57], ['bell', .2, .21, 1.6]],
  p_heilung: [['holy', .37], ['bell', .2, .18, 1.5]],
  p_segen: [['bell', .26], ['bell', .23, .14, 1.25], ['holy', .29, .28, .75]],
  p_heilkreis: [['wind', .26], ['holy', .28, .1], ['holy', .21, .37, 1.5]],
  p_wiederbeleben: [['power', .32, 0, .85], ['rare', .28, .29], ['holy', .31, .64]],
};

// Alle 15 Wege: jede Fertigkeit klingt anders. Zeiten passen zur Bewegung (Treffer bei d.at in shared/data/paths.js).
const roll = (n, step, from, f) => Array.from({ length: n }, (_, k) => f(from + k * step, k));
export const KIT_SOUNDS = {
  himmelsfaust1: [['whoosh', .3, .08, 1.6], ['punch', .6, .15, .95], ['whoosh', .3, .23, 1.3], ['punch', .7, .3, .72]],
  himmelsfaust2: [['whoosh', .35, .18, .7], ['punch', .7, .33, .7], ['flame', .6, .33, 1.2], ['whoosh', .3, .42, 1.7]],
  himmelsfaust3: [['power', .4, 0, .6], ['flame', .3, .2, .6], ['power', .5, .68, 1.2], ['flame', .5, .7, 1]],
  himmelsfaust4: [['power', .5, 0, .5], ['thunder', .25, .2, .5], ['whoosh', .5, .5, .5], ['punch', .9, .62, .45], ['boom', .8, .63, .7]],
  himmelsfaust5: [['whoosh', .4, .05, .8], ['ice', .6, .43, .6], ['whoosh', .5, .6, .5], ['punch', .8, .76, .5], ['boom', .9, .77, .6]],
  beben1: [['whoosh', .3, .2, .6], ['punch', .5, .36, .5], ['quake', .7, .36, .9], ['gravel', .5, .4, .7]],
  beben2: [['gravel', .5, .12, .9], ['whoosh', .35, .3, .7], ...roll(6, .05, .34, (t, k) => ['gravel', .4, t, .9 - k * .06])],
  beben3: [['wind', .4, 0, .5], ['gravel', .4, .1, 1.3], ['heavy', .6, .38, .6], ['quake', .5, .39, 1.2]],
  beben4: roll(3, .6, .26, (t, k) => ['quake', .55 + k * .15, t, 1.15 - k * .18]).concat(roll(3, .6, .27, (t) => ['heavy', .4, t, .55])),
  beben5: [['whoosh', .4, .08, .6], ['wind', .4, .3, .5], ['boom', 1, .8, .5], ['quake', .9, .82, .6], ['gravel', .6, .95, .5]],
  sturm1: [['wind', .5, 0, 1.8], ['whoosh', .5, .05, 1.8], ['punch', .5, .28, 1.3], ['thunder', .3, .29, 1.9]],
  sturm2: [['wind', .45, .1, 1.5], ['whoosh', .4, .2, 1.4], ['whoosh', .4, .36, 1.6], ['whoosh', .35, .52, 1.8]],
  sturm3: roll(7, .075, .07, (t, k) => ['whoosh', .25, t, 1.7 + k * .08]).concat([['thunder', .45, .7, 1.6], ['power', .4, .7, 1.5]]),
  sturm4: roll(7, .12, .17, (t, k) => ['punch', .42, t, 1.25 + (k % 3) * .12]).concat([['wind', .3, .1, 1.7], ['punch', .8, 1.01, .7], ['thunder', .4, 1.02, 1.5]]),
  sturm5: [['wind', .6, 0, .8], ['thunder', .5, .3, 1.3], ['thunder', .4, .7, 1.7], ['power', .6, 1.3, 1.4]],
  waechter1: [['whoosh', .3, .1, .8], ['metal', .7, .2, .8], ['heavy', .4, .21, .9]],
  waechter2: [['whoosh', .5, .12, .8], ['metal', .35, .24, 1.6], ['wind', .3, .28, 1.4]],
  waechter3: [['metal', .35, .12, .6], ['power', .3, .3, .7], ['metal', .5, .5, 1.6], ['slash', .3, .52, 1.8]],
  waechter4: [['whoosh', .4, .05, .8], ['metal', .6, .34, .55], ['wind', .5, .36, .6], ['horn', .25, .34, .6]],
  waechter5: [['whoosh', .4, .08, .6], ['horn', .4, .15, .5], ['metal', .7, .72, .4], ['boom', .9, .72, .6]],
  henker1: [['whoosh', .5, .22, .55], ['slash', .5, .32, .6], ['metal', .5, .33, 1.4]],
  henker2: [['slash', .5, .2, 1.3], ['slash', .4, .3, .9], ['wet', .5, .24, .9]],
  henker3: [['whoosh', .4, .06, .7], ['wind', .3, .1, .6], ['slash', .5, .42, .55], ['quake', .5, .43, 1.1]],
  henker4: [['bell', .3, 0, .4], ['whoosh', .3, .4, .5], ['slash', .8, .48, .7], ['wet', .7, .63, .6], ['heavy', .6, .63, .6]],
  henker5: [['power', .5, 0, .5], ['metal', .4, .2, .4], ['whoosh', .7, .6, .4], ['slash', .8, .72, .4], ['boom', 1, .73, .55]],
  klingentanz1: [['whoosh', .4, .1, 1.1], ['slash', .5, .2, 1.2]],
  klingentanz2: [['wind', .5, 0, 1.2], ['whoosh', .4, .3, .7], ['slash', .5, .36, .95], ['slash', .35, .46, 1.3]],
  klingentanz3: [['whoosh', .5, .18, 1.2], ...roll(7, .13, .25, (t, k) => ['whoosh', .24, t, 1.7 - Math.abs(k - 3) * .1]), ['metal', .5, 1.18, 1.5]],
  klingentanz4: roll(9, .3, .12, (t, k) => ['whoosh', .32, t, 1 + (k % 3) * .12]).concat(roll(4, .66, .3, (t) => ['slash', .28, t, 1.3])),
  klingentanz5: [['wind', .7, .1, .6], ['wind', .6, .9, .7], ...roll(6, .3, .3, (t, k) => ['slash', .3, t, 1 + k * .08]), ['heavy', .7, 2.05, .6]],
  kampf1: [['whoosh', .35, .1, 1], ['slash', .4, .2, 1.1], ['bell', .35, .3, 1.4]],
  kampf2: [['whoosh', .35, .15, 1.2], ['holy', .3, .2, 1.4], ['bell', .22, .4, 1.8]],
  kampf3: [['holy', .3, 0, .8], ['bell', .4, .55, .9], ['holy', .45, .56, 1.3]],
  kampf4: [['whoosh', .5, .3, .5], ['bell', .6, .44, .5], ['heavy', .6, .44, .6], ['holy', .35, .46, 1]],
  kampf5: [['holy', .5, 0, .8], ['wind', .3, .2, 1], ['bell', .4, .45, .8], ['holy', .5, .6, 1.4]],
  // Zauber, Pfeile und Heilung. Einschläge von Geschossen spielt magicfx.js beim Treffer.
  feuer1: [['flame', .5, .1, 1.1], ['whoosh', .35, .12, .7]],
  feuer2: [['flame', .5, .08, .6], ...roll(5, .26, .3, (t, k) => ['flame', .4, t, .75 + (k % 3) * .1]), ['wind', .3, .1, .7]],
  feuer3: [['whoosh', .4, .1, .6], ...roll(5, .05, .16, (t, k) => ['flame', .22, t, 1 + k * .12]), ['boom', .5, .4, 1.2], ['flame', .6, .41, .7]],
  feuer4: [['metal', .2, .24, 2.4], ['punch', .25, .26, 2.2], ['flame', .4, .27, 1.5]],
  feuer5: [['whoosh', .6, .15, .4], ['flame', .5, .3, .5], ['boom', 1, .7, .6], ['flame', .8, .74, .5], ['flame', .5, 1.1, .7]],
  frost1: [['whoosh', .4, .1, 1.5], ['ice', .35, .12, 1.4]],
  frost2: [['heavy', .5, .27, .9], ['ice', .6, .28, .6], ...roll(4, .07, .32, (t, k) => ['ice', .32, t, 1.1 + k * .15])],
  frost3: [['wind', .6, .15, .6], ['wind', .5, 1.1, .75], ['wind', .4, 2.2, .65], ['ice', .3, .4, 1.6]],
  frost4: [['whoosh', .4, .12, .8], ...roll(8, .03, .24, (t, k) => ['ice', .3, t, 1.7 - k * .1]), ['ice', .4, .78, .7]],
  frost5: [['wind', .5, 0, .5], ['gravel', .3, .4, .6], ['ice', .9, .7, .4], ['quake', .7, .71, .8], ['ice', .8, 2.15, .8], ['boom', .5, 2.16, 1.4]],
  toten1: [['wet', .35, .08, .7], ['wind', .4, .1, 1.5], ['drop', .3, .3, .6]],
  toten2: [['horn', .22, .05, .45], ['wind', .45, .2, .8], ['hit', .4, .34, .6]],
  toten3: [...roll(5, .05, .04, (t, k) => ['gravel', .3, t, 1.7 + k * .1]), ['metal', .3, .3, .6], ['power', .25, .32, .6]],
  toten4: [['horn', .28, .05, .5], ['wind', .55, .15, .6], ...roll(6, .4, .42, (t, k) => ['heavy', .22, t, .5 + k * .04]), ...roll(6, .4, .5, (t, k) => ['wet', .22, t, .6 + k * .07])],
  toten4g: [['holy', .5, .1, .9], ['bell', .35, .2, 1.1], ['wind', .35, .15, 1.4], ['drop', .35, .38, 1.3]],
  toten5: [['bell', .6, .1, .35], ['horn', .4, .2, .4], ['quake', .8, .8, .5], ...roll(6, .48, .82, (t, k) => ['gravel', .45, t, .7 + (k % 2) * .25]), ['holy', .4, 1.2, .45]],
  scharf1: [['string', .6, .08, .85], ['whoosh', .35, .1, 1.6]],
  scharf2: [['string', .3, .1, .5], ['string', .6, .37, .7], ['whoosh', .5, .38, .8], ['wind', .4, .4, 1.8]],
  scharf3: [['bird', .4, .2, .7], ['bird', .3, .42, .85], ['wind', .3, .32, 1.6]],
  scharf4: [['string', .8, .08, .55], ['thunder', .3, .09, 2], ['whoosh', .6, .1, 1.2]],
  scharf5: [['string', .6, .37, .6], ...roll(6, .03, .16, (t, k) => ['bell', .1, t, 1.6 + k * .14]), ['whoosh', .5, .42, .6], ['holy', .4, .64, .7]],
  baer1: [['string', .45, .18, 1.1], ['whoosh', .3, .22, 1.4], ['horn', .2, .3, 1.6]],
  baer2: [['horn', .5, .1, .7], ['horn', .3, .32, .55], ['quake', .4, .36, 1.2]],
  baer3: [['wet', .35, .08, 1.2], ['string', .4, .28, .9], ['holy', .3, .54, 1.4], ['bell', .2, .58, 1.3]],
  baer4: [['string', .55, .28, .75], ['whoosh', .4, .3, .9], ['slash', .4, .42, .8]],
  baer5: [['string', .5, .24, .6], ['horn', .6, .3, .5], ['wind', .5, .4, .7], ['boom', .9, .98, .6], ['quake', .8, 1, .6]],
  pfeilsturm1: [...roll(4, .018, .24, (t, k) => ['string', .32, t, .95 + k * .12]), ['wind', .4, .26, 1.5]],
  pfeilsturm2: [...roll(3, .12, .18, (t, k) => ['string', .35, t, .8 + k * .1]), ...roll(7, .22, .5, (t, k) => ['hit', .14, t, 1.5 + (k % 3) * .2])],
  pfeilsturm3: [['wind', .5, 0, 1.5], ['bird', .25, .3, 1.4], ['wind', .35, .4, 1.1]],
  pfeilsturm4: [['whoosh', .5, .08, 1], ...roll(6, .03, .24, (t, k) => ['string', .26, t, 1 + k * .08]), ['wind', .4, .28, 1.2]],
  pfeilsturm5: [...roll(5, .03, .37, (t, k) => ['string', .4, t, .6 + k * .08]), ['wind', .4, .4, .6], ...roll(10, .16, .7, (t, k) => ['hit', .2, t, 1.2 + (k % 4) * .15])],
  richter1: [['holy', .3, .06, 1.2], ['bell', .4, .12, 1.1]],
  richter2: [['whoosh', .5, .24, 1.1], ['holy', .4, .3, 1.6], ['metal', .3, .31, 1.9]],
  richter3: [...roll(6, .045, .3, (t, k) => ['metal', .24, t, 1.2 + k * .08]), ['heavy', .35, .44, 1.2], ['holy', .45, .45, .8], ['bell', .3, .46, .75]],
  richter4: [['holy', .35, .08, .7], ['whoosh', .6, .26, .4]],
  richter5: [['holy', .6, .05, .5], ['horn', .3, .1, .9], ['whoosh', .6, .5, .4], ['metal', .7, .7, .4]],
  quell1: [['drop', .4, .08, 1.2], ['wet', .3, .1, 1.7], ['holy', .2, .22, 1.7]],
  quell2: [['wet', .4, .2, .5], ['wind', .3, .3, 1.1], ['holy', .25, .42, 1.2]],
  quell3: [['drop', .4, .2, .6], ['holy', .5, .43, .9], ['drop', .3, .45, 1.6], ['bell', .2, .5, 1.5]],
  quell4: [['drop', .35, .1, .9], ['drop', .35, .22, 1.2], ['drop', .35, .34, 1.5], ['wet', .5, .45, .6], ['holy', .25, .55, 1.4]],
  quell5: [['leaves', .5, .1, .8], ['holy', .6, .3, .65], ['wind', .3, .3, 1.2], ['bell', .3, .5, 1.2], ['bird', .2, .9, 1.1], ['holy', .4, 1.1, 1.3]],
};

// Formen, die eine Fertigkeit ganz verändern
const FORM_SOUNDS = {
  meteor: [['whoosh', .5, .05, .35], ['flame', .6, .1, .45], ['boom', .5, .6, .5], ['quake', .8, .61, .7], ['gravel', .6, .7, .6]],
  schnell: [['string', .34, .08, 1.2], ['string', .34, .23, 1.3], ['string', .38, .38, 1.4]],
};
// Beim Ausholen mit Zauberzeit; delay und Länge richten sich nach ms (0…1 = Anteil der Zauberzeit)
export const CHARGE_SOUNDS = {
  feuer1: [['flame', .25, 0, 1.5], ['flame', .3, .5, 1.2]],
  feuer3: [['quake', .3, 0, .5], ['flame', .35, .3, .5], ['flame', .4, .65, .6]],
  feuer5: [['power', .5, 0, .45], ['flame', .4, .3, .5], ['flame', .45, .55, .65], ['holy', .3, .7, .6]],
  frost1: [['ice', .22, 0, 1.8], ['ice', .26, .45, 1.5]],
  scharf1: [['string', .2, 0, .45], ['metal', .12, .6, 2]],
  scharf4: [['string', .3, 0, .35], ['metal', .14, .3, 1.8], ['metal', .16, .6, 2], ['metal', .18, .85, 2.3]],
  richter1: [['bell', .2, 0, 1.7], ['holy', .2, .3, 1.5]],
};

// Die Standardwerte erhalten die bisherige Abmischung. Auch die leisen
// Schritte und die Hintergrundspur lassen sich unabhängig lauter stellen.
const DEFAULT_LEVELS = { master: 50, music: 40, ambience: 40, effects: 80, skills: 80, steps: 35, ui: 70 };
const UI_SOUNDS = new Set(['rare', 'jackpot', 'levelup', 'coin', 'pickup', 'drop', 'potion', 'open',
  'click', 'equip', 'quest', 'whisper', 'error', 'target', 'chest', 'victory']);

export class Sound {
  constructor() {
    this.ctx = null;
    this.levels = { ...DEFAULT_LEVELS };
    this.muted = false;
    this.musicOn = localStorage.getItem('wh-music') !== '0';
    try {
      const saved = JSON.parse(localStorage.getItem('wh-audio'));
      this.muted = saved?.muted === true;
      for (const key of Object.keys(DEFAULT_LEVELS)) {
        const v = saved?.[key];
        if (Number.isInteger(v) && v >= 0 && v <= 100) this.levels[key] = v;
      }
    } catch { /* Beschädigte Einstellungen ignorieren. */ }
    this.theme = 'start';   // Anmeldebildschirm
    this.boss = null;
    this.last = {};
  }
  gainFor(key) {
    if (key === 'master') return this.muted ? 0 : this.levels.master / 100;
    const background = key === 'music' || key === 'ambience';
    if (background && !this.musicOn) return 0;
    return (key === 'music' ? .6 : background ? .16 : 1) * this.levels[key] / DEFAULT_LEVELS[key];
  }
  applyMix() {
    this.player?.setOff(!this.musicOn);
    if (this.ctx) {
      for (const [key, node] of Object.entries(this.channels)) {
        node.gain.setTargetAtTime(this.gainFor(key), this.ctx.currentTime, .012);
      }
    }
    try {
      localStorage.setItem('wh-audio', JSON.stringify({ ...this.levels, muted: this.muted }));
      localStorage.setItem('wh-music', this.musicOn ? '1' : '0');
    } catch { /* Ohne Speicherplatz gilt die Änderung für diese Sitzung. */ }
  }
  setLevel(key, value) {
    if (!Object.hasOwn(DEFAULT_LEVELS, key) || !Number.isFinite(value)) return;
    this.levels[key] = Math.max(0, Math.min(100, Math.round(value)));
    if (key === 'music' || key === 'ambience') this.musicOn = true;
    this.applyMix();
  }
  setMuted(muted) {
    this.muted = muted;
    this.applyMix();
  }
  resetMix() {
    this.levels = { ...DEFAULT_LEVELS };
    this.musicOn = true;
    this.setMuted(false);
  }
  preview(key) {
    this.unlock();
    if (!this.ctx || this.muted || !this.gainFor(key)) return;
    const out = this.channels[key];
    if (key === 'steps') return this.stepLoad.then(() => this.footstep(null, 'town', TOWN.x, TOWN.z));
    if (key === 'skills') return this.skill('v_hieb', .9);
    if (key === 'effects') return this.play('punch', .8);
    if (key === 'ui') return this.play('pickup');
    if (key === 'ambience') return this.buf('bird', .26, 0, 1, out);
    this.tone(523, .35, 'triangle', .17, 1, 0, out);
    this.tone(784, .45, 'triangle', .13, 1, .14, out);
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.channels = {};
      for (const key of Object.keys(DEFAULT_LEVELS)) {
        const node = this.channels[key] = this.ctx.createGain();
        node.gain.value = this.gainFor(key);
      }
      for (const [key, node] of Object.entries(this.channels)) {
        node.connect(key === 'master' ? this.ctx.destination : this.channels.master);
      }
      if (this.theme) this.startMusic();
      this.sfx = makeSfx(this.ctx);
      this.stepLoad = this.loadFootsteps();
    } catch { this.ctx = null; }
  }
  // fertig berechneten Klang abspielen, leicht verstimmt, damit Wiederholungen nicht gleich klingen
  buf(name, vol = 1, delay = 0, rate = 1, dest = this.channels.effects) {
    const b = this.sfx && this.sfx[name];
    if (!b) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
    g.gain.value = vol;
    s.connect(g); g.connect(dest);
    s.start(c.currentTime + delay);
  }
  tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0, dest = this.channels.effects) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.3, freq = 1200, delay = 0, q = 1, dest = this.channels.effects) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource();
    s.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t);
  }
  play(name, v = 1) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 45) return;
    this.last[name] = now;
    const out = UI_SOUNDS.has(name) ? this.channels.ui : this.channels.effects;
    const T = (freq, dur, type, vol, slide, delay) => this.tone(freq, dur, type, vol, slide, delay, out);
    const B = (sound, vol, delay, rate) => this.buf(sound, vol, delay, rate, out);
    switch (name) {
      case 'swing': B('whoosh', 0.45 * v); break;
      case 'hit': B('hit', 0.9 * v); break;
      case 'slash': B('slash', 0.85 * v); break;
      case 'punch': B('punch', 1.0 * v); break;
      case 'crit': B('crit', 1.0 * v); break;
      case 'heavy': B('heavy', 1.0 * v); break;
      case 'quake': B('boom', 1.0 * v); break;
      case 'magic': B('magic', 0.7 * v); break;
      case 'holy': B('holy', 0.7 * v); break;
      case 'power': B('power', 0.8 * v); break;
      case 'hurt': B('hurt', 0.7 * v); break;
      case 'rare': B('rare', 0.75 * v); break;
      case 'jackpot': B('jackpot', 0.9 * v); break;
      case 'miss': this.noise(0.1, 0.15 * v, 4000); break;
      case 'bow': B('string', .76 * v, .12); break;
      case 'cast': T(660, 0.18, 'sine', 0.12 * v, 1.6); break;
      case 'spell': T(523, 0.12, 'sine', 0.15 * v); T(784, 0.18, 'sine', 0.14 * v, 1, 0.07); T(1046, 0.25, 'sine', 0.12 * v, 1, 0.14); break;
      case 'skill': B('whoosh', 0.7 * v, 0, 0.8); break;
      case 'die': T(400, 0.25, 'triangle', 0.18, 0.4); T(300, 0.12, 'sine', 0.12, 1, 0.08); break;
      case 'bossdie': for (let k = 0; k < 4; k++) this.noise(0.4, 0.4, 300 + k * 200, k * 0.12); T(110, 1.2, 'sawtooth', 0.2, 0.4); break;
      case 'death': T(392, 0.4, 'triangle', 0.2); T(330, 0.4, 'triangle', 0.2, 1, 0.3); T(262, 0.8, 'triangle', 0.2, 1, 0.6); break;
      case 'levelup': [523, 659, 784, 1046, 1318].forEach((f, i) => T(f, 0.35, 'triangle', 0.18, 1, i * 0.08)); break;
      case 'coin': T(988, 0.08, 'square', 0.08); T(1319, 0.25, 'square', 0.08, 1, 0.07); break;
      case 'pickup': T(660, 0.08, 'triangle', 0.15); T(990, 0.12, 'triangle', 0.15, 1, 0.06); break;
      case 'drop': T(1200, 0.06, 'sine', 0.1 * v); T(1600, 0.1, 'sine', 0.08 * v, 1, 0.05); break;
      case 'potion': T(400, 0.25, 'sine', 0.15, 2.2); break;
      case 'teleport': T(300, 0.6, 'sine', 0.18, 4); T(450, 0.6, 'triangle', 0.1, 3, 0.1); break;
      case 'open': case 'click': T(880, 0.05, 'triangle', 0.1 * v); break;
      case 'equip': this.noise(0.12, 0.2, 2000, 0, 1, out); T(700, 0.1, 'square', 0.06); break;
      case 'ready': [1175, 1568].forEach((f, i) => T(f, 0.16, 'triangle', 0.16 * v, 1, i * 0.07)); break;
      case 'quest': [784, 988, 1175].forEach((f, i) => T(f, 0.25, 'triangle', 0.14, 1, i * 0.1)); break;
      case 'whisper': T(1046, 0.12, 'sine', 0.12); T(1318, 0.16, 'sine', 0.1, 1, 0.1); break;
      case 'error': T(200, 0.12, 'square', 0.08); break;
      case 'target': T(1500, 0.04, 'sine', 0.06 * v); break;
      case 'warn': T(880, 0.12, 'square', 0.08); T(880, 0.12, 'square', 0.08, 1, 0.18); break;
      case 'boom': B('boom', 1.0); break;
      case 'roar': T(110, 0.7, 'sawtooth', 0.15, 0.6); this.noise(0.6, 0.25, 400); break;
      case 'chest': [523, 659, 784, 1046].forEach((f, i) => T(f, 0.3, 'square', 0.07, 1, i * 0.07)); break;
      case 'victory': [523, 523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => T(f, 0.3, 'square', 0.08, 1, [0, 0.12, 0.24, 0.36, 0.6, 0.84, 0.96, 1.08][i])); break;
    }
  }

  main(def, gain) {
    if (!this.ctx || gain <= 0 || document.hidden) return;
    const set = FORM_SOUNDS[def.look] || KIT_SOUNDS[def.id] || [['whoosh', .4]];
    const v = 0.94 + Math.random() * 0.12;   // leichte Schwankung, damit Wiederholungen nicht maschinell klingen
    for (const [sound, level, delay = 0, rate = 1] of set) this.buf(sound, level * gain, delay, rate * v, this.channels.skills);
  }
  charge(def, ms, gain) {
    if (!this.ctx || gain <= 0 || document.hidden) return;
    for (const [sound, level, part, rate] of CHARGE_SOUNDS[def.id] || []) this.buf(sound, level * gain, part * ms / 1000, rate, this.channels.skills);
  }
  skill(id, gain) {
    if (!this.ctx || gain <= 0 || document.hidden) return;
    if (!SKILL_SOUNDS[id]) return this.buf('whoosh', .7 * gain, 0, .8, this.channels.skills);
    for (const [sound, level, delay, rate] of SKILL_SOUNDS[id]) this.buf(sound, level * gain, delay, rate, this.channels.skills);
  }
  async loadFootsteps() {
    try {
      const res = await fetch(new URL('../assets/audio/schritte.wav', import.meta.url).href);
      if (!res.ok) return;
      this.steps = await this.ctx.decodeAudioData(await res.arrayBuffer());
    } catch { /* Bei fehlender Aufnahme bleiben Musik und Effekte verfügbar. */ }
  }
  footstep(mount, zone, x, z) {
    const c = this.ctx;
    if (!this.steps || c.state !== 'running' || document.hidden) return;
    if (c.currentTime - this.lastStep < .14) return;
    this.lastStep = c.currentTime;
    const path = distToPaths(x, z);
    const paved = pavedAt(x, z, path);
    const surface = paved || zone === 'cave' || zone === 'crypt' ? 'stone' : path < 2.2 ? 'dirt'
      : zone === 'moor' ? 'wet' : zone === 'forest' || zone === 'autumn' ? 'leaves' : zone === 'coast' ? 'dirt' : zone === 'hills' || zone === 'frost' ? 'gravel' : 'grass';
    // Nie dieselbe Aufnahme zweimal direkt hintereinander.
    this.stepIndex = ((this.stepIndex ?? 0) + 1 + Math.floor(Math.random() * 3)) % 4;
    const slot = STEP_SURFACE[surface] * 4 + this.stepIndex;
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = this.steps;
    source.playbackRate.value = (mount ? .84 : 1) * (.97 + Math.random() * .06);
    gain.gain.value = (mount ? .074 : .055) * (.92 + Math.random() * .16);
    source.connect(gain);
    gain.connect(this.channels.steps);
    source.start(c.currentTime, slot * STEP_SLOT, STEP_SLOT);
  }
  ambience(step) {
    // Kurze Rufe mit Pausen, unabhängig von der Melodie.
    const play = (name, gain, delay, rate) => this.buf(name, gain, delay, rate, this.channels.ambience);
    if (step % 16 === 0) play('wind', .27, 0, this.theme === 'moor' ? .26 : .4);
    // Wetter und Nacht (setzt render/ambient.js): Regen prasselt, Sturm pfeift, nachts zirpen Grillen statt Vögel
    const sky = !['cave', 'crypt', 'temple', 'ice'].includes(this.theme);
    if (sky && this.weather === 'regen' && step % 2 === 0) { play('wet', .16, Math.random() * .2, .8 + Math.random() * .4); if (step % 6 === 0) play('drop', .1, .1, 1.3); }
    if (sky && (this.weather === 'wind' || this.weather === 'schnee') && step % 8 === 4) play('wind', .4, 0, .55 + Math.random() * .2);
    if (sky && this.night && step % 6 === 1) for (let i = 0; i < 3; i++) play('bird', .05, i * .07, 2.6 + Math.random() * .3);
    // Brandung rollt an der Küste an und zieht sich zurück, im Gebirge heult der Wind
    if (this.theme === 'coast' && step % 14 === 0) { play('wind', .34, 0, 1.5); play('wet', .13, .9, .42); }
    if (this.theme === 'frost' && step % 10 === 4) play('wind', .3, 0, .5 + Math.random() * .25);
    if (step % 24 !== 3) return;
    if (sky && this.night && this.theme !== 'town') return;   // nachts keine Vogelrufe
    const r = .9 + Math.random() * .24;
    switch (this.theme) {
      case 'town': play('bell', .24, 0, .68); play('bell', .14, .65, 1.02); break;
      case 'meadow': play('bird', .21, 0, r); play('bird', .16, .24, 1.2 * r); break;
      case 'forest': play('bird', .21, 0, .6 * r); play('bird', .18, .35, .48 * r); play('leaves', .36, 1.4, .45); break;
      case 'hills': play('wind', .48, .1, .7); play('bird', .16, .54, .4 * r); break;
      case 'moor': for (let i = 0; i < 5; i++) play('bird', .1, i * .11, 1.62 * r); play('wet', .25, 1.3, .55); break;
      case 'autumn': play('leaves', .4, 0, .6 * r); play('bird', .15, .8, .8 * r); break;
      case 'coast': for (let i = 0; i < 3; i++) play('bird', .13, i * .34, (.52 - i * .05) * r); break;
      case 'frost': play('ice', .1, .2, 1.5 * r); break;
      case 'cave': play('drop', .34, 0, r); play('drop', .16, .31, r); play('drop', .2, .88, .75 * r); break;
      case 'crypt': play('horn', .18, 0, .42); play('metal', .15, 1, .45); break;
    }
  }
  music(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    if (this.ctx) this.startMusic();
  }
  toggleMusic() {
    this.musicOn = !this.musicOn;
    this.applyMix();
    return this.musicOn;
  }
  // Bosskampf: eigenes Stück, danach kehrt die Musik des Gebiets zurück
  bossMusic(id) {
    if (id === this.boss) return;
    this.boss = id;
    this.startMusic(id ? 0.5 : 3);
  }
  startMusic(fade = 2.5) {
    if (!this.ctx) return;
    this.player ||= new Music(this.ctx, this.channels.music);
    this.player.setOff(!this.musicOn);
    const own = 'boss_' + this.boss;
    const day = ['meadow', 'forest', 'hills', 'town', 'autumn', 'coast', 'frost'].includes(this.theme);
    this.player.play(this.boss ? (MUSIK[own] ? own : 'boss') : this.night && day ? 'night' : this.theme, fade);
    if (!this.ambTimer) {
      let step = 0;
      this.ambTimer = setInterval(() => { step++; if (this.musicOn && !document.hidden) this.ambience(step); }, 320);
    }
  }
}

// ------------------------------------------------------------------ Klangbausteine (einmal berechnet)
// Geschichtete Einschläge: Knack (Anschlag), Rauschen (Körper), tiefer Wumms (Gewicht), Nachklang.
function makeSfx(ctx) {
  const sr = ctx.sampleRate;
  const mk = (dur, fn) => {
    const n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    fn(d, n);
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (peak > 0) for (let i = 0; i < n; i++) d[i] *= 0.9 / peak;
    return b;
  };
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const env = (t, a, dcy) => (t < a ? t / a : Math.exp(-(t - a) / dcy));
  // Rauschen durch Tiefpass mit wanderndem Grenzwert (f0 -> f1)
  const noiseLP = (d, n, gain, f0, f1, a, dcy, off = 0) => {
    let y = 0;
    for (let i = 0; i < n - off; i++) {
      const t = i / sr, f = f0 * Math.pow(f1 / f0, Math.min(1, t / (dcy * 3)));
      const k = 1 - Math.exp(-2 * Math.PI * f / sr);
      y += (rnd() - y) * k;
      d[i + off] += y * gain * env(t, a, dcy);
    }
  };
  // Rauschen durch Hochpass (zischend)
  const noiseHP = (d, n, gain, f, a, dcy, off = 0) => {
    let lp = 0; const k = 1 - Math.exp(-2 * Math.PI * f / sr);
    for (let i = 0; i < n - off; i++) { const x = rnd(); lp += (x - lp) * k; d[i + off] += (x - lp) * gain * env(i / sr, a, dcy); }
  };
  // Sinus mit fallender Tonhöhe (Wumms)
  const thump = (d, n, gain, f0, f1, dcy, off = 0) => {
    let ph = 0;
    for (let i = 0; i < n - off; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / (dcy * 0.5)); ph += 2 * Math.PI * f / sr; d[i + off] += Math.sin(ph) * gain * env(t, 0.002, dcy); }
  };
  // Metallklang: unharmonische Teiltöne
  const ring = (d, n, gain, base, dcy, off = 0) => {
    const parts = [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]];
    for (let i = 0; i < n - off; i++) { const t = i / sr; let v = 0; for (const [m, a] of parts) v += Math.sin(2 * Math.PI * base * m * t) * a * Math.exp(-t / (dcy / m * 1.5)); d[i + off] += v * gain * env(t, 0.001, dcy); }
  };
  // Luftzug: Bandpass-Rauschen, das hochzieht
  const whoosh = (d, n, gain, f0, f1, dur) => {
    let lo = 0, bp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, u = Math.min(1, t / dur), f = f0 * Math.pow(f1 / f0, u), q = 0.5;
      const F = 2 * Math.sin(Math.PI * f / sr);
      const x = rnd(); const hp = x - lo - q * bp; bp += F * hp; lo += F * bp;
      d[i] += bp * gain * Math.sin(Math.PI * u) ** 1.5;
    }
  };
  const chord = (d, n, gain, freqs, a, dcy, vib = 0) => {
    for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (const f of freqs) v += Math.sin(2 * Math.PI * f * t + vib * Math.sin(2 * Math.PI * 6 * t)); d[i] += v * gain * env(t, a, dcy) / freqs.length; }
  };
  const S = {};
  // Rascheln, Kies und Spritzer für Fertigkeiten und Umgebung.
  for (const [id, f, length] of [['gravel', 2800, .054], ['leaves', 4200, .079], ['wet', 780, .07]]) {
    S[id] = mk(.34, (d, n) => {
      noiseLP(d, n, .7, f, 340, .005, length);
      thump(d, n, .43, 145, 58, .039);
      noiseLP(d, n, .32, f, 560, .012, length, Math.floor(.052 * sr));
      if (id === 'wet') for (let i = 0; i < 4; i++) thump(d, n, .12, 240, 560 + 160 * i, .034, Math.floor(sr * .031 * i));
      if (id === 'leaves' || id === 'gravel') for (let i = 0; i < 9; i++) noiseHP(d, n, .28, f, .001, .009, Math.floor(sr * Math.abs(rnd()) * length * 2));
    });
  }
  S.wind = mk(1.7, (d, n) => whoosh(d, n, 1, 520, 1130, 1.7));
  S.bird = mk(.23, (d, n) => thump(d, n, 1, 1380, 2570, .058));
  S.drop = mk(.42, (d, n) => thump(d, n, 1, 450, 1280, .07));
  S.bell = mk(1.65, (d, n) => ring(d, n, .5, 784, .46));
  S.metal = mk(.62, (d, n) => { ring(d, n, .45, 349, .18); noiseHP(d, n, .8, 1400, .001, .035); thump(d, n, .7, 180, 98, .12); });
  S.string = mk(.44, (d, n) => { thump(d, n, .62, 412, 174, .058); noiseHP(d, n, .55, 1340, .002, .018); whoosh(d, n, .32, 2900, 590, .34); });
  S.flame = mk(.87, (d, n) => { noiseLP(d, n, .85, 3200, 190, .07, .19); whoosh(d, n, .68, 210, 920, .38); });
  S.ice = mk(.83, (d, n) => { noiseHP(d, n, .48, 4600, .005, .081); for (let i = 0; i < 5; i++) ring(d, n, .14, 850 + 310 * i, .16, Math.floor(.037 * sr * i)); });
  S.horn = mk(.96, (d, n) => chord(d, n, .8, [146, 219, 292, 438, 584], .1, .22, .31));
  S.thunder = mk(.84, (d, n) => { noiseLP(d, n, 1, 4700, 75, .002, .136); noiseHP(d, n, .67, 1440, .001, .02, Math.floor(.056 * sr)); thump(d, n, .87, 124, 32, .19); });
  S.hit = mk(0.28, (d, n) => { noiseHP(d, n, 0.6, 2500, 0.001, 0.008); noiseLP(d, n, 0.9, 3000, 400, 0.002, 0.05); thump(d, n, 0.9, 160, 55, 0.09); });
  S.slash = mk(0.45, (d, n) => { noiseHP(d, n, 0.8, 3500, 0.001, 0.04); ring(d, n, 0.25, 1650, 0.22); noiseLP(d, n, 0.5, 4000, 900, 0.002, 0.05); thump(d, n, 0.6, 140, 60, 0.07); });
  S.punch = mk(0.32, (d, n) => { noiseHP(d, n, 0.5, 1800, 0.001, 0.006); noiseLP(d, n, 1.0, 1800, 250, 0.002, 0.06); thump(d, n, 1.2, 130, 42, 0.12); });
  S.crit = mk(0.6, (d, n) => { noiseHP(d, n, 0.9, 3000, 0.001, 0.012); noiseLP(d, n, 1.0, 2500, 200, 0.002, 0.09); thump(d, n, 1.3, 120, 38, 0.18); ring(d, n, 0.18, 2200, 0.3); });
  S.heavy = mk(0.8, (d, n) => { noiseHP(d, n, 0.7, 2500, 0.001, 0.015); noiseLP(d, n, 1.1, 2000, 120, 0.003, 0.14); thump(d, n, 1.5, 110, 30, 0.28); ring(d, n, 0.12, 900, 0.35); });
  S.boom = mk(1.4, (d, n) => { noiseLP(d, n, 1.2, 1400, 60, 0.004, 0.35); thump(d, n, 1.6, 90, 25, 0.5); noiseHP(d, n, 0.3, 1500, 0.002, 0.03); });
  S.whoosh = mk(0.32, (d, n) => whoosh(d, n, 1, 500, 3200, 0.3));
  S.magic = mk(0.9, (d, n) => { chord(d, n, 0.7, [523, 659, 988, 1318], 0.02, 0.3, 1.2); whoosh(d, n, 0.5, 1200, 5000, 0.5); });
  S.holy = mk(1.3, (d, n) => { chord(d, n, 0.8, [784, 988, 1175, 1568], 0.03, 0.5, 0.4); ring(d, n, 0.25, 1568, 0.6); });
  S.power = mk(1.0, (d, n) => { whoosh(d, n, 0.8, 200, 2500, 0.7); thump(d, n, 0.7, 70, 40, 0.4); chord(d, n, 0.35, [196, 294, 392], 0.15, 0.4); });
  // Beute: funkelnder Aufstieg (selten) und große Fanfare mit Glanz (Unikat)
  S.rare = mk(1.0, (d, n) => { for (const [f, t0] of [[880, 0], [1175, 0.08], [1568, 0.16], [2093, 0.24]]) { const off = Math.floor(t0 * sr); for (let i = 0; i < n - off; i++) { const t = i / sr; d[i + off] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.35) * 0.25 + Math.sin(2 * Math.PI * f * 2.01 * t) * Math.exp(-t / 0.15) * 0.08; } } });
  S.jackpot = mk(2.2, (d, n) => { thump(d, n, 0.9, 80, 35, 0.5); for (const [f, t0] of [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36], [1318, 0.5], [1568, 0.62]]) { const off = Math.floor(t0 * sr); for (let i = 0; i < n - off; i++) { const t = i / sr; d[i + off] += (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * f * 1.5 * t)) * Math.exp(-t / 0.7) * 0.18; } } whoosh(d, n, 0.25, 2000, 9000, 1.6); });
  S.hurt = mk(0.3, (d, n) => { noiseLP(d, n, 0.9, 1500, 300, 0.002, 0.06); thump(d, n, 0.9, 200, 80, 0.08); });
  return S;
}
