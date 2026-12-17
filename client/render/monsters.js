// Prozedural gezeichnete Monster im Chibi-Stil.
import { shade, ell, circ, rrect, fill, stroke, vgrad, rgrad, makeCanvas, outline, LRU } from './paint.js';
import { FW, FH, FS, drawStar } from './chibi.js';

export const MOB_ANIMS = { idle: 6, walk: 8, attack: 6, hurt: 1, dead: 1, cast: 4 };
const cache = new LRU(700);
const OUT = '#2a1810';
const ease = (t) => t * t * (3 - 2 * t);

function mpose(def, anim, t) {
  const ph = t * Math.PI * 2;
  const P = { bob: 0, hop: 0, sq: 1, leg: 0, lunge: 0, eyes: 'open', mouth: 'smile', glow: 0.5, arm: 0 };
  switch (anim) {
    case 'idle': P.bob = Math.sin(ph) * 1.2; P.sq = 1 + Math.sin(ph) * 0.03; if (t > 0.82 && t < 0.97) P.eyes = 'closed'; break;
    case 'walk': P.hop = Math.abs(Math.sin(ph)) * 9; P.sq = 1 - (1 - Math.abs(Math.sin(ph))) * 0.08; P.leg = Math.sin(ph); P.bob = -Math.abs(Math.sin(ph)) * 1.5; break;
    case 'attack': {
      const k = t < 0.4 ? ease(t / 0.4) : 1 - ease((t - 0.4) / 0.6);
      P.lunge = -7 * k; P.sq = 1 - k * 0.08; P.mouth = 'open'; P.eyes = 'angry'; P.arm = k; P.glow = 0.5 + k * 0.5;
      break;
    }
    case 'cast': P.bob = Math.sin(ph) * 2; P.glow = 0.7 + Math.sin(ph) * 0.3; P.eyes = 'angry'; P.mouth = 'open'; P.arm = 0.8; break;
    case 'hurt': P.eyes = 'hurt'; P.mouth = 'wavy'; P.lunge = 3; break;
    case 'dead': P.eyes = 'dead'; P.mouth = 'wavy'; P.sq = 0.55; break;
  }
  return P;
}

// Große, niedliche Monsteraugen
function eyes(ctx, x1, x2, y, r, P, col = '#2a1a1a', angry = false) {
  for (const [x, far] of [[x1, true], [x2, false]]) {
    const rr = far ? r * 0.88 : r;
    if (P.eyes === 'closed') { ctx.beginPath(); ctx.moveTo(x - rr, y); ctx.quadraticCurveTo(x, y + rr * 0.7, x + rr, y); stroke(ctx, OUT, 1.5); continue; }
    if (P.eyes === 'dead') { ctx.beginPath(); ctx.moveTo(x - rr * 0.7, y - rr * 0.7); ctx.lineTo(x + rr * 0.7, y + rr * 0.7); ctx.moveTo(x + rr * 0.7, y - rr * 0.7); ctx.lineTo(x - rr * 0.7, y + rr * 0.7); stroke(ctx, OUT, 1.6); continue; }
    if (P.eyes === 'hurt') { ctx.beginPath(); ctx.moveTo(x - rr * 0.8, y - rr * 0.6); ctx.lineTo(x + rr * 0.6, y); ctx.lineTo(x - rr * 0.8, y + rr * 0.6); stroke(ctx, OUT, 1.6); continue; }
    ell(ctx, x, y, rr * 0.8, rr); fill(ctx, col);
    circ(ctx, x - rr * 0.28, y - rr * 0.35, rr * 0.34); fill(ctx, '#ffffff');
    circ(ctx, x + rr * 0.25, y + rr * 0.35, rr * 0.14); fill(ctx, '#ffffffcc');
    if (angry || P.eyes === 'angry') {
      ctx.beginPath(); ctx.moveTo(x - rr * 1.1, y - rr * (far ? 0.9 : 1.3)); ctx.lineTo(x + rr * 1.1, y - rr * (far ? 1.3 : 0.9)); stroke(ctx, OUT, 1.8);
    }
  }
}
function glowEyes(ctx, x1, x2, y, r, col, P) {
  ctx.save();
  ctx.shadowColor = col; ctx.shadowBlur = 6 + P.glow * 6;
  for (const x of [x1, x2]) { ell(ctx, x, y, r, r * 0.8); fill(ctx, P.eyes === 'dead' ? '#555' : col); }
  ctx.restore();
}
function mouth(ctx, x, y, P, w = 2.4) {
  ctx.beginPath();
  if (P.mouth === 'open') { ell(ctx, x, y + 0.6, w, w * 0.85); fill(ctx, '#a8303a'); }
  else if (P.mouth === 'wavy') { ctx.moveTo(x - w, y + 1); ctx.lineTo(x - w / 2, y); ctx.lineTo(x, y + 1); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w, y + 1); stroke(ctx, OUT, 1); }
  else { ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w / 2, y + 1.8, x, y); ctx.quadraticCurveTo(x + w / 2, y + 1.8, x + w, y); stroke(ctx, OUT, 1.1); }
}
function blush(ctx, x1, x2, y) {
  for (const x of [x1, x2]) { ell(ctx, x, y, 3, 1.8); fill(ctx, 'rgba(255,110,140,0.45)'); }
}

const K = {};

K.puff = (ctx, d, P, back) => {
  const cy = 102 - P.hop + P.bob, r = 17;
  ctx.save(); ctx.translate(48 + P.lunge, cy); ctx.scale(2 - P.sq, P.sq); ctx.translate(-48, -cy);
  for (const dx of [-8, 8]) { ell(ctx, 48 + dx, cy + 16, 5, 3); fill(ctx, shade(d.c2, -0.1)); }
  ctx.beginPath();
  for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2; ctx.arc(48 + Math.cos(a) * r, cy + Math.sin(a) * r, 4.2, 0, Math.PI * 2); }
  fill(ctx, d.c);
  circ(ctx, 48, cy, r); fill(ctx, rgrad(ctx, 48, cy, r + 2, shade(d.c, 0.35), d.c2, 42, cy - 8));
  // Blättchen
  ctx.beginPath(); ctx.moveTo(48, cy - r - 2); ctx.quadraticCurveTo(40, cy - r - 12, 36, cy - r - 6); ctx.quadraticCurveTo(42, cy - r - 4, 48, cy - r - 2); fill(ctx, '#6fcf4a');
  ctx.beginPath(); ctx.moveTo(48, cy - r - 2); ctx.quadraticCurveTo(56, cy - r - 14, 61, cy - r - 8); ctx.quadraticCurveTo(54, cy - r - 4, 48, cy - r - 2); fill(ctx, '#8fe35a');
  if (!back) { eyes(ctx, 40, 52, cy - 1, 4.6, P); blush(ctx, 36, 56, cy + 6); mouth(ctx, 46, cy + 7, P, 2); }
  ctx.restore();
};

K.shroom = (ctx, d, P, back) => {
  const by = 118 - P.hop;
  ctx.save(); ctx.translate(48 + P.lunge, by); ctx.scale(2 - P.sq, P.sq); ctx.translate(-48, -by);
  const step = P.leg * 2;
  for (const dx of [-6, 6]) { ell(ctx, 48 + dx + (dx < 0 ? step : -step), by - 1, 4.5, 3); fill(ctx, shade(d.c2, -0.25)); }
  rrect(ctx, 36, by - 26, 24, 24, 9); fill(ctx, vgrad(ctx, by - 26, by, shade(d.c2, 0.1), shade(d.c2, -0.12)));
  if (!back) { eyes(ctx, 42, 53, by - 15, 3.6, P); blush(ctx, 39, 57, by - 9); mouth(ctx, 47, by - 8, P, 1.8); }
  if (d.glow) { ctx.shadowColor = d.glow; ctx.shadowBlur = 8 + P.glow * 6; }
  ctx.beginPath(); ctx.ellipse(48, by - 24, 26, 22, 0, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(48, by - 18, 22, by - 24); ctx.closePath();
  fill(ctx, vgrad(ctx, by - 46, by - 20, shade(d.c, 0.3), shade(d.c, -0.1)));
  ctx.shadowBlur = 0;
  for (const [dx, dy, r] of [[-12, -34, 4.5], [5, -40, 5], [15, -29, 3.8], [-3, -28, 3], [-20, -27, 2.5]]) { ell(ctx, 48 + dx, by + dy, r, r * 0.8); fill(ctx, '#fffaf0'); }
  ctx.restore();
};

K.sprout = (ctx, d, P, back) => {
  const by = 118 - P.hop;
  ctx.save(); ctx.translate(48 + P.lunge, by); ctx.scale(2 - P.sq, P.sq); ctx.translate(-48, -by);
  for (const dx of [-6, 6]) { ell(ctx, 48 + dx + P.leg * (dx < 0 ? 2 : -2), by - 1, 4, 2.6); fill(ctx, shade(d.c, -0.35)); }
  // Blattarme
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(48 + s * 12, by - 16); ctx.quadraticCurveTo(48 + s * (24 + P.arm * 4), by - 26 - P.arm * 6, 48 + s * 28, by - 14); ctx.quadraticCurveTo(48 + s * 20, by - 12, 48 + s * 12, by - 14); fill(ctx, shade(d.c, 0.1)); }
  ell(ctx, 48, by - 15, 15, 15); fill(ctx, rgrad(ctx, 48, by - 15, 17, shade(d.c2, 0.2), d.c2, 44, by - 22));
  ctx.save(); ell(ctx, 48, by - 15, 15, 15); ctx.clip(); ell(ctx, 48, by - 2, 18, 8); fill(ctx, shade(d.c, -0.1)); ctx.restore();
  if (!back) { eyes(ctx, 42, 53, by - 17, 3.6, P, OUT, d.boss); blush(ctx, 39, 57, by - 10); mouth(ctx, 47, by - 9, P, 1.8); }
  // Kopfblätter
  ctx.beginPath(); ctx.moveTo(48, by - 29); ctx.quadraticCurveTo(34, by - 46, 28, by - 38); ctx.quadraticCurveTo(38, by - 32, 48, by - 29); fill(ctx, d.c);
  ctx.beginPath(); ctx.moveTo(48, by - 29); ctx.quadraticCurveTo(62, by - 50, 68, by - 40); ctx.quadraticCurveTo(58, by - 32, 48, by - 29); fill(ctx, shade(d.c, 0.15));
  if (d.boss) {
    ctx.save(); ctx.shadowColor = d.glow || '#ff8fd0'; ctx.shadowBlur = 10;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; ell(ctx, 48 + Math.cos(a) * 6, by - 37 + Math.sin(a) * 6, 4.6, 3, a); fill(ctx, '#ff7ab8'); }
    circ(ctx, 48, by - 37, 3.4); fill(ctx, '#ffe066');
    ctx.restore();
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(48 + s * (10 + k * 3), by - 24 + k * 6); ctx.lineTo(48 + s * (16 + k * 3), by - 26 + k * 6); ctx.lineTo(48 + s * (11 + k * 3), by - 21 + k * 6); fill(ctx, '#3a1a2a'); }
  }
  ctx.restore();
};

K.bunny = (ctx, d, P, back) => {
  const by = 118 - P.hop;
  ctx.save(); ctx.translate(48 + P.lunge, by); ctx.scale(2 - P.sq, P.sq); ctx.translate(-48, -by);
  ell(ctx, 52, by - 10, 14, 10); fill(ctx, vgrad(ctx, by - 20, by, d.c, shade(d.c, -0.12)));
  circ(ctx, 65, by - 12, 4.5); fill(ctx, '#ffffff');
  for (const dx of [-4, 8]) { ell(ctx, 48 + dx, by - 1, 5, 2.8); fill(ctx, shade(d.c, -0.15)); }
  for (const [dx, rot] of [[-6, -0.35], [6, 0.15]]) { ctx.save(); ctx.translate(44 + dx, by - 34); ctx.rotate(rot); ell(ctx, 0, -9, 4.2, 11); fill(ctx, d.c); ell(ctx, 0, -8, 2, 8); fill(ctx, '#ffb3c6'); ctx.restore(); }
  circ(ctx, 44, by - 25, 13); fill(ctx, rgrad(ctx, 44, by - 25, 14, '#ffffff', d.c, 40, by - 30));
  // Horn
  ctx.beginPath(); ctx.moveTo(38, by - 35); ctx.lineTo(35, by - 47); ctx.lineTo(42, by - 36); ctx.closePath(); fill(ctx, vgrad(ctx, by - 47, by - 35, '#fff3c0', d.c2));
  if (!back) { eyes(ctx, 38, 48, by - 25, 3.3, P, '#c0303a'); blush(ctx, 35, 51, by - 19); ell(ctx, 42, by - 21, 1.4, 1); fill(ctx, '#ff8fa0'); mouth(ctx, 42, by - 18, P, 1.6); }
  ctx.restore();
};

K.stump = (ctx, d, P, back) => {
  const by = 118;
  ctx.save(); ctx.translate(48 + P.lunge, by + P.bob * 0.5); ctx.scale(2 - P.sq, P.sq); ctx.translate(-48, -by);
  for (const [dx, s] of [[-12, 1], [-4, -1], [6, 1], [13, -1]]) { ctx.beginPath(); ctx.moveTo(48 + dx, by - 8); ctx.quadraticCurveTo(48 + dx + s * 2 + P.leg * s * 3, by - 3, 48 + dx + s * 4 + P.leg * s * 3, by); stroke(ctx, shade(d.c, -0.2), 4); }
  rrect(ctx, 32, by - 40, 32, 34, [8, 8, 6, 6]); fill(ctx, vgrad(ctx, by - 40, by, shade(d.c, 0.15), shade(d.c, -0.2)));
  for (const x of [37, 45, 55, 60]) { ctx.beginPath(); ctx.moveTo(x, by - 36); ctx.quadraticCurveTo(x + 2, by - 22, x - 1, by - 8); stroke(ctx, shade(d.c, -0.35), 1); }
  ell(ctx, 48, by - 40, 16, 5); fill(ctx, '#d9b47a');
  ell(ctx, 48, by - 40, 10, 3); stroke(ctx, '#a8803a', 0.8);
  for (const [dx, dy, r] of [[-12, -42, 6], [-4, -45, 5], [10, -43, 6], [15, -40, 4]]) { circ(ctx, 48 + dx, by + dy, r); fill(ctx, d.c2); }
  // Zweig-Arme
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(48 + s * 15, by - 24); ctx.lineTo(48 + s * (23 + P.arm * 3), by - 32 - P.arm * 4); stroke(ctx, shade(d.c, -0.1), 3); circ(ctx, 48 + s * (24 + P.arm * 3), by - 34 - P.arm * 4, 3); fill(ctx, d.c2); }
  if (!back) { ell(ctx, 41, by - 27, 4, 4.5); fill(ctx, '#2a1408'); ell(ctx, 53, by - 27, 4.4, 5); fill(ctx, '#2a1408'); glowEyes(ctx, 41, 53, by - 27, 1.8, '#ffe066', P); mouth(ctx, 47, by - 17, P, 2.6); }
  ctx.restore();
};

K.wolf = (ctx, d, P, back) => {
  const by = 118 + P.bob * 0.4;
  ctx.save(); ctx.translate(48 + P.lunge, by); ctx.translate(-48, -by);
  const lg = P.leg * 3;
  for (const [dx, s] of [[-12, 1], [-4, -1], [10, -1], [17, 1]]) { rrect(ctx, 48 + dx - 2.5 + lg * s * 0.5, by - 12, 5, 12, 2.5); fill(ctx, shade(d.c, -0.2)); }
  // Schwanz
  ctx.beginPath(); ctx.moveTo(66, by - 20); ctx.quadraticCurveTo(80, by - 30 - P.bob * 2, 76, by - 40); ctx.quadraticCurveTo(72, by - 28, 62, by - 16); fill(ctx, d.c);
  ell(ctx, 54, by - 19, 16, 10); fill(ctx, vgrad(ctx, by - 29, by - 9, shade(d.c, 0.15), shade(d.c, -0.15)));
  ell(ctx, 52, by - 14, 10, 4.5); fill(ctx, d.c2);
  // Kopf
  const hx = 36, hy = by - 31;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + s * 7, hy - 7); ctx.lineTo(hx + s * 11, hy - 20); ctx.lineTo(hx + s * 2, hy - 10); ctx.closePath(); fill(ctx, d.c); }
  circ(ctx, hx, hy, 12); fill(ctx, rgrad(ctx, hx, hy, 13, shade(d.c, 0.25), d.c, hx - 3, hy - 4));
  if (!back) {
    ell(ctx, hx - 8, hy + 5, 7, 5); fill(ctx, d.c2);
    circ(ctx, hx - 12.5, hy + 3.5, 2); fill(ctx, '#2a1a1a');
    if (d.glow) glowEyes(ctx, hx - 6, hx + 4, hy - 2, 2.6, d.glow, P); else eyes(ctx, hx - 6, hx + 4, hy - 2, 3, P, '#2a1a1a', true);
    if (P.mouth === 'open') { ctx.beginPath(); ctx.moveTo(hx - 13, hy + 7); ctx.lineTo(hx - 4, hy + 9); stroke(ctx, '#a8303a', 2); ctx.beginPath(); ctx.moveTo(hx - 10, hy + 7); ctx.lineTo(hx - 9, hy + 10); ctx.lineTo(hx - 8, hy + 7); fill(ctx, '#fff'); }
  }
  ctx.restore();
};

K.crab = (ctx, d, P, back) => {
  const by = 118 + P.bob * 0.4;
  ctx.save(); ctx.translate(48 + P.lunge, 0);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(48 + s * 10, by - 10 + k * 2); ctx.lineTo(48 + s * (20 + k * 3), by - 6 + k * 2 + (k % 2 ? P.leg : -P.leg) * 2); ctx.lineTo(48 + s * (23 + k * 3), by); stroke(ctx, shade(d.c, -0.2), 2.4); }
  ell(ctx, 48, by - 14, 19, 11); fill(ctx, vgrad(ctx, by - 25, by - 3, shade(d.c, 0.2), shade(d.c, -0.2)));
  // Steinpanzer
  ctx.beginPath(); ctx.moveTo(32, by - 18); ctx.lineTo(36, by - 32); ctx.lineTo(47, by - 37); ctx.lineTo(59, by - 33); ctx.lineTo(65, by - 20); ctx.quadraticCurveTo(48, by - 14, 32, by - 18); fill(ctx, vgrad(ctx, by - 37, by - 16, shade(d.c2, 0.25), shade(d.c2, -0.2)));
  ctx.beginPath(); ctx.moveTo(40, by - 30); ctx.lineTo(48, by - 22); ctx.lineTo(57, by - 31); stroke(ctx, shade(d.c2, -0.35), 1);
  // Scheren
  for (const s of [-1, 1]) {
    const cx = 48 + s * (24 + P.arm * 3), cy = by - 22 - P.arm * 5;
    ctx.beginPath(); ctx.moveTo(48 + s * 14, by - 14); ctx.lineTo(cx, cy + 4); stroke(ctx, d.c, 3.5);
    ell(ctx, cx, cy, 6.5, 5.5); fill(ctx, shade(d.c, 0.1));
    ctx.beginPath(); ctx.moveTo(cx + s * 2, cy - 1); ctx.lineTo(cx + s * 8, cy - 5 - P.arm * 2); ctx.lineTo(cx + s * 4, cy + 1); fill(ctx, shade(d.c, 0.25));
  }
  if (!back) {
    for (const x of [42, 54]) { ctx.beginPath(); ctx.moveTo(x, by - 18); ctx.lineTo(x, by - 27); stroke(ctx, shade(d.c, -0.1), 2); }
    eyes(ctx, 42, 54, by - 28, 3.4, P);
    mouth(ctx, 48, by - 10, P, 2);
  }
  ctx.restore();
};

K.goblin = (ctx, d, P, back) => {
  const by = 119;
  ctx.save(); ctx.translate(P.lunge, P.bob * 0.6);
  for (const s of [-1, 1]) { rrect(ctx, 48 + s * 4 - 2.5 + P.leg * s * 2, by - 14, 5, 13, 2.5); fill(ctx, shade(d.c, -0.15)); }
  rrect(ctx, 38, by - 30, 20, 18, 6); fill(ctx, vgrad(ctx, by - 30, by - 12, shade(d.c2, 0.1), shade(d.c2, -0.2)));
  ctx.beginPath(); ctx.moveTo(38, by - 15); ctx.lineTo(42, by - 8); ctx.lineTo(48, by - 13); ctx.lineTo(54, by - 8); ctx.lineTo(58, by - 15); fill(ctx, shade(d.c2, -0.3));
  // Dolch
  ctx.save(); ctx.translate(60, by - 22); ctx.rotate(-0.6 - P.arm * 1.4);
  rrect(ctx, -1.2, -2, 2.4, 6, 1); fill(ctx, '#5a3a24'); ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(0, -14); ctx.lineTo(2, -2); fill(ctx, '#dfe6ee'); ctx.restore();
  circ(ctx, 60, by - 22, 3); fill(ctx, d.c);
  const hx = 47, hy = by - 44;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + s * 12, hy - 2); ctx.lineTo(hx + s * 26, hy - 8); ctx.lineTo(hx + s * 13, hy + 6); fill(ctx, d.c); }
  ell(ctx, hx, hy, 15, 14); fill(ctx, rgrad(ctx, hx, hy, 16, shade(d.c, 0.25), d.c, hx - 4, hy - 4));
  // Kapuze
  ctx.beginPath(); ctx.ellipse(hx, hy - 2, 16, 14, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(hx + 4, hy - 28); ctx.closePath(); fill(ctx, shade(d.c2, -0.1));
  if (!back) { eyes(ctx, hx - 6, hx + 4, hy + 1, 3.2, P, '#ffd23a', true); ell(ctx, hx - 1, hy + 5, 2.4, 1.7); fill(ctx, shade(d.c, -0.2)); ctx.beginPath(); ctx.moveTo(hx - 5, hy + 9); ctx.lineTo(hx + 3, hy + 9); stroke(ctx, OUT, 1.2); ctx.beginPath(); ctx.moveTo(hx - 3, hy + 9); ctx.lineTo(hx - 2, hy + 11); ctx.lineTo(hx - 1, hy + 9); fill(ctx, '#fff'); }
  ctx.restore();
};

K.beetle = (ctx, d, P, back) => {
  const by = 118 + P.bob * 0.4;
  ctx.save(); ctx.translate(P.lunge, 0);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(48 + s * 8, by - 9 + k * 2); ctx.lineTo(48 + s * (18 + k * 2), by - 3 + (k % 2 ? P.leg : -P.leg) * 2); stroke(ctx, '#2a2a2a', 2); }
  const hx = 32, hy = by - 16;
  circ(ctx, hx, hy, 8); fill(ctx, shade(d.c, -0.25));
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx - 2, hy - 6); ctx.quadraticCurveTo(hx - 6 + s * 4, hy - 18, hx - 10 + s * 5, hy - 20); stroke(ctx, '#2a2a2a', 1.2); circ(ctx, hx - 10 + s * 5, hy - 20, 1.6); fill(ctx, d.c2); }
  ell(ctx, 52, by - 15, 18, 13); fill(ctx, vgrad(ctx, by - 28, by - 2, shade(d.c, 0.3), shade(d.c, -0.2)));
  ctx.beginPath(); ctx.moveTo(52, by - 28); ctx.lineTo(52, by - 3); stroke(ctx, shade(d.c, -0.45), 1.2);
  ctx.save(); ctx.shadowColor = d.c2; ctx.shadowBlur = 5 + P.glow * 5;
  for (const [dx, dy, r] of [[-7, -18, 3], [7, -19, 3.4], [-6, -9, 2.2], [9, -9, 2.4]]) { circ(ctx, 52 + dx, by + dy, r); fill(ctx, d.c2); }
  ctx.restore();
  ell(ctx, 48, by - 23, 6, 2.5, -0.3); fill(ctx, '#ffffff55');
  if (!back) eyes(ctx, hx - 4, hx + 3, hy - 1, 2.6, P);
  ctx.restore();
};

K.wisp = (ctx, d, P, back) => {
  const fy = 92 + Math.sin(P.bob) * 2 + P.bob * 2;
  ctx.save(); ctx.translate(P.lunge, 0);
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = d.c; ctx.shadowBlur = 14 + P.glow * 8;
  ctx.beginPath();
  ctx.moveTo(48, fy - 22);
  ctx.bezierCurveTo(68, fy - 22, 66, fy + 6, 58, fy + 14);
  ctx.quadraticCurveTo(54, fy + 22, 50, fy + 28 + P.bob);
  ctx.quadraticCurveTo(46, fy + 18, 40, fy + 22);
  ctx.quadraticCurveTo(38, fy + 10, 32, fy + 8);
  ctx.bezierCurveTo(28, fy - 6, 32, fy - 22, 48, fy - 22);
  fill(ctx, rgrad(ctx, 48, fy - 4, 26, shade(d.c2, 0.2), d.c + 'cc', 44, fy - 10));
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  if (!back) { eyes(ctx, 42, 53, fy - 6, 3.6, P, '#1a4a4a'); blush(ctx, 38, 57, fy + 1); mouth(ctx, 47, fy + 2, P, 1.8); }
  // kleine Lichter
  for (const [dx, dy] of [[-18, -14], [18, -4], [-14, 14]]) { circ(ctx, 48 + dx, fy + dy + P.bob * 2, 1.8); fill(ctx, '#ffffffcc'); }
  ctx.restore();
};

K.skeleton = (ctx, d, P, back) => {
  const by = 119;
  ctx.save(); ctx.translate(P.lunge, P.bob * 0.6);
  const bone = d.c;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(48 + s * 4, by - 18); ctx.lineTo(48 + s * 5 + P.leg * s * 3, by - 2); stroke(ctx, bone, 3); ell(ctx, 48 + s * 6 + P.leg * s * 3, by - 1, 3.6, 2); fill(ctx, bone); }
  // Rippen
  rrect(ctx, 41, by - 36, 14, 17, 5); fill(ctx, '#3a2e3a');
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(41.5, by - 33 + k * 4); ctx.quadraticCurveTo(48, by - 30 + k * 4, 54.5, by - 33 + k * 4); stroke(ctx, bone, 1.8); }
  ctx.beginPath(); ctx.moveTo(48, by - 36); ctx.lineTo(48, by - 18); stroke(ctx, bone, 2);
  ell(ctx, 48, by - 18, 7, 3); fill(ctx, bone);
  if (d.armored) {
    rrect(ctx, 39, by - 38, 18, 13, 4); fill(ctx, vgrad(ctx, by - 38, by - 25, shade(d.c2, 0.3), shade(d.c2, -0.2)));
    circ(ctx, 37, by - 26, 7.5); fill(ctx, rgrad(ctx, 37, by - 26, 8, shade(d.c2, 0.4), shade(d.c2, -0.2), 35, by - 29)); circ(ctx, 37, by - 26, 7.5); stroke(ctx, '#c9a46a', 1.2);
  }
  // Arm + Schwert
  ctx.save(); ctx.translate(57, by - 32); ctx.rotate(-0.3 - P.arm * 1.6);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 10); stroke(ctx, bone, 2.4);
  ctx.translate(0, 10); ctx.rotate(-1.4);
  rrect(ctx, -1, -2, 2, 5, 1); fill(ctx, '#5a3a24'); rrect(ctx, -4, -3.5, 8, 2, 1); fill(ctx, '#8a6a3a');
  ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-1.5, -18); ctx.lineTo(0.5, -21); ctx.lineTo(2, -17); ctx.lineTo(2, -4); fill(ctx, d.armored ? '#cfe6ff' : '#b8a890');
  ctx.restore();
  // Schädel
  const hx = 47, hy = by - 50;
  ell(ctx, hx, hy, 14, 13); fill(ctx, rgrad(ctx, hx, hy, 15, '#ffffff', bone, hx - 4, hy - 5));
  rrect(ctx, hx - 7, hy + 8, 13, 6, 2); fill(ctx, bone);
  if (!back) {
    for (const x of [hx - 6, hx + 4]) { ell(ctx, x, hy + 1, 4, 4.6); fill(ctx, '#2a1a2a'); }
    glowEyes(ctx, hx - 6, hx + 4, hy + 1, 1.7, d.glow || d.c2, P);
    ctx.beginPath(); ctx.moveTo(hx - 1, hy + 6); ctx.lineTo(hx - 2.5, hy + 8.5); ctx.lineTo(hx + 0.5, hy + 8.5); fill(ctx, '#2a1a2a');
    for (const x of [hx - 5, hx - 2, hx + 1, hx + 4]) { ctx.beginPath(); ctx.moveTo(x, hy + 10); ctx.lineTo(x, hy + 13); stroke(ctx, '#7a6a6a', 0.7); }
  }
  if (d.armored) { ctx.beginPath(); ctx.ellipse(hx, hy - 2, 15, 13, 0, Math.PI, Math.PI * 2); ctx.closePath(); fill(ctx, vgrad(ctx, hy - 15, hy - 2, shade(d.c2, 0.4), d.c2)); ctx.beginPath(); ctx.moveTo(hx, hy - 15); ctx.quadraticCurveTo(hx + 8, hy - 26, hx + 16, hy - 22); stroke(ctx, '#ff5a6a', 3); }
  ctx.restore();
};

K.golem = (ctx, d, P, back) => {
  const by = 119 + P.bob * 0.3;
  ctx.save(); ctx.translate(P.lunge, 0);
  const st = (x, y, w, h, r = 4) => { rrect(ctx, x, y, w, h, r); fill(ctx, vgrad(ctx, y, y + h, shade(d.c, 0.2), shade(d.c, -0.25))); };
  for (const s of [-1, 1]) st(48 + s * 8 - 6 + P.leg * s * 2, by - 16, 12, 16);
  st(30, by - 46, 36, 32, 9);
  for (const s of [-1, 1]) { const ay = by - 42 - P.arm * 8; st(48 + s * 22 - 6, ay, 12, 26, 5); }
  st(37, by - 62, 22, 18, 6);
  ctx.save(); ctx.shadowColor = d.c2; ctx.shadowBlur = 8 + P.glow * 6;
  for (const [x, y, h, rot] of [[36, -46, 12, -0.4], [58, -48, 14, 0.3], [47, -50, 10, 0]]) { ctx.save(); ctx.translate(x, by + y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(0, -h); ctx.lineTo(3, 0); ctx.closePath(); fill(ctx, d.c2); ctx.restore(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(36, by - 30); ctx.lineTo(44, by - 26); ctx.lineTo(41, by - 20); stroke(ctx, shade(d.c, -0.4), 1);
  if (!back) glowEyes(ctx, 43, 53, by - 54, 2.6, d.c2, P);
  ctx.restore();
};

K.spider = (ctx, d, P, back) => {
  const by = 118 + P.bob * 0.4;
  ctx.save(); ctx.translate(P.lunge, 0);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const w = (k % 2 ? P.leg : -P.leg) * 2;
    ctx.beginPath(); ctx.moveTo(44 + s * 4, by - 14); ctx.quadraticCurveTo(44 + s * (14 + k * 4), by - 30 + k * 3 + w, 44 + s * (18 + k * 5), by - 1); stroke(ctx, shade(d.c, -0.3), 2.2);
  }
  ell(ctx, 56, by - 16, 16, 13); fill(ctx, vgrad(ctx, by - 29, by - 3, shade(d.c, 0.25), shade(d.c, -0.2)));
  ctx.save(); ctx.shadowColor = d.c2; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(56, by - 24); ctx.lineTo(60, by - 16); ctx.lineTo(56, by - 8); ctx.lineTo(52, by - 16); ctx.closePath(); fill(ctx, d.c2);
  ctx.restore();
  circ(ctx, 37, by - 15, 9); fill(ctx, shade(d.c, 0.1));
  if (!back) {
    glowEyes(ctx, 33, 40, by - 17, 2.2, d.c2, P);
    for (const [x, y] of [[31, -12], [42, -12], [36, -21]]) { circ(ctx, x, by + y, 1.2); fill(ctx, d.c2); }
    ctx.beginPath(); ctx.moveTo(33, by - 9); ctx.lineTo(32, by - 5); ctx.moveTo(39, by - 9); ctx.lineTo(40, by - 5); stroke(ctx, '#f0e8ff', 1.4);
  }
  ctx.restore();
};

K.shroomking = (ctx, d, P, back) => {
  const by = 119;
  ctx.save(); ctx.translate(P.lunge, P.bob * 0.5);
  // Umhang
  ctx.beginPath(); ctx.moveTo(34, by - 40); ctx.quadraticCurveTo(26, by - 16, 28, by - 2); ctx.lineTo(68, by - 2); ctx.quadraticCurveTo(70, by - 16, 62, by - 40); ctx.closePath(); fill(ctx, vgrad(ctx, by - 40, by, '#a02a3a', '#5a1020'));
  ctx.fillStyle = '#fff6e0'; ctx.fillRect(28, by - 5, 40, 4);
  for (const s of [-1, 1]) { ell(ctx, 48 + s * 7 + P.leg * s * 2, by - 2, 5.5, 3); fill(ctx, '#6a4a2a'); }
  rrect(ctx, 36, by - 38, 24, 34, 10); fill(ctx, vgrad(ctx, by - 38, by - 4, shade(d.c2, 0.1), shade(d.c2, -0.15)));
  if (!back) {
    eyes(ctx, 42, 54, by - 26, 3.4, P, OUT, true);
    // Schnurrbart
    ctx.beginPath(); ctx.moveTo(48, by - 18); ctx.quadraticCurveTo(40, by - 22, 36, by - 15); ctx.quadraticCurveTo(42, by - 17, 48, by - 16); ctx.quadraticCurveTo(54, by - 17, 60, by - 15); ctx.quadraticCurveTo(56, by - 22, 48, by - 18); fill(ctx, '#8a5a2a');
    mouth(ctx, 48, by - 12, P, 2.2);
  }
  // Zepter
  ctx.save(); ctx.translate(62, by - 22); ctx.rotate(-0.25 - P.arm * 1.1);
  rrect(ctx, -1.2, -22, 2.4, 26, 1); fill(ctx, '#e8c04a');
  ctx.shadowColor = d.glow; ctx.shadowBlur = 8 + P.glow * 6; circ(ctx, 0, -24, 4); fill(ctx, '#ff6a8a'); ctx.restore();
  circ(ctx, 62, by - 22, 3.2); fill(ctx, d.c2);
  // Riesenhut
  ctx.beginPath(); ctx.ellipse(48, by - 40, 34, 26, 0, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(48, by - 32, 14, by - 40); ctx.closePath();
  fill(ctx, vgrad(ctx, by - 66, by - 36, shade(d.c, 0.3), shade(d.c, -0.15)));
  for (const [dx, dy, r] of [[-18, -50, 5.5], [2, -58, 6], [18, -48, 5], [-4, -44, 3.5], [27, -42, 3], [-28, -43, 3]]) { ell(ctx, 48 + dx, by + dy, r, r * 0.8); fill(ctx, '#fffaf0'); }
  // Krone
  ctx.beginPath(); ctx.moveTo(38, by - 62); for (const [x, y] of [[38, -74], [43, -67], [48, -78], [53, -67], [58, -74], [58, -62]]) ctx.lineTo(x, by + y); ctx.closePath();
  fill(ctx, vgrad(ctx, by - 78, by - 62, '#fff1a0', '#e8b22a'));
  circ(ctx, 48, by - 66, 1.8); fill(ctx, '#ff5a7a');
  ctx.restore();
};

K.boneking = (ctx, d, P, back) => {
  const by = 119;
  ctx.save(); ctx.translate(P.lunge, P.bob * 0.6);
  ctx.beginPath(); ctx.moveTo(34, by - 44); ctx.quadraticCurveTo(22, by - 20, 26, by); ctx.quadraticCurveTo(48, by + 2, 70, by); ctx.quadraticCurveTo(74, by - 20, 62, by - 44); ctx.closePath();
  fill(ctx, vgrad(ctx, by - 44, by, shade(d.c2, -0.1), '#1a0a2a'));
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(30 + k * 9, by); ctx.lineTo(34 + k * 9, by - 4); ctx.lineTo(38 + k * 9, by); fill(ctx, '#1a0a2a'); }
  rrect(ctx, 38, by - 46, 20, 22, 6); fill(ctx, vgrad(ctx, by - 46, by - 24, shade(d.c2, 0.25), shade(d.c2, -0.2)));
  ctx.fillStyle = '#e8c04a'; ctx.fillRect(38, by - 30, 20, 3);
  // Stab
  ctx.save(); ctx.translate(64, by - 34); ctx.rotate(-0.15 - P.arm * 0.9);
  rrect(ctx, -1.4, -26, 2.8, 50, 1.2); fill(ctx, '#3a2a4a');
  ctx.shadowColor = d.glow; ctx.shadowBlur = 10 + P.glow * 10; circ(ctx, 0, -30, 5.5); fill(ctx, rgrad(ctx, 0, -30, 6, '#f0d8ff', d.glow)); ctx.restore();
  ctx.beginPath(); ctx.moveTo(58, by - 42); ctx.lineTo(64, by - 34); stroke(ctx, d.c, 2.4);
  circ(ctx, 64, by - 34, 2.6); fill(ctx, d.c);
  ctx.beginPath(); ctx.moveTo(38, by - 42); ctx.lineTo(32, by - 30 - P.arm * 6); stroke(ctx, d.c, 2.4);
  if (P.arm > 0.3) { ctx.save(); ctx.shadowColor = d.glow; ctx.shadowBlur = 10; circ(ctx, 31, by - 30 - P.arm * 6, 4 * P.arm); fill(ctx, d.glow + 'aa'); ctx.restore(); }
  // Schulterstücke
  for (const s of [-1, 1]) { ell(ctx, 48 + s * 12, by - 44, 7, 5); fill(ctx, '#e8e0cc'); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(48 + s * (8 + k * 4), by - 47); ctx.lineTo(48 + s * (9 + k * 4), by - 53); ctx.lineTo(48 + s * (11 + k * 4), by - 47); fill(ctx, '#e8e0cc'); } }
  const hx = 47, hy = by - 60;
  ell(ctx, hx, hy, 14, 13); fill(ctx, rgrad(ctx, hx, hy, 15, '#ffffff', d.c, hx - 4, hy - 5));
  rrect(ctx, hx - 7, hy + 8, 13, 6, 2); fill(ctx, d.c);
  if (!back) {
    for (const x of [hx - 6, hx + 4]) { ell(ctx, x, hy + 1, 4.2, 4.8); fill(ctx, '#1a0a1a'); }
    glowEyes(ctx, hx - 6, hx + 4, hy + 1, 2, d.glow, P);
    for (const x of [hx - 5, hx - 2, hx + 1, hx + 4]) { ctx.beginPath(); ctx.moveTo(x, hy + 10); ctx.lineTo(x, hy + 13); stroke(ctx, '#6a5a6a', 0.7); }
  }
  ctx.beginPath(); ctx.moveTo(hx - 15, hy - 6);
  for (const [x, y] of [[-17, -20], [-10, -12], [-5, -26], [0, -13], [5, -28], [10, -13], [15, -22], [17, -6]]) ctx.lineTo(hx + x, hy + y);
  ctx.closePath(); fill(ctx, vgrad(ctx, hy - 28, hy - 6, '#ffffff', '#cfc6b0'));
  ctx.save(); ctx.shadowColor = d.glow; ctx.shadowBlur = 8; circ(ctx, hx, hy - 12, 2.6); fill(ctx, d.glow); ctx.restore();
  ctx.restore();
};

export function renderMob(def, view, anim, frame) {
  const n = MOB_ANIMS[anim] || 1;
  const f = frame % n;
  const key = def.id + view + anim + f;
  const hit = cache.get(key);
  if (hit) return hit;
  const res = FS * Math.min(2.0, Math.max(1, def.scale * 0.85));
  const W = Math.round(FW * res), H = Math.round(FH * res);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.scale(res, res);
  const P = mpose(def, anim, f / n);
  const draw = K[def.kind] || K.puff;
  if (anim === 'dead') { ctx.translate(48, 120); ctx.scale(1.15, 0.6); ctx.translate(-48, -120); }
  draw(ctx, def, P, view === 'back');
  const out = outline(c, 1.25 * res);
  if (anim === 'hurt' || def.elite) {
    const o = out.getContext('2d');
    if (anim === 'hurt') { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(255,255,255,0.45)'; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'source-over'; }
  }
  cache.set(key, out);
  return out;
}

export function mobHasBack() { return true; }
