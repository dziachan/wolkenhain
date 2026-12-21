import { nearLift, whaleAt, WHALE_DURATION } from '../../shared/sky.js';

// Reisen über die Aufwinde an den Stadttoren und im Windhafen.
export class LiftMenu {
  constructor(game) {
    this.game = game;
    const dock = document.createElement('div');
    dock.className = 'lift-dock';
    game.hud.root.append(dock);
    const button = (label, action) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.hidden = true;
      b.onclick = () => game.send(action);
      dock.append(b);
      return b;
    };
    this.lift = button('↑ Himmelsgärten', { t: 'lift' });
    this.board = button('Zum Wolkenwal', { t: 'lift', wal: true });
    this.hint = document.createElement('span');
    dock.append(this.hint);
  }

  sync({ time, whale }) {
    const g = this.game;
    const { world, map } = g;
    world.clock = time - Date.now();
    world.whale = whale;
    const age = time - whale;
    const active = whale != null && age >= 0 && age < WHALE_DURATION;
    world.whalePosition = active ? whaleAt(age) : null;

    const near = g.isAlive() && nearLift(map, g.px, g.pz);
    this.lift.hidden = !near;
    const label = map.sky ? '↓ Ins Tal' : '↑ Himmelsgärten';
    if (this.lift.textContent !== label) this.lift.textContent = label;
    this.board.hidden = !(near && active && map.id === 'welt');
    const remaining = Math.ceil((WHALE_DURATION - age) / 60000);
    const hint = active && (map.id === 'welt' || map.id === 'wal')
      ? 'Wolkenwal · ' + remaining + ' Min.' + (map.sky || near ? '' : ' · Stadttore')
      : '';
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
  }
}
