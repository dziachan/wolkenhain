// Klassen. Jeder beginnt als Vagabund und wählt ab Stufe 15 eine Klasse.

export const CLASSES = {
  vagabund: {
    name: 'Vagabund', role: 'Abenteurer', icon: '🎒',
    hpMul: 1.0, mpMul: 1.0, threatMul: 1.0, color: '#c9a46a',
    desc: 'Ein junger Abenteurer ohne festen Weg. Ab Stufe 15 wählst du deine Klasse.',
  },
  krieger: {
    name: 'Krieger', role: 'Verteidiger', icon: '🛡️',
    hpMul: 1.38, mpMul: 0.85, threatMul: 1.9, color: '#e0605a',
    starter: ['ritterschwert', 'kettenhemd'],
    desc: 'Steht in der ersten Reihe, zieht die Wut der Gegner auf sich und hält sie fest. Der Tank jeder Gruppe.',
  },
  magier: {
    name: 'Magier', role: 'Zauber-Schaden', icon: '🔥',
    hpMul: 0.9, mpMul: 1.55, threatMul: 1.0, color: '#6c7cff',
    starter: ['lehrlingsstab', 'lehrlingsrobe'],
    desc: 'Schleudert Feuer, Frost und Meteore aus der Ferne. Riesiger Flächenschaden, aber zerbrechlich.',
  },
  waldlaeufer: {
    name: 'Waldläufer', role: 'Fernkampf-Schaden', icon: '🏹',
    hpMul: 1.02, mpMul: 1.0, threatMul: 1.0, color: '#5fbf5a',
    starter: ['jagdbogen', 'jaegerweste'],
    desc: 'Flinker Bogenschütze mit Giftpfeilen und Pfeilhagel. Hoher Einzelschaden auf Distanz.',
  },
  priester: {
    name: 'Priester', role: 'Heiler', icon: '✨',
    hpMul: 1.06, mpMul: 1.55, threatMul: 1.0, color: '#ffd45a',
    starter: ['gebetszepter', 'novizenornat'],
    desc: 'Heilt und segnet die Gruppe und holt gefallene Freunde zurück. Ohne Priester kein Boss!',
  },
};

export const CLASS_ORDER = ['krieger', 'magier', 'waldlaeufer', 'priester'];
