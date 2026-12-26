import {createV100Session,mutableV100State,commandV100Session,validV100Command} from './session.mjs?v=phase-portals';
import {campaign,settings} from './classic-maps.mjs';
import {MAX_ENERGY} from './runtime/battery.mjs?v=5';
import {sameCell,travel,HOME_PADS,linkedCrate,linkedGround} from './runtime/world.mjs?v=phase-portals';
import {TOOLS} from './runtime/equipment.mjs';

const key='minerbot-classic-v2';
// XY positions along the playable routes, away from the arrival platforms.
// The last five rooms use their existing radioactive receiving stations.
const stations={
 3:26,5:27,7:38,9:18,10:35,11:24,12:26,13:25,14:34,15:44,
 16:16,17:35,18:35,19:15,20:55,21:34,22:44,23:15,24:14,25:24,
 26:17,27:16,28:46,29:16,30:37,31:24,32:34,33:25,34:35,35:25,
 36:35,37:46,38:24,39:17,40:46,41:26,42:26,43:24
};
const energyRule='continuous-energy';
function activate(s){
 s.classicEnergy=true;
 for(const [n,xy] of Object.entries(stations)){
  const room=s.floors[n];
  room.charger={x:Math.floor(xy/10),y:xy%10};
  room.charges=n<10||n%5===0?2:1;
 }
 s.floors[44].charges=Math.min(s.floors[44].charges,1);
 // Ordinary rock in the original mine can be drilled. A mineral cover
 // keeps its own drop, while a plain rock leaves the tile clear.
 for(const room of s.floors.slice(1,51)){
  for(const wall of room.walls)if(wall.ore==='obsidian'){
   delete wall.ore;
   room.fragile.push({...wall});
  }
 }
}
function emptyRoom(name,x,y){
 const entry={x,y,turns:0};
 return {name,up:entry,entry,crates:[],walls:[],fragile:[],looseOre:[],hazards:[],required:[],charges:0,tools:[],portals:[]};
}
// The Studio schema keeps its original Base + 49 limit. Insert A1 and the
// epilogue only in the compiled, private copy used by this campaign.
function prepareRooms(s){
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
// Only replay the old free refills for the historical part of a saved run.
function legacyArrival(s){
 const opt=settings(s.floor);
 s.moves=opt.charge?MAX_ENERGY-14:0;
 s.chargeSession=null;
 const tools=[opt.pull,opt.dark&&'light',(opt.drill||opt.exitCover||opt.pitCover)&&'drill'].filter(Boolean);
 const inventory=[...s.equipment.carry,...s.equipment.slots];
 const budget=tools.reduce((sum,type)=>sum+(inventory.some(t=>t?.type===type)?TOOLS[type].repairCost:TOOLS[type].price),0);
 s.credits=Math.max(s.credits,budget);
}
export function classicRun(storage){
 let failed=false,replaying=false,originalRooms;
 const proof=['classic-v2'];

 function save(s){
  if(!storage||replaying)return;
  try{storage.setItem(key,JSON.stringify({revision:2,floor:s.floor,proof}));failed=false;}
  catch{failed=true;}
 }
 function arrive(s){
  if(replaying&&!s.classicEnergy)legacyArrival(s);
  if(s.floor===51)s.classicFinished=true;
 }
 function upgrade(s){
  activate(s);
  proof.push(energyRule);
 }
 return {
  prepare(s){
   prepareRooms(s);
   // Runtime restart templates always have the updated station layout.
   originalRooms=structuredClone(s.floors);
   activate(s);
  },
  newOperation(s){
   originalRooms=null;
   proof.splice(1,proof.length-1,energyRule);
   save(s);
  },
  initialize(s,runtime,trace){
   const commands=trace??JSON.parse(storage?.getItem(key)??'null')?.proof;
   if(!commands){originalRooms=null;proof.push(energyRule);return;}
   if(!Array.isArray(commands)||commands[0]!=='classic-v2')throw Error('Registro da Clássica incompatível.');
   if(commands[1]!==energyRule){
    delete s.classicEnergy;
    s.floors=originalRooms;
   }
   originalRooms=null;
   replaying=true;
   for(const [i,command] of commands.slice(1).entries()){
    if(command===energyRule){
     if(i===0)proof.push(energyRule);
     else if(!s.classicEnergy)upgrade(s);
     else throw Error('Regra de energia repetida.');
     continue;
    }
    if(command==='H'&&this.home(s))continue;
    if(Number.isInteger(command)&&command>=0&&command<HOME_PADS.length&&this.home(s,command))continue;
    if(!validV100Command(command)||['travel','inspectFloor'].includes(command.type)||(!s.classicEnergy&&command.type==='restartFloor')||
       this.before(s,command.type,command.args))throw Error('Comando inválido na Clássica.');
    const floor=s.floor;
    const result=commandV100Session(runtime,command,{blockLoadedOre:true});
    if(!result.ok)throw Error('Não foi possível retomar a Clássica.');
    this.after(s,floor,command);
   }
   if(!s.classicEnergy)upgrade(s);
   replaying=false;
  },
  before(s,type,args){
   if(type==='inspectFloor')return 'Siga pelo portal da fase.';
   if(type!=='step')return;
   const room=s.floors[s.floor],to={x:s.x+args[0],y:s.y+args[1]};
   if(s.classicEnergy){
    if(settings(s.floor).send&&sameCell(to,room.down)){
     const next=s.floors[s.floor+1];
     if(!next.crates.some(c=>c.transferred)&&next.required.some(id=>!s.paid.includes(id)))
      return 'Envie a caixa pelo portal primeiro.';
    }
    return;
   }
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
  mount(reset){
   const style=document.createElement('style');
   style.textContent=`
    body>a[aria-label="Voltar às missões"],#technical-panel,#toggle-panel,.robot-status-strip{display:none!important}
    .view-controls{display:none}
    body main > .mine-stage{
      --safe-top:max(env(safe-area-inset-top),clamp(0px,var(--installed-screen-height,0px) - 100dvh,10dvh));
      --stage-height:calc(100dvh - var(--safe-top) - 56px - env(safe-area-inset-bottom));
      position:fixed;top:var(--safe-top);left:env(safe-area-inset-left);right:env(safe-area-inset-right);
      height:var(--stage-height);width:calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right))!important;
      max-width:calc(var(--stage-height)*6/11)!important;margin-inline:auto;overflow:hidden
    }
    #expedition{position:fixed;bottom:calc(6px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;z-index:8}
    #expedition>*{width:auto;white-space:nowrap;display:grid;place-items:center;padding:0 7px;min-width:44px;height:44px;background:#111c20ee;color:#ffda94;border:1px solid #806341;border-radius:6px;font:600 14px system-ui;text-decoration:none}
    #expedition button:last-child{color:#8fe6f3;border-color:#397887}
    @media(max-width:360px){#expedition>*{font-size:12px;padding:0 5px}}
    #expedition[hidden],#expedition [hidden]{display:none}
   `;
   document.head.append(style);
   const nav=document.createElement('nav');
   nav.id='expedition';
   nav.innerHTML='<a href="./" aria-label="Voltar às missões">←</a><span role="status" hidden>Sem salvamento</span><button title="Reiniciar somente esta fase">Reiniciar fase</button><button hidden></button>';
   nav.firstChild.href=document.body.dataset.home||'./';
   nav.children[2].onclick=()=>reset(false);
   nav.lastChild.onclick=()=>reset(true);
   const homeButton=nav.lastChild;
   nav.append(document.querySelector('#open-inventory-mobile'));
   nav.setAttribute('aria-label','Controles da missão clássica');
   document.body.append(nav);
   this.update=s=>{
    const room=s.floors[s.floor],opt=settings(s.floor);
    nav.hidden=s.completed||s.over;
    nav.children[1].hidden=!failed;
    homeButton.hidden=!s.floor||!room.dock;
    homeButton.textContent='H → 00';
    const hint=opt.send?'Empurre a caixa pelo portal antes de entrar.':
     opt.pull?'Oficina · '+TOOLS[opt.pull].name+'. Encaixe, puxe e gire para soltar.':
     opt.reactor?'Deixe a caixa radioativa na placa até transferir as cinco cargas.':
     opt.charge?'Fique na placa até completar a recarga.':
     opt.pitCover||opt.exitCover?'Use a broca para revelar '+(opt.pitCover&&opt.exitCover?'o coletor e a saída.':opt.pitCover?'o coletor.':'a saída.'):
     opt.drill?'Equipe a broca da oficina e perfure o minério.':opt.dark?'Instale e acione a lanterna.':
     s.floor===51?'Base antiga · Você concluiu as 50 fases!':
     s.floor===0?(s.homeLinks?.length?'Use os portais H para retornar à mina.':'Entre no portal A1.'):
     s.floor===1?'Siga até o portal 02.':s.floor===2?'Empurre a caixa até o coletor.':s.floor===3?'Passe a caixa sobre o minério. Pare na placa para recarregar.':'';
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
