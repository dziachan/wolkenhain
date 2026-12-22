// Pfad im Fertigkeiten-Fenster: Auswahl der Spielweise und der Ausbauweg des Hauptskills.
import { PATHS, MAIN, MAIN_MAX, NODE_LEVELS, PATH_LEVEL, pathsFor, pathCode, mainDef, mainFor, mainNumbers, mainScale, pathChangeCost } from '../../shared/data/paths.js';
import { glyphIcon } from '../render/icons.js';

const h = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const copy = (cv, s) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.style.width = c.style.height = s + 'px'; c.getContext('2d').drawImage(cv, 0, 0); return c; };
const charOf = (me) => ({ cls: me.cls, level: me.lvl, build: me.build });

export const myMain = (me) => (me?.build && me.skills[MAIN] ? mainFor(charOf(me)) : null);
export function mainIcon(me) { const d = myMain(me); return d ? glyphIcon(d.icon.k, d.icon.c, d.stage) : glyphIcon('circle', '#b88a5a'); }
export function mainTip(me) {
  const d = myMain(me);
  if (!d) return '<div class="tt-name">Hauptskill</div><div class="tt-desc">Wähle ab Stufe 15 deinen Pfad im Fertigkeiten-Fenster (K).</div>';
  const lv = me.skills[MAIN];
  return `<div class="tt-name">${d.name} <small>Stufe ${lv}/${MAIN_MAX}</small></div><div class="tt-sub">Hauptskill · ${PATHS[d.path].name} · ${me.autoMain ? 'wiederholt sich von selbst' : 'auf Knopfdruck'}</div>
    <div class="tt-desc">${d.desc()}</div><div class="tt-sub" style="margin-top:4px">${mainNumbers(d, lv)}</div><div class="tt-sub" style="color:#b06a10">Profitiert von: ${mainScale(d)}</div>`;
}

export function renderPath(hud, list, me) {
  const g = hud.g, paths = pathsFor(me.cls);
  if (!paths.length) return;
  const box = h('section', 'path-box');
  list.appendChild(box);
  const cur = me.build && PATHS[me.build.path];
  if (!cur || hud.pathSwitch) {
    box.appendChild(h('div', 'path-title', cur ? `Pfad wechseln <small>kostet ${pathChangeCost(me.lvl)} Gold, Formen wählst du neu</small>` : 'Wähle deinen Pfad <small>die erste Wahl ist gratis</small>'));
    const row = h('div', 'path-cards');
    for (const P of paths) {
      const on = cur === P;
      const card = h('button', 'path-card' + (on ? ' on' : ''));
      card.type = 'button';
      card.style.setProperty('--pc', P.icon.c);
      card.append(copy(glyphIcon(P.icon.k, P.icon.c, 2), 56), h('b', '', P.name), h('em', '', P.role), h('p', '', P.desc),
        h('small', '', `Wird ab Stufe 21 zu<br><b>${P.forms[0].name}</b> oder <b>${P.forms[1].name}</b>`));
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

  const d = myMain(me), lv = me.skills[MAIN] | 0;
  const top = h('div', 'main-skill');
  top.style.setProperty('--pc', cur.icon.c);
  const ic = h('div', 'main-icon');
  ic.appendChild(copy(mainIcon(me), 64));
  ic.draggable = true;
  ic.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'sk:' + MAIN); hud.hideTip(); });
  ic.addEventListener('click', () => g.useSkill(MAIN));
  hud.tipOn(ic, () => mainTip(hud.me) + '<div class="tt-sub">In die Hotbar ziehen</div>');
  top.appendChild(ic);
  top.appendChild(h('div', 'main-info', `<small>${cur.name} · Hauptskill</small><b>${d.name}</b><p>${d.desc()}</p><span>${mainNumbers(d, lv)}</span><span class="sc">Profitiert von: ${mainScale(d)}</span>`));
  const right = h('div', 'main-lv', `<b>${lv}</b><small>von ${MAIN_MAX}</small>`);
  if (lv < MAIN_MAX && me.fkp > 0) { const up = h('button', 'btn small green', '+4 %'); up.addEventListener('click', () => { g.send({ t: 'skup', k: MAIN }); g.sound.play('click'); }); right.appendChild(up); }
  top.appendChild(right);
  box.appendChild(top);

  // Ausbauweg: jede Stufe ein Knoten, ab 21 und 25 je eine Entscheidung
  const tree = h('div', 'path-tree');
  tree.style.setProperty('--pc', cur.icon.c);
  const simple = (lvl, name, text, icon) => {
    const on = me.lvl >= lvl;
    const n = h('div', 'path-node' + (on ? ' on' : ''));
    n.append(h('i', '', String(lvl)));
    const o = h('div', 'path-opt' + (on ? ' on' : ''));
    o.append(copy(glyphIcon(icon, cur.icon.c, 1), 34), h('div', '', `<b>${name}</b><small>${text}</small>`));
    n.appendChild(o);
    tree.appendChild(n);
  };
  const choice = (lvl, key, opts) => {
    const open = me.lvl >= lvl, sel = me.build[key];
    const n = h('div', 'path-node' + (open ? ' on' : '') + (open && sel === undefined ? ' now' : ''));
    n.append(h('i', '', String(lvl)));
    opts.forEach((o, i) => {
      const b = h('button', 'path-opt pick' + (sel === i ? ' on' : ''));
      b.type = 'button';
      b.disabled = !open || sel === i;
      b.append(copy(glyphIcon(o.icon, cur.icon.c, 1), 34), h('div', '', `<b>${o.name}</b><small>${o.text}</small>`));
      b.addEventListener('click', () => { g.send({ t: 'build', a: key, i }); g.sound.play('quest'); });
      n.appendChild(b);
    });
    tree.appendChild(n);
  };
  const [l0, l1, l2, l3, l4] = NODE_LEVELS;
  simple(l0, cur.base.name, cur.base.text, cur.icon.k);
  simple(l1, cur.big.name, cur.big.text, cur.icon.k);
  choice(l2, 'form', cur.forms);
  choice(l3, 'mod', cur.mods);
  simple(l4, cur.master.name, cur.master.text, 'revive');
  box.appendChild(tree);

  const foot = h('div', 'path-foot');
  const auto = h('label', '', `<input type="checkbox" ${me.autoMain ? 'checked' : ''}> Hauptskill wiederholt sich von selbst`);
  auto.querySelector('input').addEventListener('change', (e) => g.send({ t: 'build', a: 'auto', v: e.target.checked ? 1 : 0 }));
  const sw = h('button', 'btn small', 'Pfad wechseln');
  sw.addEventListener('click', () => { hud.pathSwitch = true; hud.renderSkills(); });
  foot.append(h('span', '', 'Formen und Vertiefungen kannst du außerhalb des Kampfes jederzeit frei umstellen.'), auto, sw);
  box.appendChild(foot);
}
// Steht noch eine Entscheidung aus? (Punkt am Menüknopf)
export const pathOpen = (me) => !!me && me.cls !== 'vagabund' && (!me.build || (me.lvl >= NODE_LEVELS[2] && me.build.form === undefined) || (me.lvl >= NODE_LEVELS[3] && me.build.mod === undefined));
export { pathCode, mainDef };
