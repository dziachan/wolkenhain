// Weg im Fertigkeiten-Fenster: Auswahl der Spielweise, die fünf Fertigkeiten und die Entscheidungen.
import { PATHS, KIT, KIT_MAX, STATES, PATH_LEVEL, FORM_LEVEL, MOD_LEVEL, MASTER_LEVEL, pathsFor, pathCode, kitDef, kitNumbers, kitScale, kitType, kitWants, pathChangeCost } from '../../shared/data/paths.js';
import { glyphIcon } from '../render/icons.js';

const h = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const copy = (cv, s) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.style.width = c.style.height = s + 'px'; c.getContext('2d').drawImage(cv, 0, 0); return c; };
const defFor = (me, id) => kitDef(id, pathCode({ cls: me.cls, level: me.lvl, build: me.build })) || KIT[id];

export function kitIcon(me, id) { const d = me ? defFor(me, id) : KIT[id]; return glyphIcon(d.icon.k, d.icon.c, d.ult ? 5 : 1); }
const tag = (k) => `<span class="st" style="--c:${STATES[k].c}">${STATES[k].name}</span>`;
export function kitTip(me, id) {
  const d = defFor(me, id), lv = me.skills[id] | 0, max = me.lvl >= 1 && lv < KIT_MAX;
  let s = `<div class="tt-name">${d.name} <small>${lv ? `Rang ${lv}/${KIT_MAX}` : `ab Stufe ${d.req}`}</small></div><div class="tt-sub">${d.ult ? 'Entfesselung · ' : ''}${kitType(d)}${d.mp ? ` · ${Math.round(d.mp * (me.d?.maxMp || 100))} Mana` : ''}</div>
    <div class="tt-desc">${d.text}</div><div class="tt-sub" style="margin-top:4px">${kitNumbers(d, Math.max(1, lv))}</div>`;
  const want = kitWants(d);
  if (want.length) s += `<div class="tt-sub">Stärker, wenn das Ziel: ${want.map(tag).join(' ')}</div>`.replace('das Ziel: ' + tag('schild'), 'du ihn hast: ' + tag('schild'));
  if (d.plus) s += `<div class="tt-sub" style="color:#8dffa0">Verändert durch: ${d.plus.join(', ')}</div>`;
  s += `<div class="tt-sub" style="color:#ffc46a">Profitiert von: ${kitScale(d)}</div>`;
  if (lv && max) s += '<div class="tt-sub">Nächster Rang: +9 % Wirkung</div>';
  return s;
}

export function renderPath(hud, list, me) {
  const g = hud.g, paths = pathsFor(me.cls);
  if (!paths.length) return;
  const box = h('section', 'path-box');
  list.appendChild(box);
  const cur = me.build && PATHS[me.build.path];
  if (!cur || hud.pathSwitch) {
    box.appendChild(h('div', 'path-title', cur ? `Weg wechseln <small>kostet ${pathChangeCost(me.lvl)} Gold, deine Punkte bekommst du zurück</small>` : 'Wähle deinen Weg <small>die erste Wahl ist gratis</small>'));
    const row = h('div', 'path-cards');
    for (const P of paths) {
      const on = cur === P;
      const card = h('button', 'path-card' + (on ? ' on' : ''));
      card.type = 'button';
      card.style.setProperty('--pc', P.icon.c);
      const strip = h('div', 'kit-strip');
      for (const id of P.kit) { const c = h('span'); c.appendChild(copy(glyphIcon(KIT[id].icon.k, KIT[id].icon.c, KIT[id].ult ? 5 : 1), 30)); hud.tipOn(c, () => `<div class="tt-name">${KIT[id].name} <small>ab Stufe ${KIT[id].req}</small></div><div class="tt-sub">${kitType(KIT[id])}</div><div class="tt-desc">${KIT[id].text}</div>`); strip.appendChild(c); }
      card.append(copy(glyphIcon(P.icon.k, P.icon.c, 2), 56), h('b', '', P.name), h('em', '', P.role), h('p', '', P.desc), strip, h('small', '', P.play));
      card.disabled = on || me.lvl < PATH_LEVEL;
      card.addEventListener('click', () => {
        if (cur && !confirm(`Für ${pathChangeCost(me.lvl)} Gold zu „${P.name}“ wechseln?`)) return;
        hud.pathSwitch = false; g.send({ t: 'build', a: 'path', id: P.id }); g.sound.play('quest');
      });
      row.appendChild(card);
    }
    box.appendChild(row);
    if (cur) { const back = h('button', 'btn small', 'Zurück'); back.addEventListener('click', () => { hud.pathSwitch = false; hud.renderSkills(); }); box.appendChild(back); }
    return;
  }

  box.style.setProperty('--pc', cur.icon.c);
  const top = h('div', 'kit-head');
  top.append(copy(glyphIcon(cur.icon.k, cur.icon.c, 2), 46), h('div', '', `<b>${cur.name}</b><p>${cur.play}</p><p class="own">Eigenart: ${cur.proc.text}</p>`));
  const sw = h('button', 'btn small', 'Weg wechseln');
  sw.addEventListener('click', () => { hud.pathSwitch = true; hud.renderSkills(); });
  if (!me.ghost) top.appendChild(sw);
  box.appendChild(top);

  // Die fünf Fertigkeiten
  for (const id of cur.kit) {
    const d = defFor(me, id), lv = me.skills[id] | 0;
    const row = h('div', 'kit-row' + (lv ? '' : ' locked') + (d.ult ? ' ulti' : ''));
    const ic = h('div', 'main-icon');
    ic.appendChild(copy(kitIcon(me, id), 46));
    if (lv) {
      ic.draggable = true;
      ic.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'sk:' + id); hud.hideTip(); });
      ic.addEventListener('click', () => g.useSkill(id));
    }
    hud.tipOn(ic, () => kitTip(hud.me, id) + (lv ? '<div class="tt-sub">In die Leiste ziehen</div>' : ''));
    row.append(ic, h('div', 'kit-info', `<b>${d.name}</b>${d.ult ? '<em>Entfesselung</em>' : ''}<small>${kitType(d)}</small><p>${d.text}</p>${d.plus ? `<small class="plus">Verändert durch ${d.plus.join(', ')}</small>` : ''}`));
    const right = h('div', 'main-lv', lv ? `<b>${lv}</b><small>von ${KIT_MAX}</small>` : `<small>Stufe</small><b>${d.req}</b>`);
    if (lv && lv < KIT_MAX && me.fkp > 0 && !me.ghost) { const up = h('button', 'btn small green', '+9 %'); up.addEventListener('click', () => { g.send({ t: 'skup', k: id }); g.sound.play('click'); }); right.appendChild(up); }
    row.appendChild(right);
    box.appendChild(row);
  }

  // Entscheidungen: verändern einzelne Fertigkeiten
  const tree = h('div', 'path-tree');
  const node = (lvl) => { const n = h('div', 'path-node' + (me.lvl >= lvl ? ' on' : '')); n.append(h('i', '', String(lvl))); tree.appendChild(n); return n; };
  const choice = (lvl, key, opts) => {
    const open = me.lvl >= lvl, sel = me.build[key], n = node(lvl);
    if (open && sel === undefined) n.classList.add('now');
    opts.forEach((o, i) => {
      const b = h('button', 'path-opt pick' + (sel === i ? ' on' : ''));
      b.type = 'button';
      b.disabled = !open || sel === i || !!me.ghost;
      b.append(copy(glyphIcon(o.icon, cur.icon.c, 1), 34), h('div', '', `<b>${o.name}</b><small>${o.text}</small>`));
      b.addEventListener('click', () => { g.send({ t: 'build', a: key, i }); g.sound.play('quest'); });
      n.appendChild(b);
    });
  };
  box.appendChild(h('div', 'path-title', 'Entscheidungen <small>außerhalb des Kampfes jederzeit frei umstellbar</small>'));
  choice(FORM_LEVEL, 'form', cur.forms);
  choice(MOD_LEVEL, 'mod', cur.mods);
  const m = node(MASTER_LEVEL), o = h('div', 'path-opt' + (me.lvl >= MASTER_LEVEL ? ' on' : ''));
  o.append(copy(glyphIcon('revive', cur.icon.c, 1), 34), h('div', '', `<b>Meisterschaft: ${cur.master.name}</b><small>${cur.master.text}</small>`));
  m.appendChild(o);
  box.appendChild(tree);
}
// Steht noch eine Entscheidung aus? (Punkt am Menüknopf)
export const pathOpen = (me) => !!me && me.cls !== 'vagabund' && (!me.build || (me.lvl >= FORM_LEVEL && me.build.form === undefined) || (me.lvl >= MOD_LEVEL && me.build.mod === undefined));
