// Gemeinsame Konstanten für Server und Client.

export const TICK_MS = 50;          // Server-Simulation 20 Hz
export const SNAP_MS = 100;         // Positions-Snapshots 10 Hz
export const VIEW_RADIUS = 44;      // Sichtweite für Interest-Management
export const PLAYER_SPEED = 6.2;    // Einheiten pro Sekunde
export const MAX_LEVEL = 30;
export const CLASS_LEVEL = 15;      // ab hier Klassenwahl
export const PARTY_MAX = 5;
export const PICKUP_RANGE = 2.4;
export const PARTY_SHARE_RANGE = 40;
export const PARTY_XP_PERCENT = 30; // je zusätzlichem Gruppenmitglied vor dem Teilen
export const INVENTORY_SIZE = 40;
export const HOTBAR_SIZE = 10;
export const GCD = 0.5;             // globale Abklingzeit (s)

export const EQUIP_SLOTS = ['weapon', 'head', 'body', 'feet', 'ring'];
export const SLOT_NAMES = {
  weapon: 'Waffe', head: 'Kopf', body: 'Rüstung', feet: 'Schuhe', ring: 'Ring',
};

export const RARITY = [
  { name: 'Gewöhnlich', color: '#f4f1ea', mul: 1.0, bonus: 0 },
  { name: 'Magisch', color: '#5fb4ff', mul: 1.12, bonus: 1 },
  { name: 'Selten', color: '#c78bff', mul: 1.25, bonus: 2 },
  { name: 'Episch', color: '#ffa53a', mul: 1.42, bonus: 3 },
  { name: 'Legendär', color: '#ffd23a', mul: 1.0, bonus: 0 },
];

export const STAT_NAMES = {
  str: 'Stärke', vit: 'Ausdauer', dex: 'Geschick', int: 'Intelligenz',
  atk: 'Angriff', matk: 'Magie', def: 'Verteidigung', hp: 'Leben', mp: 'Mana',
  crit: 'Krit. %', aspd: 'Tempo %', heal: 'Heilkraft', critdmg: 'Krit-Schaden %',
};

// Zustands-Bits in Snapshots
export const ST_SIT = 1, ST_DEAD = 2, ST_CAST = 4, ST_COMBAT = 8;
