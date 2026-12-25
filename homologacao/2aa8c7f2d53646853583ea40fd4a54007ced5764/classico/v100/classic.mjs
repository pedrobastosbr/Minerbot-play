import {createV100Session,mutableV100State,commandV100Session,validV100Command} from './session.mjs?v=phase-portals';
import {campaign,settings} from './classic-maps.mjs';
import {MAX_ENERGY} from './runtime/battery.mjs?v=5';
import {sameCell,travel,HOME_PADS,linkedCrate,linkedGround} from './runtime/world.mjs?v=phase-portals';
import {TOOLS} from './runtime/equipment.mjs';

const key='minerbot-classic-v2';
const copy=structuredClone;

// Only this room and its freight destination can change during a turn.
function snapshot({floors,phaseIds,...state}){
 return copy({state,rooms:floors.slice(state.floor,state.floor+2)});
}
function emptyRoom(name,x,y){
 const entry={x,y,turns:0};
 return {name,up:entry,entry,crates:[],walls:[],fragile:[],looseOre:[],hazards:[],required:[],charges:0,tools:[],portals:[]};
}
// The Studio schema keeps its original Base + 49 limit. Insert A1 and the
// epilogue only in the compiled, private copy used by this campaign.
function prepare(s){
 const base=s.floors[0];
 Object.assign(base,{name:'00 · Base',required:[],crates:[],dock:HOME_PADS[0],
  extraChargers:[{x:2,y:8},{x:2,y:9},{x:1,y:9}].map(p=>({...p,charges:4}))});
 const first=emptyRoom('A1 · Primeiro acesso',2,9);
 first.down={x:3,y:1};
 first.portals=[{...first.down,target:2,required:[]}];
 for(const room of s.floors.slice(1)){
  for(const p of room.portals)p.target=p.target===null?51:p.target+1;
  if(room.exit){room.down=room.exit;delete room.exit;}
 }
 const old=emptyRoom('51 · Base antiga',3,9);
 Object.assign(old,{theme:'vegetation',charger:{x:1,y:2},charges:2,
  extraChargers:[{x:2,y:2,charges:3},{x:3,y:2,charges:1},{x:4,y:2,charges:4}],
  shop:{x:1,y:6,facing:'east'},collector:{x:1,y:4},
  checkpoints:[4,5,6,7].map(y=>({x:4,y,module:'west'})),
  walls:[{x:0,y:1},{x:5,y:1},{x:0,y:9},{x:1,y:9},{x:5,y:8}].map(p=>({...p,ore:'obsidian'}))});
 s.floors.splice(1,0,first);s.floors.push(old);
 s.phaseIds.splice(1,0,'mine-1');s.phaseIds.push('old-base');
 s.unlocked=1;s.docks=[0];
}
function equipForRoom(s,opt){
 const tools=[opt.pull,opt.dark&&'light',(opt.drill||opt.exitCover||opt.pitCover)&&'drill'].filter(Boolean);
 const inventory=[...s.equipment.carry,...s.equipment.slots];
 // A player who spent all credits can still buy or repair the necessary pieces.
 const budget=tools.reduce((sum,type)=>sum+(inventory.some(t=>t?.type===type)?TOOLS[type].repairCost:TOOLS[type].price),0);
 s.credits=Math.max(s.credits,budget);
}
export function classicRun(storage){
 let entry,failed=false,replaying=false;
 const proof=['classic-v2'];
 let entryIndex=1;
 function save(s){
  if(!storage||replaying)return;
  try{storage.setItem(key,JSON.stringify({revision:2,floor:s.floor,proof}));failed=false;}
  catch{failed=true;}
 }
 function arrive(s){
  const opt=settings(s.floor);
  s.moves=opt.charge?MAX_ENERGY-14:0;
  s.chargeSession=null;
  equipForRoom(s,opt);
  if(s.floor===51)s.classicFinished=true;
  entry=snapshot(s);entryIndex=proof.length;
 }
 return {
  prepare,
  initialize(s,runtime,trace){
   arrive(s);
   const commands=trace??JSON.parse(storage?.getItem(key)??'null')?.proof;
   if(!commands)return;
   if(!Array.isArray(commands)||commands[0]!=='classic-v2')throw Error('Registro da Clássica incompatível.');
   replaying=true;
   for(const command of commands.slice(1)){
    if(command==='H'&&this.home(s))continue;
    if(Number.isInteger(command)&&command>=0&&command<HOME_PADS.length&&this.home(s,command))continue;
    if(!validV100Command(command)||['travel','inspectFloor','restartFloor'].includes(command.type)||
       this.before(s,command.type,command.args))throw Error('Comando inválido na Clássica.');
    const floor=s.floor;
    const result=commandV100Session(runtime,command,{blockLoadedOre:true});
    if(!result.ok)throw Error('Não foi possível retomar a Clássica.');
    this.after(s,floor,command);
   }
   replaying=false;
  },
  before(s,type,args){
   if(type==='inspectFloor')return 'Siga pelo portal da fase.';
   if(type!=='step')return;
   const room=s.floors[s.floor],to={x:s.x+args[0],y:s.y+args[1]};
   if(sameCell(to,room.up))return 'Portal de chegada.';
   const send=settings(s.floor).send;
   if(send&&room.crates.length&&sameCell(to,room.down))return 'Envie a caixa pelo portal primeiro.';
   // Keep the cargo in this room unless this is a freight puzzle.
   const cargo=linkedCrate(s)??room.crates.find(c=>sameCell(c,to));
   if(cargo){
    const target={x:cargo.x+args[0],y:cargo.y+args[1]};
    if(sameCell(target,room.up)||sameCell(target,room.dock)||(!send&&sameCell(target,room.down)))
     return 'Esta caixa fica na fase.';
   }
  },
  after(s,floor,command){
   if(command)proof.push(command);
   if(s.floor!==floor)arrive(s);
   save(s);
  },
  home(s,slot){
   const point=s.floor?s.floors[s.floor].dock:HOME_PADS[slot];
   const destination=s.floor?0:s.homeLinks?.[slot];
   if(!point||destination==null||linkedCrate(s)||linkedGround(s)||s.over)return false;
   const {x,y,docks,floor}=s;
   s.x=point.x;s.y=point.y;
   s.docks=[...new Set([...docks,floor])];
   travel(s,destination,{home:true});
   if(s.floor!==destination){Object.assign(s,{x,y,docks});return false;}
   proof.push(floor?'H':slot);arrive(s);save(s);return true;
  },
  retry(s){
   proof.length=entryIndex;
   const {state,rooms}=copy(entry);
   for(const k of Object.keys(s))if(k!=='floors'&&k!=='phaseIds')delete s[k];
   Object.assign(s,state);
   s.floors.splice(s.floor,rooms.length,...rooms);
   save(s);
   return s.floors[s.floor].name;
  },
  mount(reset){
   const style=document.createElement('style');
   style.textContent=`
    body>a[aria-label="Voltar às missões"],#technical-panel,#toggle-panel,.robot-status-strip{display:none!important}
    .view-controls #open-inventory-mobile{display:grid;touch-action:manipulation}
    #expedition{position:fixed;top:max(5px,env(safe-area-inset-top));left:7px;display:flex;align-items:center;gap:5px;z-index:8}
    #expedition>*{width:auto;white-space:nowrap;display:grid;place-items:center;padding:0 10px;height:36px;background:#111c20ee;color:#ffda94;border:1px solid #806341;border-radius:6px;font:600 14px system-ui;text-decoration:none}
    #expedition button:last-child{color:#8fe6f3;border-color:#397887}
    @media(max-width:360px){#expedition>*{font-size:12px;padding:0 7px}}
    #expedition [hidden]{display:none}
   `;
   document.head.append(style);
   const nav=document.createElement('nav');
   nav.id='expedition';
   nav.innerHTML='<a href="./" aria-label="Voltar às missões">←</a><span></span><button>Reiniciar</button><button hidden></button>';
   nav.firstChild.href=document.body.dataset.home||'./';
   nav.children[2].onclick=()=>reset(false);
   nav.lastChild.onclick=()=>reset(true);
   document.body.append(nav);
   this.update=s=>{
    const room=s.floors[s.floor],opt=settings(s.floor);
    nav.hidden=s.completed;
    nav.children[1].textContent=failed?'Sem salvamento':s.floor===51?'51 · Fim da etapa':s.floor===0?'Base 00':s.floor===1?'A1 / 50':String(s.floor).padStart(2,'0')+' / 50';
    nav.lastChild.hidden=!s.floor||!room.dock;
    nav.lastChild.textContent='H → 00';
    nav.children[1].title=room.name;
    const hint=opt.send?'Empurre a caixa pelo portal antes de entrar.':
     opt.pull?'Oficina · '+TOOLS[opt.pull].name+'. Encaixe, puxe e gire para soltar.':
     opt.reactor?'Deixe a caixa radioativa na placa até transferir as cinco cargas.':
     opt.charge?'Bateria na reserva. Procure o carregador.':
     opt.pitCover||opt.exitCover?'Use a broca para revelar '+(opt.pitCover&&opt.exitCover?'o coletor e a saída.':opt.pitCover?'o coletor.':'a saída.'):
     opt.drill?'Equipe a broca da oficina e perfure o minério.':opt.dark?'Instale e acione a lanterna.':
     s.floor===51?'Base antiga · Você concluiu as 50 fases!':
     s.floor===0?(s.homeLinks?.length?'Use os portais H para retornar à mina.':'Entre no portal A1.'):
     s.floor===1?'Siga até o portal 02.':s.floor===2?'Empurre a caixa até o coletor.':s.floor===3?'Passe a caixa sobre o minério.':'';
    if(this.last!==s.floor){this.last=s.floor;return hint||room.name;}
   };
  }
 };
}
// The server always rebuilds the official rooms. Never accept a player's
// map, inventory, checkpoint list or assertion of completion as proof.
export function verifyClassic(proof){
 const classic=classicRun();
 const {runtime}=createV100Session(campaign(),{classic});
 const state=mutableV100State(runtime);
 classic.initialize(state,runtime,proof);
 return state.floor===51&&state.classicFinished===true;
}
