import {internalRoute,consumePair,enclosed,clockwise} from '../../../internal-pairs.mjs';
import {mineralObstruction,discardEnergy} from '../mining.mjs';
import {restoreEquipment,permanentTool,repairPrice,TOOLS,catalogTools,toolCapacity} from './equipment.mjs?v=8';
import {createSession} from './engine/session.mjs?v=1';
import {officialCampaignDefinition} from './official-campaign.mjs?v=3';
import {MAX_ENERGY, RING_LEDS, squareCoupling, contactFit} from './battery.mjs?v=5';
import {COLS,ROWS,STATIONS,MINE_DEPTH,DOCK_FLOORS,CHARGER_LAYOUT,BASE_DOWN,BASE_CRATE,WORKSHOP,WORKSHOP_10,ORES,dockPosition,mineOne,mineTwoEntry,placeHatches,placeMagneticPuzzle,chargeLimit} from './campaign.mjs?v=19';
export {COLS,ROWS,STATIONS,MINE_DEPTH,DOCK_FLOORS,ORES,dockPosition,WORKSHOP,BASE_RESERVE_BERTHS} from './campaign.mjs?v=19';

export function newGame(){
 return createSession(officialCampaignDefinition()).state;
}
export const current=s=>s.floors[s.floor];
export const linkedCrate=s=>current(s).crates.find(c=>c.linked);
export const sameCell=(a,b)=>Boolean(a&&b&&a.x===b.x&&a.y===b.y);
export const near=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=1;
export const floorCleared=(s,index)=>s.floors[index].required.every(id=>s.paid.includes(id));
// The first platform stores its counter on the floor in legacy saves.
export function chargerReserve(level,point){
 return sameCell(level.charger,point)?level:level.extraChargers?.find(p=>sameCell(p,point));
}
export function wreckAt(level,point){
 return sameCell(level.wreck,point)?level.wreck:level.extraWrecks?.find(p=>sameCell(p,point));
}
export function availableWreck(level,point){
 // One cable per step, in component order. Skip depleted neighbours.
 const ready=w=>w?.charge>0&&near(point,w);
 return ready(level.wreck)?level.wreck:level.extraWrecks?.find(ready);
}
const pilot=s=>s.mine==='community-pilot';
const pilotFinished=s=>pilot(s)&&s.completed===true;

export function restoreGame(save){
 const old=save?.state;
 if(pilot(old??{}))throw new TypeError('Community sessions cannot use the official save migrator.');
 if(!old||![1,2,3,4].includes(save.version)||!Array.isArray(old.floors)||!Number.isInteger(old.floor)||
    old.floor<0||old.floor>=old.floors.length||!Number.isInteger(old.moves)||old.moves<0||old.moves>MAX_ENERGY||
    typeof old.over!=='boolean'||!Array.isArray(old.paid)||
    !old.floors.every(f=>Array.isArray(f?.crates)&&Array.isArray(f.walls)))return newGame();
 // Preserve an empty legacy battery, including saves made while it was recharging.
 if(save.version<4&&old.moves===RING_LEDS*2+1&&(old.over||old.chargeSession)){
  old.moves=MAX_ENERGY;
 }
 if(save.version>=3){
  const legacyEquipment=![2,3].includes(old.equipment?.version);
  const restored=restoreEquipment(old.equipment);
  old.equipment=restored.equipment;
  old.credits+=restored.refund;
  const previousBaseCharger=old.floors[0].charger ?? {x:0,y:3};
  for(const level of old.floors)level.charges=Number.isInteger(level.charges)?Math.max(0,Math.min(4,level.charges)):4;
  old.docks=Array.isArray(old.docks)?[...new Set(old.docks.filter(floor=>DOCK_FLOORS.includes(floor)))].sort((a,b)=>a-b):[];
  const campaign=old.mine===1&&old.floors.some(level=>level.stationLayoutVersion!==2)?mineOne():[];
  if(old.mine===1)for(const [index,level] of old.floors.entries()){
   // Remove only the temporary workshops from the previous campaign layout.
   if([42,46,48].includes(index) && level.fragile && level.shop &&
      !officialCampaignDefinition().phases[index]?.initialState.shop) delete level.shop;
   // Only untouched, locked rooms can receive a barrier in an existing save.
   if(index>old.floor && index>old.unlocked && !level.shop && !level.actions &&
      !level.tools?.length && !level.lastAttempt && !level.fragile){
    const fresh=officialCampaignDefinition().phases[index]?.initialState;
    if(fresh?.fragile?.length && level.crates.length===fresh.crates.length &&
       level.crates.every((c,i)=>!c.empty&&!c.transferred&&!c.linked&&!old.paid.includes(c.id)&&
         c.id===fresh.crates[i].id&&sameCell(c,fresh.crates[i]))){
     level.walls=structuredClone(fresh.walls);
     level.fragile=structuredClone(fresh.fragile);
    }
   }
   if(index===9){
    level.shop={...WORKSHOP_10};
    level.walls=level.walls.filter(p=>!sameCell(p,level.shop));
   }
   if(index===38)level.walls=level.walls.filter(p=>!(p.x===3&&p.y===1));
   level.walls=level.walls.filter(p=>!(p.x===4&&p.y===9));
   level.hazards=level.hazards.filter(p=>!(p.x===4&&p.y===9));
   if(!level.up&&!level.down)placeHatches(level,index);
   if(level.stationLayoutVersion!==2){
    const hadCharger=Boolean(level.charger);
    level.charger=CHARGER_LAYOUT[index]??undefined;
    if(!hadCharger&&level.charger)level.charges=4;
    level.stationLayoutVersion=2;
    const fresh=campaign[index];
    if(fresh){
     level.dark=fresh.dark;
     level.lit=fresh.lit;
     level.fragile=fresh.fragile?.filter(p=>level.walls.some(w=>sameCell(w,p)));
     level.shop=fresh.shop;
     const original=fresh.crates.find(c=>c.empty);
     // Keep explored cargo in place; only untouched rooms receive new starting cargo.
     const untouched=index>old.floor&&index>=old.unlocked&&level.crates.every(c=>!c.empty&&!c.linked&&!old.paid.includes(c.id));
     level.walls=level.walls.filter(p=>fresh.walls.some(q=>sameCell(p,q)));
     level.hazards=level.hazards.filter(p=>fresh.hazards.some(q=>sameCell(p,q)));
     if(untouched){
      level.collector=fresh.collector;
      level.crates=structuredClone(fresh.crates);
      if(fresh.looseOre)level.looseOre=structuredClone(fresh.looseOre);
     }

     const box=level.crates.find(c=>c.id===original?.id&&!c.empty&&!c.linked&&sameCell(c,fresh.looseOre?.[0]));
     if(!untouched&&box&&!old.paid.includes(box.id)&&!(old.floor===index&&sameCell(old,original))&&
       !level.crates.some(c=>sameCell(c,original))){
      Object.assign(box,{x:original.x,y:original.y,empty:true});
      level.looseOre=structuredClone(fresh.looseOre);
     }
    }
    if(old.floor===index&&!sameCell(old,level.charger))old.chargeSession=null;
   }
  }
  if(old.mine===1)for(const index of [9,11]){
   const level=old.floors[index];
   if(level&&!level.requiresMagneticDelivery&&index>old.unlocked&&index>old.floor
     &&level.crates.length===1&&!level.crates[0].empty&&!old.paid.includes(level.crates[0].id)){
    placeMagneticPuzzle(level,index+1);
   }
   const helper=level?.crates.find(cart=>cart.id===`magnetic-helper-${index+1}`);
   if(helper){
    level.requiresMagneticDelivery=true;
    if(index===9)helper.sockets[3]='bar';
   }
  }
  if(old.mine===1&&legacyEquipment&&old.floor<10&&old.unlocked<10&&old.floors[10]){
   const fresh=mineOne()[10];
   Object.assign(old.floors[10],{crates:fresh.crates,looseOre:fresh.looseOre});
   delete old.floors[10].dark;
   delete old.floors[10].lit;
  }
  if(old.mine===1){
   // Preserve visited rooms, linked and transported crates; only untouched early rooms adopt the new introduction.
   for(let index=0;index<Math.min(9,old.floors.length);index++){
    const level=old.floors[index];
    if(index<=old.floor||index<=old.unlocked)continue;
    for(const cart of level.crates)if(!cart.transferred&&!cart.linked&&!old.paid.includes(cart.id))cart.pushOnly=true;
   }
   restoreBaseLayout(old,previousBaseCharger,old.floors[0].down);
  }
  extendCampaign(old);
  limitCharges(old);
  migrateWorkshopTools(old);
  return old;
 }
 const restored=restoreEquipment(old.equipment);
 const state={...newGame(),...old,equipment:restored.equipment,credits:old.credits+restored.refund,docks:old.docks??[],queue:undefined,floors:old.mine===2?[mineTwoEntry()]:mineOne()};
 const shippedIds=new Set(['gallery-ore','deep-ore']);
 const sent=[...(old.queue??[]),...(old.floors[0]?.crates??[]).filter(c=>shippedIds.has(c.id))];
 old.floors.forEach((f,index)=>{
  const level=state.floors[index];
  if(!level)return;
  const restored=f.crates.filter(cart=>!(index===0&&shippedIds.has(cart.id))).map(cart=>({...cart,ore:cart.ore??(cart.value===40?'G':cart.value===25?'S':'B'),empty:old.paid.includes(cart.id),pushOnly:level.crates.find(c=>c.id===cart.id)?.pushOnly??false}));
  for(const expected of level.crates){
   if(restored.some(cart=>cart.id===expected.id))continue;
   const dispatched=sent.find(cart=>cart.id===expected.id);
   if(dispatched&&!state.paid.includes(expected.id)){
    state.paid.push(expected.id);state.score+=expected.value;state.credits+=expected.value;
   }
   if(state.paid.includes(expected.id)){
    const cells=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
    const place=[level.collector,...cells].find(p=>p&&!level.walls.some(w=>sameCell(w,p))&&!restored.some(c=>sameCell(c,p))&&!(index===state.floor&&sameCell(state,p))&&!wreckAt(level,p)&&![level.up,level.down,STATIONS.up,STATIONS.down,dockPosition(index)].some(q=>sameCell(q,p)));
    restored.push({...expected,...place,empty:true});
   }
  }
  if(level.requiresMagneticDelivery){
   const helper=level.crates.find(cart=>cart.id===`magnetic-helper-${index+1}`);
   if(!restored.some(cart=>cart.id===helper?.id)){
    if(index>old.floor&&index>old.unlocked&&restored.length===1&&!restored[0].empty){
     Object.assign(restored[0],level.crates[0]);
     restored.push(helper);
    }else delete level.requiresMagneticDelivery;
   }
  }
  level.crates=restored;
  if(level.looseOre&&!restored.some(c=>c.empty&&!old.paid.includes(c.id)))delete level.looseOre;
  if(f.wreck&&level.wreck)level.wreck.charge=f.wreck.charge;
 });
 state.floors.forEach((level,index)=>{if(state.mine===1&&index<39)placeHatches(level,index);});
 state.unlocked=Math.max(0,Math.min(state.unlocked,MINE_DEPTH-1));
 for(let i=0;i<state.floors.length-1;i++)if(floorCleared(state,i))state.unlocked=Math.max(state.unlocked,i+1);
 if(state.mine===1)restoreBaseLayout(state,old.floors[0].charger ?? {x:0,y:3},old.floors[0].down);
 limitCharges(state);
 migrateWorkshopTools(state);
 return state;
}
function extendCampaign(s){
 if(s.mine!==1||s.floors.length>=MINE_DEPTH)return;
 const fresh=mineOne();
 const previous=s.floors[39];
 if(previous){
  previous.down=previous.exit??fresh[39].down;
  previous.name=fresh[39].name;
  delete previous.exit;
 }
 s.floors.push(...fresh.slice(s.floors.length));
 if(previous&&floorCleared(s,39))s.unlocked=Math.max(s.unlocked,40);
}
function limitCharges(s){
 if(s.mine!==1)return;
 for(const [index,level] of s.floors.entries())level.charges=level.charger?Math.min(level.charges,chargeLimit(index)):0;
}
// Old saves use zero for a spent magnet. Keep the one-bit inventory
// representation so existing saves and authored components remain readable.
export function restoreMagnets(s){
 const recharge=tool=>{if(tool?.type==='magnet')tool.uses=1;};
 for(const tool of [...s.equipment.slots,...s.equipment.carry])recharge(tool);
 for(const level of s.floors)for(const item of level.tools??[])recharge(item.tool);
}

// Keep the numeric save format for old recordings and authored tools.
export function restorePermanentTools(s){
 function restore(tool){
  if(permanentTool(tool?.type))tool.uses=toolCapacity(tool.type);
 }
 for(const tool of [...s.equipment.slots,...s.equipment.carry])restore(tool);
 for(const level of s.floors)for(const item of level.tools??[])restore(item.tool);
}

// Transfer old workshop stocks without deleting equipment. Overflow is placed
// on free cells in the original workshop's room for later physical collection.
function migrateWorkshopTools(s){
 const equipment=s.equipment;
 for(const [floor,items] of Object.entries(equipment.workshops??{})){
  const level=s.floors[Number(floor)]??s.floors[0];
  for(const tool of items.filter(Boolean)){
   const inventory=equipment.carry.includes(null)?equipment.carry:equipment.slots.includes(null)?equipment.slots:null;
   if(inventory){inventory[inventory.indexOf(null)]=tool;continue;}
   const cells=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
   const target=cells.find(p=>freeToolCell(s,level,p));
   if(!target)throw new Error('Não há espaço para migrar ferramentas da oficina.');
   (level.tools??=[]).push({...target,tool});
  }
 }
 equipment.workshops={};
 restoreMagnets(s);
 restorePermanentTools(s);
}
function freeToolCell(s,level,p,ignore,allowRobot=false){
 return p.x>=0&&p.x<COLS&&p.y>=0&&p.y<ROWS
  &&![...level.walls,...level.crates,...level.hazards,...(level.internalPortals??[]).filter(p=>!p.burnt),level.wreck,...(level.extraWrecks??[]),...(level.extraChargers??[]),level.shop,level.up,level.down,level.exit,...(level.portals??[]),level.charger,level.collector,...(level.extraCollectors??[]),...(level.looseOre??[]),...((level.tools??[]).filter(t=>t!==ignore))].some(q=>sameCell(q,p))
  &&!(level===s.floors[0]&&s.hub?.some(g=>sameCell(g,p)))
  &&!(level===current(s)&&sameCell(s,p)&&!allowRobot)
   &&!sameCell(DOCK_FLOORS.includes(s.floors.indexOf(level))&&dockPosition(s.floors.indexOf(level)),p);
}
// The Studio uses the full 6 × 11 artwork. The two sides and top row are metal.
export const insideBase=({x,y})=>x>=1&&x<COLS-1&&y>=1&&y<ROWS;
function studioRun(s){return s.campaign?.profile==='v100-authoring-v1'&&s.mine===1;}
export function dropTool(s,group,index,dx,dy,{framedBase=studioRun(s)}={}){
 if(pilotFinished(s))return 'Campanha concluída.';
 if(s.over||Math.abs(dx)+Math.abs(dy)!==1)return 'Posição inválida.';
 const items=equipmentGroup(s,group,index);
 if(!items?.[index]||group==='bag')return 'Selecione uma ferramenta.';
 if(group==='slots'&&(linkedCrate(s)||linkedGround(s)))return 'Solte a carga antes.';
 const level=current(s),point={x:s.x+dx,y:s.y+dy};
 if((framedBase&&s.floor===0&&!insideBase(point))||!freeToolCell(s,level,point))return 'Espaço ocupado.';
 (level.tools??=[]).push({...point,tool:items[index]});
 items[index]=null;
 return '';
}
export function atWorkshop(s){
 return !s.over&&!pilotFinished(s)&&sameCell(s,current(s).shop);
}
// Authored shops choose their entrance side; original maps retain their approach.
export function workshopEntrance(s){
 const shop=current(s).shop;
 if(!shop)return null;
 const [dx,dy]=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[shop.facing]??[s.floor===0?-1:1,0];
 return {x:shop.x+dx,y:shop.y+dy};
}

export function workshopInventory(s){
 return atWorkshop(s)?s.equipment.carry:null;
}

export function workshopOffer(shop,type){
 const defaults=TOOLS[type];
 return {price:defaults.price,repairCost:defaults.repairCost,stock:null,...shop?.offers?.[type]};
}

export function workshopRepairPrice(tool,shop,legacyShapes=false,legacyWear=false){
 if(!legacyWear&&permanentTool(tool.type))return 0;
 const offer=shop?.offers?.[legacyShapes?tool.type:squareCoupling(tool.type)];
 if(!offer)return repairPrice(tool,legacyWear);
 const capacity=toolCapacity(tool.type);
 return Math.ceil(offer.repairCost*Math.max(0,capacity-tool.uses)/capacity);
}

export function toolPurchaseIssue(s,type,{replay=false}={}){
 if(!atWorkshop(s))return 'Suba na plataforma da oficina.';
 if(!(replay?Object.hasOwn(TOOLS,type):catalogTools.includes(type)))return 'Ferramenta indisponível.';
 const offer=workshopOffer(current(s).shop,type);
 if(offer.stock===0)return 'Ferramenta indisponível.';
 if(s.credits<offer.price)return 'Créditos insuficientes.';
 if(!s.equipment.carry.includes(null)&&!s.equipment.slots.includes(null))return 'Inventário do robô cheio.';
 return '';
}

export function buyTool(s,type,options){
 const issue=toolPurchaseIssue(s,type,options);
 if(issue)return issue;
 const inventory=s.equipment.carry.includes(null)?s.equipment.carry:s.equipment.slots;
 inventory[inventory.indexOf(null)]={type,uses:toolCapacity(type)};
 const shop=current(s).shop,offer=workshopOffer(shop,type);
 s.credits-=offer.price;
 if(offer.stock!==null)shop.offers[type].stock--;
 return '';
}

export function swapTools(s,fromGroup,fromIndex,toGroup,toIndex,{onToolBreak,legacyMagnet=false}={}){
 if(pilotFinished(s))return 'Campanha concluída.';
 if(s.over||(!atWorkshop(s)&&(fromGroup==='bag'||toGroup==='bag')))return 'Suba na plataforma da oficina.';
 const from=equipmentGroup(s,fromGroup,fromIndex);
 const to=equipmentGroup(s,toGroup,toIndex);
 if(!from||!to||!from[fromIndex]||(from===to&&fromIndex===toIndex))return 'Posição inválida.';
 if((fromGroup==='slots'||toGroup==='slots')&&releaseCart(s,linkedCrate(s),onToolBreak)){
  return 'A ferramenta quebrou ao soltar a caixa.';
 }
 if(fromGroup==='slots'||toGroup==='slots')releaseGround(s,onToolBreak);
 [from[fromIndex],to[toIndex]]=[to[toIndex],from[fromIndex]];
 attachMagnet(s,undefined,legacyMagnet);
 return '';
}

function equipmentGroup(s,group,index){
 if(!['slots','carry'].includes(group))return null;
 const items=group==='slots'?s.equipment.slots:s.equipment.carry;
 return items&&Number.isInteger(index)&&index>=0&&index<items.length?items:null;
}

export function repairTool(s,group,index,{legacyShapes=false,legacyWear=false}={}){
 if(!atWorkshop(s))return 'Suba na plataforma da oficina.';
 const tool=equipmentGroup(s,group,index)?.[index];
 if(!tool)return 'Selecione uma ferramenta.';
 if(group==='slots'&&(linkedCrate(s)?.lastToolSlot===index||linkedGround(s)?.magnetSlot===index))return 'Solte a carga antes de reparar a ferramenta.';
 if(!legacyWear&&permanentTool(tool.type)){
  tool.uses=toolCapacity(tool.type);
  return 'Os LEDs já estão completos.';
 }
 const cost=workshopRepairPrice(tool,current(s).shop,legacyShapes,legacyWear);
 if(tool.uses>=toolCapacity(tool.type))return 'Os LEDs já estão completos.';
 if(s.credits<cost)return 'Créditos insuficientes.';
 s.credits-=cost;
 tool.uses=toolCapacity(tool.type);
 return `${TOOLS[tool.type].name} reparada.`;
}

function breakTool(s,slot,onToolBreak){
 const tool=s.equipment.slots[slot];
 onToolBreak?.({slot});
 return `${TOOLS[tool.type].name} quebrou. Repare na oficina.`;
}

function releaseCart(s,cart,onToolBreak){
 if(!cart?.linked)return '';
 cart.linked=false;
 const slot=cart.lastToolSlot;
 delete cart.lastToolSlot;
 return s.equipment.slots[slot]?.uses===0?breakTool(s,slot,onToolBreak):'';
}

function sideSlot(s,dx,dy){
 const side=dx===1?1:dx===-1?3:dy===1?2:0;
 return (side-s.turns+4)%4-1;
}
export const linkedGround=s=>current(s).tools?.find(t=>Number.isInteger(t.magnetSlot));
function releaseGround(s,onToolBreak){
 const entry=linkedGround(s);
 if(!entry)return;
 const slot=entry.magnetSlot;
 delete entry.magnetSlot;
 if(s.equipment.slots[slot]?.uses===0)breakTool(s,slot,onToolBreak);
}

// A magnet latches by proximity, even if the cart has no matching socket.
// Only historical replay commands consume the magnet at contact.
function attachMagnet(s,crateBusy,legacyMagnet){
 if(s.over||linkedCrate(s)||linkedGround(s)||atWorkshop(s))return false;
 const level=current(s);
 for(const [dx,dy] of crateDirections){
  const slot=sideSlot(s,dx,dy);
  const tool=s.equipment.slots[slot];
  if(tool?.type!=='magnet'||(legacyMagnet&&!tool.uses))continue;
  const cart=level.crates.find(c=>sameCell(c,{x:s.x+dx,y:s.y+dy}));
  if(!cart){
   const ground=level.tools?.find(t=>sameCell(t,{x:s.x+dx,y:s.y+dy}));
   if(ground){
    const uses=tool.uses;
    tool.uses=legacyMagnet?0:1;
    ground.magnetSlot=slot;
    return ()=>{delete ground.magnetSlot;tool.uses=uses;};
   }
   continue;
  }
  if(crateBusy?.(cart))continue;
  const previousUses=tool.uses,previousLink=cart.linked,previousSlot=cart.lastToolSlot;
  tool.uses=legacyMagnet?0:1;cart.linked=true;cart.lastToolSlot=slot;
  return ()=>{
   tool.uses=previousUses;
   if(previousLink===undefined)delete cart.linked;else cart.linked=previousLink;
   if(previousSlot===undefined)delete cart.lastToolSlot;else cart.lastToolSlot=previousSlot;
  };
 }
 return false;
}

export function useTool(s,slot,{onToolBreak,legacyWear=false}={}){
 if(pilotFinished(s))return 'Campanha concluída.';
 if(s.over||s.moves===MAX_ENERGY)return 'Sem energia para usar a ferramenta.';
 const tool=s.equipment.slots[slot];
 if(tool?.type==='magnet')return 'O ímã acopla automaticamente quando aponta para uma caixa ou ferramenta.';
 if(!tool?.uses||!['light','drill'].includes(tool.type))return 'Escolha uma ferramenta especial instalada.';
 const level=current(s);
 const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][(slot+1+s.turns)%4];
 const target={x:s.x+dx,y:s.y+dy};
 let message;
 if(tool.type==='light'){
  if(!level.dark||level.lit)return 'A área já está iluminada.';
  level.lit=true;
  message='Área iluminada.';
 }else{
  const rock=level.fragile?.find(p=>sameCell(p,target));
  if(!rock)return 'Aponte o perfurador para uma rocha fissurada.';
  level.fragile=level.fragile.filter(p=>p!==rock);
  level.walls=level.walls.filter(p=>!sameCell(p,rock));
  message='Rocha removida.';
 }
 recordMove(s);
 spend(s);
 settleBattery(s);
 const broken=(legacyWear||tool.type==='light')&&--tool.uses===0?breakTool(s,slot,onToolBreak):'';
 return [message,broken,s.over?'Último LED apagado.':''].filter(Boolean).join(' ');
}

function collectOre(level,cart){
 if(!cart.empty)return;
 const deposit=level.looseOre?.find(p=>sameCell(p,cart));
 if(!deposit)return;
 cart.deliveryId=deposit.deliveryId??cart.id;
 cart.ore=deposit.ore;
 cart.value=deposit.ore==='R'?0:ORES[deposit.ore].value;
 if(cart.radioactive&&deposit.ore==='R')cart.energy=5;
 cart.empty=false;
 level.looseOre=level.looseOre.filter(p=>p!==deposit);
}

function restoreBaseLayout(s,previousCharger,previousDown){
 const base=s.floors[0];
 const inBase=s.floor===0;
 base.charger=STATIONS.charger;
 base.collector=STATIONS.pool;
 base.down={...BASE_DOWN};
 base.shop={...WORKSHOP};
 if(sameCell(previousCharger,base.charger)&&sameCell(previousDown,base.down))return;

 const baseState={...s,floor:0};
 const dock=dockPosition(0);
 const reserved=[base.down,dock,base.shop];
 const occupiedByRobot=point=>inBase&&sameCell(s,point);
 const originalStarts=[{x:2,y:3},{x:3,y:6}];
 const untouched=base.crates.find(cart=>cart.id==='base-ore'&&!cart.empty&&!cart.linked
  &&originalStarts.some(point=>sameCell(cart,point)));
 if(untouched&&!occupiedByRobot(BASE_CRATE)&&!blocked(baseState,BASE_CRATE.x,BASE_CRATE.y)){
  Object.assign(untouched,BASE_CRATE);
 }
 for(const cart of base.crates.filter(c=>reserved.some(point=>sameCell(point,c)))){
  const cells=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
  const distance=p=>Math.abs(p.x-cart.x)+Math.abs(p.y-cart.y);
  cells.sort((a,b)=>distance(a)-distance(b));
  const spot=cells.find(p=>!occupiedByRobot(p)&&!blocked(baseState,p.x,p.y)
   &&![...reserved,base.collector,base.charger,BASE_CRATE].some(q=>sameCell(q,p)));
  if(spot){
   releaseCart(s,cart);
   Object.assign(cart,spot);
  }
 }
 if(inBase&&sameCell(s,previousCharger)&&!linkedCrate(s)&&!blocked(s,base.charger.x,base.charger.y)){
  Object.assign(s,base.charger);
 }
 if(inBase&&!sameCell(s,base.charger)&&s.chargeSession){
  s.chargeSession=null;
  settleBattery(s);
 }
}
function blocked(s,x,y,ignore,ignoredWall){
 return x<0||x>=COLS||y<0||y>=ROWS||current(s).walls.some(p=>p.x===x&&p.y===y&&!sameCell(p,ignoredWall))||
 wreckAt(current(s),{x,y})||current(s).crates.some(c=>c!==ignore&&c.x===x&&c.y===y)||current(s).tools?.some(t=>sameCell(t,{x,y}));
}
function recordMove(s){
 const level=current(s);
 level.actions=(level.actions??0)+1;
}
const crateDirections=[[0,-1],[1,0],[0,1],[-1,0]];

function connectedCrates(level,first){
 const group=new Set([first]);
 for(const cart of group){
  for(const id of Object.values(cart.bonds??{})){
   const partner=level.crates.find(item=>item.id===id);
   if(partner)group.add(partner);
  }
 }
 return group;
}

function disconnectCrate(level,cart){
 for(const [side,id] of Object.entries(cart.bonds??{})){
  const other=level.crates.find(item=>item.id===id);
  if(!other?.bonds)continue;
  delete other.bonds[(Number(side)+2)%4];
  if(!Object.keys(other.bonds).length)delete other.bonds;
 }
 delete cart.bonds;
}

export const LOADED_CRATE_ORE_BLOCK='Minério no caminho: somente uma caixa vazia pode coletá-lo.';
function checkCargoMove(s,cargo,dx,dy,robot,crateBusy,blockLoadedOre,legacyCargo,walkClosedExit,framedBase){
 const level=current(s);
 for(const cart of cargo){
  const busy=crateBusy?.(cart);
  if(busy)return typeof busy==='string'?busy:'A caixa ainda está descarregando.';
  const target={x:cart.x+dx,y:cart.y+dy};
  if((framedBase&&s.floor===0&&!insideBase(target))||target.x<0||target.x>=COLS||target.y<0||target.y>=ROWS||sameCell(target,robot)
    ||level.walls.some(point=>sameCell(point,target))||wreckAt(level,target)
    ||level.crates.some(other=>!cargo.has(other)&&sameCell(other,target))||level.tools?.some(t=>sameCell(t,target))
    ||sameCell(level.shop,target)||(!walkClosedExit&&sameCell(level.exit,target))){
   return 'Sem espaço para o carrinho.';
  }
  // A revealed, powered pad can lift a loaded cart above the remaining debris.
  if(internalRoute(level,target)?.pad||level.portals?.some(q=>sameCell(q,target)&&portalOpen(s,q)))continue;
  const obstruction=mineralObstruction(level,cart,target,sameCell,legacyCargo);
  if(obstruction)return obstruction;
  if(blockLoadedOre&&!cart.empty&&level.looseOre?.some(ore=>sameCell(ore,target)))return LOADED_CRATE_ORE_BLOCK;
 }
}

// A single cart travels independently. The receiving portal stays free for the robot.
export function portalOpen(s,portal){
 return !!portal&&!current(s).walls.some(w=>sameCell(w,portal))&&portal.required.every(id=>s.paid.includes(id));
}
// Each listed mission is an alternative way to unlock this portal.
export function gateAvailable(gate,completed){
 return gate.open||Boolean(gate.requires?.some(color=>completed.has(color)));
}
export function hubStatus(s,gate){
 if(!gate.first)return 'empty';
 if(gate.done)return 'open';
 return gateAvailable(gate,new Set(s.hub.filter(g=>g.done).map(g=>g.color)))?'open':'locked';
}
function missionGate(s){return s.hub?.[current(s).mission];}
function finishMission(s){
 const gate=missionGate(s);
 gate.done=true;
 s.floor=0;s.x=gate.x;s.y=gate.y;s.chargeSession=null;
 s.completed=!s.visiting&&s.hub.every(g=>!g.first||g.done);
 return s.completed?'Desafio concluído.':'Missão concluída. Retorno à Base.';
}
export function returnPortal(s){
 const gate=missionGate(s);
 if(gate?.first===s.floor)return {floor:0,x:gate.x,y:gate.y};
 const back=s.returns?.[s.floor];
 if(back)return back;
 const previous=s.floors[s.floor-1];
 const pad=previous?.portals?previous.portals.find(q=>q.target===s.floor):previous?.down;
 return pad?{floor:s.floor-1,x:pad.x,y:pad.y}:null;
}
function routeAt(s,point){
 const level=current(s);
 if(s.hub&&s.floor===0){
  const gate=s.hub.find(g=>sameCell(g,point));
  if(!gate||hubStatus(s,gate)!=='open')return null;
  // A completed mission is revisited from its entrance, never a stale H.
  const resume=!gate.done&&gate.resume;
  const floor=resume||gate.first;
  const room=s.floors[floor];
  return {floor,pad:resume?{x:room.dock.x,y:room.dock.y}:room.up,gate};
 }
 const exit=level.portals?.find(q=>sameCell(q,point));
 if(exit)return exit.target!==null&&portalOpen(s,exit)?{floor:exit.target,pad:s.floors[exit.target].up}:null;
 if(!level.portals&&sameCell(point,level.down)&&downHatchOpen(s))return {floor:s.floor+1,pad:s.floors[s.floor+1].up};
 if(hasUpHatch(s)&&sameCell(point,level.up)){
  const back=returnPortal(s);
  if(back)return {floor:back.floor,pad:{x:back.x,y:back.y},back:true};
 }
 return null;
}
export const HOME_PADS=[6,5,4,3].map(y=>({x:1,y}));
const freightLane=[4,5,3,6].map(y=>({x:3,y}));
export function homeTarget(s,p){
 if(s.floor!==0)return sameCell(current(s).dock,p)?0:null;
 if(s.hub)return null;
 const slot=HOME_PADS.findIndex(q=>sameCell(q,p));
 return slot<0?null:s.homeLinks?.[slot]??null;
}

function planCargoTransfer(s,cargo,dx,dy,legacyLanding,home,framedBase){
 if(!cargo)return null;
 const level=current(s);
 for(const cart of cargo){
  const portal={x:cart.x+dx,y:cart.y+dy};
  if(!s.floor&&s.hub?.some(g=>sameCell(g,portal)))return {error:'Mantenha livre o portal da missão.'};
  if(home&&homeTarget(s,portal)===0){
   if(!dockActive(s))return {error:'Ative o H com o robô antes de enviar caixas.'};
   if(cargo.size!==1)return {error:'Separe as caixas antes de teletransportar.'};
   const landing=freightLane.find(p=>!s.hub?.some(g=>sameCell(g,p))&&!sameCell(s.floors[0].shop,p)&&!blocked({...s,floor:0},p.x,p.y));
   if(!landing)return {error:'Faixa de carga cheia na Base.'};
   return {cart,origin:{x:cart.x,y:cart.y},portal,destination:0,landing,freight:true};
  }
  const internal=internalRoute(level,portal);
  if(internal?.error)return {error:internal.error};
  const route=internal?{floor:s.floor,pad:internal.pad}:routeAt(s,portal);
  if(!route)continue;
  if(cargo.size!==1)return {error:'Separe as caixas antes de teletransportar.'};
  const destination=route.floor,arrival=s.floors[destination],receiver=route.pad;
  const targetState={...s,floor:destination};
  if(!receiver||blocked(targetState,receiver.x,receiver.y))return {error:'Portal de chegada ocupado.'};
  if(internal&&sameCell(receiver,{x:s.x+dx,y:s.y+dy}))return {error:'Portal de chegada ocupado.'};
  const reserved=[...(arrival.internalPortals??[]).filter(p=>!p.burnt),arrival.up,arrival.down,arrival.exit,...(arrival.portals??[]),arrival.shop,arrival.charger,...(arrival.extraChargers??[]),arrival.collector,...(arrival.extraCollectors??[]),
    DOCK_FLOORS.includes(destination)&&dockPosition(destination),...arrival.hazards,...(arrival.looseOre??[])];
  if(destination===0&&(home||s.hub))reserved.push(...(s.hub??HOME_PADS));
  if(!legacyLanding)reserved.push(...(arrival.gravel??[]));
  if(internal)reserved.push({x:s.x+dx,y:s.y+dy},arrival.receiver,...(arrival.extraChargers??[]).map(c=>c.receiver));
  // Start at twelve o'clock and skip unavailable cells clockwise.
  const directions=legacyLanding&&!internal?[[dx,dy],[-dy,dx],[dy,-dx],[-dx,-dy]]:clockwise;
  const landing=directions.map(([x,y])=>({x:receiver.x+x,y:receiver.y+y})).find(p=>
    (!framedBase||destination!==0||insideBase(p))&&!blocked(targetState,p.x,p.y)&&!reserved.some(q=>sameCell(q,p)));
  if(!landing)return {error:'Sem espaço livre ao lado do portal de chegada.'};
  return {cart,origin:{x:cart.x,y:cart.y},portal,destination,landing,internal};
 }
 return null;
}

function sendCargo(s,shipment,onToolBreak,onCargoTransfer){
 const {cart,portal,destination,landing}=shipment,level=current(s);
 releaseCart(s,cart,onToolBreak);disconnectCrate(level,cart);
 if(shipment.internal){
  Object.assign(cart,landing);
  consumePair(shipment.internal);
  onCargoTransfer?.({cart,origin:shipment.origin,portal,destination,landing,receiver:shipment.internal.pad});
  return;
 }
 cart.transferred=true;
 cart.protectedDeliveryIds=[...new Set([...(cart.protectedDeliveryIds??[]),cart.id,cart.deliveryId??cart.id])];
 level.crates=level.crates.filter(c=>c!==cart);
 Object.assign(cart,landing);s.floors[destination].crates.push(cart);
 onCargoTransfer?.({cart,origin:shipment.origin,portal,destination,landing});
}

function moveCargo(level,cargo,dx,dy,crateBusy){
 for(const cart of cargo){
  cart.x+=dx;cart.y+=dy;
  collectOre(level,cart);
 }
 for(const cart of cargo){
  crateDirections.forEach(([sx,sy],side)=>{
   if(!(cart.pushOnly||cart.sockets?.[side]===null)||cart.bonds?.[side])return;
   const other=level.crates.find(item=>item.x===cart.x+sx&&item.y===cart.y+sy);
   const opposite=(side+2)%4;
   if(!other||cargo.has(other)||crateBusy?.(other)||other.bonds?.[opposite]
     ||!(other.pushOnly||other.sockets?.[opposite]===null)
     ||!(cart.magnets?.includes(side)||other.magnets?.includes(opposite)))return;
   (cart.bonds??={})[side]=other.id;
   (other.bonds??={})[opposite]=cart.id;
  });
 }
}

function spend(s,cost=1){
 s.moves=Math.min(MAX_ENERGY,s.moves+cost);
}
function settleBattery(s){
 if(s.moves===MAX_ENERGY&&!canCharge(s))s.over=true;
}
function startCharging(s){
 const level=current(s);
 const reserve=chargerReserve(level,s);
 if(!reserve||s.moves===0||reserve.charges<=0||canCharge(s))return false;
 reserve.charges--;
 s.chargeSession={mine:s.mine,floor:s.floor};
 return true;
}
export function rotate(s,direction=1,{onToolBreak,crateBusy,legacyMagnet=false}={}){
 if(pilotFinished(s))return 'Campanha concluída.';
 if(s.over)return 'Bateria esgotada.';
 if(s.moves===MAX_ENERGY)return 'Aguarde o primeiro LED da recarga.';
 releaseCart(s,linkedCrate(s),onToolBreak);
 releaseGround(s,onToolBreak);
 s.turns=(s.turns+direction+4)%4;
 recordMove(s);
 spend(s);
 settleBattery(s);
 const magnetic=attachMagnet(s,crateBusy,legacyMagnet);
 return s.over?'Último LED apagado.':magnetic?'Ímã acoplado. −1 LED.':'Robô girado. −1 LED.';
}
function onCollector(level,point){
 return sameCell(level.collector,point)||level.extraCollectors?.some(p=>sameCell(p,point));
}
function processStations(s,cargo,onToolBreak){
 let message='';
 const level=current(s);
 let received=0;
 for(const cart of level.crates){
  if(cart.empty||cart.energy||!onCollector(level,cart))continue;
  if(level.requiresMagneticDelivery&&!(cargo?.size>=2&&cargo.has(cart)))continue;
  cart.empty=true;
  for(const member of connectedCrates(level,cart))releaseCart(s,member,onToolBreak);
  const deliveryId=cart.deliveryId??cart.id;
  if(cart.transferred)cart.protectedDeliveryIds=[...new Set([...(cart.protectedDeliveryIds??[]),deliveryId])];
  if(!s.paid.includes(deliveryId)){
   s.paid.push(deliveryId);s.score+=cart.value;
   if(level.completedIn==null&&floorCleared(s,s.floor))level.completedIn=level.actions??0;
   const withheld=Math.min(s.creditDebt??0,cart.value);
   s.credits+=cart.value-withheld;
   if(withheld){
    s.creditDebt-=withheld;
    if(!s.creditDebt)delete s.creditDebt;
   }
   received+=cart.value-withheld;
   message=`+${received} CR.`;
  }
  delete cart.deliveryId;
  for(let floor=0;floor<s.floors.length-1;floor++)if(floorCleared(s,floor))s.unlocked=Math.max(s.unlocked,floor+1);
 }
 const wreck=availableWreck(level,s);
 if(wreck){
  const gain=Math.min(s.moves,wreck.charge);
  s.moves-=gain;wreck.charge-=gain;
  if(gain)message+=` Recuperados ${gain} LEDs.`;
 }
 if(hasLift(s)&&sameCell(s,dockPosition(s.floor))&&s.floor>0&&!dockActive(s)){
  s.docks=[...new Set([...(s.docks??[]),0,s.floor])].sort((a,b)=>a-b);
  message+=' Portal H ativado.';
 }
 return message;
}
export function canCharge(s){
 return !s.over&&!pilotFinished(s)&&Boolean(chargerReserve(current(s),s))&&s.chargeSession?.mine===s.mine&&s.chargeSession?.floor===s.floor;
}
export function charge(s,units=1){
 if(!canCharge(s)||!Number.isInteger(units)||units<1)return 0;
 const gained=Math.min(units,s.moves);
 s.moves-=gained;
 if(s.moves===0)s.chargeSession=null;
 return gained;
}
export function mineExitOpen(s){
 const level=current(s);
 if(level.portals)return portalOpen(s,level.portals.find(q=>q.target===null));
 return (s.mine===1||pilot(s))&&Boolean(level.exit)&&floorCleared(s,s.floor);
}
export function hasDownHatch(s){if(current(s).portals)return !!current(s).down;return s.mine===1&&s.floor<MINE_DEPTH-1;}
export function downHatchOpen(s){
 if(current(s).portals)return current(s).portals.some(q=>q.target!==null&&portalOpen(s,q));
 if(!hasDownHatch(s)||s.unlocked<=s.floor)return false;
 // A later authored floor without objectives can raise the unlocked frontier.
 if(s.campaign?.profile==='v100-authoring-v1'||current(s).replaying)return floorCleared(s,s.floor);
 return true;
}
export function hasUpHatch(s){return s.mine===1&&s.floor>0;}
export function hasLift(s){return s.mine===1&&DOCK_FLOORS.includes(s.floor);}
export function dockActive(s,floor=s.floor){return s.mine===1&&DOCK_FLOORS.includes(floor)&&(s.docks??[]).includes(floor);}
export function canUseLift(s){return hasLift(s)&&dockActive(s)&&sameCell(s,dockPosition(s.floor));}
export function liftEnergyCost(from,to){return Math.min(10,Math.abs(to-from));}

export function restartFloor(s,{onToolBreak}={}){
 if(pilot(s))return 'Reinício comunitário ainda indisponível.';
 const fresh=s.mine===1?mineOne()[s.floor]:s.mine===2?mineTwoEntry():null;
 if(!fresh)return 'Fase indisponível.';
 const previous=current(s);
 fresh.tools=[];
 // A shipment is a persistent world object, not a new cart in every room.
 const transferred=s.floors.flatMap(level=>level.crates.filter(cart=>cart.transferred));
 const transferredIds=new Set(transferred.map(cart=>cart.id));
 const protectedIds=new Set(transferred.flatMap(cart=>cart.protectedDeliveryIds??[cart.id]));
 fresh.crates=fresh.crates.filter(cart=>!transferredIds.has(cart.id));
 const start=(s.mine===1&&s.floor>0?fresh.up:fresh.charger)??fresh.charger;
 const reserved=[...(fresh.internalPortals??[]),start,fresh.up,fresh.down,fresh.exit,...(fresh.portals??[]),fresh.shop,fresh.charger,...(fresh.extraChargers??[]),fresh.collector,...(fresh.extraCollectors??[]),
   DOCK_FLOORS.includes(s.floor)&&dockPosition(s.floor),...fresh.hazards];
 for(const entry of previous.tools??[]){
  const candidates=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
  candidates.sort((a,b)=>Math.abs(a.x-entry.x)+Math.abs(a.y-entry.y)-Math.abs(b.x-entry.x)-Math.abs(b.y-entry.y));
  const target=candidates.find(p=>!reserved.some(q=>sameCell(q,p))&&freeToolCell(s,fresh,p));
  if(!target)return 'Não há espaço para preservar a ferramenta.';
  fresh.tools.push({...target,tool:entry.tool});
 }
 for(const cart of previous.crates.filter(cart=>cart.transferred)){
  const safe=p=>!blocked({...s,floors:s.floors.map((f,i)=>i===s.floor?fresh:f)},p.x,p.y)&&!reserved.some(q=>sameCell(q,p));
  const candidates=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
  candidates.sort((a,b)=>Math.abs(a.x-cart.x)+Math.abs(a.y-cart.y)-Math.abs(b.x-cart.x)-Math.abs(b.y-cart.y));
  const place=safe(cart)?cart:candidates.find(safe);
  if(!place)return 'Não há espaço para preservar a caixa transportada.';
  const copy={...structuredClone(cart),x:place.x,y:place.y,linked:false};delete copy.bonds;delete copy.lastToolSlot;
  fresh.crates.push(copy);
 }
 if(fresh.looseOre){
  const carried=new Set(transferred.filter(cart=>!cart.empty).map(cart=>cart.deliveryId??cart.id));
  fresh.looseOre=fresh.looseOre.filter(ore=>!carried.has(ore.deliveryId)&&!(protectedIds.has(ore.deliveryId)&&s.paid.includes(ore.deliveryId)));
 }
 releaseCart(s,linkedCrate(s),onToolBreak);
 releaseGround(s,onToolBreak);
 fresh.lastAttempt={actions:previous.actions??0,completedIn:previous.completedIn??null};
 fresh.replaying=true;
 const ids=new Set(fresh.required.filter(id=>!protectedIds.has(id)));
 const earned=fresh.crates.filter(cart=>ids.has(cart.id)&&s.paid.includes(cart.id)).reduce((sum,cart)=>sum+cart.value,0);
 s.paid=s.paid.filter(id=>!ids.has(id));
 // Keep purchases across replay. Previously spent proceeds cannot be earned twice.
 const refund=Math.min(s.credits,earned);
 s.credits-=refund;
 s.score=Math.max(0,s.score-earned);
 s.creditDebt=(s.creditDebt??0)+earned-refund;
 if(!s.creditDebt)delete s.creditDebt;
 s.floors[s.floor]=fresh;
 Object.assign(s,start);
 s.turns=0;s.moves=0;s.over=false;s.chargeSession=null;
 return transferred.length?'Fase reiniciada. Caixas transportadas preservadas e bateria completa.':'Fase reiniciada. Caixas restauradas e bateria completa.';
}

// Inspection shortcut: grants access without marking ore delivered or awarding credits.
export function inspectFloor(s,destination,{onToolBreak}={}){
 if(pilot(s))return 'Inspeção oficial indisponível no teste comunitário.';
 if(!Number.isInteger(destination)||destination<0||destination>=MINE_DEPTH)return 'Fase inválida.';
 const floors=s.mine===1?s.floors:mineOne();
 const level=floors[destination];
 if(!level)return 'Fase indisponível.';
 const preferred=destination===0?level.charger:level.up??level.charger;
 const candidates=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS)}));
 if(preferred)candidates.sort((a,b)=>(Math.abs(a.x-preferred.x)+Math.abs(a.y-preferred.y))-(Math.abs(b.x-preferred.x)+Math.abs(b.y-preferred.y)));
 const landing=candidates.find(p=>!blocked({...s,floors,floor:destination},p.x,p.y)&&!level.hazards.some(q=>sameCell(p,q)));
 if(!landing)return 'Sem espaço para entrar nesta fase.';
 releaseCart(s,linkedCrate(s),onToolBreak);
 releaseGround(s,onToolBreak);
 for(const floor of floors)for(const cart of floor.crates){
  cart.linked=false;
  if(s.mine!==1&&s.paid.includes(cart.id))cart.empty=true;
 }
 if(s.mine!==1)for(const floor of floors){
  if(floor.looseOre)floor.looseOre=floor.looseOre.filter(ore=>!s.paid.includes(ore.deliveryId));
 }
 s.mine=1;s.floors=floors;s.floor=destination;Object.assign(s,landing);
 s.unlocked=Math.max(s.unlocked,destination);s.over=false;s.moves=0;s.chargeSession=null;
 s.docks=[...new Set([...(s.docks??[]),...DOCK_FLOORS.filter(index=>index<=s.unlocked)])].sort((a,b)=>a-b);
 s.inspection=true;
 return `Fase ${destination+1} aberta para inspeção. Bateria completa.`;
}

export function travel(s,destination,{hatch=false,home=false,onToolBreak}={}){
 if(pilot(s))return 'Use a saída da fase para avançar.';
 if(s.over)return 'Bateria esgotada.';
 if(home&&homeTarget(s,s)!==destination)return 'Retorno indisponível.';
 if(!hatch&&!home&&!canUseLift(s))return 'Entre no portal H.';
 const route=hatch?routeAt(s,s):null;
 if(hatch&&route?.floor!==destination)return 'Teletransporte indisponível.';
 if(!Number.isInteger(destination)||destination<0||destination>=s.floors.length||(!hatch&&destination>s.unlocked))return 'Andar ainda fechado.';
 if(!hatch&&!dockActive(s,destination))return 'Portal H de destino ainda desativado.';
 if(destination===s.floor)return 'Andar atual.';
 const cost=hatch||s.classicEnergy?1:liftEnergyCost(current(s).number??s.floor,destination);
 const arrival=s.floors[destination];
 const gate=missionGate(s);
 const landing=hatch?route.pad:home&&destination===0?(gate?{x:gate.x,y:gate.y}:HOME_PADS[0]):dockPosition(destination);
 const remaining=MAX_ENERGY-s.moves;
 if(cost>remaining||(cost===remaining&&!(chargerReserve(arrival,landing)?.charges>0)))return 'Bateria insuficiente.';
 if(blocked({...s,floor:destination},landing.x,landing.y))return 'Chegada ocupada.';
 releaseCart(s,linkedCrate(s),onToolBreak);
 releaseGround(s,onToolBreak);
 if(gate&&destination===0){
  if(home&&!gate.done)gate.resume=s.floor;
  else delete gate.resume;
 }else if(home&&destination===0){
  s.homeLinks=[...new Set([s.floor,...(s.homeLinks??[])])].slice(0,HOME_PADS.length);
 }
 if(!hatch)recordMove(s);
 if(route?.gate){
  s.unlocked=Math.max(s.unlocked,destination);
 }else if(route&&!route.back&&arrival.portals){
  (s.returns??={})[destination]={floor:s.floor,x:s.x,y:s.y};
  s.unlocked=Math.max(s.unlocked,destination);
 }
 s.floor=destination;s.chargeSession=null;
 Object.assign(s,landing);
 spend(s,cost);
 startCharging(s);
 settleBattery(s);
 return `Andar ${destination+1}. ${cost} LED${cost===1?'':'s'}.`;
}
function crossMineExit(s,onToolBreak){
 releaseCart(s,linkedCrate(s),onToolBreak);
 releaseGround(s,onToolBreak);
 if(missionGate(s))return finishMission(s);
 if(pilot(s)){
  const destination=current(s).exitDestination;
  s.chargeSession=null;
  if(destination.kind==='complete'){
   s.completed=true;
   return 'Campanha concluída.';
  }
  s.floor=s.phaseIds.indexOf(destination.phaseId);
  Object.assign(s,current(s).entry);
  s.unlocked=Math.max(s.unlocked,s.floor);
  spend(s,1); // Same extra travel cost as an ordinary official portal.
  settleBattery(s);
  return `Fase ${s.floor+1}. Travessia: 1 LED.`;
 }
 const entry=mineTwoEntry();
 s.chargeSession=null;s.mine=2;s.floor=0;s.unlocked=0;s.floors=[entry];
 Object.assign(s,entry.charger);s.moves=0;
 return 'Mina 1 concluída. Chegada à Mina 2.';
}
export function step(s,dx,dy,{legacyWear=false,legacyShapes=false,legacyMagnet=false,onStepCost,crateBusy,onToolBreak,onCargoTransfer,onInternalTravel,autoDrill=true,blockLoadedOre=true,pipeOff=false,discardRadioactive=true,legacyCargo=false,legacyLanding=false,home=false,walkClosedExit=false,framedBase=studioRun(s)}={}){
 if(pilotFinished(s))return 'Campanha concluída.';
 if(s.over)return 'Bateria esgotada.';
 if(s.moves===MAX_ENERGY)return 'Aguarde o primeiro LED da recarga.';
 if(Math.abs(dx)+Math.abs(dy)!==1)return 'Movimento inválido.';
 const level=current(s), x=s.x+dx,y=s.y+dy,point={x,y};
 const within=p=>!framedBase||s.floor!==0||insideBase(p);
 if(!within(point))return 'Passagem bloqueada.';
 if(s.hub&&s.floor===0){
  const gate=s.hub.find(g=>sameCell(g,point));
  if(gate){
   const status=hubStatus(s,gate);
   if(status!=='open')return {locked:'Portal bloqueado.',empty:'Portal sem fases.'}[status];
  }
 }
 const internal=internalRoute(level,point);
 if(internal?.error)return internal.error;
 if(internal&&!level.crates.some(c=>sameCell(c,point))){
  if(linkedCrate(s)||linkedGround(s))return 'Solte a carga antes.';
  const {pad}=internal;
  if(blocked(s,x,y))return 'Passagem bloqueada.';
  if(blocked(s,pad.x,pad.y))return 'Chegada ocupada.';
  if(enclosed(pad,(u,v)=>blocked(s,u,v)))return 'Portal de chegada cercado.';
  s.x=pad.x;s.y=pad.y;s.chargeSession=null;
  consumePair(internal);
  onInternalTravel?.(pad);
  recordMove(s);spend(s,1);settleBattery(s);
  return s.over?'Último LED apagado.':'Portal '+pad.letter+' · mesma fase.';
 }
 const undoMagnet=attachMagnet(s,crateBusy,legacyMagnet);
 const drillSlot=sideSlot(s,dx,dy),drill=s.equipment.slots[drillSlot];
 const rock=autoDrill&&drill?.type==='drill'&&drill.uses>0?level.fragile?.find(p=>sameCell(p,point)):null;
 const ground=level.tools?.find(t=>sameCell(t,point));
 const magneticGround=linkedGround(s);
 let groundMove=null,groundCollect=null;
 if(ground){
  if(linkedCrate(s)||magneticGround)return 'Solte a carga antes.';
  const slot=sideSlot(s,dx,dy);
  if(slot>=0&&s.equipment.slots[slot])return 'Lado bloqueado.';
  if(slot<0){
   const target={x:x+dx,y:y+dy};
   if(!within(target)||!freeToolCell(s,level,target,ground))return 'Passagem bloqueada.';
   groundMove={entry:ground,target};
  }else{
   groundCollect={entry:ground,slot};
  }
 }
 if(magneticGround){
  const target={x:magneticGround.x+dx,y:magneticGround.y+dy};
  if(!within(target)||!freeToolCell(s,level,target,magneticGround,true)||sameCell(target,point))return 'Sem espaço para puxar a ferramenta.';
  groundMove={entry:magneticGround,target};
 }
 const entrance=workshopEntrance(s);
 if(sameCell(point,level.shop)&&!sameCell(s,entrance))return 'Entre na oficina pelo lado da seta.';
 const atExit=!walkClosedExit&&sameCell(level.exit,point)&&!level.walls.some(w=>sameCell(w,point));
 if(atExit&&!mineExitOpen(s))return 'Porta fechada.';
 const route=routeAt(s,point);
 const hit=level.crates.find(c=>sameCell(c,point));
 if(magneticGround&&hit)return 'Solte a ferramenta antes de mover uma caixa.';
 const linked=linkedCrate(s);
 const release=linked&&!hit&&crateBusy&&[...connectedCrates(level,linked)].some(crate=>crateBusy(crate));
 const attached=release?null:linked;
 const moving=route?hit:(attached||hit);
 const hookupSlot=sideSlot(s,dx,dy);
 const attaching=hit&&!attached&&contactFit({...s,crate:hit},legacyShapes)?.fits;
 const pushing=hit&&!attached&&hookupSlot<0;
 const cargo=moving?(pushing?new Set([moving]):connectedCrates(level,moving)):null;
 const magneticMove=!legacyMagnet&&(magneticGround||
  (attached&&cargo?.has(attached)&&s.equipment.slots[attached.lastToolSlot]?.type==='magnet'));
 const moveCost=magneticMove?5:Math.max(cargo?.size??1,level.hazards.some(p=>sameCell(point,p)&&!(pipeOff&&p.pipe&&p.interval))?2:1);
 if(magneticMove&&moveCost>MAX_ENERGY-s.moves){
  if(typeof undoMagnet==='function')undoMagnet();
  return 'Bateria insuficiente para mover a carga com o ímã.';
 }
 if(atExit&&pilot(s)){
  const destination=level.exitDestination;
  if(!destination||!['phase','complete'].includes(destination.kind))return 'Destino da saída inválido.';
  if(destination.kind==='phase'){
   const next=s.phaseIds.indexOf(destination.phaseId),arrival=s.floors[next];
   if(!arrival?.entry)return 'Destino da saída inválido.';
   if(MAX_ENERGY-s.moves<=moveCost+1)return 'Bateria insuficiente para a travessia.';
   if(blocked({...s,floor:next},arrival.entry.x,arrival.entry.y))return 'Chegada ocupada.';
  }
 }
 if(cargo?.size>1&&moveCost>MAX_ENERGY-s.moves)return 'Bateria insuficiente.';
 if(route){
  const next=route.floor;
  const arrival=s.floors[next];
  const landing=route.pad;
  const remaining=MAX_ENERGY-s.moves;
  if(remaining<moveCost+1||(remaining===moveCost+1&&!(chargerReserve(arrival,landing)?.charges>0))){
   return 'Bateria insuficiente para a travessia.';
  }
  if(blocked({...s,floor:next},landing.x,landing.y))return 'Chegada ocupada.';
 }
 if((attached&&hit&&(!cargo?.has(attached)||!cargo.has(hit)))||(!ground&&blocked(s,x,y,hit,rock)))return 'Passagem bloqueada.';
 if(hit&&!attached&&hookupSlot>=0&&!attaching){
  return 'Lado bloqueado: vire a barra lisa ou encaixe uma ferramenta compatível.';
 }
 let shipment=null;
 if(moving){
  const failure=checkCargoMove(s,cargo,dx,dy,point,crateBusy,blockLoadedOre,legacyCargo,walkClosedExit,framedBase);
  if(failure){
   // An ore-blocked attempt is not recorded in the replay, so undo any automatic attachment.
   if(failure===LOADED_CRATE_ORE_BLOCK&&typeof undoMagnet==='function')undoMagnet();
   return failure;
  }
  shipment=planCargoTransfer(s,cargo,dx,dy,legacyLanding,home,framedBase);
  if(shipment?.error){
   if(!legacyLanding&&typeof undoMagnet==='function')undoMagnet();
   return shipment.error;
  }
  if(pushing)disconnectCrate(level,moving);
  moveCargo(level,cargo,dx,dy,crateBusy);
  if(attaching){
   moving.linked=true;
   if(legacyWear&&--s.equipment.slots[hookupSlot].uses===0)moving.lastToolSlot=hookupSlot;
  }
  if(shipment)sendCargo(s,shipment,onToolBreak,onCargoTransfer);
 }
 if(groundMove)Object.assign(groundMove.entry,groundMove.target);
 if(groundCollect){
  s.equipment.slots[groundCollect.slot]=groundCollect.entry.tool;
  level.tools=level.tools.filter(t=>t!==groundCollect.entry);
 }
 let broken=release?releaseCart(s,linked,onToolBreak):'';
 if(rock){
  level.fragile=level.fragile.filter(p=>p!==rock);
  level.walls=level.walls.filter(p=>!sameCell(p,rock));
  if(legacyWear&&--drill.uses===0)broken=breakTool(s,drillSlot,onToolBreak);
 }
 s.x=x;s.y=y;recordMove(s);spend(s,moveCost);if(magneticMove)onStepCost?.(moveCost);
 // A successful step always leaves the previous platform, even for an adjacent one.
 s.chargeSession=null;
 const charging=startCharging(s);
 settleBattery(s);
 if(s.over)return 'Último LED apagado.';
 if(atExit)return crossMineExit(s,onToolBreak);
 const waste=discardRadioactive&&cargo&&level.crates.find(c=>c.ore==='R'&&!c.empty&&cargo.has(c)&&onCollector(level,c));
 if(waste)for(const member of connectedCrates(level,waste))releaseCart(s,member,onToolBreak);
 const disposal=waste?discardEnergy(waste,level):'';
 const message=processStations(s,cargo,onToolBreak)+disposal;
 const target=home?homeTarget(s,s):null;
 if(target!==null)return travel(s,target,{home:true,onToolBreak});
 if(route)return travel(s,route.floor,{hatch:true,onToolBreak});
 // Delivery releases the cart even though the magnet is still usable.
 const magnetic=(legacyMagnet||!linked||linked.linked)&&attachMagnet(s,crateBusy,legacyMagnet);
 return [rock?'Rocha removida.':'',shipment?.freight?'Caixa recebida na Base.':shipment?'Caixa teletransportada.':'',message,charging?'Carregando bateria.':'',broken,magnetic?'Ímã acoplado.':''].filter(Boolean).join(' ').trim()
  || `${MAX_ENERGY-s.moves} LEDs.`;
}


