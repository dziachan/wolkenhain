// Prozedural gezeichnete Chibi-Anime-Figuren (große Köpfe, große Augen, dunkle Outline).
// Ansichten: 'front' (3/4 nach vorne-links) und 'back' (3/4 nach hinten-links). Rechts = gespiegelt.
import { shade, ell, circ, rrect, fill, stroke, vgrad, rgrad, makeCanvas, outline, LRU } from './paint.js';

export const FW = 96, FH = 128;   // logische Rahmengröße
export const FS = 1.6;            // Auflösungsfaktor
export const ANIMS = { idle: 6, walk: 8, attack: 6, cast: 4, sit: 1, dead: 1, hurt: 1 };

const cache = new LRU(900);
const DEF_BODY = { s: 'shirt', c: '#efe2c4', c2: '#8a6a45' };
const OUT = '#2a1810';

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function lookKey(L) {
  return JSON.stringify([L.hs, L.hc, L.ec, L.sk, L.g, L.body, L.head, L.weapon, L.feet, L.cls]);
}

// ------------------------------------------------------------ Pose
function pose(L, anim, t) {
  const w = L.weapon?.w || 'fist';
  const ranged = w === 'bow' || w === 'staff' || w === 'scepter';
  const P = { bob: 0, headDx: 0, lean: 0, legL: [0, 0], legR: [0, 0], armL: 0.2, armR: 0.25, wAng: -0.25, mouth: 'smile', eyes: 'open', sit: false, glow: 0, pull: 0 };
  const ph = t * Math.PI * 2;
  switch (anim) {
    case 'idle':
      P.bob = Math.sin(ph) * 0.9;
      P.armL = 0.18 + Math.sin(ph) * 0.05;
      P.armR = 0.25 - Math.sin(ph) * 0.05;
      if (t > 0.8 && t < 0.97) P.eyes = 'closed';
      break;
    case 'walk': {
      const s = Math.sin(ph);
      P.bob = -Math.abs(Math.sin(ph)) * 2.4 + 1;
      P.legL = [s * 3.2, Math.max(0, s) * 3.5];
      P.legR = [-s * 3.2, Math.max(0, -s) * 3.5];
      P.armL = 0.2 - s * 0.55;
      P.armR = 0.25 + s * 0.55;
      P.wAng = -0.25 + s * 0.25;
      P.lean = -1;
      break;
    }
    case 'attack': {
      P.mouth = 'open';
      if (w === 'bow') {
        const k = t < 0.5 ? ease(t / 0.5) : 1 - ease((t - 0.5) / 0.5) * 0.6;
        P.armR = lerp(0.25, 1.55, k);
        P.armL = lerp(0.2, 1.45, k);
        P.wAng = lerp(-0.25, 0, k);
        P.pull = t < 0.55 ? k : 0;
        P.lean = -1.5 * k;
      } else if (ranged) {
        const k = t < 0.4 ? ease(t / 0.4) : 1 - ease((t - 0.4) / 0.6);
        P.armR = lerp(0.25, 2.0, k);
        P.wAng = lerp(-0.25, 0.7, k);
        P.armL = lerp(0.2, 0.9, k);
        P.glow = k;
        P.lean = -2 * k;
      } else {
        if (t < 0.35) { const k = ease(t / 0.35); P.armR = lerp(0.25, 2.7, k); P.wAng = lerp(-0.25, -1.5, k); P.lean = lerp(0, 1.5, k); }
        else if (t < 0.6) { const k = ease((t - 0.35) / 0.25); P.armR = lerp(2.7, 0.85, k); P.wAng = lerp(-1.5, 2.4, k); P.lean = lerp(1.5, -3, k); }
        else { const k = ease((t - 0.6) / 0.4); P.armR = lerp(0.85, 0.25, k); P.wAng = lerp(2.4, -0.25, k); P.lean = lerp(-3, 0, k); }
        P.armL = 0.2 + P.lean * -0.08;
        P.legL = [-P.lean * 0.6, 0];
      }
      break;
    }
    case 'cast':
      P.armL = 2.6 + Math.sin(ph) * 0.15;
      P.armR = 2.5 - Math.sin(ph) * 0.15;
      P.wAng = 0.15;
      P.bob = -1 + Math.sin(ph) * 0.8;
      P.glow = 0.6 + Math.sin(ph) * 0.4;
      P.mouth = 'o';
      break;
    case 'sit':
      P.sit = true;
      P.bob = 9;
      P.armL = 0.5;
      P.armR = 0.55;
      P.wAng = 1.3;
      P.eyes = 'happy';
      P.mouth = 'cat';
      break;
    case 'hurt':
      P.lean = 2.5;
      P.eyes = 'hurt';
      P.mouth = 'wavy';
      P.armL = 0.6;
      P.armR = 0.6;
      break;
  }
  return P;
}

// ------------------------------------------------------------ Körperteile
function drawLeg(ctx, x, top, dx, lift, feet, sk, robe) {
  const fy = 119 - lift;
  if (!robe) {
    rrect(ctx, x - 3.6 + dx * 0.5, top, 7.2, fy - top - 3, 3);
    fill(ctx, vgrad(ctx, top, fy, shade(sk, -0.05), shade(sk, -0.18)));
  }
  // Stiefel
  const bc = feet?.c || '#7a5232';
  rrect(ctx, x - 4.4 + dx, fy - 8, 8.6, 8, [3, 3, 2.5, 2.5]);
  fill(ctx, vgrad(ctx, fy - 8, fy, shade(bc, 0.15), shade(bc, -0.2)));
  rrect(ctx, x - 5.4 + dx, fy - 2.6, 9.8, 3, 1.5);
  fill(ctx, shade(bc, -0.35));
}

function armPos(sx, sy, ang, len) {
  return [sx - Math.sin(ang) * len, sy + Math.cos(ang) * len];
}

function drawArm(ctx, sx, sy, ang, sleeve, sk) {
  const [hx, hy] = armPos(sx, sy, ang, 12.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(lerp(sx, hx, 0.62), lerp(sy, hy, 0.62));
  stroke(ctx, sleeve, 7);
  ctx.beginPath();
  ctx.moveTo(lerp(sx, hx, 0.55), lerp(sy, hy, 0.55));
  ctx.lineTo(hx, hy);
  stroke(ctx, sk, 5.6);
  return [hx, hy];
}

function drawHand(ctx, x, y, sk) {
  circ(ctx, x, y, 3.4);
  fill(ctx, sk);
}

function drawWeapon(ctx, W, hx, hy, ang, P) {
  if (!W) return;
  const s = W.size || 1;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-ang);
  if (W.glow) { ctx.shadowColor = W.glow; ctx.shadowBlur = 6 + P.glow * 6; }
  const c = W.c, c2 = W.c2 || '#7a5232';
  switch (W.w) {
    case 'sword': {
      const L = 25 * s;
      rrect(ctx, -1.6, -2, 3.2, 8, 1.2); fill(ctx, shade(c2, -0.2));
      circ(ctx, 0, 6.8, 2.2); fill(ctx, shade(c2, 0.1));
      rrect(ctx, -6.5, -4.8, 13, 3.2, 1.5); fill(ctx, c2);
      ctx.beginPath();
      ctx.moveTo(-2.9, -5);
      ctx.lineTo(-2.9, -5 - L * 0.82);
      ctx.lineTo(0, -5 - L);
      ctx.lineTo(2.9, -5 - L * 0.82);
      ctx.lineTo(2.9, -5);
      ctx.closePath();
      const g = ctx.createLinearGradient(-3, 0, 3, 0);
      g.addColorStop(0, shade(c, 0.5)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, -0.3));
      fill(ctx, g);
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -5 - L * 0.8); stroke(ctx, shade(c, -0.2), 0.8);
      break;
    }
    case 'club': {
      ctx.beginPath();
      ctx.moveTo(-1.8, 5); ctx.lineTo(-3.6, -16); ctx.quadraticCurveTo(0, -21, 3.6, -16); ctx.lineTo(1.8, 5); ctx.closePath();
      fill(ctx, vgrad(ctx, -20, 5, shade(c, 0.15), shade(c, -0.15)));
      circ(ctx, -1, -11, 1.1); fill(ctx, shade(c, -0.35));
      circ(ctx, 1.4, -6, 0.9); fill(ctx, shade(c, -0.35));
      rrect(ctx, -2.2, 0, 4.4, 4, 1); fill(ctx, c2);
      break;
    }
    case 'staff': {
      rrect(ctx, -1.6, -30, 3.2, 46, 1.5);
      fill(ctx, vgrad(ctx, -30, 16, shade(c, 0.2), shade(c, -0.25)));
      ctx.beginPath(); ctx.moveTo(-4.5, -30); ctx.quadraticCurveTo(-6, -38, -1.5, -40); ctx.moveTo(4.5, -30); ctx.quadraticCurveTo(6, -38, 1.5, -40);
      stroke(ctx, shade(c, -0.1), 1.8);
      ctx.shadowColor = W.glow || c2; ctx.shadowBlur = 8 + P.glow * 10;
      circ(ctx, 0, -35, 5.2); fill(ctx, rgrad(ctx, 0, -35, 5.2, shade(c2, 0.6), c2, -1.5, -37));
      ctx.shadowBlur = 0;
      circ(ctx, -1.6, -36.6, 1.4); fill(ctx, '#ffffffcc');
      break;
    }
    case 'bow': {
      ctx.rotate(ang); // Bogen bleibt aufrecht
      const pull = P.pull * 6;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(-13, 0, 0, 17);
      stroke(ctx, c, 3.2);
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(-13, 0, 0, 17);
      stroke(ctx, shade(c, 0.35), 1.1);
      ctx.beginPath(); ctx.moveTo(0, -16.5); ctx.lineTo(1.2 + pull, 0); ctx.lineTo(0, 16.5);
      stroke(ctx, '#f6f0e0', 0.8);
      rrect(ctx, -7.6, -3, 3.4, 6, 1); fill(ctx, c2);
      if (P.pull > 0.2) { ctx.beginPath(); ctx.moveTo(1.2 + pull, 0); ctx.lineTo(-16, 0); stroke(ctx, '#c9a46a', 1.2); ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-13, -2); ctx.lineTo(-13, 2); ctx.closePath(); fill(ctx, '#dfe6ee'); }
      break;
    }
    case 'scepter': {
      rrect(ctx, -1.4, -15, 2.8, 22, 1.2);
      fill(ctx, vgrad(ctx, -15, 7, shade(c, 0.2), shade(c, -0.2)));
      ctx.beginPath();
      ctx.moveTo(-7, -18); ctx.quadraticCurveTo(-3, -16, 0, -14); ctx.quadraticCurveTo(3, -16, 7, -18); ctx.quadraticCurveTo(3, -19, 0, -17); ctx.quadraticCurveTo(-3, -19, -7, -18);
      fill(ctx, shade(c, 0.1));
      ctx.shadowColor = W.glow || c2; ctx.shadowBlur = 6 + P.glow * 10;
      circ(ctx, 0, -21, 4.2); fill(ctx, rgrad(ctx, 0, -21, 4.2, shade(c2, 0.6), c2, -1, -22.5));
      ctx.shadowBlur = 0;
      circ(ctx, -1.2, -22.3, 1.1); fill(ctx, '#ffffffcc');
      break;
    }
  }
  ctx.restore();
}

function drawShield(ctx, x, y, c, c2) {
  circ(ctx, x, y, 8.2);
  fill(ctx, rgrad(ctx, x, y, 8.2, shade(c, 0.35), shade(c, -0.15), x - 2, y - 3));
  circ(ctx, x, y, 8.2); stroke(ctx, '#c9a46a', 1.6);
  circ(ctx, x, y, 2.4); fill(ctx, '#f3d27a');
  ctx.beginPath(); ctx.moveTo(x, y - 6.5); ctx.lineTo(x, y + 6.5); stroke(ctx, shade(c2, 0.1), 1.4);
}

function drawCape(ctx, cape, bob, back) {
  const top = 80 + bob;
  ctx.beginPath();
  ctx.moveTo(36, top);
  ctx.quadraticCurveTo(29, 96, back ? 30 : 33, 113);
  ctx.quadraticCurveTo(38, 110, 42, 114);
  ctx.quadraticCurveTo(48, 111, 54, 114);
  ctx.quadraticCurveTo(58, 110, back ? 66 : 63, 113);
  ctx.quadraticCurveTo(67, 96, 60, top);
  ctx.closePath();
  fill(ctx, vgrad(ctx, top, 114, shade(cape, 0.1), shade(cape, -0.25)));
  if (back) {
    ctx.beginPath(); ctx.moveTo(44, top + 6); ctx.lineTo(42, 112); ctx.moveTo(52, top + 6); ctx.lineTo(54, 112);
    stroke(ctx, shade(cape, -0.3), 1);
  }
}

function torsoPath(ctx, y, long) {
  ctx.beginPath();
  if (long) {
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(36, y, 36.5, y + 6);
    ctx.lineTo(33, 114);
    ctx.quadraticCurveTo(48, 117, 63, 114);
    ctx.lineTo(59.5, y + 6);
    ctx.quadraticCurveTo(60, y, 56, y);
  } else {
    ctx.moveTo(40, y);
    ctx.quadraticCurveTo(36, y, 36.5, y + 6);
    ctx.lineTo(37, y + 19);
    ctx.quadraticCurveTo(48, y + 24, 59, y + 19);
    ctx.lineTo(59.5, y + 6);
    ctx.quadraticCurveTo(60, y, 56, y);
  }
  ctx.closePath();
}

function drawBody(ctx, B, P, back) {
  const y = 79 + P.bob * 0.7;
  const c = B.c, c2 = B.c2 || shade(c, -0.3);
  const long = B.s === 'robe' || B.s === 'vestment';
  torsoPath(ctx, y, long);
  fill(ctx, vgrad(ctx, y, long ? 114 : y + 22, shade(c, 0.12), shade(c, -0.18)));
  ctx.save();
  torsoPath(ctx, y, long);
  ctx.clip();
  // seitliche Schattierung
  ctx.fillStyle = 'rgba(60,30,60,0.12)';
  ctx.fillRect(53, y, 12, 40);
  switch (B.s) {
    case 'shirt':
      if (!back) { ctx.beginPath(); ctx.moveTo(44, y); ctx.lineTo(48, y + 6); ctx.lineTo(52, y); fill(ctx, c2); }
      ctx.fillStyle = shade(c2, -0.1); ctx.fillRect(36, y + 14, 24, 3.2);
      if (!back) { rrect(ctx, 46, y + 13.4, 4.4, 4.4, 1); fill(ctx, '#f3d27a'); }
      break;
    case 'vest':
      ctx.fillStyle = c2; ctx.fillRect(44, y, 8, 24);
      if (back) { ctx.fillStyle = c; ctx.fillRect(36, y, 24, 24); }
      else { for (const yy of [y + 6, y + 11]) { circ(ctx, 48, yy, 1); fill(ctx, shade(c, -0.4)); } }
      ctx.fillStyle = shade(c, -0.35); ctx.fillRect(36, y + 15, 24, 3);
      break;
    case 'jacket':
      if (!back) {
        ctx.beginPath(); ctx.moveTo(41, y); ctx.lineTo(48, y + 9); ctx.lineTo(55, y); ctx.lineTo(52, y); ctx.lineTo(48, y + 5); ctx.lineTo(44, y); fill(ctx, c2);
        for (const yy of [y + 11, y + 15]) { circ(ctx, 48, yy, 1.1); fill(ctx, '#f3d27a'); }
        ctx.beginPath(); ctx.moveTo(48, y + 9); ctx.lineTo(48, y + 24); stroke(ctx, shade(c, -0.3), 0.8);
      }
      ctx.fillStyle = c2; ctx.fillRect(36, y + 19, 24, 3);
      break;
    case 'plate': {
      const g = ctx.createLinearGradient(37, 0, 59, 0);
      g.addColorStop(0, shade(c, -0.1)); g.addColorStop(0.4, shade(c, 0.45)); g.addColorStop(1, shade(c, -0.3));
      ctx.fillStyle = g; ctx.fillRect(36, y, 24, 24);
      for (const yy of [y + 8, y + 13]) { ctx.beginPath(); ctx.moveTo(37, yy); ctx.quadraticCurveTo(48, yy + 2.5, 59, yy); stroke(ctx, shade(c, -0.35), 0.8); }
      ctx.fillStyle = c2; ctx.fillRect(45, y + 2, 6, 24);
      break;
    }
    case 'robe':
      if (!back) { ctx.fillStyle = c2; ctx.fillRect(46.5, y + 4, 3, 40); ctx.beginPath(); ctx.moveTo(43, y); ctx.lineTo(48, y + 7); ctx.lineTo(53, y); fill(ctx, c2); }
      ctx.fillStyle = c2; ctx.fillRect(30, 110, 40, 6);
      ctx.fillStyle = shade(c2, -0.15); ctx.fillRect(36, y + 15, 24, 2.6);
      break;
    case 'leather':
      if (!back) {
        ctx.beginPath(); ctx.moveTo(38, y + 1); ctx.lineTo(58, y + 16); stroke(ctx, c2, 3);
        for (const xx of [41, 45, 49]) { circ(ctx, xx + (xx - 41) * 0.2, y + 3.2 + (xx - 41) * 0.75, 0.9); fill(ctx, '#f3d27a'); }
      } else { ctx.beginPath(); ctx.moveTo(58, y + 1); ctx.lineTo(38, y + 16); stroke(ctx, c2, 3); }
      ctx.fillStyle = shade(c2, -0.3); ctx.fillRect(36, y + 16, 24, 3);
      break;
    case 'vestment':
      ctx.fillStyle = c2; ctx.fillRect(39, y, 3.4, 40); ctx.fillRect(53.6, y, 3.4, 40);
      ctx.fillRect(30, 110.5, 40, 5);
      if (!back) {
        circ(ctx, 48, y + 9, 3.6); fill(ctx, c2);
        circ(ctx, 48, y + 9, 1.8); fill(ctx, shade(c2, 0.6));
      }
      break;
  }
  ctx.restore();
  if (B.s === 'plate') {
    for (const sx of [36.5, 59.5]) { ell(ctx, sx, y + 3.2, 6.4, 5); fill(ctx, rgrad(ctx, sx, y + 3, 6.4, shade(c, 0.5), shade(c, -0.15), sx - 2, y + 1)); }
  }
}

// ------------------------------------------------------------ Kopf & Haare
const HAIR_STYLES = ['Strubbel', 'Bob', 'Lang', 'Zöpfe', 'Zopf', 'Wuschel'];
export { HAIR_STYLES };

function hairFill(ctx, hc, y0, y1) {
  return vgrad(ctx, y0, y1, shade(hc, 0.18), shade(hc, -0.18));
}

function drawHairBack(ctx, L, hx, hy, back) {
  const hc = L.hc;
  ctx.save();
  switch (L.hs) {
    case 0: // Strubbel-Zacken hinten
      ctx.beginPath();
      for (const [a, len] of [[-2.6, 9], [-2.1, 11], [-1.6, 10], [-1.0, 11], [-0.5, 9], [0.0, 7]]) {
        const bx = hx + Math.cos(a) * 22, by = hy - 4 + Math.sin(a) * 18;
        ctx.moveTo(hx + Math.cos(a - 0.22) * 20, hy - 4 + Math.sin(a - 0.22) * 16);
        ctx.lineTo(bx + Math.cos(a) * len * 0.6, by + Math.sin(a) * len * 0.6);
        ctx.lineTo(hx + Math.cos(a + 0.22) * 20, hy - 4 + Math.sin(a + 0.22) * 16);
      }
      fill(ctx, shade(hc, -0.1));
      break;
    case 1:
      ell(ctx, hx, hy + 5, 26.5, 22); fill(ctx, shade(hc, -0.12));
      break;
    case 2:
      ctx.beginPath();
      ctx.moveTo(hx - 25, hy - 4);
      ctx.quadraticCurveTo(hx - 30, hy + 26, hx - 22, hy + 44);
      ctx.quadraticCurveTo(hx, hy + 50, hx + 22, hy + 44);
      ctx.quadraticCurveTo(hx + 30, hy + 26, hx + 25, hy - 4);
      ctx.closePath();
      fill(ctx, hairFill(ctx, shade(hc, -0.08), hy - 4, hy + 48));
      break;
    case 3: // Zöpfe
      for (const sgn of [-1, 1]) {
        const tx = hx + sgn * 25;
        ctx.beginPath();
        ctx.moveTo(tx - 5, hy - 6);
        ctx.quadraticCurveTo(tx + sgn * 14, hy + 12, tx + sgn * 6, hy + 34);
        ctx.quadraticCurveTo(tx + sgn * 2, hy + 40, tx - sgn * 2, hy + 36);
        ctx.quadraticCurveTo(tx + sgn * 4, hy + 16, tx + 5 * -sgn, hy + 2);
        ctx.closePath();
        fill(ctx, hairFill(ctx, hc, hy - 6, hy + 40));
        ell(ctx, tx + sgn * 1, hy - 2, 4.5, 3.4); fill(ctx, '#ff5a7a');
      }
      break;
    case 4: { // Pferdeschwanz (auf der abgewandten Seite)
      const sx = back ? hx : hx + 18;
      ctx.beginPath();
      ctx.moveTo(sx - 5, hy - 16);
      ctx.quadraticCurveTo(sx + 16, hy - 8, sx + 10, hy + 22);
      ctx.quadraticCurveTo(sx + 6, hy + 34, sx + 1, hy + 30);
      ctx.quadraticCurveTo(sx + 6, hy + 8, sx + 2, hy - 8);
      ctx.closePath();
      fill(ctx, hairFill(ctx, hc, hy - 16, hy + 34));
      break;
    }
    case 5: // Wuschel
      for (const [dx, dy, r] of [[-22, 2, 9], [22, 2, 9], [-18, 14, 8], [18, 14, 8], [-24, -10, 8], [24, -10, 8]]) { circ(ctx, hx + dx, hy + dy, r); fill(ctx, shade(hc, -0.12)); }
      break;
  }
  ctx.restore();
}

function bangsPath(ctx, L, hx, hy, fx) {
  // Haarkappe: Bogen über den Kopf, unten die Ponykante
  ctx.beginPath();
  ctx.ellipse(hx, hy - 4, 25.5, 21, 0, Math.PI, Math.PI * 2);
  const b = fx * 0.6;
  switch (L.hs) {
    case 0:
      ctx.lineTo(hx + 25, hy + 9);
      for (const [x, y] of [[19, -1], [16, 9], [10, -2], [6, 10], [0, -1], [-4, 9], [-10, -1], [-14, 8], [-20, -2], [-25, 9]]) ctx.lineTo(hx + x + b, hy + y);
      break;
    case 1:
      ctx.lineTo(hx + 25.5, hy + 2);
      for (let x = 22; x >= -24; x -= 7.6) ctx.quadraticCurveTo(hx + x - 3.8 + b, hy + 7, hx + x - 7.6 + b, hy + 2.5);
      break;
    case 2:
      ctx.lineTo(hx + 25, hy + 6);
      ctx.quadraticCurveTo(hx + 14 + b, hy + 2, hx + 6 + b, hy + 8);
      ctx.quadraticCurveTo(hx + 4 + b, hy - 6, hx + 1 + b, hy - 8);
      ctx.quadraticCurveTo(hx - 6 + b, hy + 2, hx - 14 + b, hy + 4);
      ctx.quadraticCurveTo(hx - 20 + b, hy + 1, hx - 25, hy + 6);
      break;
    case 3:
      ctx.lineTo(hx + 25, hy + 6);
      for (const [x, y, cx] of [[12, 3, 19], [3, 7, 8], [-7, 4, -2], [-16, 7, -12], [-25, 5, -21]]) ctx.quadraticCurveTo(hx + cx + b, hy + y + 5, hx + x + b, hy + y - 3);
      break;
    case 4:
      ctx.lineTo(hx + 25, hy + 2);
      ctx.quadraticCurveTo(hx + 10 + b, hy - 2, hx - 2 + b, hy + 4);
      ctx.quadraticCurveTo(hx - 12 + b, hy + 9, hx - 20 + b, hy + 11);
      ctx.quadraticCurveTo(hx - 24, hy + 6, hx - 25.5, hy + 4);
      break;
    case 5:
      ctx.lineTo(hx + 25.5, hy + 3);
      for (let x = 21; x >= -26; x -= 7) ctx.arc(hx + x - 3.5 + b, hy + 3, 3.8, 0, Math.PI, false);
      break;
  }
  ctx.closePath();
}

function drawHairFront(ctx, L, hx, hy, fx) {
  const hc = L.hc;
  bangsPath(ctx, L, hx, hy, fx);
  fill(ctx, hairFill(ctx, hc, hy - 25, hy + 10));
  // Glanzlicht
  ctx.save();
  bangsPath(ctx, L, hx, hy, fx);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(hx - 2, hy - 12, 20, 9, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = shade(hc, 0.45) + 'bb';
  ctx.stroke();
  ctx.restore();
  // seitliche Strähnen vorne
  const lock = (sgn, len) => {
    const x = hx + sgn * 23;
    ctx.beginPath();
    ctx.moveTo(x - sgn * 4, hy - 2);
    ctx.quadraticCurveTo(x + sgn * 3, hy + len * 0.5, x + sgn * 1, hy + len);
    ctx.quadraticCurveTo(x - sgn * 3, hy + len * 0.6, x - sgn * 5, hy + 4);
    ctx.closePath();
    fill(ctx, hairFill(ctx, hc, hy, hy + len));
  };
  if (L.hs === 1) { lock(-1, 18); lock(1, 18); }
  if (L.hs === 2) { lock(-1, 30); lock(1, 26); }
  if (L.hs === 3 || L.hs === 0 || L.hs === 4) { lock(-1, 12); lock(1, 10); }
  if (L.hs === 5) for (const [dx, dy] of [[-23, 6], [23, 6]]) { circ(ctx, hx + dx, hy + dy, 5); fill(ctx, hc); }
  if (L.hs === 0) {
    // Antenne / Ahoge
    ctx.beginPath(); ctx.moveTo(hx + 2, hy - 24); ctx.quadraticCurveTo(hx + 10, hy - 36, hx + 14, hy - 30);
    ctx.quadraticCurveTo(hx + 8, hy - 30, hx + 5, hy - 23); fill(ctx, hc);
  }
}

function drawHairBackView(ctx, L, hx, hy) {
  const hc = L.hc;
  ell(ctx, hx, hy - 1, 25.8, 22.5);
  fill(ctx, hairFill(ctx, hc, hy - 24, hy + 20));
  ctx.save();
  ell(ctx, hx, hy - 1, 25.8, 22.5);
  ctx.clip();
  ctx.beginPath(); ctx.ellipse(hx, hy - 10, 18, 8, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 3; ctx.strokeStyle = shade(hc, 0.45) + 'aa'; ctx.stroke();
  for (const dx of [-12, -4, 5, 13]) { ctx.beginPath(); ctx.moveTo(hx + dx, hy - 8); ctx.quadraticCurveTo(hx + dx * 1.2, hy + 8, hx + dx * 1.1, hy + 20); stroke(ctx, shade(hc, -0.25), 0.8); }
  ctx.restore();
  if (L.hs === 0) {
    ctx.beginPath();
    for (let k = 0; k < 7; k++) { const x = hx - 21 + k * 7; ctx.moveTo(x - 3.5, hy + 16); ctx.lineTo(x, hy + 23); ctx.lineTo(x + 3.5, hy + 16); }
    fill(ctx, hc);
  }
  if (L.hs === 1) { rrect(ctx, hx - 25, hy, 50, 20, 9); fill(ctx, hairFill(ctx, hc, hy, hy + 20)); }
  if (L.hs === 5) for (const [dx, dy] of [[-20, 14], [-7, 18], [7, 18], [20, 14]]) { circ(ctx, hx + dx, hy + dy, 7); fill(ctx, hc); }
}

function drawEye(ctx, x, y, w, h, col, L, P, far) {
  const female = L.g !== 'm';
  if (P.eyes === 'closed' || P.eyes === 'dead') {
    if (P.eyes === 'dead') {
      ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); stroke(ctx, OUT, 1.6);
    } else { ctx.beginPath(); ctx.moveTo(x - w * 0.5, y + 1); ctx.quadraticCurveTo(x, y + 3.5, x + w * 0.5, y + 1); stroke(ctx, OUT, 1.6); }
    return;
  }
  if (P.eyes === 'happy') { ctx.beginPath(); ctx.moveTo(x - w * 0.5, y + 2); ctx.quadraticCurveTo(x, y - 3.5, x + w * 0.5, y + 2); stroke(ctx, OUT, 1.8); return; }
  if (P.eyes === 'hurt') { ctx.beginPath(); ctx.moveTo(x - w * 0.45, y - 2); ctx.lineTo(x + w * 0.4, y + 0.5); ctx.lineTo(x - w * 0.45, y + 3); stroke(ctx, OUT, 1.6); return; }
  ell(ctx, x, y, w * 0.5, h * 0.5); fill(ctx, '#ffffff');
  const ix = x - 0.9;
  ctx.save();
  ell(ctx, x, y, w * 0.5, h * 0.5); ctx.clip();
  ell(ctx, ix, y + 0.8, w * 0.43, h * 0.46);
  fill(ctx, vgrad(ctx, y - h * 0.45, y + h * 0.5, shade(col, -0.55), shade(col, 0.25)));
  ell(ctx, ix, y + 1.2, w * 0.2, h * 0.24); fill(ctx, shade(col, -0.75));
  ctx.restore();
  circ(ctx, ix - w * 0.16, y - h * 0.17, w * 0.17); fill(ctx, '#ffffff');
  circ(ctx, ix + w * 0.14, y + h * 0.2, w * 0.08); fill(ctx, '#ffffffdd');
  // Wimpernlinie
  ctx.beginPath();
  ctx.ellipse(x, y + 0.5, w * 0.55, h * 0.52, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineCap = 'round';
  stroke(ctx, OUT, female ? 2.4 : 1.9);
  if (female) {
    const ox = far ? x - w * 0.52 : x + w * 0.52;
    const sgn = far ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(ox, y - h * 0.18); ctx.lineTo(ox + sgn * 2.4, y - h * 0.38); stroke(ctx, OUT, 1.6);
  }
}

function drawFace(ctx, L, hx, hy, P) {
  const fx = -3.6;
  const ey = hy + 5;
  const female = L.g !== 'm';
  const w = female ? 9.6 : 8.8, h = female ? 12.4 : 10.8;
  const lx = hx - 9 + fx, rx = hx + 9 + fx;
  // Erröten
  for (const [x, rr] of [[lx - 1.5, 3.6], [rx + 2.5, 4]]) { ell(ctx, x, hy + 12.5, rr, 2.2); fill(ctx, female ? 'rgba(255,120,140,0.42)' : 'rgba(255,120,120,0.25)'); }
  drawEye(ctx, lx, ey, w * 0.88, h, L.ec, L, P, true);
  drawEye(ctx, rx, ey, w, h, L.ec, L, P, false);
  // Augenbrauen
  ctx.lineCap = 'round';
  for (const [x, s] of [[lx, -1], [rx, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x - 3.2, hy - 4 + (P.eyes === 'hurt' ? s * -1 : 0));
    ctx.quadraticCurveTo(x, hy - 5.6, x + 3.2, hy - 4.2 + (P.eyes === 'hurt' ? s : 0));
    stroke(ctx, shade(L.hc, -0.35), female ? 1.1 : 1.6);
  }
  // Mund
  const mx = hx + fx * 0.9, my = hy + 14.2;
  ctx.beginPath();
  switch (P.mouth) {
    case 'open': ell(ctx, mx, my + 0.5, 2.6, 2.2); fill(ctx, '#b8323e'); ell(ctx, mx, my + 1.6, 1.6, 0.8); fill(ctx, '#ff8a9a'); break;
    case 'o': ell(ctx, mx, my + 0.5, 1.6, 1.8); fill(ctx, '#b8323e'); break;
    case 'cat': ctx.moveTo(mx - 2.6, my); ctx.quadraticCurveTo(mx - 1.3, my + 1.8, mx, my); ctx.quadraticCurveTo(mx + 1.3, my + 1.8, mx + 2.6, my); stroke(ctx, OUT, 1); break;
    case 'wavy': ctx.moveTo(mx - 2.5, my + 1); ctx.lineTo(mx - 1.2, my); ctx.lineTo(mx, my + 1); ctx.lineTo(mx + 1.2, my); ctx.lineTo(mx + 2.5, my + 1); stroke(ctx, OUT, 1); break;
    default: ctx.moveTo(mx - 2, my); ctx.quadraticCurveTo(mx, my + 1.8, mx + 2, my); stroke(ctx, OUT, 1.1);
  }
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

// ------------------------------------------------------------ Gesamte Figur
function paintFigure(ctx, L, view, anim, t) {
  const P = pose(L, anim, t);
  const back = view === 'back';
  const sk = L.sk || '#ffe6d2';
  const B = L.body || DEF_BODY;
  const W = L.weapon;
  const long = B.s === 'robe' || B.s === 'vestment';
  const sleeve = B.s === 'plate' ? shade(B.c, 0.1) : B.c;
  const krieger = L.cls === 'krieger';

  ctx.save();
  ctx.translate(48, 120);
  ctx.translate(P.lean * 0.5, 0);
  ctx.translate(-48, -120);

  const bob = P.bob;
  const hx = 48 + P.headDx + P.lean * 0.4, hy = 57 + bob;
  const shL = [37.5 + P.lean * 0.2, 83 + bob * 0.7], shR = [58.5 + P.lean * 0.2, 83 + bob * 0.7];

  if (B.cape && !back) drawCape(ctx, B.cape, bob, false);
  if (!back) drawHairBack(ctx, L, hx, hy, false);

  if (back) {
    // Waffenarm hinter dem Körper
    const [wx, wy] = armPos(shR[0], shR[1], P.armR, 12.5);
    drawWeapon(ctx, W, wx, wy, P.wAng, P);
    drawArm(ctx, shR[0], shR[1], P.armR, sleeve, sk);
    if (krieger) { const [sx, sy] = armPos(shL[0], shL[1], P.armL, 12.5); drawArm(ctx, shL[0], shL[1], P.armL, sleeve, sk); drawShield(ctx, sx - 1, sy - 1, B.c2 || '#2e5fa8', B.c); }
  }

  // Beine
  if (P.sit) {
    for (const dx of [-5, 4]) { rrect(ctx, 34 + dx, 110, 16, 7, 3.5); fill(ctx, shade(sk, -0.1)); rrect(ctx, 30 + dx, 109, 8, 8, 3); fill(ctx, (L.feet?.c) || '#7a5232'); }
  } else {
    drawLeg(ctx, 43, 98 + bob * 0.4, P.legL[0], P.legL[1], L.feet, sk, long);
    drawLeg(ctx, 53, 98 + bob * 0.4, P.legR[0], P.legR[1], L.feet, sk, long);
  }

  if (!back) {
    const [lx, ly] = drawArm(ctx, shL[0], shL[1], P.armL, sleeve, sk);
    drawHand(ctx, lx, ly, sk);
    if (krieger) drawShield(ctx, lx - 1, ly - 2, B.c2 || '#2e5fa8', B.c);
  }

  ctx.save();
  if (P.sit) ctx.translate(0, 0);
  drawBody(ctx, B, P, back);
  ctx.restore();
  if (back && B.cape) drawCape(ctx, B.cape, bob, true);
  if (back && !krieger) { const [lx, ly] = drawArm(ctx, shL[0], shL[1], P.armL, sleeve, sk); drawHand(ctx, lx, ly, sk); }

  // Kopf
  if (back) {
    ell(ctx, hx, hy, 23, 21); fill(ctx, sk);
    drawHairBackView(ctx, L, hx, hy);
    drawHairBack(ctx, L, hx, hy, true);
  } else {
    ell(ctx, hx, hy, 23, 21.2);
    fill(ctx, rgrad(ctx, hx, hy, 26, shade(sk, 0.12), shade(sk, -0.12), hx - 6, hy - 6));
    // Ohr
    ell(ctx, hx + 21.5, hy + 4, 3.4, 4.6); fill(ctx, shade(sk, -0.08));
    drawFace(ctx, L, hx, hy, P);
    drawHairFront(ctx, L, hx, hy, -3.6);
  }
  drawHat(ctx, L.head, hx, hy, back, -3.6);

  if (!back) {
    const [wx, wy] = armPos(shR[0], shR[1], P.armR, 12.5);
    drawWeapon(ctx, W, wx, wy, P.wAng, P);
    const [hx2, hy2] = drawArm(ctx, shR[0], shR[1], P.armR, sleeve, sk);
    drawHand(ctx, hx2, hy2, sk);
  } else if (!krieger) {
    // nichts
  }
  ctx.restore();
}

export function renderChibi(L, view, anim, frame) {
  const n = ANIMS[anim] || 1;
  const f = frame % n;
  const key = lookKey(L) + view + anim + f;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = Math.round(FW * FS), H = Math.round(FH * FS);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.scale(FS, FS);
  if (anim === 'dead') {
    // liegend, Augen zu
    const tmp = makeCanvas(W, H);
    const tctx = tmp.getContext('2d');
    tctx.scale(FS, FS);
    const L2 = { ...L };
    paintFigureDead(tctx, L2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(W / 2, H * 0.86);
    ctx.rotate(-Math.PI / 2 + 0.08);
    ctx.scale(0.86, 0.86);
    ctx.drawImage(tmp, -W / 2, -H * 0.94);
  } else {
    paintFigure(ctx, L, view, anim, f / n);
  }
  const out = outline(c, 1.25 * FS);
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

function paintFigureDead(ctx, L) {
  const P0 = pose(L, 'idle', 0);
  P0.eyes = 'dead';
  P0.mouth = 'wavy';
  // eigene Variante von paintFigure mit toten Augen
  const save = pose;
  paintFigureWith(ctx, L, P0);
}

function paintFigureWith(ctx, L, P) {
  const sk = L.sk || '#ffe6d2';
  const B = L.body || DEF_BODY;
  const long = B.s === 'robe' || B.s === 'vestment';
  const sleeve = B.s === 'plate' ? shade(B.c, 0.1) : B.c;
  const hx = 48, hy = 57;
  if (B.cape) drawCape(ctx, B.cape, 0, false);
  drawHairBack(ctx, L, hx, hy, false);
  drawLeg(ctx, 43, 98, 0, 0, L.feet, sk, long);
  drawLeg(ctx, 53, 98, 0, 0, L.feet, sk, long);
  const [lx, ly] = drawArm(ctx, 37.5, 83, 0.4, sleeve, sk); drawHand(ctx, lx, ly, sk);
  drawBody(ctx, B, P, false);
  ell(ctx, hx, hy, 23, 21.2); fill(ctx, rgrad(ctx, hx, hy, 26, shade(sk, 0.12), shade(sk, -0.12), hx - 6, hy - 6));
  drawFace(ctx, L, hx, hy, P);
  drawHairFront(ctx, L, hx, hy, -3.6);
  drawHat(ctx, L.head, hx, hy, false, -3.6);
  const [rx, ry] = drawArm(ctx, 58.5, 83, 0.5, sleeve, sk); drawHand(ctx, rx, ry, sk);
}

// Kopfporträt (für Statusfenster, Gruppenrahmen)
export function renderPortrait(L, size = 96) {
  const fr = renderChibi(L, 'front', 'idle', 0);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const s = FS;
  ctx.drawImage(fr, 16 * s, 26 * s, 64 * s, 64 * s, 0, size * 0.08, size, size);
  return c;
}
