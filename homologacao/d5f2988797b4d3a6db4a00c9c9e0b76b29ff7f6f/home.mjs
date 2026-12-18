import {storage as localStorage} from './preview-storage.mjs';
import {communityRequest,readPlayed,hasCommunitySave,missionURL,orderCommunityMissions} from './community-client.mjs?v=community-list-1';
const $=id=>document.getElementById(id),base=new URL('./',location.href),node=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
try{const saved=JSON.parse(localStorage.getItem('minerbot-operation-v1')??'null');if(saved?.version===4&&saved.state){$('classic-play').textContent='Continuar missão clássica →';$('classic-save').textContent='Sua expedição está salva. Continue de onde parou.';}}catch{}
function card(mission,locked=false){
 const card=node('article',null,'mission');
 if(mission.preview){const map=node('div',null,'mini-map');map.setAttribute('role','img');map.setAttribute('aria-label','Mapa da primeira fase');for(let y=0;y<11;y++)for(let x=0;x<6;x++){const cell=node('i');const component=mission.preview.find(c=>c.x===x&&c.y===y);if(component)cell.dataset.type=component.type;map.append(cell);}card.append(map);}
 else{const placeholder=node('img',null,'mission-placeholder');placeholder.src='assets/minerbot-icon.png';placeholder.alt='';card.append(placeholder);}
 const body=node('div',null,'mission-body'),title=node('h3'),titleLink=node(locked?'span':'a',mission.title,'mission-title');
 if(!locked)titleLink.href=missionURL(mission,base);
 title.append(titleLink);body.append(title);
 const metadata=node('p',null,'mission-meta');
 if(mission.author)metadata.append(node('span',mission.author,'mission-author'));
 if(Number.isInteger(mission.phases))metadata.append(node('span',mission.phases+' '+(mission.phases===1?'fase':'fases')));
 if(mission.publishedAt){const date=node('time',new Date(mission.publishedAt).toLocaleDateString('pt-BR'));date.dateTime=new Date(mission.publishedAt).toISOString();metadata.append(date);}
 if(metadata.childNodes.length)body.append(metadata);
 if(mission.description)body.append(node('p',mission.description,'description'));
 card.append(body);
 if(locked){
  card.classList.add('mission-locked');
  card.setAttribute('aria-disabled','true');
  const lock=node('span',null,'mission-lock');
  lock.setAttribute('aria-hidden','true');
  lock.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>';
  card.append(lock);
  return card;
 }
 const action=hasCommunitySave(mission)?'Continuar':'Jogar missão';
 const play=node('a',null,'button quiet mission-play'),icon=node('span','▶');icon.setAttribute('aria-hidden','true');play.append(icon);play.href=titleLink.href;play.setAttribute('aria-label',action+': '+mission.title);play.title=action;card.append(play);return card;
}
let cursor=null,busy=false,generation=0;
const catalog=new Map();
function renderMissions(){
 const missions=orderCommunityMissions([...catalog.values()],readPlayed());
 $('mission-list').replaceChildren(...missions.map(mission=>card(mission)));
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
async function showShowcase(){
 try{
  const {items}=await communityRequest('/v1/showcase');
  $('mission-list').replaceChildren(...items.map(mission=>card(mission,true)));
 }catch{
  // The unlock instructions remain visible even when the preview is offline.
  $('mission-list').replaceChildren();
 }
}
function startCatalog(){
 $('refresh').onclick=()=>load(true);
 $('load-more').onclick=()=>load();
 addEventListener('pageshow',event=>{if(event.persisted)renderMissions();});
 renderMissions();
 $('refresh').hidden=true;
$('feed-status').textContent='Comunidade desativada. Os testes ficam neste navegador.';
}
startCatalog();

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
