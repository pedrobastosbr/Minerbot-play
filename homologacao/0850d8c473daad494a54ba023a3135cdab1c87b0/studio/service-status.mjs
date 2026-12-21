// Read-only service observations. No browser label, stored acknowledgement or
// receipt for a different revision establishes approval of this local draft.
export const SERVICE_STATES=Object.freeze({
 loading:'Consultando serviço…',missing:'Somente no navegador',saved:'Revisão salva no serviço',
 verified:'Conferida pelo serviço local',equivalent:'Mesmo conteúdo · revisão diferente',
 diverged:'Cópias diferentes',invalid:'Registro do serviço inválido',unavailable:'Serviço indisponível',
});
const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;
const same=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
function validReceipt(remote){
 const proof=remote.verification;
 if(!proof||!['pending','invalid','verified-by-local-service'].includes(proof.state))return false;
 if(proof.state!=='verified-by-local-service')return true;
 const s=proof.summary;
 return /^[a-f0-9]{64}$/.test(proof.contentHash)&&s?.campaignId===remote.source.campaignId&&s.contentVersion===remote.contentVersion&&s.rulesetVersion===remote.source.rulesetVersion&&
  ['tick','restarts','credits','deliveries','energyRemaining'].every(k=>integer(s[k]))&&s.energyRemaining<=53;
}

export async function inspectServiceState(document,{validate,fetcher=fetch,signal,timeoutMs=5000}={}){
 const source=document.source,contentVersion=document.contentVersion,revision=document.revision,before=document.serialize();
 const base={campaignId:source.campaignId,contentVersion,revision,publishable:false};
 if(signal?.aborted)return {...base,cancelled:true};
 const controller=new AbortController();let timer,abort;
 try{
  const interrupted=new Promise((_,reject)=>{
   abort=()=>{controller.abort();reject(Error('cancelled'));};signal?.addEventListener('abort',abort,{once:true});
   timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},timeoutMs);
  });
  const response=await Promise.race([fetcher('/__studio-api/v1/campaigns/'+encodeURIComponent(source.campaignId),{signal:controller.signal}),interrupted]);
  const remote=await Promise.race([response.json(),interrupted]);
  if(signal?.aborted)return {...base,cancelled:true};
  if(before!==document.serialize())return {...base,stale:true};
  if(!response.ok){
   if(response.status===404&&remote.code==='NOT_FOUND')return {...base,state:'missing',detail:'Esta campanha ainda não foi enviada ao serviço deste computador.'};
   return {...base,state:'unavailable',detail:'Não foi possível consultar esta campanha no serviço. O rascunho foi mantido.'};
  }
  if(remote.version!==1||remote.publishable!==false||!integer(remote.revision)||remote.revision<1||remote.revision>100||remote.latestRevision!==remote.revision||typeof remote.contentVersion!=='string'||!remote.contentVersion.length||remote.contentVersion.length>128||remote.source?.campaignId!==source.campaignId||!validate(remote.source).ok||!validReceipt(remote))return {...base,state:'unavailable',detail:'Resposta do serviço incompatível. Nenhuma conferência foi atribuída à sua cópia.'};
  const observation={...base,serviceRevision:remote.revision,serviceContentVersion:remote.contentVersion,remoteVerified:remote.verification.state==='verified-by-local-service'};
  if(!same(source,remote.source))return {...observation,state:'diverged',detail:'O conteúdo das cópias é diferente. Compare antes de escolher uma versão.'};
  if(contentVersion!==remote.contentVersion)return {...observation,state:'equivalent',detail:'O conteúdo é igual, mas esta revisão ainda precisa ser enviada e conferida.'};
  if(remote.verification.state==='invalid')return {...observation,state:'invalid',detail:'O registro salvo no serviço não confere. O conteúdo e o rascunho foram preservados.'};
  if(observation.remoteVerified)return {...observation,state:'verified',contentHash:remote.verification.contentHash,summary:remote.verification.summary,detail:'O serviço reproduziu o registro desta revisão. Publicação online bloqueada.'};
  return {...observation,state:'saved',detail:'Esta revisão está salva no serviço, aguardando conferência do registro.'};
 }catch{
  if(signal?.aborted)return {...base,cancelled:true};
  if(before!==document.serialize())return {...base,stale:true};
  return {...base,state:'unavailable',detail:'Consulta indisponível ou demorada. Seus rascunhos e testes continuam no navegador.'};
 }finally{clearTimeout(timer);if(abort)signal?.removeEventListener('abort',abort);}
}

export async function loadServiceStates(documents,{signal,inspect=inspectServiceState,...options}={}){
 const results=[];let index=0;
 async function worker(){while(!signal?.aborted){if(index>=documents.length)return;const item=documents[index++];const result=await inspect(item,{...options,signal});if(!result.cancelled&&!result.stale&&!signal?.aborted)results.push(result);}}
 await Promise.all(Array.from({length:Math.min(3,documents.length)},worker));return results;
}
export function filterServiceCampaigns(cards,state='all'){
 return state==='all'?[...cards]:cards.filter(card=>card.service?.state===state);
}
