import {hasDraftSlot,capacityMessage} from './capacity.mjs?build=829fe79c651c';
import {pipeTypes,bestRotation,pipePowerModes,pipeIntervals} from '../desafios/v100/pipes.mjs';
import {baseLayout,baseGates,insideBase,unlockProblem,missionSource,validBaseLayout,baseStations,officialBase,workshopOffer,openBaseId,phaseLimit,freeLetter,chargerSessionLimit,V100_PROFILE,V100_TYPES,PHASE_THEMES,VEGETATION_TYPES,isPlantPosition,minerals,terrain,receiverAt,ROCK_TYPES,WRECK_MODELS,V100_TOOLS,defaultV100Props} from '../desafios/v100/authoring.mjs';
// Private authoring model. Validator is injected so the module has no DOM,
// browser storage, runtime state or dependency on a particular serving path.
const clone = v => structuredClone(v);
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const fail = message => ({ok:false,message});
const ID = /^[a-z][a-z0-9-]{0,63}$/;
const TYPES = ['entry','exit','collector','crate','wall','charger'];
const DRAFT_PREFIX = 'minerbot-studio:draft:v1:';
const TRASH_PREFIX = 'minerbot-studio:trash:v1:';
export function isStudioDocumentTrashed(storage,id){return ![null,'active'].includes(storage.getItem(TRASH_PREFIX+encodeURIComponent(id)));}
export function trashStudioDocument(storage,document){
 try{const id=document.source.campaignId,key=DRAFT_PREFIX+encodeURIComponent(id);if(storage.getItem(key)!==document.serialize())return fail('Salve a versão atual antes de excluir. Outra cópia foi preservada.');storage.setItem(TRASH_PREFIX+encodeURIComponent(id),'trashed');return {ok:true};}catch{return fail('Não foi possível mover para a lixeira. O desafio foi mantido.');}
}
export function restoreTrashedStudioDocument(storage,id,validate){
 try{
  if(isStudioDocumentTrashed(storage,id)&&!hasDraftSlot(storage,id))return fail(capacityMessage);
  const result=restoreStudioDocument(storage.getItem(DRAFT_PREFIX+encodeURIComponent(id)),validate);if(!result.ok||result.document.source.campaignId!==id)return fail('Não foi possível restaurar este desafio. Os dados foram preservados.');storage.setItem(TRASH_PREFIX+encodeURIComponent(id),'active');return result;}catch{return fail('Não foi possível restaurar. O desafio continua na lixeira.');}
}
const ACTIVE_KEY = 'minerbot-studio:active:v1';
const MAX_BYTES = 1024*1024;
const baselines = new WeakMap();
const draftKind='minerbot-studio-draft';
// Preserve the original portal shape for untouched single-mission drafts.
function yellowPortal(base,phases){
 const {x,y}=officialBase({base}).dock;
 return {color:'yellow',at:{x,y},requires:[],mission:{phases}};
}
function setRequirements(gate,colors){
 gate.open=!colors.length;
 if(colors.length)gate.requires=colors;
 else delete gate.requires;
}
// Changing a color keeps links attached to the same mission. Removing a
// portal drops only its links, even when several missions open a gate.
function reconcileLinks(previous,gates){
 if(!previous?.some(g=>g.requires))return;
 const renamed=new Map();
 if(previous.length===gates.length){
  previous.forEach((g,i)=>renamed.set(g.color,gates[i].color));
 }
 const remaining=new Set(gates.map(g=>g.color));
 for(const gate of gates){
  if(!Array.isArray(gate.requires))continue;
  const colors=gate.requires.map(c=>renamed.get(c)??c).filter(c=>remaining.has(c));
  setRequirements(gate,gate.open?[]:colors);
 }
}
function serializedDraft(source,revision){
 if(source.profile===V100_PROFILE){
  const {base,phases,...challenge}=source;
  const {gates,...settings}=base;
  const portals=gates?gates.map(({phases:local,...gate},index)=>({...gate,requires:gate.requires??[],mission:{phases:index?local??[]:phases}})):[yellowPortal(base,phases)];
  challenge.base={...settings,portals};
  const text=JSON.stringify({kind:draftKind,version:2,revision,source:challenge});
  // A legacy draft at the size limit must still open and be exportable.
  if(new TextEncoder().encode(text).length<=MAX_BYTES)return text;
 }
 return JSON.stringify({kind:draftKind,version:1,revision,source});
}

// Keep the exact playable source for existing sessions, proofs and packages.
// Reject unfamiliar portal layouts instead of flattening or dropping missions.
function playableSource(data){
 if(data.version===1)return data.source;
 const {base,...challenge}=data.source;
 const {portals,...settings}=base;
 if(data.version!==2||challenge.profile!==V100_PROFILE||Object.hasOwn(challenge,'phases')||
    Object.hasOwn(settings,'gates')||!Array.isArray(portals)||!portals.length||portals.length>6)throw new TypeError('Invalid Studio base.');
 const [portal]=portals;
 if(Object.hasOwn(portal,'open')){
  settings.gates=portals.map(({mission,requires,...gate},index)=>{
   if(!Array.isArray(requires)||Object.keys(mission).length!==1||
      !Array.isArray(mission.phases)||Object.hasOwn(gate,'phases'))throw new TypeError('Unsupported Studio mission.');
   if(requires.length)gate.requires=requires;
   if(index&&mission.phases.length)gate.phases=mission.phases;
   return gate;
  });
  if(!validBaseLayout(settings))throw new TypeError('Invalid Studio portals.');
  return {...challenge,base:settings,phases:portal.mission.phases};
 }
 if(portals.length!==1)throw new TypeError('Unknown Studio portals.');
 const {at,mission,requires,color}=portal;
 const {x,y}=officialBase({base:settings}).dock;
 if(Object.keys(portal).length!==4||color!=='yellow'||Object.keys(at).length!==2||
    at.x!==x||at.y!==y||!Array.isArray(requires)||requires.length||
    Object.keys(mission).length!==1||!Array.isArray(mission.phases))throw new TypeError('Unsupported Studio portal.');
 const {phases}=mission;
 return {...challenge,base:settings,phases};
}
export const HISTORY_LIMIT = 100;

function allIds(source) {
 const ids=new Set(['studio-base-v1','official-base-v100','base-ore']);
 for(const p of source.phases){ids.add(p.id);for(const c of p.components){ids.add(c.id);if(c.props.cargo)ids.add(c.props.cargo.deliveryId);if(c.type==='ore')ids.add(c.props.deliveryId);}for(const o of p.objectives){ids.add(o.id);ids.add(o.collectorId);for(const d of o.deliveryIds)ids.add(d);}}
 return ids;
}
function allocate(source,prefix){const ids=allIds(source);let n=1;while(ids.has(prefix+'-'+n))n++;return prefix+'-'+n;}
export function portalSettings(previous,key,value){
 const props=clone(previous);
 if(key==='destination'){
  if(value==='auto'){delete props.fixed;delete props.destination;}
  else{
   props.fixed=true;
   props.destination=value==='complete'?{kind:'complete'}:{kind:'phase',phaseId:value.slice(6)};
  }
 }else if(key==='activation'){
  delete props.selected;
  if(value==='all')delete props.activation;
  else props.activation=value;
  if(value==='selected')props.selected=[];
 }else if(key==='selected')props.selected=[...value];
 else if(['cover','module'].includes(key)){
  if(['none','auto'].includes(value))delete props[key];
  else props[key]=value;
 }
 return props;
}
function connectExits(source){source.phases.forEach((p,i)=>{for(const c of p.components.filter(c=>c.type==='exit')){if(!c.props.fixed)c.props.destination=i+1<source.phases.length?{kind:'phase',phaseId:source.phases[i+1].id}:{kind:'complete'};c.props.objectiveIds=p.objectives.map(o=>o.id);}});}
function ensureGoal(source,p){let goal=p.objectives[0];if(!goal){goal={id:allocate(source,'goal'),type:'delivery',collectorId:p.components.find(c=>c.type==='collector')?.id??'missing-collector',deliveryIds:[]};p.objectives.push(goal);}return goal;}
function setDeliveryGoal(source,phase,delivery,goalId){
 const target=goalId==='default'?ensureGoal(source,phase):phase.objectives.find(goal=>goal.id===goalId);
 if(goalId!=='none'&&!target)return false;
 for(const goal of phase.objectives)if(goal!==target)goal.deliveryIds=goal.deliveryIds.filter(id=>id!==delivery);
 if(target&&!target.deliveryIds.includes(delivery))target.deliveryIds.push(delivery);
 phase.objectives=phase.objectives.filter(goal=>goal.deliveryIds.length);
 return true;
}
function unlink(p,delivery){for(const o of p.objectives)o.deliveryIds=o.deliveryIds.filter(id=>id!==delivery);p.objectives=p.objectives.filter(o=>o.deliveryIds.length);}
function starterPhase(source){
 const p={id:allocate(source,'phase'),name:'Nova galeria',grid:{columns:6,rows:11},components:[],objectives:[]};if(source.profile===V100_PROFILE)p.environment={dark:false,requiresMagneticDelivery:false};source.phases.push(p);
 const add=(type,x,y,props)=>{const c={id:allocate(source,type),type,at:{x,y},props};p.components.push(c);return c;};
 add('entry',1,9,{facing:'north'});add('exit',3,5,{objectiveIds:[],destination:{kind:'complete'}});const collector=add('collector',1,6,{});
 const cargo={deliveryId:allocate(source,'delivery'),ore:'bronze'};add('crate',1,8,source.profile===V100_PROFILE?{...defaultV100Props('crate'),cargo}:{mobility:'push-only',cargo});add('charger',0,9,{sessions:1});
 p.objectives.push({id:allocate(source,'goal'),type:'delivery',collectorId:collector.id,deliveryIds:[cargo.deliveryId]});connectExits(source);return p;
}
export function createBlankCampaign(id='campaign-local',{v100=false,baseTemplate=openBaseId}={}){
 if(!ID.test(id))throw new TypeError('Invalid campaign ID.');
 const source={schemaVersion:'1.0.0-draft.1',profile:'delivery-pilot-v1',rulesetVersion:'community-pilot-draft.1',campaignId:id,title:'Nova campanha',description:'',base:{templateId:'studio-base-v1'},phases:[]};if(v100)Object.assign(source,{profile:V100_PROFILE,schemaVersion:'2.0.0',rulesetVersion:'minerbot-v100',base:{templateId:baseTemplate}});starterPhase(source);return source;
}
// The inspector uses the same socket and finish rules before and after placement.
export function configureCrate(node,cmd,profile,clearDelivery){
 if(cmd.type==='crate-finish'){
   if(node?.type!=='crate')return fail('Selecione uma caixa.');
   if(profile===V100_PROFILE&&cmd.value==='radioactive'){
    delete node.props.finish;
    Object.assign(node.props,{radioactive:true,sockets:['bar',null,'bar',null],magnets:[],mobility:'official'});
   }else{
    if(!Number.isInteger(cmd.value)||cmd.value<0||cmd.value>11)return fail('Acabamento inválido.');
    if(node.props.radioactive){
     delete node.props.radioactive;
     node.props.sockets=defaultV100Props('crate').sockets;
     if(node.props.cargo?.ore==='radioactive')clearDelivery(node.props.cargo.deliveryId);
    }
    if(cmd.value===0)delete node.props.finish;
    else node.props.finish=cmd.value;
   }
  }else if(cmd.type==='crate-socket'){
   if(profile!==V100_PROFILE||node?.type!=='crate'||node.props.radioactive||!['none','bar','magnetic'].includes(cmd.value))return fail('Encaixe inválido.');
   if(cmd.side!==null&&(!Number.isInteger(cmd.side)||cmd.side<0||cmd.side>3))return fail('Face da caixa inválida.');
   const sides=cmd.side===null?[0,1,2,3]:[cmd.side];
   node.props.magnets=node.props.magnets.filter(side=>!sides.includes(side));
   for(const side of sides){
    node.props.sockets[side]=['none','magnetic'].includes(cmd.value)?null:cmd.value;
    if(cmd.value==='magnetic')node.props.magnets.push(side);
   }
   node.props.magnets.sort((a,b)=>a-b);
 }
}

function configureCollector(phase,node,cover,joined){
 if(node?.type!=='collector'||(cover!==undefined&&!['gravel',...minerals].includes(cover))||typeof joined!=='boolean')
  return fail('Configuração do coletor inválida.');
 if(cover)node.props.cover=cover;
 else delete node.props.cover;
 if(joined!==Boolean(phase.environment?.requiresMagneticDelivery)){
  phase.environment??={dark:false};
  phase.environment.requiresMagneticDelivery=joined;
 }
}

// A preset carries appearance and behavior only. Identity and delivery links
// belong to the new piece and are allocated inside the placement transaction.
function applyPreset(source,phase,node,preset){
 const {type,props}=node;
 if(type==='collector'&&preset.type===type&&preset.props)return configureCollector(phase,node,preset.props.cover,preset.joined);
 const fields=pipeTypes.includes(type)?['turns','power','interval']:
  VEGETATION_TYPES.includes(type)?['layer']:{
   entry:['module','facing'],dock:['module'],shop:['facing'],
   crate:['mobility','finish','radioactive','sockets','magnets'],
   wreck:['model','rotation','charge'],tool:['tool','uses'],
   wall:['rotation'],fragile:['rotation']
  }[type];
 if(!fields||!preset?.props||preset.type!==type)return fail('Configuração incompatível com a peça.');
 if(type==='crate'&&source.profile===V100_PROFILE&&(!Array.isArray(preset.props.sockets)||!Array.isArray(preset.props.magnets)))return fail('Encaixes inválidos.');
 for(const key of fields){
  if(Object.hasOwn(preset.props,key))props[key]=clone(preset.props[key]);
  else if(!pipeTypes.includes(type)||key!=='turns')delete props[key];
 }
 if(type==='crate'&&preset.props.cargo){
  const {ore}=preset.props.cargo;
  const deliveryId=allocate(source,'delivery');
  props.cargo={ore,deliveryId};
  const goal=ore==='radioactive'&&!props.radioactive?'none':preset.goalId??'none';
  if(!setDeliveryGoal(source,phase,deliveryId,goal))return fail('Escolha um objetivo existente.');
 }
}

function validDraft(source,validate){
 // In-progress drafts may lack goals/singletons, but still need safe, bounded
 // authoring shapes. Imports use the stronger complete validator below.
 if(!source||!Array.isArray(source.phases)||source.phases.length<1||source.phases.length>50)return false;
 for(const p of source.phases){
  if(!Array.isArray(p?.components)||p.components.length>66||!Array.isArray(p.objectives)||p.objectives.length>66)return false;
  for(const c of p.components)if(c?.type==='exit'&&(!Array.isArray(c.props?.objectiveIds)||c.props.objectiveIds.length>66))return false;
  for(const o of p.objectives)if(!Array.isArray(o?.deliveryIds)||o.deliveryIds.length>66)return false;
 }
 const allowed=new Set(['ENERGY_SETUP','ARRAY_LIMIT','COMPONENT_CARDINALITY','OBJECTIVE_COLLECTOR_NOT_FOUND','OBJECTIVE_DELIVERY_NOT_FOUND','EXIT_OBJECTIVES_INVALID','PHASE_DESTINATION_INVALID']);
 if(!validate(source).issues.every(i=>allowed.has(i.code)))return false;
 if(source.profile===V100_PROFILE&&source.base.gates){
  for(const [i,gate] of source.base.gates.entries()){
   if(gate.phases&&!validDraft(missionSource(source,i),validate))return false;
  }
 }
 const ids=new Set(['studio-base-v1','official-base-v100','base-ore']);
 for(const p of source.phases)for(const id of [p.id,...p.components.map(c=>c.id),...p.components.filter(c=>c.props.cargo).map(c=>c.props.cargo.deliveryId),...p.objectives.map(o=>o.id)]){if(ids.has(id))return false;ids.add(id);}
 return true;
}
export function createStudioDocument(input,{validate,revision=0,allowInvalid=false}={}){
 if(typeof validate!=='function')throw new TypeError('A pilot validator is required.');
 if(!Number.isSafeInteger(revision)||revision<0||!(allowInvalid?validDraft(input,validate):validate(input).ok))throw new TypeError('Invalid Studio document.');
 if(new TextEncoder().encode(serializedDraft(input,revision)).length>MAX_BYTES)throw new TypeError('Studio document exceeds 1 MiB.');
 let source=clone(input),rev=revision,past=[],future=[],active=0;
 function workingCopy(){
  return clone(active?missionSource(source,active):source);
 }
 function saveChanges(next){
  if(!active)return commit(next);
  const full=clone(source);
  full.base.gates[active].phases=next.phases;
  return commit(full);
 }
 function openMission(index){
  if(!Number.isInteger(index)||index<0||(index&&!source.base.gates?.[index]))return fail('Portal inválido.');
  if(!index||source.base.gates[index].phases){
   active=index;
   return {ok:true,changed:false};
  }
  const next=clone(source);
  const mission=missionSource(next,index);
  mission.phases=[];
  starterPhase(mission);
  next.base.gates[index].phases=mission.phases;
  const result=commit(next,undefined,index);
  if(result.ok)active=index;
  return result;
 }
 function commit(next,nextRevision,scope=active){if(same(source,next)&&nextRevision===undefined)return {ok:true,changed:false};if(rev===Number.MAX_SAFE_INTEGER)return fail('Limite de revisão atingido.');const target=nextRevision??rev+1;if(new TextEncoder().encode(serializedDraft(next,target)).length>MAX_BYTES)return fail('O rascunho excede 1 MiB. Reduza o conteúdo antes de continuar.');past.push({source,scope});if(past.length>HISTORY_LIMIT)past.shift();source=next;if(active&&!source.base.gates?.[active]?.phases)active=0;future=[];rev=target;return {ok:true,changed:true};}
 function applyCommand(next,cmd){
  if(!cmd||typeof cmd.type!=='string')return fail('Comando de edição inválido.');
  let affectedId=null;
  const maxSessions=chargerSessionLimit(source.profile);
  const maxPhases=phaseLimit(next),p=next.phases.find(p=>p.id===cmd.phaseId),node=p?.components.find(c=>c.id===cmd.componentId);
  const free=(x,y,ignore)=>Number.isInteger(x)&&x>=0&&x<6&&Number.isInteger(y)&&y>=0&&y<11&&!p.components.some(c=>!VEGETATION_TYPES.includes(c.type)&&c.id!==ignore&&c.at.x===x&&c.at.y===y);
  const canPosition=(type,ignore)=>VEGETATION_TYPES.includes(type)?isPlantPosition(cmd.x,cmd.y):free(cmd.x,cmd.y,ignore);
  if(cmd.type==='shop-offer'){
   const target=cmd.phaseId==='@base'?next.base:node?.type==='shop'?node.props:null;
   if(next.profile!==V100_PROFILE||!target||!V100_TOOLS.includes(cmd.tool)||!['price','repairCost','stock'].includes(cmd.key))return fail('Oferta inválida.');
   if(!(cmd.key==='stock'&&cmd.value===null)&&(!Number.isInteger(cmd.value)||cmd.value<0||cmd.value>99999))return fail('Use um inteiro entre 0 e 99999.');
   const offer=workshopOffer(target,cmd.tool);
   target.offers??={};
   target.offers[cmd.tool]={...offer,[cmd.key]:cmd.value};
  }else if(cmd.type==='base-unlock'){
   const gates=next.base.gates;
   const from=gates?.find(g=>g.color===cmd.from),target=gates?.find(g=>g.color===cmd.to);
   if(!from||!target||from===target||typeof cmd.enabled!=='boolean')return fail('Escolha outro portal da Base.');
   const colors=new Set(target.requires);
   if(cmd.enabled)colors.add(from.color);
   else if(!colors.delete(from.color))return {ok:true};
   setRequirements(target,[...colors]);
   const problem=unlockProblem(gates);
   if(problem)return fail(problem);
   if(!gates.some(g=>g.open))return fail('Mantenha pelo menos um portal aberto no início.');
  }else if(cmd.type==='base-remove-gate'){
   const previous=next.base.gates;
   const index=previous?.findIndex(g=>g.color===cmd.color)??-1;
   if(index<1||cmd.color==='yellow')return fail('Escolha um portal opcional da Base.');
   const gates=previous.filter((_,i)=>i!==index);
   reconcileLinks(previous,gates);
   if(!gates.some(g=>g.open))return fail('Mantenha pelo menos um portal aberto no início.');
   next.base.gates=gates;
  }else if(cmd.type==='base-gates'){
   if(next.profile!==V100_PROFILE||!Array.isArray(cmd.gates)||cmd.gates.some(g=>!g||typeof g!=='object'))return fail('Portais inválidos.');
   const gates=clone(cmd.gates);
   reconcileLinks(next.base.gates,gates);
   if(!gates.some(g=>g.open))return fail('Mantenha pelo menos um portal aberto no início.');
   if(!validBaseLayout({...next.base,gates}))return fail('Escolha uma cor disponível e uma célula livre na Base.');
   const sequences=items=>items?.filter(g=>g.phases).map(g=>g.phases)??[];
   if(!same(sequences(next.base.gates),sequences(gates)))return fail('Não é possível remover um portal com fases.');
   next.base.gates=gates;
  }else if(cmd.type==='base-machine'){
   const {key,index,at}=cmd;
   if(next.profile!==V100_PROFILE||!['shop','chargers','collectors'].includes(key))return fail('Componente inválido.');
   const layout=baseLayout(next);
   const chargers=baseStations(officialBase(next)).map(p=>p.charges);
   const points=key==='chargers'?layout.chargers:key==='shop'?[layout.shop].filter(Boolean):[layout.collector,...(layout.extraCollectors??[])].filter(Boolean);
   if(index!==undefined&&(!Number.isInteger(index)||!points[index]))return fail('Componente inexistente.');
   if(at===null){
    if(index===undefined)return fail('Selecione uma peça para remover.');
    points.splice(index,1);
    if(key==='chargers')chargers.splice(index,1);
   }else{
    if(!at||!insideBase(at))return fail('Use uma célula entre B2 e E11.');
    if(index===undefined){
     if(key==='shop'&&points.length)return fail('A Base já tem uma loja.');
     points.push(clone(at));
     if(key==='chargers')chargers.push(4);
    }else points[index]=clone(at);
   }
   if(key==='shop')layout.shop=points[0]??null;
   if(key==='collectors'){
    layout.collector=points[0]??null;
    if(points.length>1)layout.extraCollectors=points.slice(1);
    else delete layout.extraCollectors;
   }
   next.base.gates??=baseGates(next);
   if(!validBaseLayout({...next.base,layout}))return fail('Escolha uma célula livre da Base.');
   next.base.layout=layout;
   if(key==='chargers')next.base.chargerSessions=chargers;
  }else if(cmd.type==='base-layout'){
   if(!cmd.layout||cmd.layout.chargers?.length!==(next.base.layout?.chargers.length??4))return fail('Mapa da Base inválido.');
   if(next.base.gates)next.base.gates[0].at=clone(cmd.layout.dock);
   if(next.profile!==V100_PROFILE||!validBaseLayout({...next.base,layout:cmd.layout}))return fail('Escolha uma célula livre da Base.');
   next.base.layout=clone(cmd.layout);
  }else if(cmd.type==='base-charger'){
   if(next.profile!==V100_PROFILE||!Number.isInteger(cmd.index)||cmd.index<0||cmd.index>=(next.base.layout?.chargers.length??4)||!Number.isInteger(cmd.sessions)||cmd.sessions<0||cmd.sessions>5)return fail('Recarga inválida.');
   const base=officialBase(next);
   next.base.chargerSessions??=baseStations(base).map(p=>p.charges);
   next.base.chargerSessions[cmd.index]=cmd.sessions;
  }else if(cmd.type==='metadata'){
   if(typeof cmd.title!=='string'||[...cmd.title].length<1||[...cmd.title].length>100||typeof cmd.description!=='string'||[...cmd.description].length>2000)return fail('Revise título e descrição.');
   next.title=cmd.title;next.description=cmd.description;
  }else if(cmd.type==='add-phase'){if(next.phases.length>=maxPhases)return fail('Cada missão aceita até 50 fases.');starterPhase(next);
  }else if(cmd.type==='reset-phase'){
   if(!p||next.profile!==V100_PROFILE)return fail('Escolha uma fase editável do Studio v100.');
   const entry=p.components.find(c=>c.type==='entry');
   const exits=p.components.filter(c=>c.type==='exit');
   const exit=exits.find(c=>!c.props.fixed)??exits[0];
   if(!entry||!exit)return fail('Mantenha a entrada e pelo menos uma saída.');
   entry.props={facing:entry.props.facing};
   exit.props={objectiveIds:[]};
   p.components=[entry,exit];
   p.objectives=[];
   p.environment={dark:false,requiresMagneticDelivery:false};
  }else if(cmd.type==='duplicate-phase'||cmd.type==='paste-phase'){
   const pasted=cmd.type==='paste-phase';
   const original=pasted?cmd.clipboard?.phase:p;
   if(!original||next.phases.length>=maxPhases)return fail('Não é possível inserir outra fase.');
   if(pasted&&cmd.clipboard.profile!==next.profile)return fail('As missões usam formatos de fase diferentes.');
   const ids=[original.id,...original.components.map(c=>c.id),...original.objectives.map(o=>o.id),...original.components.filter(c=>c.props.cargo).map(c=>c.props.cargo.deliveryId),...original.components.filter(c=>c.type==='ore').map(c=>c.props.deliveryId)],used=allIds(next),map=new Map();
   for(const id of ids){let n=1;while(used.has('copy-'+n))n++;const value='copy-'+n;used.add(value);map.set(id,value);}
   const copy=clone(original);copy.id=map.get(original.id);
   for(const portal of copy.components.filter(c=>c.type==='exit'&&c.props.fixed&&c.props.destination?.kind==='phase')){
    if(pasted&&(cmd.clipboard.campaignId!==next.campaignId||(cmd.clipboard.missionIndex??0)!==active||!next.phases.some(q=>q.id===portal.props.destination.phaseId))){
     const target=cmd.destinations?.[portal.props.destination.phaseId];
     if(!next.phases.some(q=>q.id===target))return fail('Escolha o destino do portal na missão atual.');
     portal.props.destination={kind:'phase',phaseId:target};
    }
   }
   for(const c of copy.components){c.id=map.get(c.id);if(c.props.cargo)c.props.cargo.deliveryId=map.get(c.props.cargo.deliveryId);if(c.type==='ore')c.props.deliveryId=map.get(c.props.deliveryId);if(c.props.selected)c.props.selected=c.props.selected.map(id=>map.get(id));if(c.type==='exit')c.props.objectiveIds=c.props.objectiveIds.map(id=>map.get(id)??id);}
   for(const o of copy.objectives){o.id=map.get(o.id);o.collectorId=map.get(o.collectorId)??o.collectorId;o.deliveryIds=o.deliveryIds.map(id=>map.get(id)??id);}
   if(!pasted)copy.name=([...original.name].slice(0,70).join('')+' · cópia');
   next.phases.splice(next.phases.indexOf(p)+1,0,copy);
  }else if(cmd.type==='remove-phase'){if(!p||next.phases.length===1)return fail('Mantenha ao menos uma fase.');next.phases.splice(next.phases.indexOf(p),1);
  }else if(cmd.type==='reorder-phase'){
   const index=next.phases.indexOf(p);
   const target=cmd.index??(index+cmd.direction);
   if(index<0||!Number.isInteger(target)||target<0||target>=next.phases.length)return fail('Ordem inválida.');
   next.phases.splice(index,1);
   next.phases.splice(target,0,p);
  }else if(cmd.type==='rename-phase'){
   if(!p||typeof cmd.name!=='string'||[...cmd.name].length<1||[...cmd.name].length>80)return fail('Use um nome de 1 a 80 caracteres.');p.name=cmd.name;
  }else if(cmd.type==='place-pair'){
   if(!p||next.profile!==V100_PROFILE)return fail('Escolha uma fase editável.');
   const letter=freeLetter(p);
   if(!letter||p.components.length>64)return fail('Sem espaço para outro par.');
   if(!free(cmd.x,cmd.y)||!free(cmd.first?.x,cmd.first?.y)||(cmd.x===cmd.first.x&&cmd.y===cmd.first.y))return fail('Escolha duas casas livres diferentes.');
   if(typeof cmd.singleUse!=='boolean')return fail('Modo de uso inválido.');
   for(const [index,{x,y}] of [cmd.first,cmd].entries()){
    const cover=cmd.covers?.[index];
    if(cover!==undefined&&!['gravel',...minerals].includes(cover))return fail('Cobertura inválida.');
    affectedId=allocate(next,'internal');
    p.components.push({id:affectedId,type:'internal',at:{x,y},props:{letter,singleUse:cmd.singleUse,...(cover?{cover}:{})}});
   }
  }else if(cmd.type==='internal'){
   if(node?.type!=='internal')return fail('Selecione um portal interno.');
   if(cmd.key==='singleUse'&&typeof cmd.value==='boolean'){
    for(const c of p.components)if(c.type==='internal'&&c.props.letter===node.props.letter)c.props.singleUse=cmd.value;
   }else if(cmd.key==='cover'&&['none','gravel',...minerals].includes(cmd.value)){
    if(cmd.value==='none')delete node.props.cover;
    else node.props.cover=cmd.value;
   }else return fail('Configuração de portal inválida.');
  }else if(cmd.type==='place'){
   if(cmd.componentType==='internal')return fail('Posicione as duas pontas do portal.');
   if(VEGETATION_TYPES.includes(cmd.componentType)&&p?.environment?.theme!=='vegetation')return fail('Escolha o tema Vegetação para colocar esta peça.');
   if(!p||!(next.profile===V100_PROFILE?V100_TYPES:TYPES).includes(cmd.componentType))return fail('Componente indisponível.');
   if([cmd.rock,cmd.required].some(flag=>flag!==undefined&&(cmd.componentType!=='ore'||typeof flag!=='boolean')))return fail('Configuração de minério inválida.');
   if(cmd.ore!==undefined&&(cmd.componentType!=='ore'||!minerals.includes(cmd.ore)))return fail('Minério indisponível.');
   if(cmd.toolType!==undefined&&(next.profile!==V100_PROFILE||cmd.componentType!=='tool'||!V100_TOOLS.includes(cmd.toolType)))return fail('Ferramenta indisponível.');
   const unique=['entry','collector','dock','shop'].includes(cmd.componentType)||cmd.componentType==='exit'&&next.profile!==V100_PROFILE;
   const existing=unique?p.components.find(c=>c.type===cmd.componentType):null;
   if(!canPosition(cmd.componentType,existing?.id))return fail('Escolha uma célula livre na grade.');
   if(existing){
    existing.at={x:cmd.x,y:cmd.y};
    affectedId=existing.id;
   }else{
    if(p.components.length>=66)return fail('Limite de componentes da fase atingido.');
    const type=cmd.componentType,props=next.profile===V100_PROFILE?defaultV100Props(cmd.componentType):{entry:{facing:'north'},exit:{objectiveIds:[],destination:{kind:'complete'}},collector:{},crate:{mobility:'push-only',cargo:null},wall:{},charger:{sessions:1}}[type];
    if(type==='exit'&&next.profile===V100_PROFILE){
     const exits=p.components.filter(c=>c.type==='exit');
     if(cmd.portal){
      if(cmd.portal.fixed&&!cmd.portal.destination||cmd.portal.selected!==undefined&&!Array.isArray(cmd.portal.selected))return fail('Configuração de portal inválida.');
      Object.assign(props,clone(cmd.portal));
     }
     else if(exits.some(c=>!c.props.fixed)){
      const target=next.phases.find(q=>q!==p&&!exits.some(c=>c.props.destination.phaseId===q.id));
      props.fixed=true;
      if(target)props.destination={kind:'phase',phaseId:target.id};
     }
    }
    if(type==='charger'){
     if(cmd.sessions!==undefined){
      if(!Number.isInteger(cmd.sessions)||cmd.sessions<1||cmd.sessions>maxSessions)return fail(`Use de 1 a ${maxSessions} sessões.`);
      props.sessions=cmd.sessions;
     }
     if(cmd.initialCharges!==undefined){
      if(!cmd.receiver||!validInitialCharges(cmd.initialCharges))return fail('Use de 0 a 5 cargas no carregador radioativo.');
      if(cmd.initialCharges)props.initialCharges=cmd.initialCharges;
     }
     if(cmd.receiver!==undefined){
      if(next.profile!==V100_PROFILE||!['north','east','south','west'].includes(cmd.receiver))return fail('Receptor inválido.');
      props.receiver=cmd.receiver;
     }
    }
    if(cmd.material!==undefined){
     if(next.profile!==V100_PROFILE||!ROCK_TYPES.includes(type)||cmd.material!==terrain[type])return fail('Material incompatível.');
     props.material=cmd.material;
    }
    if(pipeTypes.includes(type))props.turns=bestRotation(p.components,type,{x:cmd.x,y:cmd.y});
    if(type==='wreck'&&cmd.model!==undefined){
    if(!Object.hasOwn(WRECK_MODELS,cmd.model))return fail('Modelo de robô inválido.');
    props.model=cmd.model;
   }
   if(type==='tool'&&cmd.toolType!==undefined)Object.assign(props,{tool:cmd.toolType,uses:cmd.toolType==='magnet'?1:5});
    if(type==='crate')props.mobility='push-only';if(type==='ore'){if(cmd.rock)props.rock=true;props.deliveryId=allocate(next,'delivery');if(cmd.ore!==undefined)props.ore=cmd.ore;}const c={id:allocate(next,type),type,at:{x:cmd.x,y:cmd.y},props};p.components.push(c);affectedId=c.id;
    if(type==='ore'&&cmd.required!==false&&p.components.some(c=>c.type==='collector'))ensureGoal(next,p).deliveryIds.push(c.props.deliveryId);
    if(type==='collector')for(const o of p.objectives)o.collectorId=c.id;
   }
   if(cmd.preset){
    if(next.profile!==V100_PROFILE&&!['entry','crate'].includes(cmd.componentType))return fail('Configuração indisponível.');
    const error=applyPreset(next,p,existing??p.components.at(-1),cmd.preset);
    if(error)return error;
   }
  }else if(cmd.type==='duplicate-component'){
   if(node?.type==='internal')return fail('Crie outro par pelo menu de componentes.');
   if(!node||!canPosition(node.type))return fail('Escolha uma célula livre para duplicar.');
   if(['entry','exit','collector','shop','dock'].includes(node.type)||(node.type==='charger'&&next.profile!==V100_PROFILE))return fail('Este componente é único por fase. Você pode movê-lo.');
   if(p.components.length>=66)return fail('Limite de componentes atingido.');
   const copy=clone(node);copy.id=allocate(next,node.type);copy.at={x:cmd.x,y:cmd.y};
   const oldDelivery=node.props.cargo?.deliveryId??(node.type==='ore'?node.props.deliveryId:null);
   if(oldDelivery){const delivery=allocate(next,'delivery');if(copy.props.cargo)copy.props.cargo.deliveryId=delivery;else copy.props.deliveryId=delivery;for(const goal of p.objectives)if(goal.deliveryIds.includes(oldDelivery))goal.deliveryIds.push(delivery);}
   p.components.push(copy);affectedId=copy.id;
   if(!validDraft(next,validate))return fail('Não foi possível duplicar este componente.');
  }else if(cmd.type==='move'){
   if(!node||!canPosition(node.type,node.id))return fail('Escolha uma célula livre na grade.');node.at={x:cmd.x,y:cmd.y};
  }else if(cmd.type==='remove'){
   if(!node)return fail('Selecione um componente.');
   if(next.profile===V100_PROFILE&&(node.type==='entry'||node.type==='exit'&&p.components.filter(c=>c.type==='exit').length===1))return fail('Mantenha a entrada e pelo menos uma saída.');
   if(next.profile===V100_PROFILE&&node.type==='collector'){
    p.objectives=[];
    if(p.environment)p.environment.requiresMagneticDelivery=false;
    for(const c of p.components)if(c.type==='exit'&&c.props.activation==='selected'){
     delete c.props.activation;
     delete c.props.selected;
    }
   }
   if(node.props.cargo)unlink(p,node.props.cargo.deliveryId);
   if(node.type==='ore')unlink(p,node.props.deliveryId);
   p.components=p.components.filter(c=>c!==node&&!(node.type==='internal'&&c.type==='internal'&&c.props.letter===node.props.letter));
  }else if(cmd.type==='collector'){
   if(next.profile!==V100_PROFILE)return fail('Componente indisponível.');
   const error=configureCollector(p,node,cmd.cover,cmd.joined);
   if(error)return error;
  }else if(cmd.type==='portal'){
   if(next.profile!==V100_PROFILE||!['entry','exit','dock'].includes(node?.type))return fail('Selecione um portal.');
   if(!['module','destination','activation','cover','selected'].includes(cmd.key))return fail('Propriedade de portal inválida.');
   if(cmd.key==='selected'?(!Array.isArray(cmd.value)||cmd.value.length>66||node.props.activation!=='selected'):typeof cmd.value!=='string')return fail('Valor de portal inválido.');
   if(cmd.key==='module'){
    if(cmd.value==='auto')delete node.props.module;
    else node.props.module=cmd.value;
   }else if(node.type!=='exit')return fail('Selecione uma saída.');
   else node.props=portalSettings(node.props,cmd.key,cmd.value);
  }else if(cmd.type==='material'){
   if(next.profile!==V100_PROFILE||!node||!['ore',...ROCK_TYPES].includes(node.type))return fail('Selecione uma rocha.');
   if(minerals.includes(cmd.value)){
    if(node.type==='ore')node.props.ore=cmd.value;
    else{
     node.type='ore';
     node.props={ore:cmd.value,rock:true,deliveryId:allocate(next,'delivery')};
    }
   }else{
    const type=ROCK_TYPES.find(t=>terrain[t]===cmd.value);
    if(!type)return fail('Material inválido.');
    if(node.type==='ore')unlink(p,node.props.deliveryId);
    node.type=type;
    node.props={material:cmd.value,...(node.props.rotation?{rotation:node.props.rotation}:{})};
   }
  }else if(cmd.type==='receiver'){
   if(next.profile!==V100_PROFILE||node?.type!=='charger'||!['none','north','east','south','west'].includes(cmd.value))return fail('Receptor inválido.');
   if(cmd.value==='none'){
    delete node.props.receiver;
    delete node.props.initialCharges;
   }
   else node.props.receiver=cmd.value;
  }else if(cmd.type==='crate'){
   const allowed=next.profile===V100_PROFILE?minerals:['bronze','silver','gold'];
   if(node?.type!=='crate'||(cmd.ore!=='empty'&&!allowed.includes(cmd.ore)))return fail('Conteúdo da caixa inválido.');
   if(cmd.ore==='empty'){if(node.props.cargo)unlink(p,node.props.cargo.deliveryId);node.props.cargo=null;}
   else{node.props.cargo??={deliveryId:allocate(next,'delivery'),ore:cmd.ore};node.props.cargo.ore=cmd.ore;
    const delivery=node.props.cargo.deliveryId;
    const inert=cmd.ore==='radioactive'&&!node.props.radioactive;
    if(!setDeliveryGoal(next,p,delivery,inert?'none':cmd.goalId))return fail('Objetivo não encontrado.');
   }
  }else if(cmd.type==='crate-finish'||cmd.type==='crate-socket'){
   const error=configureCrate(node,cmd,next.profile,id=>unlink(p,id));
   if(error)return error;
  }else if(cmd.type==='ore-state'){
   if(next.profile!==V100_PROFILE||node?.type!=='ore'||typeof cmd.rock!=='boolean')return fail('Estado de minério inválido.');
   if(cmd.rock)node.props.rock=true;
   else delete node.props.rock;
  }else if(cmd.type==='ore-delivery'){
   if(next.profile!==V100_PROFILE||node?.type!=='ore')return fail('Selecione um minério.');
   if(!setDeliveryGoal(next,p,node.props.deliveryId,cmd.goalId))return fail('Objetivo não encontrado.');
  }else if(cmd.type==='facing'){
   if(!(node?.type==='entry'||next.profile===V100_PROFILE&&node?.type==='shop')||!['north','east','south','west'].includes(cmd.facing))return fail('Orientação inválida.');node.props.facing=cmd.facing;
  }else if(cmd.type==='initial-charges'){
   if(next.profile!==V100_PROFILE||node?.type!=='charger'||!node.props.receiver||!validInitialCharges(cmd.value))return fail('Use de 0 a 5 cargas no carregador radioativo.');
   if(cmd.value)node.props.initialCharges=cmd.value;
   else delete node.props.initialCharges;
  }else if(cmd.type==='sessions'){
   if(node?.type!=='charger'||!Number.isInteger(cmd.sessions)||cmd.sessions<1||cmd.sessions>maxSessions)return fail(`Use de 1 a ${maxSessions} sessões.`);node.props.sessions=cmd.sessions;
  }else if(cmd.type==='property'&&node?.type==='rupture'&&['power','interval'].includes(cmd.key)){
   if(!(cmd.key==='power'?pipePowerModes:pipeIntervals).includes(cmd.value))return fail('Configuração elétrica inválida.');
   if(cmd.key==='power'&&cmd.value==='on')delete node.props.power;
   else node.props[cmd.key]=cmd.value;
  }else if(cmd.type==='property'&&VEGETATION_TYPES.includes(node?.type)&&cmd.key==='layer'){
   if(!['below','above'].includes(cmd.value))return fail('Camada da planta inválida.');
   if(cmd.value==='above')node.props.layer=cmd.value;
   else delete node.props.layer;
  }else if(cmd.type==='property'&&ROCK_TYPES.includes(node?.type)&&cmd.key==='rotation'){
   if(next.profile!==V100_PROFILE||![0,90,180,270].includes(cmd.value))return fail('Rotação inválida.');
   if(cmd.value)node.props.rotation=cmd.value;
   else delete node.props.rotation;
  }else if(cmd.type==='property'&&node?.type==='wreck'&&['model','rotation'].includes(cmd.key)){
   if(next.profile!==V100_PROFILE)return fail('Componente indisponível.');
   node.props[cmd.key]=cmd.value;
   if(!validDraft(next,validate))return fail('Modelo ou rotação inválidos.');
  }else if(cmd.type==='property'){
   if(next.profile!==V100_PROFILE||!node||!['mobility','sockets','magnets','charge','tool','uses','ore','turns'].includes(cmd.key)||!Object.hasOwn(node.props,cmd.key))return fail('Propriedade indisponível.');
   if(cmd.key==='tool'&&!V100_TOOLS.includes(cmd.value))return fail('Ferramenta indisponível.');
   if(cmd.key==='sockets'&&Array.isArray(cmd.value)&&cmd.value.some(value=>value!==null&&value!=='bar'))return fail('Encaixe inválido.');
   node.props[cmd.key]=clone(cmd.value);if(['magnets','sockets'].includes(cmd.key)&&!Array.isArray(cmd.value))return fail('Configure os lados do carrinho.');if(node.type==='crate'&&cmd.key==='magnets')for(const side of node.props.magnets)node.props.sockets[side]=null;if(node.type==='crate'&&cmd.key==='sockets')node.props.magnets=node.props.magnets.filter(side=>node.props.sockets[side]===null);if(node.type==='tool'&&cmd.key==='tool')node.props.uses=cmd.value==='magnet'?1:5;if(!validDraft(next,validate))return fail('Valor incompatível com a versão 100.');
  }else if(cmd.type==='variant'){
   if(next.profile!==V100_PROFILE||!node)return fail('Componente indisponível.');
   const pipe=pipeTypes.includes(node.type)&&pipeTypes.includes(cmd.value);
   const plant=p.environment?.theme==='vegetation'&&VEGETATION_TYPES.includes(node.type)&&VEGETATION_TYPES.includes(cmd.value);
   const rock=ROCK_TYPES.includes(node.type)&&ROCK_TYPES.includes(cmd.value);
   if(!pipe&&!plant&&!rock)return fail('Variante indisponível.');
   if(node.type===cmd.value)return {ok:true};
   const props=defaultV100Props(cmd.value);
   if(plant&&node.props.layer)props.layer=node.props.layer;
   if(rock&&node.props.material)props.material=terrain[cmd.value];
   if(rock&&node.props.rotation)props.rotation=node.props.rotation;
   if(pipe)props.turns=bestRotation(p.components,cmd.value,node.at);
   node.type=cmd.value;
   node.props=props;
  }else if(cmd.type==='theme'){
   if(next.profile!==V100_PROFILE||!p||!Object.hasOwn(PHASE_THEMES,cmd.value))return fail('Tema indisponível.');
   p.environment??={dark:false,requiresMagneticDelivery:false};
   if(cmd.value==='classic')delete p.environment.theme;
   else p.environment.theme=cmd.value;
  }else if(cmd.type==='environment'){
   if(next.profile!==V100_PROFILE||!p||!['dark','requiresMagneticDelivery'].includes(cmd.key)||typeof cmd.value!=='boolean')return fail('Ambiente inválido.');p.environment??={dark:false,requiresMagneticDelivery:false};p.environment[cmd.key]=cmd.value;
  }else return fail('Comando de edição desconhecido.');
  if(next.profile===V100_PROFILE&&p?.components.some(c=>c.type==='charger'&&c.props.receiver)){
   const occupied=new Set(p.components.filter(c=>c.type!=='crate'&&!VEGETATION_TYPES.includes(c.type)).map(c=>c.at.x+','+c.at.y));
   for(const c of p.components){
    const at=receiverAt(c);
    if(!at)continue;
    const key=at.x+','+at.y;
    if(at.x<0||at.x>=6||at.y<0||at.y>=11||occupied.has(key))return fail('A placa precisa de uma casa livre ou com uma caixa.');
    occupied.add(key);
   }
  }
  if(cmd.type.startsWith('base-')||cmd.type==='metadata'||cmd.phaseId==='@base')return {ok:true};
  connectExits(next);
  if(next.profile===V100_PROFILE){
   for(const phase of next.phases){
    const exits=phase.components.filter(c=>c.type==='exit');
    if(exits.filter(c=>!c.props.fixed).length>1)return fail('Já existe uma saída automática nesta fase.');
    if(exits.filter(c=>c.props.destination.kind==='complete').length>1)return fail('Só é permitido um EXIT. Na última fase, o automático já é EXIT.');
    for(const {props} of exits){
     const d=props.destination;
     if(!d||!['phase','complete'].includes(d.kind))return fail('Destino inválido.');
     if(d.kind==='phase'&&!next.phases.some(q=>q!==phase&&q.id===d.phaseId))return fail('Escolha outra fase existente. Revise os portais que apontam para esta fase.');
     if(props.selected?.some(id=>!phase.objectives.some(o=>o.deliveryIds.includes(id))))return fail('Revise a saída vinculada a esse objetivo antes de removê-lo.');
    }
   }
   if((cmd.type==='portal'||cmd.portal)&&!validDraft(next,validate))return fail('Configuração de portal inválida.');
  }
  if(cmd.preset&&!validDraft(next,validate))return fail('Revise as propriedades e a posição da peça.');
  return {ok:true,componentId:affectedId};
 }
 function execute(cmd){
  if(active&&cmd?.type==='metadata'){
   const full=clone(source),result=applyCommand(full,cmd);
   return result.ok?commit(full):result;
  }
  if(active&&(typeof cmd?.type!=='string'||cmd.type.startsWith('base-')||cmd?.phaseId==='@base'))return fail('Volte à Base para editar os portais.');
  const next=workingCopy();
  const result=applyCommand(next,cmd);
  if(!result.ok)return result;
  const saved=saveChanges(next);
  return saved.ok&&result.componentId?{...saved,componentId:result.componentId}:saved;
 }
 function editComponents(cmd,ids){
  const next=workingCopy();
  const phase=next.phases.find(p=>p.id===cmd.phaseId);
  if(!ids.length||!phase||!ids.every(id=>phase.components.some(c=>c.id===id)))return fail('Seleção inválida.');
  for(const id of new Set(ids)){
   // Removing one end of an internal portal also removes its partner.
   if(cmd.type==='remove'&&!phase.components.some(c=>c.id===id))continue;
   const command={...cmd,componentId:id};
   if(cmd.type==='crate'){
    const cargo=phase.components.find(c=>c.id===id).props.cargo;
    if(cmd.keepCargo){
     if(!cargo)return fail('Todas as caixas precisam de conteúdo para vincular uma entrega.');
     command.ore=cargo.ore;
    }
    if(cmd.keepGoal&&cargo)command.goalId=phase.objectives.find(g=>g.deliveryIds.includes(cargo.deliveryId))?.id??'none';
   }
   const result=applyCommand(next,command);
   if(!result.ok)return result;
  }
  return saveChanges(next);
 }
 function history(from,to){
  if(!from.length||rev===Number.MAX_SAFE_INTEGER)return fail('Histórico indisponível.');
  const entry=from.pop();
  to.push({source,scope:entry.scope});
  source=entry.source;
  rev++;
  const before=active;
  active=entry.scope&&source.base.gates?.[entry.scope]?.phases?entry.scope:0;
  return {ok:true,changed:true,...(before!==active?{switchMission:true}:{})};
 }
 return Object.freeze({
  openMission,get missionIndex(){return active;},get editorSource(){return clone(missionSource(source,active));},
  get source(){return clone(source);},get revision(){return rev;},get contentVersion(){return 'studio-'+rev;},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},
  validate:()=>validate(source),execute,editComponents,
  upgradeClassicDraft(input){
   if(source.campaignId!=='classic-master-draft'||input.campaignId!==source.campaignId||!validDraft(input,validate))return fail('Não foi possível atualizar o rascunho da Clássica.');
   return commit(clone(input));
  },
  importRevision(input,nextRevision){
   if(!Number.isSafeInteger(nextRevision)||nextRevision<=rev||input?.campaignId!==source.campaignId)return fail('A resolução exige uma revisão nova da mesma campanha.');
   const result=validate(input);if(!result.ok)return {ok:false,message:'Corrija a campanha antes de resolver.',issues:result.issues};
   return commit(clone(input),nextRevision);
  },
  undo:()=>history(past,future),
  redo:()=>history(future,past),
  importJSON(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BYTES)return fail('O JSON excede 1 MiB.');let data;try{data=JSON.parse(text);}catch{return fail('JSON inválido.');}const result=validate(data);if(!result.ok)return {ok:false,message:'Corrija o JSON antes de importar.',issues:result.issues};return commit(clone(data));},
  exportJSON(){const result=validate(source);return result.ok?{ok:true,text:JSON.stringify(source,null,2)}:{ok:false,message:'Corrija a validação antes de exportar uma campanha.',issues:result.issues};},
  serialize(){return serializedDraft(source,rev);},
 });
}
export function restoreStudioDocument(text,validate){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BYTES)return fail('Rascunho inválido ou excessivo.');
 try{
  const data=JSON.parse(text);
  if(data?.kind!==draftKind||!Number.isSafeInteger(data.revision)||Object.keys(data).length!==4)return fail('Formato de rascunho não suportado.');
  const document=createStudioDocument(playableSource(data),{validate,revision:data.revision,allowInvalid:true});
  baselines.set(document,new Map([[DRAFT_PREFIX+encodeURIComponent(document.source.campaignId),text]]));
  return {ok:true,document,version:data.version};
 }catch{return fail('Não foi possível recuperar este rascunho.');}
}
export function saveStudioDocument(storage,document,{activate=true}={}){
 try{if(isStudioDocumentTrashed(storage,document.source.campaignId))return fail('Este desafio está na lixeira. Restaure em Meus desafios antes de editar.');}catch{return fail('Armazenamento indisponível; edição continua em memória.');}
 const text=document.serialize();if(new TextEncoder().encode(text).length>MAX_BYTES)return fail('Rascunho excede 1 MiB. Exporte uma cópia.');
 try{const key=DRAFT_PREFIX+encodeURIComponent(document.source.campaignId),previous=storage.getItem(key);
 if(previous===null&&!hasDraftSlot(storage,document.source.campaignId))return fail(capacityMessage);
 if(previous!==null){
  let old;
  try{old=JSON.parse(previous);}catch{return fail('Um rascunho anterior ilegível foi preservado. Crie outro desafio ou exporte uma cópia.');}
  if(old?.kind!==draftKind||![1,2].includes(old.version)||old.source?.campaignId!==document.source.campaignId)
   return fail('Rascunho anterior incompatível preservado. Crie outro desafio.');
 }
 const baseline=baselines.get(document)?.get(key)??null;
 if(previous!==baseline&&previous!==text)return {...fail('Outra versão local foi preservada. Exporte a edição em memória antes de reabrir.'),conflict:true};
 storage.setItem(key,text);
 if(!baselines.has(document))baselines.set(document,new Map());
 baselines.get(document).set(key,text);
 if(activate)storage.setItem(ACTIVE_KEY,document.source.campaignId);
 return {ok:true};
 }catch{return fail('Não foi possível salvar neste navegador. Exporte uma cópia; edição continua em memória.');}
}
// Only a real edit may fork a stale draft. Opening a tab, moving between
// views and failed writes (including quota errors) must never create copies.
export function saveStudioEdit(storage,document,validate){
 const result=saveStudioDocument(storage,document);
 if(!result.conflict)return result;
 const source=document.source;
 const latest=restoreStudioDocument(storage.getItem(DRAFT_PREFIX+encodeURIComponent(source.campaignId)),validate);
 if(!latest.ok||latest.document.source.campaignId!==source.campaignId)return result;
 source.campaignId='campaign-'+crypto.randomUUID();
 if([...source.title].length<=92)source.title+=' · cópia';
 const copy=createStudioDocument(source,{validate,allowInvalid:true});
 copy.openMission(document.missionIndex??0);
 const saved=saveStudioDocument(storage,copy);
 return saved.ok?{ok:true,copy,latest:latest.document}:saved;
}
export function readStudioDocuments(storage,validate,{migrate=false}={}){
 const documents=[],trashedDocuments=[],issues=[],pending=[];
 try{
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   if(!key?.startsWith(DRAFT_PREFIX))continue;
   const text=storage.getItem(key);
   const result=restoreStudioDocument(text,validate);
   const source=result.document?.source;
   if(!result.ok||key!==DRAFT_PREFIX+encodeURIComponent(source.campaignId)){
    issues.push('Um rascunho local inválido foi preservado sem abrir.');
    continue;
   }
   if(isStudioDocumentTrashed(storage,source.campaignId)){
    trashedDocuments.push(result.document);
    continue;
   }
   documents.push(result.document);
   if(migrate&&source.profile===V100_PROFILE&&result.version===1)pending.push(result.document);
  }
  const activeId=storage.getItem(ACTIVE_KEY);
  // Saving can add sync metadata. Finish enumerating keys first, then use the
  // same per-document concurrency guard as an edit without changing selection.
  for(const document of pending){
   const saved=saveStudioDocument(storage,document,{activate:false});
   if(!saved.ok)issues.push(saved.message);
  }
  return {ok:true,documents,trashedDocuments,activeId:documents.some(d=>d.source.campaignId===activeId)?activeId:null,issues};
 }catch{return {ok:false,documents:[],issues:['Armazenamento indisponível; edição em memória.']};}
}

function validInitialCharges(value){return Number.isInteger(value)&&value>=0&&value<=5;}
