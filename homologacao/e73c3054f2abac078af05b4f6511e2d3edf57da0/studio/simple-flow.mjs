import {readVerifiedRecord,saveVerifiedRecord} from './catalog.mjs?build=79081171d814';
import {createCampaignPackage,importCampaignPackage} from './campaign-package.mjs?build=79081171d814';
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
   // An isolated phase has its own save and cannot establish campaign completion.
   if(runtime?.mode!=='campaign'&&loadProgress){const restored=loadProgress(storage,source,{mode:'campaign',contentVersion});if(restored.ok)runtime=restored.runtime;}
   if(!runtime?.state.completed||runtime.mode!=='campaign')return {ok:false,state:'test',message:'Conclua o desafio completo desde a Base para compartilhar. O teste de uma fase isolada não libera o compartilhamento.'};
   const count=runtime.commandCount,proof=await createProof(runtime);if(!current()||count!==runtime.commandCount)return {ok:false,cancelled:true};
   if(!proof.ok)return fail('Não foi possível conferir o teste. Tente novamente.');
   const text=JSON.stringify(proof.proof),pkg=await createCampaignPackage(source,contentVersion,text,{...options,stillCurrent:current});
   if(!current())return {ok:false,cancelled:true};if(!pkg.ok)return fail('O teste não corresponde a esta edição. Teste o desafio atualizado.');
   const persisted=await saveVerifiedRecord(storage,document,text,options.verifyProof,current);if(!current())return {ok:false,cancelled:true};
   return {ok:true,state:'ready',pkg,saved:persisted.ok,proofText:text,message:persisted.ok?'Teste concluído e conferido. Seu desafio está pronto.':'Desafio conferido. Baixe o arquivo para guardar uma cópia; a confirmação não pôde ser salva neste navegador.'};
  }
  const pkg=await createCampaignPackage(source,contentVersion,record.text,{...options,stillCurrent:current});if(!current())return {ok:false,cancelled:true};
  return pkg.ok?{ok:true,state:'ready',pkg,saved,proofText:record.text,message:'Teste concluído e conferido. Seu desafio está pronto.'}:fail('Não foi possível preparar esta edição. Teste novamente.');
 }catch{return fail('Não foi possível preparar o desafio. Sua edição continua disponível.');}
}
export async function openChallengeFile(text,options){
 return importCampaignPackage(text,{...options,copySuffix:' · cópia'});
}
