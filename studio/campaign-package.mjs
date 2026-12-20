import {activeDrafts,editableLimit,capacityMessage} from './capacity.mjs?build=dbeaf5864379';
import {createStudioDocument,saveStudioDocument} from './model.mjs?build=dbeaf5864379';
export const MAX_PACKAGE_BYTES=6*1024*1024;
const ID=/^[a-z][a-z0-9-]{0,63}$/;
const ARCHIVE='minerbot-studio:package:v1:',ORIGIN='minerbot-studio:package-origin:v1:';
const fail=message=>({ok:false,message});
const bytes=text=>new TextEncoder().encode(text).length;

export async function readCampaignPackage(text,{validate,verifyProof,hashProof,canonicalJSON,stillCurrent=()=>true}={}){
 try{
  if(typeof text!=='string'||bytes(text)>MAX_PACKAGE_BYTES)return fail('O pacote deve ser JSON de até 6 MiB.');
  const data=JSON.parse(text),keys=['kind','version','source','contentVersion','proof'];
  if(!data||Array.isArray(data)||Object.keys(data).length!==keys.length||!keys.every(k=>Object.hasOwn(data,k))||data.kind!=='minerbot-campaign-package'||data.version!==1||typeof data.contentVersion!=='string'||!data.contentVersion.length||data.contentVersion.length>128)return fail('Formato de pacote não suportado.');
  if(!validate(data.source).ok||bytes(JSON.stringify(data.source))>1024*1024)return fail('A campanha do pacote é inválida ou excede 1 MiB.');
  const proofText=JSON.stringify(data.proof);if(bytes(proofText)>4*1024*1024)return fail('O registro do pacote excede 4 MiB.');
  const result=await verifyProof(proofText,{source:data.source,contentVersion:data.contentVersion});
  if(!stillCurrent())return {ok:false,cancelled:true};
  if(!result.ok||result.verifiedLocally!==true||result.publishable!==false)return fail('O registro não comprova a conclusão desta campanha e versão.');
  const hash=await hashProof(data);if(!stillCurrent())return {ok:false,cancelled:true};
  if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash))return fail('Não foi possível identificar o pacote.');
  const savedText=canonicalJSON(data);if(bytes(savedText)>MAX_PACKAGE_BYTES)return fail('O pacote excede 6 MiB.');
  return {ok:true,text:savedText,source:structuredClone(data.source),contentVersion:data.contentVersion,proofText,summary:structuredClone(result.summary),contentHash:result.contentHash,packageHash:hash,publishable:false,filename:data.source.campaignId+'-pacote.json'};
 }catch{return fail('Pacote inválido ou conferência indisponível. Nenhuma campanha foi alterada.');}
}
export async function createCampaignPackage(source,contentVersion,proofText,options){
 try{return await readCampaignPackage(JSON.stringify({kind:'minerbot-campaign-package',version:1,source:structuredClone(source),contentVersion,proof:JSON.parse(proofText)}),options);}
 catch{return fail('Não foi possível preparar o pacote desta versão.');}
}
export async function importCampaignPackage(text,{storage,exists=()=>false,copyId,copySuffix=' · pacote',...options}={}){
 const pkg=await readCampaignPackage(text,options);if(!pkg.ok)return pkg;
 let document;
 try{
  if(options.stillCurrent&&!options.stillCurrent())return {ok:false,cancelled:true};
  const original=pkg.source.campaignId,draftKey=id=>'minerbot-studio:draft:v1:'+encodeURIComponent(id);
  const copied=exists(original)||storage.getItem(draftKey(original))!==null,id=copied?copyId:original;
  if(typeof id!=='string'||!ID.test(id)||(copied&&id===original)||exists(id)||storage.getItem(draftKey(id))!==null||storage.getItem(ORIGIN+id)!==null)return fail('A cópia de destino já existe ou é incompatível. Nenhum rascunho foi substituído.');
  let revision=0;
  if(!copied){const match=/^studio-(\d+)$/.exec(pkg.contentVersion);if(match)revision=Number(match[1]);}
  for(let i=0;i<storage.length;i++){
   const name=storage.key(i);if(typeof name!=='string')continue;
   for(const prefix of ['minerbot-studio:proof:v1:'+id+':','minerbot-community:v1:'+id+':'])if(name.startsWith(prefix)){const match=/^studio-(\d+)(?:[:\-]|$)/.exec(name.slice(prefix.length));if(match)revision=Math.max(revision,Number(match[1]));}
  }
  if(!Number.isSafeInteger(++revision))return fail('Limite de revisão atingido. Guarde o pacote original.');
  const source=structuredClone(pkg.source);source.campaignId=id;if(copied)source.title=[...source.title].slice(0,88).join('')+copySuffix;
  document=createStudioDocument(source,{validate:options.validate,revision});
  const key=ARCHIVE+pkg.packageHash,previous=storage.getItem(key);if(previous!==null&&previous!==pkg.text)return fail('Um pacote anterior incompatível foi preservado. Nenhum rascunho foi substituído.');
  if(activeDrafts(storage).size>=editableLimit)return fail(capacityMessage);
  if(previous===null)storage.setItem(key,pkg.text);
  const saved=saveStudioDocument(storage,document);if(!saved.ok)return {...saved,document,packageHash:pkg.packageHash};
  storage.setItem(ORIGIN+id,pkg.packageHash);
  return {ok:true,document,copied,packageHash:pkg.packageHash,publishable:false,message:copied?'Pacote importado como cópia independente. Teste o novo rascunho antes de conferir.':'Campanha recuperada como nova revisão. O registro original foi guardado separadamente; teste o rascunho novamente.'};
 }catch{return {ok:false,...(document?{document}:{}),message:'Não foi possível concluir o salvamento. Guarde o pacote; as cópias anteriores foram preservadas.'};}
}
export function hasPackageOrigin(storage,id){try{return storage.getItem(ORIGIN+id)!==null;}catch{return false;}}
export async function readPackageOrigin(storage,id,options){
 try{const hash=storage.getItem(ORIGIN+id);if(!hash||!/^[a-f0-9]{64}$/.test(hash))return fail('Vínculo do pacote ausente ou incompatível.');const text=storage.getItem(ARCHIVE+hash);const result=await readCampaignPackage(text,options);return result.ok&&result.packageHash===hash?result:fail('O pacote original salvo não confere. Os dados foram preservados.');}
 catch{return fail('Não foi possível consultar o pacote original.');}
}
