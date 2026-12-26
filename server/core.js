// Spielkern ohne Node-Abhängigkeiten: Login, Charaktererstellung, Nachrichten, Spielschleife.
// Läuft im Node-Server (server/index.js) und im Browser-Einzelspieler (client/local.js).
// "store" liefert loadAccount, saveAccount, createAccount, checkPass und ownerOf (Name einer Figur -> Kontoname).
// Ein "sock" braucht nur readyState (1 = offen) und send(string).
import { G, sendAll } from './game.js';
import * as trade from './trade.js';
import * as friends from './friends.js';
import * as board from './board.js';
import { whaleTick } from './sky.js';
import { Instance } from './instance.js';
import { Player } from './entities.js';
import { applyLevelUps } from './combat.js';
import { handle, meData } from './handlers.js';
import { sendParty, leave as leaveParty } from './party.js';
import { validName, newChar, sanitizeLook, LOOK_OPTIONS } from './account.js';
import { MAX_CHARS, allChars, findChar, onlineOf, activate, removeChar, charList } from './chars.js';
import { startProlog } from './prolog.js';
import { TICK_MS, SNAP_MS } from '../shared/constants.js';
import { RESPAWN } from '../shared/maps.js';

export function createCore(store, { log = console.log } = {}) {
  board.init(store.loadBoard?.(), store.saveBoard ? (d) => store.saveBoard(d) : null);
  G.overworld = G.overworld || new Instance('welt');

  function saveChar(p) {
    const c = p.acc.char;   // unter geborgter Kraft (Prolog) ist p.c nur eine Kopie
    if (p.inst?.map.sky) { c.x = RESPAWN.x; c.z = RESPAWN.z; }
    else if (p.inst && !p.inst.dungeon) { c.x = p.x; c.z = p.z; }
    else if (p.inst?.dungeon) { const e = p.inst.map.def.entrance; c.x = e.x; c.z = e.z; }
    c.map = 'welt';
    c.hp = p.ghost ? null : p.dead ? Math.round(p.s.maxHp * 0.5) : Math.round(p.hp);
    c.mp = p.ghost ? null : Math.round(p.mp);
    try { store.saveAccount(p.acc); } catch (e) { console.error('Speichern fehlgeschlagen', p.name, e); }
    if (!p.ghost) board.update(p);
  }

  function enterWorld(sock, acc) {
    // Welt wurde vergrößert (Version 2): alte Positionen passen nicht mehr -> einmalig in die Stadt setzen
    const ch = acc.char;
    if (ch && ch.wv !== 2) { ch.map = 'welt'; ch.x = RESPAWN.x + (Math.random() - 0.5) * 4; ch.z = RESPAWN.z + 2; ch.wv = 2; }
    const wasArmed = !!ch.equip.weapon;
    const p = new Player(sock, acc);
    sock.player = p;
    G.players.set(p.id, p);
    G.byName.set(p.name.toLowerCase(), p);
    sock.send(JSON.stringify({ t: 'ready', dev: G.dev }));
    if (p.c.prolog !== undefined) startProlog(p, Instance);
    else G.overworld.addPlayer(p, p.c.x, p.c.z);
    applyLevelUps(p);
    p.send({ t: 'chat', ch: 'sys', msg: `Willkommen in Wolkenhain, ${p.name}! Klick: laufen & anvisieren · Doppelklick oder Rechtsklick: angreifen · Mausrad: Zoom · /hilfe` });
    // Nach dem Online-Neustart gehört ein wiederverwendeter Name einem neuen Konto.
    const restored = store.applyRestore?.(p);
    if (restored) { p.send({ t: 'chat', ch: 'sys', msg: '🎁 ' + restored }); p.dirtyMe = true; }
    if (store.PERSISTENT === false) p.send({ t: 'chat', ch: 'sys', msg: '⚠ Achtung: Der Server hat noch keinen dauerhaften Speicher. Fortschritt geht beim nächsten Update verloren!' });
    sendAll({ t: 'chat', ch: 'world', from: '☁', msg: `${p.name} hat Wolkenhain betreten.` });
    if (p.pathGone) p.send({ t: 'note', kind: 'class', msg: 'Deinen alten Weg gibt es nicht mehr. Du hast alle Punkte zurück und darfst gratis neu wählen (K): Bärenhüter und Totenbeschwörer warten!' });
    if (p.c.returnWeapons?.length) p.send({ t: 'note', kind: 'warn', msg: 'Klassenfremde Waffe abgelegt. Schaffe Platz im Inventar, um sie zurückzuerhalten.' });
    else if (wasArmed && !p.c.equip.weapon) p.send({ t: 'note', kind: 'info', msg: 'Deine bisherige Waffe ist für eine andere Klasse. Du findest sie im Inventar.' });
    friends.onLogin(p);
    log(`[+] ${p.name} (Stufe ${p.c.level}) — ${G.players.size} online`);
  }

  function logout(p) {
    if (!G.players.has(p.id)) return;
    trade.cancel(p, `${p.name} ist offline gegangen – Handel abgebrochen.`);
    if (p.party) leaveParty(p);
    saveChar(p);
    if (p.inst) p.inst.removePlayer(p);
    G.players.delete(p.id);
    G.byName.delete(p.name.toLowerCase());
    friends.onLogout(p);
    sendAll({ t: 'chat', ch: 'world', from: '☁', msg: `${p.name} hat Wolkenhain verlassen.` });
    log(`[-] ${p.name} — ${G.players.size} online`);
  }

  // ---------------------------------------------------------------- Anmelden und Charakterauswahl
  // Zu welchem Konto gehört dieser Name? (Kontoname oder Name einer Figur)
  const ownerOf = (name) => store.ownerOf?.(name) || store.loadAccount(name)?.name || null;
  const loadByName = (name) => store.loadAccount(name) || (store.ownerOf?.(name) ? store.loadAccount(store.ownerOf(name)) : null);

  // Einmal gültige Fahrkarte für den Charakterwechsel: Der Client lädt neu, ohne das Passwort zu wiederholen.
  const memTickets = new Map();
  const tickets = store.tickets || memTickets;
  function newTicket(acc) {
    const now = Date.now();
    for (const [k, v] of memTickets) if (v.until < now) memTickets.delete(k);
    const id = [...crypto.getRandomValues(new Uint8Array(24))].map((v) => v.toString(16).padStart(2, '0')).join('');
    tickets.set(id, { name: acc.name, until: now + 120000 });
    return id;
  }
  function useTicket(id) {
    const v = tickets.get(id);
    tickets.delete(id);
    return v && v.until > Date.now() ? store.loadAccount(v.name) : null;
  }

  function sendChars(sock) {
    sock.send(JSON.stringify({ t: 'chars', list: charList(sock.acc), max: MAX_CHARS, opts: LOOK_OPTIONS }));
  }

  function handleAuth(sock, m) {
    const err = (msg) => sock.send(JSON.stringify({ t: 'autherr', msg }));
    const charErr = (msg) => sock.send(JSON.stringify({ t: 'charerr', msg }));
    if (m.t === 'auth') {
      sock.acc = null;
      let saved, name = '', pass = '';
      if (m.ticket) {
        saved = useTicket(String(m.ticket));
        if (!saved) return err('Bitte melde dich neu an.');
      } else {
        name = String(m.name || '').trim();
        pass = String(m.pass || '');
        if (!validName(name)) return err('Name: 3–14 Zeichen, Buchstaben/Zahlen, beginnt mit einem Buchstaben.');
        if (pass.length < 3) return err('Passwort: mindestens 3 Zeichen.');
        saved = loadByName(name);
        if (saved && !store.checkPass(saved, pass)) return err('Falsches Passwort.');
      }
      const on = saved && onlineOf(saved);
      if (on) return err(`Dieses Konto spielt gerade mit ${on.name}.`);
      // Erst die fertige Figur belegt den Namen. Ein verlassener Editor legt kein Konto an.
      const acc = saved || store.createAccount(name, pass);
      sock.acc = acc;
      sock.newAccount = !saved;
      if (!saved || (!acc.char && !m.sel)) return sock.send(JSON.stringify({ t: 'needchar', name: acc.name, opts: LOOK_OPTIONS }));
      if (m.sel) return sendChars(sock);
      // Ohne Auswahl (Testprogramme): die genannte oder die zuletzt gespielte Figur
      const named = findChar(acc, name);
      if (named) activate(acc, named);
      return enterWorld(sock, acc);
    }
    if (!sock.acc) return;
    if (!sock.newAccount) {
      // Frisch laden: Seit der Auswahl kann das Konto in einem anderen Fenster gespielt haben.
      const now = store.loadAccount(sock.acc.name);
      if (!now) { sock.acc = null; return err('Bitte melde dich neu an.'); }
      sock.acc = now;
      const on = onlineOf(now);
      if (on) return charErr(`Dieses Konto spielt gerade mit ${on.name}.`);
    }
    const acc = sock.acc;
    if (m.t === 'chars' && !sock.newAccount) return sendChars(sock);
    if (m.t === 'appearance' && !sock.newAccount) {
      const c = findChar(acc, m.name);
      if (!c || !m.look || typeof m.look !== 'object') return charErr('Aussehen konnte nicht gespeichert werden.');
      c.look = sanitizeLook({ ...c.look, ...m.look });
      store.saveAccount(acc);
      return sendChars(sock);
    }
    if (m.t === 'play') {
      const c = findChar(acc, m.name);
      if (!c) return charErr('Diesen Charakter gibt es nicht mehr.');
      activate(acc, c);
      return enterWorld(sock, acc);
    }
    if (m.t === 'delchar') {
      const c = findChar(acc, m.name);
      if (!c) return charErr('Diesen Charakter gibt es nicht mehr.');
      if (String(m.confirm || '').trim().toLowerCase() !== c.name.toLowerCase()) return charErr('Der Name stimmt nicht überein.');
      removeChar(acc, c);
      store.saveAccount(acc);
      board.remove(c.name);
      return sendChars(sock);
    }
    if (m.t === 'create') {
      // Zwei Spieler können denselben freien Namen gleichzeitig im Editor haben.
      if (sock.newAccount && ownerOf(acc.name)) {
        sock.acc = null;
        return err('Dieser Name wurde inzwischen vergeben. Bitte wähle einen anderen.');
      }
      if (allChars(acc).length >= MAX_CHARS) return charErr(`Mehr als ${MAX_CHARS} Charaktere passen nicht auf ein Konto.`);
      const name = String(m.name ?? acc.name).trim();
      if (!validName(name)) return charErr('Name: 3–14 Zeichen, Buchstaben/Zahlen, beginnt mit einem Buchstaben.');
      const owner = ownerOf(name);
      if (findChar(acc, name) || (owner && owner.toLowerCase() !== acc.name.toLowerCase())) return charErr('Dieser Name ist schon vergeben.');
      const c = newChar(name, sanitizeLook(m.look));
      c.born = Date.now();
      if (m.prolog) c.prolog = 0;   // der Client schickt neue Figuren zuerst in die Sturmnacht
      activate(acc, c);
      store.saveAccount(acc);
      sock.newAccount = false;
      return enterWorld(sock, acc);
    }
  }

  // Zurück zur Auswahl: abmelden, speichern und eine Fahrkarte mitgeben
  function toChars(sock) {
    const acc = sock.player.acc;
    logout(sock.player);
    sock.player = null;
    sock.acc = null;
    sock.send(JSON.stringify({ t: 'ticket', id: newTicket(acc) }));
  }

  // Eine eingehende Nachricht (JSON-Text) von einem Socket verarbeiten.
  function message(sock, data) {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    G.now = Date.now();
    try {
      if (sock.player && m.t === 'tochars') toChars(sock);
      else if (sock.player) handle(sock.player, m);
      else handleAuth(sock, m);
    } catch (e) {
      console.error('Fehler bei Nachricht', m.t, e);
    }
  }

  function close(sock) { if (sock.player) logout(sock.player); }

  G.save = saveChar;   // z. B. direkt nach einem Handel speichern
  function saveAll() { for (const p of G.players.values()) saveChar(p); board.flush(); }

  let last = Date.now(), lastSnap = 0, lastParty = 0, lastSave = Date.now();
  function tick() {
    const now = Date.now();
    G.now = now;
    const dt = Math.min(0.2, (now - last) / 1000);
    last = now;
    whaleTick(now,Instance);
    for (const inst of G.instances.values()) {
      try { inst.update(now, dt); } catch (e) { console.error('Instanz-Fehler', e); }
    }
    for (const p of G.players.values()) if (p.moving && now - p.lastMove > 350) p.moving = false;
    if (now - lastSnap >= SNAP_MS) {
      lastSnap = now;
      for (const inst of G.instances.values()) if (inst.players.size) inst.snapshot(now);
      for (const p of G.players.values()) if (p.dirtyMe) {
        p.returnWeapons();
        p.dirtyMe = false;
        p.send(meData(p));
      }
    }
    if (now - lastParty >= 1000) {
      lastParty = now;
      for (const party of G.parties.values()) sendParty(party);
      if (now % 5000 < 1000) friends.tick();
      // leere Dungeon-Instanzen nach 5 Minuten schließen
      for (const inst of G.instances.values()) {
        if (inst.dungeon && inst.players.size === 0 && inst.dungeon.emptySince && now - inst.dungeon.emptySince > 5 * 60 * 1000) G.instances.delete(inst.id);
      }
    }
    if (now - lastSave > 60000) {
      lastSave = now;
      saveAll();
    }
  }

  return { message, close, tick, saveAll, start: () => setInterval(tick, TICK_MS) };
}
