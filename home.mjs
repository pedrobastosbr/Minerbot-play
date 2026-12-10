import {communityRequest,readPlayed,hasCommunitySave,missionURL,orderCommunityMissions} from './community-client.mjs?v=community-list-1';
const $=id=>document.getElementById(id),base=new URL('./',location.href),node=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
try{const saved=JSON.parse(localStorage.getItem('minerbot-operation-v1')??'null');if(saved?.version===4&&saved.state){$('classic-play').textContent='Continuar missão clássica →';$('classic-save').textContent='Sua expedição está salva. Continue de onde parou.';}}catch{}
function card(mission){
 const card=node('article',null,'mission');if(mission.preview){const map=node('div',null,'mini-map');map.setAttribute('aria-label','Mapa da primeira fase');for(let y=0;y<11;y++)for(let x=0;x<6;x++){const cell=node('i');const component=mission.preview.find(c=>c.x===x&&c.y===y);if(component)cell.dataset.type=component.type;map.append(cell);}card.append(map);}
 card.append(node('h3',mission.title));if(mission.author)card.append(node('p',mission.author+' · '+mission.phases+' fase(s)','muted'));if(mission.description)card.append(node('p',mission.description,'description'));
 if(mission.publishedAt)card.append(node('p',new Date(mission.publishedAt).toLocaleDateString('pt-BR'),'muted'));
 const play=node('a',hasCommunitySave(mission)?'Continuar →':'Jogar missão →','button');play.href=missionURL(mission,base);card.append(play);return card;
}
let cursor=null,busy=false,generation=0;
const catalog=new Map();
function renderMissions(){
 const missions=orderCommunityMissions([...catalog.values()],readPlayed());
 $('mission-list').replaceChildren(...missions.map(card));
 return missions.length;
}
async function load(reset=false){
 if(busy&&!reset)return;
 const token=++generation;
 busy=true;$('refresh').disabled=$('load-more').disabled=true;
 $('feed-status').hidden=false;$('feed-status').textContent='Buscando missões…';
 try{
  const result=await communityRequest('/v1/missions'+(!reset&&cursor?'?before='+encodeURIComponent(cursor):''));
  if(token!==generation)return;
  if(reset)catalog.clear();
  for(const mission of result.items)if(!catalog.has(mission.id))catalog.set(mission.id,mission);
  cursor=result.next;$('load-more').hidden=!cursor;
  const count=renderMissions();
  $('feed-status').textContent=count?'':'A primeira missão pode ser a sua. Crie no Studio e publique aqui.';
  $('feed-status').hidden=Boolean(count);
 }catch{
  if(token!==generation)return;
  renderMissions();
  $('feed-status').textContent='Não foi possível carregar a comunidade. Tente atualizar depois.';
 }finally{
  if(token===generation){busy=false;$('refresh').disabled=$('load-more').disabled=false;}
 }
}
$('refresh').onclick=()=>load(true);
$('load-more').onclick=()=>load();
addEventListener('pageshow',event=>{if(event.persisted)renderMissions();});
renderMissions();
void load(true);

const creatorDialog=$('creator-dialog'),creatorPassword=$('creator-password'),creatorError=$('creator-error');
const creatorPasswordCheck='63ab424aeb7c9229f589035f8c6f91bc76f50ac22f9fc40df1111528458e8223';
let creatorDestination;
for(const link of document.querySelectorAll('[data-creator-entry]')){
 link.addEventListener('click',event=>{
  event.preventDefault();
  if(creatorDialog.open)return;
  creatorDestination=link.href;
  creatorDialog.showModal();
 });
}
$('creator-cancel').onclick=()=>creatorDialog.close();
creatorDialog.addEventListener('close',()=>{
 creatorPassword.value='';
 creatorError.hidden=true;
});
$('creator-form').addEventListener('submit',async event=>{
 event.preventDefault();
 const candidate=creatorPassword.value;
 const destination=creatorDestination;
 try{
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(candidate));
  if(!creatorDialog.open||creatorPassword.value!==candidate)return;
  const matches=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')===creatorPasswordCheck;
  if(matches){location.assign(destination);return;}
  creatorError.textContent='Senha incorreta.';
  creatorPassword.select();
 }catch{
  if(!creatorDialog.open)return;
  creatorError.textContent='Não foi possível verificar a senha. Tente novamente.';
 }
 creatorError.hidden=false;
});
