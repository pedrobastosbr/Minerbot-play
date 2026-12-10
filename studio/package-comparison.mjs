import {readPackageOrigin} from './campaign-package.mjs?build=661ba7456c2d';
import {campaignDifferences} from './conflicts.mjs?build=661ba7456c2d';
const snapshots=new WeakMap();
const fail=message=>({ok:false,message});
function fingerprint(storage,id){
 const origin=storage.getItem('minerbot-studio:package-origin:v1:'+id);
 return {draft:storage.getItem('minerbot-studio:draft:v1:'+encodeURIComponent(id)),origin,archive:origin?storage.getItem('minerbot-studio:package:v1:'+origin):null};
}
export function isPackageComparisonCurrent(result,{document,storage}){
 try{const saved=snapshots.get(result);return !!saved&&saved.document===document&&document.serialize()===saved.draft&&JSON.stringify(fingerprint(storage,saved.id))===saved.fingerprint;}
 catch{return false;}
}
// Read-only comparison, including an invalid but editable local draft. Only the
// archived source must pass package/proof verification; it never approves edits.
export async function comparePackageOrigin(document,{storage,stillCurrent=()=>true,...options}){
 try{
  const draft=document.serialize(),localSource=document.source,id=localSource.campaignId;
  const before=JSON.stringify(fingerprint(storage,id));
  const origin=await readPackageOrigin(storage,id,{...options,stillCurrent});
  if(!stillCurrent())return {ok:false,cancelled:true};
  if(!origin.ok)return origin;
  if(document.serialize()!==draft||JSON.stringify(fingerprint(storage,id))!==before)return fail('O rascunho ou pacote salvo mudou durante a consulta. Atualize a comparação.');
  const result={ok:true,localSource,localVersion:document.contentVersion,localRevision:document.revision,localValid:document.validate().ok,draftText:draft,originSource:origin.source,originVersion:origin.contentVersion,packageHash:origin.packageHash,packageText:origin.text,differences:campaignDifferences(localSource,origin.source),publishable:false};
  snapshots.set(result,{document,draft,id,fingerprint:before});return result;
 }catch{return fail('Não foi possível comparar a origem. Os dados foram preservados.');}
}

// Stable-ID paths refer to the draft side only. Removed components fall back
// to their surviving phase; removed phases never redirect to another phase.
export function differenceEditorTarget(source,path){
 if(typeof path!=='string'||!path.startsWith('/'))return fail('Campo sem destino no editor.');
 const parts=path.slice(1).split('/');
 if(parts[0]==='base')return {ok:true,kind:'base',label:'Ver base',message:'Base padrão: modelo fixo, sem edição.'};
 if(parts[0]!=='phases')return {ok:true,kind:'campaign',field:['title','description'].includes(parts[0])?parts[0]:null,label:'Ver campanha',message:['title','description'].includes(parts[0])?'Informações do rascunho atual.':'Campo de identificação ou formato: somente consulta nesta tela.'};
 if(!parts[1]||parts[1]==='ordem')return {ok:true,kind:'sequence',label:'Ver sequência',message:'Sequência das fases no rascunho atual.'};
 const phase=source.phases.find(p=>p.id===parts[1]);if(!phase)return fail('Esta fase foi removida do rascunho. Consulte a origem para vê-la.');
 let component,missing=false;
 if(parts[2]==='components'&&parts[3]&&parts[3]!=='ordem'){component=phase.components.find(c=>c.id===parts[3]);missing=!component;}
 if(parts[2]==='objectives'&&parts[3]&&parts[3]!=='ordem'){const objective=phase.objectives.find(o=>o.id===parts[3]);component=phase.components.find(c=>c.id===objective?.collectorId);missing=!objective;}
 return {ok:true,kind:component?'component':'phase',phaseId:phase.id,componentId:component?.id??null,cell:component?structuredClone(component.at):null,label:component?'Ver componente':'Ver fase',message:missing?'Item removido: aberta somente a fase que permanece no rascunho.':component?'Componente do rascunho selecionado.':'Fase do rascunho selecionada.'};
}
export function resolvePackageDifferenceTarget(result,path,options){
 if(!isPackageComparisonCurrent(result,options))return fail('A comparação mudou. Atualize antes de abrir o editor.');
 if(!result.differences.rows.some(row=>row.path===path))return fail('Diferença não disponível nesta comparação.');
 return differenceEditorTarget(options.document.source,path);
}

// Navigation context is per document object and intentionally memory-only.
// It never contains proof approval or an editable copy of the campaign.
export function createOriginNavigationContext(){
 const contexts=new WeakMap();
 return Object.freeze({
  remember(document,{path,label}){if(!document||typeof path!=='string'||!path.startsWith('/')||typeof label!=='string')return false;contexts.set(document,{path,label});return true;},
  get(document){const value=contexts.get(document);return value?structuredClone(value):null;},
 });
}
export function describeOriginReturn(result,context){
 if(!result?.ok||!context)return {path:null,message:''};
 if(result.differences.rows.some(row=>row.path===context.path))return {path:context.path,message:'Retomando: '+context.label+'. Comparação atualizada com sua edição.'};
 return {path:null,message:context.label+(result.differences.truncated?': a diferença anterior não aparece nas primeiras 200 linhas. Baixe as cópias para conferir o conteúdo completo.':': esta diferença não está mais presente. Sua edição e seleção no editor foram mantidas.')};
}

// Service navigation opens only the current local draft. The service is read
// again when returning; it cannot lend approval or replace content on navigation.
export function resolveServiceDifferenceTarget(comparison,path,{document,storage,savedDraft}={}){
 try{
  if(!comparison?.ok||!comparison.remote||document.serialize()!==comparison.localDraft||storage.getItem('minerbot-studio:draft:v1:'+encodeURIComponent(document.source.campaignId))!==savedDraft)return fail('A comparação mudou. Atualize antes de abrir o editor.');
  if(!comparison.differences.rows.some(row=>row.path===path))return fail('Diferença não disponível nesta comparação.');
  return differenceEditorTarget(document.source,path);
 }catch{return fail('Não foi possível confirmar esta comparação. Atualize antes de navegar.');}
}
