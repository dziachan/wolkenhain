// Reittiere: ab Stufe 10 bei Stallmeisterin Hanni. Das erste ist geschenkt, weitere kosten Gold.
export const MOUNT_LEVEL = 10;
export const MOUNT_SPEED = 1.65;     // Tempo-Faktor beim Reiten
export const MOUNT_PRICE = 4000;     // jedes weitere Reittier

// Die Schlüssel bleiben für bestehende Online- und Einzelspieler-Spielstände erhalten.
export const MOUNTS = {
  schaf: { model: 'lamm', name: 'Wolkenlamm', icon: '🐑', desc: 'Mit weichem Lockenfell und wippenden Schlappohren.' },
  fuchs: { model: 'wolf', name: 'Runenwolf', icon: '🐺', desc: 'Mondhelle Runen leuchten in seinem silbergrauen Fell.' },
  hase: { model: 'drache', name: 'Frostdrache', icon: '🐉', desc: 'Mit Eiskrone und schimmernden Schwingen galoppiert er über die Weiten von Wolkenhain.' },
};
