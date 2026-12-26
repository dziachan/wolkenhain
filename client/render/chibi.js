// Prozedural gezeichnete Chibi-Anime-Figuren im Stil klassischer Anime-MMOs:
// etwa 2,7 Köpfe hoch, voluminöse Haare aus spitzen Strähnen, große glänzende Augen,
// Cel-Shading (harte Schattenkanten, Licht von links oben) und dunkle Innenlinien.
// Ansichten: 'front' (3/4 nach vorne-links) und 'back' (3/4 nach hinten-links). Rechts = gespiegelt.
import { shade, mix, ell, circ, rrect, fill, stroke, vgrad, rgrad, makeCanvas, outline, LRU } from './paint.js';

export const FW = 96, FH = 128;   // logische Rahmengröße
export const FS = 1.6;            // Auflösungsfaktor
export const ANIMS = { idle: 6, walk: 8, attack: 6, cast: 4, sit: 1, dead: 1, hurt: 1 };

const cache = new LRU(900);
const DEF_BODY = { s: 'shirt', c: '#efe2c4', c2: '#8a6a45' };
const OUT = '#2a1810';

// Körperraster (logische Pixel, Füße bei y = 120)
const HEAD_Y = 42;     // Kopfmitte
const SH_Y = 67;       // Schulterhöhe
const HIP_Y = 89;      // Hüftgelenk
const GROUND = 120;    // Fußsohle
const UPPER = 9.5, LOWER = 9;   // Ober-/Unterarm

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const ink = (c) => mix(shade(c, -0.62), OUT, 0.35);

function lookKey(L) {
  return JSON.stringify([L.hs, L.hc, L.ec, L.sk, L.g, L.body, L.head, L.weapon, L.feet, L.cls]);
}

// ------------------------------------------------------------ Cel-Shading
// Fläche: erst komplett im Schattenton, dann die zum Licht verschobene Form im Grundton.
// Übrig bleibt ein harter Schattenrand unten rechts, wie bei Anime-Zeichnungen.
function cel(ctx, path, base, o = {}) {
  const { sh = -0.22, dx = 2.2, dy = 1.6, line = 0.8 } = o;
  path(); fill(ctx, shade(base, sh));
  ctx.save();
  path(); ctx.clip();
  ctx.translate(-dx, -dy);
  path(); fill(ctx, base);
  ctx.restore();
  if (line) { path(); stroke(ctx, ink(base), line); }
}

// Gliedmaße als dicker Strich mit Innenlinie, Schattenkante und Lichtseite.
function limb(ctx, pts, w, base, o = {}) {
  const { w2 = w, line = 0.8 } = o;
  const run = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (line) { run(); stroke(ctx, ink(base), Math.max(w, w2) + line * 2); }
  run(); stroke(ctx, shade(base, -0.2), Math.max(w, w2));
  ctx.save(); ctx.translate(-0.9, -0.5);
  run(); stroke(ctx, base, Math.max(w, w2) * 0.62);
  ctx.restore();
}

// Konischer Schlauch (z. B. Glockenärmel, Stiefel) von a nach b, Breite wa -> wb.
function taper(ctx, a, b, wa, wb) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2);
  ctx.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
  ctx.quadraticCurveTo(b[0] + dx / l * wb * 0.35, b[1] + dy / l * wb * 0.35, b[0] - nx * wb / 2, b[1] - ny * wb / 2);
  ctx.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2);
  ctx.closePath();
}

// ------------------------------------------------------------ Pose
function pose(L, anim, t) {
  const w = L.weapon?.w || 'fist';
  const ranged = w === 'bow' || w === 'staff' || w === 'scepter';
  const P = { bob: 0, headDx: 0, lean: 0, legL: [0, 0], legR: [0, 0], armL: 0.22, armR: 0.3, bendL: 0.25, bendR: 0.35, wAng: -0.25, mouth: 'smile', eyes: 'open', sit: false, glow: 0, pull: 0, sway: 0 };
  const ph = t * Math.PI * 2;
  const melee = !ranged && w !== 'fist';
  if (melee) P.wAng = 2.35;
  switch (anim) {
    case 'idle':
      P.bob = Math.sin(ph) * 0.9;
      P.armL = 0.2 + Math.sin(ph) * 0.05;
      P.armR = 0.3 - Math.sin(ph) * 0.05;
      P.sway = Math.sin(ph) * 0.6;
      if (t > 0.8 && t < 0.97) P.eyes = 'closed';
      break;
    case 'walk': {
      const s = Math.sin(ph);
      P.bob = -Math.abs(Math.sin(ph)) * 2.6 + 1.2;
      P.legL = [s * 5.5, Math.max(0, s) * 4.5];
      P.legR = [-s * 5.5, Math.max(0, -s) * 4.5];
      P.armL = 0.2 - s * 0.6;
      P.armR = 0.3 + s * 0.6;
      P.bendL = 0.35 + Math.max(0, -s) * 0.4;
      P.bendR = 0.35 + Math.max(0, s) * 0.4;
      P.wAng = (melee ? 2.35 : -0.25) + s * 0.2;
      P.lean = -1.2;
      P.sway = -s * 1.6;
      break;
    }
    case 'attack': {
      P.mouth = 'open';
      P.eyes = 'fierce';
      if (w === 'bow') {
        const k = t < 0.5 ? ease(t / 0.5) : 1 - ease((t - 0.5) / 0.5) * 0.6;
        P.armR = lerp(0.3, 1.55, k); P.bendR = lerp(0.35, 1.1, k);
        P.armL = lerp(0.2, 1.5, k); P.bendL = lerp(0.25, 0, k);
        P.wAng = lerp(-0.25, 0, k);
        P.pull = t < 0.55 ? k : 0;
        P.lean = -1.5 * k;
        P.legL = [-2 * k, 0]; P.legR = [2 * k, 0];
      } else if (ranged) {
        const k = t < 0.4 ? ease(t / 0.4) : 1 - ease((t - 0.4) / 0.6);
        P.armR = lerp(0.3, 2.0, k); P.bendR = lerp(0.35, 0.1, k);
        P.wAng = lerp(-0.25, 0.7, k);
        P.armL = lerp(0.2, 1.0, k);
        P.glow = k;
        P.lean = -2.4 * k;
        P.legL = [-3 * k, 0]; P.legR = [2.5 * k, 0];
      } else {
        let k;
        if (t < 0.35) { k = ease(t / 0.35); P.armR = lerp(0.3, 2.8, k); P.bendR = lerp(0.35, 0.6, k); P.wAng = lerp(melee ? 2.35 : -0.25, -1.5, k); P.lean = lerp(0, 2, k); }
        else if (t < 0.6) { k = ease((t - 0.35) / 0.25); P.armR = lerp(2.8, 0.75, k); P.bendR = lerp(0.6, 0, k); P.wAng = lerp(-1.5, 2.5, k); P.lean = lerp(2, -4, k); }
        else { k = ease((t - 0.6) / 0.4); P.armR = lerp(0.75, 0.3, k); P.bendR = lerp(0, 0.35, k); P.wAng = lerp(2.5, melee ? 2.35 : -0.25, k); P.lean = lerp(-4, 0, k); }
        P.armL = 0.2 + P.lean * -0.1;
        P.legL = [-P.lean * 1.2, 0]; P.legR = [P.lean * 0.5, 0];
        P.sway = P.lean * 0.6;
      }
      break;
    }
    case 'cast':
      P.armL = 2.55 + Math.sin(ph) * 0.15; P.bendL = 0.1;
      P.armR = 2.4 - Math.sin(ph) * 0.15; P.bendR = 0.1;
      P.wAng = 0.15;
      P.bob = -1 + Math.sin(ph) * 0.8;
      P.glow = 0.6 + Math.sin(ph) * 0.4;
      P.mouth = 'o';
      P.sway = Math.sin(ph) * 1.5;
      break;
    case 'sit':
      P.sit = true;
      P.bob = 15;
      P.armL = 0.55; P.bendL = 0.6;
      P.armR = 0.6; P.bendR = 0.7;
      P.wAng = 1.3;
      P.eyes = 'happy';
      P.mouth = 'cat';
      break;
    case 'hurt':
      P.lean = 3;
      P.eyes = 'hurt';
      P.mouth = 'wavy';
      P.armL = 0.7; P.armR = 0.7;
      P.sway = 2;
      break;
  }
  return P;
}

// ------------------------------------------------------------ Kleidung: Farbschema je Rüstungstyp
function outfit(B, sk) {
  const c = B.c, c2 = B.c2 || shade(c, -0.3);
  switch (B.s) {
    case 'vest':    return { pants: '#5a4636', up: '#efe2c4', low: '#efe2c4', cuff: shade('#efe2c4', -0.12), hand: sk };
    case 'jacket':  return { pants: shade(c, -0.55), up: c, low: c, cuff: c2, hand: sk };
    case 'plate':   return { pants: '#7d868f', up: '#9aa3ad', low: c, cuff: c2, hand: shade(c, -0.05), metal: true };
    case 'robe':    return { pants: null, up: c, low: c, cuff: c2, hand: sk, wide: true };
    case 'leather': return { pants: '#4d3b2a', up: c, low: c2, cuff: null, hand: sk };
    case 'vestment':return { pants: null, up: c, low: c, cuff: c2, hand: sk, wide: true };
    default:        return { pants: '#6b4a32', up: c, low: sk, cuff: shade(c, -0.1), band: c2, hand: sk };
  }
}

// ------------------------------------------------------------ Beine
function drawLeg(ctx, hipX, hipY, dx, lift, L, O, robe) {
  const fy = GROUND - lift;
  const fx = hipX + dx;
  const knee = [lerp(hipX, fx, 0.5) - lift * 0.7 - 0.4, lerp(hipY, fy, 0.48)];
  const ankle = [fx, fy - 3];
  const bc = L.feet?.c || '#7a5232';
  if (!robe) limb(ctx, [[hipX, hipY], knee, ankle], 7, O.pants);
  // Stiefel: Schaft ab halber Wade, Fuß zeigt nach vorne (links)
  const top = [lerp(knee[0], ankle[0], robe ? 0.55 : 0.32), lerp(knee[1], ankle[1], robe ? 0.55 : 0.32)];
  cel(ctx, () => taper(ctx, top, ankle, 7.6, 6.6), bc, { dx: 1.4, dy: 0.8 });
  cel(ctx, () => { ctx.beginPath(); ctx.ellipse(fx - 2.4, fy - 2.4, 5.4, 3, -0.05, 0, Math.PI * 2); }, bc, { dx: 1.2, dy: 0.8 });
  rrect(ctx, fx - 7.6, fy - 1.3, 10.6, 1.8, 0.9); fill(ctx, shade(bc, -0.45));
  // Stulpe oben
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(top[0] - 4.2, top[1] + 0.6); ctx.lineTo(top[0] + 4.2, top[1] - 0.2);
  stroke(ctx, ink(bc), 3.6);
  ctx.beginPath(); ctx.moveTo(top[0] - 3.6, top[1] + 0.4); ctx.lineTo(top[0] + 3.6, top[1] - 0.3);
  stroke(ctx, shade(bc, 0.22), 2);
}

// ------------------------------------------------------------ Arme
function armPos(sx, sy, ang, len) {
  return [sx - Math.sin(ang) * len, sy + Math.cos(ang) * len];
}

function armJoints(sx, sy, ang, bend) {
  const el = armPos(sx, sy, ang, UPPER);
  const hand = armPos(el[0], el[1], ang + bend, LOWER);
  return [el, hand];
}

function drawArm(ctx, sx, sy, ang, bend, O, sk) {
  const [el, hand] = armJoints(sx, sy, ang, bend);
  limb(ctx, [[sx, sy], el], 6.6, O.up);
  if (O.wide) {
    // Glockenärmel
    cel(ctx, () => taper(ctx, el, hand, 6.4, 10.5), O.low, { dx: 1.2, dy: 0.8 });
    if (O.cuff) { ctx.save(); taper(ctx, el, hand, 6.4, 10.5); ctx.clip(); circ(ctx, hand[0], hand[1], 3.2); stroke(ctx, O.cuff, 3); ctx.restore(); }
  } else {
    limb(ctx, [el, hand], 5.6, O.low);
    if (O.band) { const b = [lerp(el[0], hand[0], 0.55), lerp(el[1], hand[1], 0.55)]; limb(ctx, [b, [lerp(el[0], hand[0], 0.85), lerp(el[1], hand[1], 0.85)]], 6.2, O.band, { line: 0.6 }); }
    if (O.metal) { const b = [lerp(el[0], hand[0], 0.2), lerp(el[1], hand[1], 0.2)]; limb(ctx, [b, [lerp(el[0], hand[0], 0.8), lerp(el[1], hand[1], 0.8)]], 6.8, O.low, { line: 0.6 }); }
    if (O.cuff && !O.band) { const b = O.low === sk ? el : [lerp(el[0], hand[0], 0.82), lerp(el[1], hand[1], 0.82)]; circ(ctx, b[0], b[1], 3.5); fill(ctx, O.cuff); circ(ctx, b[0], b[1], 3.5); stroke(ctx, ink(O.cuff), 0.6); }
  }
  return hand;
}

function drawHand(ctx, x, y, c) {
  cel(ctx, () => circ(ctx, x, y, 3.3), c, { dx: 1, dy: 0.8, line: 0.7 });
}

// ------------------------------------------------------------ Waffen (groß und auffällig)
function drawWeapon(ctx, W, hx, hy, ang, P) {
  if (!W) return;
  const s = (W.size || 1) * 1.3;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-ang);
  const c = W.c, c2 = W.c2 || '#7a5232';
  const glow = () => { if (W.glow) { ctx.shadowColor = W.glow; ctx.shadowBlur = 6 + P.glow * 6; } };
  const noGlow = () => { ctx.shadowBlur = 0; };
  switch (W.w) {
    case 'sword': {
      const Lb = 27 * s, bw = 3.6 * Math.min(1.25, s);
      // Griff + Knauf
      cel(ctx, () => rrect(ctx, -1.7, -2, 3.4, 9, 1.2), shade(c2, -0.2), { dx: 0.6, dy: 0, line: 0.6 });
      cel(ctx, () => circ(ctx, 0, 8, 2.5), shade(c2, 0.1), { dx: 0.6, dy: 0.6, line: 0.6 });
      // Klinge mit Hohlkehle
      glow();
      const blade = () => { ctx.beginPath(); ctx.moveTo(-bw, -5); ctx.lineTo(-bw * 0.95, -5 - Lb * 0.8); ctx.lineTo(0, -5 - Lb); ctx.lineTo(bw * 0.95, -5 - Lb * 0.8); ctx.lineTo(bw, -5); ctx.closePath(); };
      blade(); fill(ctx, shade(c, -0.25));
      noGlow();
      ctx.save(); blade(); ctx.clip();
      ctx.fillStyle = shade(c, 0.55); ctx.fillRect(-bw, -6 - Lb, bw, Lb + 2);
      ctx.fillStyle = c; ctx.fillRect(-bw * 0.35, -6 - Lb, bw * 0.7, Lb + 2);
      ctx.restore();
      blade(); stroke(ctx, ink(c), 0.7);
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -5 - Lb * 0.78); stroke(ctx, shade(c, -0.35), 0.7);
      // Parierstange mit Edelstein
      cel(ctx, () => { ctx.beginPath(); ctx.moveTo(-8.5, -4); ctx.quadraticCurveTo(-4, -2.4, 0, -3.2); ctx.quadraticCurveTo(4, -2.4, 8.5, -4); ctx.quadraticCurveTo(9.5, -6.8, 7, -6.4); ctx.quadraticCurveTo(3, -5.2, 0, -6.6); ctx.quadraticCurveTo(-3, -5.2, -7, -6.4); ctx.quadraticCurveTo(-9.5, -6.8, -8.5, -4); }, c2, { dx: 0.8, dy: 0.8, line: 0.6 });
      circ(ctx, 0, -4.8, 1.6); fill(ctx, W.glow || shade(c2, 0.5));
      break;
    }
    case 'club': {
      const club = () => { ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(-4.6, -20); ctx.quadraticCurveTo(0, -27, 4.6, -20); ctx.lineTo(2, 6); ctx.closePath(); };
      cel(ctx, club, c, { dx: 1.4, dy: 0.5 });
      for (const [x, y, r] of [[-1.2, -15, 1.3], [1.7, -8, 1.1], [-0.8, -2, 0.9]]) { circ(ctx, x, y, r); fill(ctx, shade(c, -0.35)); }
      cel(ctx, () => rrect(ctx, -2.6, 1, 5.2, 4.6, 1), c2, { dx: 0.6, dy: 0.4, line: 0.6 });
      break;
    }
    case 'staff': {
      cel(ctx, () => rrect(ctx, -1.8, -36, 3.6, 54, 1.6), c, { dx: 1, dy: 0, line: 0.7 });
      // Krone aus geschwungenen Zinken
      ctx.lineCap = 'round';
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * 1.5, -35); ctx.quadraticCurveTo(sg * 9, -40, sg * 4, -50); stroke(ctx, ink(c), 3.4); ctx.beginPath(); ctx.moveTo(sg * 1.5, -35); ctx.quadraticCurveTo(sg * 9, -40, sg * 4, -50); stroke(ctx, shade(c, 0.1), 2); }
      ctx.shadowColor = W.glow || c2; ctx.shadowBlur = 10 + P.glow * 12;
      circ(ctx, 0, -43, 6.4); fill(ctx, rgrad(ctx, 0, -43, 6.4, shade(c2, 0.7), c2, -2, -45));
      noGlow();
      circ(ctx, 0, -43, 6.4); stroke(ctx, ink(c2), 0.7);
      circ(ctx, -2, -45, 1.8); fill(ctx, '#ffffffdd');
      cel(ctx, () => rrect(ctx, -3, -33, 6, 3.4, 1.2), c2, { dx: 0.6, dy: 0.4, line: 0.6 });
      break;
    }
    case 'bow': {
      ctx.rotate(ang); // Bogen bleibt aufrecht
      const pull = P.pull * 7;
      const arc = () => { ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(-4, -20, -8, -14); ctx.quadraticCurveTo(-13, 0, -8, 14); ctx.quadraticCurveTo(-4, 20, 0, 22); };
      ctx.lineCap = 'round';
      arc(); stroke(ctx, ink(c), 5.2);
      arc(); stroke(ctx, c, 3.6);
      ctx.save(); ctx.translate(-0.8, -0.4); arc(); stroke(ctx, shade(c, 0.4), 1.2); ctx.restore();
      for (const y of [-22, 22]) { circ(ctx, 0, y, 1.8); fill(ctx, c2); }
      ctx.beginPath(); ctx.moveTo(0, -21.5); ctx.lineTo(1.2 + pull, 0); ctx.lineTo(0, 21.5);
      stroke(ctx, '#f6f0e0', 0.8);
      cel(ctx, () => rrect(ctx, -12.4, -3.6, 4.2, 7.2, 1), c2, { dx: 0.6, dy: 0.4, line: 0.6 });
      if (P.pull > 0.2) { ctx.beginPath(); ctx.moveTo(1.2 + pull, 0); ctx.lineTo(-19, 0); stroke(ctx, '#c9a46a', 1.3); ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-16, -2.4); ctx.lineTo(-16, 2.4); ctx.closePath(); fill(ctx, '#dfe6ee'); }
      break;
    }
    case 'scepter': {
      cel(ctx, () => rrect(ctx, -1.6, -19, 3.2, 28, 1.2), c, { dx: 0.8, dy: 0, line: 0.6 });
      // Flügel
      for (const sg of [-1, 1]) cel(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(sg * 6, -18, sg * 10, -25); ctx.quadraticCurveTo(sg * 8, -19.5, sg * 6.5, -19); ctx.quadraticCurveTo(sg * 7.5, -16, sg * 3, -15.5); ctx.closePath(); }, shade(c, 0.1), { dx: 0.6, dy: 0.6, line: 0.6 });
      ctx.shadowColor = W.glow || c2; ctx.shadowBlur = 8 + P.glow * 12;
      circ(ctx, 0, -25, 5); fill(ctx, rgrad(ctx, 0, -25, 5, shade(c2, 0.7), c2, -1.4, -26.6));
      noGlow();
      circ(ctx, 0, -25, 5); stroke(ctx, ink(c2), 0.7);
      circ(ctx, -1.5, -26.6, 1.3); fill(ctx, '#ffffffdd');
      break;
    }
  }
  ctx.restore();
}

// Wappenschild (Krieger)
function drawShield(ctx, x, y, c, c2) {
  const path = () => { ctx.beginPath(); ctx.moveTo(x - 9.5, y - 10); ctx.quadraticCurveTo(x, y - 12.5, x + 9.5, y - 10); ctx.quadraticCurveTo(x + 10, y + 3, x, y + 13); ctx.quadraticCurveTo(x - 10, y + 3, x - 9.5, y - 10); ctx.closePath(); };
  cel(ctx, path, c, { dx: 2, dy: 1.4, line: 0.9 });
  ctx.save(); path(); ctx.clip();
  ctx.beginPath(); ctx.moveTo(x - 12, y - 14); ctx.quadraticCurveTo(x, y - 16, x + 12, y - 14); ctx.lineTo(x + 12, y - 10.6); ctx.quadraticCurveTo(x, y - 13, x - 12, y - 10.6); fill(ctx, '#e6c46a');
  ctx.restore();
  path(); stroke(ctx, '#e6c46a', 1.6); path(); stroke(ctx, ink(c), 0.6);
  // Wappen: Stern
  drawStar(ctx, x, y - 0.5, 4.6, c2);
  circ(ctx, x - 1, y - 1.6, 1); fill(ctx, '#ffffffaa');
}

// Umhang
function drawCape(ctx, cape, bob, back, sway) {
  const top = SH_Y - 1 + bob * 0.7;
  const sw = sway || 0;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(38, top);
    ctx.quadraticCurveTo(28 + sw, 92, (back ? 27 : 30) + sw * 1.6, 114);
    ctx.quadraticCurveTo(34 + sw, 110, 39 + sw * 1.4, 116);
    ctx.quadraticCurveTo(44 + sw, 111, 49 + sw * 1.4, 116);
    ctx.quadraticCurveTo(54 + sw, 111, 59 + sw * 1.4, 116);
    ctx.quadraticCurveTo(63 + sw, 110, (back ? 69 : 66) + sw * 1.6, 114);
    ctx.quadraticCurveTo(68 + sw, 92, 58, top);
    ctx.closePath();
  };
  cel(ctx, path, cape, { dx: back ? 2 : -2.5, dy: 0, sh: -0.3 });
  if (back) {
    ctx.lineCap = 'round';
    for (const [x0, x1] of [[43, 41], [53, 56]]) { ctx.beginPath(); ctx.moveTo(x0, top + 8); ctx.quadraticCurveTo(x0 + sw * 0.5, top + 30, x1 + sw * 1.4, 112); stroke(ctx, shade(cape, -0.32), 1); }
  }
}

// ------------------------------------------------------------ Rumpf
function torsoPath(ctx, cx, y, fem, long, flare) {
  const sw = fem ? 9.6 : 11.2, ww = fem ? 6.8 : 8.2, hw = fem ? 8.6 : 8.6;
  ctx.beginPath();
  ctx.moveTo(cx - 4, y - 1);
  ctx.quadraticCurveTo(cx - sw + 1, y - 1, cx - sw, y + 3);
  ctx.quadraticCurveTo(cx - sw + 0.5, y + 11, cx - ww, y + 16);
  if (long) {
    ctx.quadraticCurveTo(cx - hw - flare * 0.3, y + 30, cx - hw - flare, 117);
    ctx.quadraticCurveTo(cx, 120, cx + hw + flare, 117);
    ctx.quadraticCurveTo(cx + hw + flare * 0.3, y + 30, cx + ww, y + 16);
  } else {
    ctx.quadraticCurveTo(cx - hw - 0.5, y + 20, cx - hw, y + 24);
    ctx.quadraticCurveTo(cx, y + 26.5, cx + hw, y + 24);
    ctx.quadraticCurveTo(cx + hw + 0.5, y + 20, cx + ww, y + 16);
  }
  ctx.quadraticCurveTo(cx + sw - 0.5, y + 11, cx + sw, y + 3);
  ctx.quadraticCurveTo(cx + sw - 1, y - 1, cx + 4, y - 1);
  ctx.closePath();
}

// Rockteil / Mantelschöße unterhalb des Gürtels
function skirtPath(ctx, cx, y, len, split, pointy, wide) {
  const w = 9.2 + wide;
  ctx.beginPath();
  ctx.moveTo(cx - 8.4, y);
  ctx.quadraticCurveTo(cx - w, y + len * 0.5, cx - w - 1, y + len);
  if (pointy) {
    ctx.lineTo(cx - w * 0.55, y + len - 3);
    ctx.lineTo(cx - w * 0.25 - split, y + len + 1);
  } else ctx.quadraticCurveTo(cx - w * 0.5, y + len + 1.5, cx - split, y + len - 1);
  ctx.lineTo(cx - split * 0.3, y + len * 0.45);
  ctx.lineTo(cx + split * 0.3, y + len * 0.45);
  ctx.lineTo(cx + split, y + len - 1);
  if (pointy) {
    ctx.lineTo(cx + w * 0.25 + split, y + len + 1);
    ctx.lineTo(cx + w * 0.55, y + len - 3);
    ctx.lineTo(cx + w + 1, y + len);
  } else ctx.quadraticCurveTo(cx + w * 0.5, y + len + 1.5, cx + w + 1, y + len);
  ctx.quadraticCurveTo(cx + w, y + len * 0.5, cx + 8.4, y);
  ctx.closePath();
}

function belt(ctx, cx, y, col, buckle) {
  cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx - 9.2, y - 1.6); ctx.quadraticCurveTo(cx, y + 1.2, cx + 9.2, y - 1.6); ctx.lineTo(cx + 9.4, y + 1.6); ctx.quadraticCurveTo(cx, y + 4.4, cx - 9.4, y + 1.6); ctx.closePath(); }, col, { dx: 0.6, dy: 0.8, line: 0.6 });
  if (buckle) { cel(ctx, () => rrect(ctx, cx - 3.4, y - 1.2, 5.2, 4.4, 1), buckle, { dx: 0.5, dy: 0.5, line: 0.6 }); }
}

function pauldron(ctx, x, y, c, trim, big) {
  const r = big ? 7.6 : 6;
  const p1 = () => { ctx.beginPath(); ctx.ellipse(x, y + 1, r, r * 0.8, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(x, y + r * 0.75, x - r, y + 1.4); ctx.closePath(); };
  cel(ctx, p1, c, { dx: 1.6, dy: 1.4, line: 0.8 });
  if (big) {
    const p2 = () => { ctx.beginPath(); ctx.ellipse(x, y + 5.4, r * 0.86, r * 0.5, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(x, y + 8.6, x - r * 0.86, y + 5.8); ctx.closePath(); };
    cel(ctx, p2, shade(c, -0.08), { dx: 1.2, dy: 1, line: 0.7 });
  }
  if (trim) { ctx.beginPath(); ctx.ellipse(x, y + 1, r - 0.6, r * 0.8 - 0.6, 0, Math.PI * 1.05, Math.PI * 1.95); stroke(ctx, trim, 1.2); }
  ctx.beginPath(); ctx.ellipse(x - 1.6, y - 1.4, r * 0.45, r * 0.22, -0.3, 0, Math.PI * 2); fill(ctx, '#ffffff88');
}

// Vorderteil oder Rücken des Rumpfs inklusive Rock/Schöße und Details
function drawBody(ctx, B, P, back, fem) {
  const y = SH_Y - 1 + P.bob * 0.7;
  const cx = 48 + P.lean * 0.2;
  const c = B.c, c2 = B.c2 || shade(c, -0.3);
  const long = B.s === 'robe' || B.s === 'vestment';
  const gold = '#e9c25a';
  const tp = () => torsoPath(ctx, cx, y, fem, long, B.s === 'robe' ? 9 : 7);

  // Rockteile zuerst (liegen unter dem Oberteil)
  if (B.s === 'shirt') cel(ctx, () => skirtPath(ctx, cx, y + 21, 11, 1.6, false, 0), c, { dx: 1.8, dy: 0.8 });
  if (B.s === 'vest') cel(ctx, () => skirtPath(ctx, cx, y + 21, 8, 1.2, false, -1), '#efe2c4', { dx: 1.8, dy: 0.8 });
  if (B.s === 'jacket') cel(ctx, () => skirtPath(ctx, cx, y + 19, 19, back ? 0.6 : 4.4, false, 3), c, { dx: 2, dy: 0.8 });
  if (B.s === 'leather') cel(ctx, () => skirtPath(ctx, cx, y + 21, 12, 2, true, 1), c, { dx: 1.8, dy: 0.8 });
  if (B.s === 'plate') {
    cel(ctx, () => skirtPath(ctx, cx, y + 21, 10, 0.6, false, 0.5), '#8d969f', { dx: 1.8, dy: 0.8 });
    for (const [dx, w] of [[-6.2, 6], [0, 6.4], [6.2, 6]]) cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx + dx - w / 2, y + 21); ctx.lineTo(cx + dx - w / 2 - 0.6, y + 29); ctx.quadraticCurveTo(cx + dx, y + 31, cx + dx + w / 2 + 0.6, y + 29); ctx.lineTo(cx + dx + w / 2, y + 21); ctx.closePath(); }, c, { dx: 1.2, dy: 0.8, line: 0.7 });
    if (!back) cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx - 3.6, y + 18); ctx.lineTo(cx - 4.2, y + 36); ctx.lineTo(cx, y + 39); ctx.lineTo(cx + 4.2, y + 36); ctx.lineTo(cx + 3.6, y + 18); ctx.closePath(); }, c2, { dx: 1, dy: 0.6, line: 0.7 });
  }

  // Oberteil
  if (B.s === 'plate') {
    tp(); const g = ctx.createLinearGradient(cx - 11, 0, cx + 11, 0);
    g.addColorStop(0, shade(c, -0.05)); g.addColorStop(0.3, shade(c, 0.5)); g.addColorStop(0.42, shade(c, 0.5)); g.addColorStop(0.43, c); g.addColorStop(0.72, c); g.addColorStop(0.73, shade(c, -0.28)); g.addColorStop(1, shade(c, -0.3));
    fill(ctx, g); tp(); stroke(ctx, ink(c), 0.8);
  } else cel(ctx, tp, long ? c : (B.s === 'vest' ? '#efe2c4' : c), { dx: 2.6, dy: 1.2 });

  ctx.save(); tp(); ctx.clip();
  switch (B.s) {
    case 'shirt':
      if (!back) {
        ctx.beginPath(); ctx.moveTo(cx - 4.6, y - 1); ctx.lineTo(cx - 0.4, y + 7); ctx.lineTo(cx + 3.6, y - 1); fill(ctx, shade(c, -0.3));
        ctx.beginPath(); ctx.moveTo(cx - 2.2, y + 2); ctx.lineTo(cx + 1.6, y + 4); ctx.moveTo(cx - 1.6, y + 4.2); ctx.lineTo(cx + 1, y + 2); stroke(ctx, c2, 0.7);
        ctx.beginPath(); ctx.moveTo(cx + 9, y + 1); ctx.lineTo(cx - 8, y + 21); stroke(ctx, ink(c2), 3.4); ctx.beginPath(); ctx.moveTo(cx + 9, y + 1); ctx.lineTo(cx - 8, y + 21); stroke(ctx, c2, 2);
      } else { ctx.beginPath(); ctx.moveTo(cx - 9, y + 1); ctx.lineTo(cx + 8, y + 21); stroke(ctx, c2, 2); }
      break;
    case 'vest':
      ctx.beginPath(); ctx.moveTo(cx - 12, y - 2); ctx.lineTo(cx - 3.2, y - 2); ctx.lineTo(cx - 2, y + 8); ctx.lineTo(cx - 3.6, y + 24); ctx.lineTo(cx - 12, y + 26); ctx.closePath();
      if (back) { ctx.rect(cx - 12, y - 2, 24, 28); fill(ctx, c); }
      else {
        fill(ctx, c);
        ctx.beginPath(); ctx.moveTo(cx + 12, y - 2); ctx.lineTo(cx + 3.2, y - 2); ctx.lineTo(cx + 2.4, y + 8); ctx.lineTo(cx + 3.6, y + 24); ctx.lineTo(cx + 12, y + 26); ctx.closePath(); fill(ctx, shade(c, -0.18));
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 3.2, y - 2); ctx.lineTo(cx + s * 7, y + 6); ctx.lineTo(cx + s * 2.2, y + 9); stroke(ctx, ink(c), 0.7); }
        ctx.beginPath(); ctx.moveTo(cx - 3, y - 1); ctx.lineTo(cx + 3, y - 1); ctx.lineTo(cx, y + 3); fill(ctx, '#c0392b');
      }
      break;
    case 'jacket':
      if (!back) {
        ctx.beginPath(); ctx.moveTo(cx - 6, y - 2); ctx.lineTo(cx, y + 9); ctx.lineTo(cx + 6, y - 2); ctx.lineTo(cx + 3, y - 2); ctx.lineTo(cx, y + 4); ctx.lineTo(cx - 3, y - 2); fill(ctx, c2);
        ctx.beginPath(); ctx.moveTo(cx, y + 9); ctx.lineTo(cx - 1, y + 26); stroke(ctx, ink(c), 0.8);
        for (const yy of [y + 11, y + 15.5]) for (const s of [-1, 1]) { circ(ctx, cx + s * 2.8 - 0.4, yy, 1.1); fill(ctx, gold); }
      }
      ctx.fillStyle = shade(c, -0.12); ctx.fillRect(cx - 12, y + 24, 24, 3);
      break;
    case 'plate':
      ctx.beginPath(); ctx.moveTo(cx - 10, y + 9); ctx.quadraticCurveTo(cx, y + 12, cx + 10, y + 9); stroke(ctx, ink(c), 0.7);
      ctx.beginPath(); ctx.moveTo(cx - 9, y + 15); ctx.quadraticCurveTo(cx, y + 18, cx + 9, y + 15); stroke(ctx, ink(c), 0.7);
      if (!back) { drawStar(ctx, cx - 0.5, y + 5, 3.4, c2); }
      break;
    case 'robe': {
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.moveTo(cx - 22, 113); ctx.quadraticCurveTo(cx, 117, cx + 22, 113); ctx.lineTo(cx + 22, 122); ctx.lineTo(cx - 22, 122); fill(ctx, c2);
      for (let k = -3; k <= 3; k++) { drawStar(ctx, cx + k * 4.6, 108 - Math.abs(k) * 0.5, 1.5, shade(c2, 0.2)); }
      if (!back) {
        ctx.beginPath(); ctx.moveTo(cx - 0.5, y + 4); ctx.lineTo(cx - 2.5, 117); stroke(ctx, c2, 2.4);
        ctx.beginPath(); ctx.moveTo(cx - 6, y - 2); ctx.lineTo(cx - 0.5, y + 7); ctx.lineTo(cx + 5, y - 2); fill(ctx, shade(c, -0.35));
        ctx.beginPath(); ctx.moveTo(cx - 6, y - 2); ctx.lineTo(cx - 0.5, y + 7); ctx.lineTo(cx + 5, y - 2); stroke(ctx, c2, 1.4);
      }
      break;
    }
    case 'leather':
      if (!back) {
        cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx - 8, y + 4); ctx.quadraticCurveTo(cx, y + 1, cx + 9, y + 4); ctx.lineTo(cx + 7.5, y + 20); ctx.quadraticCurveTo(cx, y + 22, cx - 7, y + 20); ctx.closePath(); }, c2, { dx: 1.6, dy: 1 });
        for (const yy of [y + 9, y + 14]) { ctx.beginPath(); ctx.moveTo(cx - 6.5, yy); ctx.quadraticCurveTo(cx, yy + 1.4, cx + 7.5, yy); stroke(ctx, shade(c2, -0.3), 0.6); }
        ctx.beginPath(); ctx.moveTo(cx + 9, y); ctx.lineTo(cx - 9, y + 19); stroke(ctx, ink('#6b4226'), 3.2); ctx.beginPath(); ctx.moveTo(cx + 9, y); ctx.lineTo(cx - 9, y + 19); stroke(ctx, '#8a5a32', 1.8);
      } else { ctx.beginPath(); ctx.moveTo(cx - 9, y); ctx.lineTo(cx + 9, y + 19); stroke(ctx, '#8a5a32', 2.4); }
      break;
    case 'vestment':
      for (const sx of [-5, 3]) { ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(cx + sx, y - 2); ctx.lineTo(cx + sx + 3.4, y - 2); ctx.lineTo(cx + sx * 1.5 + 3.6, 118); ctx.lineTo(cx + sx * 1.5, 118); fill(ctx, c2); }
      ctx.beginPath(); ctx.moveTo(cx - 22, 112); ctx.quadraticCurveTo(cx, 116, cx + 22, 112); ctx.lineTo(cx + 22, 122); ctx.lineTo(cx - 22, 122); fill(ctx, c2);
      ctx.beginPath(); ctx.moveTo(cx - 22, 110); ctx.quadraticCurveTo(cx, 114, cx + 22, 110); stroke(ctx, shade(c2, 0.4), 0.8);
      break;
  }
  ctx.restore();

  // Gürtel und Kragen
  const by = y + 20.5;
  if (B.s === 'shirt') belt(ctx, cx, by, '#6b4226', gold);
  if (B.s === 'vest') belt(ctx, cx, by, shade(c, -0.35), gold);
  if (B.s === 'jacket') belt(ctx, cx, by, shade(c2, -0.5), gold);
  if (B.s === 'leather') belt(ctx, cx, by, '#5a3a22', gold);
  if (B.s === 'plate') belt(ctx, cx, by, shade(c2, -0.3), gold);
  if (B.s === 'robe') { belt(ctx, cx, by - 2, c2, null); if (!back) { cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx + 3, by); ctx.quadraticCurveTo(cx + 5, by + 10, cx + 3, by + 18); ctx.lineTo(cx + 6, by + 17); ctx.quadraticCurveTo(cx + 8, by + 9, cx + 6, by); ctx.closePath(); }, c2, { dx: 0.8, dy: 0.4, line: 0.6 }); } }
  if (B.s === 'vestment') { belt(ctx, cx, by - 2, shade(c2, 0.1), null); if (!back) { circ(ctx, cx - 0.5, y + 5, 3.6); fill(ctx, c2); circ(ctx, cx - 0.5, y + 5, 3.6); stroke(ctx, ink(c2), 0.6); circ(ctx, cx - 0.5, y + 5, 1.8); fill(ctx, '#7fe9ff'); } }
  if ((B.s === 'jacket' || B.s === 'robe' || B.s === 'vestment') && !back) {
    // Stehkragen
    cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx - 6.4, y - 1.6); ctx.quadraticCurveTo(cx - 6.8, y - 5, cx - 4.4, y - 6); ctx.lineTo(cx - 2.6, y - 1); ctx.closePath(); }, c2, { dx: 0.5, dy: 0.5, line: 0.6 });
    cel(ctx, () => { ctx.beginPath(); ctx.moveTo(cx + 5.6, y - 1.6); ctx.quadraticCurveTo(cx + 6.2, y - 5, cx + 4, y - 6); ctx.lineTo(cx + 2.2, y - 1); ctx.closePath(); }, shade(c2, -0.12), { dx: 0.5, dy: 0.5, line: 0.6 });
  }
  return { cx, y };
}

function drawHat(ctx, H, hx, hy, back, fx) {
  if (!H) return;
  const c = H.c, c2 = H.c2 || shade(c, -0.3);
  const b = back ? 0 : fx * 0.4;
  switch (H.h) {
    case 'beanie':
      ctx.beginPath(); ctx.ellipse(hx, hy - 8, 25, 21, 0, Math.PI, Math.PI * 2); ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 30, hy - 8, shade(c, 0.2), shade(c, -0.15)));
      rrect(ctx, hx - 26, hy - 12, 52, 7, 3.5); fill(ctx, shade(c, -0.18));
      for (let x = -20; x <= 20; x += 5) { ctx.beginPath(); ctx.moveTo(hx + x, hy - 11); ctx.lineTo(hx + x, hy - 6); stroke(ctx, shade(c, -0.35), 0.7); }
      circ(ctx, hx + 2, hy - 30, 6); fill(ctx, rgrad(ctx, hx + 2, hy - 30, 6, '#ffffff', shade(c2, -0.1), hx, hy - 32));
      break;
    case 'straw':
      ell(ctx, hx + b, hy - 9, 36, 9); fill(ctx, vgrad(ctx, hy - 18, hy, shade(c, 0.15), shade(c, -0.2)));
      ctx.beginPath(); ctx.ellipse(hx + b, hy - 11, 20, 17, 0, Math.PI, Math.PI * 2); ctx.closePath(); fill(ctx, vgrad(ctx, hy - 28, hy - 11, shade(c, 0.25), c));
      rrect(ctx, hx - 20 + b, hy - 17, 40, 5, 2); fill(ctx, c2);
      for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(hx + b, hy - 9, 33 - k * 4, 7.5 - k * 0.6, 0, 0, Math.PI); stroke(ctx, shade(c, -0.2), 0.5); }
      break;
    case 'cap':
      ctx.beginPath(); ctx.ellipse(hx, hy - 7, 25.5, 20, 0, Math.PI, Math.PI * 2); ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 28, hy - 7, shade(c, 0.2), shade(c, -0.15)));
      if (!back) { ctx.beginPath(); ctx.ellipse(hx - 16, hy - 6, 15, 4.5, -0.12, 0, Math.PI * 2); fill(ctx, shade(c, -0.25)); }
      circ(ctx, hx, hy - 26.5, 2.2); fill(ctx, c2);
      ctx.beginPath(); ctx.moveTo(hx, hy - 27); ctx.lineTo(hx + (back ? 0 : -3), hy - 7); stroke(ctx, shade(c, -0.3), 0.8);
      break;
    case 'helm':
      ctx.beginPath(); ctx.ellipse(hx, hy - 3, 27, 24, 0, Math.PI * 1.0, Math.PI * 2); ctx.lineTo(hx + 27, hy + 4); ctx.lineTo(hx + 20, hy + 4); ctx.lineTo(hx + 20, hy - 3); ctx.lineTo(hx - 20, hy - 3); ctx.lineTo(hx - 20, hy + 4); ctx.lineTo(hx - 27, hy + 4); ctx.closePath();
      { const g = ctx.createLinearGradient(hx - 27, 0, hx + 27, 0); g.addColorStop(0, shade(c, -0.15)); g.addColorStop(0.35, shade(c, 0.5)); g.addColorStop(1, shade(c, -0.35)); fill(ctx, g); }
      rrect(ctx, hx - 27, hy - 7, 54, 5, 2); fill(ctx, shade(c, -0.25));
      ctx.beginPath(); ctx.moveTo(hx - 3, hy - 27); ctx.quadraticCurveTo(hx + 6, hy - 42, hx + 18, hy - 36); ctx.quadraticCurveTo(hx + 8, hy - 32, hx + 3, hy - 26); fill(ctx, c2);
      break;
    case 'wizard':
      ell(ctx, hx + b, hy - 9, 35, 9); fill(ctx, shade(c, -0.15));
      ctx.beginPath(); ctx.moveTo(hx - 19 + b, hy - 11); ctx.quadraticCurveTo(hx - 6, hy - 34, hx + 8, hy - 52); ctx.quadraticCurveTo(hx + 22, hy - 56, hx + 26, hy - 44); ctx.quadraticCurveTo(hx + 16, hy - 46, hx + 12, hy - 40); ctx.quadraticCurveTo(hx + 16, hy - 24, hx + 19 + b, hy - 11); ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 56, hy - 10, shade(c, 0.25), c));
      rrect(ctx, hx - 19 + b, hy - 17, 38, 5, 2); fill(ctx, c2);
      drawStar(ctx, hx + 4 + b, hy - 28, 4.5, c2);
      break;
    case 'feather':
      ctx.beginPath(); ctx.ellipse(hx + b, hy - 9, 26, 6.5, -0.05, 0, Math.PI * 2); fill(ctx, shade(c, -0.15));
      ctx.beginPath(); ctx.ellipse(hx + b, hy - 12, 19, 15, 0, Math.PI, Math.PI * 2); ctx.closePath(); fill(ctx, vgrad(ctx, hy - 27, hy - 12, shade(c, 0.2), c));
      rrect(ctx, hx - 19 + b, hy - 16, 38, 4, 2); fill(ctx, shade(c, -0.35));
      ctx.beginPath(); ctx.moveTo(hx + 12, hy - 15); ctx.quadraticCurveTo(hx + 30, hy - 30, hx + 24, hy - 46); ctx.quadraticCurveTo(hx + 20, hy - 28, hx + 9, hy - 16); fill(ctx, c2);
      ctx.beginPath(); ctx.moveTo(hx + 11, hy - 16); ctx.quadraticCurveTo(hx + 24, hy - 30, hx + 24, hy - 44); stroke(ctx, shade(c2, 0.5), 0.7);
      break;
    case 'circlet':
      ctx.beginPath(); ctx.ellipse(hx, hy - 6, 25.5, 6, 0, Math.PI * 1.02, Math.PI * 1.98); stroke(ctx, c, 2.6);
      if (!back) { ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 6; ell(ctx, hx + b * 1.5, hy - 12, 3, 3.8); fill(ctx, c2); ctx.restore(); circ(ctx, hx + b * 1.5 - 0.8, hy - 13.2, 1); fill(ctx, '#fff'); }
      break;
    case 'flower':
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (1.05 + k * 0.15);
        const x = hx + Math.cos(a) * 24, y = hy - 4 + Math.sin(a) * 18;
        drawFlower(ctx, x, y, 3.6, k % 2 ? c : '#ffffff', c2);
      }
      break;
    case 'bunny':
      for (const [dx, rot] of [[-8, -0.18], [8, 0.22]]) {
        ctx.save(); ctx.translate(hx + dx, hy - 22); ctx.rotate(rot);
        ell(ctx, 0, -14, 5.6, 15); fill(ctx, c);
        ell(ctx, 0, -13, 2.8, 11); fill(ctx, c2);
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(hx, hy - 4, 25.5, 21, 0, Math.PI * 1.1, Math.PI * 1.9); stroke(ctx, c2, 2.4);
      break;
    case 'cat':
      for (const sgn of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(hx + sgn * 8, hy - 22); ctx.lineTo(hx + sgn * 17, hy - 37); ctx.lineTo(hx + sgn * 22, hy - 16); ctx.closePath(); fill(ctx, c);
        ctx.beginPath(); ctx.moveTo(hx + sgn * 11, hy - 21); ctx.lineTo(hx + sgn * 16.5, hy - 31); ctx.lineTo(hx + sgn * 19, hy - 18); ctx.closePath(); fill(ctx, c2);
      }
      break;
    case 'mushroom':
      ctx.beginPath(); ctx.ellipse(hx, hy - 9, 33, 25, 0, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(hx, hy - 4, hx - 33, hy - 9); ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 34, hy - 6, shade(c, 0.25), shade(c, -0.12)));
      for (const [dx, dy, r] of [[-17, -16, 4.5], [0, -26, 5.5], [15, -15, 4], [-4, -12, 3], [24, -10, 2.6], [-27, -9, 2.4]]) { ell(ctx, hx + dx + b, hy + dy, r, r * 0.8); fill(ctx, c2); }
      break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(hx - 16, hy - 14);
      for (const [x, y] of [[-16, -30], [-9, -21], [-3, -34], [3, -21], [10, -32], [16, -21], [17, -14]]) ctx.lineTo(hx + x, hy + y);
      ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 34, hy - 14, '#fff1a0', c));
      for (const [x, y, col] of [[-3, -19, c2], [-11, -18, '#5fb4ff'], [6, -18, '#7fe07a']]) { circ(ctx, hx + x, hy + y, 2.2); fill(ctx, col); }
      for (const [x, y] of [[-16, -30], [-3, -34], [10, -32]]) { circ(ctx, hx + x, hy + y, 1.8); fill(ctx, '#fff6d0'); }
      break;
    case 'bonecrown':
      ctx.beginPath();
      ctx.moveTo(hx - 20, hy - 12);
      for (const [x, y] of [[-22, -28], [-14, -19], [-8, -38], [-2, -20], [4, -40], [10, -20], [16, -36], [20, -18], [23, -26], [21, -12]]) ctx.lineTo(hx + x, hy + y);
      ctx.closePath();
      fill(ctx, vgrad(ctx, hy - 40, hy - 12, '#ffffff', c));
      ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 8;
      circ(ctx, hx + 1, hy - 17, 2.8); fill(ctx, c2);
      ctx.restore();
      break;
  }
}

function drawStar(ctx, x, y, r, col) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  fill(ctx, col);
}

function drawFlower(ctx, x, y, r, col, center) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    circ(ctx, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55);
    fill(ctx, col);
  }
  circ(ctx, x, y, r * 0.4);
  fill(ctx, center || '#ffd23a');
}
export { drawStar, drawFlower };

// ------------------------------------------------------------ Kopf & Haare

// Frisuren: Zacken über dem Kopf (Länge, Neigung), Ponykante (x, y relativ zur Kopfmitte, von rechts nach links),
// Strähnen vor dem Gesicht und Nacken (Rückansicht).
const HAIR = [
  { // Strubbel
    spikes: [[8, -0.22], [12, -0.12], [14, -0.04], [13, 0.02], [14, 0.08], [12, 0.14], [9, 0.24]],
    bangs: [[18, 3], [14, -4], [11, 6], [7, -5], [3, 8], [-1, -5], [-5, 8], [-9, -4], [-12, 7], [-16, -3], [-19, 6]],
    locks: [[-1, 13, 6, -3], [1, 11, 6, 3]], sweep: 1.6,
    nape: [[19, 20], [14, 14], [10, 23], [5, 15], [0, 24], [-5, 15], [-10, 23], [-14, 14], [-19, 20]],
  },
  { // Bob
    spikes: [[2, 0], [3, 0], [3.5, 0], [3.5, 0], [3, 0], [2, 0]],
    bangs: [[17, 2], [14, -1], [11, 5], [7, -1], [4, 6], [0, -1], [-4, 6], [-8, -1], [-11, 5], [-15, -1], [-18, 3]],
    locks: [[-1, 21, 7, 1], [1, 20, 7, -1]], sweep: 0.8,
    nape: [[19, 21], [13, 16], [7, 22], [0, 17], [-7, 22], [-13, 16], [-19, 21]],
  },
  { // Lang
    spikes: [[3, 0], [4, 0], [5, 0], [5, 0], [4, 0], [3, 0]],
    bangs: [[15, 1], [10, -6], [6, 6], [2, -7], [-3, 7], [-7, -3], [-11, 6], [-15, -2], [-19, 4]],
    locks: [[-1, 34, 7.5, 2], [1, 30, 7.5, -2]], sweep: 2,
    nape: [[18, 20], [9, 16], [0, 20], [-9, 16], [-18, 20]],
  },
  { // Zöpfe
    spikes: [[3, 0], [5, 0], [4, 0], [5, 0], [3, 0]],
    bangs: [[17, 2], [13, -2], [10, 6], [6, -2], [3, 7], [-1, -2], [-5, 7], [-9, -2], [-12, 6], [-16, -1], [-19, 3]],
    locks: [[-1, 13, 6, 1], [1, 12, 6, -1]], sweep: 1,
    nape: [[18, 18], [11, 13], [5, 19], [-1, 13], [-7, 19], [-13, 13], [-18, 18]],
  },
  { // Zopf
    spikes: [[4, 0], [6, 0], [7, 0.05], [6, 0.05], [4, 0]],
    bangs: [[16, 0], [11, -4], [8, 6], [4, -4], [0, 8], [-4, -2], [-8, 7], [-12, -1], [-17, 6], [-19, 2]],
    locks: [[-1, 16, 6, -2], [1, 19, 6, 2]], sweep: 2.2,
    nape: [[18, 17], [11, 12], [5, 18], [-1, 12], [-7, 18], [-13, 12], [-18, 17]],
  },
  { // Wuschel
    spikes: [[4, 0], [5, 0], [5, 0], [5, 0], [5, 0], [5, 0], [4, 0]], round: true,
    bangs: [[17, 3], [13, -1], [9, 4], [5, -1], [1, 5], [-3, -1], [-7, 5], [-11, -1], [-15, 4], [-19, 1]],
    locks: [[-1, 12, 8, 0], [1, 12, 8, 0]], sweep: 0,
    nape: [[19, 18], [13, 14], [7, 20], [0, 15], [-7, 20], [-13, 14], [-19, 18]],
  },
];

function crownPath(ctx, hx, hy, S, fx, lower) {
  const cx = hx, cy = hy - 3, rx = 22, ry = 20.5;
  const a0 = Math.PI + 0.28, a1 = Math.PI * 2 - 0.28;
  const Pt = (a, k = 0) => [cx + Math.cos(a) * (rx + k), cy + Math.sin(a) * (ry + k)];
  const n = S.spikes.length;
  ctx.beginPath();
  ctx.moveTo(hx - 21.6, hy + 7);
  const s0 = Pt(a0); ctx.lineTo(s0[0], s0[1]);
  for (let i = 0; i < n; i++) {
    const [len, tilt] = S.spikes[i];
    const aA = a0 + (a1 - a0) * i / n, aB = a0 + (a1 - a0) * (i + 1) / n;
    const B = Pt(aB);
    if (S.round) { const c = Pt((aA + aB) / 2, len * 2); ctx.quadraticCurveTo(c[0], c[1], B[0], B[1]); continue; }
    const am = (aA + aB) / 2 + (tilt || 0);
    const tip = Pt(am, len);
    const cA = Pt(lerp(aA, am, 0.55), len * 0.25);
    const cB = Pt(lerp(aB, am, 0.7), len * 0.1);
    ctx.quadraticCurveTo(cA[0], cA[1], tip[0], tip[1]);
    ctx.quadraticCurveTo(cB[0], cB[1], B[0], B[1]);
  }
  ctx.lineTo(hx + 21.6, hy + 7);
  // Untere Kante: Pony (vorne) oder Nacken (hinten), von rechts nach links
  const pts = lower === 'nape' ? S.nape : S.bangs;
  const bx = lower === 'nape' ? 0 : fx * 0.6;
  let px = hx + 21.6, py = hy + 7;
  for (const [x, y] of pts) {
    const X = hx + x + bx, Y = hy + y;
    if (S.round && lower !== 'nape') ctx.quadraticCurveTo((px + X) / 2, Math.max(py, Y) + 2.6, X, Y);
    else ctx.quadraticCurveTo((px + X) / 2 + (S.sweep || 0) * (Y > py ? 1 : -0.4), (py + Y) / 2, X, Y);
    px = X; py = Y;
  }
  ctx.lineTo(hx - 21.6, hy + 7);
  ctx.closePath();
}

function hairCel(ctx, path, hc) { cel(ctx, path, hc, { dx: 2.6, dy: 2.4, sh: -0.28, line: 0.9 }); }

// Glanzring („Engelsring“) und Strähnenlinien
function hairShine(ctx, path, hx, hy, hc, back) {
  ctx.save(); path(); ctx.clip();
  const y0 = hy - (back ? 9 : 13);
  ctx.beginPath();
  for (let k = 0; k <= 9; k++) { const x = hx - 19 + k * 4; ctx.lineTo(x, y0 + ((x - hx + 3) / 19) ** 2 * 6 + (k % 2 ? 2.8 : -0.8)); }
  for (let k = 9; k >= 0; k--) { const x = hx - 19 + k * 4; ctx.lineTo(x, y0 + ((x - hx + 3) / 19) ** 2 * 6 + (k % 2 ? 4.6 : 1.6)); }
  ctx.closePath(); fill(ctx, shade(hc, 0.45) + 'cc');
  ctx.lineCap = 'round';
  for (const x of (back ? [-18, -12, -6, 0, 6, 12, 18] : [-15, -9, -3, 3, 9, 15])) { ctx.beginPath(); ctx.moveTo(hx + x * 0.5, hy - 20); ctx.quadraticCurveTo(hx + x * 1.05, hy - 6, hx + x * (back ? 0.9 : 1.1) - 1, hy + (back ? 22 : 2)); stroke(ctx, shade(hc, -0.38), 0.8); }
  ctx.restore();
}

function lockPath(ctx, x, y, len, w, bend) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2 - 1 + bend * 0.2, y + len * 0.6, x + bend, y + len);
  ctx.quadraticCurveTo(x + w / 2 + bend * 0.6, y + len * 0.45, x + w / 2, y);
  ctx.closePath();
}

// Haarmasse hinter dem Kopf (vorne: hinter Kopf/Körper; hinten: über dem Kopf gezeichnet)
function drawHairMass(ctx, L, hx, hy, back, sway) {
  const hc = shade(L.hc, back ? 0 : -0.08);
  const sw = sway || 0;
  const mass = (fn) => hairCel(ctx, fn, hc);
  switch (L.hs) {
    case 0:
      if (!back) mass(() => { ctx.beginPath(); ctx.moveTo(hx + 12, hy + 2); ctx.lineTo(hx + 24, hy + 16); ctx.lineTo(hx + 17, hy + 12); ctx.lineTo(hx + 18, hy + 20); ctx.lineTo(hx + 8, hy + 8); ctx.closePath(); });
      break;
    case 1:
      if (back) break;
      mass(() => { ctx.beginPath(); ctx.moveTo(hx - 22, hy - 4); ctx.quadraticCurveTo(hx - 25, hy + 10, hx - 20, hy + 19); ctx.lineTo(hx - 12, hy + 15); ctx.lineTo(hx - 4, hy + 20); ctx.lineTo(hx + 4, hy + 15); ctx.lineTo(hx + 12, hy + 20); ctx.lineTo(hx + 20, hy + 15); ctx.quadraticCurveTo(hx + 25, hy + 10, hx + 22, hy - 4); ctx.closePath(); });
      break;
    case 2:
      mass(() => {
        ctx.beginPath(); ctx.moveTo(hx - 22, hy - 6);
        ctx.quadraticCurveTo(hx - 28 + sw, hy + 26, hx - 22 + sw * 1.6, hy + 58);
        for (const [x, y] of [[-15, 52], [-9, 60], [-3, 53], [3, 61], [9, 53], [15, 59], [22, 51]]) ctx.lineTo(hx + x + sw * 1.6, hy + y);
        ctx.quadraticCurveTo(hx + 28 + sw, hy + 24, hx + 22, hy - 6); ctx.closePath();
      });
      ctx.lineCap = 'round';
      for (const x of [-16, -10, -4, 3, 9, 15]) { ctx.beginPath(); ctx.moveTo(hx + x * 0.8, hy + (back ? 4 : 14)); ctx.quadraticCurveTo(hx + x * 1.1 + sw, hy + 30, hx + x + sw * 1.5, hy + 52); stroke(ctx, shade(hc, -0.3), 0.8); }
      break;
    case 3:
      for (const sg of [-1, 1]) {
        const rx = hx + sg * (back ? 16 : 19), ry = hy - 10;
        mass(() => {
          ctx.beginPath(); ctx.moveTo(rx - 4, ry);
          ctx.quadraticCurveTo(rx + sg * 18, ry + 10, rx + sg * 10 + sw, ry + 34);
          ctx.quadraticCurveTo(rx + sg * 4 + sw * 1.4, ry + 44, rx + sg * 12 + sw * 1.6, ry + 54);
          ctx.quadraticCurveTo(rx + sg * 0 + sw, ry + 46, rx + sg * 1 + sw, ry + 34);
          ctx.quadraticCurveTo(rx + sg * 3, ry + 16, rx + 4, ry + 2); ctx.closePath();
        });
        cel(ctx, () => { ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry - 6); ctx.lineTo(rx - 6, ry + 5); ctx.closePath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 7, ry - 6); ctx.lineTo(rx + 6, ry + 5); ctx.closePath(); }, '#ff5a7a', { dx: 0.8, dy: 0.8, line: 0.6 });
        circ(ctx, rx, ry, 2.2); fill(ctx, '#ff8aa2');
      }
      break;
    case 4: {
      const rx = back ? hx + 1 : hx + 13, ry = hy - 16;
      mass(() => {
        ctx.beginPath(); ctx.moveTo(rx - 5, ry - 2);
        ctx.quadraticCurveTo(rx + 22, ry - 6, rx + 18 + sw, ry + 24);
        ctx.quadraticCurveTo(rx + 16 + sw * 1.5, ry + 40, rx + 9 + sw * 1.8, ry + 52);
        ctx.quadraticCurveTo(rx + 8 + sw, ry + 38, rx + 4 + sw, ry + 26);
        ctx.quadraticCurveTo(rx + 2, ry + 12, rx - 2, ry + 6); ctx.closePath();
      });
      cel(ctx, () => { ctx.beginPath(); ctx.ellipse(rx + 1, ry + 1, 4.2, 3.2, 0.4, 0, Math.PI * 2); }, '#3fa7ff', { dx: 0.8, dy: 0.8, line: 0.6 });
      break;
    }
    case 5:
      for (const [dx, dy, r] of [[-22, 4, 8], [22, 4, 8], [-19, 15, 7.5], [19, 15, 7.5], [-10, 18, 7], [10, 18, 7], [0, 19, 7]]) mass(() => circ(ctx, hx + dx, hy + dy, r));
      break;
  }
}

function headPath(ctx, hx, hy, fx) {
  ctx.beginPath();
  ctx.moveTo(hx - 19, hy - 1);
  ctx.ellipse(hx, hy - 1, 19, 17.5, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(hx + 19, hy + 11, hx + 11 + fx * 0.3, hy + 17.5);
  ctx.quadraticCurveTo(hx + fx + 4, hy + 21.5, hx + fx - 0.5, hy + 21.2);
  ctx.quadraticCurveTo(hx + fx - 8, hy + 19.5, hx - 14, hy + 13);
  ctx.quadraticCurveTo(hx - 19, hy + 8, hx - 19, hy - 1);
  ctx.closePath();
}

function eyePath(ctx, x, y, w, h, male) {
  ctx.beginPath();
  if (male) {
    ctx.moveTo(x - w * 0.5, y - h * 0.12);
    ctx.quadraticCurveTo(x - w * 0.1, y - h * 0.58, x + w * 0.52, y - h * 0.4);
    ctx.quadraticCurveTo(x + w * 0.56, y + h * 0.5, x, y + h * 0.5);
    ctx.quadraticCurveTo(x - w * 0.52, y + h * 0.45, x - w * 0.5, y - h * 0.12);
  } else ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.closePath();
}

function drawEye(ctx, x, y, w, h, col, L, P, far) {
  const male = L.g === 'm';
  if (P.eyes === 'closed' || P.eyes === 'dead') {
    if (P.eyes === 'dead') {
      ctx.beginPath(); ctx.moveTo(x - 3.4, y - 3.4); ctx.lineTo(x + 3.4, y + 3.4); ctx.moveTo(x + 3.4, y - 3.4); ctx.lineTo(x - 3.4, y + 3.4); stroke(ctx, OUT, 1.7);
    } else { ctx.beginPath(); ctx.moveTo(x - w * 0.55, y + 1); ctx.quadraticCurveTo(x, y + 4, x + w * 0.55, y + 1); stroke(ctx, OUT, 1.8); }
    return;
  }
  if (P.eyes === 'happy') { ctx.beginPath(); ctx.moveTo(x - w * 0.55, y + 2.5); ctx.quadraticCurveTo(x, y - 4, x + w * 0.55, y + 2.5); stroke(ctx, OUT, 2); return; }
  if (P.eyes === 'hurt') { ctx.beginPath(); ctx.moveTo(x - w * 0.5, y - 2.5); ctx.lineTo(x + w * 0.45, y + 0.5); ctx.lineTo(x - w * 0.5, y + 3.5); stroke(ctx, OUT, 1.8); return; }
  const hh = P.eyes === 'fierce' ? h * 0.78 : h;
  const yy = P.eyes === 'fierce' ? y + h * 0.1 : y;
  eyePath(ctx, x, yy, w, hh, male); fill(ctx, '#ffffff');
  const ix = x - w * 0.06;
  ctx.save();
  eyePath(ctx, x, yy, w, hh, male); ctx.clip();
  // Iris: oben dunkel, unten leuchtend
  ell(ctx, ix, y + 0.8, w * 0.44, h * 0.47);
  fill(ctx, vgrad(ctx, y - h * 0.45, y + h * 0.5, shade(col, -0.62), shade(col, 0.35)));
  ell(ctx, ix, y + h * 0.28, w * 0.3, h * 0.16); fill(ctx, shade(col, 0.55) + 'aa');
  ell(ctx, ix, y + 1.4, w * 0.19, h * 0.24); fill(ctx, shade(col, -0.8));
  // Schatten des Oberlids
  ctx.beginPath(); ctx.ellipse(x, yy - hh * 0.62, w * 0.7, hh * 0.32, 0, 0, Math.PI * 2); fill(ctx, 'rgba(40,20,40,0.28)');
  ctx.restore();
  // Glanzlichter
  ell(ctx, ix - w * 0.17, y - h * 0.16, w * 0.17, h * 0.15); fill(ctx, '#ffffff');
  circ(ctx, ix + w * 0.17, y + h * 0.2, w * 0.08); fill(ctx, '#ffffffdd');
  // Wimpern / Lidlinie
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (male) { ctx.moveTo(x - w * 0.54, yy - hh * 0.12); ctx.quadraticCurveTo(x - w * 0.1, yy - hh * 0.6, x + w * 0.56, yy - hh * 0.42); }
  else ctx.ellipse(x, yy + 0.5, w * 0.56, hh * 0.53, 0, Math.PI * 1.05, Math.PI * 1.95);
  stroke(ctx, OUT, male ? 2.2 : 2.6);
  if (!male) {
    const ox = far ? x - w * 0.5 : x + w * 0.5, sg = far ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(ox, yy - hh * 0.2); ctx.lineTo(ox + sg * 2.8, yy - hh * 0.42); stroke(ctx, OUT, 1.7);
    ctx.beginPath(); ctx.moveTo(ox - sg * 0.5, yy - hh * 0.05); ctx.lineTo(ox + sg * 2.4, yy - hh * 0.08); stroke(ctx, OUT, 1.2);
  }
  // Unterlid angedeutet
  ctx.beginPath(); ctx.moveTo(x + (far ? -1 : 1) * w * 0.12, yy + hh * 0.52); ctx.lineTo(x + (far ? -1 : 1) * w * 0.42, yy + hh * 0.4); stroke(ctx, shade(OUT, 0.25), 0.7);
}

function drawFace(ctx, L, hx, hy, P, sk) {
  const fx = -3;
  const ey = hy + 6.5;
  const male = L.g === 'm';
  const w = male ? 10.4 : 11.4, h = male ? 11.8 : 14.2;
  const lx = hx - 8.6 + fx, rx = hx + 8.4 + fx;
  // Erröten
  for (const [x, rr] of [[lx - 1, 3.4], [rx + 2.6, 3.8]]) { ell(ctx, x, hy + 14, rr, 1.9); fill(ctx, male ? 'rgba(255,120,120,0.22)' : 'rgba(255,110,140,0.42)'); }
  drawEye(ctx, lx, ey, w * 0.86, h, L.ec, L, P, true);
  drawEye(ctx, rx, ey, w, h, L.ec, L, P, false);
  // Augenbrauen (liegen meist unter dem Pony, schauen aber durch)
  ctx.lineCap = 'round';
  const angry = P.eyes === 'fierce' || P.eyes === 'hurt';
  for (const [x, s] of [[lx, -1], [rx, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x - 3.4, hy - 1.6 + (angry ? -s * 1.4 : 0) + (male ? 0.4 : 0));
    ctx.quadraticCurveTo(x, hy - 3.4, x + 3.4, hy - 2 + (angry ? s * 1.4 : 0));
    stroke(ctx, shade(L.hc, -0.4), male ? 1.6 : 1);
  }
  // Nase
  ctx.beginPath(); ctx.moveTo(hx + fx - 1.4, hy + 13.2); ctx.lineTo(hx + fx - 0.4, hy + 14); stroke(ctx, shade(sk, -0.3), 0.8);
  // Mund
  const mx = hx + fx * 0.9 + 0.5, my = hy + 17.2;
  ctx.beginPath();
  switch (P.mouth) {
    case 'open': ctx.moveTo(mx - 2.6, my - 0.6); ctx.quadraticCurveTo(mx, my + 4.4, mx + 2.6, my - 0.6); ctx.closePath(); fill(ctx, '#a82a38'); ell(ctx, mx, my + 1.6, 1.4, 0.7); fill(ctx, '#ff8a9a'); break;
    case 'o': ell(ctx, mx, my + 0.5, 1.5, 1.8); fill(ctx, '#a82a38'); break;
    case 'cat': ctx.moveTo(mx - 2.6, my); ctx.quadraticCurveTo(mx - 1.3, my + 1.8, mx, my); ctx.quadraticCurveTo(mx + 1.3, my + 1.8, mx + 2.6, my); stroke(ctx, OUT, 1); break;
    case 'wavy': ctx.moveTo(mx - 2.5, my + 1); ctx.lineTo(mx - 1.2, my); ctx.lineTo(mx, my + 1); ctx.lineTo(mx + 1.2, my); ctx.lineTo(mx + 2.5, my + 1); stroke(ctx, OUT, 1); break;
    default: ctx.moveTo(mx - 1.8, my); ctx.quadraticCurveTo(mx, my + 1.4, mx + 1.8, my); stroke(ctx, OUT, 1);
  }
}

function drawHead(ctx, L, P, hx, hy, sk, back) {
  const S = HAIR[L.hs] || HAIR[0];
  const fx = -3;
  // Hals
  cel(ctx, () => rrect(ctx, hx - 3.4 - 1, hy + 15, 6.8, 11, 2), shade(sk, -0.12), { dx: 1, dy: 0, line: 0.6 });
  if (back) {
    cel(ctx, () => ell(ctx, hx, hy, 19.5, 18.5), sk, { dx: 2, dy: 1.6 });
    const cp = () => crownPath(ctx, hx, hy, S, 0, 'nape');
    hairCel(ctx, cp, L.hc);
    // überlappende Strähnen am Hinterkopf
    if (L.hs !== 5) for (const [x, len] of [[-15, 22], [15, 22], [-8, 25], [8, 25], [0, 27]]) {
      hairCel(ctx, () => lockPath(ctx, hx + x, hy - 9, len, 10, x * 0.12), shade(L.hc, Math.abs(x) > 10 ? -0.05 : 0));
    }
    hairShine(ctx, cp, hx, hy, L.hc, true);
    drawHairMass(ctx, L, hx, hy, true, P.sway);
    return;
  }
  cel(ctx, () => headPath(ctx, hx, hy, fx), sk, { dx: -1.6, dy: 0.4, sh: -0.1, line: 0.8 });
  // Ohr
  cel(ctx, () => ell(ctx, hx + 18.2, hy + 5, 3, 4.4), sk, { dx: 1, dy: 0.6, sh: -0.12, line: 0.6 });
  drawFace(ctx, L, hx, hy, P, sk);
  const cp = () => crownPath(ctx, hx, hy, S, fx, 'bangs');
  // Schatten des Ponys auf der Stirn
  ctx.save(); headPath(ctx, hx, hy, fx); ctx.clip();
  ctx.translate(1.2, 2.6); cp(); fill(ctx, 'rgba(90,40,50,0.22)');
  ctx.restore();
  // Strähnen seitlich vor dem Gesicht (Ansatz liegt unter der Haarkappe)
  for (const [sg, len, w, bend] of S.locks) {
    const x = hx + sg * 19 + (sg < 0 ? fx * 0.3 : 0);
    hairCel(ctx, () => lockPath(ctx, x, hy - 8, len + 6, w, bend + sg * 0.5), L.hc);
  }
  hairCel(ctx, cp, L.hc);
  hairShine(ctx, cp, hx, hy, L.hc, false);
}

// ------------------------------------------------------------ Gesamte Figur
function paintFigure(ctx, L, view, anim, t, Pover) {
  const P = Pover || pose(L, anim, t);
  const back = view === 'back';
  const sk = L.sk || '#ffe6d2';
  const B = L.body || DEF_BODY;
  const W = L.weapon;
  const O = outfit(B, sk);
  const long = B.s === 'robe' || B.s === 'vestment';
  const fem = L.g !== 'm';
  const krieger = L.cls === 'krieger';
  const sitY = P.sit ? 15 : 0;

  ctx.save();
  ctx.translate(48, 120);
  ctx.translate(P.lean * 0.5, 0);
  ctx.translate(-48, -120);

  const bob = P.sit ? 0 : P.bob;
  const cx = 48 + P.lean * 0.2;
  const hx = 48 + P.headDx + P.lean * 0.45, hy = HEAD_Y + bob;
  const sy = SH_Y + 2 + bob * 0.7;
  const shw = fem ? 8.4 : 9.6;
  const shL = [cx - shw, sy], shR = [cx + shw, sy];
  const hipY = HIP_Y + bob * 0.4;

  const legs = () => {
    if (P.sit) {
      for (const [hxx, k] of [[cx + 4, 1], [cx - 4, 0]]) {
        const hip = [hxx, hipY + sitY - 1], knee = [hxx - 12, hipY + sitY + 1], ft = [hxx - 13, GROUND - 2];
        if (!long) limb(ctx, [hip, knee], 7, O.pants || B.c);
        cel(ctx, () => taper(ctx, knee, ft, 7.4, 6.4), L.feet?.c || '#7a5232', { dx: 1.2, dy: 0.6 });
        cel(ctx, () => ell(ctx, ft[0] - 2.6, GROUND - 2, 5.2, 2.8), L.feet?.c || '#7a5232', { dx: 1, dy: 0.6 });
      }
      return;
    }
    // hinteres Bein zuerst
    drawLeg(ctx, cx + 4.2, hipY, P.legR[0], P.legR[1], L, O, long);
    drawLeg(ctx, cx - 4.2, hipY, P.legL[0], P.legL[1], L, O, long);
  };

  if (!back) {
    if (B.cape) drawCape(ctx, B.cape, bob, false, P.sway);
    ctx.save(); ctx.translate(0, sitY); drawHairMass(ctx, L, hx, hy, false, P.sway); ctx.restore();
    ctx.save(); ctx.translate(0, sitY);
    const hL = drawArm(ctx, shL[0], shL[1], P.armL, P.bendL, O, sk);
    drawHand(ctx, hL[0], hL[1], O.hand);
    if (krieger) drawShield(ctx, hL[0] - 1, hL[1] - 2, B.c2 || '#2e5fa8', B.c === '#efe2c4' ? '#2e5fa8' : (B.c2 || '#2e5fa8'));
    ctx.restore();
    legs();
    ctx.save(); ctx.translate(0, sitY);
    drawBody(ctx, B, P, false, fem);
    if (B.s === 'plate') pauldron(ctx, shL[0] + 0.5, shL[1] - 2.5, B.c, B.c2, true);
    if (B.s === 'leather') pauldron(ctx, shL[0] + 0.5, shL[1] - 2, B.c2, null, false);
    if (B.s === 'jacket') pauldron(ctx, shL[0] + 0.5, shL[1] - 2.2, B.c, B.c2, false);
    drawHead(ctx, L, P, hx, hy, sk, false);
    drawHat(ctx, L.head, hx, hy, false, -3);
    const [wx, wy] = armJoints(shR[0], shR[1], P.armR, P.bendR)[1];
    drawWeapon(ctx, W, wx, wy, P.wAng, P);
    const hR = drawArm(ctx, shR[0], shR[1], P.armR, P.bendR, O, sk);
    drawHand(ctx, hR[0], hR[1], O.hand);
    if (B.s === 'plate') pauldron(ctx, shR[0] - 0.5, shR[1] - 2.5, B.c, B.c2, true);
    if (B.s === 'jacket') pauldron(ctx, shR[0] - 0.5, shR[1] - 2.2, B.c, B.c2, false);
    ctx.restore();
  } else {
    ctx.save(); ctx.translate(0, sitY);
    const [wx, wy] = armJoints(shR[0], shR[1], P.armR, P.bendR)[1];
    drawWeapon(ctx, W, wx, wy, P.wAng, P);
    const hR = drawArm(ctx, shR[0], shR[1], P.armR, P.bendR, O, sk);
    drawHand(ctx, hR[0], hR[1], O.hand);
    if (krieger) { const hL = drawArm(ctx, shL[0], shL[1], P.armL, P.bendL, O, sk); drawShield(ctx, hL[0] - 1, hL[1] - 1, B.c2 || '#2e5fa8', B.c); }
    ctx.restore();
    legs();
    ctx.save(); ctx.translate(0, sitY);
    drawBody(ctx, B, P, true, fem);
    if (B.cape) drawCape(ctx, B.cape, bob, true, P.sway);
    if (B.s === 'leather') {
      // Köcher auf dem Rücken
      cel(ctx, () => { ctx.beginPath(); ctx.save(); ctx.translate(cx + 2, sy + 9); ctx.rotate(-0.5); ctx.roundRect(-3.4, -12, 6.8, 24, 2); ctx.restore(); }, '#8a5a32', { dx: 1, dy: 0.6 });
      for (const k of [-1.6, 0, 1.6]) { const a = -0.5; const x = cx + 2 + Math.sin(-a) * 13 + k, y = sy + 9 - Math.cos(a) * 13; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.4, y - 4); ctx.lineTo(x - 1.4, y - 4); ctx.closePath(); fill(ctx, '#e74c3c'); }
    }
    if (B.s === 'plate') { pauldron(ctx, shL[0] + 0.5, shL[1] - 2.5, B.c, B.c2, true); pauldron(ctx, shR[0] - 0.5, shR[1] - 2.5, B.c, B.c2, true); }
    if (!krieger) { const hL = drawArm(ctx, shL[0], shL[1], P.armL, P.bendL, O, sk); drawHand(ctx, hL[0], hL[1], O.hand); }
    drawHead(ctx, L, P, hx, hy, sk, true);
    drawHat(ctx, L.head, hx, hy, true, -3);
    ctx.restore();
  }
  ctx.restore();
}

export function renderChibi(L, view, anim, frame) {
  // Auch das 2D-Ersatzbild ignoriert die frühere Frisur im Spielstand.
  L = { ...L, hs: L.g === 'm' ? 0 : 1 };
  const n = ANIMS[anim] || 1;
  const f = frame % n;
  const key = lookKey(L) + view + anim + f;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = Math.round(FW * FS), H = Math.round(FH * FS);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  if (anim === 'dead') {
    // liegend, Augen zu: Figur gedreht und verkleinert, damit sie in den Rahmen passt
    const tmp = makeCanvas(W, H);
    const tctx = tmp.getContext('2d');
    tctx.scale(FS, FS);
    const P0 = pose(L, 'idle', 0);
    P0.eyes = 'dead'; P0.mouth = 'wavy'; P0.armL = 0.5; P0.armR = 0.6;
    paintFigure(tctx, L, 'front', 'idle', 0, P0);
    ctx.translate(W / 2, H * 0.84);
    ctx.rotate(-Math.PI / 2 + 0.08);
    ctx.scale(0.66, 0.66);
    ctx.drawImage(tmp, -W * 0.5, -H * 0.5);
  } else {
    ctx.scale(FS, FS);
    paintFigure(ctx, L, view, anim, f / n);
  }
  const out = outline(c, 1.3 * FS);
  if (anim === 'hurt') {
    const o = out.getContext('2d');
    o.globalCompositeOperation = 'source-atop';
    o.fillStyle = 'rgba(255,80,80,0.35)';
    o.fillRect(0, 0, W, H);
    o.globalCompositeOperation = 'source-over';
  }
  cache.set(key, out);
  return out;
}

// Kopfporträt (für Statusfenster, Gruppenrahmen)
export function renderPortrait(L, size = 96) {
  const fr = renderChibi(L, 'front', 'idle', 0);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const s = FS;
  ctx.drawImage(fr, 15 * s, 12 * s, 64 * s, 64 * s, 0, size * 0.06, size, size);
  return c;
}
