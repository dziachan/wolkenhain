// Eigene Icons statt Emojis: ein gezeichneter Satz (32 × 32, dunkle Kontur, Licht von links oben).
// emo(html) ersetzt Emojis in fertigem HTML, auch in Meldungen vom Server. gi(name) liefert ein einzelnes Icon.
const O = '#4a2814';
// Kurzschreibweise: [Füllung, Pfad, Extras]; ohne Extras mit Kontur, 'n' = ohne Kontur, Zahl = Konturstärke
const P = (fill, d, o) => `<path d="${d}" fill="${fill}"${o === 'n' ? '' : ` stroke="${O}" stroke-width="${o || 2}"`}/>`;
const L = (col, d, w = 2) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
const C = (fill, x, y, r, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${o === 'n' ? '' : ` stroke="${O}" stroke-width="${o || 2}"`}/>`;
const W = 'rgba(255,255,255,.55)';
const star = (cx, cy, R, r, n = 5, a0 = -Math.PI / 2) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, q = i % 2 ? r : R; return `${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; }).join('L') + 'Z';
const medal = (c, c2, n) => P('#d8445a', 'M9 3h6l3 9h-6zM23 3h-6l-3 9h6z') + C(c, 16, 20, 9) + C(c2, 16, 20, 5.8, 'n') + `<text x="16" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="${O}">${n}</text>`;
const cloud = (c) => P(c, 'M8 25a5.5 5.5 0 0 1-.6-11A8 8 0 0 1 22 10.5 7 7 0 0 1 25 25z') + L(W, 'M10 15.5a6 6 0 0 1 6-4');

const G = {
  bag: P('#8a5228', 'M11 9V7a5 5 0 0 1 10 0v2') + P('#c98245', 'M7 11q9-5 18 0l2 14q-1 4-5 4H10q-4 0-5-4z') + P('#e8a964', 'M8 11q8-4 16 0v5q-8 5-16 0z') + P('#ffd75a', 'M14 15h4v5h-4z', 1.6) + L(W, 'M8 22l.6-5'),
  figur: C('#ffd9b0', 16, 9, 5.5) + P('#7a4a24', 'M10 9q0-7 6-7t6 7q-3-3-6-3t-6 3z') + P('#4a90d8', 'M8 29v-7q0-6 8-6t8 6v7z') + P('#ffd75a', 'M8 24h16v3H8z', 1.6) + L(W, 'M11 22q0-3 3-3'),
  buch: P('#7a4ac8', 'M4 7q6-3 12 1 6-4 12-1v19q-6-3-12 1-6-4-12-1z') + P('#fff4da', 'M6.500 8.500q5-1.500 9.500 1.500 4.500-3 9.500-1.500v14q-5-1.500-9.500 1.500-4.500-3-9.500-1.500z', 1.4) + L(O, 'M16 10v14', 1.5) + P('#ffc93a', star(21, 14.5, 4.4, 1.5, 4), 1.2) + L('#c8a878', 'M8.500 13h4.500M8.500 16.500h4.500', 1.4),
  rolle: P('#fbe7bb', 'M8 6h17v19H8z') + P('#e2bd7c', 'M5 6a2.500 2.500 0 0 1 5 0v17H5zM22 25a2.500 2.500 0 0 0 5 0v-2H10v2a2.500 2.500 0 0 1-3 2.500h17') + L('#a87844', 'M13 10h8M13 14h8M13 18h5', 1.6) + C('#d8445a', 21, 20, 2.6, 1.4),
  karte: P('#f6dfa8', 'M3 8l8-3v19l-8 3z') + P('#fbeecb', 'M11 5l10 4v19l-10-4z') + P('#f6dfa8', 'M21 9l8-3v19l-8 3z') + P('#7cc46a', 'M4.500 17q3-3 6-1v5l-6 2.500z', 'n') + L('#d8445a', 'M7 13q5 1 7 4t8-1', 1.8) + P('#d8445a', 'M25 19q-4-5-4-7.500a4 4 0 0 1 8 0q0 2.500-4 7.500z', 1.6) + C('#fff', 25, 11.5, 1.4, 'n'),
  gruppe: C('#ffd9b0', 9, 11, 4) + P('#58b05a', 'M2 27q0-10 7-10t7 10z') + C('#ffd9b0', 23, 11, 4) + P('#d8604a', 'M16 27q0-10 7-10t7 10z') + C('#ffe2bf', 16, 9, 5) + P('#4a90d8', 'M8 29q0-13 8-13t8 13z') + L(W, 'M11 24q.5-5 3-5'),
  rede: P('#fff', 'M4 6h20q3 0 3 3v10q0 3-3 3H14l-6 6v-6H6q-3 0-3-3V8q0-2 2-2z') + C('#4a90d8', 10, 14, 1.8, 'n') + C('#4a90d8', 15.5, 14, 1.8, 'n') + C('#4a90d8', 21, 14, 1.8, 'n'),
  pferd: P('#b8743c', 'M10 29q-1-9 2-12l-6 1q-3 0-3-3 6-3 8-7l1-5 4 3q9 1 11 10 1 6-1 13z') + P('#5a3018', 'M15 5q10 1 13 11l-2 8q-1-8-6-11-5-3-5-8z', 1.6) + C(O, 12.5, 11.5, 1.4, 'n') + L(W, 'M14 26q-.5-5 2-7'),
  pfote: P('#e88a4a', 'M16 15q8 1 8 8-1 5-5 4-3-1-6 0-4 1-5-4 0-7 8-8z') + `<ellipse cx="7" cy="14" rx="3" ry="4" fill="#e88a4a" stroke="${O}" stroke-width="2"/><ellipse cx="13" cy="8" rx="3" ry="4.4" fill="#e88a4a" stroke="${O}" stroke-width="2"/><ellipse cx="20" cy="8" rx="3" ry="4.4" fill="#e88a4a" stroke="${O}" stroke-width="2"/><ellipse cx="26" cy="14" rx="3" ry="4" fill="#e88a4a" stroke="${O}" stroke-width="2"/>` + L(W, 'M12 21q1-3 4-3'),
  pokal: P('#e8a82a', 'M8 7H3q0 9 7 9M24 7h5q0 9-7 9') + P('#ffcf4a', 'M8 4h16v8q0 8-8 8t-8-8z') + P('#e8a82a', 'M14 20h4v4h-4z') + P('#a8602a', 'M9 24h14v5H9z') + L(W, 'M11 7v5q0 3 2 4', 2.4),
  frage: C('#58a8e8', 16, 16, 12.5) + L('#fff', 'M12 12.500q0-4 4-4t4 4q0 2.500-4 4v2.500', 3.2) + C('#fff', 16, 23.4, 2, 'n'),
  kleid: P('#e86a9a', 'M10 4l6 3 6-3 6 6-4 4-2-1v4l4 12H6l4-12v-4l-2 1-4-4z') + L('#ffd75a', 'M10 17h12', 2.4) + L(W, 'M12 26l2-6'),
  x: L('currentColor', 'M8 8l16 16M24 8L8 24', 4.5),
  tausch: P('#5ac06a', 'M4 12L12 4v4h15v8H12v4z') + P('#ffcf4a', 'M28 21l-8 8v-4H5v-7h15v-5z'),
  stern: P('#ffcf4a', star(16, 17, 13.5, 6)) + L(W, 'M14 9l-2 5-4 1', 2.2),
  brief: P('#fff6e2', 'M3 7h26v19H3z') + L(O, 'M3 8l13 10L29 8') + C('#d8445a', 16, 19, 3.4, 1.6),
  ziel: C('#e8504a', 16, 16, 12.5) + C('#fff', 16, 16, 8.4, 1.6) + C('#e8504a', 16, 16, 4.2, 1.6) + L(O, 'M16 1v6M16 25v6M1 16h6M25 16h6', 2.4),
  tuer: P('#8a5228', 'M7 29V6q0-3 3-3h12q3 0 3 3v23z') + P('#c98245', 'M10 29V8q0-2 2-2h8q2 0 2 2v21z', 1.6) + C('#ffd75a', 19, 18, 1.8, 1.2),
  krone: P('#ffcf4a', 'M4 25L2.500 9l7 6L16 5l6.500 10 7-6L28 25z') + P('#e8a82a', 'M4 25h24v4H4z') + C('#d8445a', 16, 20, 2.4, 1.2) + C('#58a8e8', 9, 20.5, 1.7, 1.1) + C('#58a8e8', 23, 20.5, 1.7, 1.1),
  gold: P('#e8a82a', 'M4 20a7 4 0 0 0 14 0v5a7 4 0 0 1-14 0z') + `<ellipse cx="11" cy="20" rx="7" ry="4" fill="#ffd75a" stroke="${O}" stroke-width="2"/>` + C('#ffcf4a', 20, 12, 9) + C('#ffe48a', 20, 12, 5.8, 1.4) + P('#e8a82a', star(20, 12, 4, 1.7), 'n') + L(W, 'M14 9q1.500-4 5-4.500', 2),
  haken: L('currentColor', 'M6 17l7 7L26 8', 5),
  schwerter: L(O, 'M6 6l17 17M26 6L9 23', 6.5) + L('#e8f0f8', 'M6 6l17 17M26 6L9 23', 3) + L(O, 'M19 25l6-6M13 25l-6-6', 5.5) + L('#ffcf4a', 'M19 25l6-6M13 25l-6-6', 2.2) + L(O, 'M23 23l4 4M9 23l-4 4', 5) + L('#a8602a', 'M23 23l4 4M9 23l-4 4', 2),
  trank: P('#d8ecf8', 'M13 4h6v7q7 3 7 10 0 8-10 8T6 21q0-7 7-10z') + P('#e8405a', 'M8 19q8 3 16 0 1 9-8 9t-8-9z', 'n') + P('#a8602a', 'M12 2h8v4h-8z', 1.7) + L(W, 'M10 17q1-3 4-4', 2.4) + C('#ffb0bc', 19, 23, 1.5, 'n'),
  kiste: P('#c98245', 'M4 14h24v14H4z') + P('#e8a964', 'M4 14q0-9 7-9h10q7 0 7 9z') + P('#ffcf4a', 'M13 12h6v7h-6z', 1.8) + L('#ffcf4a', 'M8 6v21M24 6v21', 2.6) + C(O, 16, 15.5, 1.3, 'n'),
  eimer: P('#a8b8c8', 'M7 11h18l-2 18H9z') + P('#c8d6e2', 'M5 7h22v4H5z') + P('#8a9aac', 'M12 4h8v3h-8z', 1.7) + L('#6a7a8c', 'M12.500 15l.5 10M16 15v10M19.500 15l-.5 10', 1.8),
  hammer: L(O, 'M8 28L19 14', 7) + L('#c98245', 'M8 28L19 14', 3.4) + P('#b8c8d8', 'M12 6l9-3 8 9-4 7-5-4-3 1-5-6z') + L(W, 'M15 7l5-1.500', 2.2) + P('#ffcf4a', star(6, 9, 4, 1.4, 4), 1.2),
  laden: P('#c98245', 'M6 15h20v14H6z') + P('#7a4a24', 'M13 19h6v10h-6z', 1.6) + P('#fff', 'M4 6h24l2 8q-2 3-5 0-2 3-4.500 0-2 3-4.500 0-2 3-4.500 0-2 3-4.500 0-3 3-5 0z') + P('#e8504a', 'M10 6h4l-1 9q-2 2-4.500 0zM19 6h4l1.500 9q-2 2-4 0z', 'n'),
  besen: L(O, 'M27 4L16 16', 5) + L('#c98245', 'M27 4L16 16', 2) + P('#ffcf4a', 'M12 13l7 7q-3 9-14 9 1-2 0-3 2 0 2-2-2 0-2-1 5-3 7-10z') + L('#a8602a', 'M12 13l7 7', 2.6),
  kristall: P('#6ad0ff', 'M9 5h14l6 8-13 16L3 13z') + P('#c8f0ff', 'M9 5l3 8H3zM23 5l-3 8h9z', 'n') + P('#9ae2ff', 'M12 13h8l-4 16z', 'n') + L(O, 'M9 5h14l6 8-13 16L3 13zM3 13h26M9 5l3 8 4 16 4-16 3-8', 1.5),
  knall: P('#ff8a2a', star(16, 16, 15, 8, 9)) + P('#ffe06a', star(16, 16, 9, 5, 9, 0), 1.4),
  schaedel: P('#f4ecdc', 'M16 3q12 0 12 11 0 6-5 8v6H9v-6q-5-2-5-8Q4 3 16 3z') + C(O, 11, 14, 3.4, 'n') + C(O, 21, 14, 3.4, 'n') + P(O, 'M16 18l-2 3.500h4z', 'n') + L(O, 'M13 25v3M16 25v3M19 25v3', 1.6),
  gold1: medal('#ffcf4a', '#ffe48a', 1), silber2: medal('#c4d2de', '#e8f0f6', 2), bronze3: medal('#d8904a', '#eeb67c', 3),
  schloss: L(O, 'M10 15v-4a6 6 0 0 1 12 0v4', 6.500) + L('#c4d2de', 'M10 15v-4a6 6 0 0 1 12 0v4', 2.6) + P('#ffcf4a', 'M6 14h20v14H6z') + C(O, 16, 20, 2.4, 'n') + L(O, 'M16 20v4.500', 2.4),
  kraut: P('#5ab04a', 'M16 29Q4 26 5 12q10 0 11 11Q15 8 27 3q3 14-8 22z') + L('#2f7a2a', 'M8 15q6 4 8 14M25 6q-7 8-9 23', 1.7) + L(W, 'M20 12l3-4', 2),
  kompass: C('#c98245', 16, 16, 13) + C('#fff6e2', 16, 16, 9.4, 1.6) + P('#e8504a', 'M22 9l-4 9-4-4z', 1.3) + P('#58a8e8', 'M10 23l4-9 4 4z', 1.3),
  achtung: P('#ffcf4a', 'M16 3l14 25H2z') + L(O, 'M16 12v7', 3.4) + C(O, 16, 23.7, 1.9, 'n'),
  uhr: P('#d8ecf8', 'M9 5h14q0 8-5 11 5 3 5 11H9q0-8 5-11-5-3-5-11z') + P('#ffcf4a', 'M11.500 9h9q-1 4-4.500 6-3.500-2-4.500-6zM11 26q1-4 5-5 4 1 5 5z', 'n') + P('#a8602a', 'M7 2h18v4H7zM7 26h18v4H7z'),
  flamme: P('#ff7a2a', 'M17 2q1 6 6 10 5 5 3 11-3 7-10 7T6 23q-2-6 3-11 1 3 3 4 0-9 5-14z') + P('#ffd75a', 'M16 28q-6 0-6-6 0-3 3-6 1 3 3 3 0-3 2-5 5 4 5 8 0 6-7 6z', 'n'),
  schild: P('#58a8e8', 'M16 2q6 4 12 4 1 17-12 24Q3 23 4 6q6 0 12-4z') + P('#8ac8f8', 'M16 6q-4 2.500-8 3 0 11 8 17z', 'n') + L('#ffcf4a', 'M16 7v18M9 14h14', 2.6),
  faust: P('#ffcfa0', 'M7 13q0-3 3-3 1-3 4-2 2-3 4-1 3-2 4 1 4 0 4 4v7q0 8-8 8h-4q-7 0-7-8z') + L(O, 'M12 10.500V17M16.500 9v8M21 10v7M7 18q6-2 9 1.500', 1.7) + P('#d8445a', 'M10 25h13v5H10z', 1.8),
  bogen: L(O, 'M9 3q17 4 17 22', 6) + L('#c98245', 'M9 3q17 4 17 22', 2.6) + L('#f4ecdc', 'M9 3l17 22', 1.4) + L(O, 'M5 27L22 10', 4) + L('#f4ecdc', 'M5 27L22 10', 1.6) + P('#c8d6e2', 'M26 6l-1.500 7-5.500-5.500z', 1.5) + P('#e8504a', 'M3 24l5 5-4 1-2-2z', 1.4),
  kreuz: P('#7ae08a', 'M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8z') + L(W, 'M14 11V7M7 15h4', 2.2),
  funke: P('currentColor', star(16, 16, 15, 4.6, 4), 'n'),
  raute: P('currentColor', 'M16 4l10 12-10 12L6 16z', 'n'),
  pfeil: P('currentColor', 'M5 5l23 11L5 27l5-11z', 'n'),
  wolke: cloud('#fff'), nebel: cloud('#d8e2ea') + L(O, 'M6 29h14M23 29h4', 2.4),
  regen: `<g transform="translate(0 -4)">${cloud('#b8cede')}</g>` + L('#3a90e0', 'M10 24l-2 5M17 24l-2 5M24 24l-2 5', 2.8),
  erde: C('#58a8e8', 16, 16, 13) + P('#6ac05a', 'M6 9q6-6 12-5l-2 6-5 2-1 6-6-1q-1-5 2-8zM19 14l8-1q2 6-3 12l-5-2-2-5z', 1.4),
  sonne: P('#ffb02a', star(16, 16, 15, 9.5, 8)) + C('#ffe06a', 16, 16, 7.6, 1.6),
  mond: P('#ffe48a', 'M21 3A14 14 0 1 0 29 21 11.500 11.500 0 0 1 21 3z') + C('#e8c45a', 11, 18, 2, 'n') + P('#fff', star(26, 8, 4, 1.3, 4), 'n'),
  wind: L(O, 'M3 12h15q5 0 5-4t-4-4-4 3M3 18h20q6 0 6 5t-5 5-4-4M3 24h10', 5) + L('#d8f0fa', 'M3 12h15q5 0 5-4t-4-4-4 3M3 18h20q6 0 6 5t-5 5-4-4M3 24h10', 2.2),
  schnee: L('#3a80c0', 'M16 2v28M4 9l24 14M28 9L4 23', 5) + L('#e8f8ff', 'M16 2v28M4 9l24 14M28 9L4 23M12 4l4 4 4-4M12 28l4-4 4 4', 2.2),
  schaf: C('#fff', 9, 15, 5.5) + C('#fff', 23, 15, 5.5) + C('#fff', 16, 9, 6.5) + P('#ffd9b0', 'M9 14q7-4 14 0 0 14-7 15-7-1-7-15z') + C(O, 13, 19, 1.5, 'n') + C(O, 19, 19, 1.5, 'n') + L(O, 'M14 24.500l2 1.500 2-1.500', 1.6),
  wolf: P('#f4f0ea', 'M4 3l8 6h8l8-6-1 14-7 9-4 4-4-4-7-9z') + P('#e8eef8', 'M8 18l8-3 8 3-5 7-3 4-3-4z', 1.4) + P('#c8322e', 'M4 3l6 5-5 3zM28 3l-6 5 5 3zM15 6h2l-1 6z', 'n') + C('#a02a2a', 11, 15, 1.8, 1) + C('#a02a2a', 21, 15, 1.8, 1) + P(O, 'M14 24h4l-2 3z', 'n'),
  hase: P('#c79a72', 'M11 14Q4 5 8 1q5 2 6 11zM21 14q7-9 3-13-5 2-6 11z') + P('#f2b8a0', 'M11 10Q8 6 9 4q2 2 3 6zM21 10q3-4 2-6-2 2-3 6z', 'n') + C('#c79a72', 16, 20, 9.5) + P('#fff6e6', 'M9 22q3-3 7-3t7 3q-2 7-7 7t-7-7z', 'n') + C(O, 12, 19, 1.6, 'n') + C(O, 20, 19, 1.6, 'n') + P('#e88a8a', 'M14.500 22h3l-1.500 2z', 'n'),
  blitz: P('#ffd73a', 'M19 1L5 18h9l-3 13 16-18h-9z') + L(W, 'M17 6l-6 8', 2),
  ruf: P('#e8504a', 'M12 3h8l-2 17h-4z') + C('#e8504a', 16, 26, 3.4),
  geschenk: P('#e8504a', 'M5 14h22v15H5z') + P('#ff7a6a', 'M3 9h26v6H3z') + P('#ffcf4a', 'M13.500 9h5v20h-5z', 1.5) + L(O, 'M16 9q-8 0-7-5 5-2 7 5 2-7 7-5 1 5-7 5', 2.4),
  an: C('#5ad06a', 16, 16, 8), spross: P('#7ac85a', 'M15 17Q4 17 4 6q11 0 12 9Q18 6 28 6q0 11-11 11z') + L(O, 'M16 16v13', 4.500) + L('#5ab04a', 'M16 16v13', 1.8),
  zahnrad: P('#c4d2de', star(16, 16, 14.5, 11, 8, 0.2)) + C('#fff6e2', 16, 16, 4.6),
};
const E = {
  '🎒': 'bag', '🧍': 'figur', '✨': 'buch', '📜': 'rolle', '👥': 'gruppe', '🗺': 'karte', '💬': 'rede', '🐴': 'pferd', '🐾': 'pfote', '🏆': 'pokal', '❔': 'frage', '👗': 'kleid', '✕': 'x', '🤝': 'tausch', '⭐': 'stern', '★': 'stern',
  '✉': 'brief', '🎯': 'ziel', '🚪': 'tuer', '♛': 'krone', '👑': 'krone', '💰': 'gold', '✔': 'haken', '✓': 'haken', '⚔': 'schwerter', '🧪': 'trank', '📦': 'kiste', '🗑': 'eimer', '⚒': 'hammer', '🛒': 'laden', '🧹': 'besen', '💎': 'kristall',
  '💥': 'knall', '💀': 'schaedel', '🥇': 'gold1', '🥈': 'silber2', '🥉': 'bronze3', '🔒': 'schloss', '🌿': 'kraut', '🧭': 'kompass', '⚠': 'achtung', '⏳': 'uhr', '🔥': 'flamme', '🛡': 'schild', '✊': 'faust', '👊': 'faust', '🏹': 'bogen', '➶': 'bogen',
  '✚': 'kreuz', '✦': 'funke', '◆': 'raute', '➤': 'pfeil', '☁': 'wolke', '🌫': 'nebel', '🌧': 'regen', '🌐': 'erde', '☀': 'sonne', '🌙': 'mond', '💨': 'wind', '🍃': 'wind', '❄': 'schnee', '🐑': 'schaf', '🐺': 'wolf', '🐇': 'hase', '⚡': 'blitz', '❗': 'ruf', '🎁': 'geschenk', '🟢': 'an', '🌱': 'spross', '⚙': 'zahnrad',
};
const RX = new RegExp('(' + Object.keys(E).join('|') + ')\uFE0F?', 'gu');
const TEST = new RegExp(RX.source, 'u');

if (typeof document !== 'undefined' && document.body) {
  const s = document.createElement('div');
  s.style.display = 'none';
  s.innerHTML = `<svg>${Object.entries(G).map(([k, v]) => `<symbol id="gi-${k}" viewBox="0 0 32 32" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join('')}</svg>`;
  document.body.prepend(s);
}
export const GLYPHS = Object.keys(G);
export const gi = (name, cls = '') => `<svg class="gi ${cls}" aria-hidden="true"><use href="#gi-${name}"/></svg>`;
// nur Text zwischen den Tags ersetzen, nie in Attributen
export function emo(html) {
  if (typeof html !== 'string' || !TEST.test(html)) return html;
  return html.split(/(<[^>]*>)/).map((p) => (p[0] === '<' ? p : p.replace(RX, (_, e) => gi(E[e])))).join('');
}
// feste Texte in der Seite (Anmeldung)
export function emoNode(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) if (TEST.test(w.currentNode.data) && !['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION'].includes(w.currentNode.parentNode.nodeName)) list.push(w.currentNode);
  for (const n of list) { const t = document.createElement('template'); t.innerHTML = emo(n.data.replace(/&/g, '&amp;').replace(/</g, '&lt;')); n.replaceWith(t.content); }
}
