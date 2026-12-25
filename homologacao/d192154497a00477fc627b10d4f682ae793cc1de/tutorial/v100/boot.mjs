// Practice only. Each lesson starts with a fresh, non-persistent v100 session.
const titles=['Primeiros passos','Giro','Bateria','Empurrar','Encaixe quadrado','Perfuração','Entrega de ouro','Primeira missão'];
export function lesson(n){
 const mining=n===6||n===7, final=n===8;
 const components=[];
 function add(type,x,y,props={}){
   components.push({type,id:type+'-'+components.length,at:{x,y},props});
 }
 add('entry',0,10,{facing:'north'});
 add('exit',4,2,{objectiveIds:['goal-1'],destination:{kind:'complete'}});
 add('collector',final?4:2,final?6:4);
 const collectorId=components.at(-1).id;
 add('crate',n<4?5:2,n<4?2:mining?9:final?6:7,{
   mobility:'official',cargo:mining?null:{deliveryId:'delivery-1',ore:'bronze'},
   sockets:['ball','spike','bar','bar'],magnets:[]
 });
 if(n===3)add('charger',2,6,{sessions:2});
 if(mining)add('ore',2,6,{ore:'gold',deliveryId:'delivery-1',...(n===6?{rock:true}:{})});
 const rocks=[[0,2],[1,2],[0,3],[5,9],[5,10],[4,10]];
 if(n===5)rocks.push([2,5]);
 if(final)rocks.push([2,5],[3,5],[4,5],[5,5]);
 for(const [x,y] of rocks)add('wall',x,y,{material:'obsidian'});
 const phase={id:'phase-1',name:titles[n-1],grid:{columns:6,rows:11},components,
   objectives:[{id:'goal-1',type:'delivery',collectorId,deliveryIds:['delivery-1']}],
   environment:{dark:false,requiresMagneticDelivery:false}};
 return {source:{schemaVersion:'2.0.0',profile:'v100-authoring-v1',rulesetVersion:'minerbot-v100',
   campaignId:'tutorial-'+n,title:'Tutorial',description:'',base:{templateId:'official-base-v100'},phases:[phase]},
   options:{practice:true,mode:'phase-sequence'}};
}
export function prepare(s,n){
 s.x=n===6||n===7?1:2; s.y=n===6||n===7?7:8;
 if(n===3)s.moves=32;
 if(n===5||n===6)s.equipment.carry[0]={type:n===5?'bar':'drill',uses:5};
}

const styles=`
body{display:flow-root;overflow:hidden}
body>a[aria-label="Voltar às missões"]{display:none}
body main,body main[data-phone-bleed]{height:calc(100dvh - 136px);margin-top:48px;overflow:hidden}
#lesson-nav #retry{width:auto;height:auto;white-space:nowrap}
body main>.mine-stage{max-width:calc((100dvh - 136px)*6/11)!important}
#technical-panel,#toggle-panel,#board-hint,.robot-status-strip{display:none!important}
.view-controls #open-inventory-mobile{display:grid}
.view-controls{top:4px}
#guide,#lesson-nav{position:fixed;left:0;right:0;z-index:9;background:#151f21;color:#fff4df}
#lesson-nav{top:0;display:flex;align-items:center;justify-content:space-between;height:48px;padding:0 max(10px,(100vw - 550px)/2);border-bottom:1px solid #445051}
#lesson-nav button,#lesson-nav a{background:none;border:0;padding:8px;font:600 14px system-ui;color:#f8cc76;text-decoration:none}
#lesson-nav strong{font:bold 13px monospace;letter-spacing:1.5px}
#guide{bottom:0;height:88px;padding:9px 12px;overflow:auto;text-align:center;border-top:1px solid #655537}
#guide strong{color:#ffcf77;font-size:15px}
#guide p{font:15px/1.3 system-ui;margin:4px auto;max-width:540px}
#guide progress{display:block;width:100%;height:4px;position:absolute;top:0;left:0;accent-color:#ffbf55}
#target{position:absolute;width:16.66%;height:9.09%;border:3px dashed #ffe299;border-radius:20%;pointer-events:none;animation:beacon 1.1s ease-in-out infinite alternate}
#target svg{display:none}
#target[data-gesture] svg{display:block;position:absolute;width:68%;left:55%;top:65%;fill:#172328;stroke:#fff3da;stroke-width:2;animation:swipe 1.7s infinite}
#target[data-gesture="turn"] svg{animation-name:tap;left:130%;top:25%}
@keyframes swipe{0%,100%{opacity:0}25%{opacity:1;transform:translateY(105%)}75%{opacity:1;transform:translateY(0)}}
@keyframes tap{0%,100%{opacity:0}25%,75%{opacity:1;transform:scale(1)}50%{transform:scale(.78)}}
#target span{position:absolute;bottom:95%;width:100%;text-align:center;font-size:24px;color:white;text-shadow:0 2px 5px black}
@keyframes beacon{to{box-shadow:0 0 15px #ffb034,inset 0 0 12px #ffb034;border-color:white}}
@media(prefers-reduced-motion:reduce){#target,#target[data-gesture] svg{animation:none}}
#diploma{max-width:min(92vw,380px);background:#182527;color:#fff3d6;text-align:center;border:1px solid #c39241;padding:24px;border-radius:12px}
#diploma::backdrop{background:#071013df}
#diploma a,#diploma button{display:block;width:100%;margin:8px 0;padding:12px;font:bold 16px system-ui;color:#ffce80;background:#243638;border:0;border-radius:6px;text-decoration:none}
#diploma a:first-of-type{background:#ffc159;color:#201809}
#workshop-dialog[data-portable] #carry-bag button:has(img),#workshop-dialog[data-portable] #carry-bag button[aria-pressed=true]{outline:2px solid #ffce80}
@supports(padding:env(safe-area-inset-top)){
 #lesson-nav{height:calc(48px + env(safe-area-inset-top));padding-top:env(safe-area-inset-top)}
 body main,body main[data-phone-bleed]{margin-top:calc(48px + env(safe-area-inset-top));height:calc(100dvh - 136px - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:0}
 #guide{height:calc(88px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom)}
}
`;

export async function loadV100Challenge(){
 let n=1,reset,timer,pending=false,pulled=false,linkedAt,previous='',since=0,extra=false;
 const $=id=>document.getElementById(id);
 const home=document.body.dataset.home||'./';
 function navigate(input){
   const links=[...$('diploma').querySelectorAll('a,button')];
   if(input.cancel)links[2].click();
   else if(input.restart)links[1].click();
   else if(input.confirm)document.activeElement?.click();
   else if(input.move){
     const [x,y]=input.move;
     links[(links.indexOf(document.activeElement)+(x||y)+3)%3].focus();
   }
 }
 function start(step){
   clearTimeout(timer);
   n=step;
   pending=pulled=extra=false;
   linkedAt=null;
   previous='';
   reset(lesson(n));
 }
 function mount(state,reload){
   reset=reload;
   const style=document.createElement('style');
   style.textContent=styles;
   document.head.append(style);
   document.body.insertAdjacentHTML('beforeend',`
    <nav id="lesson-nav"><a href="${home}">‹ Sair</a><strong>TUTORIAL</strong><button id="retry">↻ Reiniciar</button></nav>
    <section id="guide"><progress max="8" value="1"></progress><strong></strong>
      <p aria-live="polite"></p></section>
    <dialog id="diploma" aria-labelledby="congrats"><img src="assets/minerbot-icon.png" alt="" width="68">
      <h2 id="congrats">Treinamento concluído!</h2>
      <p>Você entregou o minério e abriu o portal. Explore a Missão Clássica e conheça a comunidade.</p>
      <a href="${document.body.dataset.classic||'classico/'}">Jogar Missão Clássica →</a><button>Repetir tutorial</button><a href="${home}">Voltar ao início</a></dialog>`);
   $('arena').insertAdjacentHTML('beforeend','<div id="target" hidden><span>▼</span><svg viewBox="0 0 36 44" aria-hidden="true"><path d="M11 24V5a3 3 0 0 1 6 0v12q4-4 6 1 4-3 6 2 5-2 5 4v7l-5 11H13L2 25q-1-6 5-4Z"/></svg></div>');
   $('retry').onclick=()=>start(n);
   $('diploma').oncancel=e=>e.preventDefault();
   $('diploma').querySelector('button').onclick=()=>{$('diploma').close();start(1);};
   $('guide').onclick=()=>{extra=!extra;};
   $('open-inventory-mobile').style.touchAction='manipulation';
   update(state);
 }
 function update(s){
   if(pending||$('workshop-dialog').open)return;
   const now=performance.now(),level=s.floors[1],box=level.crates[0];
   const pad=Boolean(document.querySelector('#gamepad-status[data-connected=true]'));
   const touch=matchMedia('(pointer:coarse)').matches;
   const move=pad?'Use o direcional':touch?'Deslize o dedo':'Use as setas';
   const turn=pad?'Gire com L2 ou R2':touch?'Toque na metade esquerda ou direita para girar':'Gire com A ou D';
   const bag=pad?'Use Share/Create':touch?'Toque na maleta':'Pressione I';
   let goal,hint,point,done=false;
   switch(n){
    case 1:
     goal=move+' para chegar à casa iluminada.';hint='Cada comando move o robô uma casa.';point={x:2,y:6};
     done=s.x===2&&s.y===6;break;
    case 2:
     goal=turn+'. Aponte a barra lisa para a direita.';hint='A barra lisa fica na frente do robô.';
     point={x:s.x,y:s.y};done=s.turns===1;break;
    case 3:
     goal=s.x===2&&s.y===6?'Carregando… Espere os LEDs acenderem.':'Cada passo gasta energia. Vá até o carregador e aguarde.';
     point=level.charger;hint='Fique na placa até a bateria encher.';done=s.moves===0;break;
    case 4:
     goal='Empurre a caixa com a barra lisa da frente.';point=box;hint='Avance uma casa para cima.';
     done=box.y!==7||box.x!==2;break;
    case 5:
    case 6:{
     const square=n===5,tool=square?'bar':'drill',name=square?'peça quadrada':'broca';
     const slot=s.equipment.slots.findIndex(t=>t?.type===tool);
     const target=square?box:level.fragile.find(r=>r.ore==='G');
     point=target;
     if(slot<0){
       goal=bag+'. Selecione a '+name+' na reserva e depois um encaixe vazio.';
       hint='Escolha o encaixe da direita e feche o inventário.';
     }else if(square&&box.linked){
       linkedAt??=box.y;
       if(box.y>linkedAt)pulled=true;
       goal=pulled?turn+' para soltar a caixa.':'Conectou! Recue para puxar a caixa.';
       hint=pulled?'Um giro solta a carga.':'Mova o robô para baixo.';
     }else if(target){
       linkedAt=null;
       const aligned=(s.turns+slot+1)%4===0;
       goal=s.x!==target.x||s.y!==target.y+1?'Posicione o robô logo abaixo '+(square?'da caixa.':'do ouro.'):
         !aligned?turn+' até a '+name+' apontar para cima.':
         square?'Avance contra a caixa. Os encaixes iguais vão se conectar.':'Avance contra o ouro. A broca gasta uma carga para triturar a rocha.';
       hint='A ferramenta precisa tocar o alvo. Se faltar espaço, reinicie.';
     }
     done=square?pulled&&!box.linked:!target;
     break;
    }
    case 7:
     point=box.empty?(box.y===9?{x:box.x,y:10}:level.looseOre[0]):level.collector;
     goal=!box.empty?'Leve o ouro até o coletor para receber créditos.':
       s.x!==box.x||s.y!==box.y+1?'Contorne a caixa vazia e fique logo abaixo dela.':
       s.turns!==0?turn+'. Aponte a barra lisa para cima.':'Empurre a caixa vazia sobre o ouro triturado.';
     hint=box.empty?'Fique abaixo da caixa com a barra voltada para cima.':'Continue empurrando para cima.';
     done=s.paid.length>0;break;
    case 8:
     goal=s.paid.length?'Entrega feita! Atravesse o portal EXIT.':'Entregue a caixa e encontre a saída. Toque aqui para uma dica.';
     hint=s.paid.length?'Contorne a parede pela esquerda.':'Fique à esquerda da caixa e gire a barra para a direita.';
     break;
   }
   if(previous!==goal){previous=goal;since=now;extra=false;}
   if(done){
     pending=true;
     goal=n===7?'Ouro entregue! +'+s.credits+' CR':n===6?'Rocha triturada! Observe os fragmentos.':'Muito bem!';
     point=null;
     timer=setTimeout(()=>{
       if(!pending)return;
       if(n===6){n=7;pending=false;previous='';}
       else start(n+1);
     },n>=6?1700:850);
   }
   const guide=$('guide'),marker=$('target');
   const label=n+' / 8  ·  '+titles[n-1];
   const message=!done&&hint&&(extra||now-since>11000&&now-since<16500)?hint:goal;
   if(guide.querySelector('strong').textContent!==label){
     guide.querySelector('strong').textContent=label;
     guide.querySelector('progress').value=n;
   }
   if(guide.querySelector('p').textContent!==message)guide.querySelector('p').textContent=message;
   marker.hidden=!point;
   if(touch&&n<=2){
     const gesture=n===1?'move':'turn';
     if(marker.dataset.gesture!==gesture)marker.dataset.gesture=gesture;
   }else if(marker.hasAttribute('data-gesture'))marker.removeAttribute('data-gesture');
   if(point){marker.style.left=point.x*100/6+'%';marker.style.top=point.y*100/11+'%';}
 }
 return {...lesson(1),training:{mount,update,navigate,finished:()=>$('diploma').open,prepare:s=>prepare(s,n),retry:()=>start(n),
   finish:()=>{if(!$('diploma').open)$('diploma').showModal();}}};
}
