// Drückt die Weg-Fertigkeiten wie ein geübter Spieler: vorbereiten, ausnutzen, Entfesselung sobald bereit.
// Für Tests (build-test, start-test, …): alle paar Ticks aufrufen. skill(k, id) schickt die Taste ab.
import { KIT, kitFor, kitReach } from '../shared/data/paths.js';
import { SKILLS } from '../shared/data/skills.js';
export function pressSkills(p, now, skill, { rank = null, support = true } = {}) {
  if (p.dead) return null;
  // Lebensentzug: geben, sobald jemand es dringend braucht oder alles gesammelt ist
  if (p.leben?.n && (p.leben.n >= p.leben.d.waves || (p.party?.members || [p]).some((q) => !q.dead && q.hp < q.s.maxHp * 0.45))) { skill(p.leben.d.id, p.target); return p.leben?.d.id; }
  if (p.casting || p.gcdUntil > now) return null;
  const m = p.inst.mobs.get(p.target);
  if (!m || m.dead) return null;
  const c = p.c, list = Object.keys(c.skills).filter((k) => KIT[k]).map((k) => kitFor(c, k)).filter(Boolean);
  const stack = (k) => m.dots.find((x) => x.src === p && x.tag === k)?.n || m.marks?.find((x) => x.src === p && x.k === k && x.until > now)?.n || 0;
  const state = { kalt: m.slowUntil > now, starr: m.stunUntil > now || m.starrUntil > now, low: m.hp < m.maxHp * 0.35, full: m.hp > m.maxHp * 0.9, schild: p.shield > 0 };
  const d = Math.hypot(p.x - m.x, p.z - m.z) - m.radius;
  let best = null, bv = 0;
  for (const s of list) {
    if ((p.cd[s.id] || 0) > now || p.mp < p.s.maxMp * s.mp || d > kitReach(s, p.s.range) + 0.8) continue;
    let v = s.ult ? 6 : s.type === 'self' ? 5 : 2 + s.dmg * (s.waves || s.hits || 1) * 0.3 + (s.mark || s.dot ? 0.8 : 0);
    if (s.eat) v = stack(s.eat) >= 3 || (s.type === 'burst' && stack(s.eat) >= 2) ? 7 : stack(s.eat) ? 1 : 0.4;
    for (const [k, x] of Object.entries(s.vs || {})) if (state[k] ?? stack(k) > 0) v += x * 3;
    if (s.bear?.do === 'honig') v = p.bear && (p.bear.dead || p.bear.hp < p.bear.s.maxHp * 0.7) ? 8 : 0.3;
    if (s.bear && s.bear.do !== 'honig' && p.bear?.dead && !s.ult && !s.dmg) continue;
    if (s.take) v = 4.5; else if (s.spend) v = (p.stock || 0) >= 3 ? 7 : 1;
    if (rank) v = rank(s, v);
    if (v > bv) { bv = v; best = s.id; }
  }
  if (support && p.combatUntil > now) for (const k of Object.keys(c.skills)) {
    const s = SKILLS[k];
    if (!s || (p.cd[k] || 0) > now || p.mp < 40) continue;
    if (s.healPct && p.hp < p.s.maxHp * 0.6) { best = k; break; }
    if (s.type === 'self' && s.buff?.dmgTaken && p.hp < p.s.maxHp * 0.7) { best = k; break; }
    if (s.id === 'p_heilung' && p.hp < p.s.maxHp * 0.5) { skill(k, p.id); return k; }
    if (!list.length && s.dmg && !best && (s.type !== 'melee' || d <= p.s.range + 1)) best = k;   // Vagabund
  }
  if (best) skill(best, m.id);
  return best;
}
