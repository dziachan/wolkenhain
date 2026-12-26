// Fertigkeiten, die von einem zum nächsten springen (Meldung „hop“ vom Server, m.to = Reihenfolge):
//   Schildwurf = goldgeränderter Schild prallt ab und kehrt zurück · Wirbelkick = der Kämpfer tritt sich durch die Reihe · Heilende Welle = Woge zwischen Freund und Feind
import * as THREE from 'three';
import { V, later, snd, add, H, pos, dust } from './skillfx.js';
import { ring, ribbon, airRing, ghosts, cut, lift } from './meleefx.js';
import { stream, wave, drops, heal } from './magicfx.js';
import { lum, mesh, glow, group, comet, WATER, chest, flight, mark } from './magickit.js';

function shieldModel() {
  const face = mesh(new THREE.SphereGeometry(0.62, 20, 10, 0, Math.PI * 2, 0, 0.95), lum('#3f7fe0', 0.45), 0, -0.36, 0), rim = mesh(new THREE.TorusGeometry(0.52, 0.075, 8, 28), lum('#ffd45a', 0.55), 0, 0, 0, Math.PI / 2);
  const boss = mesh(new THREE.OctahedronGeometry(0.17), lum('#fff2c0', 0.8), 0, 0.27, 0), g = group(face, rim, boss); face.material.side = THREE.DoubleSide;
  for (let k = 0; k < 4; k++) g.add(mesh(new THREE.BoxGeometry(0.09, 0.05, 0.4), lum('#ffd45a', 0.5), Math.sin(k * 1.571) * 0.3, 0.17, Math.cos(k * 1.571) * 0.3, 0.5 * Math.cos(k * 1.571), k * 1.571, 0));
  return g;
}
function shieldThrow(fx, src, list, ms) {
  const g = group(shieldModel(), glow('#8fc0ff', 1.8)), stops = [src, ...list, src], at = stops.map((e) => chest(e)), T = (stops.length - 1) * ms, P = V();
  let i = 0;
  add(fx, g, T / 1000 + 0.05, (k, dt, d) => {
    const t = Math.min(stops.length - 1.001, d.t * 1000 / ms), n = Math.floor(t), u = t - n;
    for (const q of [n, n + 1]) if (stops[q] === src || !stops[q].dead) at[q] = chest(stops[q]);
    P.lerpVectors(at[n], at[n + 1], u); P.y += Math.sin(u * Math.PI) * 0.35; g.position.copy(P); g.rotation.set(0.25, d.t * 26, 0.12); g.visible = k < 1;
    while (i < n) {   // Abprall
      i++; const p = at[i], e = stops[i]; ring(fx, p.x, p.z, '#ffd45a', 0.3, 1.6, 0.3); fx.sparks(p.x, p.y, p.z, '#ffe9a8', 10, 8); cut(fx, p.x, p.y, p.z, { ang: 0.5 - (i % 2), len: 3.2, w: 0.3, c: '#a8d0ff', life: 0.22 }); snd(fx, 'metal', 0.55, p.x, p.z); lift(e, 0.35, 260); fx.shakeCam(0.18);
    }
  });
  ribbon(fx, () => (g.parent && g.visible ? [g.position.clone().add(V(0, 0.2, 0)), g.position.clone().add(V(0, -0.2, 0))] : null), { life: T / 1000 + 0.1, keep: 0.2, c: '#5a9cff', core: '#fff2c0' });
  later(T, () => { if (src.dead) return; const p = chest(src); airRing(fx, p, src.f || 0, { r: 1.2, c: '#ffd45a' }); ring(fx, src.rx, src.rz, '#8fc0ff', 0.3, 1.7, 0.35); snd(fx, 'metal', 0.5, p.x, p.z); });
}
function kicks(fx, src, list, ms) {
  ghosts(fx, src, '#9af0ff', 0, list.length * ms, 40, { a: 0.45 });
  list.forEach((e, i) => later(i * ms + 30, () => {
    const p = chest(e), a = Math.atan2(p.x - src.rx, p.z - src.rz); cut(fx, p.x, p.y, p.z, { ang: i % 2 ? -0.35 : 0.35, len: 3.6, w: 0.5, c: '#7ae8ff', life: 0.26 }); airRing(fx, p, a, { r: 1.3, c: '#c8f8ff' });
    fx.sparks(p.x, p.y, p.z, '#d8fbff', 9, 8); dust(fx, e.rx, e.rz, { r: 0.5, n: 2, sp: 3, size: 0.5 }); snd(fx, 'punch', 0.4 + i * 0.06, p.x, p.z); lift(e, 0.6, 300); fx.shakeCam(0.2 + i * 0.05);
  }));
}
function surge(fx, src, list, ms) {
  let from = src;
  list.forEach((e, i) => {
    const a = from; from = e;
    later(i * ms, () => {
      const p = chest(a), foe = e.k === 'm', o = group(comet(0.42, 1.5, WATER, { cut: 0.12 }));
      flight(fx, p, e, o, ms, { arc: 0.9, onHit: (t) => {
        wave(fx, e.rx, e.rz, foe ? 1.9 : 1.5, { h: foe ? 1.3 : 0.7, ms: 420 }); drops(fx, t.x, t.y, t.z, foe ? 12 : 7, 4, 5); snd(fx, 'wet', foe ? 0.5 : 0.35, e.rx, e.rz);
        if (foe) { lift(e, 0.4, 260); ring(fx, e.rx, e.rz, '#5fd6e0', 0.3, 1.8, 0.3); } else { heal(fx, e, { n: 8, c: '#8affd0' }); mark(fx, 'lotus', e.rx, e.rz, 1.5, { c: '#8affd0', life: 0.9, spin: 0.9 }); }
      } });
      stream(fx, () => p, () => chest(e), { ms, r: 0.28, life: 0.3 });
    });
  });
}
export function hopFx(fx, m) {
  const src = fx.game.ents.get(m.id), list = m.to.map((id) => fx.game.ents.get(id)).filter(Boolean);
  if (!src || !list.length) return;
  (m.k === 'waechter2' ? shieldThrow : m.k === 'sturm2' ? kicks : surge)(fx, src, list, m.ms);
}
