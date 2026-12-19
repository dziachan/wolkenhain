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
      this.sfx = makeSfx(this.ctx);
    } catch { this.ctx = null; }
  }
  // fertig berechneten Klang abspielen, leicht verstimmt, damit Wiederholungen nicht gleich klingen
  buf(name, vol = 1, delay = 0, rate = 1) {
    const b = this.sfx && this.sfx[name];
    if (!b) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
    g.gain.value = vol;
    s.connect(g); g.connect(this.master);
    s.start(c.currentTime + delay);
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
      case 'swing': this.buf('whoosh', 0.45 * v); break;
      case 'hit': this.buf('hit', 0.9 * v); break;
      case 'slash': this.buf('slash', 0.85 * v); break;
      case 'punch': this.buf('punch', 1.0 * v); break;
      case 'crit': this.buf('crit', 1.0 * v); break;
      case 'heavy': this.buf('heavy', 1.0 * v); break;
      case 'quake': this.buf('boom', 1.0 * v); break;
      case 'magic': this.buf('magic', 0.7 * v); break;
      case 'holy': this.buf('holy', 0.7 * v); break;
      case 'power': this.buf('power', 0.8 * v); break;
      case 'hurt': this.buf('hurt', 0.7 * v); break;
      case 'rare': this.buf('rare', 0.75 * v); break;
      case 'jackpot': this.buf('jackpot', 0.9 * v); break;
      case 'miss': this.noise(0.1, 0.15 * v, 4000); break;
      case 'bow': T(500, 0.1, 'triangle', 0.15 * v, 0.4); this.noise(0.1, 0.12 * v, 3000); break;
      case 'cast': T(660, 0.18, 'sine', 0.12 * v, 1.6); break;
      case 'spell': T(523, 0.12, 'sine', 0.15 * v); T(784, 0.18, 'sine', 0.14 * v, 1, 0.07); T(1046, 0.25, 'sine', 0.12 * v, 1, 0.14); break;
      case 'skill': this.buf('whoosh', 0.7 * v, 0, 0.8); break;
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
      case 'boom': this.buf('boom', 1.0); break;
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
