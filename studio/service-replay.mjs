import {readServiceRecord} from './service-record.mjs?build=61747eb99deb';
const fail=message=>({ok:false,message});
export function describeReplayCommand(command){
 if(!command)return 'Início na base';
 if(Array.isArray(command.args)){const a=command.args;if(command.type==='step')return 'Mover '+(a[0]===1?'para direita':a[0]===-1?'para esquerda':a[1]===1?'para baixo':'para cima');if(command.type==='charge')return 'Receber '+a[0]+' LED(s)';if(command.type==='rotate')return a[0]===1?'Girar à direita':'Girar à esquerda';return ({travel:'Viajar pelo dock',buyTool:'Comprar ferramenta',swapTools:'Trocar equipamento',repairTool:'Reparar equipamento',useTool:'Usar ferramenta',dropTool:'Soltar ferramenta',continueRun:'Continuar com um coração',restartFloor:'Reiniciar fase',inspectFloor:'Inspecionar fase'})[command.type]??'Comando v100';}
 if(command.type==='move')return 'Mover '+(command.dx===1?'para direita':command.dx===-1?'para esquerda':command.dy===1?'para baixo':'para cima');
 if(command.type==='rotate')return command.direction===1?'Girar à direita':'Girar à esquerda';
 if(command.type==='wait')return 'Esperar '+command.ticks+' unidade(s)';
 return 'Reiniciar fase';
}

// Read-only playback: each backward seek rebuilds from the original base.
// Neither a mutable runtime handle nor a manual command channel is exposed.
export function createServiceReplayController({createSession,commandSession,previewSession=()=>null,readRecord=readServiceRecord,...options}){
 let current=null,generation=0,controller=null;
 function clear(){generation++;controller?.abort();current=null;}
 function seek(position){
  if(!current)return fail('Carregue um registro conferido.');
  if(!Number.isSafeInteger(position)||position<0||position>current.commands.length)return fail('Posição inválida no registro.');
  try{
   const created=createSession(current.record.source,{mode:'campaign',contentVersion:current.record.contentVersion});if(!created.ok)return fail('Não foi possível reconstruir esta versão.');
   let message='Início na base';
   for(let i=0;i<position;i++){const result=commandSession(created.runtime,current.commands[i],{replay:true});if(!result.ok)return fail('A reprodução divergiu do registro conferido.');message=result.message;}
   current.runtime=created.runtime;current.position=position;current.message=message;return {ok:true};
  }catch{return fail('Não foi possível reconstruir este trecho.');}
 }
 return Object.freeze({
  clear,
  async select(id,revision,{expectedText}={}){
   clear();const token=generation;controller=new AbortController();const record=await readRecord(id,revision,{...options,signal:controller.signal});if(token!==generation)return {ok:false,cancelled:true};if(!record.ok)return record;
   if(expectedText!==undefined&&expectedText!==record.text)return fail('O registro mudou no serviço. Atualize a consulta antes de reproduzir.');
   try{const commands=(JSON.parse(record.text).progress?.commands??JSON.parse(record.text).commands);if(!Array.isArray(commands)||commands.length>50000)return fail('Registro sem sequência compatível.');current={record,commands:structuredClone(commands),position:0,runtime:null};const result=seek(0);if(!result.ok)current=null;return result;}
   catch{current=null;return fail('Registro sem sequência compatível.');}
  },
  seek,
  step(direction=1){
   if(!current)return fail('Carregue um registro conferido.');
   if(direction===-1)return seek(current.position-1);
   if(direction!==1||current.position>=current.commands.length)return fail('Fim ou direção inválida do registro.');
   try{const result=commandSession(current.runtime,current.commands[current.position],{replay:true});if(!result.ok)return fail('A reprodução divergiu do registro conferido.');current.position++;current.message=result.message;return {ok:true};}
   catch{seek(current.position);return fail('Não foi possível avançar este comando.');}
  },
  get view(){
   if(!current)return null;const {record,runtime,commands,position,message}=current;
   return {nativePreview:previewSession(runtime),campaignId:record.campaignId,revision:record.revision,contentVersion:record.contentVersion,title:record.title,position,total:commands.length,tick:runtime.tick,restarts:runtime.restartCount,state:runtime.state,message,command:position?structuredClone(commands[position-1]):null,nextCommand:structuredClone(commands[position]??null),expectedSummary:structuredClone(record.summary),publishable:false};
  },
 });
}
