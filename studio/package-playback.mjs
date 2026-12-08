import {readCampaignPackage} from './campaign-package.mjs?build=6c0172d28083';
import {createServicePreviewController} from './service-preview.mjs?build=6c0172d28083';
import {createServiceReplayController} from './service-replay.mjs?build=6c0172d28083';

// The text is captured at selection; only the package validator and in-memory
// runtime are used. No storage, campaign API, or mutable editor is consulted.
async function readPackage(text,options){
 const result=await readCampaignPackage(text,{...options,stillCurrent:()=>!options.signal?.aborted});
 if(options.signal?.aborted)return {ok:false,cancelled:true};
 return result;
}
export function createPackagePreviewController(options){
 return createServicePreviewController({...options,loadPreview:async(text,_revision,settings)=>{
  const pkg=await readPackage(text,settings);if(!pkg.ok)return pkg;
  try{
   const created=settings.createSession(pkg.source,{mode:'campaign',contentVersion:pkg.contentVersion});
   if(!created.ok)return {ok:false,message:'Não foi possível iniciar a campanha do pacote.'};
   return {ok:true,campaignId:pkg.source.campaignId,title:pkg.source.title,contentVersion:pkg.contentVersion,packageHash:pkg.packageHash,runtime:created.runtime,publishable:false};
  }catch{return {ok:false,message:'Não foi possível iniciar a campanha do pacote.'};}
 }});
}
export function createPackageReplayController(options){
 return createServiceReplayController({...options,readRecord:async(text,_revision,settings)=>{
  const pkg=await readPackage(text,settings);if(!pkg.ok)return pkg;
  return {ok:true,campaignId:pkg.source.campaignId,title:pkg.source.title,contentVersion:pkg.contentVersion,source:pkg.source,text:pkg.proofText,summary:pkg.summary,publishable:false};
 }});
}
