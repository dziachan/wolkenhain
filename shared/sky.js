import { smoothstep } from './rng.js';

// Die Schaltfläche und der Server nutzen dieselbe Reichweite.
export function nearLift(map, x, z) {
  return map.lifts?.some(a => Math.hypot(a.x - x, a.z - z) < 5.5) ?? false;
}

// Dasselbe Profil für Bodengitter, Brücken und Kamera.
export const ISLES = [
  [60, 99, 16, 'Windhafen'], [60, 59, 14, 'Sonnenterrasse'],
  [20, 59, 15, 'Perlengarten'], [100, 59, 15, 'Donnerfels'], [60, 18, 16, 'Sternwarte'],
  [102, 20, 12, 'Himmelsaltar'],
];
export const BRIDGES = [[60,83,60,73], [35,59,46,59], [74,59,85,59], [60,45,60,34], [102,46,102,31]];
export const WHALE_PERIOD = 3 * 3600000, WHALE_DURATION = 18 * 60000;
export function whaleAt(t) {
  const a = t / WHALE_DURATION * Math.PI * 2;
  return { x:160 + 113 * Math.sin(a), z:160 + 92 * Math.cos(a), yaw:Math.atan2(113*Math.cos(a), -92*Math.sin(a)) };
}
export function buildSky(GameMap, id) {
  const wal = id === 'wal';
  const m = new GameMap(id, wal ? 'Rücken des Wolkenwals' : 'Die Himmelsgärten', 120, 120);
  m.sky = true;
  m.theme = 'sky';
  m.heightAt = wal ? (x,z) => 8 - .004*(x-60)**2 - .0015*(z-60)**2
    : (x,z) => 3 + 7*smoothstep(72,86,158-z) + 8*smoothstep(111,126,158-z)
      + .36*Math.sin(x*.31)*Math.cos(z*.27);
  m.respawn = { x:60, z:wal ? 89 : 102 };
  m.lifts = [{ x:60, z:m.respawn.z+4 }];
  m.landmarks = [];
  for(let j=0;j<m.h;j++) for(let i=0;i<m.w;i++) {
    const x=i+.5,z=j+.5;
    const land = wal ? ((x-60)/22)**2+((z-60)/41)**2 <= 1
      : ISLES.some(([a,b,r]) => Math.hypot(x-a,z-b)<=r);
    const bridge = !wal && BRIDGES.some(([a,b,c,d]) =>
      x>=a-2 && x<=c+2 && z>=Math.min(b,d)-2 && z<=Math.max(b,d)+2);
    if(land || bridge) m.grid[j*m.w+i]=1;
  }
  m.surface = m.grid.slice();
  m.voidAt = (x,z) => !m.surface[Math.floor(z)*m.w+Math.floor(x)];
  if (wal) {
    m.spawns = [{mob:'brandgeist',x:60,z:66,r:12,n:9},{mob:'orkan',x:60,z:39,r:0,n:1}];
    return m;
  }
  m.npcs.push({ npc:'avia', x:56, z:98, f:.7 });
  for (const [x,z] of [[56,88],[66,93],[72,100],[64,69],[44,59],[29,54],[18,66],[74,59],[89,62],[54,25]])
    m.npcs.push({npc:'g_windkelch',x,z,f:0});
  m.landmarks = ISLES.map(([x,z,,name],i)=>({x:x+[8,7,-6,6,0,0][i],z:z-(i>=4?7:4),t:'insel'+i,name}));
  m.spawns = [['wolkenkind',60,60,12,9],['windwolf',19,59,12,9],['donnerhueter',101,59,12,9],
    ['sterngeist',60,19,13,11], ['seraphel',102,21,1,1]].map(([mob,x,z,r,n])=>({mob,x,z,r,n}));
  return m;
}
