// Weltuhr und Wetter: Server und Client rechnen mit derselben Uhr, deshalb braucht es dafür keine Nachrichten.
// Der Client gleicht beim Einloggen nur den Versatz seiner Uhr zum Server aus.
import { smoothstep } from './rng.js';

export const DAY_MS = 40 * 60000;   // ein Spieltag dauert 40 Minuten: gut 20 Minuten Tag, knapp 13 Minuten Nacht, dazwischen Dämmerung

// 0 = Mitternacht, 0,25 = Morgen, 0,5 = Mittag, 0,8 = Abend
export const dayTime = (now) => (((now % DAY_MS) + DAY_MS) % DAY_MS) / DAY_MS;
// Tageslicht 0 (Nacht) bis 1 (Tag)
export const daylight = (t) => smoothstep(0.17, 0.25, t) * (1 - smoothstep(0.77, 0.85, t));
export const isNight = (now) => daylight(dayTime(now)) < 0.15;
// Uhrzeit im Spiel als Text, z. B. „21:40“
export function clockText(now) {
  const m = Math.floor(dayTime(now) * 24 * 6) * 10;   // auf 10 Minuten gerundet
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// Wetter wechselt alle 7 Minuten, je Gegend anders gewürfelt
export const WEATHER_MS = 7 * 60000;
export const WEATHER = {
  klar: { name: 'Klar', icon: '☀️', nightIcon: '🌙' },
  regen: { name: 'Regen', icon: '🌧️' },
  nebel: { name: 'Nebel', icon: '🌫️' },
  wind: { name: 'Windig', icon: '🍃' },
  schnee: { name: 'Schnee', icon: '❄️' },
};
const TABLE = {
  meadow: [['klar', 0.62], ['regen', 0.24], ['wind', 0.14]],
  forest: [['klar', 0.5], ['regen', 0.3], ['nebel', 0.2]],
  hills: [['klar', 0.7], ['wind', 0.3]],
  moor: [['nebel', 0.55], ['regen', 0.25], ['klar', 0.2]],
  frost: [['schnee', 0.6], ['klar', 0.25], ['wind', 0.15]],
  autumn: [['klar', 0.55], ['wind', 0.33], ['regen', 0.12]],
  coast: [['klar', 0.7], ['wind', 0.18], ['regen', 0.12]],
};
const SEED = { meadow: 11, forest: 23, hills: 37, moor: 41, frost: 59, autumn: 67, coast: 73 };
function hash01(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
// Gegend fürs Wetter: die Stadt hat das Wetter der Wiese
export const weatherRegion = (zone) => (zone === 'town' ? 'meadow' : zone);
export function weatherAt(region, now) {
  const tab = TABLE[region];
  if (!tab) return 'klar';
  let r = hash01(Math.floor(now / WEATHER_MS), SEED[region]);
  for (const [w, p] of tab) { if (r < p) return w; r -= p; }
  return tab[0][0];
}
