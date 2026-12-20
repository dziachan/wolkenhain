// Verbindung zum Spielserver: WebSocket zum Node-Server, oder der lokale Einzelspieler-Kern im Browser.
// Lokal wird gespielt auf GitHub Pages (*.github.io), bei file:// oder mit ?lokal in der Adresse.
// Nur auf anderen statischen Hosts ist ein Wechsel zum lokalen Modus zulässig.
// Öffentlicher Spielserver (Railway) für das Mehrspieler-Spiel
export const ONLINE_URL = 'https://wolkenhain-production.up.railway.app/client/';
export let LOCAL = /\.github\.io$/.test(location.hostname) || location.protocol === 'file:' || /[?&]lokal\b/.test(location.search);

export class Net {
  constructor() {
    this.handlers = new Map();
    this.queue = [];
    this.open = false;
    this.held = null;   // Puffer, solange der Spielcode noch lädt
  }
  hold() { this.held = this.held || []; }
  release() { const q = this.held || []; this.held = null; for (const m of q) this.emit(m); }
  async connectLocal() {
    const { connectLocal } = await import('./local.js');
    this.ws = connectLocal((data) => this.receive(data));
    this.open = true;
    for (const q of this.queue) this.ws.send(q);
    this.queue = [];
  }
  receive(data) {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (this.held && m.t !== 'closed') this.held.push(m);
    else this.emit(m);
  }
  connect() {
    if (LOCAL) return this.connectLocal();
    // Beim Online-Spiel nie versehentlich das Passwort eines Browser-Spielstands prüfen.
    if (location.origin === new URL(ONLINE_URL).origin) return this.connectWs();
    return this.connectWs().catch(() => { LOCAL = true; return this.connectLocal(); });
  }
  connectWs() {
    return new Promise((res, rej) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      this.ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws.onopen = () => { this.open = true; for (const q of this.queue) this.ws.send(q); this.queue = []; res(); };
      this.ws.onerror = (e) => rej(e);
      this.ws.onclose = () => { const was = this.open; this.open = false; if (was) this.emit({ t: 'closed' }); else rej(new Error('keine Verbindung')); };
      this.ws.onmessage = (ev) => this.receive(ev.data);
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
