// Reittiere: ab Stufe 10 bei Stallmeisterin Hanni. Das erste ist geschenkt, weitere kosten Gold.
export const MOUNT_LEVEL = 10;
export const MOUNT_SPEED = 1.65;     // Tempo-Faktor beim Reiten
export const MOUNT_PRICE = 4000;     // jedes weitere Reittier

// Die Schlüssel bleiben für bestehende Online- und Einzelspieler-Spielstände erhalten.
export const MOUNTS = {
  schaf: { model: 'lamm', name: 'Wolkenlamm', icon: '🐑', desc: 'Weiche Locken, wippende Ohren und immer gut gelaunt.' },
  fuchs: { model: 'wolf', name: 'Geisterwolf', icon: '🐺', desc: 'Schneeweißes Fell mit blutroten Zeichen. Schnell, stolz und treu.' },
  hase: { model: 'hase', name: 'Flauschhase', icon: '🐇', desc: 'Riesige Ohren, flauschiger Stummelschwanz und kräftige Sprünge.' },
};
