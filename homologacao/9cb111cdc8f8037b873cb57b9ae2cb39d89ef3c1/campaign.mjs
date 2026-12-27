import {floorMaps} from './levels.mjs?v=4';

export const COLS = 6;
export const ROWS = 11;
export const MINE_DEPTH = 50;
export const DOCK_FLOORS = [0,9,19,29,39,49];
export const chargeLimit=index=>index===0?4:index<10||DOCK_FLOORS.includes(index)?2:1;
const BASE_CHARGER = {x:1,y:8};
export const BASE_RESERVE_BERTHS = [{x:2,y:8},{x:2,y:9},{x:1,y:9}];
export function baseChargers(saved=[]){
  return BASE_RESERVE_BERTHS.map(({x,y})=>{
    // The former rightmost bay moved to the upper right.
    const previous=x===2&&y===8?saved.find(p=>p.x===3&&p.y===9):null;
    const left=(saved.find(p=>p.x===x&&p.y===y)??previous)?.charges;
    return {x,y,charges:Number.isInteger(left)?Math.max(0,Math.min(4,left)):4};
  });
}
export const BASE_DOWN = {x:3,y:1};
export const BASE_CRATE = {x:4,y:6};
export const WORKSHOP = {x:4,y:8};
export const WORKSHOP_10 = {x:0,y:7};
const BASE_DOCK = {x:1,y:6};
export const BASE_RETURNS = [BASE_DOCK,{x:1,y:5},{x:1,y:4},{x:1,y:3}];
export const BASE_FREIGHT = [4,5,3,6].map(y=>({x:3,y}));
export const CHARGER_LAYOUT = [BASE_CHARGER,{"x":2,"y":1},null,{"x":3,"y":7},null,{"x":1,"y":8},null,{"x":4,"y":3},{"x":5,"y":7},{"x":5,"y":7},{"x":1,"y":2},{"x":3,"y":7},{"x":3,"y":4},{"x":4,"y":9},null,{"x":1,"y":4},{"x":0,"y":7},{"x":5,"y":7},{"x":3,"y":3},{"x":0,"y":9},{"x":3,"y":2},{"x":3,"y":6},{"x":4,"y":8},{"x":2,"y":9},{"x":2,"y":7},{"x":1,"y":9},{"x":4,"y":7},{"x":4,"y":7},{"x":1,"y":8},{"x":1,"y":8},{"x":5,"y":7},{"x":5,"y":10},{"x":4,"y":10},{"x":5,"y":4},{"x":5,"y":7},{"x":4,"y":9},{"x":5,"y":5},{"x":5,"y":10},{"x":0,"y":4},{"x":4,"y":7}];
export const STATIONS = {
  lift: {x:5,y:9},
  down: {x:5,y:10},
  up: {x:4,y:10},
  dock: {x:0,y:8},
  pool: {x:4,y:4},
  charger: BASE_CHARGER,
  cargo: {x:4,y:1},
};
export const dockPosition = floor => floor===0?BASE_DOCK:STATIONS.dock;
export const ORES = {
  B: {name:'Bronze', value:15},
  S: {name:'Prata', value:25},
  G: {name:'Ouro', value:40},
};
const HATCH_VARIATIONS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 4, 0, 0, 0, 0, 0, 0, 0, 1, 0, 3, 1, 1, 0, 1, 0, 0, 3, 3, 0, 1, 0, 0, 1, 1, 0, 1, 0];
export function placeMagneticPuzzle(level, number){
 const horizontal=number===10;
 const [dx,dy]=horizontal?[1,0]:[0,-1];
 const {x,y}=level.collector;
 const ore=level.crates[0];
 const input=horizontal?3:2;
 const output=(input+2)%4;
 Object.assign(ore,{x:x-dx,y:y-dy,sockets:['bar','ball','bar','ball'],magnets:[input]});
 ore.sockets[input]=null;
 const helper={
  id:`magnetic-helper-${number}`,x:x-3*dx,y:y-3*dy,ore:ore.ore,value:0,
  sockets:['bar','ball','bar','ball'],magnets:[output],linked:false,empty:true,
 };
 helper.sockets[output]=null;
 if(horizontal)helper.sockets[3]='bar';
 level.crates.push(helper);
 level.requiresMagneticDelivery=true;
 const entry={x:x-4*dx,y:y-4*dy};
 level.walls=level.walls.filter(point=>point.x!==entry.x||point.y!==entry.y);
}

const SOCKET_NAMES = {1:'bar', 2:'ball', 3:'spike'};

function crate(id, x, y, ore, sockets) {
  return {id, x, y, ore, value:ORES[ore].value, sockets, linked:false};
}

function floor(name, crates, props) {
  return {name, crates, walls:[], wreck:null, hazards:[], charges:4, required:crates.map(cart => cart.id), ...props};
}

export function mineOne() {
  const levels = [
    floor('01 · BASE', [crate('base-ore',BASE_CRATE.x,BASE_CRATE.y,'B')], {collector:STATIONS.pool, charger:STATIONS.charger, extraChargers:baseChargers()}),
    floor('02 · GALERIA', [crate('gallery-ore',2,3,'S')], {
      collector:STATIONS.cargo, walls:[{x:3,y:5},{x:2,y:5}], wreck:{x:0,y:2,charge:12}
    }),
    floor('03 · PROFUNDEZAS', [crate('deep-ore',2,5,'G',['spike','ball','bar','spike'])], {
      collector:STATIONS.cargo, walls:[{x:3,y:3},{x:3,y:4},{x:3,y:5},{x:1,y:4},{x:2,y:2}], wreck:{x:0,y:6,charge:8}
    }),
  ];
  for (const [index, [label, rows, ...sockets]] of floorMaps.entries()) {
    const number = index + 4;
    const level = floor(`${String(number).padStart(2,'0')} · ${label}`, []);
    for (const [y, row] of rows.split('/').entries()) {
      for (const [x, cell] of Array.from(row).entries()) {
        const point = {x,y};
        if (cell === '#') level.walls.push(point);
        if (cell === '~') level.hazards.push(point);
        if (cell === 'C') level.collector = point;
        if (cell === '+') level.charger = point;
        if (cell === 'X') level.exit = point;
        if (ORES[cell]) {
          const id = `ore-${number}-${level.crates.length + 1}`;
          const shape = Array.from(sockets[level.crates.length], key => SOCKET_NAMES[key]);
          level.crates.push(crate(id,x,y,cell,shape));
          level.required.push(id);
        }
      }
    }
    levels.push(level);
  }
  for (const [index,level] of levels.entries()) {
    level.charger ??= {x:5,y:7};
    const reserved=[{x:4,y:9},{x:5,y:8},STATIONS.lift,STATIONS.down,STATIONS.up,...(DOCK_FLOORS.includes(index)?[dockPosition(index)]:[])];
    level.walls=level.walls.filter(p=>!reserved.some(q=>p.x===q.x&&p.y===q.y));
    level.hazards=level.hazards.filter(p=>!reserved.some(q=>p.x===q.x&&p.y===q.y));
    level.crates.forEach(cart=>{
      cart.empty=false;
      // The first nine levels teach pushing before revealing sockets at floor 10.
      cart.pushOnly=index<9||index%6===0;
    });
  }
  levels.forEach((level,index)=>{
    placeHatches(level,index);
    level.charger=CHARGER_LAYOUT[index]??undefined;
    level.stationLayoutVersion=2;
    level.charges=level.charger?chargeLimit(index):0;
    applyCampaignFeatures(level,index);
  });
  // The former exit is the familiar passage to the next sector.
  const oldExit=levels[39];
  oldExit.name='40 · ACESSO AO SETOR PROFUNDO';
  oldExit.down=oldExit.exit;
  delete oldExit.exit;
  for(let i=40;i<MINE_DEPTH;i++)levels.push(extensionFloor(i));
  return levels;
}

// A passagem fica depois da entrega.
const drillPassages = {
  43: {rows:[3], column:5},
  47: {rows:[2], column:2},
  49: {rows:[3,2], column:4},
};
// Ten additional rooms, with deliberately clear delivery lanes. The route
// design is independent of the existing forty maps.
function extensionFloor(index){
 const offset=index-40,mirror=offset%2===1;
 const x=n=>mirror?5-n:n;
 const y=offset%3+3;
 const collector={x:x(3),y};
 const ore=['B','S','G'][offset%3];
 const cart={...crate('ore-'+(index+1)+'-1',x(2),y,ore),pushOnly:true,empty:false};
 const level=floor(String(index+1).padStart(2,'0')+' · '+[
  'RAMAL PROFUNDO','GALERIA DE DESCARGA','DESVIO DE ENERGIA','PÁTIO DE MANOBRA','LINHA AUXILIAR',
  'CÂMARA DE EXTRAÇÃO','CORREDOR DE RESERVA','SUBNÍVEL','ÚLTIMA ESTAÇÃO','PORTA DA MINA 2'
 ][offset],[cart],{
  collector,up:{x:x(0),y:9},down:index===49?undefined:{x:x(5),y:1},
  exit:index===49?{x:x(5),y:1}:undefined,
  charger:offset%2===0||index===49?{x:x(0),y:8}:undefined,
  walls:[{x:x(4),y:y+1},{x:x(4),y:y+2},{x:x(1),y:1}],
  hazards:[{x:x(2),y:1},{x:x(3),y:8}],
  stationLayoutVersion:2
 });
 const passage=drillPassages[index+1];
 if(passage){
  level.fragile=passage.rows.map(y=>({x:passage.column,y}));
  for(const y of passage.rows){
   for(let x=0;x<COLS;x++)level.walls.push({x,y});
  }
 }
 level.charges=level.charger?chargeLimit(index):0;
 return level;
}

// Early workshops and campaign features.
function applyCampaignFeatures(level,index){
 const number=index+1;
 if(index===0)level.shop={...WORKSHOP};
 if(number===10){
  level.shop={...WORKSHOP_10};
  level.walls=level.walls.filter(p=>p.x!==level.shop.x||p.y!==level.shop.y);
 }
 if(number===10||number===12)placeMagneticPuzzle(level,number);
 if([14,18,23,27,32,36,38].includes(number)){
  level.dark=true;
  level.lit=false;
 }
 if(number===18){
  level.walls=level.walls.filter(p=>p.x!==2||p.y!==6);
  Object.assign(level.crates[0],{x:3,y:6});
 }
 if([23,26,27,28,29,30].includes(number)){
  const cargo={x:level.collector.x,y:level.collector.y+1};
  const approach={x:cargo.x,y:cargo.y+1};
  level.walls=level.walls.filter(p=>!([cargo,approach].some(q=>p.x===q.x&&p.y===q.y)));
  level.hazards=level.hazards.filter(p=>!([cargo,approach].some(q=>p.x===q.x&&p.y===q.y)));
  if(number===27)level.walls=level.walls.filter(p=>p.x!==4||p.y!==6);
  Object.assign(level.crates[0],cargo,{pushOnly:true});
 }
 if(number===32)level.walls=level.walls.filter(p=>p.x!==4||p.y!==7);
 if(number===33)level.walls=level.walls.filter(p=>p.x!==3||p.y!==8);
 if(number===36)level.walls=level.walls.filter(p=>p.x!==3||p.y!==6);
 if([32,33,34,35,36,37,38,39,40].includes(number)){
  const bays={32:{x:3,y:5},33:{x:3,y:7},34:{x:2,y:3},35:{x:3,y:4},
   36:{x:3,y:7},37:{x:3,y:5},38:{x:2,y:6},39:{x:2,y:4},40:{x:3,y:7}};
  const collector=level.collector=bays[number];
  const clearance=p=>Math.abs(p.x-collector.x)+Math.abs(p.y-collector.y)<=3
   ||p.x===level.up.x||p.x===level.down?.x||p.y===collector.y;
  level.walls=level.walls.filter(p=>!clearance(p));
  level.hazards=level.hazards.filter(p=>!clearance(p));
  const reserved=[level.up,level.down,level.charger,level.exit,level.wreck].filter(Boolean);
  const directions=[[1,0],[-1,0],[0,1],[0,-1]];
  const lanes=directions.map(([dx,dy])=>[1,2].map(distance=>({x:collector.x+dx*distance,y:collector.y+dy*distance})))
   .filter(lane=>lane.every(p=>p.x>=0&&p.x<COLS&&p.y>=0&&p.y<ROWS&&!reserved.some(q=>q.x===p.x&&q.y===p.y)));
  const first=lanes[0];
  const second=lanes.find(lane=>lane[0].x!==first?.[0].x&&lane[0].y!==first?.[0].y);
  if(second){
   const bay=lanes.flat();
   const inBay=p=>bay.some(q=>p.x===q.x&&p.y===q.y);
   level.walls=level.walls.filter(p=>!inBay(p));
   level.hazards=level.hazards.filter(p=>!inBay(p));
   level.crates.forEach((cart,position)=>Object.assign(cart,[first,second][position][0],{pushOnly:true}));
  }
 }
 if(number>=31){
  const {up}=level;
  const rocks=[...level.walls].sort((a,b)=>
   Math.abs(a.x-up.x)+Math.abs(a.y-up.y)-Math.abs(b.x-up.x)-Math.abs(b.y-up.y));
  level.fragile=rocks.slice(0,2).map(p=>({...p}));
 }
 if(number===11){
  const cart=level.crates[0];
  Object.assign(cart,{x:0,y:6,empty:true,sockets:['ball','ball','bar','ball']});
  level.looseOre=[{x:0,y:5,ore:cart.ore,deliveryId:cart.id}];
  return;
 }
 if(![4,7,13,16,20,25,31,37,40].includes(number))return;
 const crate=level.crates[0];
 // A separate bay teaches the box to pick up its own load before the delivery route.
 const candidates=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({
  box:{x:crate.x-dx,y:crate.y-dy}, approach:{x:crate.x-2*dx,y:crate.y-2*dy}
 }));
 const occupied=[level.up,level.down,level.exit,level.charger,level.collector,level.wreck,
  ...(DOCK_FLOORS.includes(index)?[dockPosition(index)]:[]),...level.crates,...level.walls,...level.hazards].filter(Boolean);
 const free=p=>p.x>=0&&p.x<COLS&&p.y>=0&&p.y<ROWS&&!occupied.some(q=>q.x===p.x&&q.y===p.y);
 const bay=candidates.find(({box,approach})=>free(box)&&free(approach));
 if(!bay)return;
 level.looseOre=[{x:crate.x,y:crate.y,ore:crate.ore,deliveryId:crate.id}];
 Object.assign(crate,bay.box,{empty:true});
}

export function mineTwoEntry() {
  const start = {x:2,y:3};
  return floor('MINA 2 · ENTRADA', [], {
    charger:start, walls:[{x:0,y:2},{x:5,y:2},{x:1,y:7},{x:2,y:7},{x:3,y:7},{x:4,y:7}],
  });
}

// Stable placement per map keeps revisits and saved games consistent.
export function placeHatches(level,index,variation=HATCH_VARIATIONS[index]??0){
 const occupied=[level.collector,level.charger,level.wreck,level.exit,...(index===0?[WORKSHOP]:[]),...level.crates,...(DOCK_FLOORS.includes(index)?[dockPosition(index)]:[])].filter(Boolean);
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const distance=new Map(),queue=[{...level.charger,d:0}];
 for(let i=0;i<queue.length;i++){
  const p=queue[i],key=p.x+','+p.y;
  if(distance.has(key))continue;
  distance.set(key,p.d);
  for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
   const q={x:p.x+dx,y:p.y+dy,d:p.d+1};
   if(q.x<0||q.x>=COLS||q.y<0||q.y>=ROWS||level.walls.some(w=>same(w,q))||level.crates.some(c=>same(c,q))||level.wreck&&same(level.wreck,q))continue;
   queue.push(q);
  }
 }
 let candidates=[...distance].map(([key,d])=>{const [x,y]=key.split(',').map(Number);return{x,y,d};}).filter(p=>!occupied.some(q=>same(p,q))&&!level.hazards.some(q=>same(p,q)));
 if(!candidates.length){
  candidates=Array.from({length:COLS*ROWS},(_,i)=>({x:i%COLS,y:Math.floor(i/COLS),d:99}))
   .filter(p=>!occupied.some(q=>same(p,q))&&!level.walls.some(q=>same(p,q))&&!level.hazards.some(q=>same(p,q)));
 }
 const pick=(list,salt)=>list.slice().sort((a,b)=>{
  const rank=p=>((p.x*92821+p.y*68917+(index+1)*salt)*16807)%2147483647;
  return rank(a)-rank(b);
 })[(index*7+salt+variation*3)%list.length];
 const near=candidates.filter(p=>p.d<=4);
 const up=index>0?pick(near.length?near:candidates,13):undefined;
 const far=candidates.filter(p=>!up||Math.abs(p.x-up.x)+Math.abs(p.y-up.y)>=5);
 const down=index===0?BASE_DOWN:index<39?pick(far.length?far:candidates.filter(p=>!up||!same(p,up)),29):undefined;
 level.up=up&&{x:up.x,y:up.y};
 // Keep floor 39's established exit when opening clearance beside its collector.
 level.down=index===38?{x:1,y:6}:down&&{x:down.x,y:down.y};
}

