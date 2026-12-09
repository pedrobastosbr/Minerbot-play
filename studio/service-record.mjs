import {requestServiceJSON} from './service-library.mjs?build=59d2bd80dcda';
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const revision=n=>Number.isSafeInteger(n)&&n>=1&&n<=100;
const fail=message=>({ok:false,message});
const canonical=v=>JSON.stringify(v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);

export async function readServiceRecordHistory(id,options={}){
 if(!ID.test(id))return fail('Campanha inválida.');
 const result=await requestServiceJSON('/__studio-api/v1/campaigns/'+id+'/history',options);if(!result.ok)return result;
 if(result.publishable!==false||!revision(result.latestRevision)||!Array.isArray(result.revisions)||result.revisions.length!==result.latestRevision||result.revisions.some((row,i)=>row.revision!==i+1||typeof row.contentVersion!=='string'||!row.contentVersion.length||row.contentVersion.length>128||typeof row.title!=='string'||[...row.title].length>100))return fail('Histórico incompatível. Atualize a consulta.');
 return result;
}
export async function readServiceRecord(id,n,{validate,verifyProof,...options}={}){
 if(!ID.test(id)||!revision(n))return fail('Escolha uma campanha e versão válidas.');
 const result=await requestServiceJSON('/__studio-api/v1/campaigns/'+id+'/record?revision='+n,options);if(!result.ok)return result;
 try{
  if(result.kind!=='minerbot-service-record'||result.version!==1||result.publishable!==false||result.campaignId!==id||result.revision!==n||!revision(result.latestRevision)||result.latestRevision<n||result.source?.campaignId!==id||!validate(result.source).ok||typeof result.contentVersion!=='string'||!result.contentVersion.length||result.contentVersion.length>128||typeof result.text!=='string'||new TextEncoder().encode(result.text).length>4*1024*1024)return fail('Registro recebido incompatível com a campanha/versão escolhida. Download bloqueado.');
  // Reproduce the downloaded candidate against the server's versioned source.
  // This does not write a browser receipt or approve the open authoring draft.
  const verified=await verifyProof(result.text,{source:result.source,contentVersion:result.contentVersion});
  if(options.signal?.aborted)return {ok:false,cancelled:true};
  if(!verified.ok||verified.verifiedLocally!==true||verified.publishable!==false||verified.contentHash!==result.contentHash||canonical(verified.summary)!==canonical(result.summary))return fail('O registro recebido não confere com o conteúdo desta versão. Download bloqueado.');
  return {ok:true,campaignId:id,revision:n,latestRevision:result.latestRevision,title:result.source.title,source:structuredClone(result.source),contentVersion:result.contentVersion,summary:verified.summary,contentHash:verified.contentHash,text:result.text,publishable:false,filename:id+'-registro-servico-v'+n+'.json'};
 }catch{return fail('Não foi possível conferir o registro recebido. Download bloqueado.');}
}
