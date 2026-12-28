// Cada par XY é uma casa, com origem no canto superior esquerdo.
// Nome, saída, coletor, caixas, depósitos, rochas e mecanismos adicionais.
// Uma caixa sem depósito correspondente já vem carregada, salvo na remessa.
const rooms=[
 ['First cargo',21,24,'27','',''],
 ['Bronze vein',31,23,'27','25','13 33'],
 ['Detour',41,14,'17','16','21 22 23 24 35 45'],
 ['East gallery',11,44,'24','34','13 23 33 43 46 47'],
 ['Elbow',41,45,'27','25','14 24 34 44 17 37'],
 ['Crossing',11,15,'37','35','24 34 44 27 47 12 32'],
 ['West ramp',31,12,'46','16','25 35 44 43 22 28'],
 ['Central shaft',41,33,'17','13','22 32 42 24 34 26 36 37'],
 ['Two fronts',21,24,'17 47','14 44','13 33 43 26 36'],
 ['Fork',41,34,'16 47','14 44','13 23 43 25 26 36 48'],
 ['Narrow yard',11,25,'37 14','35 15','24 34 44 27 47 42'],
 ['Junction',31,23,'17 46','15 43','12 22 42 34 35 36 28'],
 ['Double wall',41,35,'16 43','15 45','14 24 33 26 36 37 22'],
 ['Common axis',11,33,'27 47','25 43','12 22 32 42 16 36 38'],
 ['Silver line',21,14,'47 17','44 15','13 23 33 43 25 35 26 37'],
 ['Crossroads',31,24,'37 16','34 14','13 23 33 43 25 26 27 46'],
 ['Bridge',41,34,'17 46','16 43','23 25 26 36 37 12 32'],
 ['Rift',21,13,'47 17','43 14','12 22 32 42 24 34 35 26 37'],
 ['Three shipments',31,24,'17 37 46','14 34 44','13 23 33 43 26 27'],
 ['Bottleneck',11,33,'16 27 47','13 23 43','12 22 32 42 35 36 37'],
 ['Railway',41,15,'47 16 33','45 14 35','12 22 32 42 26 36 37'],
 ['Between pillars',21,34,'17 27 46','14 24 44','13 23 33 43 36 37 38'],
 ['Last smelter',11,23,'47 16 37','43 13 33','12 22 32 42 25 26 27 28'],
 ['Intersector freight',42,null,'27','','16 36 14 34 44 17 37',{send:true}],
 ['Receiving bay',11,45,'','25','14 24 34 44 16 36',{shop:8}],
 ['Square coupling',41,46,'24','','22 13 33 14 34 15 35',{pull:'bar',shop:8}],
 ['Round coupling',11,16,'34','','23 32 43 24 44 25 45',{pull:'ball',shop:8}],
 ['Triangular coupling',31,45,'23','','12 21 32 13 33 14 34 36',{pull:'spike',shop:8}],
 ['Magnetic field',21,15,'33','','22 32 42 23 43 24 44 26',{pull:'magnet',shop:8}],
 ['Power line',41,44,'17','14','13 23 33 43 26 36',{pipe:6}],
 ['Current leak',11,14,'47','44','13 23 33 43 25 35',{pipe:8,pulse:true}],
 ['Blackout',31,35,'17','15','14 24 34 44 26 36',{pipe:3,dark:true,shop:8}],
 ['Freight in the dark',12,null,'37','','22 32 42 23 43 26 46',{send:true,dark:true,shop:8}],
 ['Power restored',41,13,'','23','12 22 32 42 17 36',{pipe:6,pulse:true}],
 ['First bore',11,24,'27','25','14 34 44 16 36',{drill:true,shop:8}],
 ['Raw gold',41,15,'47','45','14 24 34 44 26 36',{drill:true,shop:8,pipe:6}],
 ['Buried exit',31,34,'17','14','13 23 33 43 25 35',{exitCover:true,shop:8}],
 ['Hidden drop',11,45,'27','25','14 24 34 44 16 36',{pitCover:true,shop:8}],
 ['Double excavation',41,24,'17 47','14 44','13 23 33 43 26 36',{exitCover:true,pitCover:true,shop:8}],
 ['Mine shadow',21,16,'34','','23 32 43 24 44 25 45',{pull:'ball',dark:true,shop:8,exitCover:true}],
 ['Precision cargo',41,46,'24','','13 22 33 14 34 15 35',{pull:'spike',shop:8,pitCover:true,pipe:7}],
 ['Deep vein',31,14,'37','34','13 23 33 43 26 46',{drill:true,shop:8,pitCover:true,pipe:6,pulse:true}],
 ['Reserve',11,35,'17','15','14 24 34 44 26 36',{charge:28,shop:8}],
 ['Last breath',41,24,'17 47','14 44','13 23 43 26 36',{charge:18,shop:8,exitCover:true,pipe:2}],
 ['Reactor',21,null,'27','25','13 23 33 43 16 36',{reactor:24,shop:8}],
 ['Isotopes',41,null,'47','45','13 23 33 43 26 36',{reactor:44,shop:8,pipe:6,exitCover:true}],
 ['Mixed circuit',31,14,'47 17','45 15','13 23 33 43 26 36',{reactor:44,shop:8,pitCover:true}],
 ['Dark core',11,44,'17 47','15 45','13 23 33 43 26 36',{reactor:14,shop:8,dark:true,pipe:2,pulse:true,exitCover:true}],
 ['Heart of the mine',31,44,'17 47','15 45','13 23 43 26 36 37',{reactor:14,shop:8,pipe:2,pulse:true,exitCover:true,pitCover:true,drill:true}]
];
const cells=row=>row?row.split(' ').map(Number):[];
export const settings=n=>rooms[n-2]?.[6]??{};
export function campaign(){
 const phases=rooms.map(([name,exit,pit,boxes,ore,walls,opt={}],i)=>{
  const n=i+2,id='mine-'+n,components=[],objectives=[],deliveryIds=[];
  function add(type,xy,props={}){
   const key=id+'-'+type+'-'+components.length;
   components.push({id:key,type,at:{x:Math.floor(xy/10),y:xy%10},props});
   return key;
  }
  add('entry',29,{facing:'north'});
  if(n%5===0)add('dock',52);
  if(opt.shop)add('shop',opt.shop,{facing:'east'});
  if(opt.charge)add('charger',opt.charge,{sessions:2});
  if(opt.reactor)add('charger',opt.reactor-10,{sessions:5,receiver:'east',initialCharges:0});
  if(opt.pipe){
   add('pipe',opt.pipe,{turns:0});
   add('rupture',opt.pipe+10,{turns:0,power:opt.pulse?'pulse':'on',...(opt.pulse?{interval:'2'}:{})});
  }
  const collectorId=opt.send?undefined:pit!==null?add('collector',pit,opt.pitCover?{cover:'gold'}:{}):add('collector',54);
  const deposits=cells(ore),crates=cells(boxes);
  for(let k=0;k<Math.max(deposits.length,crates.length);k++){
   const radioactive=!!opt.reactor&&k===0;
   const cargo={deliveryId:id+'-load-'+k,ore:radioactive?'radioactive':n<11?'bronze':n<21?'silver':'gold'};
   if(!opt.send)deliveryIds.push(cargo.deliveryId);
   if(deposits[k])add('ore',deposits[k],{...cargo,...(opt.drill&&!radioactive?{rock:true}:{})});
   if(crates[k])add('crate',crates[k],{mobility:n<26?'push-only':'official',
    cargo:deposits[k]||opt.send?null:cargo,sockets:radioactive?[null,'bar',null,'bar']:opt.pull?[null,null,opt.pull==='magnet'?null:opt.pull,null]:['ball','spike','bar','bar'],
    magnets:[],...(radioactive?{radioactive:true}:{})});
  }
  if(deliveryIds.length)objectives.push({id:id+'-goal',type:'delivery',collectorId,deliveryIds});
  add('exit',exit,{objectiveIds:objectives.map(o=>o.id),destination:n===50?{kind:'complete'}:{kind:'phase',phaseId:'mine-'+(n+1)},...(opt.exitCover?{cover:'gold'}:{})});
  for(const xy of cells(walls))add('wall',xy,{material:'obsidian'});
  return {id,name,components,objectives,grid:{columns:6,rows:11},environment:{dark:!!opt.dark,requiresMagneticDelivery:false}};
 });
 return {schemaVersion:'2.0.0',profile:'v100-authoring-v1',rulesetVersion:'minerbot-v100',campaignId:'classic-2',title:'Classic',description:'',base:{templateId:'official-base-v100'},phases};
}

export const stations={
 3:26,5:27,7:38,9:18,10:35,11:24,12:26,13:25,14:34,15:44,
 16:16,17:35,18:35,19:15,20:55,21:34,22:44,23:15,24:14,25:24,
 26:17,27:16,28:46,29:16,30:37,31:24,32:34,33:25,34:35,35:25,
 36:35,37:46,38:24,39:17,40:46,41:26,42:26,43:24
};

export const firstAccess={name:'First access',entry:{x:2,y:9},down:{x:3,y:1}};
export function classicDraft(previous){
 const original=campaign();
 const source=structuredClone(previous??original);
 if(source.base.templateId==='classic-base-00')return source;
 source.base={templateId:'classic-base-00'};
 const used=new Set([source.campaignId]);
 for(const phase of source.phases){
  used.add(phase.id);
  for(const piece of phase.components){
   used.add(piece.id);
   used.add(piece.props.deliveryId??piece.props.cargo?.deliveryId);
  }
  for(const goal of phase.objectives)used.add(goal.id);
 }
 const freshId=prefix=>{
  let id=prefix,n=1;
  while(used.has(id))id=prefix+'-'+n++;
  used.add(id);
  return id;
 };
 for(const phase of source.phases){
  const template=original.phases.find(p=>p.id===phase.id);
  if(!template)continue;
  const n=Number(phase.id.slice(5));
  for(const wall of phase.components.filter(c=>c.type==='wall'&&c.props.material==='obsidian')){
   if(template.components.some(c=>c.id===wall.id&&c.type==='wall'&&c.props.material==='obsidian'&&c.at.x===wall.at.x&&c.at.y===wall.at.y&&c.props.rotation===wall.props.rotation)){
    wall.type='fragile';delete wall.props.material;
   }
  }
  const charger=phase.components.find(c=>c.type==='charger');
  if(stations[n]&&!charger&&!template.components.some(c=>c.type==='charger')){
   const xy=stations[n],at={x:Math.floor(xy/10),y:xy%10};
   if(!phase.components.some(c=>c.at.x===at.x&&c.at.y===at.y))phase.components.push({id:freshId(phase.id+'-station'),type:'charger',at,props:{sessions:n<10||n%5===0?2:1}});
  }
  if(n===44&&charger&&charger.props.sessions===2)charger.props.sessions=1;
 }
 const id=freshId('mine-1');
 source.phases.unshift({id,name:firstAccess.name,grid:{columns:6,rows:11},objectives:[],components:[
  {id:freshId('first-entry'),type:'entry',at:{...firstAccess.entry},props:{facing:'north'}},
  {id:freshId('first-exit'),type:'exit',at:{...firstAccess.down},props:{objectiveIds:[],destination:{kind:'phase',phaseId:source.phases[0].id}}}
 ]});
 return source;
}

export function initialClassicMission(){
 const source=classicDraft();
 source.campaignId='classic-master-draft';
 source.title='Classic Mission';
 return source;
}
