import {storage as localStorage} from './preview-storage.mjs';
import {communityRequest,readPlayed,hasCommunitySave,missionURL,orderCommunityMissions} from './community-client.mjs?v=community-list-1';
const $=id=>document.getElementById(id),base=new URL('./',location.href),node=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
try{
 const saved=JSON.parse(localStorage.getItem('minerbot-classic-v2')??'null');
 if(saved?.revision===2){
  $('classic-play').textContent=saved.floor===51?'Missão concluída →':'Continuar na fase '+String(saved.floor).padStart(2,'0')+' →';
 }
 const previous=JSON.parse(localStorage.getItem('minerbot-operation-v1')??'null');
 if(previous?.version===4&&previous.state){
  const link=node('a','Continuar a versão anterior');
  link.href='classico/';
  link.style.cssText='position:relative;color:inherit;display:block;margin-top:8px';
  $('classic-save').append(link);
 }
}catch{}
// Miniaturas estáticas com a arte do Studio. A API fornece tipo e posição.
const tiles=['entry','exit','collector','crate','wall','charger','hazard','wreck','shop','dock','ore','fragile','tool','pipe','elbow','tee','cross','rupture','fern','sprout','ivy','moss'];
function cover(preview){
 if(!preview?.length){
  const icon=node('img',null,'mission-placeholder');
  icon.src='assets/minerbot-icon.png';icon.alt='';return icon;
 }
 const board=node('div',null,'cover-board');
 board.setAttribute('role','img');board.setAttribute('aria-label','Mapa da primeira fase');
 const mossy=preview.some(c=>['fern','sprout','ivy','moss'].includes(c.type));
 if(mossy)board.classList.add('mossy');
 for(const {type,x,y} of preview){
  const i=mossy&&type==='wall'?22:tiles.indexOf(type);
  if(i<0||!Number.isFinite(x)||!Number.isFinite(y))continue;
  const piece=node('span',null,'cover-piece');
  piece.style.left=x*100/6+'%';piece.style.top=y*100/11+'%';
  piece.style.backgroundPosition=(i%6)*20+'% '+Math.floor(i/6)*100/3+'%';
  if(type==='wall'||type==='fragile')piece.style.transform='rotate('+((x*7+y*3)%5-2)*9+'deg)';
  board.append(piece);
 }
 return board;
}
function card(mission,locked=false){
 const saved=!locked&&hasCommunitySave(mission);
 const card=node(locked?'article':'a',null,'mission compact-card');
 const info=node('div',null,'card-info');
 const title=node('h3',mission.title);
 title.title=mission.title;
 const meta=[];
 if(Number.isInteger(mission.phases))meta.push(mission.phases+(mission.phases===1?' fase':' fases'));
 if(mission.publishedAt)meta.push(new Date(mission.publishedAt).toLocaleDateString('pt-BR'));
 const heading=node('div');
 heading.append(title,node('p',meta.join(' · '),'muted'));
 if(mission.description)heading.append(node('p',mission.description,'description'));
 info.append(node('span',mission.author||'Comunidade','mission-author'),heading);
 if(locked){
  card.classList.add('mission-locked');card.setAttribute('aria-disabled','true');
  const lock=node('span','Bloqueada','card-action');
  lock.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>');
  info.append(lock);
 }else{
  const action=saved?'Continuar':'Jogar';
  const play=node('span',action,'card-action');
  play.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3v18l15-9z"/></svg>');
  info.append(play);
  card.href=missionURL(mission,base);
  card.setAttribute('aria-label',action+': '+mission.title);
 }
 card.append(cover(mission.preview),info);
 return card;
}

// Dados temporários apenas para visualizar o ranking. Tempo em segundos.
const players=[
 {name:'Luna',time:754,missions:27,awards:12,color:'#efac6b'},
 {name:'Nico',time:798,missions:34,awards:8,color:'#90ceea'},
 {name:'Bia',time:823,missions:22,awards:16,color:'#e3a8ce'},
 {name:'Rafa',time:887,missions:18,awards:11,color:'#85cfa3'},
 {name:'Duda',time:956,missions:31,awards:10,color:'#c1a3ef'},
 {name:'Caio',time:994,missions:24,awards:14,color:'#e78e7d'},
 {name:'Sol',time:1061,missions:19,awards:7,color:'#82d0cb'},
 {name:'Leo',time:1160,missions:15,awards:6,color:'#e6c679'}
];
function renderRanking(){
 const key=$('speed-filter').value;
 const sorted=[...players].sort((a,b)=>key==='time'?a.time-b.time:b[key]-a[key]);
 const score=p=>key==='time'
  ?Math.floor(p.time/60)+':'+String(p.time%60).padStart(2,'0')
  :p[key]+(key==='missions'?' missões':' prêmios');
 const [first,...rest]=sorted;
 $('winner').textContent=first.name;
 $('record').textContent=score(first);
 $('standings').replaceChildren(...rest.map((p,index)=>{
  const row=node('li');
  const avatar=node('span',null,'pilot');
  avatar.style.color=p.color;avatar.setAttribute('aria-hidden','true');
  row.append(node('span',String(index+2)+'º','place'),avatar,node('strong',p.name),node('span',score(p),'score'));
  return row;
 }));
}
$('speed-filter').onchange=renderRanking;
renderRanking();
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
