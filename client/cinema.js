// Regie: Kamerafahrten, Balken, Namenskarten und Zeitlupe für Bosse.
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const TITLES = {
  gewitterkeiler: 'Der Gewitterkeiler',
  pilzkoenig: 'Herrscher der Wurzeltiefe', nerissa: 'Königin der Gezeiten', glazius: 'Der ewige Winter', knochenkoenig: 'Herr der ewigen Nacht',
};
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Cinema {
  constructor(game) {
    this.g = game;
    this.shot = null;
    this.bars = el('cine-bars', '<i></i><i></i>');
    game.hud.root.parentNode.appendChild(this.bars);
    // Überspringen nur mit Absicht: Knopf oder Esc. Kampfklicks und die Leertaste brechen nichts ab.
    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button'; this.skipBtn.className = 'cine-skip'; this.skipBtn.textContent = 'Überspringen (Esc)';
    game.hud.root.parentNode.appendChild(this.skipBtn);
    const skip = () => { if (this.shot?.skip) this.end(); };
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.shot) { e.stopImmediatePropagation(); skip(); } }, true);
    this.skipBtn.addEventListener('click', (e) => { e.stopPropagation(); this.skipBtn.blur(); skip(); });
  }
  get active() { return !!this.shot; }
  // Eine Einstellung: cam(k, sekunden) liefert Ziel, Abstand, Drehung, Neigung; in und out = Überblendung in Sekunden
  play({ ms, cam, blendIn = 0.6, blendOut = 0.6, skip = true, cues = [] }) {
    this.end();
    const t0 = performance.now(), shot = this.shot = { t0, ms, skip, timers: [] };
    document.body.classList.add('cine');
    this.skipBtn.hidden = !skip;
    this.g.path = null; this.g.intent = null;
    this.g.s3d.cine = () => {
      const t = (performance.now() - t0) / 1000, T = ms / 1000;
      return { ...cam(Math.min(1, t / T), t), w: Math.min(ease(t / blendIn), ease((T - t) / blendOut)) };
    };
    for (const [at, fn] of cues) shot.timers.push(setTimeout(fn, at));
    shot.timers.push(setTimeout(() => this.end(), ms));
  }
  end() {
    if (!this.shot) return;
    this.shot.timers.forEach(clearTimeout);
    this.shot = null;
    this.g.s3d.cine = null;
    document.body.classList.remove('cine');
    this.card?.remove();
    this.card = null;
  }
  showCard(cls, html, ms) {
    this.card?.remove();
    const d = this.card = el('cine-card ' + cls, html);
    this.g.hud.root.parentNode.appendChild(d);
    setTimeout(() => d.remove(), ms);
  }

  // ---------------------------------------------------------------- Ereignisse vom Server
  boss(m, since = performance.now()) {
    const g = this.g, e = g.ents.get(m.id), late = performance.now() - since;
    // Die Figur kommt erst mit dem nächsten Stand, auf langsamen Geräten auch Sekunden später
    if (!e) { if (late < 6000) setTimeout(() => this.boss(m, since), 60); return; }
    const def = e.def.id;
    if (m.ev === 'end') { if (this.fight === m.id) { this.fight = null; g.sound.bossMusic(null); } return; }
    if (m.ev !== 'phase') { this.fight = m.id; g.sound.bossMusic(def); }
    const size = e.scale || 1, at = () => ({ x: e.rx, y: (e.ry || 0) + 0.9 * size, z: e.rz });
    if (m.ev === 'intro') {
      const yaw = e.f, D = 9 + size * 3.2;
      this.play({
        ms: Math.max(2600, m.ms - late), blendIn: 0.8, blendOut: 0.7,
        // langsam heran und herum, dann ein Ruck zurück, wenn der Boss brüllt
        cam: (k, t) => ({ ...at(), dist: t < 1.5 ? D * (1.5 - 0.35 * ease(t / 1.5)) : D * (1.15 + 0.12 * ease((t - 1.5) / 0.25)), yaw: yaw + 0.55 - k * 0.8, pitch: 0.34 }),
        cues: [
          [1500, () => {
            e.play('attack', 700); g.sound.play('roar'); g.sound.play('bossdie');
            g.s3d.shake = 1.4;
            g.fx.shock(e.rx, e.rz, '#ffffff', 7 * size, 3, 110);
            this.showCard('boss', `<small>${esc(TITLES[e.def.id] || 'Endboss')}</small><b>${esc(e.name)}</b>${m.line ? `<em>„${esc(m.line)}“</em>` : ''}`, 2300);
          }],
        ],
      });
    } else if (m.ev === 'mini') {
      g.sound.play('roar');
      this.showCard('mini', `<b>${esc(e.name)}</b>`, 2000);
    } else if (m.ev === 'phase') {
      g.slowmo(550, 0.3);
      g.sound.player?.tempo(1.06);
      g.s3d.shake = 1.6;
      g.sound.play('bossdie');
      g.fx.screenFlash('#ffffff', 0.4, 380);
      g.fx.shock(e.rx, e.rz, '#ff9a5a', 12, 4, 120);
      if (m.name) this.showCard('phase', `<small>Phase ${m.n}</small><b>${esc(m.name)}</b><em>${esc(m.hint)}</em>`, 3600);
    }
  }
  // Der letzte Schlag: alles in Zeitlupe, die Kamera kreist um den fallenden Boss
  over(e) { if (this.fight === e.id) { this.fight = null; this.g.sound.bossMusic(null); } }
  finish(e) {
    const g = this.g, size = e.scale || 1, yaw = g.s3d.yaw, x = e.rx, z = e.rz, y = (e.ry || 0) + 0.8 * size;
    g.slowmo(2500, 0.16);
    g.fx.screenFlash('#ffffff', 0.7, 500);
    this.play({
      ms: 3000, blendIn: 0.25, blendOut: 0.6, skip: true,
      cam: (k) => ({ x, y, z, dist: 13 + size * 4 - k * 2.5, yaw: yaw + k * 1.1, pitch: 0.42 }),
      cues: [
        ...[500, 850, 1150, 1400, 1600, 1780].map((ms, i) => [ms, () => { g.fx.pillar(x + Math.cos(i * 2.4) * size, z + Math.sin(i * 2.4) * size, '#fff2b0', 9, 0.9); g.sound.play('hit', 0.5); g.s3d.shake = 0.5; }]),
        [2150, () => { g.fx.screenFlash('#fff6d0', 0.8, 500); g.fx.shock(x, z, '#ffe08a', 13, 4, 80); g.fx.pop(x, y, z, e.def.c, size * 1.6); g.fx.stars(x, y + 1, z, 26); g.s3d.shake = 2; g.sound.play('bossdie'); e.group.visible = false; }],
      ],
    });
  }
}
