// Schutz vor Missbrauch: Eimer mit Marken. Jede Aktion kostet eine, sie füllen sich langsam wieder auf.
// Ohne Node-Abhängigkeiten, läuft auch im Einzelspieler. Im Testmodus (G.dev) gelten die Grenzen nicht.
import { G } from './game.js';

export class Bucket {
  constructor(max, perSec) { this.max = max; this.rate = perSec; this.n = max; this.at = Date.now(); }
  fill() { const now = Date.now(); this.n = Math.min(this.max, this.n + Math.max(0, now - this.at) / 1000 * this.rate); this.at = now; return this.n; }
  take() { if (this.fill() < 1) return false; this.n--; return true; }
  back() { this.n = Math.min(this.max, this.n + 1); }
  wait() { return this.fill() >= 1 ? 0 : Math.ceil((1 - this.n) / this.rate); }
}
// Viele Eimer nach Schlüssel (Adresse, Konto). Volle Eimer werden vergessen, damit die Liste nicht wächst.
export class Buckets {
  constructor(max, perSec) { this.max = max; this.rate = perSec; this.map = new Map(); }
  get(key) {
    let b = this.map.get(key);
    if (!b) {
      if (this.map.size > 5000) for (const [k, v] of this.map) if (v.fill() >= v.max) this.map.delete(k);
      this.map.set(key, b = new Bucket(this.max, this.rate));
    }
    return b;
  }
}

// Anmeldeversuche: nur falsche Passwörter kosten Marken.
export class LoginGuard {
  constructor() {
    this.pair = new Buckets(8, 1 / 30);     // eine Adresse gegen ein Konto
    this.addr = new Buckets(25, 1 / 30);    // eine Adresse gegen beliebige Konten
    this.acc = new Buckets(60, 1 / 30);     // alle Adressen gegen ein Konto
    this.fresh = new Buckets(20, 1 / 20);   // neue Namen ausprobieren
    this.made = new Buckets(8, 1 / 600);    // neue Konten je Adresse
    this.madeAll = new Bucket(200, 1 / 20); // neue Konten insgesamt
    this.known = new Map();                 // Konto -> Adressen, die sich schon richtig angemeldet haben (nur im Speicher)
  }
  // Belegt vor dem Prüfen je eine Marke, sonst käme ein Schwall gleichzeitiger Versuche durch. Gibt die Wartezeit in Sekunden zurück.
  start(ip, acc) {
    const list = [this.pair.get(acc + '|' + ip)];
    if (ip) list.push(this.addr.get(ip));
    // Wer sich hier schon richtig angemeldet hat, lässt sich nicht durch fremde Rateversuche aussperren.
    if (!this.known.get(acc)?.has(ip)) list.push(this.acc.get(acc));
    const wait = Math.max(...list.map((b) => b.wait()));
    if (wait) return { wait };
    for (const b of list) b.take();
    const back = () => { for (const b of list) b.back(); };
    return { wait: 0, back, ok: () => {
      back();
      if (!ip) return;
      const set = this.known.get(acc) || new Set();
      if (set.size > 20) set.clear();
      this.known.set(acc, set.add(ip));
    } };
  }
}

// Grenzen je Spieler im Spiel
const RULES = { chat: [6, 0.6], ask: [6, 0.2], dungeon: [8, 0.2], board: [5, 1], report: [3, 1 / 300] };
const playerLimits = Object.fromEntries(Object.entries(RULES).map(([k, rule]) => [k, new Buckets(...rule)]));
const NOTE = { report: 'Bitte warte vor der nächsten Meldung.', chat: 'Nicht so schnell – warte kurz mit der nächsten Nachricht.', ask: 'Zu viele Anfragen auf einmal. Warte einen Moment.', dungeon: 'Warte einen Moment, bevor du wieder einen Dungeon betrittst.' };
export function allow(p, kind) {
  if (G.dev) return true;
  // Ein Charakterwechsel setzt die Grenzen eines Online-Kontos nicht zurück.
  const b = p.acc?.name ? playerLimits[kind].get(p.acc.name.toLowerCase())
    : ((p.limits ||= {})[kind] ||= new Bucket(...RULES[kind]));
  if (b.take()) return true;
  if (NOTE[kind] && !(p.limitNote > Date.now())) { p.limitNote = Date.now() + 2000; p.send({ t: 'err', msg: NOTE[kind] }); }
  return false;
}
