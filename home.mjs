import {communityRequest,readPlayed,hasCommunitySave,missionURL} from './community-client.mjs';
const $=id=>document.getElementById(id),base=new URL('./',location.href),node=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
try{const saved=JSON.parse(localStorage.getItem('minerbot-operation-v1')??'null');if(saved?.version===4&&saved.state){$('classic-play').textContent='Continuar missão clássica →';$('classic-save').textContent='Sua expedição está salva. Continue de onde parou.';}}catch{}
function card(mission,{resume=false}={}){
 const card=node('article',null,'mission');if(mission.preview){const map=node('div',null,'mini-map');map.setAttribute('aria-label','Mapa da primeira fase');for(let y=0;y<11;y++)for(let x=0;x<6;x++){const cell=node('i');const component=mission.preview.find(c=>c.x===x&&c.y===y);if(component)cell.dataset.type=component.type;map.append(cell);}card.append(map);}
 card.append(node('h3',mission.title));if(mission.author)card.append(node('p',mission.author+' · '+mission.phases+' fase(s)','muted'));if(mission.description)card.append(node('p',mission.description,'description'));
 if(mission.publishedAt)card.append(node('p',new Date(mission.publishedAt).toLocaleDateString('pt-BR'),'muted'));
 const play=node('a',resume?'Continuar esta versão →':hasCommunitySave(mission)?'Continuar →':'Jogar missão →','button');play.href=missionURL(mission,base);card.append(play);return card;
}
const played=readPlayed().filter(m=>hasCommunitySave(m));if(played.length){$('resume-section').hidden=false;for(const m of played)$('resume-list').append(card(m,{resume:true}));}
let cursor=null,busy=false,generation=0;
async function load(reset=false){
 if(busy&&!reset)return;const token=++generation;busy=true;$('refresh').disabled=true;$('load-more').disabled=true;if(reset){cursor=null;$('load-more').hidden=true;$('mission-list').replaceChildren();}$('feed-status').hidden=false;$('feed-status').textContent='Buscando missões…';
 try{const result=await communityRequest('/v1/missions'+(cursor?'?before='+encodeURIComponent(cursor):''));if(token!==generation)return;for(const mission of result.items)$('mission-list').append(card(mission));cursor=result.next;$('load-more').hidden=!cursor;$('feed-status').textContent=$('mission-list').children.length?'':'A primeira missão pode ser a sua. Crie no Studio e publique aqui.';$('feed-status').hidden=Boolean($('mission-list').children.length);
 }catch{if(token!==generation)return;$('feed-status').textContent='Não foi possível carregar a comunidade. Você pode jogar a missão clássica e tentar atualizar depois.';}finally{if(token===generation){busy=false;$('refresh').disabled=$('load-more').disabled=false;}}
}
$('refresh').onclick=()=>load(true);$('load-more').onclick=()=>load();void load(true);
