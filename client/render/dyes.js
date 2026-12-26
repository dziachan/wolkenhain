// Eigene Farbwelten der Ur-Sets. Korallen, Pilze, Knochen und Eis haben im Modell feste Farben;
// hier steht, welche Farbfamilie (heller Ankerton, Schattierungen inbegriffen) wohin wechselt.
// Dritter Wert = Leuchtkraft (über 1 strahlt die Fläche auch im Schatten).
import * as THREE from 'three';

const SHELL = { hell: '#ffdfbb', rosa: '#ffac8c' }, BONE = '#fff2cd';
const DYES = {
  ur_sporen: [['#b12638', '#5fe52a', 1.5], [BONE, '#e6ff9a', 1.2], ['#dfa240', '#a8c23a']],
  ur_koralle: [['#ff725d', '#eef4ff', 1.15], ['#ffaf97', '#ffffff', 1.2], [SHELL.rosa, '#a9b8ff'], [SHELL.hell, '#ecdcff'], [BONE, '#f4f0ff'], ['#163d56', '#0a1440'], ['#2aafaf', '#3a6cff'], ['#60fff1', '#7ff0ff', 1.4]],
  ur_nachtfels: [[BONE, '#ffc23a', 1.1], ['#af53e5', '#ff2a22', 1.5], ['#bf3dff', '#ff3a22', 1.6], ['#d8e6ff', '#d9942e'], ['#81869c', '#4a3438']],
  ur_frost: [['#2a47a0', '#5a1fc0', 1.2], ['#53b8fb', '#b04cff', 1.5], ['#bdf6fb', '#f0b4ff', 1.4], [BONE, '#ffd8ff', 1.4], ['#fffafa', '#b9b2ea'], ['#1c325c', '#0e0b30'], ['#d8e6ff', '#c9b8ff'], ['#168aff', '#ff5af0', 1.5]],
};
// Diese Töne (Glanzpunkte, Schwarz, Stahl, Gold, Leder) bleiben, wenn die Palette sie nicht nennt.
const KEEP = ['#fffbdc', '#161626', '#221c32', '#1c162a', '#1c1c32', '#81869c', '#dfa240', '#63322a', '#fff6ec'];

const _c = new THREE.Color();
const peak = (c) => Math.max(c.r, c.g, c.b, 1e-4);
// Farbton ohne Helligkeit, im Farbraum des Bildschirms verglichen
const tone = (c) => { const [r, g, b] = _c.copy(c).convertLinearToSRGB().toArray(), m = Math.max(r, g, b, 1e-4); return [r / m, g / m, b / m]; };
const ready = new Map();
function palette(name) {
  if (!ready.has(name)) {
    const list = DYES[name], used = new Set(list.map(([from]) => from));
    ready.set(name, [...list, ...KEEP.filter((k) => !used.has(k)).map((k) => [k])].map(([from, to, glow = 1]) => {
      const f = new THREE.Color(from);
      return { tone: tone(f), peak: peak(f), to: to && new THREE.Color(to).multiplyScalar(glow) };
    }));
  }
  return ready.get(name);
}
// Feste Modellfarbe c umfärben (verändert c)
export function dye(name, c) {
  if (!DYES[name]) return c;
  const t = tone(c);
  let best = null, bd = 0.17;
  for (const p of palette(name)) {
    const d = Math.hypot(p.tone[0] - t[0], p.tone[1] - t[1], p.tone[2] - t[2]);
    if (d < bd) { bd = d; best = p; }
  }
  if (best?.to) { const k = peak(c) / best.peak; c.copy(best.to).multiplyScalar(k); }
  return c;
}
