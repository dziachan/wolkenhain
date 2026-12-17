// Globaler Serverzustand.
export const G = {
  instances: new Map(),
  players: new Map(),   // id -> Player
  byName: new Map(),    // lowercase name -> Player
  parties: new Map(),   // id -> Party
  overworld: null,
  dev: typeof process !== 'undefined' && process.env?.DEV === '1',
  now: Date.now(),
};

export function sendAll(msg) {
  const s = JSON.stringify(msg);
  for (const p of G.players.values()) if (p.sock.readyState === 1) p.sock.send(s);
}

export function sysMsg(p, text, kind = 'sys') {
  p.send({ t: 'chat', ch: kind, msg: text });
}

export function notice(p, text, kind = 'info') {
  p.send({ t: 'note', msg: text, kind });
}
