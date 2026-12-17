// Kleine Klangkulisse aus WebAudio — keine Dateien nötig.
export class Sound {
  constructor() {
    this.ctx = null;
    this.vol = 0.5;
    this.musicOn = localStorage.getItem('wh-music') !== '0';
    this.theme = null;
    this.last = {};
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.vol;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.16 : 0;
      this.musicGain.connect(this.master);
      if (this.theme) this.startMusic();
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0, dest = null) {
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
    o.connect(g); g.connect(dest || this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.3, freq = 1200, delay = 0, q = 1) {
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
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t);
  }
  play(name, v = 1) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 45) return;
    this.last[name] = now;
    const T = (...a) => this.tone(...a);
    switch (name) {
      case 'swing': this.noise(0.12, 0.25 * v, 2500, 0, 0.8); break;
      case 'hit': this.noise(0.08, 0.35 * v, 900); T(180, 0.08, 'square', 0.08 * v, 0.6); break;
      case 'crit': this.noise(0.14, 0.45 * v, 700); T(520, 0.15, 'square', 0.12 * v, 1.5); break;
      case 'hurt': T(220, 0.15, 'sawtooth', 0.12 * v, 0.5); break;
      case 'miss': this.noise(0.1, 0.15 * v, 4000); break;
      case 'bow': T(500, 0.1, 'triangle', 0.15 * v, 0.4); this.noise(0.1, 0.12 * v, 3000); break;
      case 'cast': T(660, 0.18, 'sine', 0.12 * v, 1.6); break;
      case 'spell': T(523, 0.12, 'sine', 0.15 * v); T(784, 0.18, 'sine', 0.14 * v, 1, 0.07); T(1046, 0.25, 'sine', 0.12 * v, 1, 0.14); break;
      case 'skill': this.noise(0.18, 0.35 * v, 1500, 0, 0.7); T(330, 0.2, 'square', 0.08 * v, 1.8); break;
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
      case 'equip': this.noise(0.12, 0.2, 2000); T(700, 0.1, 'square', 0.06); break;
      case 'quest': [784, 988, 1175].forEach((f, i) => T(f, 0.25, 'triangle', 0.14, 1, i * 0.1)); break;
      case 'whisper': T(1046, 0.12, 'sine', 0.12); T(1318, 0.16, 'sine', 0.1, 1, 0.1); break;
      case 'error': T(200, 0.12, 'square', 0.08); break;
      case 'target': T(1500, 0.04, 'sine', 0.06 * v); break;
      case 'warn': T(880, 0.12, 'square', 0.08); T(880, 0.12, 'square', 0.08, 1, 0.18); break;
      case 'boom': this.noise(0.5, 0.5, 200, 0, 0.6); T(80, 0.5, 'sine', 0.3, 0.5); break;
      case 'roar': T(110, 0.7, 'sawtooth', 0.15, 0.6); this.noise(0.6, 0.25, 400); break;
      case 'chest': [523, 659, 784, 1046].forEach((f, i) => T(f, 0.3, 'square', 0.07, 1, i * 0.07)); break;
      case 'victory': [523, 523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => T(f, 0.3, 'square', 0.08, 1, [0, 0.12, 0.24, 0.36, 0.6, 0.84, 0.96, 1.08][i])); break;
    }
  }

  // ---------------------------------------------------------------- Hintergrundmelodie
  music(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    if (this.ctx) this.startMusic();
  }
  toggleMusic() {
    this.musicOn = !this.musicOn;
    localStorage.setItem('wh-music', this.musicOn ? '1' : '0');
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.16 : 0;
    return this.musicOn;
  }
  startMusic() {
    clearInterval(this.mTimer);
    const SC = {
      overworld: { scale: [0, 2, 4, 7, 9, 12, 14, 16], root: 60, bpm: 96, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7], [9, 12, 16], [5, 9, 12], [2, 5, 9], [7, 11, 14]], wave: 'triangle' },
      cave: { scale: [0, 3, 5, 7, 10, 12, 15], root: 55, bpm: 72, chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], wave: 'sine' },
      crypt: { scale: [0, 1, 5, 7, 8, 12, 13], root: 50, bpm: 66, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]], wave: 'sine' },
    }[this.theme] || null;
    if (!SC) return;
    const beat = 60 / SC.bpm / 2;
    let step = 0;
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const melody = [];
    for (let k = 0; k < 64; k++) melody.push(rnd() < 0.62 ? SC.scale[Math.floor(rnd() * SC.scale.length)] : null);
    this.mTimer = setInterval(() => {
      if (!this.ctx || !this.musicOn || document.hidden) { step++; return; }
      const bar = Math.floor(step / 8) % SC.chords.length;
      const ch = SC.chords[bar];
      if (step % 8 === 0) for (const n of ch) this.tone(mtof(SC.root - 12 + n), beat * 7.5, SC.wave, 0.18, 1, 0, this.musicGain);
      if (step % 2 === 0) this.tone(mtof(SC.root - 24 + ch[0]), beat * 1.8, 'sine', 0.22, 1, 0, this.musicGain);
      const m = melody[step % melody.length];
      if (m !== null && step % 1 === 0) this.tone(mtof(SC.root + 12 + m), beat * 1.6, 'triangle', 0.13, 1, 0, this.musicGain);
      step++;
    }, beat * 1000);
  }
}
