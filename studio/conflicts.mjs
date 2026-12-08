import {createStudioDocument,saveStudioDocument} from './model.mjs?build=742b16eb1ad0';
const clone=v=>structuredClone(v);
const equal=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
function normalize(v){return Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])])):v;}
const fail=message=>({ok:false,message});
const route=id=>'/__studio-api/v1/campaigns/'+encodeURIComponent(id);
async function send(fetcher,url,body,signal){
 const response=await fetcher(url,body===undefined?{signal}:{method:'POST',headers:{'content-type':'application/json','x-minerbot-studio':'local-v1'},body:JSON.stringify(body)});
 return {...await response.json(),ok:response.ok};
}

// Compare stable IDs rather than aligning unrelated components by array index.
// Full source downloads remain available even when the table reaches its limit.
export function campaignDifferences(local,remote,limit=200){
 const rows=[];let total=0;
 const add=(path,a,b)=>{total++;if(rows.length<limit)rows.push({path,local:a===undefined?'Ausente':JSON.stringify(a),remote:b===undefined?'Ausente':JSON.stringify(b)});};
 function visit(a,b,path){
  if(equal(a,b))return;
  if(Array.isArray(a)&&Array.isArray(b)&&['phases','components','objectives'].includes(path.split('/').at(-1))){
   const left=new Map(a.map(v=>[v.id,v])),right=new Map(b.map(v=>[v.id,v]));
   if(!equal(a.map(v=>v.id),b.map(v=>v.id)))add(path+'/ordem',a.map(v=>v.id),b.map(v=>v.id));
   for(const id of new Set([...left.keys(),...right.keys()]))visit(left.get(id),right.get(id),path+'/'+id);
  }else if(a&&b&&!Array.isArray(a)&&!Array.isArray(b)&&typeof a==='object'&&typeof b==='object'){
   for(const key of new Set([...Object.keys(a),...Object.keys(b)]))visit(a[key],b[key],path+'/'+key);
  }else add(path,a,b);
 }
 visit(local,remote,'');return {rows,total,truncated:total>rows.length};
}

export function presentCampaignDifference(row,...sources){
 const names={campaignId:'Identificador da campanha',title:'Título',description:'Descrição',phases:'Fases',components:'Componentes',objectives:'Objetivos',ordem:'Ordem',name:'Nome',x:'Coluna',y:'Linha',facing:'Orientação',ore:'Minério',sessions:'Sessões de recarga',cargo:'Conteúdo da caixa',destination:'Destino da saída',kind:'Tipo de destino',phaseId:'Fase de destino',deliveryIds:'Entregas exigidas',objectiveIds:'Objetivos exigidos',collectorId:'Coletor vinculado',deliveryId:'Entrega',base:'Base padrão',templateId:'Modelo da base',profile:'Perfil',rulesetVersion:'Versão das regras',schemaVersion:'Versão do formato',id:'Identificador',type:'Tipo',mobility:'Movimentação'};
 const types={entry:'Entrada',exit:'Saída',collector:'Coletor',crate:'Caixa',wall:'Rocha',charger:'Recarga',delivery:'Entrega'};
 const parts=row.path.split('/').filter(Boolean),phases=sources.flatMap(s=>s?.phases??[]),phase=phases.find(p=>p.id===parts[1]);
 const components=phases.flatMap(p=>p.components),component=components.find(c=>c.id===parts[3]);
 const labels=[];if(phase)labels.push(phase.name);if(component)labels.push(types[component.type]??component.type);
 const leaf=parts.at(-1);if(leaf!==phase?.id&&leaf!==component?.id)labels.push(names[leaf]??leaf??'Campanha');
 const describe=v=>{
  if(typeof v==='string')return ({north:'Norte',east:'Leste',south:'Sul',west:'Oeste',bronze:'Bronze',silver:'Prata',gold:'Ouro',complete:'Concluir campanha',phase:'Próxima fase','push-only':'Empurrar'}[v])??phases.find(p=>p.id===v)?.name??types[v]??v;
  if(Array.isArray(v))return v.map(describe).join(' → ')||'Nenhum';
  if(v&&typeof v==='object'){if(v.type&&v.at)return (types[v.type]??v.type)+' · '+String.fromCharCode(65+v.at.x)+(v.at.y+1);if(v.name)return v.name;return JSON.stringify(v);}
  if(v===null)return 'Vazio';if(typeof v==='number'&&parts.at(-2)==='at')return leaf==='x'?String.fromCharCode(65+v):String(v+1);return String(v);
 };
 const value=text=>{try{return describe(JSON.parse(text));}catch{return text;}};
 return {label:labels.join(' · '),local:value(row.local),remote:value(row.remote)};
}

export async function compareWithService(document,{validate,fetcher=fetch,signal}={}){
 const localDraft=document.serialize(),source=document.source,localVersion=document.contentVersion;
 try{
  if(signal?.aborted)return {ok:false,cancelled:true};
  const remote=await send(fetcher,route(source.campaignId),undefined,signal);if(signal?.aborted)return {ok:false,cancelled:true};
  if(!remote.ok){if(remote.code==='NOT_FOUND'&&document.serialize()===localDraft)return {ok:true,localDraft,localSource:source,localVersion,remote:null,history:[],latestRevision:0,differences:campaignDifferences(source,undefined)};return remote;}
  if(!validate(remote.source).ok||remote.source.campaignId!==source.campaignId||!Number.isSafeInteger(remote.revision)||remote.revision<1||remote.revision>100||remote.latestRevision!==remote.revision||typeof remote.contentVersion!=='string')return fail('Resposta do serviço incompatível. Nenhuma cópia foi alterada.');
  const history=await send(fetcher,route(source.campaignId)+'/history',undefined,signal);if(signal?.aborted)return {ok:false,cancelled:true};
  if(!history.ok)return history;
  if(history.latestRevision!==remote.revision||!Array.isArray(history.revisions)||history.revisions.length!==remote.revision||history.revisions.some((v,i)=>v.revision!==i+1||typeof v.contentVersion!=='string')||history.revisions.at(-1).contentVersion!==remote.contentVersion)return fail('O histórico mudou durante a comparação. Atualize para comparar novamente.');
  if(document.serialize()!==localDraft)return fail('O rascunho mudou durante a comparação. Atualize para comparar novamente.');
  return {ok:true,localDraft,localSource:source,localVersion,remote,history:history.revisions,latestRevision:remote.revision,differences:campaignDifferences(source,remote.source)};
 }catch{return signal?.aborted?{ok:false,cancelled:true}:fail('Serviço local indisponível. As cópias foram preservadas.');}
}

export async function resolveServiceConflict({document,comparison,choice,storage,validate,backupId,fetcher=fetch,stillCurrent=()=>true}){
 if(!comparison?.ok||!['keep-local','use-service'].includes(choice)||document.serialize()!==comparison.localDraft||!stillCurrent())return fail('Comparação desatualizada. Compare novamente antes de escolher.');
 if(choice==='use-service'&&!comparison.remote)return fail('Não há versão do serviço para abrir.');
 const source=choice==='use-service'?comparison.remote.source:comparison.localSource;
 if(!validate(source).ok)return fail('Corrija a estrutura antes de enviar esta cópia.');
 let backup;
 try{
  // A second read detects a remote edit before changing anything in the browser;
  // the later POST still uses compare-and-swap for a race after this read.
  const head=await send(fetcher,route(source.campaignId));
  if(comparison.remote?(!head.ok||head.revision!==comparison.latestRevision||head.contentVersion!==comparison.remote.contentVersion||!equal(head.source,comparison.remote.source)):(head.ok||head.code!=='NOT_FOUND'))return fail('O serviço mudou desde a comparação. Compare novamente; nenhuma cópia foi substituída.');
  if(document.serialize()!==comparison.localDraft||!stillCurrent())return fail('O rascunho mudou durante a consulta. Compare novamente.');
  const used= comparison.history.map(v=>/^studio-(\d+)$/.exec(v.contentVersion)).filter(Boolean).map(v=>Number(v[1]));
  const nextRevision=Math.max(document.revision,...used)+1;
  if(!Number.isSafeInteger(nextRevision))return fail('Limite de revisão atingido. Exporte suas cópias.');
  if(backupId===source.campaignId)return fail('A cópia de segurança precisa de outro identificador.');
  const backupSource={...document.source,campaignId:backupId,title:[...document.source.title].slice(0,72).join('')+' · antes da resolução'};
  backup=createStudioDocument(backupSource,{validate,revision:document.revision,allowInvalid:true});
  // Prove the baseline is still writable before making the independent backup.
  const currentSaved=saveStudioDocument(storage,document);if(!currentSaved.ok)return currentSaved;
  const backupSaved=saveStudioDocument(storage,backup);if(!backupSaved.ok)return backupSaved;
  const imported=document.importRevision(source,nextRevision);if(!imported.ok)return {...imported,backup};
  const saved=saveStudioDocument(storage,document);
  if(!saved.ok)return {...saved,backup,localChanged:true};
  if(!stillCurrent())return {ok:false,backup,localChanged:true,message:'A tela mudou. Cópias locais preservadas; confira antes de enviar.'};
  let serviceRevision=comparison.latestRevision;
  if(choice==='keep-local'){
   const result=await send(fetcher,route(source.campaignId),{source:clone(source),contentVersion:'studio-'+nextRevision,expectedRevision:comparison.latestRevision});
   if(!result.ok)return {...result,backup,localChanged:true};
   serviceRevision=result.revision;
  }
  try{storage.setItem('minerbot-studio:service:v1:'+source.campaignId,JSON.stringify({revision:serviceRevision}));}
  catch{return {ok:false,backup,localChanged:true,message:'Rascunho e cópia preservados. Não foi possível guardar o vínculo com o serviço.'};}
  return {ok:true,backup,localChanged:true,serviceRevision,publishable:false,message:choice==='keep-local'?'Cópia do navegador salva como nova versão no serviço. Teste esta revisão novamente.':'Versão do serviço aberta como novo rascunho. A cópia anterior está nas suas campanhas. Teste novamente antes de conferir.'};
 }catch{return {ok:false,backup,localChanged:document.serialize()!==comparison.localDraft,message:'Não foi possível concluir a resolução. As cópias existentes foram preservadas; compare novamente.'};}
}

export async function readServiceRevision(id,revision,{validate,fetcher=fetch}={}){
 try{const result=await send(fetcher,route(id)+'?revision='+revision);if(!result.ok)return result;if(result.source?.campaignId!==id||result.revision!==revision||!validate(result.source).ok)return fail('Versão recebida incompatível.');return result;}
 catch{return fail('Não foi possível baixar esta versão. Tente novamente.');}
}
