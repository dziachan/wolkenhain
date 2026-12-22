// Fallen im Boden (Orte in shared/wege.js). Die Wachgruppen in patrols gehen eine Strecke
// um ihren ursprünglichen Standpunkt ab: Gruppennummer → [dx,dz,Minimum,Maximum].
export const TRIALS = {
  wurzelhoehle: { name:'Dornenschlag',color:'#9fe560',patrols:{} },
  gruft: { name:'Seelenfeuer',color:'#e692ff',patrols:{8:[1,0,-12,12]} },
  korallentempel: { name:'Geysir',color:'#56ecff',patrols:{1:[0,1,-3,3]} },
  frostzitadelle: { name:'Eiszacken',color:'#a2caff',patrols:{} },
};
export const TRAP_RADIUS=1.87;
export const trapPhase=(now,i)=>(now+i*1730)%5100;
export const firing=phase=>phase>=4200 && phase<4850;
