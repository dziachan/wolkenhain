// Klassen. Jeder beginnt als Vagabund und wählt ab Stufe 15 eine Klasse.

// auto: Zauberklassen leben von ihren Fertigkeiten. Ihre normalen Treffer haben nur diesen Anteil der Kraft und treffen nie kritisch.
// Angriffstempo beschleunigt bei ihnen dafür Zauberzeit und Abklingzeit (cdMul in shared/formulas.js).
const CASTER_AUTO = 0.3;
export const CLASSES = {
  vagabund: {
    name: 'Vagabund', role: 'Abenteurer', icon: '🎒',
    hpMul: 1.0, mpMul: 1.0, threatMul: 1.0, color: '#c9a46a',
    desc: 'Ein junger Abenteurer ohne festen Weg. Ab Stufe 15 wählst du deine Klasse.',
  },
  krieger: {
    name: 'Krieger', role: 'Verteidiger oder Großschwert-Kämpfer', icon: '🛡️',
    hpMul: 1.38, mpMul: 0.85, threatMul: 1.9, color: '#e0605a',
    starter: ['ritterschwert', 'kettenhemd', 'zweihaender'],
    desc: 'Steht vorn und hält aus – oder teilt mit Schwert und Großschwert gewaltige Hiebe aus.',
  },
  magier: {
    name: 'Magier', role: 'Zauber-Schaden', icon: '🔥', auto: CASTER_AUTO,
    hpMul: 0.9, mpMul: 1.55, threatMul: 1.0, spellCrit: 1, intCrit: 0.4, color: '#6c7cff',   // spellCrit: Zauber treffen so oft kritisch wie Waffen (sonst 0,85); intCrit: % Krit-Schaden je Punkt Intelligenz
    starter: ['lehrlingsstab', 'lehrlingsrobe'],
    desc: 'Beherrscht ein Element ganz: Feuer, Frost oder Blitz. Viel Schaden aus der Ferne, aber zerbrechlich. Intelligenz macht auch kritische Treffer stärker.',
  },
  waldlaeufer: {
    name: 'Waldläufer', role: 'Fernkampf-Schaden', icon: '🏹',
    hpMul: 1.02, mpMul: 1.0, threatMul: 1.0, color: '#5fbf5a',
    starter: ['jagdbogen', 'jaegerweste'],
    desc: 'Flinker Bogenschütze: ein perfekter Schuss, schleichendes Gift oder ein Himmel voller Pfeile.',
  },
  priester: {
    name: 'Priester', role: 'Heiler', icon: '✨', auto: CASTER_AUTO,
    hpMul: 1.06, mpMul: 1.55, threatMul: 1.0, color: '#ffd45a',
    starter: ['gebetszepter', 'novizenornat'],
    desc: 'Heilt und segnet die Gruppe und holt gefallene Freunde zurück. Ohne Priester kein Boss!',
  },

  faust: {
    name: 'Faustkämpfer', role: 'Nahkampf-Schaden', icon: '👊',
    hpMul: 1.18, mpMul: 0.9, threatMul: 1.1, color: '#ff8a3a',
    starter: ['eisenfaeuste', 'kampfanzug'],
    desc: 'Kämpft mit Schlagringen an beiden Fäusten: blitzschnelle Schlagserien, Aufwärtshaken und Bebenfäuste.',
  },
};

export const CLASS_ORDER = ['krieger', 'faust', 'magier', 'waldlaeufer', 'priester'];
