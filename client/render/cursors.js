// Native Zeiger bleiben auch bei niedriger Bildrate direkt an der Maus.
// Die Spitze liegt bei allen Varianten an derselben Stelle im 40 × 40-Raster.
const ink = '#312039';
const gold = 'url(#gold)';
const ice = 'url(#ice)';
const fire = 'url(#fire)';

function path(d, fill, width = 0) {
  return `<path d="${d}" fill="${fill}"${width ? ` stroke="${ink}" stroke-width="${width}"` : ''}/>`;
}
function glint(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size})">${path('M0-5 Q.6-.6 4 0 Q.6.6 0 5 Q-.6.6-4 0 Q-.6-.6 0-5Z', '#fff9ae', 1.2)}</g>`;
}
function jewel(x, y, red = false) {
  return `<g transform="translate(${x} ${y})">
    ${path('M-5 0 0-5 5 0 0 5Z', red ? fire : ice, 1.5)}
    ${path('M-3.5 0 0-3.7 2-1 0 1Z', '#fff')}
    ${path('M0 1 3.5 0 0 3.5Z', red ? '#930932' : '#2350ba')}
  </g>`;
}

// Geflügelte Kompassspitze mit zwei geschliffenen Flächen und eingelassenem Stein.
function pointer(warm) {
  return `
    ${path('M2 2 32 13 22 17 31 28 27 32 16 22 12 33Z', gold, 2.4)}
    ${path('M4 4 27 13 17 15 13 27Z', ink)}
    ${path('M4 4 25 13 16 14 13 24Z', warm ? gold : ice)}
    ${path('M4 4 25 13 16 14Z', '#f4ffff')}
    ${path('M4 4 16 14 13 24Z', warm ? '#ffab2d' : '#49caff')}
    ${path('M4 4 15 14 13 17Z', '#fff')}
    ${path('M20 17Q28 21 35 17Q32 24 26 24L28 26Q22 26 20 17Z', '#fffae5', 1.5)}
    ${path('M23 20Q27 23 32 20Q29 24 25 23Z', '#8bd5f7')}
    ${path('M16 21Q20 28 17 35Q23 33 24 27L26 28Q24 22 16 21Z', '#fffae5', 1.5)}
    ${path('M20 24Q22 27 20 32L23 28Z', '#82cafa')}
    ${jewel(18,18,warm)}
    ${glint(31,6,.83)}`;
}

const sword = `
  ${path('M20 24 24 20 36 32 32 36Z', '#624268', 2)}
  ${path('M25 29 28 24 30 26 27 31ZM29 32 32 27 34 29 31 34Z', '#ffcc59')}
  ${path('M30 35 35 30 38 38Z', gold, 2)}
  ${path('M2 2 14 5 28 19 19 28 5 14Z', fire, 2.3)}
  ${path('M4 4 13 7 26 20 22 22Z', '#fff5db')}
  ${path('M4 4 22 22 19 25 7 13Z', '#ff4a42')}
  ${path('M6 6 16 13 24 21 21 24 13 16Z', '#be113c')}
  ${path('M4 4 17 15 18 18 15 17Z', '#fff')}
  ${path('M10 26 19 23 23 19 26 10 29 15 30 12 31 20 26 27 20 31 12 30 15 29Z', gold, 2)}
  ${path('M13 26 21 25 25 21 26 13 28 21 21 28Z', '#fff7b2')}
  ${jewel(23,23,true)}
  ${glint(19,5,.9)}${glint(6,20,.62)}`;

const tip = `
  ${path('M2 2 23 10 14 14 10 23Z', gold, 2.2)}
  ${path('M4 4 19 10 12 12 10 19Z', ice)}
  ${path('M4 4 19 10 12 12Z', '#fff')}`;
const talk = tip + `
  ${path('M12 22Q12 13 25 13T38 22Q38 32 25 32L17 37 18 31Q12 29 12 22Z', '#5ed0ac', 2.3)}
  <ellipse cx="25" cy="21.5" rx="11.8" ry="7.5" fill="#ffffec"/>
  ${[19,25,31].map(x => `<circle cx="${x}" cy="22" r="1.8" fill="#235459"/>`).join('')}`;
const chest = tip + `
  ${path('M13 35V22Q13 16 18 16H32Q37 16 37 22V35Z', '#a44124', 2)}
  ${path('M14 24V21Q14 17 19 17H31Q36 17 36 21V24Z', '#f5812e')}
  ${path('M16 18H20V34H16ZM30 18H34V34H30Z', gold)}
  ${path('M13 24H37V27H13ZM14 32H36V35H14Z', gold, 1.3)}
  ${jewel(25,26)}
  ${glint(31,12,1.08)}`;

function cursor(art, fallback = 'pointer') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" stroke-linejoin="round">
    <defs>
      <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fffad4"/><stop offset=".45" stop-color="#ffd151"/><stop offset="1" stop-color="#e17b1c"/></linearGradient>
      <linearGradient id="ice" x2="0" y2="1"><stop stop-color="#efffff"/><stop offset=".5" stop-color="#26eaff"/><stop offset="1" stop-color="#1463dc"/></linearGradient>
      <linearGradient id="fire" x2="0" y2="1"><stop stop-color="#fff28a"/><stop offset=".5" stop-color="#ff5241"/><stop offset="1" stop-color="#ad003a"/></linearGradient>
    </defs>${art}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, ${fallback}`;
}

export function installCursors() {
  const style = document.documentElement.style;
  style.setProperty('--cursor-world', cursor(pointer(false), 'default'));
  style.setProperty('--cursor-action', cursor(pointer(true)));
  style.setProperty('--cursor-attack', cursor(sword, 'crosshair'));
  style.setProperty('--cursor-talk', cursor(talk));
  style.setProperty('--cursor-loot', cursor(chest));
}
