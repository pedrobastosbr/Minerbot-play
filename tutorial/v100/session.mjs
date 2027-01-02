import * as world from './runtime/world.mjs?v=phase-portals';
import {MAX_ENERGY,squareCoupling} from './runtime/battery.mjs';
import {configureAuthoringLevels} from './runtime/campaign.mjs?v=19';
import {compileV100Campaign,V100_PROFILE,readableTools} from './authoring.mjs';
export const V100_MAX_COMMANDS=50000;
const toolActions=new Set(['step','useTool','repairTool','continueRun','restartFloor']);
const legacyShape=type=>squareCoupling(type)!==type;
const legacyTool=tool=>legacyShape(tool?.type);
const contexts=new WeakMap(),clone=v=>structuredClone(v),canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export {canonical as canonicalV100JSON};
const fail=(code,message)=>({ok:false,issues:[{code,severity:'error',path:'',message}]});
export const MAX_CONTINUES=3;
const arrivals=new WeakMap();
export function captureV100Arrival(state){arrivals.set(state,clone(state));}
const arity={continueRun:0,supply:1,shock:1,step:2,rotate:1,charge:1,travel:1,buyTool:1,swapTools:4,repairTool:2,useTool:1,dropTool:4,restartFloor:0,inspectFloor:1};
export function validV100Command(command){
 if(!command||Object.keys(command).some(key=>!['args','type','busyCrates','autoDrill','pipeOff','batteryMagnet','permanentTools','discardRadioactive','mixedCargo','square','timedSupply','clockwise','home','framedBase','revisit'].includes(key))||!Object.hasOwn(arity,command.type)||!Array.isArray(command.args)||command.args.length!==arity[command.type])return false;
 if(Object.hasOwn(command,'permanentTools')&&(!toolActions.has(command.type)||command.permanentTools!==true))return false;
 if(Object.hasOwn(command,'batteryMagnet')&&command.batteryMagnet!==true)return false;
 if(command.busyCrates!==undefined&&(!Array.isArray(command.busyCrates)||command.busyCrates.length>66||command.busyCrates.some(x=>typeof x!=='string'||x.length>66)))return false;
 if(Object.hasOwn(command,'timedSupply')&&(!['step','rotate','useTool'].includes(command.type)||command.timedSupply!==true))return false;
 if(Object.hasOwn(command,'framedBase')&&(!['step','dropTool'].includes(command.type)||command.framedBase!==true))return false;
 if(Object.hasOwn(command,'revisit')&&(command.type!=='step'||command.revisit!==true))return false;
 if(Object.hasOwn(command,'home')&&(command.type!=='step'||command.home!==true))return false;
 if(Object.hasOwn(command,'clockwise')&&(command.type!=='step'||command.clockwise!==true))return false;
 if(Object.hasOwn(command,'square')&&(!['step','repairTool'].includes(command.type)||command.square!==true))return false;
 if(Object.hasOwn(command,'mixedCargo')&&(command.type!=='step'||command.mixedCargo!==true))return false;
 if(Object.hasOwn(command,'discardRadioactive')&&(command.type!=='step'||command.discardRadioactive!==true))return false;
 if(command.autoDrill!==undefined&&(command.type!=='step'||typeof command.autoDrill!=='boolean'))return false;
 if(Object.hasOwn(command,'pipeOff')&&(command.type!=='step'||command.pipeOff!==true))return false;
 const a=command.args,int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max,group=x=>['carry','slots'].includes(x);
 switch(command.type){case'supply':return int(a[0],0,65);case'step':return int(a[0],-1,1)&&int(a[1],-1,1)&&Math.abs(a[0])+Math.abs(a[1])===1;case'rotate':return [-1,1].includes(a[0]);case'shock':case'charge':return int(a[0],1,53);case'travel':case'inspectFloor':return int(a[0],0,50);case'buyTool':return readableTools.includes(a[0]);case'swapTools':return group(a[0])&&int(a[1],0,99)&&group(a[2])&&int(a[3],0,99);case'repairTool':return group(a[0])&&int(a[1],0,99);case'useTool':return int(a[0],0,2);case'dropTool':return group(a[0])&&int(a[1],0,99)&&int(a[2],-1,1)&&int(a[3],-1,1)&&Math.abs(a[2])+Math.abs(a[3])===1;case'continueRun':case'restartFloor':return true;default:return false;}
}
function context(runtime){const c=contexts.get(runtime);if(!c)throw new TypeError('Sessão v100 inválida.');return c;}
export const isV100Runtime=runtime=>contexts.has(runtime);
const legacyRun=Symbol();
export function createV100Session(source,{[legacyRun]:legacy=false,contentVersion='draft-1',mode='campaign',classic,isolatedPortal}={}){
 if(typeof contentVersion!=='string'||!contentVersion.length||contentVersion.length>128||!['campaign','phase-sequence'].includes(mode))return fail('REVISION_INVALID','Revisão ou modo inválido.');
 if(isolatedPortal!==undefined&&(mode!=='phase-sequence'||source?.phases?.length!==1||!Number.isInteger(isolatedPortal)||isolatedPortal<1||isolatedPortal>51))return fail('REVISION_INVALID','Destino de teste inválido.');
 const compiled=compileV100Campaign(source,{preserveIds:true,hub:!legacy&&!classic&&mode==='campaign'});if(!compiled.ok)return compiled;
 // Only the standalone Classic entry supplies the two extra rooms.
 classic?.prepare(compiled.state);
 const c={source:clone(source),contentVersion,mode,isolatedPortal,classic,commands:[],checkpoints:new Map(),state:compiled.state,blueprints:clone(compiled.state.floors),paused:false,eligible:mode==='campaign'};
 // Already shared maps with a machine or gate in the frame must stay playable.
 const base=c.blueprints[0];
 c.framedBase=!classic&&[c.state,base.shop,base.collector,...(base.extraCollectors??[]),base.charger,...(base.extraChargers??[]),
  ...(c.state.hub??[base.down,base.dock])].every(p=>!p||world.insideBase(p));
 c.legacyShapes=c.blueprints.some(level=>level.crates.some(crate=>crate.sockets?.some(legacyShape)));
 // The isolated mode uses the same machines; its completion cannot be shared.
 if(mode==='phase-sequence'){c.state.floor=1;Object.assign(c.state,c.state.floors[1].entry);c.state.unlocked=1;}
 if(mode==='campaign')captureV100Arrival(c.state);
 configureAuthoringLevels(c.blueprints);const runtime=Object.freeze({profile:V100_PROFILE,get state(){return clone(c.state);},get tick(){return c.commands.length;},get commandCount(){return c.commands.length;},get restartCount(){return c.commands.filter(x=>x.type==='restartFloor').length;},get paused(){return c.paused;},get mode(){return c.mode;},get contentVersion(){return c.contentVersion;},definition:{id:source.campaignId,rulesetVersion:'minerbot-v100'}});contexts.set(runtime,c);return {ok:true,issues:[],runtime};
}
export function mutableV100State(runtime){return context(runtime).state;}
export function lastV100Command(runtime){return clone(context(runtime).commands.at(-1));}
export function sourceV100(runtime){return clone(context(runtime).source);}
function feedingCart(level,station){
 if(station?.receiver&&station.charges<5)return level.crates.find(c=>c.energy>0&&world.sameCell(c,station.receiver));
}
// Each occupied plate has its own clock. Record only completed LEDs in the
// session so replay and proof verification never depend on wall time.
export function stationClock(){
 let room,last,active=false;
 const timers=new Map();
 return (level,now,paused,transfer)=>{
  if(level!==room){room=level;timers.clear();}
  const elapsed=active&&!paused?Math.max(0,now-last):0;
  last=now;
  active=!paused;
  if(paused||(!level.receiver&&!level.extraChargers))return;
  [level,...(level.extraChargers??[])].forEach((station,index)=>{
   const cart=feedingCart(level,station);
   if(!cart){timers.delete(station);return;}
   let timer=timers.get(station);
   if(timer?.cart!==cart){
    timers.set(station,{cart,ms:0});
    return;
   }
   timer.ms+=elapsed;
   while(timer.ms>=1000){
    if(!transfer(index)){timers.delete(station);break;}
    timer.ms-=1000;
    if(!feedingCart(level,station)){timers.delete(station);break;}
   }
  });
 };
}
function supplyStation(state,level,station){
  const cart=feedingCart(level,station);
  if(!cart)return false;
  station.charges++;
  cart.energy--;
  if(cart.energy||state.paid.includes(cart.deliveryId))return true;
  state.paid.push(cart.deliveryId);
  if(cart.transferred)cart.protectedDeliveryIds=[...new Set([...(cart.protectedDeliveryIds??[]),cart.deliveryId])];
  if(level.completedIn==null&&world.floorCleared(state,state.floor))level.completedIn=level.actions;
  for(let i=0;i<state.floors.length-1;i++)if(world.floorCleared(state,i))state.unlocked=Math.max(state.unlocked,i+1);
  return true;
}
export function commandV100Session(runtime,command,callbacks={}){
 if(command?.type==='travel'&&(!callbacks.replay||context(runtime).state.hub))return fail('DIRECT_TRAVEL','Entre no portal H para voltar à Base.');
 const c=context(runtime);if(!validV100Command(command))return fail('COMMAND_INVALID','Comando v100 inválido.');if(c.paused)return fail('SESSION_PAUSED','Partida pausada.');if(c.state.completed||(c.state.over&&!['continueRun','restartFloor'].includes(command.type)))return fail('SESSION_FINISHED','Partida encerrada.');if(c.commands.length>=V100_MAX_COMMANDS)return fail('COMMAND_LIMIT','Limite de comandos atingido.');
 // Older recordings include blocked attempts to enter completed portals.
 if(command.type==='step'&&c.state.hub&&c.state.floor===0){
  const target={x:c.state.x+command.args[0],y:c.state.y+command.args[1]};
  if(c.state.hub.some(g=>g.done&&world.sameCell(g,target))){
   if(callbacks.replay&&!command.revisit){
    c.commands.push(clone(command));
    return {ok:true,issues:[],value:'Missão já concluída.',tick:c.commands.length};
   }
   command={...command,revisit:true};
  }
 }
 // Reproduce historical wear and repair costs until play resumes under the new rule.
 const upgradeTools=!c.permanentTools&&toolActions.has(command.type)&&
  (command.permanentTools||!(callbacks.replayWear??callbacks.replay));
 if(upgradeTools)command={...command,permanentTools:true};
 if(command.type==='continueRun'){
  const state=c.state,remaining=state.continuesLeft??MAX_CONTINUES;
  if(c.mode!=='campaign'||!state.over||remaining<1)return fail('CONTINUE_UNAVAILABLE','Sem continuação disponível.');
  const arrival=clone(arrivals.get(state));
  c.classic?.upgradeArrival?.(arrival,state);
  for(const key of Object.keys(state))delete state[key];
  Object.assign(state,arrival,{continuesLeft:remaining-1,moves:0,over:false,chargeSession:null});
  if(c.powered)world.restoreMagnets(state);
  if(upgradeTools)c.permanentTools=true;
  if(c.permanentTools)world.restorePermanentTools(state);
  c.commands.push(clone(command));
  return {ok:true,issues:[],value:true,tick:c.commands.length};
 }
 // The first new command marks the transition, including after resuming
 // an old save. Its prefix must replay with the original single-use magnet.
 const upgrade=!c.powered&&(command.batteryMagnet||!callbacks.replay);
 if(upgrade){
  world.restoreMagnets(c.state);
  command={...command,batteryMagnet:true};
 }
 let stepCost=1;
 callbacks={...callbacks,legacyMagnet:!c.powered&&!upgrade,onStepCost:cost=>{stepCost=cost;}};
 configureAuthoringLevels(c.blueprints);const s=c.state,before=!s.hub&&command.type==='step'&&world.sameCell({x:s.x+command.args[0],y:s.y+command.args[1]},world.current(s).exit)?clone(s):null;
 const busy=new Set(command.busyCrates??[]),liveBusy=callbacks.crateBusy;callbacks={...callbacks,crateBusy:cart=>{const result=liveBusy?liveBusy(cart):busy.has(cart.id)?'A caixa ainda está em animação.':null;if(result)busy.add(cart.id);return result;}};
 // Old traces omit the flag and keep their original blocked-rock behavior.
 if(command.type==='step'){
  const level=world.current(s);
  if(c.source.base.templateId==='classic-base-00'&&['mine-25','mine-34'].includes(s.phaseIds[s.floor].replace(/^0:/,''))){
   const to={x:s.x+command.args[0],y:s.y+command.args[1]},target=level.portals?.find(p=>world.sameCell(p,to))?.target;
   const next=s.floors[target];
   if(next&&!next.crates.some(cart=>cart.transferred)&&next.required.some(id=>!s.paid.includes(id)))
    return {ok:true,issues:[],value:'Portal bloqueado.',tick:c.commands.length};
  }
  // Old replays retain their original explicit travel commands.
  if(!callbacks.replay&&level.dock)command={...command,home:true};
  callbacks.home=Boolean(s.hub)||command.home===true;
  // Only older sequential campaigns ever used the four relative landing cells.
  if(!callbacks.replay&&!level.portals&&level.crates.length)command={...command,clockwise:true};
  callbacks.legacyLanding=callbacks.replay&&!command.clockwise&&!level.portals;
  // Old recordings include failed pushes onto incompatible minerals.
  if(!callbacks.replay&&level.looseOre?.length&&(level.crates.some(c=>c.radioactive)||level.looseOre.some(o=>o.ore==='R')))
   command={...command,mixedCargo:true};
  callbacks.legacyCargo=callbacks.replay&&!command.mixedCargo;
  if(!callbacks.replay&&level.crates.some(cart=>cart.ore==='R'&&!cart.empty))
   command={...command,discardRadioactive:true};
  // Ordinary crates carrying radioactive ore did not exist in older saves.
  callbacks.discardRadioactive=command.discardRadioactive===true||level.crates.some(c=>!c.radioactive&&!c.empty&&c.ore==='R');
  callbacks.autoDrill=command.autoDrill===true;
  if(command.pipeOff){
   const point={x:s.x+command.args[0],y:s.y+command.args[1]};
   if(!world.current(s).hazards.some(p=>p.pipe&&p.interval&&world.sameCell(p,point)))return fail('PIPE_INVALID','A passagem precisa ter um cano intermitente.');
  }
  callbacks.pipeOff=command.pipeOff===true;
  // Historic commands may have passed loaded cargo over an ore deposit.
  callbacks.blockLoadedOre=callbacks.blockLoadedOre===true;
 }
 if(command.type==='supply'){
  const level=world.current(s),index=command.args[0];
  if(!supplyStation(s,level,index===0?level:level.extraChargers?.[index-1]))return fail('SUPPLY_INVALID','Não há energia disponível ou espaço na estação.');
  if(upgrade)c.powered=true;
  c.commands.push(clone(command));
  return {ok:true,issues:[],message:'',value:1,tick:c.commands.length};
 }
 if(command.type==='shock'){
  const live=world.current(s).hazards.some(p=>p.pipe&&world.sameCell(p,s));
  if(!live || command.args[0]>MAX_ENERGY-s.moves)return fail('SHOCK_INVALID','Descarga fora do conduíte ou acima da carga restante.');
  s.moves+=command.args[0];
  s.over=s.moves===MAX_ENERGY;
  if(upgrade)c.powered=true;
  c.commands.push(clone(command));
  return {ok:true,issues:[],message:'Descarga elétrica.',value:command.args[0],tick:c.commands.length};
 }
 // Old recordings may contain a failed contact between different shapes.
 // Mark new moves on legacy maps, including moves after resuming an old save.
 if(command.type==='step'||command.type==='repairTool'){
  if(!callbacks.replay&&!command.square&&(c.legacyShapes||s.equipment.slots.some(legacyTool)||s.equipment.carry.some(legacyTool)))
   command={...command,square:true};
  callbacks.legacyShapes=callbacks.replay&&!command.square;
 }
 if(upgradeTools)world.restorePermanentTools(s);
 callbacks.legacyWear=!c.permanentTools&&!upgradeTools;
 // Reproduce pre-frame paths when replaying old saves or completion proofs.
 if(command.type==='step'||command.type==='dropTool'){
  const baseMove=s.floor===0&&world.insideBase(s);
  const baseTransfer=s.floor>0&&command.type==='step'&&world.current(s).crates.length&&world.returnPortal(s)?.floor===0;
  if(!callbacks.replay&&c.framedBase&&s.mine===1&&(baseMove||baseTransfer))
   command={...command,framedBase:true};
  callbacks.framedBase=command.framedBase===true;
 }
 const method=world[command.type],args=[...command.args];if(['step','dropTool','rotate','swapTools','useTool','restartFloor','inspectFloor','repairTool','buyTool'].includes(command.type))args.push(callbacks);
 const restart=command.type==='restartFloor'?{credits:s.credits,score:s.score,debt:s.creditDebt??0,paid:[...s.paid],floor:s.floor,level:world.current(s)}:null;
 // Both drill commands remove the fragile wall in the native engine. Only
 // authored mineral walls leave a deposit, including during command replay.
 callbacks.walkClosedExit=c.mode==='phase-sequence'&&!world.mineExitOpen(s);
 const level=world.current(s),originX=s.x,originY=s.y,actions=level.actions??0;
 const rocks=(command.type==='step'||command.type==='useTool')?level.fragile:null;
 const previousTurns=s.turns;
 const previousFloor=s.floor,value=method(s,...args);
 // Keep automatic effects with the action that caused them. A blocked move
 // and the initial jump to a selected floor are not player actions.
 if(c.mode==='phase-sequence'){
  const moved=s.floor!==previousFloor||s.x!==originX||s.y!==originY||level.actions>actions;
  if(command.type==='restartFloor'||command.type==='inspectFloor')delete c.undoIndex;
  else if(command.type!=='charge'&&(command.type!=='step'||moved)&&
          (command.type!=='rotate'||s.turns!==previousTurns))c.undoIndex=c.commands.length;
 }
 // Old recordings charged on actions. Mark new actions even when no LED moves.
 if(world.current(s)===level&&level.actions>actions&&['step','rotate','useTool'].includes(command.type)&&(level.receiver||level.extraChargers?.some(station=>station.receiver))){
  if(!callbacks.replay)command={...command,timedSupply:true};
  else if(!command.timedSupply)for(const station of [level,...(level.extraChargers??[])])supplyStation(s,level,station);
 }
 if(rocks&&level.fragile?.length<rocks.length){
  for(const rock of rocks)if(rock.ore&&!level.fragile.includes(rock)){
   const deposit={...rock};
   // The collector takes its own cover without awarding a delivery.
   if(!world.sameCell(level.collector,rock)){
    if(rock.ore==='gravel')(level.gravel??=[]).push(deposit);
    else level.looseOre.push(deposit);
   }
   callbacks.onCrush?.(deposit,rock.x-originX,rock.y-originY);
  }
 }
 // The blocked attempt leaves the state unchanged and stays out of old and new proof formats.
 if(value===world.LOADED_CRATE_ORE_BLOCK)return {ok:true,issues:[],message:value,value,tick:c.commands.length};
 if(restart&&world.current(s)!==restart.level){
  if(restart.level.shop?.offers)world.current(s).shop.offers=clone(restart.level.shop.offers);
  // Authored loose deposits can be collected by any empty cart. Reconcile the
  // native restart refund using delivery IDs, instead of assuming cart ID = ore ID.
  const {mission,number}=restart.level;
  const authored=s.hub&&number?(mission?c.source.base.gates[mission]:c.source).phases[number-1]:c.source.phases.find(phase=>phase.id===s.phaseIds[restart.floor]);
  if(authored){const prices={bronze:15,silver:25,gold:40,radioactive:0},values=new Map(authored.components.flatMap(component=>component.props.cargo?[[component.props.cargo.deliveryId,prices[component.props.cargo.ore]]]:component.type==='ore'?[[component.props.deliveryId,prices[component.props.ore]]]:[]));const earned=restart.paid.filter(id=>!s.paid.includes(id)).reduce((sum,id)=>sum+(values.get(s.hub?id.slice(2):id)??0),0),refund=Math.min(restart.credits,earned);s.credits=restart.credits-refund;s.score=Math.max(0,restart.score-earned);s.creditDebt=restart.debt+earned-refund;if(!s.creditDebt)delete s.creditDebt;}
 }

 if(upgrade)c.powered=true;
 if(upgradeTools)c.permanentTools=true;
 if(c.permanentTools&&restart)world.restorePermanentTools(s);
 if(c.powered&&restart)world.restoreMagnets(s);
 if(command.type==='inspectFloor')c.eligible=false;
 if(before&&s.mine!==1){
  // The author's last original mine door ends this challenge, rather than opening Mina 2.
  const x=before.floors[before.floor].exit.x,y=before.floors[before.floor].exit.y,credits=s.credits,equipment=clone(s.equipment);Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,before,{x,y,moves:before.moves+stepCost,credits,equipment,completed:true});
 }
 c.commands.push(clone({...command,...(busy.size?{busyCrates:[...busy]}:{})}));
 if(!s.hub&&c.source.base.templateId==='classic-base-00'&&s.floor===s.floors.length-1)s.completed=true;
 if(c.mode==='campaign'&&previousFloor!==s.floor)captureV100Arrival(s);
 if(c.eligible&&!s.over&&s.floor>previousFloor&&!c.checkpoints.has(s.floor)){
  c.checkpoints.set(s.floor,{floor:s.floor,commandCount:c.commands.length,battery:MAX_ENERGY-s.moves});
 }
 return {ok:true,issues:[],message:typeof value==='string'?value:command.type==='charge'?`Recarga: ${value} LED(s).`:'',value,tick:c.commands.length};
}
export function pauseV100Session(runtime,paused){if(typeof paused!=='boolean')return fail('PAUSE_INVALID','Pausa inválida.');context(runtime).paused=paused;return {ok:true,issues:[]};}
export function serializeV100Session(runtime){const c=context(runtime),text=JSON.stringify({kind:'minerbot-v100-session',version:c.state.hub?2:1,source:c.source,contentVersion:c.contentVersion,mode:c.mode,isolatedPortal:c.isolatedPortal,paused:c.paused,commands:c.commands});return new TextEncoder().encode(text).length<=4*1024*1024?{ok:true,issues:[],text}:fail('SAVE_TOO_LARGE','Partida excede o limite.');}
export function restoreV100Session(text,expected={}){
 try{if(typeof text!=='string'||text.length>4*1024*1024)return fail('SAVE_INVALID','Partida inválida.');const d=JSON.parse(text);if(d.kind!=='minerbot-v100-session'||![1,2].includes(d.version)||Object.keys(d).filter(k=>k!=='isolatedPortal').sort().join(',')!=='commands,contentVersion,kind,mode,paused,source,version'||typeof d.paused!=='boolean'||!Array.isArray(d.commands)||d.commands.length>V100_MAX_COMMANDS||!d.commands.every(validV100Command))return fail('SAVE_INVALID','Partida incompatível.');
 if(expected.isolatedPortal!==undefined&&expected.isolatedPortal!==d.isolatedPortal)return fail('SAVE_CONTENT_MISMATCH','Teste de outra saída.');
 if(expected.source&&canonical(expected.source)!==canonical(d.source)||expected.contentVersion&&expected.contentVersion!==d.contentVersion||expected.mode&&expected.mode!==d.mode)return fail('SAVE_CONTENT_MISMATCH','Partida de outro conteúdo preservada.');
 return replaySession(d);
 }catch{return fail('SAVE_INVALID','Não foi possível reconstruir esta partida.');}
}
function replaySession(d){
 // Saves recorded before hubs used the numbered exit, even on drafts with gates.
 const result=createV100Session(d.source,{...d,[legacyRun]:d.version===1});if(!result.ok)return result;for(const command of d.commands){const applied=commandV100Session(result.runtime,command,{replay:true});if(!applied.ok)return applied;}
 // A completed replay must keep the historical final state used to verify its proof.
 const state=mutableV100State(result.runtime);
 if(!state.completed){
  world.restoreMagnets(state);
  world.restorePermanentTools(state);
 }
 pauseV100Session(result.runtime,d.paused);
 return result;
}
export function canUndoPhase(runtime){
 return context(runtime).undoIndex!==undefined;
}
export function undoPhase(runtime){
 const c=context(runtime);
 if(!canUndoPhase(runtime))return fail('UNDO_UNAVAILABLE','Nenhuma ação para desfazer.');
 return replaySession({...c,commands:c.commands.slice(0,c.undoIndex)});
}
export function listV100Checkpoints(runtime){
 return [...context(runtime).checkpoints.values()].reverse().map(checkpoint=>({...checkpoint}));
}
export function restoreV100Checkpoint(runtime,floor){
 const c=context(runtime),checkpoint=c.checkpoints.get(floor);
 // Only eligible runs create checkpoints. Replaying the prefix discards any later inspection.
 if(!checkpoint)return fail('CHECKPOINT_NOT_FOUND','Ponto de retomada indisponível.');
 const restored=createV100Session(c.source,{contentVersion:c.contentVersion,mode:c.mode,[legacyRun]:!c.state.hub});
 if(!restored.ok)return restored;
 for(const command of c.commands.slice(0,checkpoint.commandCount)){
  const applied=commandV100Session(restored.runtime,command,{replay:true});
  if(!applied.ok)return applied;
 }
 world.restoreMagnets(mutableV100State(restored.runtime));
 world.restorePermanentTools(mutableV100State(restored.runtime));
 return restored;
}
const key=(source,options={})=>'minerbot-community:v100:'+encodeURIComponent(source.campaignId)+':'+encodeURIComponent(options.contentVersion??'draft-1')+':'+(options.mode??'campaign');
export function saveV100Progress(storage,runtime){try{const c=context(runtime),result=serializeV100Session(runtime);if(!result.ok)return result;const k=key(c.source,c),old=storage.getItem(k);if(old!==null){const parsed=JSON.parse(old);if(canonical(parsed.source)!==canonical(c.source))return fail('SAVE_CONTENT_MISMATCH','Outra partida foi preservada.');}storage.setItem(k,result.text);return {ok:true,issues:[]};}catch{return fail('SAVE_UNAVAILABLE','Progresso apenas em memória.');}}
export function loadV100Progress(storage,source,options={}){try{const text=storage.getItem(key(source,options));return text===null?fail('SAVE_NOT_FOUND','Nenhuma partida salva.'):restoreV100Session(text,{source,...options});}catch{return fail('SAVE_UNAVAILABLE','Armazenamento indisponível.');}}
export async function hashV100Data(data){const bytes=new TextEncoder().encode(canonical(data)),hash=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function summary(runtime){const s=runtime.state;return {completed:s.completed===true,credits:s.credits,score:s.score,paid:s.paid.length,tick:runtime.tick,commands:runtime.commandCount,stateHash:await hashV100Data(s)};}
export async function createV100Proof(runtime){const c=context(runtime);if(!c.state.completed||!c.eligible||c.mode!=='campaign')return fail('COMPLETION_REQUIRED','Conclua desde a Base, sem usar inspeção de fases.');return {ok:true,proof:{kind:'minerbot-v100-proof',version:1,contentHash:await hashV100Data(c.source),contentVersion:c.contentVersion,commands:clone(c.commands),summary:await summary(runtime)}};}
export async function verifyV100Proof(text,{source,contentVersion}={}){
 try{if(typeof text!=='string'||text.length>4*1024*1024)return fail('PROOF_INVALID','Registro inválido.');const p=JSON.parse(text);if(p.kind!=='minerbot-v100-proof'||p.version!==1||Object.keys(p).sort().join(',')!=='commands,contentHash,contentVersion,kind,summary,version'||p.contentVersion!==contentVersion||p.contentHash!==await hashV100Data(source)||!Array.isArray(p.commands)||p.commands.length>V100_MAX_COMMANDS||!p.commands.every(validV100Command))return fail('PROOF_INVALID','Registro não confere.');const created=createV100Session(source,{contentVersion});if(!created.ok)return created;for(const command of p.commands)if(!commandV100Session(created.runtime,command,{replay:true}).ok)return fail('PROOF_REPLAY','Registro não reproduzível.');const c=context(created.runtime),actual=await summary(created.runtime);if(!c.eligible||!actual.completed||canonical(actual)!==canonical(p.summary))return fail('PROOF_REPLAY','Conclusão não confirmada.');return {ok:true,verifiedLocally:true,publishable:false,summary:actual,contentHash:p.contentHash};
 }catch{return fail('PROOF_INVALID','Registro inválido.');}
}
