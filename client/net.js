// WebSocket-Verbindung zum Spielserver.
export class Net {
  constructor() {
    this.handlers = new Map();
    this.queue = [];
    this.open = false;
    this.held = null;   // Puffer, solange der Spielcode noch lädt
  }
  hold() { this.held = this.held || []; }
  release() { const q = this.held || []; this.held = null; for (const m of q) this.emit(m); }
  connect() {
    return new Promise((res, rej) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      this.ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws.onopen = () => { this.open = true; for (const q of this.queue) this.ws.send(q); this.queue = []; res(); };
      this.ws.onerror = (e) => rej(e);
      this.ws.onclose = () => { this.open = false; this.emit({ t: 'closed' }); };
      this.ws.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch { return; }
        if (this.held && m.t !== 'closed') this.held.push(m);
        else this.emit(m);
      };
    });
  }
  on(t, fn) {
    if (!this.handlers.has(t)) this.handlers.set(t, []);
    this.handlers.get(t).push(fn);
  }
  emit(m) {
    for (const fn of this.handlers.get(m.t) || []) fn(m);
    for (const fn of this.handlers.get('*') || []) fn(m);
  }
  send(o) {
    const s = JSON.stringify(o);
    if (this.open) this.ws.send(s);
    else this.queue.push(s);
  }
}
