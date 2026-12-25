import {MAX_ENERGY} from './runtime/battery.mjs?v=5';

const maps=[
  {title:'Primeiros passos',entry:[2,9],exit:[2,1],
   rocks:[[0,7],[1,7],[2,7],[0,6],[2,4],[3,4],[4,4],[5,4],[5,5]]},
  {title:'Primeira entrega',entry:[2,9],exit:[4,2],box:[2,7],ore:[2,5],collector:[4,5],
   rocks:[[1,7],[3,7],[2,4],[3,4],[4,4],[5,4],[0,8],[5,8]]},
  {title:'Bateria',entry:[1,9],exit:[4,1],charger:[2,7],
   rocks:[[0,6],[1,6],[2,6],[3,6],[3,3],[4,3],[5,3],[5,9]]},
  {title:'Encaixe quadrado',entry:[2,8],exit:[4,2],tool:'bar',box:[2,4],collector:[4,6],
   rocks:[[2,2],[1,3],[3,3],[1,4],[3,4],[1,5],[3,5],[0,8],[5,9]]},
  {title:'Mineração',entry:[1,9],exit:[4,2],tool:'drill',box:[2,8],ore:[2,6],collector:[2,4],
   rocks:[[0,5],[1,5],[3,5],[4,5],[5,5],[0,7],[4,8],[5,8],[5,9]]}
];

export function lesson(n){
  const map=maps[n-1], components=[], objectives=[];
  function add(type,[x,y],props={}){
    const id=type+'-'+components.length;
    components.push({type,id,at:{x,y},props});
    return id;
  }
  add('entry',map.entry,{facing:'north'});
  if(map.box){
    const collectorId=add('collector',map.collector);
    const cargo={deliveryId:'delivery-1',ore:map.tool==='drill'?'gold':'bronze'};
    add('crate',map.box,{mobility:'official',cargo:map.ore?null:cargo,
      sockets:['ball','spike','bar','bar'],magnets:[]});
    if(map.ore)add('ore',map.ore,map.tool==='drill'?{...cargo,rock:true}:cargo);
    objectives.push({id:'goal-1',type:'delivery',collectorId,deliveryIds:[cargo.deliveryId]});
  }
  add('exit',map.exit,{objectiveIds:objectives.map(o=>o.id),destination:{kind:'complete'}});
  if(map.charger)add('charger',map.charger,{sessions:2});
  for(const at of map.rocks)add('wall',at,{material:'obsidian'});
  const phase={id:'phase-1',name:map.title,grid:{columns:6,rows:11},components,objectives,
    environment:{dark:false,requiresMagneticDelivery:false}};
  return {source:{schemaVersion:'2.0.0',profile:'v100-authoring-v1',rulesetVersion:'minerbot-v100',
    campaignId:'tutorial-'+n,title:'Tutorial',description:'',base:{templateId:'official-base-v100'},phases:[phase]},
    options:{practice:true,mode:'phase-sequence'}};
}

export function prepare(state,n){
  const {charger,tool}=maps[n-1];
  if(charger)state.moves=MAX_ENERGY-8;
  if(tool)state.equipment.carry[0]={type:tool,uses:5};
}

function instructions(n,pad,touch){
  const move=pad?'Use o direcional':touch?'Deslize o dedo na tela':'Use as setas do teclado';
  const turn=pad?'Gire com L2 ou R2':touch?'Toque na metade esquerda ou direita da tela para girar':'Gire com A ou D';
  const bag=pad?'Abra o inventário com Share/Create':touch?'Toque na maleta':'Abra o inventário com I';
  return [
    'Mova o robô até o portal 02. '+move+' para cima, para baixo, para a esquerda ou para a direita.',
    'Passe a caixa sobre o minério e leve-a ao coletor para abrir o portal. Só a barra da frente empurra. '+turn+'.',
    'A bateria está fraca. Fique na placa até todos os LEDs acenderem. Se sair antes, a recarga para e o carregador já gastou uma das duas cargas.',
    bag+' e instale a peça quadrada. Alinhe os quadrados e avance para conectar. Recue para puxar a caixa e gire para soltá-la. Faça a entrega.',
    bag+' e instale a broca. Aponte-a para o ouro e avance para quebrar a rocha. Recolha o ouro com a caixa e entregue-o para abrir o EXIT.'
  ][n-1];
}

const styles=`
body>a[aria-label="Voltar às missões"],#technical-panel,#toggle-panel,#board-hint,.robot-status-strip{display:none!important}
.view-controls #open-inventory-mobile{display:grid;touch-action:manipulation}
#lesson-nav{position:fixed;top:max(6px,env(safe-area-inset-top));left:8px;z-index:8;display:flex;gap:5px}
#lesson-nav button,#lesson-nav a{display:grid;place-items:center;width:auto;height:38px;padding:0 11px;font:600 14px system-ui;color:#ffdb95;background:#161d1eee;border:1px solid #73664a;border-radius:6px;text-decoration:none}
#guide,#diploma{color:#fff4de;background:linear-gradient(#283032f7,#111a1bf7);text-align:center;border:1px solid #ac854b;box-shadow:0 8px 24px #0008;border-radius:9px;padding:18px}
#guide{position:fixed;top:calc(max(6px,env(safe-area-inset-top)) + 50px);left:50%;transform:translateX(-50%);width:min(92vw,410px);z-index:9;max-height:72dvh;overflow:auto}
#guide h2{font:900 19px/1.2 monospace;text-transform:uppercase;letter-spacing:.04em;margin:0;color:#ffce80;text-shadow:2px 2px #100d08}
#guide p{margin:12px auto 16px;font:16px/1.4 system-ui}
#diploma{max-width:min(92vw,380px)}
#diploma::backdrop{background:#071013df}
#diploma a,#diploma button,#guide button{display:block;width:100%;margin:8px 0 0;padding:11px;height:auto;font:bold 16px system-ui;color:#ffce80;background:#334346;border:0;border-radius:5px;text-decoration:none}
#diploma a:first-of-type,#guide button{background:#ffc159;color:#201809}
`;

export async function loadV100Challenge(){
  let n=1,reset;
  const $=id=>document.getElementById(id);
  const home=document.body.dataset.home||'./';
  function show(){
    $('guide').hidden=false;
    $('guide').querySelector('h2').textContent=String(n).padStart(2,'0')+' · '+maps[n-1].title;
    $('guide').querySelector('p').textContent=instructions(n,$('gamepad-status').dataset.connected==='true',matchMedia('(pointer:coarse)').matches);
    $('resume').focus({preventScroll:true});
  }
  function start(step){
    n=step;
    reset(lesson(n));
    show();
  }
  function navigate(input){
    if(!$('guide').hidden){
      if(input.confirm)$('resume').click();
      return;
    }
    const links=[...$('diploma').querySelectorAll('a,button')];
    if(input.cancel)links[2].click();
    else if(input.restart)links[1].click();
    else if(input.confirm)document.activeElement?.click();
    else if(input.move){
      const [x,y]=input.move;
      links[(links.indexOf(document.activeElement)+(x||y)+3)%3].focus();
    }
  }
  function mount(reload){
    reset=reload;
    const style=document.createElement('style');
    style.textContent=styles;
    document.head.append(style);
    document.body.insertAdjacentHTML('beforeend',`
      <nav id="lesson-nav"><a href="${home}">‹ Sair</a><button id="retry">↻ Reiniciar</button><button id="help">Instruções</button></nav>
      <section id="guide" aria-labelledby="lesson-title"><h2 id="lesson-title"></h2><p></p><button id="resume">Continuar</button></section>
      <dialog id="diploma" aria-labelledby="congrats"><img src="assets/minerbot-icon.png" alt="" width="68">
        <h2 id="congrats">Treinamento concluído!</h2>
        <p>Você entregou o ouro e atravessou o último portal. Explore a Missão Clássica e conheça a comunidade.</p>
        <a href="${document.body.dataset.classic||'classico/v100/'}">Jogar Missão Clássica →</a><button>Repetir tutorial</button><a href="${home}">Voltar ao início</a></dialog>`);
    $('resume').onclick=()=>{$('guide').hidden=true;$('board').focus({preventScroll:true});};
    $('help').onclick=show;
    $('retry').onclick=()=>start(n);
    $('diploma').oncancel=e=>e.preventDefault();
    $('diploma').querySelector('button').onclick=()=>{$('diploma').close();start(1);};
    show();
  }
  return {...lesson(1),training:{
    mount,navigate,prepare:s=>prepare(s,n),retry:()=>start(n),
    get number(){return n;},
    get destination(){return n===maps.length?'EXIT':n+1;},
    reading:()=>$('guide')?.hidden===false,
    finished:()=>$('diploma').open,
    finish(){
      if(n<maps.length)start(n+1);
      else if(!$('diploma').open)$('diploma').showModal();
    }
  }};
}
