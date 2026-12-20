// Nur für das Aussehen. Die Ausrüstungsplätze bleiben unter dem Kostüm aktiv.
function outfit(name, price, cut, c, c2, hat, shoes) {
  return { name, price, look: {
    body: { s: 'jacket', cut, c, c2 },
    head: { h: cut, c: hat, c2 },
    feet: { cut, c: shoes, c2 },
  } };
}

export const COSTUMES = {
  street: outfit('Streetwear', 0, 'street', '#20253e', '#53e6dc', '#222741', '#26304c'),
  elf: outfit('Weihnachtself', 450, 'elf', '#24765a', '#ffe8bc', '#db234b', '#a81f41'),
  panda: outfit('Panda-Pyjama', 750, 'panda', '#fff1db', '#302941', '#fff1db', '#302941'),
  festival: outfit('Kirschblütenfest', 1200, 'festival', '#cd375c', '#ffc674', '#e12a55', '#782845'),
};
