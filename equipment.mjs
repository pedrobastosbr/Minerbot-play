export const TOOL_USES = 5;
export const BAG_SIZE = 5;
export const TOOLS = {
 bar: {name:'Quadrada', price:15, repairCost:5, symbol:'■'},
 ball: {name:'Redonda', price:15, repairCost:5, symbol:'●'},
 spike: {name:'Triangular', price:15, repairCost:5, symbol:'▲'},
 light: {name:'Lanterna', price:30, repairCost:10, special:true, symbol:'✦'},
 magnet: {name:'Ímã', price:45, repairCost:15, special:true, symbol:'∩'},
 drill: {name:'Perfurador', price:60, repairCost:20, special:true, symbol:'◆'},
};

export function initialEquipment(){
 return {version:3,slots:Array(3).fill(null),carry:emptyInventory(),workshops:{0:emptyInventory(),9:emptyInventory()}};
}

export const emptyInventory=()=>Array(BAG_SIZE).fill(null);

export function restoreEquipment(equipment){
 if(!equipment)return {equipment:initialEquipment(),refund:0};
 if(equipment.version===3)return {equipment,refund:0};
 if(equipment.version===2)return {equipment:{...equipment,version:3,carry:emptyInventory()},refund:0};
 if(equipment.version===1)return {equipment:migrateInventory(equipment.slots,equipment.bag),refund:0};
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
 return {equipment:migrateInventory(slots,stored),refund};
}

function migrateInventory(slots,bag){
 const equipment=initialEquipment();
 equipment.slots=slots;
 equipment.workshops[0]=bag;
 return equipment;
}

export function repairPrice(tool){
 return Math.ceil(TOOLS[tool.type].repairCost*(TOOL_USES-tool.uses)/TOOL_USES);
}
