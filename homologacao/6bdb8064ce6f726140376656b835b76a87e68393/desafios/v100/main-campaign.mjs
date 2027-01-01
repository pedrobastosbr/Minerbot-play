export const portalColors = {
 yellow: ['Amarelo', '#ffdc38'], green: ['Verde', '#42cd76'],
 blue: ['Azul', '#55aaff'], black: ['Preto', '#16191c'], red: ['Vermelho', '#ee514b']
};

export function initialMainCampaign(){
 const phase = (color, name) => ({
  id: 'branch-'+color, name, grid: {columns:6, rows:11}, objectives: [],
  components: [
   {id:color+'-entry', type:'entry', at:{x:2,y:8}, props:{facing:'north'}},
   {id:color+'-exit', type:'exit', at:{x:3,y:2}, props:{fixed:true, objectiveIds:[], destination:{kind:'complete'}}}
  ]
 });
 const phases = [phase('yellow','Galeria amarela'), phase('green','Galeria verde')];
 const positions = [[2,2],[4,4],[4,7],[0,7],[0,4]];
 return {
  schemaVersion:'2.0.0', profile:'v100-authoring-v1', rulesetVersion:'minerbot-v100',
  campaignId:'main-campaign', title:'Main Campaign', description:'', phases,
  base:{templateId:'studio-base-00', hub:{
   spawn:{x:2,y:6}, initial:'yellow',
   portals:Object.keys(portalColors).map((color,i)=>({
    color,x:positions[i][0],y:positions[i][1],phaseId:phases[i]?.id??null
   }))
  }}
 };
}

export function validHub(hub,phases){
 const cell=p=>p&&Number.isInteger(p.x)&&p.x>=0&&p.x<6&&Number.isInteger(p.y)&&p.y>=0&&p.y<11;
 if(!Array.isArray(phases)||!cell(hub?.spawn)||!Array.isArray(hub.portals)||hub.portals.length>5)return false;
 const cells=new Set(),colors=new Set(),targets=new Set();
 for(const p of [hub.spawn,...hub.portals]){
  if(!cell(p)||cells.has(p.x+','+p.y))return false;
  cells.add(p.x+','+p.y);
 }
 for(const p of hub.portals){
  if(!Object.hasOwn(portalColors,p.color)||colors.has(p.color))return false;
  colors.add(p.color);
  if(p.phaseId!==null){
   if(!phases.some(phase=>phase.id===p.phaseId)||targets.has(p.phaseId))return false;
   targets.add(p.phaseId);
  }
 }
 if(!targets.size)return hub.initial===null;
 return hub.portals.some(p=>p.color===hub.initial&&p.phaseId!==null);
}
