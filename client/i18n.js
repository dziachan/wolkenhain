// Sprache: Das Spiel ist auf Deutsch geschrieben. Für Englisch wird alles übersetzt, was auf dem Bildschirm landet
// (Text und Beschriftungen im Dokument, Schrift auf Zeichenflächen, Rückfragen), auch fertige Sätze vom Server.
// Wörterbuch: client/sprache/en.js. {0} {1} … sind Platzhalter, ihr Inhalt wird wieder übersetzt. {1|s}: „s“, wenn nicht leer.
// Was Spieler schreiben, trägt translate="no" und bleibt, wie es ist. Neue Texte suchen: tools/sprache/sammeln.mjs --fehlt
const KEY = 'wh-lang', LANGS = ['de', 'en'];
let lang = 'de', exact = null, rules = null;
const cache = new Map(), nodes = new WeakMap(), attrs = new WeakMap(), ATTR = ['title', 'placeholder', 'aria-label', 'aria-valuetext'];
export const missing = new Set();   // nur für den Test: Texte ohne Übersetzung

export const getLang = () => lang;
export const locale = () => (lang === 'en' ? 'en-GB' : 'de-DE');

const EDGE = /^([^\p{L}\p{N}{+[(„“"/.…-]*)([\s\S]*?)([^\p{L}\p{N}}%)\]„“"!?.…]*)$/u;
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function build(dict) {
  exact = new Map(); rules = [];
  const add = (de, en, weak) => {
    de = de.replace(/\s+/g, ' ').trim();   // auch geschützte Leerzeichen
    en = en.replace(/([\d}]) %/g, '$1%');
    if (!/\{\d/.test(de)) { if (!weak || !exact.has(de)) exact.set(de, en); return; }
    const parts = de.split(/\{\d+\}/), len = parts.join('').replace(/[^\p{L}]/gu, '').length;
    if (!len) return;
    rules.push({ rx: new RegExp('^' + parts.map((q, i) => (i ? (/\+$/.test(parts[i - 1]) ? '([\\d.,]*(?: ?%)?)' : '([\\s\\S]*?)') : '') + quote(q)).join('') + '$'), key: parts.reduce((a, b) => (b.length > a.length ? b : a)), en, len: parts.join('').length, n: parts.length });
  };
  for (const [de, en] of Object.entries(dict)) add(de, en);
  for (const [de, en] of Object.entries(dict)) { const a = EDGE.exec(de), b = EDGE.exec(en); if (a && b && a[2] && (a[1] || a[3])) add(a[2], b[2] || en, true); }   // Bildzeichen am Rand werden im Dokument zu eigenen Elementen
  rules.sort((a, b) => b.len - a.len || a.n - b.n);
}
const number = (s) => (/^[+-]?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, ',') : /^[+-]?\d+,\d{1,2}( ?(m|s|%|×))?$/.test(s) ? s.replace(',', '.') : s);
function look(s, depth) {
  const hit = exact.get(s);
  if (hit !== undefined) return hit;
  for (const r of rules) {
    if (!s.includes(r.key)) continue;
    const m = r.rx.exec(s);
    if (m) return r.en.replace(/\{(\d+)(?:\|([^}]*))?\}/g, (_, k, plural) => { const v = m[+k + 1] ?? ''; return plural !== undefined ? (v ? plural : '') : depth > 6 ? v : part(v, depth + 1); });
  }
  return null;
}
function part(raw, depth) {
  if (!/\p{L}{2}/u.test(raw)) return number(raw.trim()) === raw.trim() ? raw.replace(/(\d) %/g, '$1%') : raw.replace(raw.trim(), number(raw.trim()));
  const s = raw.replace(/\s+/g, ' ').trim(), pre = raw.match(/^\s*/)[0], post = raw.match(/\s*$/)[0];
  let out = look(s, depth);
  if (out === null) { const e = EDGE.exec(s); if (e && e[2] && e[2] !== s) { const t = part(e[2], depth + 1); if (t !== e[2]) out = e[1] + t + e[3]; } }
  if (out === null && depth < 6) {   // „Angriff +8“, „(2) +4 % Kritisch“, „Puschel (Sonnenwiesen)“: Teile für sich
    const a = /^([^·:,/]*?\p{L}[^·:,/]*?)( [+\-×]?\d[\d.,]*%?)$/u.exec(s), b = /^(\(\d+\) )(.+)$/.exec(s), c = /^(.+) \(([^()]+)\)$/.exec(s);
    const q = /^„([^“]+)“$/.exec(s);
    const t = q ? `“${part(q[1], depth + 1)}”` : a ? part(a[1], depth + 1) + a[2] : b ? b[1] + part(b[2], depth + 1) : c ? `${part(c[1], depth + 1)} (${part(c[2], depth + 1)})` : s;
    if (t !== s) out = t;
  }
  if (out === null && depth < 6) {   // Aufzählungen: jedes Glied für sich
    for (const sep of [' · ', ': ', ', ', ' / ', ' – ', ' (']) if (s.includes(sep)) {
      const at = s.indexOf(sep), bits = sep === ': ' ? [s.slice(0, at), s.slice(at + 2)] : s.split(sep === ', ' ? /, (?![^(]*\))/ : sep), done = bits.map((b) => part(b, depth + 1));
      if (done.some((b, i) => b !== bits[i])) { out = done.join(sep); break; }
    }
  }
  if (out === null) missing.add(s);
  return out === null ? raw : pre + out + post;
}
export function tr(s) {
  if (lang === 'de' || typeof s !== 'string' || !s) return s;
  let out = cache.get(s);
  if (out === undefined) { if (cache.size > 6000) cache.clear(); cache.set(s, out = part(s, 0).replace(/(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d.,]\d)/g, (n) => n.replaceAll('.', ','))); }
  return out;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
const raw = (el) => !el || SKIP.has(el.nodeName) || el.closest?.('[translate="no"]');
function text(n) {
  const old = nodes.get(n);
  if (old && old.out === n.data) { if (old.lang === lang) return; } else if (old) nodes.delete(n);
  const de = nodes.get(n)?.de ?? n.data, out = tr(de);
  if (out === n.data) { if (nodes.has(n)) nodes.set(n, { de, out, lang }); return; }
  if (raw(n.parentNode)) return;
  nodes.set(n, { de, out, lang });
  n.data = out;
}
function attr(el, k) {
  const v = el.getAttribute(k); if (v === null) return;
  const all = attrs.get(el) || {}, old = all[k], de = old && old.out === v ? old.de : v, out = tr(de);
  if (out === v && !old) return;
  all[k] = { de, out }; attrs.set(el, all);
  if (out !== v && !raw(el)) el.setAttribute(k, out);
}
function tree(n) {
  if (n.nodeType === 3) return text(n);
  if (n.nodeType !== 1 || SKIP.has(n.nodeName)) return;
  for (const k of ATTR) if (n.hasAttribute(k)) attr(n, k);
  for (let c = n.firstChild; c; c = c.nextSibling) tree(c);
}
const changed = (list) => {
  if (lang === 'de') return;
  for (const m of list) {
    if (m.type === 'childList') for (const n of m.addedNodes) tree(n);
    else if (m.type === 'characterData') text(m.target);
    else attr(m.target, m.attributeName);
  }
};

export async function setLang(to, keep = true) {
  if (!LANGS.includes(to)) to = 'de';
  if (to === 'en' && !exact) build((await import('./sprache/en.js')).EN);
  lang = to; cache.clear();
  if (keep) localStorage.setItem(KEY, to);
  document.documentElement.lang = to;
  tree(document.documentElement);
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === to);
}
// Gemerkte Wahl, sonst die Sprache des Browsers: Deutsch für deutsche Browser, Englisch für alle anderen
export async function initLang() {
  const want = localStorage.getItem(KEY) || (/^de\b/i.test(navigator.language || 'de') ? 'de' : 'en');
  new MutationObserver(changed).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  for (const k of ['confirm', 'prompt', 'alert']) { const f = window[k].bind(window); window[k] = (m, ...a) => f(tr(m), ...a); }
  const P = CanvasRenderingContext2D.prototype;
  for (const k of ['fillText', 'strokeText', 'measureText']) { const f = P[k]; P[k] = function (s, ...a) { return f.call(this, tr(s), ...a); }; }
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-lang]'); if (b) setLang(b.dataset.lang); });
  await setLang(want, false).catch(() => setLang('de', false));
}

const FLAG = {
  de: '<svg viewBox="0 0 60 36" aria-hidden="true"><path fill="#1d1d1d" d="M0 0h60v12H0z"/><path fill="#dd1f26" d="M0 12h60v12H0z"/><path fill="#ffcc1a" d="M0 24h60v12H0z"/></svg>',
  en: '<svg viewBox="0 0 60 36" aria-hidden="true"><path fill="#1f3a83" d="M0 0h60v36H0z"/><path stroke="#fff" stroke-width="7" d="M0 0l60 36M60 0L0 36"/><path stroke="#d0202f" stroke-width="2.6" d="M0 0l60 36M60 0L0 36"/><path stroke="#fff" stroke-width="12" d="M30 0v36M0 18h60"/><path stroke="#d0202f" stroke-width="7" d="M30 0v36M0 18h60"/></svg>',
};
export const flags = () => `<div class="lang-pick" role="group" aria-label="Sprache" translate="no">${[['de', 'Deutsch'], ['en', 'English']].map(([k, name]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k === lang}">${FLAG[k]}<span>${name}</span></button>`).join('')}</div>`;
