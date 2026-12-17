// Veredeln (+1 bis +10) im Flyff-Stil: Funkelsteine + Gold beim Schmied, Risiko steigt mit jeder Stufe.
export const REFINE_MAX = 10;
// Erfolgschance in Prozent für den Schritt von +u auf +u+1 (Index = aktuelle Stufe)
export const REFINE_CHANCE = [100, 92, 84, 74, 64, 52, 42, 32, 22, 14];
// Funkelsteine pro Versuch
export const REFINE_STONES = [1, 1, 1, 2, 2, 3, 3, 4, 5, 6];
// Ab dieser Stufe fällt der Gegenstand bei Misserfolg um eine Stufe zurück (außer mit Schutzrolle)
export const REFINE_SAFE = 4;
// Zuschlag auf die Grundwerte des Gegenstands je Stufe (+10 = mehr als doppelt so stark)
export const REFINE_BONUS = [0, 0.06, 0.12, 0.19, 0.27, 0.36, 0.46, 0.58, 0.72, 0.88, 1.1];

export function refineGold(def, u) {
  return Math.round((20 + (def.lvl || 1) * 9) * (u + 1) * (1 + u * 0.35));
}

// Leuchtfarbe je Stufe: weiß → blau → violett → gold → rot-gold
export function refineColor(u) {
  if (u >= 10) return '#ff5a3a';
  if (u >= 9) return '#ffb02e';
  if (u >= 7) return '#c77dff';
  if (u >= 4) return '#4fb4ff';
  return '#cfefff';
}
