import {pipeTypes,orientations,addPipes,pipePowerModes,pipeIntervals} from './pipes.mjs';
import {TOOLS,catalogTools,toolCapacity} from './runtime/equipment.mjs';
export {squareCoupling} from './runtime/battery.mjs';
import {CRATE_SOCKETS,squareCoupling} from './runtime/battery.mjs';
import {gateAvailable,newGame,HOME_PADS} from './runtime/world.mjs';
export {insideBase,gateAvailable,workshopOffer} from './runtime/world.mjs';
export const V100_PROFILE='v100-authoring-v1';
export const chargerSessionLimit=profile=>profile===V100_PROFILE?5:4;
export const minerals=['bronze','silver','gold','radioactive'];
export const terrain={wall:'obsidian',fragile:'gravel'};
export function receiverAt(c){
 if(c.type!=='charger'||!c.props.receiver)return null;
 const [dx,dy]=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[c.props.receiver]??[0,0];
 return {x:c.at.x+dx,y:c.at.y+dy};
}
export const ROCK_TYPES=['wall','fragile'];
export const PHASE_THEMES={classic:'Clássico',vegetation:'Vegetação'};
export const VEGETATION_TYPES=['fern','sprout','ivy','moss'];
// Positions use cell centers as integers. Half-cell offsets reach the board edges.
export const isPlantPosition=(x,y)=>Number.isFinite(x)&&x>=-.5&&x<=5.5&&Number.isFinite(y)&&y>=-.5&&y<=10.5;
export const pairLetters=['A','B','C','D'];
export const freeLetter=p=>pairLetters.find(letter=>!p.components.some(c=>c.type==='internal'&&c.props.letter===letter));
export const V100_TYPES=['entry','exit','internal','collector','crate','wall','charger','hazard',...pipeTypes,'wreck','shop','dock','ore','fragile','tool',...VEGETATION_TYPES];
export const V100_LABELS={internal:'Portal interno',entry:'Entrada',exit:'Saída',collector:'Coletor',crate:'Carrinho',wall:'Rocha',charger:'Recarga',hazard:'Conduíte elétrico',pipe:'Cano reto',elbow:'Curva 90°',tee:'Conexão em T',cross:'Conexão em cruz',rupture:'Cano com choque',wreck:'Robô avariado',shop:'Oficina',dock:'Portal H · Base',ore:'Minério solto',fragile:'Rocha frágil',tool:'Ferramenta',fern:'Samambaia',sprout:'Broto',ivy:'Hera',moss:'Musgo'};
export const WRECK_MODELS={original:'Original',crushed:'Amassado',burnt:'Queimado'};
export const V100_TOOLS=catalogTools;
export const readableTools=[...V100_TOOLS,'ball','spike'];
export const V100_TOOL_LABELS=Object.fromEntries(Object.entries(TOOLS).map(([k,v])=>[k,v.name]));
const baseline=newGame();
export const openBaseId='studio-base-00';
export const classicBaseId='classic-base-00';
export const usesBaseZero=source=>[openBaseId,classicBaseId].includes(source.base?.templateId);
export const phaseOffset=source=>source.profile===V100_PROFILE&&!usesBaseZero(source)?2:1;
export const phaseLimit=()=>50;
const reservePads=[{x:2,y:8},{x:2,y:9},{x:1,y:9}];
export function baseStations(base){
 if(!base.charger)return [];
 return [{...base.charger,charges:base.charges},...(base.extraChargers??reservePads.map(p=>({...p,charges:0})))];
}
export function officialBase(source){
 const base={...structuredClone(baseline.floors[0]),dock:{x:1,y:5}};
 if(source&&usesBaseZero(source))Object.assign(base,{name:'00 · Base',required:[],crates:[],dock:{...HOME_PADS[0]},
  extraChargers:reservePads.map(p=>({...p,charges:4}))});
 if(source?.base?.offers)base.shop.offers=structuredClone(source.base.offers);
 const sessions=source?.base?.chargerSessions;
 const layout=source?.base?.layout;
 if(layout){
  for(const key of ['shop','collector','down','dock']){
   if(layout[key]===null)delete base[key];
   else Object.assign(base[key],layout[key]);
  }
  if(base.shop?.x===1&&source.base.gates)base.shop.facing='east';
  if(layout.extraCollectors?.length)base.extraCollectors=structuredClone(layout.extraCollectors);
  const defaults=baseStations(base);
  base.charger=layout.chargers[0]?{...layout.chargers[0]}:null;
  base.charges=base.charger?(sessions?.[0]??base.charges):0;
  base.extraChargers=layout.chargers.slice(1).map((at,i)=>({...at,charges:sessions?.[i+1]??defaults[i+1]?.charges??4}));
  base.walls=structuredClone(layout.walls);
  base.plants=layout.plants.map(at=>({...at,sprite:0}));
 }else if(sessions){
  base.charges=sessions[0];
  base.extraChargers=reservePads.map((pad,i)=>({...pad,charges:sessions[i+1]}));
 }
 return base;
}
export function baseLayout(source){
 if(source.base.layout)return structuredClone(source.base.layout);
 const base=officialBase(source),point=({x,y})=>({x,y});
 return {spawn:point(baseline),shop:point(base.shop),collector:point(base.collector),
  down:point(base.down),dock:point(base.dock),chargers:baseStations(base).map(point),walls:[],plants:[]};
}
export const GATE_COLORS=['yellow','green','blue','red','black','white'];
export function baseGates(source){
 return structuredClone(source.base.gates??[{color:'yellow',at:baseLayout(source).dock,name:'',open:true,module:'auto'}]);
}
export function unlockProblem(gates){
 const byColor=new Map(gates.map(g=>[g.color,g]));
 for(const gate of gates){
  if(!Object.hasOwn(gate,'requires'))continue;
  const list=gate.requires;
  if(gate.open||!Array.isArray(list)||!list.length||list.length>=gates.length||
     new Set(list).size!==list.length||list.some(c=>!byColor.has(c)||c===gate.color))
   return 'Escolha outros portais da Base como destinos.';
 }
 const visiting=new Set(),done=new Set();
 function cycle(color){
  if(done.has(color))return false;
  if(visiting.has(color))return true;
  visiting.add(color);
  if(byColor.get(color).requires?.some(cycle))return true;
  visiting.delete(color);
  done.add(color);
  return false;
 }
 return gates.some(g=>cycle(g.color))?'Essa regra criaria um ciclo de desbloqueios. Escolha outro portal.':'';
}
export function validBaseLayout(base){
 if(base.layout===undefined&&base.gates!==undefined)base={...base,layout:baseLayout({base})};
 const layout=base.layout;
 if(!plain(layout)||Object.keys(layout).length!==8+Number(Object.hasOwn(layout,'extraCollectors'))||
    !Array.isArray(layout.chargers)||layout.chargers.length>40||
    (!base.gates&&(layout.chargers.length!==4||!layout.shop||!layout.collector||layout.extraCollectors!==undefined))||
    (layout.extraCollectors!==undefined&&(!layout.collector||!Array.isArray(layout.extraCollectors)||layout.extraCollectors.length>39))||
    !Array.isArray(layout.walls)||!Array.isArray(layout.plants)||layout.walls.length+layout.plants.length>66)return false;
 const valid=p=>plain(p)&&Object.keys(p).length===2&&Number.isInteger(p.x)&&p.x>=0&&p.x<6&&Number.isInteger(p.y)&&p.y>=0&&p.y<11;
 const key=p=>p.x+','+p.y;
 const occupied=new Set(officialBase({base:{templateId:base.templateId}}).crates.map(key));
 const {spawn,shop,collector,down,dock,chargers,walls,plants}=layout;
 if(!valid(spawn)||!valid(dock)||!valid(down))return false;
 if(base.gates!==undefined){
  const gates=base.gates;
  if(!Array.isArray(gates)||!gates.length||gates.length>GATE_COLORS.length)return false;
  const colors=new Set();
  for(const [index,gate] of gates.entries()){
   if(!plain(gate))return false;
   const hasPhases=Object.hasOwn(gate,'phases');
   if(hasPhases&&(!index||!Array.isArray(gate.phases)||!gate.phases.length||gate.phases.length>50))return false;
   if(Object.keys(gate).length!==(hasPhases?6:5)+Number(Object.hasOwn(gate,'requires'))||!GATE_COLORS.includes(gate.color)||colors.has(gate.color)||
     !valid(gate.at)||typeof gate.open!=='boolean'||typeof gate.name!=='string'||gate.name.length>60||
     !['auto','east','west','north','south'].includes(gate.module)||occupied.has(key(gate.at)))return false;
   colors.add(gate.color);
   if(index!==0)occupied.add(key(gate.at));
  }
  if(key(gates[0].at)!==key(dock)||!gates.some(g=>g.open)||unlockProblem(gates))return false;
 }
 for(const p of [...(shop===null?[]:[shop]),...(collector===null?[]:[collector]),...(layout.extraCollectors??[]),...(base.gates?[]:[down]),dock,...chargers,...walls,...plants]){
  if(!valid(p)||occupied.has(key(p)))return false;
  occupied.add(key(p));
 }
 return !occupied.has(key(spawn))||chargers.some(p=>key(p)===key(spawn));
}
function emptyRoom(name,x,y){
 const entry={x,y,turns:0};
 return {name,up:entry,entry,crates:[],walls:[],fragile:[],looseOre:[],hazards:[],required:[],charges:0,tools:[],portals:[]};
}
export function oldBase(number=51){
 const old=emptyRoom(String(number).padStart(2,'0')+' · Old Base',3,9);
 Object.assign(old,{theme:'vegetation',charger:{x:1,y:2},charges:2,
  extraChargers:[{x:2,y:2,charges:3},{x:3,y:2,charges:1},{x:4,y:2,charges:4}],
  shop:{x:1,y:6,facing:'east'},collector:{x:1,y:4},
  checkpoints:[4,5,6,7].map(y=>({x:4,y,module:'west'})),
  walls:[{x:0,y:1},{x:5,y:1},{x:0,y:9},{x:1,y:9},{x:5,y:8}].map(p=>({...p,ore:'obsidian'}))});
 return old;
}
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const FACING=['north','east','south','west'],ORE={bronze:'B',silver:'S',gold:'G'};
export function defaultV100Props(type){if(pipeTypes.includes(type))return {turns:0};if(VEGETATION_TYPES.includes(type))return {};return structuredClone({internal:{letter:'A',singleUse:false},entry:{facing:'north'},exit:{objectiveIds:[],destination:{kind:'complete'}},collector:{},crate:{mobility:'official',cargo:null,sockets:[...CRATE_SOCKETS],magnets:[]},wall:{},charger:{sessions:1},hazard:{},wreck:{charge:22},shop:{facing:'east'},dock:{},ore:{ore:'silver',deliveryId:'unassigned'},fragile:{},tool:{tool:'magnet',uses:1}}[type]);}
// Project one mission into the existing compiler's single sequence. IDs and
// automatic/fixed destinations are local to this sequence, even when IDs repeat.
export function missionSource(source,index){
 const gates=source.base.gates;
 if(!gates)return source;
 const phases=index?gates[index].phases:source.phases;
 const base={...source.base,gates:gates.map(({phases,...gate})=>gate)};
 return {...source,base,phases};
}
export function validateV100Campaign(source){
 const issues=[],add=(code,path,message,extra={})=>{if(issues.length<100)issues.push({code,severity:'error',path,message,...extra});},record=(v,keys,path,optional=[])=>{if(!plain(v)){add('OBJECT_REQUIRED',path,'Objeto de dados obrigatório.');return false;}for(const k of keys)if(!Object.hasOwn(v,k))add('FIELD_REQUIRED',path+'/'+k,'Campo obrigatório.');for(const k of Object.keys(v))if(!keys.includes(k)&&!optional.includes(k))add('FIELD_UNKNOWN',path+'/'+k,'Campo não permitido.');return true;},one=(v,a,path)=>{if(!a.includes(v))add('VALUE_UNSUPPORTED',path,'Valor não suportado.');},text=(v,min,max,path)=>{if(typeof v!=='string'||[...v].length<min||[...v].length>max)add('STRING_INVALID',path,'Texto fora dos limites.');},integer=(v,min,max,path)=>{if(!Number.isInteger(v)||v<min||v>max)add('VALUE_UNSUPPORTED',path,'Número fora dos limites.');};
 try{
 if(JSON.stringify(source).length>1024*1024){add('CONTENT_TOO_LARGE','','Campanha excede 1 MiB.');return {ok:false,issues};}
 if(!record(source,['schemaVersion','profile','rulesetVersion','campaignId','title','description','base','phases'],''))return {ok:false,issues};
 one(source.profile,[V100_PROFILE],'/profile');one(source.schemaVersion,['2.0.0'],'/schemaVersion');one(source.rulesetVersion,['minerbot-v100'],'/rulesetVersion');text(source.title,1,100,'/title');text(source.description,0,2000,'/description');
 function validateOffers(offers,path){
  if(offers===undefined||!record(offers,[],path,readableTools))return;
  for(const [type,offer] of Object.entries(offers)){
   const row=path+'/'+type;
   if(!record(offer,['stock','price','repairCost'],row))continue;
   if(offer.stock!==null)integer(offer.stock,0,99999,row+'/stock');
   for(const key of ['price','repairCost'])integer(offer[key],0,99999,row+'/'+key);
  }
 }
 if(record(source.base,['templateId'],'/base',['offers','chargerSessions','layout','gates']))one(source.base.templateId,['official-base-v100',openBaseId,classicBaseId],'/base/templateId');
 if((source.base?.layout!==undefined||source.base?.gates!==undefined)&&!validBaseLayout(source.base))add('VALUE_UNSUPPORTED','/base/layout','Revise as posições da Base.');
 validateOffers(source.base?.offers,'/base/offers');
 const sessions=source.base?.chargerSessions;
 if(sessions!==undefined){
  if(!Array.isArray(sessions)||sessions.length!==(source.base.layout?.chargers?.length??4))add('ARRAY_LIMIT','/base/chargerSessions','Configure uma reserva por carregador da Base.');
  else sessions.forEach((n,i)=>integer(n,0,5,'/base/chargerSessions/'+i));
 }
 const ids=new Set(['official-base-v100','base-ore']),id=(v,path,extra={})=>{if(typeof v!=='string'||!ID.test(v)){add('ID_INVALID',path,'Identificador inválido.',extra);return;}if(ids.has(v))add('ID_DUPLICATE',path,'Identificador repetido ou reservado.',extra);ids.add(v);};id(source.campaignId,'/campaignId');
 if(!Array.isArray(source.phases)||source.phases.length<1||source.phases.length>phaseLimit(source)){add('ARRAY_LIMIT','/phases','Use de 1 a '+phaseLimit(source)+' fases além da Base oficial.');return {ok:false,issues};}
 for(const [i,p]of source.phases.entries()){
  const path='/phases/'+i,ctx={phaseId:p?.id};if(!record(p,['id','name','grid','components','objectives'],path,['environment']))continue;id(p.id,path+'/id',ctx);text(p.name,1,80,path+'/name');if(record(p.grid,['columns','rows'],path+'/grid')){one(p.grid.columns,[6],path+'/grid/columns');one(p.grid.rows,[11],path+'/grid/rows');}
  if(p.environment!==undefined&&record(p.environment,['dark','requiresMagneticDelivery'],path+'/environment',['theme'])){
   if(p.environment.theme!==undefined)one(p.environment.theme,Object.keys(PHASE_THEMES),path+'/environment/theme');
   for(const k of ['dark','requiresMagneticDelivery'])if(typeof p.environment[k]!=='boolean')add('VALUE_UNSUPPORTED',path+'/environment/'+k,'Use verdadeiro ou falso.');
  }
  if(!Array.isArray(p.components)||p.components.length>66||!Array.isArray(p.objectives)||p.objectives.length>66){add('ARRAY_LIMIT',path,'Limite de componentes ou objetivos.');continue;}
  const cells=new Map(),plates=new Set(),deliveries=new Set();
  for(const [j,c]of p.components.entries()){
   const cp=path+'/components/'+j,here={...ctx,componentId:c?.id,cell:c?.at};if(!record(c,['id','type','at','props'],cp))continue;id(c.id,cp+'/id',here);one(c.type,V100_TYPES,cp+'/type');
   if(record(c.at,['x','y'],cp+'/at')){
    if(VEGETATION_TYPES.includes(c.type)){
     if(!isPlantPosition(c.at.x,c.at.y))add('CELL_OUT_OF_BOUNDS',cp+'/at','A planta precisa ficar dentro do tabuleiro.',here);
    }else{
     integer(c.at.x,0,5,cp+'/at/x');integer(c.at.y,0,10,cp+'/at/y');
     const key=c.at.x+','+c.at.y;
     if(cells.has(key)||(c.type!=='crate'&&plates.has(key)))add('CELL_OCCUPIED',cp+'/at','Dois componentes na mesma célula.',here);
     cells.set(key,c.type);
    }
   }
   const fields=pipeTypes.includes(c.type)?['turns']:VEGETATION_TYPES.includes(c.type)?[]:{internal:['letter','singleUse'],entry:['facing'],exit:['objectiveIds','destination'],collector:[],crate:['mobility','cargo','sockets','magnets'],wall:[],charger:['sessions'],hazard:[],wreck:['charge'],shop:[],dock:[],ore:['ore','deliveryId'],fragile:[],tool:['tool','uses']}[c.type];if(!fields||!record(c.props,fields,cp+'/props',['internal','collector'].includes(c.type)?['cover']:['entry','dock'].includes(c.type)?['module']:c.type==='exit'?['module','fixed','activation','selected','cover']:c.type==='ore'?['rock']:c.type==='charger'?['receiver','initialCharges']:c.type==='crate'?['finish','radioactive']:c.type==='shop'?['facing','offers']:c.type==='wreck'?['model','rotation']:ROCK_TYPES.includes(c.type)?['rotation','material']:VEGETATION_TYPES.includes(c.type)?['layer']:c.type==='rupture'?['power','interval']:[]))continue;
   const props=c.props,ref=(value)=>{id(value,cp+'/props/deliveryId',here);deliveries.add(value);};
   if(VEGETATION_TYPES.includes(c.type)&&props.layer!==undefined)one(props.layer,['below','above'],cp+'/props/layer');
   if(c.type==='shop')validateOffers(props.offers,cp+'/props/offers');
   if(c.type==='entry'||c.type==='shop'&&props.facing!==undefined)one(props.facing,FACING,cp+'/props/facing');
   if(['entry','exit','dock'].includes(c.type)&&props.module!==undefined)one(props.module,FACING,cp+'/props/module');
   if(['collector','exit','internal'].includes(c.type)&&props.cover!==undefined)one(props.cover,['gravel',...minerals],cp+'/props/cover');
   if(c.type==='internal'){
    one(props.letter,pairLetters,cp+'/props/letter');
    one(props.singleUse,[true,false],cp+'/props/singleUse');
   }
   if(c.type==='exit'){
    const d=props.destination;
    const target=source.phases[i+1]?.id;
    if(props.fixed!==undefined)one(props.fixed,[true],cp+'/props/fixed');
    if(props.activation!==undefined)one(props.activation,['always','selected'],cp+'/props/activation');
    if(!plain(d)||!(d.kind==='complete'?Object.keys(d).length===1&&(props.fixed||!target):
     d.kind==='phase'&&Object.keys(d).length===2&&d.phaseId!==p.id&&source.phases.some(q=>q.id===d.phaseId)&&(props.fixed||d.phaseId===target)))
     add('PHASE_DESTINATION_INVALID',cp+'/props/destination','Escolha outra fase existente ou EXIT.',here);
   }
   if(c.type==='crate'){if(props.finish!==undefined)integer(props.finish,0,11,cp+'/props/finish');one(props.mobility,['official','push-only'],cp+'/props/mobility');if(props.cargo!==null&&record(props.cargo,['deliveryId','ore'],cp+'/props/cargo')){one(props.cargo.ore,minerals,cp+'/props/cargo/ore');ref(props.cargo.deliveryId);}if(!Array.isArray(props.sockets)||props.sockets.length!==4||props.sockets.some(x=>![null,'bar','ball','spike'].includes(x)))add('VALUE_UNSUPPORTED',cp+'/props/sockets','Configure os quatro encaixes.');if(!Array.isArray(props.magnets)||props.magnets.length>4||new Set(props.magnets).size!==props.magnets.length||props.magnets.some(x=>!Number.isInteger(x)||x<0||x>3))add('VALUE_UNSUPPORTED',cp+'/props/magnets','Lados magnéticos inválidos.');}
   if(c.type==='ore'){if(props.rock!==undefined)one(props.rock,[true],cp+'/props/rock');one(props.ore,minerals,cp+'/props/ore');ref(props.deliveryId);}
   if(c.type==='rupture'){
    if(props.power!==undefined)one(props.power,pipePowerModes,cp+'/props/power');
    if(props.interval!==undefined)one(props.interval,pipeIntervals,cp+'/props/interval');
   }
   if(pipeTypes.includes(c.type))integer(props.turns,0,orientations(c.type)-1,cp+'/props/turns');
   if(ROCK_TYPES.includes(c.type)&&props.material!==undefined)one(props.material,[terrain[c.type]],cp+'/props/material');
   if(c.type==='crate'&&props.radioactive!==undefined){
    one(props.radioactive,[true],cp+'/props/radioactive');
    if(props.sockets.filter(Boolean).length!==2||props.magnets.length)add('VALUE_UNSUPPORTED',cp+'/props','A caixa radioativa precisa de dois encaixes.',here);
   }
   if(c.type==='charger'&&props.initialCharges!==undefined){
    integer(props.initialCharges,0,5,cp+'/props/initialCharges');
    if(!props.receiver)add('INVALID_VALUE',cp+'/props/initialCharges','Cargas iniciais exigem uma placa receptora.',here);
   }
   if(c.type==='charger'&&props.receiver!==undefined){
    one(props.receiver,FACING,cp+'/props/receiver');
    const {x,y}=receiverAt(c),key=x+','+y;
    if(x<0||x>5||y<0||y>10||plates.has(key)||(cells.has(key)&&cells.get(key)!=='crate'))add('CELL_OCCUPIED',cp+'/props/receiver','A placa precisa de uma casa livre ou com uma caixa.',here);
    plates.add(key);
   }
   if(c.type==='charger')integer(props.sessions,1,chargerSessionLimit(source.profile),cp+'/props/sessions');
   if(c.type==='wreck'){
    integer(props.charge,0,53,cp+'/props/charge');
    if(props.model!==undefined)one(props.model,Object.keys(WRECK_MODELS),cp+'/props/model');
    if(props.rotation!==undefined)one(props.rotation,[0,90,180,270],cp+'/props/rotation');
   }
   if(ROCK_TYPES.includes(c.type)&&props.rotation!==undefined)one(props.rotation,[0,90,180,270],cp+'/props/rotation');
   if(c.type==='tool'){one(props.tool,readableTools,cp+'/props/tool');integer(props.uses,0,toolCapacity(props.tool),cp+'/props/uses');}
   if(c.type==='shop'){const [dx,dy]=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[props.facing??'east']??[1,0];if(c.at.x+dx<0||c.at.x+dx>5||c.at.y+dy<0||c.at.y+dy>10)add('CELL_OUT_OF_BOUNDS',cp+'/at','A entrada da oficina precisa ficar dentro da grade. Gire a oficina ou mude sua posição.',here);}
  }
  for(const letter of pairLetters){
   const pair=p.components.filter(c=>c?.type==='internal'&&c.props?.letter===letter);
   if(pair.length&&(pair.length!==2||pair[0].props.singleUse!==pair[1].props.singleUse))
    add('INTERNAL_PAIR_INVALID',path+'/components','O par '+letter+' precisa de duas pontas com o mesmo modo de uso.',ctx);
  }
  for(const type of ['entry','collector','shop','dock']){
   const count=p.components.filter(c=>c?.type===type).length;
   const required=type==='entry'||(type==='collector'&&p.objectives.length>0);
   if(required&&count!==1)add('COMPONENT_CARDINALITY',path+'/components','A fase precisa de exatamente um componente do tipo '+type+'.',ctx);
   else if(count>1)add('COMPONENT_CARDINALITY',path+'/components','Use no máximo um componente do tipo '+type+'.',ctx);
  }
  const claimed=new Set();for(const [j,o]of p.objectives.entries()){const op=path+'/objectives/'+j;if(!record(o,['id','type','collectorId','deliveryIds'],op))continue;id(o.id,op+'/id',ctx);one(o.type,['delivery'],op+'/type');if(!p.components.some(c=>c.id===o.collectorId&&c.type==='collector'))add('OBJECTIVE_COLLECTOR_NOT_FOUND',op,'Coletor do objetivo não encontrado.',ctx);if(!Array.isArray(o.deliveryIds)||o.deliveryIds.length<1||o.deliveryIds.length>66){add('ARRAY_LIMIT',op,'Objetivo precisa de entregas.');continue;}for(const d of o.deliveryIds){if(!deliveries.has(d))add('OBJECTIVE_DELIVERY_NOT_FOUND',op,'Entrega não encontrada.',ctx);if(claimed.has(d))add('DELIVERY_REUSED',op,'Entrega repetida.',ctx);claimed.add(d);}}
  if(p.components.some(c=>c.type==='crate'&&!c.props.radioactive&&c.props.cargo?.ore==='radioactive'&&claimed.has(c.props.cargo.deliveryId)))
   add('ENERGY_SETUP',path+'/components','Uma caixa comum não fornece energia para o objetivo.',ctx);
  if(p.components.some(c=>{const cargo=c.type==='ore'?c.props:c.props.cargo;return cargo?.ore==='radioactive'&&claimed.has(cargo.deliveryId);})&&
     (!p.components.some(c=>c.type==='crate'&&c.props.radioactive)||!p.components.some(c=>c.type==='charger'&&c.props.receiver))){
   add('ENERGY_SETUP',path+'/components','Para exigir radioativo, configure uma caixa especial e uma recarga com receptor.',ctx);
  }
  const exits=p.components.filter(c=>c.type==='exit');
  if(!exits.length)add('COMPONENT_CARDINALITY',path+'/components','A fase precisa de pelo menos um componente do tipo exit.',ctx);
  if(exits.filter(c=>!c.props.fixed).length>1||exits.filter(c=>c.props.destination?.kind==='complete').length>1)
   add('PORTAL_DUPLICATE',path,'Use no máximo uma saída automática e um EXIT por fase.',ctx);
  for(const {props,id:componentId} of exits){
   const ids=props.objectiveIds,selected=props.selected;
   if(!Array.isArray(ids)||ids.length!==p.objectives.length||new Set(ids).size!==ids.length||ids.some(id=>!p.objectives.some(o=>o.id===id)))
    add('EXIT_OBJECTIVES_INVALID',path,'Revise os objetivos da fase.',{...ctx,componentId});
   if(props.activation==='selected'?(!Array.isArray(selected)||!selected.length||selected.length>66||new Set(selected).size!==selected.length||selected.some(id=>!claimed.has(id))):selected!==undefined)
    add('EXIT_OBJECTIVES_INVALID',path,'Selecione entregas obrigatórias para esta saída.',{...ctx,componentId});
  }
 }
 if(Array.isArray(source.base?.gates)&&source.base.gates.length<=6){
  for(const [index,gate] of source.base.gates.entries()){
   if(!index||!gate?.phases)continue;
   const result=validateV100Campaign(missionSource(source,index));
   for(const issue of result.issues){
    if(issues.length>=100)break;
    issues.push({...issue,missionIndex:index,path:'/base/gates/'+index+issue.path});
   }
  }
 }
 }catch{add('CONTENT_INVALID','','Conteúdo inválido.');}
 return {ok:issues.length===0,issues};
}
export function compileV100Campaign(source,{preserveIds=false,hub=true}={}){
 const validation=validateV100Campaign(source);if(!validation.ok)return validation;
 if(!hub||!source.base.gates)return compileSequence(source,preserveIds);
 const gates=source.base.gates;
 const reachable=new Set();
 for(let i=0;i<gates.length;i++){
  gates.forEach((gate,index)=>{
   if((!index||gate.phases)&&gateAvailable(gate,reachable))reachable.add(gate.color);
  });
 }
 const missing=gates.findIndex((gate,index)=>(!index||gate.phases)&&!reachable.has(gate.color));
 if(missing>=0)return {ok:false,issues:[{code:'MISSION_UNREACHABLE',severity:'error',path:'/base/gates/'+missing,message:'Há uma missão sem acesso. Revise os desbloqueios e as missões sem fases na Base.'}]};
 // Keep a single world, inventory and ledger. Only floor references and local
 // identifiers need translating when independent sequences share that world.
 const state=structuredClone(baseline),base=officialBase(source);
 state.floors=[base];state.phaseIds=['official-base-v100'];
 state.campaign={profile:V100_PROFILE,id:source.campaignId};
 state.hub=[];state.completed=false;state.docks=[0];state.unlocked=0;
 state.classicEnergy=source.base.templateId===classicBaseId;
 if(source.base.layout)Object.assign(state,source.base.layout.spawn);
 base.name='Base';base.portals=[];delete base.down;
 if(base.plants?.length)base.theme='vegetation';
 gates.forEach((gate,index)=>{
  const {at,color,module,name,requires=[],open}=gate;
  const first=state.floors.length;
  const portal={...at,color,module,name,requires:[...requires],open,first:index&&!gate.phases?null:first,done:false};
  state.hub.push(portal);
  if(!portal.first)return;
  const mission=missionSource(source,index);
  // A Studio mission ends at EXIT, including a copy of the Classic maps.
  mission.base.templateId=openBaseId;
  const local=compileSequence(mission,preserveIds).state;
  const key=id=>index+':'+id;
  for(const [i,f] of local.floors.slice(1).entries()){
   f.mission=index;f.number=i+1;
   const label=name||({yellow:'Amarela',green:'Verde',red:'Vermelha',blue:'Azul',white:'Branca',black:'Preta'})[color];
   f.name=label+' · '+f.name;
   for(const item of [...f.crates,...f.looseOre,...f.walls,...f.fragile]){
    if(item.deliveryId)item.deliveryId=key(item.deliveryId);
    if(item.id)item.id=key(item.id);
   }
   f.required=f.required.map(key);
   for(const exit of f.portals){
    exit.required=exit.required.map(key);
    if(exit.target!==null)exit.target+=first-1;
   }
   state.floors.push(f);
   state.phaseIds.push(key(mission.phases[i].id));
  }
 });
 return {ok:true,issues:[],state};
}
function compileSequence(source,preserveIds){
 const coupling=preserveIds?type=>type:squareCoupling;
 // Preserve historical state hashes for campaigns with only sequential exits.
 const routed=usesBaseZero(source)||source.phases.some(p=>p.components.some(c=>c.type==='exit'&&(c.props.fixed||c.props.activation||c.props.cover||c.props.module)||c.type==='entry'&&c.props.module));
 const mineralCode={...ORE,radioactive:'R'};
 const floors=[officialBase(source),...source.phases.map((p,i)=>{const of=t=>p.components.filter(c=>c.type===t),point=t=>of(t)[0]&&{...of(t)[0].at},exit=point('exit'),props=p.environment??{};const f={name:String(i+phaseOffset(source)).padStart(2,'0')+' · '+p.name,up:{...point('entry'),turns:FACING.indexOf(of('entry')[0].props.facing)},entry:{...point('entry'),turns:FACING.indexOf(of('entry')[0].props.facing)},collector:point('collector'),walls:[...of('wall'),...of('fragile')].map(c=>({...c.at,...(c.props.rotation?{rotation:c.props.rotation}:{})})),fragile:of('fragile').map(c=>({...c.at})),hazards:of('hazard').map(c=>({...c.at})),shop:point('shop')?{...point('shop'),...structuredClone(of('shop')[0].props)}:undefined,dock:of('dock')[0]?.props.module?{...point('dock'),module:of('dock')[0].props.module}:point('dock'),charger:point('charger'),charges:of('charger')[0]?.props.sessions??0,wreck:of('wreck')[0]?{...of('wreck')[0].at,...of('wreck')[0].props}:null,tools:of('tool').map(c=>({...c.at,tool:{type:coupling(c.props.tool),uses:c.props.uses}})),looseOre:of('ore').filter(c=>!c.props.rock).map(c=>({...c.at,ore:mineralCode[c.props.ore],deliveryId:c.props.deliveryId})),required:p.objectives.flatMap(o=>o.deliveryIds),dark:Boolean(props.dark),lit:false,requiresMagneticDelivery:Boolean(props.requiresMagneticDelivery),stationLayoutVersion:2,crates:of('crate').map(c=>({id:c.props.cargo?.deliveryId??c.id,componentId:c.id,...c.at,...(c.props.radioactive?{radioactive:true}:{}),...(c.props.finish!==undefined?{finish:c.props.finish}:{}),ore:mineralCode[c.props.cargo?.ore??'bronze'],...(c.props.radioactive&&c.props.cargo?.ore==='radioactive'?{energy:5}:{}),value:c.props.cargo?{bronze:15,silver:25,gold:40,radioactive:0}[c.props.cargo.ore]:0,deliveryId:c.props.cargo?.deliveryId,empty:!c.props.cargo,linked:false,pushOnly:c.props.mobility==='push-only',sockets:c.props.sockets.map(coupling),magnets:[...c.props.magnets]}))};
  for(const c of p.components.filter(c=>ROCK_TYPES.includes(c.type)&&c.props.material)){
   const same=q=>q.x===c.at.x&&q.y===c.at.y;
   f.walls.find(same).ore=c.type==='wall'?'obsidian':'gravel';
   if(c.type==='fragile')f.fragile.find(same).ore='gravel';
  }
  for(const c of of('ore'))if(c.props.rock){
   const rock={...c.at,ore:mineralCode[c.props.ore],deliveryId:c.props.deliveryId};
   f.fragile.push(rock);
   f.walls.push({...rock});
  }
  const addCover=({at,props,id})=>{
   if(!props.cover)return;
   const rock={...at,ore:mineralCode[props.cover]??'gravel',deliveryId:id};
   f.fragile.push(rock);
   f.walls.push({...rock});
  };
  of('collector').forEach(addCover);
  // Preserve the original shape for single-device campaigns and their proofs.
  const chargers=of('charger').slice(1),wrecks=of('wreck').slice(1);
  if(chargers.length)f.extraChargers=chargers.map(c=>({...c.at,charges:c.props.sessions}));
  of('charger').forEach((c,index)=>{
   if(!c.props.receiver)return;
   const station=index===0?f:f.extraChargers[index-1];
   station.receiver=receiverAt(c);
   station.charges=c.props.initialCharges??0;
  });
  if(wrecks.length)f.extraWrecks=wrecks.map(c=>({...c.at,...c.props}));
  addPipes(f,p.components);
  if(props.theme==='vegetation'){
    f.theme=props.theme;
    f.plants=p.components.filter(c=>VEGETATION_TYPES.includes(c.type))
      .map(c=>({...c.at,sprite:VEGETATION_TYPES.indexOf(c.type),...(c.props.layer==='above'?{layer:'above'}:{})}));
  }
  if(of('internal').length)f.internalPortals=of('internal').map(({at,props,id})=>{
   addCover({at,props,id});
   return {...at,letter:props.letter,singleUse:props.singleUse};
  });
  if(routed){
   f.entryModule=of('entry')[0].props.module??'auto';
   f.portals=of('exit').map(({at,props,id})=>{
    addCover({at,props,id});
    return {...at,module:props.module??'auto',target:props.destination.kind==='complete'?null:source.phases.findIndex(q=>q.id===props.destination.phaseId)+1,
     required:props.activation==='always'?[]:props.selected??f.required};
   });
   const end=f.portals.find(q=>q.target===null),next=f.portals.find(q=>q.target===i+2)??f.portals.find(q=>q.target!==null);
   if(end)f.exit={x:end.x,y:end.y};
   if(next)f.down={x:next.x,y:next.y};
  }else if(i===source.phases.length-1)f.exit=exit;else f.down=exit;return f;})];
 const state=structuredClone(baseline);state.floors=floors;if(source.base.layout)Object.assign(state,source.base.layout.spawn);state.phaseIds=['official-base-v100',...source.phases.map(p=>p.id)];state.completed=false;state.campaign={profile:V100_PROFILE,id:source.campaignId};if(usesBaseZero(source)){state.unlocked=1;state.docks=[0];}
 if(source.base.templateId===classicBaseId){
  state.classicEnergy=true;
  const epilogue=floors.length;
  for(const floor of floors.slice(1))for(const portal of floor.portals){
   if(portal.target===null){portal.target=epilogue;floor.down=floor.exit;delete floor.exit;}
  }
  floors.push(oldBase(epilogue));state.phaseIds.push('old-base');
 }
 return {ok:true,issues:[],state};
}
export function upgradeToV100(input,id=input.campaignId+'-v100'){
 const s=structuredClone(input);s.campaignId=id;s.profile=V100_PROFILE;s.schemaVersion='2.0.0';s.rulesetVersion='minerbot-v100';s.base={templateId:'official-base-v100'};s.title=[...s.title].slice(0,90).join('')+' · v100';
 for(const p of s.phases){p.environment={dark:false,requiresMagneticDelivery:false};for(const c of p.components)if(c.type==='crate')Object.assign(c.props,{mobility:'official',sockets:[...CRATE_SOCKETS],magnets:[]});}
 return s;
}
