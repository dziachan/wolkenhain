// [x,z] in Karteneinheiten. Die ersten beiden Wachgruppen gehen je eine
// Strecke um ihren ursprünglichen Standpunkt ab [dx,dz,Minimum,Maximum].
export const TRIALS = {
  wurzelhoehle: {
    name:'Dornenschlag',color:'#9fe560',pads:[[41,86],[49,86]],
    traps:[[48,95],[54,83],[36,70],[86,70],[64,39]],
    patrols:[[1,0,-6,8],[0,1,-4,8]],
  },
  gruft: {
    name:'Seelenfeuer',color:'#e692ff',pads:[[45,83],[55,83]],
    traps:[[50,94],[40,78],[18,81],[18,57],[85,65]],
    patrols:[[1,0,-8,8],[0,1,-6,4]],
  },
  korallentempel: {
    name:'Geysir',color:'#56ecff',pads:[[49,86],[61,86]],
    traps:[[55,95],[34,77],[76,77],[55,69],[55,51]],
    patrols:[[1,0,-5,4],[0,1,-3,2]],
  },
  frostzitadelle: {
    name:'Eiszacken',color:'#a2caff',pads:[[53,106],[67,106]],
    traps:[[60,119],[60,99],[60,90],[60,75],[60,50]],
    patrols:[[1,0,-8,8],[0,1,-8,2]],
  },
};
export const PAD_RADIUS=1.65, HOLD_MS=12000, TRAP_RADIUS=1.87;
export const trapPhase=(now,i)=>(now+i*1730)%5100;
export const firing=phase=>phase>=4200 && phase<4850;
