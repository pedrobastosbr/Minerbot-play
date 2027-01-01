export const TOOL_USES = 5;
export const BAG_SIZE = 5;
export const TOOLS = {
 bar: {name:'Quadrada', price:45, repairCost:15, symbol:'■'},
 light: {name:'Lanterna', price:90, repairCost:30, special:true, symbol:'✦'},
 magnet: {name:'Ímã', price:135, repairCost:45, symbol:'∩'},
 drill: {name:'Perfurador', price:180, repairCost:60, special:true, symbol:'◆'},
};
// Old inventory entries use the square tool without adding catalog items.
export const catalogTools=Object.freeze(Object.keys(TOOLS));
Object.defineProperties(TOOLS,{ball:{value:TOOLS.bar},spike:{value:TOOLS.bar}});
export const permanentTool=type=>TOOLS[type]===TOOLS.bar||type==='drill';
export const toolCapacity=type=>type==='magnet'?1:TOOL_USES;

export function initialEquipment(){
 return {version:3,slots:Array(3).fill(null),carry:emptyInventory(),workshops:{}};
}

export const emptyInventory=()=>Array(BAG_SIZE).fill(null);

export function restoreEquipment(equipment){
 if(!equipment)return {equipment:initialEquipment(),refund:0};
 if(equipment.version===3){
  for(const tool of [...equipment.slots,...equipment.carry,...Object.values(equipment.workshops).flat()]){
   if(tool?.type==='magnet')tool.uses=Math.min(tool.uses,1);
  }
  return {equipment,refund:0};
 }
 if(equipment.version===2)return restoreEquipment({...equipment,version:3,carry:emptyInventory()});
 if(equipment.version===1)return restoreEquipment(migrateInventory(equipment.slots,equipment.bag));
 const {slots,bag}=equipment;
 const seen=new Set(slots.filter(Boolean).map(tool=>tool.type));
 const stored=[];
 let refund=0;
 for(const tool of bag.filter(Boolean)){
  if(seen.has(tool.type)||stored.length===BAG_SIZE){
   refund+=TOOLS[tool.type].repairCost;
   continue;
  }
  seen.add(tool.type);
  stored.push(tool);
 }
 while(stored.length<BAG_SIZE)stored.push(null);
 return {equipment:restoreEquipment(migrateInventory(slots,stored)).equipment,refund};
}

function migrateInventory(slots,bag){
 const equipment=initialEquipment();
 equipment.slots=slots;
 equipment.workshops[0]=bag;
 return equipment;
}

export function repairPrice(tool,legacyWear=false){
 if(!legacyWear&&permanentTool(tool.type))return 0;
 const capacity=toolCapacity(tool.type);
 return Math.ceil(TOOLS[tool.type].repairCost*Math.max(0,capacity-tool.uses)/capacity);
}


