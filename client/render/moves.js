// Eigene Bewegungen der Fertigkeiten: hier der Nahkampf, Zauber, Bogen und Heilung in spellmoves.js. Jede Fertigkeit ist eine kleine Choreografie aus Haltungen;
// Hände und Füße werden per inverser Kinematik gesetzt und als AnimationClip für das Spielmodell gebacken.
//
// Haltung (alle Werte in Modell-Metern bzw. Bogenmaß, Figur schaut nach +Z, links ist +X):
//   h  Hüfte: Verschiebung [x, y, z]              r  ganzer Körper: [Neigen, Drehen, Kippen] (volle Drehungen möglich)
//   s  Rücken: [Beugen, Drehen, Kippen]           n  Kopf: [Nicken, Drehen, Kippen]
//   R L  rechte / linke Hand, gemessen von der Schulter, in Blickrichtung des Körpers
//   F G  rechter / linker Fuß (Knöchel, 0.11 = Boden)      a  0 = Füße stehen am Boden, 1 = hängen an der Hüfte (Sprung)
//   b  Klingenrichtung        o  Ellbogen nach außen [rechts, links] 0…1        w  1 = linke Hand frei trotz Zweihänder
// Was in einer Haltung fehlt, bleibt wie in der vorigen. Zeit in Sekunden; der Treffer liegt genau bei hitAt(d) (shared/data/paths.js).
import * as THREE from 'three';
import { hitAt } from '../../shared/data/paths.js';
import { spellMoves } from './spellmoves.js';

const PI2 = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EASE = {
  l: (k) => k, i: (k) => k * k * k, o: (k) => 1 - (1 - k) ** 3, io: (k) => k * k * (3 - 2 * k),
  b: (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2,   // schwingt leicht über
};
const START = { h: [0, -0.05, 0], r: [0, 0, 0], s: [0, 0, 0], n: [0, 0, 0], R: [0.05, -0.08, 0.27], L: [-0.05, -0.08, 0.3], F: [-0.17, 0.11, -0.15], G: [0.17, 0.11, 0.16], a: [0], b: [0.1, 0.8, 0.55], o: [0.25, 0.25], w: [0], d: [0, 0] };
const k = (t, p = {}, e = 'io') => ({ t, p, e });
const wide = { F: [-0.34, 0.11, 0], G: [0.34, 0.11, 0] };
const lunge = { F: [-0.17, 0.13, -0.42], G: [0.14, 0.11, 0.5] };
// zurück in die Grundhaltung, volle Drehungen bleiben stehen
const rest = (t, yaw = 0, pitch = 0) => k(t, { ...START, r: [pitch, yaw, 0] });
const mir = (v) => [-v[0], v[1], v[2]];
const both = (v, o = 0.3) => ({ R: v, L: mir(v), o: [o, o] });

// hold = so lange unterbricht Loslaufen die Bewegung nicht, run = läuft auch beim Gehen weiter
const M = {
  // ------------------------------------------------------------------ Faustkämpfer · Himmelsfaust
  himmelsfaust1(d, H) {   // links, rechts (und mehr): jeder Schlag ein Ausfallschritt
    const out = [k(0)], st = (d.hitMs || 150) / 1000, n = d.hits || 2;
    for (let i = 0; i < n; i++) {
      const t = H + i * st, z = 0.1 + i * 0.09, left = i % 2 === 0, last = i === n - 1;
      out.push(k(t - Math.min(0.09, st * 0.55), left ? { s: [0.1, 0.55, 0], L: [0.06, -0.06, 0], h: [0, -0.14, z - 0.1] } : { s: [0.1, -0.75, 0], R: [-0.08, -0.04, -0.12], h: [0, -0.16, z - 0.05] }, 'o'));
      out.push(k(t, left ? { s: [0.18, -0.75, 0], L: [-0.1, 0.03, 0.48], R: [0.06, 0, 0.16], h: [0, -0.14, z], G: [0.15, 0.11, 0.34 + z] } : { s: [0.25, 0.95, 0], R: [0.1, 0.03, 0.48], L: [0, -0.02, 0.16], h: [0, -0.2, z + 0.08], F: [-0.16, 0.13, -0.3], G: [0.15, 0.11, 0.42 + z] }, 'i'));
      if (last) out.push(k(t + 0.16, {}));
    }
    return [...out, rest(out.at(-1).t + 0.24)];
  },
  himmelsfaust2: (d, H) => [k(0),   // tief in die Knie, dann Aufwärtshaken mit Drehsprung
    k(H - 0.12, { h: [0, -0.38, 0.05], s: [0.6, -0.85, 0], R: [-0.04, -0.4, 0.02], L: [-0.05, 0.02, 0.28], F: [-0.24, 0.11, -0.2], G: [0.2, 0.11, 0.24] }, 'o'),
    k(H, { h: [0, 0.05, 0.2], s: [-0.15, 0.8, 0], R: [0.12, 0.24, 0.36], L: [0.05, -0.3, 0.05] }, 'i'),
    k(H + 0.16, { h: [0, 0.75, 0.22], r: [-0.12, 1.9, 0], s: [-0.3, 0.5, 0.12], R: [0.05, 0.475, 0.06], L: [0.12, -0.42, 0.05], a: [1], F: [-0.12, 0.44, 0.2], G: [0.1, 0.16, -0.08], n: [-0.4, 0, 0] }, 'o'),
    k(H + 0.4, { h: [0, 0.35, 0.18], r: [0, 5.4, 0], R: [0.02, 0.3, 0.2] }, 'l'),
    k(H + 0.52, { h: [0, -0.26, 0.15], r: [0, PI2, 0], s: [0.3, 0, 0], a: [0], F: [-0.24, 0.11, -0.12], G: [0.22, 0.11, 0.3], R: [0.02, -0.1, 0.26], L: [-0.02, -0.12, 0.28], n: [0, 0, 0] }, 'i'), rest(H + 0.76, PI2)],
  himmelsfaust3() {   // Reiterstand, Fäuste an die Hüfte, Kraft sammeln, ausbrechen
    const out = [k(0), k(0.18, { ...wide, h: [0, -0.33, 0], s: [0.22, 0, 0], ...both([-0.06, -0.27, -0.06], 0), n: [0.35, 0, 0] }, 'o')];
    for (let i = 0; i < 5; i++) out.push(k(0.26 + i * 0.08, { h: [i % 2 ? 0.018 : -0.018, -0.34 - i * 0.008, 0], s: [0.24 + i * 0.03, 0, 0] }));
    return [...out, k(0.72, { h: [0, -0.16, 0], s: [-0.32, 0, 0], ...both([-0.3, -0.24, 0.12], 0.6), n: [-0.45, 0, 0] }, 'b'), k(1.0, {}), rest(1.25)];
  },
  himmelsfaust4: (d, H) => [k(0),   // die linke Hand zielt, die rechte Faust geht weit zurück, ein einziger gerader Schlag
    k(0.16, { h: [0, -0.26, -0.18], s: [0.05, -1.05, 0], R: [-0.14, 0.02, -0.34], L: [-0.06, 0.08, 0.47], F: [-0.24, 0.11, -0.42], G: [0.16, 0.11, 0.22], n: [0.1, 0, 0], o: [0.9, 0.2] }, 'o'),
    k(H - 0.09, { h: [0, -0.31, -0.24], s: [0.02, -1.2, 0], R: [-0.16, 0.03, -0.39] }),
    k(H, { h: [0, -0.24, 0.5], s: [0.38, 1.1, 0], R: [0.13, 0.04, 0.485], L: [0.14, -0.2, -0.22], F: [-0.16, 0.15, -0.42], G: [0.14, 0.11, 0.78], o: [0.1, 0.8] }, 'i'),
    k(H + 0.36, { h: [0, -0.27, 0.53] }), rest(H + 0.64)],
  himmelsfaust5: (d, H) => [k(0), k(0.13, { h: [0, -0.4, 0], s: [0.5, 0, 0], ...both([-0.1, -0.36, -0.2]) }, 'o'),   // hoch in den Himmel, mit der Faust voran herab
    k(0.42, { h: [0, 1.75, 0.05], s: [-0.55, -0.7, 0], R: [-0.16, 0.36, -0.22], L: [0.05, 0.2, 0.38], a: [1], F: [-0.12, 0.42, -0.36], G: [0.14, 0.6, 0.1], n: [0.4, 0, 0], o: [0.8, 0.2] }, 'o'),
    k(H - 0.14, { h: [0, 1.7, 0.1], s: [-0.65, -0.85, 0] }),
    k(H, { h: [0, -0.46, 0.34], r: [0.3, 0, 0], s: [0.65, 0.6, 0], R: [0.1, -0.44, 0.18], L: [0.3, 0.12, -0.25], a: [0], F: [-0.2, 0.14, -0.22], G: [0.24, 0.11, 0.62], n: [0.2, 0, 0] }, 'i'),
    k(H + 0.42, {}), rest(H + 0.72)],

  // ------------------------------------------------------------------ Faustkämpfer · Beben
  beben1: (d, H) => [k(0),   // beide Fäuste über den Kopf und in den Boden
    k(H - 0.13, { h: [0, 0.07, 0], s: [-0.42, 0, 0], ...both([0.09, 0.44, -0.08]), F: [-0.26, 0.15, -0.05], G: [0.26, 0.15, 0.05], n: [-0.3, 0, 0] }, 'o'),
    k(H, { h: [0, -0.46, 0.08], s: [0.95, 0, 0], ...both([0.07, -0.36, 0.3]), F: [-0.34, 0.11, -0.08], G: [0.34, 0.11, 0.08], n: [0.35, 0, 0] }, 'i'),
    k(H + 0.24, {}), rest(H + 0.5)],
  beben2: (d, H) => [k(0),   // die Faust schürft über den Boden und reißt die Erde nach oben
    k(H - 0.12, { h: [0, -0.44, -0.05], s: [0.62, -1.0, 0.1], R: [-0.14, -0.44, -0.12], L: [0.1, 0.05, 0.3], F: [-0.3, 0.11, -0.28], G: [0.24, 0.11, 0.3], n: [-0.1, 0, 0] }, 'o'),
    k(H, { h: [0, -0.3, 0.2], s: [0.3, 0.4, 0], R: [0.03, -0.24, 0.42] }, 'i'),
    k(H + 0.13, { h: [0, -0.04, 0.24], s: [-0.25, 1.0, 0], R: [0.1, 0.44, 0.16], L: [0.2, -0.3, -0.12], G: [0.18, 0.11, 0.46] }, 'o'),
    k(H + 0.34, {}), rest(H + 0.6)],
  beben3: (d, H) => [k(0),   // Arme weit auf, greifen, alles an die Brust reißen
    k(H - 0.2, { h: [0, -0.1, 0.14], s: [0.18, 0, 0], ...both([-0.3, 0.12, 0.33], 0.5), ...wide }, 'o'),
    k(H - 0.09, { ...both([-0.26, 0.1, 0.38], 0.5) }),
    k(H, { h: [0, -0.38, -0.14], s: [0.3, 0, 0], ...both([0.14, -0.08, 0.12], 1), n: [0.25, 0, 0] }, 'i'),
    k(H + 0.14, { h: [0, -0.4, -0.1] }), k(H + 0.26, { h: [0, -0.1, 0], s: [-0.25, 0, 0], ...both([-0.36, -0.12, 0.14], 0.7), n: [-0.2, 0, 0] }, 'b'), rest(H + 0.55)],
  beben4(d, H) {   // Sumo-Stampfer, abwechselnd rechts und links
    const out = [k(0)], st = (d.waveMs || 600) / 1000, n = d.waves || 3;
    for (let i = 0; i < n; i++) {
      const t = H + i * st, r = i % 2 === 0, q = r ? 1 : -1;
      out.push(k(t - 0.13, { h: [0.12 * q, 0, 0], s: [0, 0, -0.3 * q], r: [0, 0, 0], F: r ? [-0.42, 0.72, 0.14] : [-0.24, 0.11, 0], G: r ? [0.24, 0.11, 0] : [0.42, 0.72, 0.14], ...both([-0.24, -0.02, 0.18], 0.8) }, 'o'));
      out.push(k(t, { h: [0, -0.4, 0], s: [0.35, 0, 0], ...both([-0.2, -0.34, 0.14], 0.8), F: [-0.38, 0.11, 0.04], G: [0.38, 0.11, 0.04], n: [0.2, 0, 0] }, 'i'), k(t + 0.14, {}));
    }
    return [...out, rest(out.at(-1).t + 0.28)];
  },
  beben5: (d, H) => [k(0), k(0.13, { h: [0, -0.42, 0], s: [0.5, 0, 0], ...both([-0.1, -0.4, -0.15]) }, 'o'),   // Vorwärtssalto, dann beide Fäuste in die Erde
    k(0.36, { h: [0, 1.6, 0], r: [0.6, 0, 0], s: [0.5, 0, 0], ...both([0.02, -0.18, 0.3]), a: [1], F: [-0.12, 0.6, 0.26], G: [0.12, 0.6, 0.26] }, 'o'),
    k(H - 0.14, { h: [0, 1.75, 0.05], r: [PI2 - 0.35, 0, 0], s: [-0.4, 0, 0], ...both([0.1, 0.44, -0.12]), F: [-0.14, 0.4, -0.25], G: [0.14, 0.4, -0.25] }, 'l'),
    k(H, { h: [0, -0.5, 0.1], r: [PI2, 0, 0], s: [1.0, 0, 0], ...both([0.06, -0.38, 0.3]), a: [0], F: [-0.4, 0.11, -0.1], G: [0.4, 0.11, 0.1], n: [0.3, 0, 0] }, 'i'),
    k(H + 0.42, {}), rest(H + 0.74, 0, PI2)],

  // ------------------------------------------------------------------ Faustkämpfer · Sturm
  sturm1: (d, H) => [k(0), k(0.07, { h: [0, -0.3, 0], s: [0.4, 0, 0], ...both([-0.08, -0.3, -0.1]) }, 'o'),   // Flugtritt mit gestrecktem Bein
    k(0.17, { h: [0, 0.35, 0.05], r: [-0.62, 0.35, 0], s: [0.35, -0.3, 0], a: [1], F: [-0.02, 0.5, 0.72], G: [0.14, 0.62, 0.02], R: [-0.3, -0.05, -0.18], L: [0.1, 0.02, 0.32], n: [0.45, 0, 0] }, 'o'),
    k(H, { h: [0, 0.3, 0.2], F: [0, 0.48, 0.79] }, 'l'), k(H + 0.1, { h: [0, 0.32, 0.1] }, 'l'),
    k(H + 0.28, { h: [0, -0.28, 0], r: [0, 0, 0], s: [0.35, 0, 0], a: [0], F: [-0.24, 0.11, -0.22], G: [0.22, 0.11, 0.26], R: [0, -0.08, 0.26], L: [0, -0.06, 0.3], n: [0, 0, 0] }, 'i'), rest(H + 0.5)],
  sturm2: (d, H) => [k(0), k(H - 0.13, { h: [0, -0.3, 0], s: [0.25, -0.7, 0], r: [0, -0.4, 0], ...both([-0.1, -0.1, 0.2]) }, 'o'),   // zwei Drehungen in der Luft, Bein waagrecht
    k(H, { h: [0, 0.35, 0], r: [0, 1.4, 0.32], s: [0, 0.3, 0.1], a: [1], F: [-0.76, 0.98, 0.16], G: [0.06, 0.42, -0.06], R: [-0.36, 0.12, -0.1], L: [0.4, 0.02, 0.05], n: [0, 0, 0] }, 'i'),
    k(H + 0.22, { h: [0, 0.55, 0], r: [0, PI2 + 1.2, 0.36] }, 'l'), k(H + 0.44, { h: [0, 0.3, 0], r: [0, PI2 * 2 - 0.7, 0.24], F: [-0.72, 0.84, 0.16] }, 'l'),
    k(H + 0.58, { h: [0, -0.32, 0], r: [0, PI2 * 2, 0], s: [0.3, 0, 0], a: [0], ...wide, ...both([-0.12, -0.1, 0.24]) }, 'o'), rest(H + 0.82, PI2 * 2)],
  sturm3() {   // Schattenboxen, dann Kampfschrei
    const out = [k(0)];
    for (let i = 0; i < 7; i++) { const l = i % 2 === 0; out.push(k(0.07 + i * 0.075, { h: [l ? 0.06 : -0.06, -0.14 - (i % 3) * 0.04, 0.05], s: [0.2, l ? -0.6 : 0.6, 0], L: l ? [-0.08, 0.02 + (i % 3) * 0.08, 0.46] : [-0.03, 0, 0.14], R: l ? [0.03, 0, 0.14] : [0.08, 0.02 + (i % 3) * 0.08, 0.46] }, 'o')); }
    return [...out, k(0.72, { ...wide, h: [0, -0.24, 0], s: [-0.34, 0, 0], ...both([-0.27, 0.2, 0.06], 0.9), n: [-0.4, 0, 0] }, 'b'), k(1.0, {}), rest(1.22)];
  },
  sturm4(d, H) {   // Schläge im Trommelfeuer, zum Schluss beide Handballen
    const out = [k(0), k(H - 0.06, { h: [0, -0.24, 0.05], s: [0.2, 0.5, 0], L: [0, -0.02, 0.04], F: [-0.24, 0.11, -0.3], G: [0.2, 0.11, 0.36] }, 'o')], st = (d.hitMs || 120) / 1000, n = d.hits || 8;
    for (let i = 0; i < n - 1; i++) { const l = i % 2 === 0, y = [0.12, -0.12, 0.02, 0.2, -0.2][i % 5], x = [0, 0.1, -0.08][i % 3]; out.push(k(H + i * st, { h: [0, -0.24, 0.12 + i * 0.012], s: [0.24, l ? -0.75 : 0.75, 0], L: l ? [-0.08 + x, y, 0.46] : [0, 0, 0], R: l ? [0, 0, 0] : [0.08 + x, y, 0.46] }, 'o')); }
    const T = H + (n - 1) * st;
    return [...out, k(T - 0.05, { h: [0, -0.3, 0], s: [0.05, 0, 0], ...both([-0.02, -0.14, -0.05]) }, 'o'), k(T, { h: [0, -0.22, 0.4], s: [0.3, 0, 0], ...both([0.09, 0.03, 0.47]), ...lunge }, 'i'), k(T + 0.26, {}), rest(T + 0.5)];
  },
  sturm5: () => [k(0), k(0.2, { h: [0, -0.4, 0], s: [0.6, 0, 0], ...both([0.2, -0.1, 0.12], 0.9), ...wide, n: [0.4, 0, 0] }, 'o'),   // steigt auf, die Arme öffnen sich
    k(0.55, { h: [0, 0.75, 0], r: [0, PI2, 0], s: [-0.4, 0, 0], ...both([-0.4, 0.2, -0.04], 0.6), a: [1], F: [-0.1, 0.22, -0.16], G: [0.09, 0.42, 0.14], n: [-0.45, 0, 0] }, 'o'),
    k(1.05, { h: [0, 0.82, 0] }), k(1.3, { h: [0, -0.22, 0], s: [0.2, 0, 0], a: [0], ...wide, ...both([-0.12, -0.2, 0.2]), n: [0, 0, 0] }, 'i'), rest(1.5, PI2)],

  // ------------------------------------------------------------------ Krieger · Wächter
  waechter1: (d, H, o) => [k(0), k(H - 0.09, { h: [0, -0.18, -0.06], s: [0.1, 0.75, 0], L: [-0.06, -0.06, 0.1], R: [-0.12, -0.22, 0.02], b: o.two ? [0.95, 0.3, 0.1] : [-0.2, 0.7, -0.6] }, 'o'),   // kurzer harter Stoß mit dem Schild
    k(H, { h: [0, -0.2, 0.34], s: [0.25, -0.85, 0], L: [-0.08, 0.02, 0.45], R: o.two ? [0.06, 0, 0.42] : [-0.16, -0.2, -0.2], ...lunge }, 'i'), k(H + 0.18, {}), rest(H + 0.4)],
  waechter2: (d, H) => [k(0), k(H - 0.1, { h: [0, -0.24, -0.1], s: [0.12, 1.15, 0], L: [-0.12, 0.02, -0.02], R: [-0.16, -0.16, 0.16], F: [-0.2, 0.11, -0.34], G: [0.22, 0.11, 0.2], n: [0, -0.5, 0], o: [0.3, 0.9] }, 'o'),   // wie einen Diskus aus der Hüfte werfen, den Schild am Ende wieder fangen
    k(H, { h: [0, -0.2, 0.22], s: [0.2, -0.95, 0], L: [0.24, 0.08, 0.42], R: [-0.3, -0.2, -0.16], ...lunge, n: [0, 0.4, 0] }, 'i'), k(H + 0.2, { L: [0.3, 0.05, 0.36] }), k(H + 0.44, { h: [0, -0.1, 0.05], s: [-0.1, -0.4, 0], L: [-0.02, 0.24, 0.42] }),
    k(H + 0.58, { h: [0, -0.22, -0.08], s: [0.08, 0.3, 0], L: [-0.08, 0.04, 0.28] }, 'b'), rest(H + 0.8)],
  waechter3: () => [k(0), k(0.18, { h: [0, -0.34, 0], s: [0.55, 0, 0], R: [0.22, -0.04, 0.16], L: [-0.22, -0.02, 0.2], b: [0.6, 0.8, 0], o: [0.8, 0.8], ...wide, n: [0.45, 0, 0], w: [1] }, 'o'), k(0.42, { h: [0, -0.37, 0] }),   // einigeln, dann Stacheln ausfahren
    k(0.54, { h: [0, -0.12, 0], s: [-0.32, 0, 0], R: [-0.42, 0.06, 0.08], L: [0.42, 0.06, 0.08], b: [-0.75, 0.65, 0], n: [-0.25, 0, 0] }, 'b'), k(0.82, {}), rest(1.05)],
  waechter4: (d, H, o) => [k(0), k(H - 0.2, { h: [0, -0.2, -0.05], r: [0, 1.6, 0], s: [0.1, 0.3, 0], L: [0.12, -0.05, 0.3], R: [-0.1, -0.1, 0.2], b: [-0.6, 0.6, -0.3] }, 'i'),   // einmal um sich selbst, dann der Stoß mit vollem Gewicht
    k(H, { h: [0, -0.32, 0.42], r: [0, PI2, 0], s: [0.35, -0.35, 0], L: [-0.02, 0.05, 0.47], R: o.two ? [0.1, 0.05, 0.44] : [0.05, -0.05, 0.38], b: o.two ? [0.98, 0.15, 0.1] : [-0.4, 0.9, 0.1], F: [-0.24, 0.13, -0.42], G: [0.22, 0.11, 0.66] }, 'o'), k(H + 0.32, {}), rest(H + 0.56, PI2)],
  waechter5: (d, H) => [k(0), k(0.13, { h: [0, -0.4, 0], s: [0.45, 0, 0], R: [-0.05, -0.36, -0.12], L: [0.05, -0.36, 0], b: [-0.2, 0.2, -0.95] }, 'o'),   // Sprung, Landung auf Knie und Faust
    k(0.42, { h: [0, 1.7, 0], s: [-0.45, 0, 0], R: [-0.12, 0.42, -0.08], L: [0.15, 0.36, 0.08], b: [-0.2, 0.9, -0.4], a: [1], F: [-0.16, 0.45, -0.32], G: [0.14, 0.62, 0.12], n: [0.3, 0, 0], w: [1] }, 'o'), k(H - 0.13, { h: [0, 1.72, 0] }),
    k(H, { h: [0, -0.5, 0.1], s: [0.75, 0.2, 0], L: [-0.08, -0.46, 0.16], R: [-0.4, 0.14, -0.14], b: [-0.7, 0.35, -0.6], a: [0], F: [-0.24, 0.13, -0.36], G: [0.28, 0.11, 0.3], n: [0.2, 0, 0] }, 'i'), k(H + 0.4, {}), rest(H + 0.72)],

  // ------------------------------------------------------------------ Krieger · Henker
  henker1: (d, H) => [k(0), k(H - 0.13, { h: [0, 0.04, -0.06], s: [-0.4, 0, 0], R: [0.1, 0.42, -0.06], L: [-0.1, 0.36, -0.02], b: [0, 0.15, -1], G: [0.17, 0.3, 0.3] }, 'o'),   // senkrecht von oben
    k(H - 0.045, { h: [0, -0.08, 0.14], s: [0.05, 0, 0], R: [0.11, 0.38, 0.24], b: [0, 0.95, 0.3] }, 'i'),
    k(H, { h: [0, -0.27, 0.26], s: [0.6, 0, 0], R: [0.12, -0.12, 0.42], L: [-0.1, -0.2, 0.32], b: [0, -0.3, 0.95], ...lunge }, 'l'), k(H + 0.06, { R: [0.12, -0.28, 0.36], b: [0, -0.62, 0.78] }, 'o'), k(H + 0.26, {}), rest(H + 0.5)],
  henker2: (d, H) => [k(0), k(H - 0.11, { h: [0, -0.34, -0.02], s: [0.35, 0.85, 0], R: [0.3, -0.3, 0.12], b: [0.75, -0.5, -0.4], L: [0.2, -0.05, 0.1] }, 'o'),   // von unten links quer nach oben reißen, dann zurück
    k(H, { h: [0, -0.2, 0.22], s: [0.1, 0, 0], R: [0.02, -0.02, 0.46], b: [0.1, 0.05, 1], ...lunge }, 'i'), k(H + 0.08, { h: [0, -0.05, 0.22], s: [-0.2, -0.9, 0], R: [-0.34, 0.3, 0.12], b: [-0.6, 0.75, -0.2] }, 'o'),
    k(H + 0.22, {}), k(H + 0.32, { s: [0.3, 0.3, 0], R: [-0.06, -0.24, 0.2], b: [0.1, -0.2, 0.95], h: [0, -0.2, 0.1] }, 'i'), rest(H + 0.56)],
  henker3: (d, H) => [k(0), k(0.08, { h: [0, -0.38, 0], s: [0.45, 0, 0], R: [-0.05, -0.34, -0.1], b: [-0.2, 0, -1], L: [0.05, -0.3, 0.05] }, 'o'),   // weiter Satz mit erhobener Klinge
    k(H * 0.55, { h: [0, 1.35, 0], r: [0.15, 0, 0], s: [-0.45, 0, 0], R: [0.1, 0.43, -0.06], b: [0, 0.2, -1], L: [-0.1, 0.36, 0], a: [1], F: [-0.16, 0.44, -0.4], G: [0.14, 0.7, 0.2], n: [0.3, 0, 0] }, 'o'),
    k(H - 0.05, { h: [0, 0.4, 0.1], s: [0.1, 0, 0], R: [0.11, 0.36, 0.26], b: [0, 0.9, 0.4] }, 'i'),
    k(H, { h: [0, -0.4, 0.2], r: [0.1, 0, 0], s: [0.7, 0, 0], R: [0.12, -0.24, 0.38], b: [0, -0.5, 0.85], a: [0], F: [-0.22, 0.13, -0.4], G: [0.2, 0.11, 0.5], n: [0, 0, 0] }, 'l'), k(H + 0.3, {}), rest(H + 0.56)],
  henker4: (d, H) => [k(0), k(0.18, { h: [-0.05, -0.24, -0.14], r: [0, -0.5, 0], s: [0, -0.95, 0], R: [-0.28, 0.08, -0.24], b: [-0.55, 0.3, -0.8], L: [-0.18, 0, 0.12], F: [-0.32, 0.11, -0.3], G: [0.16, 0.11, 0.25], o: [0.8, 0.5], n: [0, 0.4, 0] }, 'o'),   // langes Ausholen, waagrechter Köpfhieb
    k(H - 0.1, { h: [-0.06, -0.28, -0.18], s: [0, -1.1, 0] }), k(H - 0.045, { r: [0, -0.1, 0], s: [0.1, -0.3, 0], R: [-0.36, 0, 0.2], b: [-0.95, 0, 0.3] }, 'i'),
    k(H, { h: [0, -0.3, 0.3], r: [0, 0.2, 0], s: [0.15, 0.5, 0], R: [0.05, -0.02, 0.45], b: [0.1, 0, 1], ...lunge, n: [0, 0, 0] }, 'l'), k(H + 0.07, { r: [0, 0.7, 0], s: [0.2, 1.1, 0], R: [0.36, -0.02, 0.12], b: [0.85, -0.05, -0.5] }, 'o'),
    k(H + 0.42, { n: [0.4, 0, 0] }), rest(H + 0.7)],
  henker5: (d, H) => [k(0), k(0.2, { h: [0, 0.05, 0], s: [-0.22, 0, 0], R: [0.12, 0.46, 0.05], b: [0, 1, 0], L: [-0.1, 0.4, 0.05], ...wide, n: [-0.55, 0, 0] }, 'o'), k(H - 0.14, { h: [0, 0.08, -0.05], s: [-0.34, 0, 0], b: [0, 0.97, -0.25] }),   // Klinge in den Himmel halten, dann alles hinunter
    k(H - 0.05, { s: [0.1, 0, 0], R: [0.12, 0.38, 0.24], b: [0, 0.85, 0.5], n: [0, 0, 0] }, 'i'), k(H, { h: [0, -0.4, 0.32], s: [0.75, 0, 0], R: [0.12, -0.16, 0.42], b: [0, -0.42, 0.9], F: [-0.24, 0.13, -0.44], G: [0.24, 0.11, 0.6] }, 'l'), k(H + 0.42, {}), rest(H + 0.74)],

  // ------------------------------------------------------------------ Krieger · Klingentanz
  klingentanz1: (d, H) => [k(0), k(H - 0.13, { h: [0, -0.18, 0], r: [0, -0.7, 0], s: [0.1, -0.5, 0], R: [-0.34, -0.04, -0.1], b: [-0.9, 0, -0.4], L: [0.1, -0.05, 0.2], w: [1] }, 'o'),   // eine volle Drehung mit gestreckter Klinge
    k(H, { h: [0, -0.22, 0], r: [0.08, 1.2, 0], s: [0.1, 0.2, 0], R: [-0.45, -0.04, 0.12], b: [-0.95, -0.06, 0.3], L: [0.36, 0.05, -0.1], F: [-0.3, 0.11, -0.06], G: [0.26, 0.11, 0.1] }, 'i'),
    k(H + 0.24, { r: [0.05, PI2 + 0.3, 0] }, 'l'), k(H + 0.36, { r: [0, PI2, 0], s: [0.1, 0.5, 0], R: [0.12, -0.1, 0.36], b: [0.7, -0.1, 0.6], h: [0, -0.16, 0] }, 'o'), rest(H + 0.58, PI2)],
  klingentanz2: (d, H) => [k(0), k(H - 0.22, { h: [0, -0.08, 0.1], s: [0.1, -0.5, 0], L: [0, 0.08, 0.47], R: [-0.3, -0.1, -0.2], b: [-0.5, -0.1, -0.85], w: [1] }, 'o'),   // mit der freien Hand heranziehen, dann tief rückwärts drehen
    k(H - 0.09, { h: [0, -0.3, -0.1], s: [0.2, 0.3, 0], L: [0.12, -0.1, -0.1] }, 'i'),
    k(H, { h: [0, -0.52, 0], r: [0.2, -1.3, 0], s: [0.3, 0, 0], R: [-0.44, -0.16, -0.04], b: [-0.96, -0.12, -0.25], L: [0.36, 0.16, 0.1], F: [-0.62, 0.11, 0.1], G: [0.12, 0.11, 0] }, 'i'),
    k(H + 0.26, { r: [0.15, -PI2, 0] }, 'l'), k(H + 0.36, { h: [0, -0.3, 0], r: [0, -PI2, 0], s: [0, -0.6, 0], F: [-0.3, 0.11, -0.1], G: [0.24, 0.11, 0.2] }, 'o'), rest(H + 0.58, -PI2)],
  klingentanz3: (d, H) => {   // Wurf wie ein Speerwerfer, die Hand wartet offen, dann auffangen
    const back = H + (d.waveMs || 480) * (d.waves || 2) / 1000 + 0.02;
    return [k(0), k(H - 0.08, { h: [0, -0.1, -0.16], s: [-0.2, -1.1, 0], R: [-0.26, 0.24, -0.3], b: [-0.3, 0.3, -0.9], L: [-0.05, 0.12, 0.44], G: [0.17, 0.34, 0.34], w: [1] }, 'o'),
      k(H, { h: [0, -0.2, 0.28], s: [0.4, 0.9, 0], R: [0.06, 0.08, 0.47], b: [0, 0, 1], L: [0.2, -0.2, -0.15], ...lunge }, 'i'), k(H + 0.2, { R: [0.1, -0.2, 0.36] }, 'o'),
      k(back - 0.12, { h: [0, -0.12, 0.05], s: [0, -0.2, 0], R: [-0.05, 0.26, 0.38], b: [0, 1, 0.1], F: START.F, G: START.G }), k(back, { h: [0, -0.2, -0.06], s: [0, -0.7, 0], R: [-0.28, 0.16, -0.08], b: [-0.4, 0.8, -0.4] }, 'i'), rest(back + 0.26)];
  },
  klingentanz4(d, H) {   // Kreisel: läuft weiter, während man geht
    const T = (d.waves || 8) * (d.waveMs || 330) / 1000, n = Math.round(T / 0.3), out = [k(0), k(H, { h: [0, -0.16, 0], r: [0.1, 1.5, 0], R: [-0.46, 0.02, 0.06], b: [-1, 0, 0.12], L: [0.44, 0.06, -0.04], F: [-0.2, 0.11, 0], G: [0.2, 0.13, 0], w: [1] }, 'i')];
    for (let i = 1; i <= n * 2; i++) out.push(k(H + T * i / (n * 2), { r: [0.1 * Math.cos(i), 1.5 + PI2 * i / 2 * 1, 0.13 * Math.sin(i * 0.9)], h: [0, -0.16 + (i % 4) * 0.05, 0], R: [-0.46, 0.02 + 0.14 * Math.sin(i * 1.1), 0.06], b: [-1, 0.22 * Math.sin(i * 1.1), 0.12] }, 'l'));
    const yaw = PI2 * (n + 1);
    return [...out, k(H + T + 0.16, { r: [0, yaw, 0], h: [0, -0.28, 0], s: [0.2, 0.5, 0], R: [0.1, -0.16, 0.36], b: [0.6, -0.2, 0.75] }, 'o'), rest(H + T + 0.42, yaw)];
  },
  klingentanz5(d, H) {   // die Klinge kreist über dem Kopf und zieht den Sturm hoch, am Ende ein Rundumschlag
    const T = Math.max(0.6, ((d.waves || 4) - 1) * (d.waveMs || 420) / 1000), out = [k(0), k(H - 0.12, { h: [0, -0.3, 0], s: [0.2, 0, 0], R: [-0.1, -0.2, 0.2], b: [-0.6, -0.4, 0.6], w: [1] }, 'o'), k(H, { h: [0, 0.04, 0], s: [-0.15, 0, 0], R: [0.08, 0.45, 0.02], L: [0.38, -0.12, 0.05], ...wide, n: [-0.3, 0, 0], b: [0, 0.12, 1] }, 'o')];
    const n = Math.round(T / 0.06);
    for (let i = 1; i <= n; i++) { const w = i * 1.35; out.push(k(H + T * i / n, { b: [Math.sin(w), 0.12, Math.cos(w)], h: [0, 0.04 + 0.35 * Math.sin(Math.PI * i / n), 0], r: [0, PI2 * i / n, 0], R: [0.08 + 0.05 * Math.sin(w), 0.45, 0.02 + 0.05 * Math.cos(w)] }, 'l')); }
    return [...out, k(H + T + 0.16, { h: [0, -0.42, 0], r: [0, PI2 * 2, 0], s: [0.3, 0.5, 0], R: [0.05, -0.2, 0.4], b: [0.75, -0.2, 0.6], n: [0, 0, 0] }, 'o'), k(H + T + 0.34, {}), rest(H + T + 0.6, PI2 * 2)];
  },

  // ------------------------------------------------------------------ Priester · Kampfpriester
  kampf1: (d, H) => [k(0), k(H - 0.1, { h: [0, -0.06, -0.05], s: [-0.15, -0.8, 0], R: [-0.22, 0.34, -0.06], b: [-0.5, 0.6, -0.6], L: [0, 0, 0.36] }, 'o'),   // Kreuzhieb: schräg herab und zurück
    k(H, { h: [0, -0.18, 0.24], s: [0.3, 0.5, 0], R: [0.06, -0.06, 0.45], b: [0.25, -0.1, 0.95], ...lunge }, 'i'), k(H + 0.07, { s: [0.35, 0.95, 0], R: [0.3, -0.26, 0.2], b: [0.8, -0.5, 0.2] }, 'o'),
    k(H + 0.2, { s: [0, -0.4, 0], R: [-0.3, 0.16, 0.3], b: [-0.75, 0.4, 0.5], h: [0, -0.12, 0.26] }, 'i'), rest(H + 0.46)],
  kampf2: (d, H) => [k(0), k(H - 0.12, { h: [0, -0.24, 0], s: [0.1, -0.7, 0], R: [-0.2, -0.1, 0.1], L: [0.2, -0.1, 0.1] }, 'o'),   // Pirouette auf einem Bein
    k(H, { h: [0, 0.1, 0], r: [0, 1.5, 0], s: [-0.1, 0.2, 0], R: [-0.36, 0.28, 0], b: [-0.75, 0.66, 0], L: [0.4, 0.16, 0.02], F: [-0.18, 0.55, 0.05], G: [0.02, 0.18, 0], n: [-0.1, 0, 0] }, 'i'),
    k(H + 0.5, { r: [0, PI2 * 2 - 0.5, 0], h: [0, 0.14, 0] }, 'l'), k(H + 0.62, { h: [0, -0.16, 0], r: [0, PI2 * 2, 0], F: START.F, G: START.G, R: [-0.3, 0, 0.2], b: [-0.5, 0.7, 0.5] }, 'o'), rest(H + 0.84, PI2 * 2)],
  kampf3: () => [k(0), k(0.22, { h: [0, -0.46, 0], s: [0.4, 0, 0], R: [0.12, -0.12, 0.26], b: [0, 1, 0.1], L: [-0.12, -0.12, 0.26], F: [-0.16, 0.13, -0.38], G: [0.2, 0.11, 0.24], n: [0.5, 0, 0] }, 'o'), k(0.42, { h: [0, -0.47, 0] }),   // knien, beten, die Waffe in den Himmel
    k(0.6, { h: [0, 0.03, 0.05], s: [-0.25, 0, 0], R: [-0.04, 0.47, 0.04], b: [0, 1, 0], L: [0.34, -0.12, 0.1], F: START.F, G: [0.18, 0.11, 0.2], n: [-0.45, 0, 0] }, 'b'), k(0.95, {}), rest(1.2)],
  kampf4: (d, H) => [k(0), k(H - 0.17, { h: [0, 0.6, 0.05], s: [-0.5, 0, 0], R: [0.1, 0.42, -0.1], L: [-0.1, 0.4, -0.08], b: [0, 0.3, -0.95], a: [1], F: [-0.14, 0.4, -0.35], G: [0.14, 0.5, -0.1], n: [0.2, 0, 0] }, 'o'),   // im Sprung ausholen, zweihändig herab
    k(H - 0.05, { h: [0, 0.3, 0.15], s: [0, 0, 0], R: [0.12, 0.38, 0.24], L: [-0.1, 0.34, 0.24], b: [0, 0.9, 0.45] }, 'i'), k(H, { h: [0, -0.42, 0.24], s: [0.8, 0, 0], R: [0.12, -0.26, 0.38], L: [-0.1, -0.24, 0.36], b: [0, -0.5, 0.86], a: [0], F: [-0.26, 0.13, -0.3], G: [0.26, 0.11, 0.42], n: [0, 0, 0] }, 'l'), k(H + 0.32, {}), rest(H + 0.58)],
  kampf5: () => [k(0), k(0.2, { h: [0, -0.3, 0], s: [0.45, 0, 0], R: [0.14, -0.06, 0.18], b: [0, 1, 0.1], L: [-0.14, -0.06, 0.18], n: [0.45, 0, 0] }, 'o'),   // schwebt mit ausgebreiteten Armen
    k(0.6, { h: [0, 0.85, 0], s: [-0.25, 0, 0], ...both([-0.44, 0.1, 0.04], 0.5), b: [-0.3, 0.95, 0], a: [1], F: [-0.03, 0.14, -0.1], G: [0.07, 0.22, 0.02], n: [-0.3, 0, 0] }, 'o'), k(1.2, { h: [0, 0.92, 0] }), k(1.5, { h: [0, -0.1, 0], s: [0, 0, 0], a: [0], F: START.F, G: START.G, n: [0, 0, 0] }), rest(1.7)],

  // ------------------------------------------------------------------ Vagabund und Unterstützung
  v_hieb: (d, H) => M.kampf1(d, H).slice(0, 4).concat(rest(H + 0.36)),
  v_wirbel: (d, H) => M.klingentanz1(d, H),
  v_stein: (d, H) => M.klingentanz3({ waves: 0 }, H).slice(0, 4).concat(rest(H + 0.42)),
  ruf: () => [k(0), k(0.16, { h: [0, -0.26, 0], s: [0.35, 0, 0], ...both([0, -0.2, 0.1]), ...wide, n: [0.3, 0, 0] }, 'o'), k(0.34, { h: [0, -0.06, 0], s: [-0.4, 0, 0], R: [-0.16, 0.44, 0.02], b: [-0.1, 1, 0], L: [0.36, -0.04, 0.06], n: [-0.5, 0, 0], w: [1] }, 'b'), k(0.7, {}), rest(0.94)],
  spott: () => [k(0), k(0.12, { s: [-0.2, 0, 0], R: [0.2, -0.1, 0.14], b: [0.3, 0.9, 0], h: [0, -0.1, 0], w: [1] }, 'i'), k(0.22, { R: [0.1, -0.08, 0.24] }), k(0.32, { R: [0.2, -0.1, 0.14] }, 'i'), k(0.5, { s: [-0.1, -0.5, 0], R: [-0.02, 0.06, 0.46], b: [0, 0.2, 1], L: [0.3, -0.24, -0.04], n: [-0.15, 0, 0] }, 'b'), k(0.75, {}), rest(1)],
  atem: () => [k(0), k(0.24, { ...wide, h: [0, -0.24, 0], ...both([-0.3, 0.3, 0.12], 0.6), n: [-0.2, 0, 0] }), k(0.6, { ...both([0.1, -0.06, 0.22], 0.7), h: [0, -0.32, 0], n: [0.2, 0, 0] }), k(0.9, { ...both([0.02, -0.4, 0.14], 0.7), h: [0, -0.2, 0] }), rest(1.15)],
  bollwerk: () => ((H) => [k(0), k(H - 0.13, { h: [0, 0.08, 0], s: [-0.35, 0, 0], R: [0.1, 0.36, 0.1], L: [-0.1, 0.34, 0.12], b: [0, -1, 0.05], F: [-0.24, 0.15, 0], G: [0.24, 0.15, 0], n: [-0.2, 0, 0] }, 'o'),
    k(H, { h: [0, -0.46, 0.05], s: [0.5, 0, 0], R: [0.1, -0.2, 0.32], L: [-0.02, -0.28, 0.3], b: [0, -1, 0.05], F: [-0.2, 0.13, -0.34], G: [0.26, 0.11, 0.26], n: [0.3, 0, 0] }, 'i'), k(H + 0.3, {}), rest(H + 0.58)])(0.3),   // Klinge und Schild in den Boden rammen, Knie am Boden
  hart: () => M.waechter3(),
};
Object.assign(M, spellMoves({ k, rest, both, START, PI2, wide, lunge }));
const ALIAS = { k_schrei: 'ruf', v_mut: 'ruf', k_spott: 'spott', k_bollwerk: 'bollwerk', f_konter: 'hart', f_atem: 'atem', v_verschnaufen: 'atem', f_rausch: 'sturm3' };
const RUN = { klingentanz4: 1, toten4: 1, feuer2: 2, schnell: 2 };   // läuft beim Gehen weiter; 2 = die Beine laufen dabei wirklich

export const moveKey = (id) => (M[ALIAS[id] || id] ? ALIAS[id] || id : null);
export const hasCharge = (id) => !!M[id + 'z'];
export const MOVE_IDS = Object.keys(M);

// ------------------------------------------------------------------ Inverse Kinematik und Backen
const NAMES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
for (const s of ['Left', 'Right']) NAMES.push(s + 'Shoulder', s + 'Arm', s + 'ForeArm', s + 'Hand', s + 'UpLeg', s + 'Leg', s + 'Foot');
const B = (n) => 'mixamorig' + n;
let rig = null;
// Ruhelage aus dem Modell: Weltdrehungen, Gelenkpunkte und Bezugsrahmen der Gliedmaßen
function readRig(scene) {
  const bone = {}, q = {}, p = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isBone) bone[o.name] = o; });
  for (const n of NAMES) { q[n] = bone[B(n)].getWorldQuaternion(new THREE.Quaternion()); p[n] = bone[B(n)].getWorldPosition(V()); }
  const armature = bone[B('Hips')].parent;
  rig = { q, p, parentQ: armature.getWorldQuaternion(new THREE.Quaternion()), parentInv: armature.matrixWorld.clone().invert(), frames: {} };
  for (const s of ['Left', 'Right']) for (const [up, lo, end, dir] of [['Arm', 'ForeArm', 'Hand', V(0, 0, 1)], ['UpLeg', 'Leg', 'Foot', V(0, 0, -1)]]) {
    const u = p[s + lo].clone().sub(p[s + up]), l = p[s + end].clone().sub(p[s + lo]);
    rig.frames[s + up] = { l1: u.length(), l2: l.length(), u: frame(u, dir).invert(), l: frame(l, dir).invert() };
  }
}
// Drehung, deren Y-Achse entlang des Knochens und deren Z-Achse in die Beugerichtung zeigt
function frame(dir, bend) {
  const y = dir.clone().normalize(), z = bend.clone().addScaledVector(y, -bend.dot(y));
  if (z.lengthSq() < 1e-6) z.set(y.y, -y.x, 0.01);
  z.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
}
const eul = (v, k = 1) => new THREE.Quaternion().setFromEuler(new THREE.Euler(v[0] * k, v[1] * k, v[2] * k, 'YXZ'));

function solve(P, { two, armed, bow }, out) {
  const { q, p, frames } = rig, W = {};
  const root = eul(P.r), yaw = eul([0, P.r[1], 0]);
  const hip = p.Hips.clone().add(V(...P.h).applyQuaternion(yaw));
  W.Hips = root.clone().multiply(q.Hips);
  // Wirbelsäule: der Rücken dreht sich auf drei Knochen verteilt
  const at = { Hips: hip }, turn = { Hips: root };
  let prev = 'Hips';
  ['Spine', 'Spine1', 'Spine2'].forEach((n, i) => {
    turn[n] = root.clone().multiply(eul(P.s, (i + 1) / 3));
    at[n] = p[n].clone().sub(p[prev]).applyQuaternion(turn[prev]).add(at[prev]);
    W[n] = turn[n].clone().multiply(q[n]); prev = n;
  });
  const chest = turn.Spine2;
  W.Neck = root.clone().multiply(eul(P.s, 0.5)).multiply(eul(P.n, 0.4)).multiply(q.Neck);
  W.Head = root.clone().multiply(eul(P.s, 0.22)).multiply(eul(P.n)).multiply(q.Head);
  const limb = (s, up, lo, from, target, pole, bendSign) => {
    const f = frames[s + up], d = target.clone().sub(from);
    const L = Math.min(f.l1 + f.l2 - 0.003, Math.max(Math.abs(f.l1 - f.l2) + 0.02, d.length()));
    d.normalize();
    const e = pole.clone().addScaledVector(d, -pole.dot(d)); if (e.lengthSq() < 1e-6) e.set(0.01, 0, 1); e.normalize();
    const c = (f.l1 * f.l1 + L * L - f.l2 * f.l2) / (2 * f.l1 * L), sn = Math.sqrt(Math.max(0, 1 - c * c));
    const u = d.clone().multiplyScalar(c).addScaledVector(e, sn), mid = from.clone().addScaledVector(u, f.l1);
    const l = from.clone().addScaledVector(d, L).sub(mid).normalize(), bend = e.multiplyScalar(-bendSign);
    W[s + up] = frame(u, bend).multiply(f.u).multiply(q[s + up]);
    W[s + lo] = frame(l, bend).multiply(f.l).multiply(q[s + lo]);
    return { l, q: frame(l, bend).multiply(f.l), end: mid.addScaledVector(l, f.l2) };
  };
  const shoulder = (s) => p[s + 'Arm'].clone().sub(p.Spine2).applyQuaternion(chest).add(at.Spine2);
  const blade = V(...P.b).normalize().applyQuaternion(root);
  const arm = (s, goal, out2) => limb(s, 'Arm', 'ForeArm', shoulder(s), goal, V((s === 'Left' ? 1 : -1) * (0.3 + out2), -1 + out2, -0.35).applyQuaternion(root), 1);
  for (const s of ['Left', 'Right']) W[s + 'Shoulder'] = chest.clone().multiply(q[s + 'Shoulder']);
  const free = shoulder('Left').add(V(...P.L).applyQuaternion(root)), goal = shoulder('Right').add(V(...P.R).applyQuaternion(root));
  // Bogen: der linke Arm zeigt in Schussrichtung, die rechte Hand liegt auf der Sehne
  let aimed = null;
  if (bow) {
    aimed = arm('Left', free, P.o[1]);
    const aim = aimed.end.clone().sub(shoulder('Left')).normalize(), up = blade.clone().addScaledVector(aim, -blade.dot(aim)).normalize();
    goal.lerp(aimed.end.clone().addScaledVector(aim, -0.17 - 0.29 * P.d[1]).addScaledVector(up, 0.02), P.d[0]);
    const x = aim.negate(), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, V().crossVectors(x, up)));
    out.bow.push(Q.x, Q.y, Q.z, Q.w, P.d[0] * P.d[1]);
  }
  const right = arm('Right', goal, P.o[0]);
  // Handstellung: die Klinge steht im Modell auf der Z-Achse der Hand
  const grip = (s, a) => {
    if (!armed) { W[s + 'Hand'] = a.q.clone().multiply(q[s + 'Hand']); return; }
    const z = blade, y = a.l.clone().addScaledVector(z, -a.l.dot(z)); if (y.lengthSq() < 0.02) y.set(0, -1, 0).applyQuaternion(root).addScaledVector(z, z.y); y.normalize();
    W[s + 'Hand'] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
  };
  grip('Right', right);
  const w = two ? 1 - P.w[0] : 0;
  const left = aimed || arm('Left', w > 0 ? right.end.clone().addScaledVector(blade, -0.13).lerp(free, 1 - w) : free, P.o[1]);
  if (w > 0.5) grip('Left', left); else W.LeftHand = left.q.clone().multiply(q.LeftHand);
  // Beine: am Boden fest oder an der Hüfte hängend
  for (const [s, f] of [['Right', P.F], ['Left', P.G]]) {
    const ground = V(...f).applyQuaternion(yaw), air = V(f[0], f[1] - p.Hips.y, f[2]).applyQuaternion(root).add(hip);
    const from = p[s + 'UpLeg'].clone().sub(p.Hips).applyQuaternion(root).add(hip);
    const leg = limb(s, 'UpLeg', 'Leg', from, ground.lerp(air, P.a[0]), V((s === 'Left' ? 0.22 : -0.22), 0, 1).applyQuaternion(root), 1);
    const flat = yaw.clone().multiply(q[s + 'Foot']), hang = leg.q.clone().multiply(q[s + 'Foot']);
    W[s + 'Foot'] = flat.slerp(hang, Math.max(P.a[0], Math.min(1, Math.max(0, (f[1] - 0.13) / 0.25))));
  }
  // Weltdrehungen in Drehungen gegenüber dem Elternknochen umrechnen
  const parent = { Hips: null, Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' };
  for (const n of NAMES) {
    const side = n.startsWith('Left') ? 'Left' : 'Right', part = n.slice(side.length);
    const pa = n in parent ? parent[n] : { Shoulder: 'Spine2', Arm: side + 'Shoulder', ForeArm: side + 'Arm', Hand: side + 'ForeArm', UpLeg: 'Hips', Leg: side + 'UpLeg', Foot: side + 'Leg' }[part];
    const local = (pa ? W[pa] : rig.parentQ).clone().invert().multiply(W[n]);
    const arr = out[n], i = arr.length;
    if (i && arr[i - 4] * local.x + arr[i - 3] * local.y + arr[i - 2] * local.z + arr[i - 1] * local.w < 0) local.set(-local.x, -local.y, -local.z, -local.w);
    arr.push(local.x, local.y, local.z, local.w);
  }
  const hp = hip.applyMatrix4(rig.parentInv);
  out.pos.push(hp.x, hp.y, hp.z);
}

// Clip für eine Fertigkeit: d = fertige Definition (hits, waves, at …), o = { two: Zweihänder, armed: Waffe in der rechten Hand, bow: Bogen }
// charge = Zauberzeit in Sekunden: dann das Ausholen („…z“), das bis zum Auslösen stehen bleibt
export function bakeMove(key, d, o, scene, charge = 0) {
  if (!rig) readRig(scene);
  const H = hitAt(d) / 1000, keys = charge ? M[key + 'z'](d, charge) : M[key](d, H, o), full = [];
  let P = { ...START };
  if (charge) keys.push(k(charge + 0.35));
  for (const s of keys) { P = { ...P, ...s.p }; full.push({ t: s.t, e: s.e, p: P }); }
  const T = full.at(-1).t, FPS = 40, n = Math.ceil(T * FPS), times = [], out = { pos: [], bow: [] };
  for (const b of NAMES) out[b] = [];
  let i = 0;
  for (let f = 0; f <= n; f++) {
    const t = T * f / n;
    while (i < full.length - 2 && t > full[i + 1].t) i++;
    const a = full[i], b = full[i + 1], u = EASE[b.e](Math.min(1, Math.max(0, (t - a.t) / Math.max(0.001, b.t - a.t)))), mix = {};
    for (const c of Object.keys(START)) mix[c] = a.p[c].map((v, j) => v + (b.p[c][j] - v) * u);
    times.push(t); solve(mix, o, out);
  }
  const tracks = NAMES.map((b) => new THREE.QuaternionKeyframeTrack(B(b) + '.quaternion', times, out[b]));
  tracks.push(new THREE.VectorKeyframeTrack(B('Hips') + '.position', times, out.pos));
  const clip = new THREE.AnimationClip('zug_' + key, T, tracks);
  clip.userData = { hold: charge ? 0 : (H + 0.1) * 1000, run: RUN[d.look] || RUN[key] || 0, bow: o.bow ? out.bow : null };
  return clip;
}
