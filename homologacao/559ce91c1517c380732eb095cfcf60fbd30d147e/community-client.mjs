import {storage as localStorage} from './preview-storage.mjs';
export const COMMUNITY_API='https://minebot.pedrobastos.com.br';
const PLAYED_LIMIT=1000;
const IDENTITY='minerbot-community:creator:v1',AUTHOR='minerbot-community:author:v1',PLAYED='minerbot-community:played:v1';
export function creatorSecret(storage=localStorage){let secret=storage.getItem(IDENTITY);if(!/^[a-f0-9]{64}$/.test(secret??'')){secret=[...crypto.getRandomValues(new Uint8Array(32))].map(v=>v.toString(16).padStart(2,'0')).join('');storage.setItem(IDENTITY,secret);}return secret;}
export function readAuthor(storage=localStorage){try{return storage.getItem(AUTHOR)??'';}catch{return '';}}
export function saveAuthor(name,storage=localStorage){storage.setItem(AUTHOR,name);}
export async function communityRequest(path,{method='GET',data,mine=false,signal,storage=localStorage,fetcher=fetch}={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
 try{const response=await fetcher(COMMUNITY_API+path,{method,mode:'cors',credentials:'omit',signal:controller.signal,headers:{...(data?{'Content-Type':'application/json'}:{}),...(mine||method!=='GET'?{Authorization:'Bearer '+creatorSecret(storage)}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const result=await response.json();if(!response.ok)throw Error(result.message??'Não foi possível acessar a comunidade.');return result;
 }catch(error){if(error.name==='AbortError')throw Error('A comunidade demorou para responder. Tente novamente.');throw error;}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export function readPlayed(storage=localStorage){try{const result=JSON.parse(storage.getItem(PLAYED)??'[]');return Array.isArray(result)?result.filter(r=>/^[a-f0-9]{32}$/.test(r.id)&&/^[a-f0-9]{64}$/.test(r.version)&&typeof r.campaignId==='string').slice(0,PLAYED_LIMIT):[];}catch{return [];}}
export function rememberPlayed(mission,storage=localStorage){try{const rows=readPlayed(storage).filter(r=>r.id!==mission.id||r.version!==mission.version);storage.setItem(PLAYED,JSON.stringify([{id:mission.id,version:mission.version,campaignId:mission.campaignId,title:mission.title},...rows].slice(0,PLAYED_LIMIT)));}catch{}}
export function hasCommunitySave(mission,storage=localStorage){try{return storage.getItem('minerbot-community:v100:'+encodeURIComponent(mission.campaignId)+':share-'+mission.version+':campaign')!==null;}catch{return false;}}
export function orderCommunityMissions(catalog,played,hasSave=hasCommunitySave){
 const published=new Map(catalog.map(mission=>[mission.id,mission]));
 const recent=new Map();
 for(const mission of played){
  const previous=recent.get(mission.id);
  const saved=hasSave(mission);
  if(!previous||(!previous.saved&&saved))recent.set(mission.id,{mission,saved});
 }
 const ordered=[];
 for(const [id,{mission,saved}] of recent){
  const entry=published.get(id);
  if(!entry&&!saved)continue;
  ordered.push(saved&&entry?.version!==mission.version?mission:entry);
  published.delete(id);
 }
 return [...ordered,...published.values()];
}
export function missionURL(mission,base){const url=new URL('desafios/v100/',base);url.searchParams.set('mission',mission.id);url.searchParams.set('version',mission.version);return url.href;}
