import {initialMainCampaign} from './main-campaign.mjs';
import {initialClassicMission} from './classic-maps.mjs';
import {readV100Package} from './package-reader.mjs';

async function readPublicClassic(path){
 const response=await fetch('https://minerbot.pedrobastos.com.br/v1/public-classic'+path,{credentials:'omit'});
 if(!response.ok)throw Error('Could not load the published Classic Mission.');
 return response.json();
}
export async function loadV100Challenge(){
 const url=new URL(location.href);
 const service=document.body.hasAttribute('data-official-service')?await import('../../official.mjs'):null;
 if(url.searchParams.get('campaign')==='main')return {
  source:initialMainCampaign(),options:{mode:'campaign',contentVersion:'main-hub-1'}
 };
 const read=service?.readClassic??(location.hostname==='pedrobastosbr.github.io'?readPublicClassic:null);
 let version=url.searchParams.get('version');
 if(version===null)version=(read?(await read('')).mission?.version:null)??'initial-1';
 let source;
 if(version==='initial-1')source=initialClassicMission();
 else{
  if(!read||!/^[a-f0-9]{64}$/.test(version))throw Error('Invalid Classic revision.');
  const pkg=await read('/'+version);
  const result=await readV100Package(JSON.stringify(pkg));
  if(!result.ok||result.options.contentVersion!=='share-'+version)throw Error('Could not verify this Classic revision.');
  source=result.source;
 }
 url.searchParams.set('version',version);history.replaceState(null,'',url);
 return {source,options:{mode:'campaign',contentVersion:'official-'+version,
  confirmCompletion:service?commands=>service.confirmClassic(version,commands):undefined}};
}
