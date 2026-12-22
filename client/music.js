// Musikspieler: gestreamte Stücke, nahtlose Schleifen (Nachhall läuft in die nächste Runde hinein) und weiche Übergänge.
import { MUSIK } from './musik.js';

const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const url = (n) => new URL(`../assets/musik/${n}.mp3`, import.meta.url).href;

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.name = null;
    // Vier Stimmen im Wechsel: laufendes Stück, nächste Runde, ausklingendes Stück, Reserve
    this.voices = Array.from({ length: 4 }, () => {
      const el = new Audio();
      el.preload = 'auto';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain);
      gain.connect(out);
      el.src = SILENCE;
      el.play().catch(() => {});   // einmal in der Nutzergeste starten, sonst sperrt iOS spätere Wechsel
      return { el, gain, busy: 0, name: null };
    });
    this.cur = null;
    this.rate = 1;
    setInterval(() => this.tick(), 60);
    document.addEventListener('visibilitychange', () => this.pause(document.hidden || this.off));
  }
  free() { return this.voices.filter((v) => v !== this.cur && v !== this.next).sort((a, b) => a.busy - b.busy)[0]; }
  start(v, name, fade) {
    const t = this.ctx.currentTime, g = v.gain.gain;
    if (v.name !== name) { v.el.src = url(name); v.name = name; }
    v.el.currentTime = 0;
    v.el.playbackRate = this.rate;
    v.busy = performance.now();
    g.cancelScheduledValues(t);
    g.setValueAtTime(fade ? 0.0001 : 1, t);
    if (fade) g.linearRampToValueAtTime(1, t + fade);
    if (!this.off && !document.hidden) v.el.play().catch(() => {});
  }
  stop(v, fade) {
    const t = this.ctx.currentTime, g = v.gain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
    v.busy = performance.now();
    const mark = v.busy;
    setTimeout(() => { if (v.busy === mark) v.el.pause(); }, fade * 1000 + 80);
  }
  play(name, fade = 2.5) {
    if (name === this.name) return;
    this.name = name;
    this.rate = 1;
    for (const v of this.voices) if (v.name && !v.el.paused) this.stop(v, fade);
    this.cur = this.next = null;
    if (!name || !MUSIK[name]) return;
    this.cur = this.free();
    this.start(this.cur, name, Math.min(fade, 1.2));
  }
  // Zweite Boss-Phase: dasselbe Stück treibt etwas schneller
  tempo(r) { this.rate = r; if (this.cur) this.cur.el.playbackRate = r; }
  tick() {
    const v = this.cur;
    if (!v || v.el.paused) return;
    const left = (MUSIK[this.name] - v.el.currentTime) / this.rate;
    if (left < 8 && !this.next) {   // nächste Runde schon einmal laden
      this.next = this.free();
      if (this.next.name !== this.name) { this.next.el.src = url(this.name); this.next.name = this.name; }
      this.next.el.load();
      this.next.busy = performance.now();
    }
    if (left < 0.09 && !this.turning) {
      this.turning = true;
      const name = this.name;
      setTimeout(() => {
        this.turning = false;
        if (this.name !== name || !this.next) return;
        this.cur = this.next; this.next = null;
        this.start(this.cur, name, 0);
      }, Math.max(0, left * 1000));
    }
  }
  pause(p) {
    for (const v of [this.cur]) if (v) { if (p) v.el.pause(); else v.el.play().catch(() => {}); }
  }
  setOff(off) { if (off === this.off) return; this.off = off; this.pause(off || document.hidden); }
}
