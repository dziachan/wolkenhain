// Vollständig isoliert. Zwei Testkonten, keine Verbindung nach außen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { createCore } from '../server/core.js';
import { G } from '../server/game.js';
import { newChar } from '../server/account.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wh-players-'));
process.env.WORLD_DIR = root;
process.env.WH_NEW_WORLD = '1';
const store = await import('../server/store.js');
const core = createCore(store,{ log() {} });
const connect = () => {
  const events = [];
  const sock = { readyState: 1, send: text => events.push(JSON.parse(text)) };
  const send = msg => core.message(sock, JSON.stringify(msg));
  const done = async msg => {
    send(msg);
    for (let i=0; sock.busy && i<300; i++) await sleep(10);
    assert(!sock.busy);
    return events.at(-1);
  };
  return { send, done, events, sock, close: () => core.close(sock) };
};
try {
  const old = randomUUID(), next = randomUUID();
  for (const [name, alt] of [['Sonne','Sonnenrot'],['Mond','Mondlicht']]) {
    const acc = await store.createAccountAsync(name,old);
    acc.char = newChar(name,{}); acc.alts = [newChar(alt,{})]; store.saveAccount(acc);
  }
  const a = connect(), b = connect(), view = connect();
  const login = (name, pass = old) => ({t:'auth',name,pass,sel:1});
  assert.equal((await a.done(login('Sonne'))).t,'chars');
  await view.done(login('Sonne'));
  assert((await a.done({t:'password',current:old,next})).ok);
  assert.equal((await view.done({t:'chars'})).t,'autherr');
  assert.equal((await a.done(login('Sonne',next))).t,'chars');
  await b.done(login('Mond'));
  a.send({t:'play',name:'Sonne'}); b.send({t:'play',name:'Mond'});
  const x = a.sock.player, y = b.sock.player;
  x.x = y.x; x.z = y.z;
  const gold = () => [x.c.gold,y.c.gold];
  const initial = gold();
  a.send({t:'trade',a:'req',name:y.name});
  b.send({t:'trade',a:'accept',fid:x.id});
  a.send({t:'trade',a:'gold',n:10});
  const rev = a.events.at(-1).revision;
  b.send({t:'trade',a:'gold',n:5});
  const changed = b.events.at(-1).revision;
  assert.notEqual(changed,rev);
  b.send({t:'trade',a:'ok',revision:changed});
  a.send({t:'trade',a:'ok',revision:rev});
  assert.deepEqual(gold(),initial);
  a.send({t:'trade',a:'ok',revision:changed});
  assert.deepEqual(gold(),[initial[0]-5,initial[1]+5]);
  b.send({t:'friend',a:'add',name:x.name});
  const fid = a.events.at(-1).fid;
  a.send({t:'safety',a:'block',name:y.name});
  assert.deepEqual(a.events.at(-1).names,['Mond']);
  a.send({t:'friend',a:'accept',fid});
  assert(!x.c.friends.includes(y.name));
  const start = a.events.length;
  for (const msg of ['Hallo','/w Sonne Hallo','/r Hallo']) b.send({t:'chat',msg});
  b.send({t:'party',a:'invite',name:x.name});
  b.send({t:'trade',a:'req',name:x.name});
  assert.equal(a.events.length,start);
  a.send({t:'safety',a:'report',name:y.name,reason:'Testmeldung'});
  const log = path.join(root,'meldungen',new Date().toISOString().slice(0,7)+'.jsonl');
  assert.equal(JSON.parse(fs.readFileSync(log,'utf8')).target,y.name);
  a.close(); b.close();
  const c = connect(),d = connect();
  await c.done(login('Sonnenrot',next)); await d.done(login('Mondlicht'));
  c.send({t:'play',name:'Sonnenrot'}); d.send({t:'play',name:'Mondlicht'});
  const before = c.events.length;
  d.send({t:'chat',msg:'/r Test'});
  assert.equal(c.events.length,before);
  c.send({t:'safety',a:'release',name:'Mond'});
  d.send({t:'chat',msg:'/r Test'});
  assert.equal(c.events.at(-1).msg,'Test');
  c.close(); d.close();
  console.log('Passwortwechsel, Sitzungen, Handelsbestätigung, Blockieren, Melden, Charakterwechsel und Freigabe bestanden.');
} finally { fs.rmSync(root,{recursive:true,force:true}); }
