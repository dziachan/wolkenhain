// Boss-Mechaniken, deren Geometrie Server und Client gemeinsam rechnen: steigendes Wasser und das drehende Grabeskreuz.
// Ansage bei halbem Leben: dieselben zwei Mechaniken, nur kräftiger.
export const PHASES = {
  gewitterkeiler: { name: 'Das Auge des Sturms', hint: 'Blitze schlagen ein – bleib in Bewegung!' },
  pilzkoenig: { name: 'Die Wurzeln erwachen', hint: 'Mehr Giftwolken, mehr Wurzelpilze!' },
  nerissa: { name: 'Sturmflut', hint: 'Nur noch eine Lücke in der Welle – und das Wasser bleibt länger!' },
  glazius: { name: 'Ewiger Winter', hint: 'Der Eissturm kommt in drei Wellen: nah, weit, nah!' },
  knochenkoenig: { name: 'Die ewige Nacht', hint: 'Das Grabeskreuz wechselt die Richtung!' },
  orkan: { name: 'Der Himmel bricht', hint: 'Mehr Druck, gleiche Regeln: Strudel besetzen, Fontänen ausweichen!' },
};

// room = { k: 'flut', x, z, rx, rz, side, at, rise, stay }, at = Beginn in der jeweils eigenen Uhr.
export const DRAIN = 2500;
export const floodMs = (R) => R.rise + R.stay + DRAIN;
// Bereich unter Wasser: [von x, bis x], wächst von der Wand bis zur Raummitte
export function waterSpan(R, now) {
  const t = now - R.at, f = Math.max(0, Math.min(1, t < R.rise ? t / R.rise : 1 - (t - R.rise - R.stay) / DRAIN));
  return R.side > 0 ? [R.x + R.rx * (1 - f), R.x + R.rx] : [R.x - R.rx, R.x - R.rx * (1 - f)];
}
export function roomHurts(R, x, z, now) {
  if (Math.abs(x - R.x) > R.rx + 2 || Math.abs(z - R.z) > R.rz + 2) return false;   // außerhalb des Bossraums
  const [a, b] = waterSpan(R, now);
  return b - a > 0.6 && (R.side > 0 ? x > a + 0.3 : x < b - 0.3);
}

// Grabeskreuz: vier Klingen drehen sich um (x, z). t = ms seit Beginn; wait = Vorwarnung im Stand, flip = Richtungswechsel nach der Hälfte
export function crossAng(c, t) {
  const s = Math.max(0, Math.min(t - c.wait, c.ms)) / 1000, H = c.ms / 2000;
  return c.a0 + c.sp * (c.flip && s > H ? 2 * H - s : s);
}
export function crossHits(c, x, z, t) {
  if (t < c.wait) return false;
  const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
  if (d > c.len) return false;
  const a = Math.atan2(dx, dz) - crossAng(c, t), q = Math.PI / 2, off = a - Math.round(a / q) * q;   // Winkel zur nächsten Klinge
  return Math.abs(Math.sin(off)) * d < c.w / 2 + 0.2;
}
