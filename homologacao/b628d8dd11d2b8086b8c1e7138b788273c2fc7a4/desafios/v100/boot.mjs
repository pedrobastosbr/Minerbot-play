import {gameText} from './english.mjs';
import {communityRequest,rememberPlayed} from '../../community-client.mjs';
import {decodeChallengeLink} from '../v1/link-codec.mjs';
import {validateV100Campaign} from './authoring.mjs';
import {verifyV100Proof,hashV100Data} from './session.mjs';
export async function loadV100Challenge(){
 const studioPlay=new URL('../../studio/play/',import.meta.url).pathname;
 if(parent!==window&&(location.pathname===studioPlay||location.pathname==='/__studio-v100/'&&['localhost','127.0.0.1'].includes(location.hostname))){
  const nonce=location.hash.slice(1);if(!/^[a-zA-Z0-9-]{1,80}$/.test(nonce))throw Error('Missing test ID.');
  return await new Promise(resolve=>{const listen=event=>{if(event.source!==parent||event.origin!==location.origin||event.data?.kind!=='minerbot-v100-load'||event.data.nonce!==nonce)return;const d=event.data;if(!validateV100Campaign(d.source).ok||typeof d.contentVersion!=='string'||!d.contentVersion.length||d.contentVersion.length>128)return;removeEventListener('message',listen);resolve({source:d.source,options:{contentVersion:d.contentVersion,isolatedPortal:d.isolatedPortal,startFloor:d.startFloor,slateFloor:Number.isInteger(d.slateFloor)&&d.slateFloor>0&&d.slateFloor<=50?d.slateFloor:undefined,mode:d.mode??'campaign',nonce,preview:Boolean(d.preview),practice:Boolean(d.practice),sessionText:typeof d.sessionText==='string'?d.sessionText:undefined}});};addEventListener('message',listen);parent.postMessage({kind:'minerbot-v100-ready',nonce},location.origin);});
 }
 const params=new URLSearchParams(location.search),mission=params.get('mission'),version=params.get('version');
 if(mission||version){try{if(!/^[a-f0-9]{32}$/.test(mission??'')||!/^[a-f0-9]{64}$/.test(version??''))throw Error();const pkg=await communityRequest('/v1/missions/'+mission+'/'+version);const result=await readV100Package(JSON.stringify(pkg));if(!result.ok||result.options.contentVersion!=='share-'+version)throw Error();rememberPlayed({id:mission,version,campaignId:result.source.campaignId,title:result.source.title});return result;}catch{return chooseV100Package('Could not open this community mission. Try again from the menu or open the challenge file.');}}
 const decoded=await decodeChallengeLink(location.hash);if(!decoded.ok)return chooseV100Package(location.hash?gameText(decoded.message):'Open your challenge file to play.');const result=await readV100Package(decoded.text);return result.ok?result:chooseV100Package(result.message);
}
export async function readV100Package(text){
 try{if(typeof text!=='string'||new TextEncoder().encode(text).length>6*1024*1024)throw Error();const d=JSON.parse(text);if(d.kind!=='minerbot-campaign-package'||d.version!==1||Object.keys(d).sort().join(',')!=='contentVersion,kind,proof,source,version'||typeof d.contentVersion!=='string'||!validateV100Campaign(d.source).ok)throw Error();
 const verified=await verifyV100Proof(JSON.stringify(d.proof),{source:d.source,contentVersion:d.contentVersion});if(!verified.ok)throw Error();return {ok:true,source:d.source,options:{mode:'campaign',contentVersion:'share-'+await hashV100Data(d)}};
 }catch{return {ok:false,message:'Challenge verification failed. Ask the sender for a new link.'};}
}

async function chooseV100Package(message){
 const original=[...document.body.childNodes],panel=document.createElement('section'),heading=document.createElement('h1'),label=document.createElement('label'),input=document.createElement('input'),status=document.createElement('p');
 panel.style.cssText='max-width:600px;margin:10vh auto;padding:24px;color:#efd093;font:18px system-ui';heading.textContent='Open challenge';label.textContent='Challenge file ';input.type='file';input.accept='.json,application/json';input.id='challenge-file';status.setAttribute('role','status');status.textContent=message;label.append(input);panel.append(heading,status,label);document.body.replaceChildren(panel);document.title='Open challenge · Minerbot v100';
 return new Promise(resolve=>{input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;if(file.size>6*1024*1024){status.textContent='The file must be 6 MiB or smaller.';input.value='';return;}input.disabled=true;status.textContent='Checking challenge…';try{const result=await readV100Package(await file.text());if(!result.ok){status.textContent=result.message;return;}document.body.replaceChildren(...original);resolve(result);}catch{status.textContent='Could not read this file.';}finally{input.disabled=false;input.value='';}});});
}
