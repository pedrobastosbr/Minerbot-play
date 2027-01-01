import {officialBase,classicBaseId,oldBase} from './authoring.mjs';
import {captureV100Arrival,createV100Session,mutableV100State,commandV100Session,validV100Command} from './session.mjs?v=phase-portals';
import {campaign,settings,stations,firstAccess} from './classic-maps.mjs';
import {MAX_ENERGY} from './runtime/battery.mjs?v=5';
import {sameCell,travel,HOME_PADS,linkedCrate,linkedGround} from './runtime/world.mjs?v=phase-portals';
import {TOOLS} from './runtime/equipment.mjs';

const key='minerbot-classic-v2';
// XY positions along the playable routes, away from the arrival platforms.
// The last five rooms use their existing radioactive receiving stations.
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
// The Studio schema keeps its original Base + 49 limit. Insert 01 and the
// epilogue only in the compiled, private copy used by this campaign.
function prepareRooms(s){
 const base=s.floors[0];
 Object.assign(base,officialBase({base:{templateId:classicBaseId}}));
 const first=emptyRoom('01 · '+firstAccess.name,firstAccess.entry.x,firstAccess.entry.y);
 first.down={...firstAccess.down};
 first.portals=[{...first.down,target:2,required:[]}];
 for(const room of s.floors.slice(1)){
  for(const p of room.portals)p.target=p.target===null?51:p.target+1;
  if(room.exit){room.down=room.exit;delete room.exit;}
 }
 const old=oldBase();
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
  captureV100Arrival(s);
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
  upgradeArrival(arrival,current){
   if(current.classicEnergy&&!arrival.classicEnergy)activate(arrival);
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
    const result=commandV100Session(runtime,command,{blockLoadedOre:true,replayWear:true,replay:command.type==='buyTool'});
    if(!result.ok)throw Error('Não foi possível retomar a Clássica.');
    this.after(s,floor,command);
   }
   if(!s.classicEnergy)upgrade(s);
   replaying=false;
  },
  before(s,type,args){
   if(type==='inspectFloor')return 'Seleção de fase indisponível.';
   if(type!=='step')return;
   const room=s.floors[s.floor],to={x:s.x+args[0],y:s.y+args[1]};
   if(s.classicEnergy){
    if(settings(s.floor).send&&sameCell(to,room.down)){
     const next=s.floors[s.floor+1];
     if(!next.crates.some(c=>c.transferred)&&next.required.some(id=>!s.paid.includes(id)))
      return 'Portal bloqueado.';
    }
    return;
   }
   if(sameCell(to,room.up))return 'Portal de chegada.';
   const send=settings(s.floor).send;
   if(send&&room.crates.length&&sameCell(to,room.down))return 'Portal bloqueado.';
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
  mount(bar,items){
   const status=document.createElement('span');
   status.setAttribute('role','status');
   status.textContent='Progress not saved';
   items.append(status);
   this.update=s=>{
    bar.hidden=s.completed||s.over;
    status.hidden=!failed;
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
