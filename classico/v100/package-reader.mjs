import {validateV100Campaign} from './authoring.mjs';
import {verifyV100Proof,hashV100Data} from './session.mjs';
export async function readV100Package(text){
 try{if(typeof text!=='string'||new TextEncoder().encode(text).length>6*1024*1024)throw Error();const d=JSON.parse(text);if(d.kind!=='minerbot-campaign-package'||d.version!==1||Object.keys(d).sort().join(',')!=='contentVersion,kind,proof,source,version'||typeof d.contentVersion!=='string'||!validateV100Campaign(d.source).ok)throw Error();
 const verified=await verifyV100Proof(JSON.stringify(d.proof),{source:d.source,contentVersion:d.contentVersion});if(!verified.ok)throw Error();return {ok:true,source:d.source,options:{mode:'campaign',contentVersion:'share-'+await hashV100Data(d)}};
 }catch{return {ok:false,message:'Challenge verification failed. Ask the sender for a new link.'};}
}
