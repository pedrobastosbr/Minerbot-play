import {storage as localStorage} from './../../preview-storage.mjs';
import {compileV100Campaign} from './authoring.mjs';
import * as original from './runtime/world.mjs?v=phase-portals';
import {captureV100Arrival,canUndoPhase,undoPhase,lastV100Command,stationClock,createV100Session,mutableV100State,commandV100Session,saveV100Progress,loadV100Progress,pauseV100Session,restoreV100Session,serializeV100Session} from './session.mjs?v=phase-portals';
export * from './runtime/world.mjs?v=phase-portals';
let runtime=null,source=null,options=null,nonce='',lastNotice=0;
let timing=null,timingKey=null;
function saveTiming(){if(timingKey)try{localStorage.setItem(timingKey,JSON.stringify(timing));}catch{}}
function loadTiming(){
 timingKey=options.preview||options.practice?null:'minerbot-mission-time:'+JSON.stringify([source.campaignId,options.contentVersion,options.mode]);
 timing=null;
 if(!runtime.commandCount||!timingKey)return;
 try{
  const saved=JSON.parse(localStorage.getItem(timingKey));
  if(Number.isFinite(saved?.start)&&(saved.end===null||Number.isFinite(saved.end)))timing=saved;
 }catch{}
}
export function confirmOfficialCompletion(){
 if(options.confirmCompletion&&runtime.state.completed)
  return options.confirmCompletion(JSON.parse(serializeV100Session(runtime).text).commands);
}
export function missionDuration(){
 return Number.isFinite(timing?.end)?Math.max(0,timing.end-timing.start):null;
}
function playableState(){
 const state=mutableV100State(runtime);
 if(!state.completed)original.restorePermanentTools(state);
 return state;
}
function startPhaseTest(){
 if(options.mode==='phase-sequence'&&options.startFloor>1&&!runtime.commandCount)
  commandV100Session(runtime,{type:'inspectFloor',args:[options.startFloor]});
}
export function initializeV100Game(input,config){source=input;options=config;nonce=config.nonce??'';const restored=config.sessionText&&(config.preview||config.practice)?restoreV100Session(config.sessionText,{source,contentVersion:config.contentVersion,mode:config.mode}):(config.preview||config.practice)?{ok:false}:loadV100Progress(localStorage,source,options),created=restored.ok?restored:createV100Session(source,options);if(!created.ok)throw new Error(created.issues[0].message);runtime=created.runtime;startPhaseTest();loadTiming();options.classic?.initialize(mutableV100State(runtime),runtime);pauseV100Session(runtime,false);return playableState();}
// After the final result explore a copy. Keep the winning replay, time and
// proof intact, including when the player closes the tab during a visit.
export function visitCompletedBase(){
 const final=runtime.state;
 if(!final.completed||!final.hub||final.floor!==0)return null;
 const visit=createV100Session(source,options);
 if(!visit.ok)return null;
 runtime=visit.runtime;
 const state=mutableV100State(runtime);
 Object.assign(state,final,{completed:false,visiting:true});
 captureV100Arrival(state);
 return state;
}
export function newGame(){const result=compileV100Campaign(source);if(!result.ok)throw Error('Desafio inválido.');return result.state;}
export function restartAuthoringOperation(){if(!source)throw Error('Desafio não carregado.');const created=createV100Session(source,options);if(!created.ok)throw Error('Desafio inválido.');runtime=created.runtime;options.classic?.newOperation(mutableV100State(runtime));startPhaseTest();timing=null;saveTiming();if(!options.preview&&!options.practice)saveV100Progress(localStorage,runtime);notifyAuthoring(true);return playableState();}
export function canUndoTest(){
 return canUndoPhase(runtime);
}
export function undoTest(){
 const restored=undoPhase(runtime);
 if(!restored.ok)return null;
 runtime=restored.runtime;
 if(!runtime.commandCount)timing=null;
 else if(timing)timing.end=null;
 saveTiming();
 saveAuthoringProgress(true);
 return mutableV100State(runtime);
}
export function saveAuthoringProgress(force=false){if(runtime&&!mutableV100State(runtime).visiting&&!options.preview&&!options.practice){saveV100Progress(localStorage,runtime);notifyAuthoring(force);}}
export function notifyAuthoring(force=false){
 if(options?.classic||parent===window||!runtime||options?.preview||mutableV100State(runtime).visiting)return;
 const now=performance.now(),s=runtime.state;
 if(!force&&!s.completed&&now-lastNotice<400)return;
 lastNotice=now;
 // The final move may be missing from storage. Send the replay for independent verification.
 const completion=s.completed&&nonce&&!options.practice?serializeV100Session(runtime).text:undefined;
 parent.postMessage({kind:'minerbot-v100-progress',nonce,completed:s.completed,over:s.over,commands:runtime.commandCount,completion},location.origin);
}
export function setAuthoringPaused(paused){if(runtime)pauseV100Session(runtime,paused);}
function apply(type,args,callbacks){
 if(!runtime)return '';
 const state=mutableV100State(runtime),{floor,over}=state;
 const blocked=options.classic?.before(state,type,args);
 if(blocked)return blocked;
 const count=runtime.commandCount,firstCommand=count===0,now=Date.now();
 const result=commandV100Session(runtime,{type,args,...(type==='step'?{autoDrill:true,...(callbacks?.pipeOff?{pipeOff:true}:{})}:{})},{...callbacks,blockLoadedOre:true});
 if(result.ok&&runtime.commandCount>count)options.classic?.after(state,floor,lastV100Command(runtime));
 if(!state.visiting&&result.ok&&firstCommand&&runtime.commandCount){timing={start:now,end:null};saveTiming();}
 if(result.ok&&state.completed&&timing?.end===null){timing.end=now;saveTiming();}
 saveAuthoringProgress(floor!==state.floor||over!==state.over);
 return result.ok?result.value:result.issues[0].message;
}
export const step=(s,dx,dy,callbacks)=>apply('step',[dx,dy],callbacks);
export const rotate=(s,direction=1,callbacks)=>apply('rotate',[direction],callbacks);
const stationTick=stationClock();
export function updateStations(room,now,paused){
 let changed=false;
 stationTick(room,now,paused,index=>{
  if(apply('supply',[index])!==1)return false;
  changed=true;
  return true;
 });
 return changed;
}
export {MAX_CONTINUES} from './session.mjs?v=phase-portals';
export const continueRun=()=>apply('continueRun',[]);
export const shock=units=>apply('shock',[units]);
export const charge=(s,units=1)=>apply('charge',[units]);
export const travel=(s,destination)=>apply('travel',[destination]);
export const buyTool=(s,type)=>apply('buyTool',[type]);
export const swapTools=(s,fromGroup,fromIndex,toGroup,toIndex,callbacks)=>apply('swapTools',[fromGroup,fromIndex,toGroup,toIndex],callbacks);
export const repairTool=(s,group,index)=>apply('repairTool',[group,index]);
export const useTool=(s,slot,callbacks)=>apply('useTool',[slot],callbacks);
export const dropTool=(s,group,index,dx,dy)=>apply('dropTool',[group,index,dx,dy]);
export const restartFloor=(s,callbacks)=>apply('restartFloor',[],callbacks);
export const inspectFloor=(s,destination,callbacks)=>apply('inspectFloor',[destination],callbacks);
