// Figuren in der Welt: Chibi-Sprites (Spieler/NPCs), Monster, Drops, Truhen, Kristall & Portale.
import { Stock } from './soulfx.js';
import { emo } from '../ui/glyphs.js';
import * as THREE from 'three';
import { Companion } from './companion.js';
import { PETS } from '../../shared/data/companions.js';
import { renderChibi, FW, FH } from './chibi.js';
import { makeAvatar, avatarsReady, riderY } from './avatar.js';
import { Mount } from './mount.js';
import { hasSculpt } from './bestiary.js';
import { Mob3D, MOB_VIS } from './mob3d.js';
import { renderMob } from './monsters.js';
import { itemIcon } from './icons.js';
import { blobTexture } from './textures.js';
import { glowSprite } from './world.js';
import { MOBS, CHAMPS } from '../../shared/data/mobs.js';
import { NPCS } from '../../shared/data/npcs.js';
import { AHNEN } from '../../shared/prolog.js';
import { CLASS_ORDER } from '../../shared/data/classes.js';
import { SET_OF, SET_COLOR } from '../../shared/data/sets.js';
import { ITEMS, RARITY_COLORS } from './itemmeta.js';
import { ST_SIT, ST_DEAD, ST_CAST } from '../../shared/constants.js';

export const U = 0.024;               // Welt-Einheiten pro logischem Sprite-Pixel
const FEET = 1 - 120 / 128;           // Fußpunkt im Rahmen (von unten)

const texCache = new WeakMap();
function texFor(canvas) {
  let t = texCache.get(canvas);
  if (!t) {
    t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    texCache.set(canvas, t);
  }
  return t;
}

// Tiefen-Vorschub: Sprites werden nicht vom ansteigenden Boden davor abgeschnitten.
export function biasSprite(mat, bias = 1.6) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', `{
      vec4 biasedPos = projectionMatrix * (mvPosition + vec4(0.0, 0.0, ${bias.toFixed(2)}, 0.0));
      gl_Position.z = biasedPos.z / biasedPos.w * gl_Position.w;
    }
    #include <logdepthbuf_vertex>`);
  };
  mat.customProgramCacheKey = () => 'bias' + bias;
  return mat;
}

let blobTex = null;
export function shadowMesh(r) {
  if (!blobTex) { blobTex = new THREE.CanvasTexture(blobTexture()); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ------------------------------------------------------------------ HTML-Beschriftungen
export class Label {
  constructor(layer, cls) {
    this.el = document.createElement('div');
    this.el.className = 'wl ' + (cls || '');
    layer.appendChild(this.el);
    this.visible = true;
  }
  setHTML(h) { if (h !== this._h) { this._h = h; this.el.innerHTML = emo(h); } }
  show(v) { if (v !== this.visible) { this.visible = v; this.el.style.display = v ? '' : 'none'; } }
  place(x, y) { this.el.style.transform = `translate(${x | 0}px, ${y | 0}px) translate(-50%, -100%)`; }
  remove() { this.el.remove(); }
}

const v3 = new THREE.Vector3();
export function toScreen(camera, x, y, z) {
  v3.set(x, y, z).project(camera);
  if (v3.z > 1) return null;
  return [(v3.x * 0.5 + 0.5) * window.innerWidth, (-v3.y * 0.5 + 0.5) * window.innerHeight];
}

// ------------------------------------------------------------------ Basis-Entität
export class Ent {
  constructor(game, d) {
    this.game = game;
    this.id = d.id;
    this.k = d.k;
    this.x = d.x; this.z = d.z;
    this.rx = d.x; this.rz = d.z; this.ry = 0;
    this.f = d.f || 0;
    this.st = d.st || 0;
    this.hp = d.hp; this.mhp = d.mhp;
    this.moving = false;
    this.buf = [];
    this.group = new THREE.Group();
    game.s3d.scene.add(this.group);
    this.animT = 0;
    this.action = null;   // {anim, until}
    this.hurtUntil = 0;
    this.alpha = 1;
    this.fadeIn = 0;
  }
  get dead() { return (this.st & ST_DEAD) !== 0; }
  apply(d) {
    if (d.hp !== undefined) this.hp = d.hp;
    if (d.mhp !== undefined) this.mhp = d.mhp;
    if (d.st !== undefined) this.st = d.st;
  }
  pushPos(x, z, f, st, hp, moving, t) {
    this.buf.push({ t, x, z });
    if (this.buf.length > 6) this.buf.shift();
    this.f = f; this.st = st; this.hp = hp; this.moving = !!moving;
    this.x = x; this.z = z;
  }
  interp(rt) {
    const b = this.buf;
    if (!b.length) return;
    if (rt <= b[0].t) { this.rx = b[0].x; this.rz = b[0].z; return; }
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= rt) {
        const a = b[i], n = b[i + 1];
        if (!n) { this.rx = a.x; this.rz = a.z; return; }
        const k = (rt - a.t) / Math.max(1, n.t - a.t);
        this.rx = a.x + (n.x - a.x) * k;
        this.rz = a.z + (n.z - a.z) * k;
        return;
      }
    }
  }
  // kind (optional): 'attack' Auto-Angriff, 'skill' Fertigkeit, 'cast' Zauber, 'castp' Zauber mit Geschoss
  // eine laufende Fertigkeits-Bewegung wird von normalen Angriffen nicht abgebrochen
  play(anim, dur, kind) {
    const now = performance.now();
    if (!kind && anim === 'attack' && this.action?.lock > now) { this.action.until = Math.max(this.action.until, now + 60); return; }
    this.action = { anim, kind, until: now + dur }; this.animT = 0;
    if (kind?.kit && !kind.charge) this.action.lock = now + (kind.kit.at || (kind.kit.delay || 0) * 1000 || 400) + Math.max((kind.kit.hits || 1) * (kind.kit.hitMs || 0), kind.kit.at && kind.kit.type !== 'aoeSelf' || ['klingentanz', 'beben'].includes(kind.kit.path) || kind.kit.take ? (kind.kit.waves || 1) * (kind.kit.waveMs || 0) : 0) + 220;
  }
  hurt() { this.hurtUntil = performance.now() + 160; }
  headY() { return 2.2; }
  update() {}
  dispose() {
    this.game.s3d.scene.remove(this.group);
    if (this.avatar) { this.avatar.dispose(); this.avatar = null; }   // geteilte Modell-Daten nicht freigeben
    this.group.traverse((o) => { if (o.geometry && !o.geometry.__keep) o.geometry.dispose(); if (o.material && !o.material.__keep) o.material.dispose(); });
    if (this.label) this.label.remove();
    if (this.bubble) this.bubble.remove();
  }
}

// ------------------------------------------------------------------ Sprite-Figur (Spieler, NPC, Monster)
export class SpriteEnt extends Ent {
  constructor(game, d) {
    super(game, d);
    this.mat = biasSprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08, depthWrite: false }));
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.center.set(0.5, FEET);
    this.group.add(this.sprite);
    this.scale = 1;
    this.shadow = shadowMesh(0.6);
    this.group.add(this.shadow);
    this.label = new Label(game.labelLayer, 'name');
  }
  frameCanvas(view, anim, frame) { return null; }
  animInfo() {
    const now = performance.now();
    if (this.dead) return ['dead', 0];
    if (this.k === 'p' && this.moving) return ['walk', Math.floor(this.animT * 11)];
    if (this.action && now < this.action.until) {
      const a = this.action.anim;
      const n = a === 'attack' ? 6 : 4;
      return [a, Math.min(n - 1, Math.floor(this.animT * (a === 'attack' ? 16 : 8)))];
    }
    if (now < this.hurtUntil) return ['hurt', 0];
    if (this.st & ST_CAST) return ['cast', Math.floor(this.animT * 8)];
    if (this.st & ST_SIT) return ['sit', 0];
    if (this.moving) return ['walk', Math.floor(this.animT * 11)];
    return ['idle', Math.floor(this.animT * 5)];
  }
  // 3D-Figur statt Sprite (Spieler & Chibi-NPCs), sobald das Modell geladen ist
  useAvatar(look) {
    if (!look || !avatarsReady()) return;
    if (!this.avatar) {
      this.avatar = makeAvatar(look);
      if (!this.avatar) return;
      this.group.add(this.avatar.root);
      this.avYaw = this.f;
      this.sprite.visible = false;
      this.lastAction = null;
    } else this.avatar.setLook(look);
  }
  // Reittier wechseln: Figur sitzt im wippenden Teil des Tiers
  setMount(id) {
    const av = this.avatar;
    if (this.mount) { this.mount.dispose(); this.mount = null; }
    if (id) {
      this.mount = new Mount(id);
      this.group.add(this.mount.root);
      this.mount.bob.add(av.root);
      av.root.position.set(0, riderY(this.mount.ride), 0);
      av.root.rotation.y = 0;
      av.ride = this.mount.ride;
      this.shadow.scale.setScalar(1.6);
    } else {
      this.group.add(av.root);
      av.root.position.set(0, 0, 0);
      av.ride = false;
      this.shadow.scale.setScalar(this.scale);
    }
    this.mountId = id;
  }
  updateAvatar(dt, now) {
    const av = this.avatar;
    const mid = (this.look && this.look.mount) || null;
    if (mid !== (this.mountId || null)) this.setMount(mid);
    const aim = this.action?.aim;
    if (aim && !this.dead && av.wtype === 'bow' && now < this.action.until + 200) {
      this.f = this.avYaw = Math.atan2(aim.rx - this.rx, aim.rz - this.rz);
    }
    this.avYaw += angDiff(this.f, this.avYaw) * Math.min(1, dt * (this.mount ? 9 : 14));
    if (this.mount) { this.mount.root.rotation.y = this.avYaw; this.mount.update(dt, this.moving && !this.dead); }
    else av.root.rotation.y = this.avYaw;
    if (this.dead) av.setBase('dead');
    else {
      if (this.action && this.action !== this.lastAction && now < this.action.until) {
        av.attack(this.action.kind || (this.action.anim === 'cast' ? 'cast' : 'attack'), 0.6, this.action.releaseMs);
      }
      if (now < this.hurtUntil && this.hurtUntil !== this.lastHurt) av.hurt();
      av.setBase(this.mount ? 'idle' : this.moving ? 'run' : this.st & ST_CAST ? 'cast' : this.st & ST_SIT ? 'sit' : 'idle');
    }
    this.lastAction = this.action;
    this.lastHurt = this.hurtUntil;
    av.update(dt);
  }
  update(dt, now) {
    this.animT += dt;
    const g = this.game;
    if (this.avatar) {
      this.updateAvatar(dt, now);
      this.footfall = (this.mount || this.avatar).footfall;
      this.ry = this.airY ?? g.heightAt(this.rx, this.rz);
      this.group.position.set(this.rx, this.ry, this.rz);
      this.shadow.visible = this.airY == null;
      this.shadow.position.y = 0.04;
      return;
    }
    const yaw = g.s3d.yaw;
    const rel = angDiff(this.f, yaw);
    const view = Math.abs(rel) < Math.PI / 2 ? 'front' : 'back';
    const right = Math.sin(this.f - yaw) > 0;
    const [anim, fr] = this.animInfo();
    // Die Sprite-Variante hat acht Laufbilder mit zwei Bodenkontakten.
    this.footfall = anim === 'walk' && Math.floor(fr / 4) !== Math.floor((this.animT - dt) * 11 / 4);
    const cv = this.frameCanvas(view, anim, fr);
    if (cv) {
      const t = texFor(cv);
      if (this.mat.map !== t) { this.mat.map = t; this.mat.needsUpdate = true; }
    }
    const s = this.scale;
    const w = FW * U * s, h = FH * U * s;
    this.sprite.scale.set(right ? -w : w, h, 1);
    this.ry = this.airY ?? g.heightAt(this.rx, this.rz);
    this.group.position.set(this.rx, this.ry, this.rz);
    this.shadow.position.y = 0.04;
    this.shadow.scale.setScalar(s);
    if (this.fadeIn < 1) { this.fadeIn = Math.min(1, this.fadeIn + dt * 3); }
    this.mat.opacity = this.alpha * this.fadeIn;
  }
}

// ------------------------------------------------------------------ Spieler
export class PlayerEnt extends SpriteEnt {
  constructor(game, d) {
    super(game, d);
    this.name = d.name;
    this.apply(d);
  }
  update(dt, now) {
    if (this.moving) {
      // Auch bei einem späten Kampfpaket weder das alte Ziel anvisieren noch
      // beim Anhalten die unterbrochene Bewegung erneut abspielen.
      // Nur Weg-Fertigkeiten laufen bis zum Treffer weiter (sie werden oft im Heranlaufen ausgelöst).
      if (!(this.action?.lock > now)) this.action = null;
      this.hurtUntil = 0;
    }
    super.update(dt, now);
    if (this.pet) this.pet.update(dt, this, (x, z) => this.game.heightAt(x, z));
    this.stock?.update(dt);
  }
  // Vorrat, der um die Figur kreist: Felsplatten (Faustkämpfer) oder Seelen (Magier)
  setStock(n) {
    this.stk = n;
    if (n && !this.stock) this.stock = new Stock(this);
    this.stock?.set(n, (this.look?.cls || this.cls) === 'faust');
  }
  // Begleiter: schwebt hinterher; wechselt mit dem Aussehen (look.pet)
  setPet(id) {
    if ((this.pet?.id || null) === (id || null)) return;
    if (this.pet) { this.pet.dispose(); this.pet = null; }
    if (id && PETS[id]) this.pet = new Companion(id, this.game.s3d.scene);
  }
  dispose() {
    if (this.pet) { this.pet.dispose(); this.pet = null; }
    super.dispose();
  }
  apply(d) {
    super.apply(d);
    if (d.look) this.look = d.look;
    if (d.lvl !== undefined) this.lvl = d.lvl;
    if (d.par !== undefined) this.par = d.par;
    if (d.cls) this.cls = d.cls;
    if (d.pt !== undefined) this.pt = d.pt;
    if (d.name) this.name = d.name;
    if (d.title !== undefined) this.title = d.title;
    if (this.look) this.useAvatar(this.look);
    if (this.look) this.setPet(this.look.pet);
    if (d.stk !== undefined && d.stk !== (this.stk || 0)) this.setStock(d.stk);
    // Waffen-Glanz bei seltenen Waffen
    if (this.look && this.look.r >= 2 && !this.wglow && !this.avatar) {
      this.wglow = glowSprite(this.look.r === 3 ? '#ffa53a' : '#c78bff', 1.3, 0.5);
      this.wglow.position.set(0.5, 1.1, 0);
      this.group.add(this.wglow);
    }
  }
  frameCanvas(view, anim, fr) { return renderChibi(this.look, view, anim, fr); }
  headY() { return this.avatar ? 3.3 + (this.mount ? this.mount.seatY - 0.9 : 0) : 3.4; }
}

// ------------------------------------------------------------------ NPC
export class NpcEnt extends SpriteEnt {
  constructor(game, d) {
    super(game, d);
    this.npc = d.npc;
    this.walk = d.walk;
    this.def = NPCS[d.npc];
    this.name = this.def.name;
    this.title = this.def.title;
    if (this.def.kind !== 'chibi') {
      this.sprite.visible = false;
      this.special = this.def.kind;
      this.buildSpecial();
    } else this.useAvatar(this.def.look);
  }
  buildSpecial() {
    if (this.special === 'gather') return this.buildGather();
    if (this.special === 'stein') return this.buildStein();
    if (this.special === 'crystal') {
      const mat = new THREE.MeshLambertMaterial({ color: '#8fe8ff', emissive: '#3ab8ff', emissiveIntensity: 0.8, transparent: true, opacity: 0.92 });
      this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), mat);
      this.crystal.scale.set(1, 1.7, 1);
      this.crystal.position.y = 2.6;
      this.group.add(this.crystal);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.5, 8), new THREE.MeshLambertMaterial({ color: '#cfc4e0' }));
      base.position.y = 0.25;
      base.castShadow = true;
      this.group.add(base);
      const g = glowSprite('#7fd8ff', 5, 0.6); g.position.y = 2.6; this.group.add(g);
      this.glow = g;
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 6, 32), new THREE.MeshBasicMaterial({ color: '#bff0ff' }));
      this.ring.position.y = 2.6;
      this.ring.rotation.x = Math.PI / 2;
      this.group.add(this.ring);
      this.shadow.scale.setScalar(2);
    } else if (this.special === 'portal') {
      const col = this.def.exit ? '#8fffb0' : { gruft: '#c08cff', korallentempel: '#5ff0ff', frostzitadelle: '#d8f0ff' }[this.def.dungeon] || '#7fd8ff';
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      for (let k = 0; k < 5; k++) {
        x.strokeStyle = k % 2 ? '#ffffff' : col;
        x.lineWidth = 6 - k;
        x.beginPath();
        for (let a = 0; a < 10; a += 0.1) { const r = a * 5.5; x.lineTo(64 + Math.cos(a + k * 1.25) * r, 64 + Math.sin(a + k * 1.25) * r); }
        x.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.swirl = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      this.swirl.position.y = 1.7;
      this.group.add(this.swirl);
      const disk = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
      disk.rotation.x = -Math.PI / 2;
      disk.position.y = 0.06;
      this.disk = disk;
      this.group.add(disk);
      const g = glowSprite(col, 5, 0.55); g.position.y = 1.7; this.group.add(g);
      this.shadow.visible = false;
    }
  }
  // Ahnenstein (Prolog): Menhir mit leuchtender Rune, davor die durchscheinende Gestalt des Ahnen
  buildStein() {
    const A = this.ahne = AHNEN[this.def.ahne], cls = this.def.ahne;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.85, 3.6, 6), new THREE.MeshLambertMaterial({ color: '#8f93a8', flatShading: true }));
    stone.position.y = 1.7; stone.scale.z = 0.6; stone.rotation.z = Math.sin(this.id) * 0.05; stone.castShadow = true;
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), stone.material); cap.position.y = 3.5; cap.scale.set(1, 0.6, 0.62);
    this.rune = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 4 + CLASS_ORDER.indexOf(cls)), new THREE.MeshBasicMaterial({ color: A.c, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.rune.position.set(0, 2.5, 0.42);
    this.glow = glowSprite(A.c, 4.5, 0.1); this.glow.position.y = 2;
    this.group.add(stone, cap, this.rune, this.glow);
    const look = { hs: { magier: 3, waldlaeufer: 2, priester: 1 }[cls] || 0, hc: '#ffffff', ec: A.c, sk: '#ffffff', g: cls === 'magier' || cls === 'waldlaeufer' ? 'f' : 'm', cls };
    for (const id of A.gear) look[ITEMS[id].slot] = { ...ITEMS[id].look, tier: 3 };
    const g = avatarsReady() && makeAvatar(look);
    if (g) {
      this.geist = g; g.root.position.set(0, 0.55, 0.9); g.root.scale.multiplyScalar(1.12); this.group.add(g.root);
      this.geistMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: A.c, emissiveIntensity: 0.55, transparent: true, opacity: 0 });   // mit Tiefe, damit die Gestalt lesbar bleibt
    }
    this.shadow.scale.setScalar(1.6);
  }
  updateStein(dt, t) {
    const S = this.game.prolog?.S?.id, on = ['steine', 'rotte', 'boss'].includes(S), mine = this.game.data?.ghost === this.def.ahne;
    this.wake = (this.wake || 0) + ((on ? 1 : 0) - (this.wake || 0)) * Math.min(1, dt * 1.6);
    this.rune.material.opacity = 0.12 + this.wake * (0.75 + Math.sin(t * 3 + this.id) * 0.2); this.rune.rotation.z = t * 0.5;
    this.glow.material.opacity = this.wake * (mine ? 0.7 : 0.38);
    this.label.el.style.visibility = on ? '' : 'hidden';
    if (!this.geist) return;
    this.geist.root.visible = this.wake > 0.05 && !mine;
    if (!this.geist.root.visible) return;
    this.geist.root.position.y = 0.55 + Math.sin(t * 1.4 + this.id) * 0.12;
    this.geistMat.opacity = this.wake * (0.6 + Math.sin(t * 2.3 + this.id) * 0.1);
    this.geist.setBase('idle'); this.geist.update(dt);
    this.geist.root.traverse((o) => { if (o.isMesh && o.material !== this.geistMat) { o.material = this.geistMat; o.castShadow = false; } });
  }
  // Sammelstelle: kleine leuchtende Pflanzen, Pilze oder Kristalle
  buildGather() {
    const g = new THREE.Group();
    const L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e ? c : '#000000', emissiveIntensity: e });
    const kind = this.def.gather;
    const rnd = ((this.id * 9301 + 49297) % 233280) / 233280;
    if (kind === 'kraut' || kind === 'moorlicht' || kind==='windkelch') {
      const stem = L(kind === 'kraut' ? '#4f9a3a' : '#3a6a5a'), bloom = L(kind === 'kraut' ? '#f6ff7a' : '#8fd8ff', 0.8);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + rnd * 6, r = i ? 0.32 : 0, h = 0.55 + ((i * 37) % 5) * 0.08;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, h, 5), stem);
        st.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
        st.rotation.z = Math.cos(a) * 0.2; st.rotation.x = Math.sin(a) * 0.2;
        const b = new THREE.Mesh(kind === 'windkelch' ? new THREE.CylinderGeometry(.19,.035,.28,6,1,true) : kind === 'kraut' ? new THREE.ConeGeometry(0.11, 0.18, 7, 1, true) : new THREE.SphereGeometry(0.1, 10, 8), bloom);
        b.position.set(Math.cos(a) * r * 1.15, h + 0.04, Math.sin(a) * r * 1.15);
        if (kind === 'kraut') b.rotation.x = Math.PI;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), stem);
        leaf.scale.set(1.6, 0.3, 0.7); leaf.position.set(Math.cos(a) * r * 0.9, 0.12, Math.sin(a) * r * 0.9); leaf.rotation.y = a;
        g.add(st, b, leaf);
      }
      const gl = glowSprite(kind === 'kraut' ? '#eaff7a' : '#7fd8ff', 1.6, 0.45); gl.position.y = 0.6; g.add(gl); this.gGlow = gl;
    } else if (kind === 'waldpilz') {
      const cap = L('#9a5a30'), stem = L('#f3e6cc');
      for (const [x, z, s] of [[0, 0, 1], [0.32, 0.12, 0.7], [-0.25, 0.22, 0.6], [0.05, -0.3, 0.55]]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.09 * s, 0.35 * s, 8), stem); st.position.set(x, 0.175 * s, z);
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap); c.position.set(x, 0.33 * s, z); c.scale.y = 0.75;
        g.add(st, c);
      }
      const gl = glowSprite('#ffe9a0', 1.3, 0.3); gl.position.y = 0.4; g.add(gl); this.gGlow = gl;
    } else {
      const m = new THREE.MeshLambertMaterial({ color: '#9ff0ff', emissive: '#3ab8ff', emissiveIntensity: 0.7, transparent: true, opacity: 0.92 });
      for (const [x, z, s, rz] of [[0, 0, 1, 0], [0.25, 0.1, 0.7, -0.4], [-0.22, 0.12, 0.65, 0.45], [0.05, -0.22, 0.55, 0.2]]) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 * s, 0), m); c.scale.y = 2; c.position.set(x, 0.32 * s, z); c.rotation.z = rz;
        g.add(c);
      }
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), L('#9a948a')); rock.scale.y = 0.4; rock.position.y = 0.05; g.add(rock);
      const gl = glowSprite('#9ff0ff', 1.6, 0.45); gl.position.y = 0.45; g.add(gl); this.gGlow = gl;
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.gather = g;
    this.group.add(g);
    this.shadow.scale.setScalar(0.7);
  }
  frameCanvas(view, anim, fr) { return this.def.kind === 'chibi' ? renderChibi(this.def.look, view, anim, fr) : null; }
  update(dt, now) {
    if (!this.walk) this.moving = false;
    // NPCs drehen sich zum Spieler, wenn er nah ist
    if (this.avatar && !this.walk) {
      const me = this.game.me;
      if (this.baseF === undefined) this.baseF = this.f;
      this.f = me && Math.hypot(me.rx - this.rx, me.rz - this.rz) < 8 ? Math.atan2(me.rx - this.rx, me.rz - this.rz) : this.baseF;
    }
    super.update(dt, now);
    const t = now / 1000;
    if (this.rune) this.updateStein(dt, t);
    if (this.crystal) {
      this.crystal.rotation.y += dt * 0.9;
      this.crystal.position.y = 2.6 + Math.sin(t * 2) * 0.18;
      this.ring.rotation.z += dt * 0.6;
      this.ring.position.y = 2.6 + Math.sin(t * 2 + 1) * 0.3;
    }
    if (this.gather) {
      // nach dem Pflücken: klein, wächst in 60 s nach; bei aktivem Auftrag pulsiert das Leuchten
      const k = this.picked ? Math.min(1, (now - this.picked) / 60000) : 1;
      this.gather.scale.setScalar(0.35 + 0.65 * k);
      const want = this.game.hud.gatherActive?.has(this.def.gather);
      if (this.gGlow) this.gGlow.material.opacity = k < 1 ? 0.05 : want ? 0.45 + Math.sin(t * 3) * 0.2 : 0.18;
    }
    if (this.swirl) {
      this.swirl.lookAt(this.game.s3d.camera.position.x, this.swirl.getWorldPosition(v3).y, this.game.s3d.camera.position.z);
      this.swirl.rotateZ(t * 2.2);
      this.disk.rotation.z = -t * 1.3;
    }
  }
  headY() { return this.special === 'gather' ? 1.4 : this.special === 'crystal' ? 4.6 : this.special === 'portal' ? 3.6 : this.avatar ? 3.3 : 3.4; }
}

// ------------------------------------------------------------------ Monster
export class MobEnt extends SpriteEnt {
  constructor(game, d) {
    super(game, d);
    this.mob = d.mob;
    this.def = MOBS[d.mob];
    this.lvl = d.lvl;
    this.name = this.def.name;
    this.scale = this.def.scale || 1;
    this.shadow.scale.setScalar(this.scale);
    this.apply(d);
    if (this.def.boss || this.def.elite) {
      const col = this.def.boss === 'final' ? '#ff4d6a' : this.def.boss ? '#ffb35a' : '#c08cff';
      this.aura = glowSprite(col, 2.4 * this.scale, 0.28);
      this.aura.position.y = 0.9 * this.scale;
      this.group.add(this.aura);
    }
    if (this.def.kind === 'wisp') { this.glow = glowSprite('#9fe8ff', 2.2, 0.45); this.glow.position.y = 1.1; this.group.add(this.glow); }
    if (hasSculpt(this.mob) || avatarsReady()) this.mountModel();
    if (this.def.rare) {
      this.rareAura = glowSprite(this.def.glow || '#ffd23a', 3.2 * this.scale, 0.35);
      this.rareAura.position.y = 1.0 * this.scale;
      this.group.add(this.rareAura);
    }
    this.setChamp(d.ch || null);
  }
  apply(d) {
    super.apply(d);
    if (d.mob && this.def) this.setChamp(d.ch || null);
  }
  mountModel() {
    this.m3?.root.removeFromParent();
    this.m3 = new Mob3D(this.def);
    this.m3.root.scale.setScalar(this.scale * MOB_VIS);
    this.group.add(this.m3.root);
    this.sprite.visible = false;
    this.yaw3 = this.f;
  }
  // Champion: Vorsilbe im Namen, größer, farbige Aura
  setChamp(type) {
    if (type === (this.champ || null) && this.champDone) return;
    this.champDone = true;
    this.champ = type;
    const C = type ? CHAMPS[type] : null;
    this.name = C ? `${C.name} ${this.def.name}` : this.def.name;
    this.scale = (this.def.scale || 1) * (C?.scale || 1);
    this.shadow.scale.setScalar(this.scale);
    if (this.m3) this.m3.root.scale.setScalar(this.scale * MOB_VIS);
    if (this.champAura) { this.group.remove(this.champAura); this.champAura.material.dispose(); this.champAura = null; }
    if (C) {
      this.champAura = glowSprite(C.color, 3.0 * this.scale, 0.5);
      this.champAura.position.y = 0.8 * this.scale;
      this.group.add(this.champAura);
    }
  }
  // Treffer: Aufblitzen, Rückstoß weg vom Angreifer, bei Krit stärker
  hitFrom(src, crit, mine) {
    if (!this.m3) return;
    // kein Einfärben: das Monster zuckt nur zusammen und wird leicht zurückgestoßen
    if (src) this.m3.knock(this.rx - src.rx, this.rz - src.rz, (crit ? 0.4 : 0.22) / Math.sqrt(this.def.scale || 1));
  }
  // liefert Landepunkt und Zeit bis zum Zerplatzen
  launch(src, w) {
    if (!this.m3 || this.def.boss) return null;
    let dx = this.rx - src.rx, dz = this.rz - src.rz;
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let d = (0.8 + w * 1.5) / Math.sqrt(this.def.scale || 1);
    while (d > 0.3 && this.game.map && !this.game.map.walkable(this.rx + dx * d, this.rz + dz * d)) d -= 0.3;   // nicht durch Wände
    this.f = this.yaw3 = Math.atan2(-dx, -dz);
    this.m3.launch(dx, dz, d, w);
    return { x: this.rx + dx * d, z: this.rz + dz * d, land: this.m3.fly.T * 1000, pop: this.m3.fly.T * 1000 + 360 };
  }
  play(anim, dur) { super.play(anim, dur); if (this.m3 && anim === 'attack') this.m3.attack(); }
  frameCanvas(view, anim, fr) {
    if (anim === 'sit') anim = 'idle';
    return renderMob(this.def, view, anim, fr);
  }
  update(dt, now) {
    // Auch beim späteren Abschluss des Downloads sichtbare Gegner nachrüsten.
    if (!this.dead && !this.m3?.sculpted && hasSculpt(this.mob)) this.mountModel();
    if (this.m3) {
      this.animT += dt;
      this.yaw3 += angDiff(this.f, this.yaw3) * Math.min(1, dt * 10);
      this.m3.update(dt, this.dead ? 'dead' : 'live', this.moving && !this.dead, this.yaw3, now);
      this.ry = this.game.heightAt(this.rx, this.rz);
      // im Treffer-Stopp zittert das Ziel statt stillzustehen
      const j = now < (this.stopUntil || 0) ? 0.07 * this.scale : 0;
      const up = this.liftY(now);
      this.group.position.set(this.rx + (Math.random() - 0.5) * j, this.ry + up, this.rz + (Math.random() - 0.5) * j);
      this.shadow.position.y = 0.04 - up;
      if (this.dead) {
        if (this.m3.fly) this.shadow.position.set(this.m3.pivot.position.x, 0.04, this.m3.pivot.position.z);
        this.deadT = (this.deadT || 0) + dt;
        this.shadow.material.opacity = 0.55 * Math.max(0, 1 - Math.max(0, this.deadT - 1.1) * 3);
        if (this.aura) this.aura.visible = false;
        if (this.glow) this.glow.visible = false;
      } else { this.deadT = 0; this.shadow.position.set(0, 0.04 - up, 0); this.shadow.material.opacity = 0.55; if (this.aura) this.aura.visible = true; if (this.glow) this.glow.visible = true; }
      if (this.aura) this.aura.material.opacity = 0.22 + Math.sin(now / 300) * 0.08;
      for (const a of [this.champAura, this.rareAura]) if (a) { a.visible = !this.dead; a.material.opacity = 0.35 + Math.sin(now / 220) * 0.15; }
      return;
    }
    super.update(dt, now);
    if (this.dead) {
      this.deadT = (this.deadT || 0) + dt;
      this.alpha = Math.max(0, 1 - Math.max(0, this.deadT - 1.2) / 1.0);
      this.shadow.material.opacity = 0.55 * this.alpha;
      if (this.aura) this.aura.visible = false;
    } else { this.deadT = 0; this.alpha = 1; this.shadow.material.opacity = 0.55; if (this.aura) this.aura.visible = true; }
    if (this.aura) this.aura.material.opacity = 0.22 + Math.sin(now / 300) * 0.08;
    {
      // Aufleuchten beim Anklicken, leicht heller beim Drüberfahren
      const g = this.game;
      const b = this.flashUntil > now ? 2.6 : g.hover === this ? 1.3 : 1;
      this.mat.color.setRGB(b, b, b);
    }
  }
  // kurz in die Luft geschleudert
  liftY(now) { const L = this.lift; if (!L) return 0; const k = (now - L.t) / L.ms; if (k >= 1 || this.dead) { this.lift = null; return 0; } return L.h * 4 * k * (1 - k); }
  headY() { return this.m3 ? this.m3.height * this.scale * MOB_VIS + 0.3 : (this.def.boss ? 1.75 : 1.5) * this.scale + 0.25; }
}

// ------------------------------------------------------------------ Bodenbeute
// Verlauf für Lichtsäulen: unten hell, oben ausgeblendet, feine Längsstreifen
let _beam = null;
function beamTex() {
  if (_beam) return _beam;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(i * 7 + 2, 0, 3, 128); }
  _beam = new THREE.CanvasTexture(c);
  return _beam;
}

export class DropEnt extends Ent {
  constructor(game, d) {
    super(game, d);
    this.item = d.item;
    this.r = d.r || 0;
    this.n = d.n || 1;
    const cv = itemIcon(d.item);
    const mat = biasSprite(new THREE.SpriteMaterial({ map: texFor(cv), transparent: true, depthWrite: false }), 1.0);
    this.sprite = new THREE.Sprite(mat);
    this.sprite.scale.set(0.85, 0.85, 1);
    this.sprite.center.set(0.5, 0.1);
    this.group.add(this.sprite);
    this.shadow = shadowMesh(0.4);
    this.shadow.position.y = 0.03;
    this.group.add(this.shadow);
    const isSet = !!SET_OF[d.item];
    const col = isSet ? SET_COLOR : RARITY_COLORS[this.r] || '#ffffff';
    if (isSet || this.r > 0 || ITEMS[d.item]?.slot === 'weapon') {
      this.glow = glowSprite(col, this.r === 4 ? 3.2 : 1.6, this.r === 4 ? 0.85 : 0.6);
      this.glow.position.y = 0.4;
      this.group.add(this.glow);
    }
    // Jackpot: Lichtsäule in der Farbe der Seltenheit (Unikat golden und riesig), dazu Bodenring
    this.tier = this.r >= 4 ? 4 : this.r === 3 || isSet ? 3 : this.r === 2 ? 2 : this.r === 1 ? 1 : 0;
    if (this.tier) {
      const H = [0, 2.2, 4, 6, 9][this.tier], W = [0, 0.18, 0.26, 0.34, 0.48][this.tier];
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(W, W * 1.4, H, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, map: beamTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.position.y = H / 2; this.group.add(beam); this.beam = beam;
      if (this.tier >= 3) {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.35, W * 0.5, H * 0.9, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', map: beamTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
        core.position.y = H * 0.45; this.group.add(core); this.core = core;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; this.group.add(ring); this.ring = ring;
      }
    }
    this.label = new Label(game.labelLayer, 'drop r' + this.r + (isSet ? ' set' : ''));
    this.isSet = isSet;
    this.label.setHTML(ITEMS[d.item]?.name + (this.n > 1 ? ` ×${this.n}` : ''));
    this.born = performance.now();
    this.rx = d.x; this.rz = d.z;
  }
  update(dt, now) {
    const age = (now - this.born) / 1000;
    const hop = age < 0.5 ? Math.sin((age / 0.5) * Math.PI) * 1.2 : Math.sin(now / 400 + this.id) * 0.06;
    this.ry = this.game.heightAt(this.rx, this.rz);
    this.group.position.set(this.rx, this.ry, this.rz);
    this.sprite.position.y = hop + 0.05;
    if (this.beam) {
      const grow = Math.min(1, age / 0.35);
      this.beam.scale.set(1, grow, 1); this.beam.position.y = this.beam.geometry.parameters.height * grow / 2;
      this.beam.material.opacity = 0.75 + Math.sin(now / 220 + this.id) * 0.2;
      this.beam.rotation.y += dt * 1.2;
      if (this.core) this.core.material.opacity = 0.55 + Math.sin(now / 150) * 0.25;
      if (this.ring) { const k = (now / 900 + this.id) % 1; this.ring.scale.setScalar(0.8 + k * 1.6); this.ring.material.opacity = 1 - k; }
      if (this.tier >= 3 && Math.random() < dt * (this.tier === 4 ? 14 : 6)) this.game.fx.particle({ x: this.rx + (Math.random() - 0.5) * 0.6, y: this.ry + 0.2, z: this.rz + (Math.random() - 0.5) * 0.6, c: this.tier === 4 ? '#ffe680' : '#ffffff', vy: 2 + Math.random() * 2, s: 0.25, s1: 0.04, life: 1.1 });
    }
  }
  headY() { return 1.1; }
}

// ------------------------------------------------------------------ Truhe
export class ChestEnt extends Ent {
  constructor(game, d) {
    super(game, d);
    const wood = new THREE.MeshLambertMaterial({ color: '#b0763a' });
    const gold = new THREE.MeshLambertMaterial({ color: '#ffd45a', emissive: '#6a4a00', emissiveIntensity: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.1), wood);
    base.position.y = 0.45;
    base.castShadow = true;
    this.group.add(base);
    this.lid = new THREE.Group();
    const lidM = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 12, 1, false, 0, Math.PI), wood);
    lidM.rotation.z = Math.PI / 2;
    lidM.position.set(0, 0, 0.55);
    this.lid.add(lidM);
    this.lid.position.set(0, 0.9, -0.55);
    this.group.add(this.lid);
    for (const x of [-0.7, 0.7]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.14), gold); b.position.set(x, 0.75, 0); this.group.add(b); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.1), gold);
    lock.position.set(0, 0.85, 0.58);
    this.group.add(lock);
    this.glow = glowSprite('#ffd45a', 4, 0.6);
    this.glow.position.y = 1;
    this.group.add(this.glow);
    this.label = new Label(game.labelLayer, 'name chest');
    this.label.setHTML(`<b>${d.kiste ? 'Schmiedekiste' : 'Schatztruhe'}</b><small>Klicken zum Öffnen</small>`);
    this.rx = d.x; this.rz = d.z;
    this.opened = false;
    this.fallT = d.kiste ? 9 : 0;   // Kisten der Karawane stehen schon da
    this.openT = -1;
  }
  // best = höchste Seltenheit des Inhalts: danach richtet sich die Lichtsäule
  open(best) {
    this.best = Math.max(this.best || 0, best);
    if (this.openT >= 0) return;
    this.openT = 0;
    this.label.el.style.display = 'none';
    this.game.sound.play('equip');
  }
  burst() {
    const g = this.game, c = ['#ffe9a8', '#8fe07a', '#6ab8ff', '#c98aff', '#ffb03a'][Math.min(4, this.best)] || '#ffe9a8';
    this.opened = true;
    this.glow.material.color.set(c);
    g.fx.pillar(this.rx, this.rz, c, 8 + this.best * 3, 1.6 + this.best * 0.4, 1.4);
    g.fx.shock(this.rx, this.rz, c, 4 + this.best, 2 + (this.best > 2), 100);
    g.fx.sparkleUp(this.rx, this.ry + 0.8, this.rz, c, 40 + this.best * 15, 1.2);
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 3; g.fx.particle({ x: this.rx, y: this.ry + 1, z: this.rz, c: '#ffd45a', vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 5 + Math.random() * 5, g: 14, s: 0.22, s1: 0.14, life: 1.2 }); }
    if (this.best >= 3) { g.fx.screenFlash(c, 0.35, 450); g.s3d.shake = 0.8; }
  }
  update(dt, now) {
    this.ry = this.game.heightAt(this.rx, this.rz);
    // fällt vom Himmel und federt auf
    this.fallT += dt;
    const T = 0.55, k = this.fallT / T, was = (this.fallT - dt) / T;
    const y = k < 1 ? 16 * (1 - k * k) : k < 1.6 ? Math.sin((k - 1) / 0.6 * Math.PI) * 0.7 : 0;
    if (k >= 1 && was < 1) { this.game.s3d.shake = 1.2; this.game.sound.play('crit'); this.game.fx.shock(this.rx, this.rz, '#ffe08a', 5, 3, 90); this.game.fx.burst(this.rx, this.ry + 0.3, this.rz, '#e8dcc0', 16, 4, 0.8, 0.6, 0.4); }
    // Rütteln vor dem Aufspringen
    let sh = 0;
    if (this.openT >= 0 && !this.opened) { this.openT += dt; sh = Math.min(1, this.openT / 0.8); if (this.openT > 0.85) this.burst(); }
    this.group.position.set(this.rx + Math.sin(now / 18) * 0.06 * sh, this.ry + y + Math.abs(Math.sin(now / 45)) * 0.18 * sh, this.rz);
    this.group.rotation.z = Math.sin(now / 24) * 0.07 * sh;
    this.group.scale.setScalar(1.25 + sh * 0.08);
    this.glow.material.opacity = this.opened ? 0.5 : 0.45 + Math.sin(now / 250) * 0.15;
    const target = this.opened ? -1.9 : 0;
    this.lid.rotation.x += (target - this.lid.rotation.x) * Math.min(1, dt * 6);
  }
  headY() { return 2.0; }
}

export function makeEnt(game, d) {
  switch (d.k) {
    case 'p': return new PlayerEnt(game, d);
    case 'm': return new MobEnt(game, d);
    case 'n': return new NpcEnt(game, d);
    case 'd': return new DropEnt(game, d);
    case 'c': return new ChestEnt(game, d);
  }
  return null;
}
