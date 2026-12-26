// Mehrere Charaktere je Konto. acc.char ist der zuletzt gespielte, acc.alts sind die übrigen.
// So bleiben Spielstände aus der Zeit mit nur einem Charakter ohne Umbau gültig.
// Jeder Name gehört genau einem Konto, auch der Name eines gelöschten Charakters (acc.gone):
// Freundeslisten und Rangliste kennen Figuren nur über ihren Namen.
import { G } from './game.js';
import { Player } from './entities.js';

export const MAX_CHARS = 6;
const lc = (s) => String(s || '').toLowerCase();

export const allChars = (acc) => [acc.char, ...(acc.alts || [])].filter(Boolean);
export const accNames = (acc) => [acc.name, ...allChars(acc).map((c) => c.name), ...(acc.gone || [])];
export const findChar = (acc, name) => allChars(acc).find((c) => lc(c.name) === lc(name));

// Pro Konto spielt immer nur eine Figur: sonst würden sich zwei Spielstände gegenseitig überschreiben.
export function onlineOf(acc) {
  for (const p of G.players.values()) if (lc(p.acc.name) === lc(acc.name)) return p;
  return null;
}

// c wird die aktive Figur, die bisherige rückt zu den übrigen
export function activate(acc, c) {
  if (acc.char === c) return;
  acc.alts = allChars(acc).filter((o) => o !== c);
  acc.char = c;
}

export function removeChar(acc, c) {
  const rest = allChars(acc).filter((o) => o !== c);
  acc.char = rest.shift() || null;
  acc.alts = rest;
  acc.gone = [...new Set([...(acc.gone || []), c.name])];
  // Die letzten drei bleiben für den Notfall im Spielstand liegen, sind im Spiel aber nicht sichtbar.
  acc.trash = [...(acc.trash || []), { at: Date.now(), char: c }].slice(-3);
}

export function charList(acc) {
  const last = acc.char?.name;
  return allChars(structuredClone(acc))
    .sort((a, b) => (a.born || 0) - (b.born || 0))
    .map((c) => ({
      name: c.name, cls: c.cls, lvl: c.level, par: c.paragon || 0, path: c.build?.path || null, last: c.name === last,
      look: new Player(null, { char: c }).look(),
    }));
}
