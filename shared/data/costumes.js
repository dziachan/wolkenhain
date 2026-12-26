// Nur für das Aussehen. Die Ausrüstungsplätze bleiben unter dem Kostüm aktiv.
export const COSTUME_SLOTS = ['head', 'body', 'feet'];
export const COSTUME_LABELS = { head: 'Mütze', body: 'Rüstung', feet: 'Schuhe' };

function outfit(name, price, cut, c, c2, hat, shoes, head, body, feet) {
  const part = Math.round(price * .3);
  return { name, price, names: { head, body, feet },
    prices: { head: part, body: price - 2 * part, feet: part },
    look: {
      body: { s: 'jacket', cut, c, c2 },
      head: { h: cut, c: hat, c2 },
      feet: { cut, c: shoes, c2 },
    },
  };
}

export const COSTUMES = {
  countess: outfit('Vampirgräfin', 1200, 'countess', '#831932', '#45152a', '#641528', '#70152c',
    'Hornkapuze', 'Flügelkleid', 'Rubinstiefel'),
  count: outfit('Vampirgraf', 1200, 'count', '#302936', '#b41b33', '#292330', '#30232e',
    'Zylinder', 'Vampirfrack', 'Grafenstiefel'),
  shinobi: outfit('Shinobi', 900, 'shinobi', '#aaa2b5', '#393454', '#464166', '#635042',
    'Nackenband', 'Wickeljacke mit Seilgürtel', 'Shinobi-Sandalen'),
  street: outfit('Streetwear', 0, 'street', '#20253e', '#53e6dc', '#222741', '#26304c',
    'Streetwear-Cap', 'Streetwear-Hoodie', 'Streetwear-Sneaker'),
  elf: outfit('Weihnachtself', 450, 'elf', '#24765a', '#ffe8bc', '#db234b', '#a81f41',
    'Elfenmütze', 'Elfenjacke', 'Elfenschuhe'),
  panda: outfit('Panda-Pyjama', 750, 'panda', '#fff1db', '#302941', '#fff1db', '#302941',
    'Pandamaske', 'Panda-Pyjama', 'Pandapfoten'),
  festival: outfit('Kirschblütenfest', 1200, 'festival', '#cd375c', '#ffc674', '#e12a55', '#782845',
    'Blütenkamm', 'Kirschblütenhemd', 'Festschuhe'),
  hiphop: outfit('Hip-Hop', 900, 'hiphop', '#202733', '#f4b437', '#181f25', '#353c46',
    'Hip-Hop-Cap', 'Hip-Hop-Shirt', 'Hip-Hop-Sneaker'),
  snowboard: outfit('Snowboard', 1050, 'snowboard', '#c51e36', '#f2f6ff', '#bf1735', '#282839',
    'Mütze mit Skibrille', 'Snowboardjacke', 'Snowboardboots'),
};

// Alte Spielstände besaßen ganze Sets und hatten höchstens ein Set angelegt.
export function wardrobe(owned, worn) {
  const costumes = {}, costume = {};
  for (const slot of COSTUME_SLOTS) {
    const ids = Array.isArray(owned) ? owned : owned?.[slot];
    const id = typeof worn === 'string' ? worn : worn?.[slot];
    costumes[slot] = Array.isArray(ids)
      ? [...new Set(ids.filter(key => typeof key === 'string' && Object.hasOwn(COSTUMES, key)))] : [];
    costume[slot] = costumes[slot].includes(id) ? id : null;
  }
  return { costumes, costume };
}

// Ohne Platzangabe gilt eine Aktion für das ganze Set. Bereits gekaufte Teile sind bezahlt.
export function costumePrice(owned, id, slot) {
  const slots = slot ? [slot] : COSTUME_SLOTS;
  return slots.reduce((sum, s) => sum + (owned[s].includes(id) ? 0 : COSTUMES[id].prices[s]), 0);
}
