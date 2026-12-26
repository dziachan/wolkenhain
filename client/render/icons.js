// Symbole für Gegenstände und Fertigkeiten (prozedural, im gleichen Stil wie die Sprites).
import { ITEMS } from '../../shared/data/items.js';
import { SKILLS } from '../../shared/data/skills.js';
import { shade, ell, circ, rrect, fill, stroke, vgrad, rgrad, makeCanvas, outline } from './paint.js';
import { drawStar, drawFlower } from './chibi.js';

const cache = new Map();
const S = 64;

function finish(c) {
  return outline(c, 2, '#2a1810');
}

function drawPotion(ctx, col, big) {
  const r = big ? 15 : 13;
  rrect(ctx, 26, 10, 12, 10, 3); fill(ctx, '#e8e0d0');
  rrect(ctx, 24, 6, 16, 6, 3); fill(ctx, '#a8763f');
  circ(ctx, 32, 38, r); fill(ctx, '#e8f4ff');
  ctx.save(); circ(ctx, 32, 38, r - 2); ctx.clip();
  ctx.fillStyle = vgrad(ctx, 30, 54, shade(col, 0.3), shade(col, -0.25));
  ctx.fillRect(0, 32 - (big ? 4 : 0), 64, 40);
  ctx.restore();
  ell(ctx, 25, 32, 3.5, 6, 0.4); fill(ctx, '#ffffffcc');
  if (big === 2) drawStar(ctx, 32, 42, 5, '#fff6c0');
}

function drawSwordIcon(ctx, L) {
  ctx.save(); ctx.translate(32, 32); ctx.rotate(Math.PI / 4);
  if (L.glow) { ctx.shadowColor = L.glow; ctx.shadowBlur = 8; }
  ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-4, -24); ctx.lineTo(0, -29); ctx.lineTo(4, -24); ctx.lineTo(4, -4); ctx.closePath();
  const g = ctx.createLinearGradient(-4, 0, 4, 0); g.addColorStop(0, shade(L.c, 0.5)); g.addColorStop(1, shade(L.c, -0.3)); fill(ctx, g);
  ctx.shadowBlur = 0;
  rrect(ctx, -10, -5, 20, 5, 2); fill(ctx, L.c2 || '#8a5a2b');
  rrect(ctx, -2.5, 0, 5, 14, 2); fill(ctx, shade(L.c2 || '#8a5a2b', -0.3));
  circ(ctx, 0, 16, 3.5); fill(ctx, '#f3d27a');
  ctx.restore();
}

function equipIcon(ctx, def) {
  const L = def.look || {};
  switch (def.slot) {
    case 'weapon':
      if (L.st === 'axe' || L.st === 'waraxe') {
        ctx.save(); ctx.translate(32, 33); ctx.rotate(Math.PI / 4);
        rrect(ctx, -2.5, -24, 5, 50, 2); fill(ctx, '#3a2420');
        for (const s of L.st === 'waraxe' ? [1, -1] : [1]) { ctx.beginPath(); ctx.moveTo(2 * s, -20); ctx.quadraticCurveTo(22 * s, -26, 20 * s, -6); ctx.quadraticCurveTo(14 * s, -10, 2 * s, -6); ctx.closePath(); fill(ctx, vgrad(ctx, -26, -6, shade(L.c, 0.35), shade(L.c, -0.25))); stroke(ctx, '#f2c14c', 1.6); }
        if (L.glow) { ctx.shadowColor = L.glow; ctx.shadowBlur = 8; } circ(ctx, 0, -13, 3.5); fill(ctx, L.c2); ctx.restore();
      } else if (L.st === 'scythe') {
        ctx.save(); ctx.translate(32, 34); ctx.rotate(Math.PI / 6);
        rrect(ctx, -2, -24, 4, 50, 2); fill(ctx, '#2a1418');
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(-18, -30, -26, -12); ctx.quadraticCurveTo(-16, -20, 0, -18); ctx.closePath();
        if (L.glow) { ctx.shadowColor = L.glow; ctx.shadowBlur = 8; } fill(ctx, vgrad(ctx, -30, -12, shade(L.c, 0.4), L.c)); stroke(ctx, '#f2c14c', 1.4); ctx.restore();
      } else if (L.w === 'knuckle') {
        ctx.save(); ctx.translate(32, 34);
        rrect(ctx, -16, -10, 32, 24, 7); fill(ctx, vgrad(ctx, -10, 14, shade(L.c, 0.35), shade(L.c, -0.25))); stroke(ctx, '#2a1a10', 2);
        rrect(ctx, -12, 12, 24, 12, 4); fill(ctx, L.c2 || '#6a3a2a');
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-12 + k * 8, -10); ctx.lineTo(-9 + k * 8, -20); ctx.lineTo(-6 + k * 8, -10); ctx.closePath(); fill(ctx, L.glow || '#eef2f6'); }
        ctx.restore();
      } else if (L.w === 'sword' || L.w === 'greatsword') drawSwordIcon(ctx, L);
      else if (L.w === 'club') { ctx.save(); ctx.translate(32, 34); ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-3, 22); ctx.lineTo(-7, -18); ctx.quadraticCurveTo(0, -26, 7, -18); ctx.lineTo(3, 22); ctx.closePath(); fill(ctx, vgrad(ctx, -24, 22, shade(L.c, 0.2), shade(L.c, -0.2))); ctx.restore(); }
      else if (L.w === 'staff') { ctx.save(); ctx.translate(32, 34); ctx.rotate(Math.PI / 5); rrect(ctx, -2.5, -16, 5, 42, 2); fill(ctx, L.c); ctx.shadowColor = L.glow || L.c2; ctx.shadowBlur = 10; circ(ctx, 0, -20, 8); fill(ctx, rgrad(ctx, 0, -20, 8, shade(L.c2, 0.6), L.c2, -2, -23)); ctx.restore(); }
      else if (L.w === 'bow') { ctx.save(); ctx.translate(32, 32); ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(-20, 0, 0, 26); stroke(ctx, L.c, 5); ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(0, 25); stroke(ctx, '#f6f0e0', 1.4); rrect(ctx, -11, -4, 5, 8, 2); fill(ctx, L.c2); ctx.restore(); }
      else if (L.w === 'scepter') { ctx.save(); ctx.translate(32, 36); ctx.rotate(Math.PI / 5); rrect(ctx, -2.5, -10, 5, 30, 2); fill(ctx, L.c); ctx.beginPath(); ctx.moveTo(-12, -14); ctx.quadraticCurveTo(0, -8, 12, -14); ctx.quadraticCurveTo(0, -18, -12, -14); fill(ctx, shade(L.c, 0.2)); ctx.shadowColor = L.glow || L.c2; ctx.shadowBlur = 10; circ(ctx, 0, -18, 7); fill(ctx, rgrad(ctx, 0, -18, 7, shade(L.c2, 0.6), L.c2, -2, -21)); ctx.restore(); }
      break;
    case 'body': {
      const c = L.c, c2 = L.c2 || shade(c, -0.3);
      if (L.cape) { ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(8, 56); ctx.lineTo(56, 56); ctx.lineTo(50, 16); fill(ctx, L.cape); }
      ctx.beginPath(); ctx.moveTo(20, 12); ctx.lineTo(8, 22); ctx.lineTo(12, 32); ctx.lineTo(18, 28); ctx.lineTo(18, L.s === 'robe' || L.s === 'vestment' ? 58 : 50); ctx.lineTo(46, L.s === 'robe' || L.s === 'vestment' ? 58 : 50); ctx.lineTo(46, 28); ctx.lineTo(52, 32); ctx.lineTo(56, 22); ctx.lineTo(44, 12); ctx.quadraticCurveTo(32, 18, 20, 12);
      fill(ctx, vgrad(ctx, 12, 56, shade(c, 0.2), shade(c, -0.2)));
      if (L.s === 'plate') { ell(ctx, 16, 20, 9, 7); fill(ctx, shade(c, 0.3)); ell(ctx, 48, 20, 9, 7); fill(ctx, shade(c, 0.3)); }
      ctx.fillStyle = c2; ctx.fillRect(29, 16, 6, 34);
      ctx.fillStyle = shade(c2, -0.2); ctx.fillRect(18, 38, 28, 4);
      break;
    }
    case 'head': {
      const c = L.c, c2 = L.c2 || shade(c, -0.3);
      switch (L.h) {
        case 'beanie': ctx.beginPath(); ctx.ellipse(32, 42, 20, 20, 0, Math.PI, 0); ctx.closePath(); fill(ctx, vgrad(ctx, 22, 42, shade(c, 0.2), c)); rrect(ctx, 11, 38, 42, 9, 4); fill(ctx, shade(c, -0.2)); circ(ctx, 32, 18, 7); fill(ctx, c2); break;
        case 'straw': ell(ctx, 32, 40, 27, 9); fill(ctx, shade(c, -0.1)); ctx.beginPath(); ctx.ellipse(32, 38, 15, 15, 0, Math.PI, 0); ctx.closePath(); fill(ctx, c); ctx.fillStyle = c2; ctx.fillRect(17, 31, 30, 5); break;
        case 'cap': case 'helm': case 'feather': ctx.beginPath(); ctx.ellipse(32, 40, 19, 18, 0, Math.PI, 0); ctx.closePath(); fill(ctx, vgrad(ctx, 22, 40, shade(c, 0.35), c)); rrect(ctx, 12, 37, 40, 6, 3); fill(ctx, shade(c, -0.25)); if (L.h === 'feather') { ctx.beginPath(); ctx.moveTo(42, 30); ctx.quadraticCurveTo(58, 16, 54, 6); ctx.quadraticCurveTo(48, 20, 38, 30); fill(ctx, c2); } if (L.h === 'helm') { ctx.beginPath(); ctx.moveTo(30, 22); ctx.quadraticCurveTo(40, 10, 50, 14); ctx.quadraticCurveTo(42, 18, 34, 24); fill(ctx, c2); } break;
        case 'wizard': ell(ctx, 32, 46, 26, 8); fill(ctx, shade(c, -0.15)); ctx.beginPath(); ctx.moveTo(18, 44); ctx.quadraticCurveTo(30, 20, 40, 6); ctx.quadraticCurveTo(52, 6, 52, 14); ctx.quadraticCurveTo(44, 14, 42, 20); ctx.lineTo(46, 44); ctx.closePath(); fill(ctx, c); drawStar(ctx, 33, 32, 5, c2); break;
        case 'circlet': ctx.beginPath(); ctx.ellipse(32, 34, 20, 9, 0, 0, Math.PI * 2); stroke(ctx, c, 4); circ(ctx, 32, 25, 5); fill(ctx, c2); break;
        case 'bunny': for (const x of [24, 40]) { ell(ctx, x, 26, 6, 18); fill(ctx, c); ell(ctx, x, 27, 3, 13); fill(ctx, c2); } ctx.beginPath(); ctx.ellipse(32, 50, 18, 8, 0, Math.PI, 0); stroke(ctx, c2, 4); break;
        case 'cat': for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(32 + s * 6, 44); ctx.lineTo(32 + s * 16, 16); ctx.lineTo(32 + s * 22, 46); fill(ctx, c); ctx.beginPath(); ctx.moveTo(32 + s * 9, 42); ctx.lineTo(32 + s * 15, 24); ctx.lineTo(32 + s * 19, 43); fill(ctx, c2); } break;
        case 'mushroom': ctx.beginPath(); ctx.ellipse(32, 42, 26, 22, 0, Math.PI, 0); ctx.closePath(); fill(ctx, vgrad(ctx, 20, 42, shade(c, 0.3), c)); for (const [x, y, r] of [[22, 32, 4], [34, 26, 5], [44, 34, 3.5]]) { circ(ctx, x, y, r); fill(ctx, c2); } break;
        case 'crown': case 'bonecrown': ctx.beginPath(); ctx.moveTo(12, 46); for (const [x, y] of [[12, 20], [22, 32], [32, 14], [42, 32], [52, 20], [52, 46]]) ctx.lineTo(x, y); ctx.closePath(); fill(ctx, vgrad(ctx, 14, 46, L.h === 'crown' ? '#fff1a0' : '#ffffff', c)); circ(ctx, 32, 38, 4); fill(ctx, c2); break;
        case 'flower': for (let k = 0; k < 5; k++) drawFlower(ctx, 14 + k * 9, 34 + (k % 2) * 4, 6, k % 2 ? c : '#fff', c2); break;
        case 'coral': {   // Reif mit Korallenästen und Perlen
          ctx.beginPath(); ctx.ellipse(32, 44, 20, 7, 0, 0, Math.PI * 2); stroke(ctx, c2, 4);
          for (const [x, h, a] of [[16, 18, -0.5], [24, 26, -0.2], [32, 30, 0], [40, 26, 0.2], [48, 18, 0.5]]) {
            ctx.beginPath(); ctx.moveTo(x, 42); ctx.lineTo(x + a * h, 42 - h); stroke(ctx, c, 4);
            ctx.beginPath(); ctx.moveTo(x + a * h * 0.5, 42 - h * 0.5); ctx.lineTo(x + a * h * 0.5 + 6 * Math.sign(a || 1), 42 - h * 0.75); stroke(ctx, c, 3);
            circ(ctx, x + a * h, 42 - h, 3); fill(ctx, '#ffe8f0');
          }
          break;
        }
        case 'icecrown': {   // hohe Eiszacken
          ctx.beginPath(); ctx.moveTo(10, 46);
          for (const [x, y] of [[12, 26], [18, 36], [24, 16], [29, 34], [32, 6], [35, 34], [40, 16], [46, 36], [52, 26], [54, 46]]) ctx.lineTo(x, y);
          ctx.closePath(); fill(ctx, vgrad(ctx, 8, 46, '#ffffff', c)); stroke(ctx, c2, 1.5);
          circ(ctx, 32, 40, 4); fill(ctx, c2);
          break;
        }
      }
      break;
    }
    case 'feet':
      for (const dx of [0, 18]) { ctx.beginPath(); ctx.moveTo(12 + dx, 18); ctx.lineTo(22 + dx, 18); ctx.lineTo(24 + dx, 44); ctx.lineTo(30 + dx, 46); ctx.lineTo(30 + dx, 52); ctx.lineTo(10 + dx, 52); ctx.closePath(); fill(ctx, vgrad(ctx, 18, 52, shade(L.c, 0.2), shade(L.c, -0.2))); }
      break;
    case 'ring':
      circ(ctx, 32, 36, 15); stroke(ctx, L.c, 7);
      circ(ctx, 32, 36, 15); stroke(ctx, shade(L.c, 0.4), 2);
      ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 6; ell(ctx, 32, 19, 7, 6); fill(ctx, rgrad(ctx, 32, 19, 7, '#ffffff', shade(L.c, 0.2))); ctx.restore();
      break;
  }
}

function etcIcon(ctx, ic) {
  const c = ic.c;
  switch (ic.k) {
    case 'potion': drawPotion(ctx, c, ic.big); break;
    case 'scroll': rrect(ctx, 14, 14, 36, 38, 5); fill(ctx, vgrad(ctx, 14, 52, '#fff6dc', ic.c)); for (const y of [14, 50]) { rrect(ctx, 10, y - 4, 44, 8, 4); fill(ctx, '#c9a46a'); } drawStar(ctx, 32, 32, 8, ic.c2); break;
    case 'fluff': for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28; circ(ctx, 32 + Math.cos(a) * 14, 34 + Math.sin(a) * 12, 7); fill(ctx, c); } circ(ctx, 32, 34, 14); fill(ctx, shade(c, 0.3)); break;
    case 'spore': for (const [x, y, r] of [[24, 30, 9], [40, 28, 7], [32, 42, 10], [44, 42, 6]]) { circ(ctx, x, y, r); fill(ctx, rgrad(ctx, x, y, r, shade(c, 0.5), c, x - 2, y - 3)); } break;
    case 'leaf': ctx.beginPath(); ctx.moveTo(14, 50); ctx.quadraticCurveTo(10, 14, 50, 12); ctx.quadraticCurveTo(50, 46, 14, 50); fill(ctx, vgrad(ctx, 12, 50, shade(c, 0.3), c)); ctx.beginPath(); ctx.moveTo(14, 50); ctx.quadraticCurveTo(30, 30, 48, 14); stroke(ctx, shade(c, -0.3), 1.5); break;
    case 'fur': ctx.beginPath(); ctx.moveTo(12, 20); for (let k = 0; k < 8; k++) ctx.lineTo(16 + k * 5, k % 2 ? 14 : 20); ctx.lineTo(54, 46); for (let k = 0; k < 8; k++) ctx.lineTo(50 - k * 5, k % 2 ? 52 : 46); ctx.closePath(); fill(ctx, vgrad(ctx, 14, 52, shade(c, 0.25), shade(c, -0.15))); break;
    case 'wood': rrect(ctx, 10, 24, 44, 16, 7); fill(ctx, vgrad(ctx, 24, 40, shade(c, 0.2), shade(c, -0.2))); ell(ctx, 50, 32, 5, 8); fill(ctx, '#e8c48a'); break;
    case 'shell': ctx.beginPath(); ctx.moveTo(10, 48); ctx.quadraticCurveTo(32, 2, 54, 48); ctx.closePath(); fill(ctx, vgrad(ctx, 10, 48, shade(c, 0.35), shade(c, -0.2))); for (const x of [22, 32, 42]) { ctx.beginPath(); ctx.moveTo(32, 46); ctx.lineTo(x, 20); stroke(ctx, shade(c, -0.3), 1.4); } break;
    case 'tooth': ctx.beginPath(); ctx.moveTo(20, 14); ctx.quadraticCurveTo(32, 8, 44, 14); ctx.quadraticCurveTo(40, 38, 32, 54); ctx.quadraticCurveTo(24, 38, 20, 14); fill(ctx, vgrad(ctx, 10, 54, '#ffffff', c)); break;
    case 'essence': ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(32, 8); ctx.bezierCurveTo(52, 26, 48, 54, 32, 54); ctx.bezierCurveTo(16, 54, 12, 26, 32, 8); fill(ctx, rgrad(ctx, 32, 38, 20, '#ffffff', c)); ctx.restore(); break;
    case 'bone': ctx.save(); ctx.translate(32, 32); ctx.rotate(-0.7); rrect(ctx, -16, -4, 32, 8, 4); fill(ctx, c); for (const x of [-17, 17]) for (const y of [-5, 5]) { circ(ctx, x, y, 5.5); fill(ctx, c); } ctx.restore(); break;
    case 'gem': ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(50, 26); ctx.lineTo(32, 56); ctx.lineTo(14, 26); ctx.closePath(); fill(ctx, vgrad(ctx, 8, 56, shade(c, 0.6), shade(c, -0.2))); ctx.restore(); ctx.beginPath(); ctx.moveTo(14, 26); ctx.lineTo(50, 26); ctx.moveTo(32, 8); ctx.lineTo(26, 26); ctx.lineTo(32, 56); stroke(ctx, '#ffffff88', 1.2); break;
  }
}

export function itemIcon(id) {
  const key = 'i:' + id;
  if (cache.has(key)) return cache.get(key);
  const def = ITEMS[id];
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  if (def) {
    if (def.icon) etcIcon(ctx, def.icon);
    else equipIcon(ctx, def);
  }
  const out = finish(c);
  cache.set(key, out);
  return out;
}

function skillGlyph(ctx, k, c) {
  const W = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (k) {
    case 'slash': ctx.beginPath(); ctx.arc(26, 38, 22, -1.2, 0.3); stroke(ctx, W, 6); ctx.beginPath(); ctx.moveTo(14, 50); ctx.lineTo(48, 16); stroke(ctx, c, 4); break;
    case 'rock': circ(ctx, 34, 34, 13); fill(ctx, rgrad(ctx, 34, 34, 13, '#e8e0d0', '#8a8070', 30, 30)); for (const x of [10, 16]) { ctx.beginPath(); ctx.moveTo(x, 28 + x / 3); ctx.lineTo(x + 8, 28 + x / 3); stroke(ctx, W, 3); } break;
    case 'heart': ctx.beginPath(); ctx.moveTo(32, 50); ctx.bezierCurveTo(4, 30, 18, 8, 32, 22); ctx.bezierCurveTo(46, 8, 60, 30, 32, 50); fill(ctx, rgrad(ctx, 32, 30, 24, '#ffd0d8', c)); break;
    case 'whirl': for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(32, 32, 8 + k * 7, k, k + 4); stroke(ctx, k === 1 ? c : W, 4); } break;
    case 'shout': case 'horn': ctx.beginPath(); ctx.moveTo(12, 26); ctx.lineTo(28, 26); ctx.lineTo(42, 14); ctx.lineTo(42, 50); ctx.lineTo(28, 38); ctx.lineTo(12, 38); ctx.closePath(); fill(ctx, c); for (const r of [8, 14]) { ctx.beginPath(); ctx.arc(44, 32, r, -0.7, 0.7); stroke(ctx, W, 3); } break;
    case 'taunt': ctx.font = 'bold 40px sans-serif'; ctx.fillStyle = W; ctx.textAlign = 'center'; ctx.fillText('!', 32, 46); circ(ctx, 32, 32, 22); stroke(ctx, c, 4); break;
    case 'shield': case 'wall': ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(52, 16); ctx.quadraticCurveTo(52, 44, 32, 56); ctx.quadraticCurveTo(12, 44, 12, 16); ctx.closePath(); fill(ctx, vgrad(ctx, 8, 56, shade(c, 0.4), shade(c, -0.2))); if (k === 'wall') { ctx.beginPath(); ctx.moveTo(22, 28); ctx.lineTo(42, 28); ctx.moveTo(22, 38); ctx.lineTo(42, 38); stroke(ctx, W, 3); } else { circ(ctx, 32, 30, 6); fill(ctx, '#f3d27a'); } break;
    case 'quake': ctx.beginPath(); ctx.moveTo(8, 44); ctx.lineTo(20, 36); ctx.lineTo(28, 46); ctx.lineTo(36, 32); ctx.lineTo(44, 44); ctx.lineTo(56, 36); stroke(ctx, W, 4); ctx.beginPath(); ctx.ellipse(32, 46, 24, 7, 0, 0, Math.PI * 2); stroke(ctx, c, 3); for (const [x, y] of [[18, 22], [32, 16], [46, 22]]) { circ(ctx, x, y, 3); fill(ctx, c); } break;
    case 'fire': ctx.beginPath(); ctx.moveTo(32, 8); ctx.bezierCurveTo(50, 24, 50, 54, 32, 54); ctx.bezierCurveTo(14, 54, 12, 34, 24, 22); ctx.bezierCurveTo(24, 32, 30, 34, 32, 8); fill(ctx, rgrad(ctx, 32, 44, 22, '#fff6a0', c)); break;
    case 'frost': for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32 + Math.cos(a) * 22, 32 + Math.sin(a) * 22); stroke(ctx, W, 3.5); ctx.beginPath(); ctx.moveTo(32 + Math.cos(a) * 14 + Math.cos(a + 0.8) * 6, 32 + Math.sin(a) * 14 + Math.sin(a + 0.8) * 6); ctx.lineTo(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14); ctx.lineTo(32 + Math.cos(a) * 14 + Math.cos(a - 0.8) * 6, 32 + Math.sin(a) * 14 + Math.sin(a - 0.8) * 6); stroke(ctx, c, 2.5); } break;
    case 'bolt': ctx.beginPath(); ctx.moveTo(36, 6); ctx.lineTo(18, 34); ctx.lineTo(30, 34); ctx.lineTo(24, 58); ctx.lineTo(46, 26); ctx.lineTo(34, 26); ctx.closePath(); fill(ctx, vgrad(ctx, 6, 58, '#ffffff', c)); break;
    case 'barrier': circ(ctx, 32, 32, 22); fill(ctx, rgrad(ctx, 32, 32, 22, '#ffffff22', c + 'cc')); circ(ctx, 32, 32, 22); stroke(ctx, W, 3); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32 + Math.cos(a) * 22, 32 + Math.sin(a) * 22); stroke(ctx, '#ffffff66', 1.5); } break;
    case 'meteor': circ(ctx, 40, 40, 12); fill(ctx, rgrad(ctx, 40, 40, 12, '#fff6a0', c)); for (const o of [0, 6, 12]) { ctx.beginPath(); ctx.moveTo(30 - o * 0.4, 30 + o * 0.6); ctx.lineTo(10 - o, 10 + o * 0.4); stroke(ctx, '#ffd26b', 3); } break;
    case 'aim': circ(ctx, 32, 32, 20); stroke(ctx, W, 3); circ(ctx, 32, 32, 10); stroke(ctx, c, 3); circ(ctx, 32, 32, 3); fill(ctx, '#ff4d5a'); ctx.beginPath(); ctx.moveTo(32, 6); ctx.lineTo(32, 16); ctx.moveTo(32, 48); ctx.lineTo(32, 58); ctx.moveTo(6, 32); ctx.lineTo(16, 32); ctx.moveTo(48, 32); ctx.lineTo(58, 32); stroke(ctx, W, 3); break;
    case 'poison': ctx.beginPath(); ctx.moveTo(12, 52); ctx.lineTo(46, 18); stroke(ctx, '#e8d7b0', 4); ctx.beginPath(); ctx.moveTo(46, 18); ctx.lineTo(52, 10); ctx.lineTo(42, 14); fill(ctx, '#dfe6ee'); for (const [x, y, r] of [[30, 26, 5], [42, 40, 6], [22, 42, 4]]) { circ(ctx, x, y, r); fill(ctx, c); } break;
    case 'rain': for (let k = 0; k < 5; k++) { const x = 12 + k * 10; ctx.beginPath(); ctx.moveTo(x, 8 + (k % 2) * 6); ctx.lineTo(x - 6, 40 + (k % 2) * 6); stroke(ctx, W, 3); ctx.beginPath(); ctx.moveTo(x - 6, 40 + (k % 2) * 6); ctx.lineTo(x - 9, 34 + (k % 2) * 6); ctx.lineTo(x - 2, 37 + (k % 2) * 6); fill(ctx, c); } ctx.beginPath(); ctx.ellipse(32, 52, 22, 5, 0, 0, Math.PI * 2); stroke(ctx, c, 2.5); break;
    case 'leap': ctx.beginPath(); ctx.arc(32, 40, 18, Math.PI * 1.05, Math.PI * 1.95); stroke(ctx, W, 4); ctx.beginPath(); ctx.moveTo(14, 38); ctx.lineTo(10, 46); ctx.lineTo(20, 44); fill(ctx, W); circ(ctx, 46, 24, 6); fill(ctx, c); break;
    case 'eye': ctx.beginPath(); ctx.moveTo(8, 32); ctx.quadraticCurveTo(32, 8, 56, 32); ctx.quadraticCurveTo(32, 56, 8, 32); fill(ctx, W); circ(ctx, 32, 32, 10); fill(ctx, c); circ(ctx, 32, 32, 4); fill(ctx, '#2a1810'); circ(ctx, 29, 29, 2.5); fill(ctx, W); break;
    case 'heal': ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 8; rrect(ctx, 26, 10, 12, 44, 4); fill(ctx, c); rrect(ctx, 10, 26, 44, 12, 4); fill(ctx, c); ctx.restore(); rrect(ctx, 29, 13, 6, 38, 3); fill(ctx, '#ffffffaa'); break;
    case 'light': ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 12; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; ctx.beginPath(); ctx.moveTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10); ctx.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); stroke(ctx, c, 4); } circ(ctx, 32, 32, 10); fill(ctx, W); ctx.restore(); break;
    case 'bless': drawStar(ctx, 32, 32, 22, c); drawStar(ctx, 32, 32, 10, W); break;
    case 'circle': circ(ctx, 32, 32, 22); stroke(ctx, c, 4); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28 - 1.57; ctx.save(); ctx.translate(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14); rrect(ctx, -2, -6, 4, 12, 1.5); fill(ctx, W); rrect(ctx, -6, -2, 12, 4, 1.5); fill(ctx, W); ctx.restore(); } break;
    case 'fist': rrect(ctx, 14, 22, 34, 24, 8); fill(ctx, W); for (let k = 0; k < 4; k++) { rrect(ctx, 14 + k * 8.6, 16, 8, 16, 4); fill(ctx, W); stroke(ctx, shade(c, -0.3), 1.6); } rrect(ctx, 10, 32, 20, 9, 4); fill(ctx, W); stroke(ctx, shade(c, -0.3), 1.6); break;
    case 'uppercut': ctx.save(); ctx.translate(12, 25); ctx.scale(0.64, 0.64); skillGlyph(ctx, 'fist', c); ctx.restore(); ctx.beginPath(); ctx.moveTo(12, 34); ctx.quadraticCurveTo(14, 14, 32, 5); ctx.quadraticCurveTo(50, 14, 52, 34); ctx.quadraticCurveTo(44, 24, 32, 22); ctx.quadraticCurveTo(20, 24, 12, 34); fill(ctx, W); break;
    case 'dash': for (const [y, x] of [[20, 8], [32, 4], [44, 12]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y); stroke(ctx, c, 4); } ctx.beginPath(); ctx.moveTo(26, 12); ctx.lineTo(56, 32); ctx.lineTo(26, 52); ctx.lineTo(35, 32); ctx.closePath(); fill(ctx, W); break;
    case 'axe': ctx.beginPath(); ctx.moveTo(18, 56); ctx.lineTo(40, 12); stroke(ctx, '#e8d7b0', 5); ctx.beginPath(); ctx.moveTo(32, 10); ctx.quadraticCurveTo(58, 8, 56, 36); ctx.quadraticCurveTo(44, 28, 26, 32); ctx.closePath(); fill(ctx, W); break;
    case 'blood': for (const [x, y, r] of [[32, 38, 14], [14, 24, 6], [50, 22, 7]]) { ctx.beginPath(); ctx.moveTo(x, y - r * 1.9); ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.4, x + r, y + r * 0.2); ctx.arc(x, y + r * 0.2, r, 0, Math.PI); ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.4, x, y - r * 1.9); fill(ctx, W); } circ(ctx, 28, 42, 4); fill(ctx, c); break;
    case 'skull': circ(ctx, 32, 27, 18); fill(ctx, W); rrect(ctx, 22, 38, 20, 15, 4); fill(ctx, W); for (const x of [24, 40]) { circ(ctx, x, 28, 5.5); fill(ctx, shade(c, -0.5)); } for (const x of [28, 32, 36]) { ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, 53); stroke(ctx, shade(c, -0.5), 2); } break;
    case 'paw': ctx.beginPath(); ctx.ellipse(32, 42, 14, 11, 0, 0, 7); fill(ctx, W); for (const [x, y, a] of [[14, 29, -0.5], [25, 19, -0.15], [39, 19, 0.15], [50, 29, 0.5]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 7, a, 0, 7); fill(ctx, W); ctx.beginPath(); ctx.moveTo(x + a * 6, y - 8); ctx.lineTo(x + a * 14, y - 15); stroke(ctx, c, 3.5); } break;
    case 'bear': for (const x of [15, 49]) { circ(ctx, x, 17, 9); fill(ctx, W); circ(ctx, x, 17, 4.5); fill(ctx, c); } circ(ctx, 32, 34, 21); fill(ctx, W); ctx.beginPath(); ctx.ellipse(32, 43, 11, 8.5, 0, 0, 7); fill(ctx, c); ctx.beginPath(); ctx.ellipse(32, 38.5, 5, 3.5, 0, 0, 7); fill(ctx, shade(c, -0.7)); for (const s of [-1, 1]) { circ(ctx, 32 + s * 9.5, 29, 3.4); fill(ctx, shade(c, -0.7)); ctx.beginPath(); ctx.moveTo(32 + s * 15, 21); ctx.lineTo(32 + s * 5, 25); stroke(ctx, shade(c, -0.7), 3); ctx.beginPath(); ctx.moveTo(32 + s * 6, 46); ctx.lineTo(32 + s * 5, 51); stroke(ctx, W, 3.5); } break;
    case 'claw': for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(14 + i * 11, 8 + Math.abs(i - 1.5) * 4); ctx.quadraticCurveTo(24 + i * 9, 30, 10 + i * 9, 57 - Math.abs(i - 1.5) * 3); ctx.quadraticCurveTo(17 + i * 9, 30, 14 + i * 11, 8 + Math.abs(i - 1.5) * 4); ctx.closePath(); fill(ctx, i % 2 ? W : c); stroke(ctx, W, 2); } break;
    case 'honey': rrect(ctx, 15, 24, 34, 31, 11); fill(ctx, '#c9742e'); rrect(ctx, 13, 17, 38, 9, 4); fill(ctx, W); ctx.beginPath(); ctx.moveTo(15, 26); ctx.lineTo(49, 26); ctx.lineTo(49, 33); ctx.quadraticCurveTo(45, 40, 41, 33); ctx.quadraticCurveTo(37, 52, 31, 36); ctx.quadraticCurveTo(26, 44, 22, 34); ctx.quadraticCurveTo(18, 38, 15, 32); ctx.closePath(); fill(ctx, c); ctx.beginPath(); ctx.moveTo(44, 17); ctx.lineTo(54, 5); stroke(ctx, W, 4); break;
    case 'ghost': ctx.beginPath(); ctx.moveTo(14, 56); ctx.bezierCurveTo(4, 34, 12, 8, 34, 8); ctx.bezierCurveTo(56, 8, 58, 36, 50, 50); ctx.quadraticCurveTo(44, 42, 40, 53); ctx.quadraticCurveTo(33, 43, 28, 55); ctx.quadraticCurveTo(22, 46, 14, 56); fill(ctx, W); for (const x of [27, 42]) { ctx.beginPath(); ctx.ellipse(x, 26, 4, 6, 0, 0, 7); fill(ctx, shade(c, -0.6)); } ctx.beginPath(); ctx.ellipse(34.5, 38, 4, 5, 0, 0, 7); fill(ctx, shade(c, -0.6)); break;
    case 'bones': ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(32, 56); stroke(ctx, W, 6); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(32, 15 + i * 10); ctx.bezierCurveTo(32 + s * 28, 11 + i * 10, 32 + s * (26 - i * 2), 27 + i * 9, 32 + s * 10, 26 + i * 9); stroke(ctx, i % 2 ? c : W, 4.5); } break;
    case 'hands': ctx.beginPath(); ctx.ellipse(32, 56, 27, 6, 0, 0, 7); fill(ctx, shade(c, -0.3)); ctx.beginPath(); ctx.moveTo(24, 57); ctx.lineTo(26, 40); ctx.lineTo(38, 40); ctx.lineTo(38, 57); ctx.closePath(); fill(ctx, W); rrect(ctx, 21, 29, 23, 15, 6); fill(ctx, W); for (const [x, y, mx, my, ex, ey] of [[23, 34, 13, 30, 8, 21], [25, 31, 20, 20, 19, 8], [32, 30, 32, 17, 33, 5], [39, 31, 44, 20, 46, 9], [42, 38, 52, 34, 57, 26]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); stroke(ctx, W, 5); circ(ctx, mx, my, 3.6); fill(ctx, W); circ(ctx, mx, my, 1.4); fill(ctx, c); } break;
    case 'magnet': ctx.beginPath(); ctx.arc(32, 28, 15, Math.PI, 0); stroke(ctx, W, 9); for (const x of [17, 47]) { ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x, 42); stroke(ctx, W, 9); ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, 52); stroke(ctx, c, 9); } break;
    case 'wave': for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(8, 32, 16 + k * 13, -0.85, 0.85); stroke(ctx, k === 1 ? c : W, 6); } break;
    case 'spin': for (const a of [0, 2.09, 4.19]) { ctx.save(); ctx.translate(32, 32); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(4, -4); ctx.quadraticCurveTo(12, -28, 26, -14); ctx.quadraticCurveTo(14, -14, 8, 4); ctx.closePath(); fill(ctx, W); ctx.restore(); } circ(ctx, 32, 32, 6); fill(ctx, c); break;
    case 'sun': for (let k = 0; k < 10; k++) { const a = k * 0.628; ctx.beginPath(); ctx.moveTo(32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17); ctx.lineTo(32 + Math.cos(a) * (k % 2 ? 23 : 28), 32 + Math.sin(a) * (k % 2 ? 23 : 28)); stroke(ctx, W, 4); } circ(ctx, 32, 32, 13); fill(ctx, rgrad(ctx, 32, 32, 13, '#ffffff', c)); break;
    case 'wings': for (const s of [-1, 1]) { ctx.save(); ctx.translate(32, 34); ctx.scale(s, 1); ctx.beginPath(); ctx.moveTo(3, 8); ctx.quadraticCurveTo(6, -18, 28, -22); ctx.quadraticCurveTo(28, -10, 22, -6); ctx.quadraticCurveTo(24, 2, 16, 4); ctx.quadraticCurveTo(16, 12, 3, 16); ctx.closePath(); fill(ctx, W); ctx.restore(); } circ(ctx, 32, 40, 4); fill(ctx, c); break;
    case 'spear': ctx.beginPath(); ctx.moveTo(8, 56); ctx.lineTo(42, 22); stroke(ctx, W, 5); ctx.beginPath(); ctx.moveTo(58, 6); ctx.lineTo(50, 32); ctx.lineTo(32, 14); ctx.closePath(); fill(ctx, W); ctx.beginPath(); ctx.moveTo(14, 38); ctx.lineTo(24, 28); stroke(ctx, c, 4); ctx.beginPath(); ctx.moveTo(26, 50); ctx.lineTo(36, 40); stroke(ctx, c, 4); break;
    case 'chain': for (const [x, y] of [[14, 46], [28, 22], [46, 38], [54, 14]]) { circ(ctx, x, y, 6); fill(ctx, W); } ctx.beginPath(); ctx.moveTo(14, 46); ctx.lineTo(22, 34); ctx.lineTo(18, 30); ctx.lineTo(28, 22); ctx.lineTo(38, 24); ctx.lineTo(36, 34); ctx.lineTo(46, 38); ctx.lineTo(44, 26); ctx.lineTo(54, 14); stroke(ctx, c, 4); break;
    case 'cloud': circ(ctx, 22, 28, 11); fill(ctx, W); circ(ctx, 36, 22, 14); fill(ctx, W); circ(ctx, 47, 31, 9); fill(ctx, W); rrect(ctx, 14, 28, 40, 12, 6); fill(ctx, W); for (const x of [22, 34, 46]) { ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x - 5, 56); stroke(ctx, c, 4); } break;
    case 'trap': ctx.beginPath(); ctx.arc(32, 40, 22, Math.PI, 0); stroke(ctx, W, 5); ctx.beginPath(); ctx.moveTo(8, 48); ctx.lineTo(56, 48); stroke(ctx, W, 5); for (let k = 0; k < 5; k++) { const a = Math.PI + 0.45 + k * 0.56; ctx.beginPath(); ctx.moveTo(32 + Math.cos(a - 0.16) * 21, 40 + Math.sin(a - 0.16) * 21); ctx.lineTo(32 + Math.cos(a) * 9, 40 + Math.sin(a) * 9); ctx.lineTo(32 + Math.cos(a + 0.16) * 21, 40 + Math.sin(a + 0.16) * 21); ctx.closePath(); fill(ctx, c); } break;
    case 'fan': for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.42, x = 32 + Math.cos(a) * 44, y = 56 + Math.sin(a) * 44; ctx.beginPath(); ctx.moveTo(32, 56); ctx.lineTo(x, y); stroke(ctx, k % 2 ? c : W, 3.5); ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); fill(ctx, W); ctx.restore(); } break;
    case 'hammer': ctx.save(); ctx.translate(32, 32); ctx.rotate(0.7); rrect(ctx, -3, -8, 6, 36, 2); fill(ctx, '#e8d7b0'); rrect(ctx, -17, -24, 34, 18, 4); fill(ctx, W); rrect(ctx, -17, -18, 34, 5, 1); fill(ctx, c); ctx.restore(); break;
    case 'siphon': for (const [x, y] of [[9, 12], [55, 12], [6, 46], [58, 46]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x < 32 ? 26 : 38, y, 32, 32); stroke(ctx, '#ffffff', 5); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x < 32 ? 26 : 38, y, 32, 32); stroke(ctx, c, 2); circ(ctx, x, y, 4); fill(ctx, c); }   // alles strömt ins Herz
      ctx.beginPath(); ctx.moveTo(32, 50); ctx.bezierCurveTo(6, 32, 18, 14, 32, 25); ctx.bezierCurveTo(46, 14, 58, 32, 32, 50); fill(ctx, c); ctx.beginPath(); ctx.moveTo(32, 50); ctx.bezierCurveTo(6, 32, 18, 14, 32, 25); ctx.bezierCurveTo(46, 14, 58, 32, 32, 50); stroke(ctx, W, 3); break;
    case 'give': ctx.beginPath(); ctx.moveTo(32, 42); ctx.bezierCurveTo(12, 27, 21, 14, 32, 22); ctx.bezierCurveTo(43, 14, 52, 27, 32, 42); fill(ctx, W);   // das Herz strahlt aus
      for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39; ctx.save(); ctx.translate(32 + Math.cos(a) * 24, 30 + Math.sin(a) * 24); ctx.rotate(a + Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 4); ctx.lineTo(-6, 4); ctx.closePath(); fill(ctx, W); ctx.restore(); } break;
    case 'revive': ctx.save(); ctx.shadowColor = '#fff6a0'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(44, 30); ctx.lineTo(36, 30); ctx.lineTo(36, 54); ctx.lineTo(28, 54); ctx.lineTo(28, 30); ctx.lineTo(20, 30); ctx.closePath(); fill(ctx, c); ctx.restore(); for (const x of [14, 50]) { ctx.beginPath(); ctx.moveTo(x, 50); ctx.quadraticCurveTo(x + (x < 32 ? -4 : 4), 36, x, 24); stroke(ctx, W, 3); } break;
  }
}

export function skillIcon(id) {
  const def = SKILLS[id];
  return glyphIcon(def?.icon?.k, def?.icon?.c || '#ffffff');
}
// Stein mit Zeichen; stage hebt hervor (2 = Rand und Strahlen, 5 = Entfesselung mit Goldrand)
export function glyphIcon(kind, col, stage = 0) {
  const key = `s:${kind}:${col}:${stage}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  // farbiger Hintergrund-Stein
  rrect(ctx, 2, 2, 60, 60, 12);
  fill(ctx, rgrad(ctx, 32, 32, 46, shade(col, -0.25), shade(col, -0.65), 24, 18));
  ctx.save();
  rrect(ctx, 2, 2, 60, 60, 12); ctx.clip();
  ell(ctx, 32, 6, 34, 16); fill(ctx, 'rgba(255,255,255,0.18)');
  if (stage >= 2) for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(32, 32); ctx.arc(32, 32, 46, k * 0.785, k * 0.785 + 0.24); ctx.closePath(); fill(ctx, 'rgba(255,255,255,0.13)'); }
  ctx.restore();
  if (kind) skillGlyph(ctx, kind, col);
  if (stage >= 2) { rrect(ctx, 3, 3, 58, 58, 11); stroke(ctx, stage >= 5 ? '#ffe27a' : '#ffffffaa', stage >= 5 ? 4 : 2.5); }
  if (stage >= 3) for (const [x, y] of stage >= 5 ? [[10, 10], [54, 10], [10, 54], [54, 54]] : [[54, 10]]) { circ(ctx, x, y, 3.4); fill(ctx, '#ffe27a'); }
  cache.set(key, c);
  return c;
}

export function iconTo(container, canvas) {
  container.innerHTML = '';
  const c = makeCanvas(canvas.width, canvas.height);
  c.getContext('2d').drawImage(canvas, 0, 0);
  container.appendChild(c);
  return c;
}
