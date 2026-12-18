import {restoreStudioDocument,createStudioDocument} from './model.mjs?build=0f740eb16007';
import {duplicateCampaignDocument,readVerifiedRecord,saveVerifiedRecord,completedTestFor} from './catalog.mjs?build=0f740eb16007';
import {createCampaignPackage,importCampaignPackage} from './campaign-package.mjs?build=0f740eb16007';
const fail=message=>({ok:false,state:'error',message});

// Only an exact revision that has been completed can produce a sharing file.
// Proof generation, replay verification and persistence stay behind the UI.
export async function prepareChallengeShare(document,{storage,runtime,createProof,loadProgress,stillCurrent=()=>true,...options}){
 const snapshot=document.serialize(),source=document.source,contentVersion=document.contentVersion;
 const current=()=>snapshot===document.serialize()&&stillCurrent();
 try{
  const validation=document.validate();if(!validation.ok)return {ok:false,state:'fixes',message:'Ajuste os itens indicados antes de testar.',issues:validation.issues};
  let record=await readVerifiedRecord(storage,document,options.verifyProof),saved=record.ok;
  if(!current())return {ok:false,cancelled:true};
  if(!record.ok){
   // A phase or stale in-memory test must not mask a completed save for this revision.
   if(runtime?.mode!=='campaign'||!runtime.state.completed){
    runtime=completedTestFor(document);
    if(!runtime&&loadProgress){
     const restored=loadProgress(storage,source,{mode:'campaign',contentVersion});
     if(restored.ok)runtime=restored.runtime;
     else if(restored.issues?.[0]?.code&&restored.issues[0].code!=='SAVE_NOT_FOUND')return fail(restored.issues[0].message);
    }
   }
   if(!runtime?.state.completed||runtime.mode!=='campaign')return {ok:false,state:'test',message:'Conclua o desafio completo desde a Base para compartilhar. O teste de uma fase isolada não libera o compartilhamento.'};
   const count=runtime.commandCount,proof=await createProof(runtime);if(!current()||count!==runtime.commandCount)return {ok:false,cancelled:true};
   if(!proof.ok)return fail(proof.issues?.[0]?.message??'Não foi possível conferir o teste. Tente novamente.');
   const text=JSON.stringify(proof.proof),pkg=await createCampaignPackage(source,contentVersion,text,{...options,stillCurrent:current});
   if(!current())return {ok:false,cancelled:true};if(!pkg.ok)return fail(pkg.message??'Não foi possível confirmar a solução desta edição.');
   const persisted=await saveVerifiedRecord(storage,document,text,options.verifyProof,current);if(!current())return {ok:false,cancelled:true};
   return {ok:true,state:'ready',pkg,saved:persisted.ok,proofText:text,message:persisted.ok?'Teste concluído e conferido. Seu desafio está pronto.':'Desafio conferido. Baixe o arquivo para guardar uma cópia; a confirmação não pôde ser salva neste navegador.'};
  }
  const pkg=await createCampaignPackage(source,contentVersion,record.text,{...options,stillCurrent:current});if(!current())return {ok:false,cancelled:true};
  return pkg.ok?{ok:true,state:'ready',pkg,saved,proofText:record.text,message:'Teste concluído e conferido. Seu desafio está pronto.'}:fail('Não foi possível preparar esta edição. Teste novamente.');
 }catch{return fail('Não foi possível preparar o desafio. Sua edição continua disponível.');}
}
export async function openChallengeFile(text,options){
 // A local backup is an editable copy, never a verified sharing package.
 const draft=restoreStudioDocument(text,options.validate);
 if(draft.ok){
  if(options.stillCurrent?.()===false)return fail('A abertura foi cancelada.');
  const id=options.copyId;
  if(!id||id===draft.document.source.campaignId||options.exists?.(id)||options.storage.getItem('minerbot-studio:draft:v1:'+id)!==null)
   return fail('Já existe um rascunho com esse identificador. Tente abrir novamente.');
  try{
   const copy=duplicateCampaignDocument(draft.document,id,createStudioDocument,options.validate);
   return {ok:true,document:copy};
  }catch{return fail('Não foi possível abrir esta cópia. Guarde o arquivo original.');}
 }
 return importCampaignPackage(text,{...options,copySuffix:' · cópia'});
}
