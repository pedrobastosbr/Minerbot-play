import {requestServiceJSON} from './service-library.mjs?build=134d83983b52';
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const revision=n=>Number.isSafeInteger(n)&&n>=1&&n<=100;
const fail=message=>({ok:false,message});

export async function loadServicePreview(id,n,{validate,createSession,...options}={}){
 if(!ID.test(id)||!revision(n))return fail('Escolha uma campanha e versão válidas.');
 const result=await requestServiceJSON('/__studio-api/v1/campaigns/'+id+'?revision='+n,options);if(!result.ok)return result;
 try{
  if(result.version!==1||result.publishable!==false||result.revision!==n||!revision(result.latestRevision)||result.latestRevision<n||result.source?.campaignId!==id||!validate(result.source).ok||typeof result.contentVersion!=='string'||!result.contentVersion.length||result.contentVersion.length>128)return fail('A versão recebida está incompatível. A prévia não foi iniciada.');
  if(options.signal?.aborted)return {ok:false,cancelled:true};
  const created=createSession(result.source,{mode:'campaign',contentVersion:result.contentVersion});
  if(!created.ok)return fail(created.issues?.[0]?.message??'Não foi possível iniciar esta versão.');
  return {ok:true,campaignId:id,revision:n,latestRevision:result.latestRevision,contentVersion:result.contentVersion,title:result.source.title,runtime:created.runtime,publishable:false};
 }catch{return fail('Não foi possível iniciar esta versão. O rascunho foi preservado.');}
}

// In-memory play only: no persistence, proof generation, editor handles or
// service writes. Selection invalidates the old session before awaiting I/O.
export function createServicePreviewController({commandSession,pauseSession,loadPreview=loadServicePreview,...options}){
 let current=null,generation=0,controller=null;
 function clear(){generation++;controller?.abort();if(current)pauseSession(current.runtime,true);current=null;}
 return Object.freeze({
  get current(){return current;},
  clear,
  async select(id,n){clear();const token=generation;controller=new AbortController();const result=await loadPreview(id,n,{...options,signal:controller.signal});if(token!==generation)return {ok:false,cancelled:true};if(result.ok)current=result;return result;},
  command(value){return current?commandSession(current.runtime,value):fail('Carregue uma versão antes de jogar.');},
  pause(value){if(!current)return fail('Carregue uma versão antes de jogar.');return pauseSession(current.runtime,value);},
 });
}
