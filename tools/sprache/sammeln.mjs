// Sammelt alle sichtbaren deutschen Texte des Spiels, so wie sie im Dokument als Textstücke stehen.
// Aufruf: TS=$(npm root -g)/typescript/lib/typescript.js node tools/sprache/sammeln.mjs [--fehlt]   (--fehlt: nur, was im englischen Wörterbuch noch fehlt)
// Platzhalter ${…} werden zu {0}, {1} …; HTML wird an den Tags zerlegt, Attribute wie title und placeholder zählen mit.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
const ts = createRequire(import.meta.url)(process.env.TS || 'typescript');
const root = new URL('../../', import.meta.url);
const files = (d) => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(d + f.name + '/') : /\.js$/.test(f.name) ? [d + f.name] : []));
const SKIP = /client\/(sprache|i18n|dev|bestiarium)|server\/(archive|index|store|paths)|render\/(bestiary|avatar|chibi|cursors|textures|icons)\.js|vendor|glyphs\.js/;
const out = new Map();
const isText = (s) => /\p{L}{2}/u.test(s.replace(/\{\d+\}/g, '')) && (/[äöüßÄÖÜ„“…]/.test(s) || /^[\P{L}]*(\{\d+\}[\P{L}]*)*\p{Lu}\p{L}+/u.test(s) || /\s/.test(s.trim()));
const noise = (s) => /\b(vec[234]|gl_\w+|uniform|varying|float|smoothstep|mix\()/.test(s) || /^[a-z0-9_.#\-/:, ()%{}]+$/.test(s) && !/^[a-zäöüß]+( [a-zäöüß]+)+/.test(s) || /[{;]\s*[a-z-]+:|^(rgba?|M\d|https?:|\.\/|#)|=>|\b(sans-serif|px|gradient|translate|cubic)\b|^use strict|^[A-Z][a-zA-Z]+[A-Z][a-zA-Z]*$|^(Enter|Escape|Tab|Space|Arrow\w+|SCRIPT|STYLE)$/.test(s);
const add = (s, f) => {
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  let n = 0; const map = {}; s = s.replace(/\{(\d+)\}/g, (_, k) => `{${map[k] ??= n++}}`);
  if (s && isText(s) && !noise(s)) { if (!out.has(s)) out.set(s, new Set()); out.get(s).add(f); }
};
const html = (s, f) => {
  if (!/<[a-z/]/i.test(s)) return add(s, f);
  for (const m of s.matchAll(/(?:title|placeholder|aria-label|alt|data-tip)="([^"]*)"/g)) add(m[1], f);
  for (const t of s.replace(/<svg[\s\S]*?<\/svg>/g, '').split(/<[^>]*>/)) add(t, f);
};
const code = (f) => {
  const src = ts.createSourceFile(f, readFileSync(new URL(f, root), 'utf8'), ts.ScriptTarget.Latest, true);
  const dyn = (n) => {   // 'a' + x + 'b' und `…${x}…` als ein Muster
    const parts = []; let k = 0;
    const walk = (x) => {
      if (ts.isParenthesizedExpression(x) && ts.isBinaryExpression(x.expression) && x.expression.operatorToken.kind === ts.SyntaxKind.PlusToken) return walk(x.expression);
      if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) parts.push(x.text);
      else if (ts.isTemplateExpression(x)) { parts.push(x.head.text); for (const s of x.templateSpans) { parts.push(`{${k++}}`); visit(s.expression); parts.push(s.literal.text); } }
      else if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken) { walk(x.left); walk(x.right); }
      else { parts.push(`{${k++}}`); visit(x); }
    };
    walk(n); html(parts.join(''), f);
  };
  const visit = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isCallExpression(n) && /^console\.|\.(querySelector(All)?|closest|matches|addEventListener|getItem|setItem|createElement|toggle|test)$|^\$$/.test(n.expression.getText())) { n.arguments.forEach((a) => { if (!ts.isStringLiteral(a) && !ts.isTemplateExpression(a)) visit(a); }); if (!/toggle|test/.test(n.expression.getText())) visit(n.expression); return; }
    if (ts.isCaseClause(n)) { n.statements.forEach(visit); return; }
    if (ts.isPropertyAssignment(n)) return visit(n.initializer);
    if (ts.isBinaryExpression(n) && /^[!=]==?$/.test(n.operatorToken.getText())) { [n.left, n.right].forEach((x) => { if (!ts.isStringLiteral(x)) visit(x); }); return; }
    if (ts.isTemplateExpression(n) || (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken)) return dyn(n);
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return html(n.text, f);
    ts.forEachChild(n, visit);
  };
  visit(src);
};
for (const f of [...files('shared/'), ...files('client/'), ...files('server/')]) if (!SKIP.test(f)) code(f);
html(readFileSync(new URL('client/index.html', root), 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, ''), 'client/index.html');
let have = {};
if (process.argv.includes('--fehlt')) have = (await import('../../client/sprache/en.js')).EN;
const list = [...out].filter(([s]) => !(s in have));
if (process.argv.includes('--json')) console.log(JSON.stringify(Object.fromEntries(list.map(([s, f]) => [s, [...f]]))));
else { let last = ''; for (const [s, f] of list) { const n = [...f][0]; if (n !== last) console.log('\n## ' + (last = n)); console.log(s); } }
