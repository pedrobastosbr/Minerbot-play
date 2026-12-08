import {createStudioDocument,saveStudioDocument} from './model.mjs?build=742b16eb1ad0';
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const fail=message=>({ok:false,message});
export async function requestServiceJSON(url,{fetcher=fetch,signal,timeoutMs=5000}={}){
 const controller=new AbortController();let timer,abort;
 try{
  if(signal?.aborted)return {ok:false,cancelled:true};
  const interrupted=new Promise((_,reject)=>{abort=()=>{controller.abort();reject(Error());};signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,timeoutMs);});
  const response=await Promise.race([fetcher(url,{signal:controller.signal}),interrupted]);
  const body=await Promise.race([response.json(),interrupted]);return {...body,ok:response.ok};
 }catch{return signal?.aborted?{ok:false,cancelled:true}:fail('Serviço indisponível ou consulta demorada. Suas campanhas foram preservadas.');}
 finally{clearTimeout(timer);if(abort)signal?.removeEventListener('abort',abort);}
}
export async function readServiceLibrary({after=null,...options}={}){
 const result=await requestServiceJSON('/__studio-api/v1/campaigns?limit=20'+(after===null?'':'&after='+encodeURIComponent(after)),options);
 if(!result.ok)return result;
 if(result.kind!=='minerbot-local-catalog'||result.version!==1||result.publishable!==false||!Array.isArray(result.items)||result.items.length>20||!(result.nextCursor===null||ID.test(result.nextCursor)))return fail('Catálogo do serviço incompatível. Nenhuma campanha foi alterada.');
 let previous=after;
 for(const item of result.items){
  if(!ID.test(item.campaignId)||(previous!==null&&item.campaignId<=previous)||!['saved','unavailable'].includes(item.state))return fail('Página do catálogo inconsistente. Atualize a lista.');
  if(item.state==='saved'&&(!Number.isSafeInteger(item.revision)||item.revision<1||item.revision>100||typeof item.contentVersion!=='string'||!item.contentVersion.length||item.contentVersion.length>128||typeof item.title!=='string'||!item.title.length||[...item.title].length>100||typeof item.description!=='string'||[...item.description].length>2000||!Number.isInteger(item.phases)||item.phases<1||item.phases>50))return fail('Campanha do catálogo incompatível. Atualize a lista.');
  previous=item.campaignId;
 }
 if(result.nextCursor!==null&&(result.nextCursor!==previous||!result.items.length))return fail('Continuação do catálogo incompatível. Atualize a lista.');
 return result;
}

export async function recoverServiceCampaign(item,{storage,validate,exists=()=>false,stillCurrent=()=>true,...options}={}){
 const id=item.campaignId,key='minerbot-studio:draft:v1:'+encodeURIComponent(id);
 if(!ID.test(id)||item.state!=='saved'||!Number.isSafeInteger(item.revision)||item.revision<1||item.revision>100||typeof item.contentVersion!=='string')return fail('Esta campanha não está disponível para recuperação.');
 let document;
 try{
  if(exists(id)||storage.getItem(key)!==null)return fail('Esta campanha já está neste navegador. Use Comparar versões; nenhuma cópia foi substituída.');
  const remote=await requestServiceJSON('/__studio-api/v1/campaigns/'+id,options);if(!remote.ok)return remote;
  if(remote.version!==1||remote.publishable!==false||remote.revision!==item.revision||remote.latestRevision!==item.revision||remote.contentVersion!==item.contentVersion||remote.source?.campaignId!==id||!validate(remote.source).ok)return fail('A campanha mudou ou está incompatível. Atualize o catálogo antes de recuperar.');
  const history=await requestServiceJSON('/__studio-api/v1/campaigns/'+id+'/history',options);if(!history.ok)return history;
  if(history.latestRevision!==remote.revision||!Array.isArray(history.revisions)||history.revisions.length!==remote.revision||history.revisions.some((r,i)=>r.revision!==i+1||typeof r.contentVersion!=='string')||history.revisions.at(-1).contentVersion!==remote.contentVersion)return fail('O histórico mudou durante a recuperação. Atualize o catálogo.');
  let revision=0;
  for(const row of history.revisions){const match=/^studio-(\d+)$/.exec(row.contentVersion);if(match)revision=Math.max(revision,Number(match[1]));}
  // Old browser receipts/progress may survive a missing draft. Avoid those
  // namespaces too; recovery never inherits a previously recorded test.
  for(let i=0;i<storage.length;i++){
   const name=storage.key(i);if(typeof name!=='string')continue;
   for(const prefix of ['minerbot-studio:proof:v1:'+encodeURIComponent(id)+':','minerbot-community:v1:'+encodeURIComponent(id)+':'])if(name.startsWith(prefix)){const match=/^studio-(\d+)(?:[:\-]|$)/.exec(name.slice(prefix.length));if(match)revision=Math.max(revision,Number(match[1]));}
  }
  revision++;
  if(!Number.isSafeInteger(revision))return fail('Limite de revisão atingido. Baixe uma cópia pelo histórico.');
  if(options.signal?.aborted||!stillCurrent())return {ok:false,cancelled:true};
  // Recheck after all awaits, before any write. Existing/corrupt records win.
  if(exists(id)||storage.getItem(key)!==null)return fail('Outra cópia chegou neste navegador. Use Comparar versões.');
  document=createStudioDocument(remote.source,{validate,revision});
  const saved=saveStudioDocument(storage,document);if(!saved.ok)return {...saved,document};
  try{storage.setItem('minerbot-studio:service:v1:'+id,JSON.stringify({revision:remote.revision}));}
  catch{return {ok:false,document,message:'Rascunho recuperado, mas o vínculo com o serviço não foi salvo. Compare antes de enviar.'};}
  return {ok:true,document,publishable:false,message:'Campanha recuperada como novo rascunho. Teste e confira esta revisão novamente.'};
 }catch{return {...fail('Não foi possível recuperar a campanha. As cópias existentes foram preservadas.'),...(document?{document}:{})};}
}
