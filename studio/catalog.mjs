// Private local catalog. Engine validation/replay is injected by the client;
// stored labels alone never establish a verified state.
export const BASE_SELECTION = '@base';
const PROOF_PREFIX = 'minerbot-studio:proof:v1:';
const VIEW_PREFIX = 'minerbot-studio:view:v1:';
const fail = message => ({ok:false,message});
const proofKey = document => PROOF_PREFIX + encodeURIComponent(document.source.campaignId) + ':' + encodeURIComponent(document.contentVersion);
export const CAMPAIGN_STATES = Object.freeze({fixes:'Precisa de ajustes',ready:'Pronta para testar',testing:'Teste em andamento',completed:'Registro pendente',verified:'Conferida no navegador'});

export async function saveVerifiedRecord(storage,document,text,verifyProof,stillCurrent=()=>true){
 const source=document.source,version=document.contentVersion,before=document.serialize(),key=proofKey(document);
 let result;try{result=await verifyProof(text,{source,contentVersion:version});}catch{return fail('Não foi possível conferir o registro. A cópia existente foi mantida.');}
 if(!result.ok||result.verifiedLocally!==true)return {...result,ok:false,message:result.issues?.[0]?.message??'Registro não conferido.'};
 if(!stillCurrent())return fail('O registro mudou durante a conferência. Confira novamente.');
 if(before!==document.serialize())return fail('A campanha mudou durante a conferência. Gere outro registro.');
 try{storage.setItem(key,text);}catch{return {...result,ok:false,message:'Registro conferido, mas não foi possível salvá-lo. Baixe uma cópia.'};}
 return {...result,publishable:false,saved:true};
}
export async function readVerifiedRecord(storage,document,verifyProof){
 let text;try{text=storage.getItem(proofKey(document));}catch{return fail('Não foi possível ler o registro local.');}
 if(text===null)return fail('Nenhum registro salvo para esta revisão.');
 const before=document.serialize();let result;try{result=await verifyProof(text,{source:document.source,contentVersion:document.contentVersion});}catch{return fail('O registro salvo não pôde ser conferido. A cópia foi mantida.');}
 if(before!==document.serialize())return fail('A revisão mudou durante a leitura.');
 return result.ok&&result.verifiedLocally===true?{...result,text,publishable:false}:{ok:false,message:'O registro salvo não confere com esta revisão.'};
}
// Keep the exact replay behind a completed card, scoped to the document and revision.
// A paused test in another view may still point at an earlier turn.
const completedTests=new WeakMap();
export function completedTestFor(document){
 const entry=completedTests.get(document);
 return entry?.version===document.contentVersion?entry.runtime:undefined;
}

export async function inspectCampaign(storage,document,{readProgress,verifyProof}){
 const source=document.source,revision=document.revision,contentVersion=document.contentVersion,validation=document.validate();
 const card={id:source.campaignId,title:source.title,description:source.description,phases:source.phases.length+(source.base?.gates??[]).reduce((total,g)=>total+(g.phases?.length??0),0),revision,contentVersion,state:validation.ok?'ready':'fixes',issues:validation.issues.length,notice:'',progress:null,proof:null,publishable:false};
 if(!validation.ok)return card;
 let proofText;
 try{proofText=storage.getItem(proofKey(document));}catch{card.notice='Armazenamento indisponível; campanha em memória.';return card;}
 if(proofText!==null){const verified=await readVerifiedRecord(storage,document,verifyProof);if(verified.ok){card.state='verified';card.proof={contentHash:verified.contentHash,summary:verified.summary};}else card.notice=verified.message;}
 let result;try{result=readProgress(storage,source,{mode:'campaign',contentVersion});}catch{card.notice||='O progresso salvo não pôde ser reconstruído. A cópia foi mantida.';return card;}
 if(result.ok){
  const runtime=result.runtime,s=runtime.state;
  if(runtime.commandCount>0)card.progress={floor:s.floor,phaseId:s.phaseIds[s.floor],phaseName:s.floors[s.floor].name,tick:runtime.tick,paused:runtime.paused,completed:s.completed,over:s.over};
  if(card.state!=='verified')card.state=s.completed?'completed':runtime.commandCount>0?'testing':'ready';
  if(card.state==='completed'&&contentVersion===document.contentVersion)completedTests.set(document,{version:contentVersion,runtime});
 }else if(result.issues?.[0]?.code!=='SAVE_NOT_FOUND')card.notice||=result.issues?.[0]?.message??'Progresso local indisponível.';
 if(revision!==document.revision||contentVersion!==document.contentVersion)return {...card,stale:true};
 return card;
}
const folded = text => String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR');
export function filterCampaigns(cards,{query='',state='all',sort='title'}={}){
 const q=folded(query.trim());const result=cards.filter(c=>(state==='all'||c.state===state)&&folded(c.title+' '+c.description).includes(q));
 return result.sort((a,b)=>sort==='phases'?b.phases-a.phases||a.title.localeCompare(b.title,'pt-BR'):a.title.localeCompare(b.title,'pt-BR'));
}
export function saveEditorView(storage,document,phaseId){
 // A secondary phase ID can also exist in the first mission.
 if(document.missionIndex)phaseId=BASE_SELECTION;
 if(phaseId!==BASE_SELECTION&&!document.source.phases.some(p=>p.id===phaseId))return fail('Fase não encontrada.');
 try{storage.setItem(VIEW_PREFIX+encodeURIComponent(document.source.campaignId),JSON.stringify({version:1,revision:document.revision,phaseId}));return {ok:true};}catch{return fail('Seleção da fase apenas em memória.');}
}
export function readEditorView(storage,document){
 const source=document.source,fallback=source.phases[0].id;
 try{const text=storage.getItem(VIEW_PREFIX+encodeURIComponent(source.campaignId));if(typeof text!=='string'||text.length>2048)return fallback;const value=JSON.parse(text);
  if(value?.version!==1||value.revision!==document.revision)return fallback;
  if(source.phases.some(p=>p.id===value.phaseId))return value.phaseId;
  return value.phaseId===BASE_SELECTION||value.phaseId==='base'?BASE_SELECTION:fallback;
 }catch{return fallback;}
}
export function duplicateCampaignDocument(document,id,createDocument,validate){
 const source=document.source;source.campaignId=id;source.title=[...source.title].slice(0,91).join('')+' · cópia';
 return createDocument(source,{validate,allowInvalid:true});
}

// Dashboard metadata is independent of the playable revision and test proofs.
const cardKey=source=>'minerbot-studio:card:v1:'+encodeURIComponent(source.campaignId);
export function readCard(storage,source){
 let data;
 try{data=JSON.parse(storage.getItem(cardKey(source)));}catch{}
 const index=data?.version===1?source.phases.findIndex(p=>p.id===data.phaseId):-1;
 return {index:Math.max(0,index),shared:data?.version===1&&Number.isSafeInteger(data.shared)?data.shared:null};
}
export function updateCard(storage,source,changes){
 const current=readCard(storage,source);
 const phaseId=changes.phaseId??source.phases[current.index].id;
 if(!source.phases.some(p=>p.id===phaseId))return false;
 try{
  storage.setItem(cardKey(source),JSON.stringify({version:1,phaseId,shared:changes.shared??current.shared}));
  return true;
 }catch{return false;}
}
