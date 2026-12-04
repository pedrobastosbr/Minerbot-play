import {validatePilotCampaign} from './runtime/engine/pilot-compiler.mjs';
import {verifyCompletionProof,hashProofData} from './runtime/engine/community-proof.mjs';
import {MAX_LINK_DATA_BYTES} from './link-codec.mjs';
export async function readSharedChallenge(text){
 try{
  if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_LINK_DATA_BYTES)throw Error();
  const data=JSON.parse(text),keys=['kind','version','source','contentVersion','proof'];
  if(!data||Array.isArray(data)||Object.keys(data).length!==keys.length||!keys.every(k=>Object.hasOwn(data,k))||data.kind!=='minerbot-campaign-package'||data.version!==1||typeof data.contentVersion!=='string'||!data.contentVersion.length||data.contentVersion.length>128||!validatePilotCampaign(data.source).ok||new TextEncoder().encode(JSON.stringify(data.source)).length>1024*1024||new TextEncoder().encode(JSON.stringify(data.proof)).length>4*1024*1024)throw Error();
  const verified=await verifyCompletionProof(JSON.stringify(data.proof),{source:data.source,contentVersion:data.contentVersion});if(!verified.ok||verified.verifiedLocally!==true||verified.publishable!==false)throw Error();
  const hash=await hashProofData(data);
  return {ok:true,source:structuredClone(data.source),contentVersion:data.contentVersion,progressVersion:'share-'+hash,summary:verified.summary};
 }catch{return {ok:false,message:'Este desafio não passou na conferência automática. Peça um novo link a quem enviou.'};}
}
