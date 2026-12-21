// Wolkenhain. Alle Maße relativ zum Brunnen, Norden liegt bei negativem Z.
// Pflasterflächen gehören zum Grundriss, damit Schritte und Vegetation dazu passen.
export const STREETS = [
  [-5.4, -31, 5.4, 25],        // Nordtor – Kristall – Südmarkt
  [-24, -10.8, 24, 1.8],       // Schmiedehof und Schneidergasse
  [-21, 1, 16.9, 12.6],        // Wirtsgarten und Markt
  [-12, 12, 12, 16],
  [-18, -17, -11, -9], [11, -17, 18, -9],
  [-13, -25, 13, -22],
  [-23, 8, -17, 14],
];
export const PADDOCK = { left: 17, right: 27, back: 3, front: 12 };
export const NORTH_GATE = -30.5;

export function onStreet(x, z) {
  return STREETS.some(([l, n, r, s]) => x >= l && x <= r && z >= n && z <= s);
}

export function buildTown(map, center) {
  const X = center.x, Z = center.z;
  const red = '#b64f42', clay = '#cf694b', teal = '#367e87', blue = '#435e84';
  const walls = ['#ffe6b7', '#fff0d6', '#f4bd99', '#f7d28e', '#fce4c9'];
  const houses = map.houses = [];
  function house(x, z, w, d, floors, roof, rot = 0, shop = '', awning = null, tower = false) {
    const v = houses.length;
    const h = { t: 'house', x: X + x, z: Z + z, w, d, floors, rot, v, shop,
      wall: walls[v % walls.length], roof, tower, balcony: !shop || floors > 2, vines: v % 3 !== 2, awning };
    houses.push(h);
    map.decor.push(h);
    map.blockRect(h.x, h.z, w, d, rot);
    // Öfen und Auslagen stehen vor der Fassade.
    if (shop && shop !== 'stable') map.blockRect(h.x, h.z + d / 2 + .6, w, 1.07, 0);
    return h;
  }
  function prop(t, x, z, block, rot = 0, v = 0, s = 1) {
    map.decor.push({ t, x: X + x, z: Z + z, rot, v, s });
    if (block) map.block(X + x, Z + z, block);
  }
  map.bunting = [];
  const line = (a, b) => map.bunting.push([a.x, a.z, b.x, b.z]);
  const E = Math.PI / 2;
  // Die höheren Giebel stehen im Norden, die niedrige Marktzeile im Vordergrund.
  const west = house(-8.6, -12, 6.7, 5.6, 2, red, 0, 'bakery', '#e39936');
  const east = house(8.6, -12, 6.7, 5.6, 2, clay, 0, 'fashion', '#df5c87');
  line(west, east);
  house(-16, -14.6, 7.3, 5.8, 2, blue, 0, 'smith');
  house(16, -14.6, 7.3, 5.8, 2, red, 0, 'tailor', '#e04d62');
  const avenue = [];
  for (const s of [-1, 1]) {
    const lane = house(s * 8.6, -19.2, 7.7, 6.6, 3, s < 0 ? clay : teal, -s * E);
    const corner = house(s * 22.8, -14.6, 5.5, 5.8, 2, clay, 0, '', null, true);
    const home = house(s * 17.8, -22.5, 7.2, 4.8, 2, red);
    line(lane, home);
    line(home, corner);
    avenue.push(lane);
    house(s * 7.6, 16.3, 6.6, 5.5, 1, clay, -s * E, '', s < 0 ? '#3d92a8' : '#dc694e');
    house(s * 14.5, 16.3, 6.4, 5.5, 1, red, Math.PI);
    house(s * 7.6, 22.3, 5.1, 5.5, 2, s < 0 ? teal : red, -s * E);
    prop('flowerbed', s * 8.4, .5, 1.25, 0, 0, 1.08);
    prop('bench', s * 7.2, 2.45, .68, -s * .56, 0, 1.28);
    prop('lamp', s * 4.3, -9.5, .38);
    prop('lamp', s * 4.3, -20.5, .38);
    prop('lamp', s * 5.5, 7.5, .38);
    prop('lamp', s * 4.5, 19.5, .38);
    prop('stall', s * 12.2, 7.3, 1.16, 0, s < 0 ? 1 : 0, 1.18);
    prop('stall', s * 15.5, 7.3, 1.16, 0, s < 0 ? 0 : 1, 1.18);
    prop('pot', s * 11.6, -7.9, .4);
    prop('pot', s * 4.9, 13.4, .4);
    prop('pot', s * 9.5, 6.5, .49, .6, 1, 1.3);
    prop('pot', s * 5, -15.9, .51, .5, 0, 1.3);
    prop('pot', s * 3.9, -26.9, .54, 0, 1, 1.42);
    prop('blossom', s * 14.5, 22, .82, 0, 0, .88);
    prop('tree', s * 24, -22, .9, .35, 1);
    // Mauerflügel und Türme des Nordtors. Die Feldwege bleiben offen.
    map.blockRect(X + s * 10, Z + NORTH_GATE, 14, 1.6, 0);
    map.blockRect(X + s * 4.2, Z + NORTH_GATE, 2.6, 3, 0);
    map.block(X + s * 17, Z + NORTH_GATE, 1.45);
  }
  line(...avenue);
  house(-18, .4, 8.4, 4.5, 1, red, 0, 'inn', '#338c87');
  house(-24.4, 6.4, 7.8, 4.8, 2, clay, E);
  house(24, .6, 7, 4.1, 1, blue, 0, 'stable');
  prop('anvil', -14, -9.9, .65, .25, 0, 1.22);
  prop('barrel', -19.2, -10.4, .65);
  prop('crate', -20.6, -10.2, .65);
  prop('barrel', -21, 3.5, .65);
  prop('crate', 20, 1.5, .66);
  prop('windmill', -30, 32, 3.2);
  prop('fountain', 0, 0, 3.2);
  const { left, right, back, front } = PADDOCK;
  map.blockRect(X + (left + right) / 2, Z + (back + front) / 2, right - left, front - back, 0);
  for (const x of [-19.5, -15.5]) map.block(X + x, Z + 5.5, 1.22);
}
