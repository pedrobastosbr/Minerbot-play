// Drawing routines extracted verbatim from prototype/game.js (v100).
// Session control and time-to-command conversion remain outside this renderer.
import {batteryLevel,MAX_ENERGY,RESERVE_LEDS,CRATE_SOCKETS} from './runtime/battery.mjs';
import {linkedCrate,linkedGround,mineExitOpen,sameCell,canCharge,dockPosition,dockActive,workshopEntrance as legacyWorkshopEntrance,BASE_RESERVE_BERTHS} from './runtime/world.mjs';
import {TOOLS} from './runtime/equipment.mjs';
import {playSound,playChargeTick,reserveAlertPulse,updateSoundscape,unlockSound,releaseSound,soundMuted,toggleSound} from './v100-sound.mjs';
function workshopEntrance(s){
 const shop=s.floors[s.floor].shop;
 const delta=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[shop?.facing];
 return delta?{x:shop.x+delta[0],y:shop.y+delta[1]}:legacyWorkshopEntrance(s);
}
export const V100_TIMING=Object.freeze({unload:2050,portalDepart:1550,portalArrive:1350,portalOpen:900,settle:340});
export function describeV100Event(before,after,attempt){
 if(!before)return {kind:'initial',duration:0,deliveries:[]};
 const a=before.floors[before.floor],b=after.floors[after.floor];
 if(attempt?.command?.type==='restart'&&attempt.result?.ok)return {kind:'restart',duration:0,deliveries:[]};
 if(before.floor!==after.floor&&a.exitDestination?.kind==='phase'&&a.exitDestination.phaseId===after.phaseIds[after.floor])return {kind:'portal',duration:2900,origin:{...a.exit},deliveries:[]};
 if(before.floor!==after.floor)return {kind:'reset',duration:0,deliveries:[]};
 const paid=new Set(before.paid),newPaid=after.paid.filter(id=>!paid.has(id));
 const deliveries=b.crates.flatMap(c=>{const old=a.crates.find(x=>x.id===c.id);return old&&!old.empty&&c.empty&&newPaid.includes(old.deliveryId)&&sameCell(c,b.collector)?[{crate:{...c,empty:false,value:Math.max(0,after.credits-before.credits)},origin:{x:old.x,y:old.y},push:{dx:after.x-before.x,dy:after.y-before.y}}]:[];});
 const gained=before.moves-after.moves;
 return {kind:deliveries.length?'delivery':gained>0?'charge':after.completed&&!before.completed?'complete':after.over&&!before.over?'powerDown':'motion',deliveries,gained,activation:!mineExitOpen(before)&&mineExitOpen(after),duration:deliveries.length?2050:gained>0?650+gained*48:before.x!==after.x||before.y!==after.y||before.turns!==after.turns?340:0};
}
export function createV100Presenter(board,{asset,onBusy=()=>{},completionTitle=()=> 'Desafio concluído',component=null,componentOptions={}}={}){
 const document=board.ownerDocument,win=document.defaultView;
 const canvas=document.createElement('canvas');canvas.className='v100-canvas';canvas.setAttribute('aria-hidden','true');Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',zIndex:'10',pointerEvents:'none'});board.append(canvas);
 const ctx=canvas.getContext('2d'),batterySurface=document.createElement('canvas');batterySurface.width=batterySurface.height=1024;const batteryCtx=batterySurface.getContext('2d');
 let renderKey=null;let state=null,paintTime=0,lastTime=0,request=null,busyUntil=0,visual={x:0,y:0,turns:0},energyTransfer=null,transition=null,stationChargeUsedAt=-Infinity,hatchOpenedAt=-Infinity,disposed=false,paused=false;
 const performance={now:()=>paintTime};
 let tile=1,width=6,height=11,cellWidth=1,cellHeight=1,sceneDpr=1,landscape=false,stationReady=false,crateReady=false,batteryReady=false,batteryArtKey=null,dimBatteryArt,dimCenterArt,chargingLensOff=null;
 const tracks={angle:0,heading:0,roll:0,x:0,y:0},crateVisuals=new Map(),deliveries=[],pickups=new Map();
 const boardX=x=>x*cellWidth+(cellWidth-tile)/2,boardY=y=>y*cellHeight+(cellHeight-tile)/2;
 const phonePortrait=()=>board.clientWidth<400;
 const trackSurface=document.createElement('canvas');let trackArtKey='';
 const lampGlassStates=new WeakMap(),portalLabelArt=new Map(),crackedToolArt=new Map();
 const ledAngles=[0,16,33,50,67,84,101,118,134,151,167,181,195,210,226,242,259,276,293,311,329,345,360];
 const chargingLens={x:.5,y:.481,radius:.046};
 const UNLOAD={climbEnd:420,openStart:650,openEnd:950,dropStart:920,dropEnd:1320,closeStart:1390,closeEnd:1680,settleStart:1720,end:2050};
 const originalRobotTools=['bar','ball','spike'],robotToolCutouts=[[558,244,122,115],[258,520,166,130],[0,241,124,118]];
 const oreFilters={B:'grayscale(1) sepia(1) saturate(2.7) hue-rotate(-24deg) brightness(.90)',S:'grayscale(.82) brightness(1.28)',G:'grayscale(1) sepia(1) saturate(3.4) hue-rotate(8deg) brightness(1.23)'};
 const pileColors={B:['#463026','#81543a','#be8256','#dfaa78'],S:['#44494b','#767f82','#adb7b8','#dae0dc'],G:['#554020','#956e32','#cc9e45','#edd17a']};
 let contactDust=null;const ready=true,chargeTransferUntil=0,dockActivationFloor=-1,dockActivatedAt=-Infinity,liftTimer=null;
 // A Studio thumbnail renders just one component. Avoid allocating full-size
 // battery and lamp surfaces for every cell in the dashboard.
 function load(name,ready=()=>{}){
  const img=new win.Image();
  if(component){
   if(name==='battery.png'||name==='mine-floor-v2.png'||name==='base-warehouse-v2.png')return img;
   if(name==='stations-v2.png'&&!['entry','exit'].includes(component))return img;
   if(name==='charging-ramp-v5.png'&&component!=='charger')return img;
  }
  img.onload=()=>{if(!disposed){ready(img);schedule();}};
  img.src=asset(name);
  return img;
 }
 const hazardImage=load('electric-conduit-v1.png'),wreckImage=load('minerbot-wreck-v1.png'),workshopImage=load('workshop-garage-v2.png'),networkDockImage=load('network-dock-v1.png');
 const floorImage=load('mine-floor-v2.png'),baseFloorImage=load('base-warehouse-v2.png'),image=load('robot-spritesheet.png'),stationImage=load('stations-v1.png',()=>{stationReady=true;}),lampStationImage=load('stations-v2.png',makeLampGlass),crateImage=load('ore-crate-v2.png',()=>{crateReady=true;}),rockImage=load(component==='fragile'?'fragile-rock-v1.png':component==='wall'&&componentOptions.mossy?'moss-rock.png':'deep-rock-v1.png'),rampImage=load('charging-ramp-v5.png',img=>{makeLampGlass(img);chargingLensOff=makeChargingLensOff();}),batteryImage=load('battery.png',()=>{dimBatteryArt=createDimBatteryArt(.30,.35);dimCenterArt=createDimBatteryArt(.18,.45);batteryReady=true;});
 const current=s=>s.floors[s.floor];
function createDimBatteryArt(brightness, saturation) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1024;
  const art = surface.getContext('2d');
  art.drawImage(batteryImage, 0, 0, 1024, 1024);
  const pixels = art.getImageData(0, 0, 1024, 1024);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = .213 * data[i] + .715 * data[i+1] + .072 * data[i+2];
    for (let channel = 0; channel < 3; channel++) {
      data[i+channel] = brightness * (gray + saturation * (data[i+channel] - gray));
    }
  }
  art.putImageData(pixels, 0, 0);
  return surface;
}

function darkenLed(index, inner, outer) {
  const start = (ledAngles[index] - 90) * Math.PI / 180;
  const end = (ledAngles[index + 1] - 90) * Math.PI / 180;
  batteryCtx.beginPath();
  batteryCtx.arc(512, 512, outer, start, end);
  batteryCtx.arc(512, 512, inner, end, start, true);
  batteryCtx.closePath();
  batteryCtx.save();
  batteryCtx.clip();
  batteryCtx.drawImage(dimBatteryArt,0,0);
  batteryCtx.restore();
}

function drawReserveLeds(off) {
  const segment = 2 * Math.PI / RESERVE_LEDS;
  const glow = batteryCtx.createRadialGradient(512,512,121,512,512,188);
  glow.addColorStop(0,'#7f2118');
  glow.addColorStop(.49,'#ef3e24');
  glow.addColorStop(.68,'#ff8a53');
  glow.addColorStop(1,'#91271b');
  batteryCtx.fillStyle=glow;
  for(let index=off;index<RESERVE_LEDS;index++){
    const start=index*segment-Math.PI/2+.044;
    const end=start+segment-.088;
    batteryCtx.beginPath();
    batteryCtx.arc(512,512,185,start,end);
    batteryCtx.arc(512,512,125,end,start,true);
    batteryCtx.closePath();
    batteryCtx.fill();
  }
}

function drawStationStones(ground, station, stones) {
  for (const [dx, dy, size] of stones) {
    const x = boardX(station.x) + dx * tile;
    const y = boardY(station.y) + dy * tile;
    const radius = size * tile;
    const stone = ground.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
    stone.addColorStop(0, '#81715f');
    stone.addColorStop(.45, '#65584b');
    stone.addColorStop(1, '#40362e');
    ground.fillStyle = stone;
    ground.beginPath();
    ground.moveTo(x - radius, y + radius * .25);
    ground.lineTo(x - radius * .58, y - radius * .65);
    ground.lineTo(x + radius * .27, y - radius * .83);
    ground.lineTo(x + radius, y - radius * .2);
    ground.lineTo(x + radius * .59, y + radius * .66);
    ground.lineTo(x - radius * .38, y + radius * .72);
    ground.closePath();
    ground.fill();
  }
}

function drawReservePulse(pulse){
  if(pulse===null||state.over)return;
  const centerY=-tile*.017,radius=tile*.064;
  ctx.save();
  const halo=ctx.createRadialGradient(0,centerY,0,0,centerY,radius*2.3);
  halo.addColorStop(0,`rgba(255,48,28,${pulse*.65})`);
  halo.addColorStop(1,'rgba(255,24,12,0)');
  ctx.fillStyle=halo;ctx.fillRect(-radius*2.3,centerY-radius*2.3,radius*4.6,radius*4.6);
  ctx.beginPath();ctx.arc(0,centerY,radius,0,Math.PI*2);ctx.clip();
  ctx.globalAlpha=pulse;
  ctx.drawImage(batteryImage,393,393,238,238,-radius,centerY-radius,radius*2,radius*2);
  ctx.restore();
}

function drawRobotShadow() {
  const x = boardX(visual.x) + .52 * tile;
  const y = boardY(visual.y) + .54 * tile;
  const reach = .49 * tile;
  const shadow = ctx.createRadialGradient(x, y, reach * .25, x, y, reach);
  shadow.addColorStop(0, '#130e0b60');
  shadow.addColorStop(.7, '#130e0b34');
  shadow.addColorStop(1, '#130e0b00');
  ctx.fillStyle = shadow;
  ctx.fillRect(x - reach, y - reach, 2 * reach, 2 * reach);
}

function updateRobotTracks(robotTransit,dt){
  const x=robotTransit?.x??visual.x,y=robotTransit?.y??visual.y;
  const distance=Math.hypot(x-tracks.x,y-tracks.y);
  // Animate tread links from real visible travel, never from the idle clock.
  if(!state.over&&distance>.0005&&distance<1.5)tracks.roll=(tracks.roll+distance)%.072;
  tracks.x=x;tracks.y=y;
  if(!state.over){
    const turn=Math.atan2(Math.sin(tracks.heading-tracks.angle),Math.cos(tracks.heading-tracks.angle));
    tracks.angle+=turn*(1-Math.exp(-20*dt));
  }
}

function drawRobotTracks(){
  ctx.save();ctx.rotate(tracks.angle);
  if(phonePortrait()){
    // Rasterize the tread detail only when it actually changes, not for every ambient frame.
    const pixels=Math.max(1,Math.ceil(tile*1.2*sceneDpr));
    const key=[pixels,tracks.roll,state.over].join(':');
    if(trackArtKey!==key){
      trackArtKey=key;
      if(trackSurface.width!==pixels||trackSurface.height!==pixels)trackSurface.width=trackSurface.height=pixels;
      const paint=trackSurface.getContext('2d');
      paint.setTransform(1,0,0,1,0,0);paint.clearRect(0,0,pixels,pixels);
      paint.setTransform(pixels/1.2,0,0,pixels/1.2,pixels/2,pixels/2);
      paintRobotTracks(paint);
    }
    ctx.drawImage(trackSurface,-tile*.6,-tile*.6,tile*1.2,tile*1.2);
  }else{
    ctx.scale(tile,tile);paintRobotTracks(ctx);
  }
  ctx.restore();
}

function paintRobotTracks(ctx,roll=tracks.roll){
  ctx.save();
  if(state.over)ctx.filter='brightness(.65) saturate(.45)';
  // An independent lower chassis lets the tool turret retain its puzzle orientation.
  ctx.fillStyle='#252b28';ctx.beginPath();ctx.roundRect(-.30,-.24,.60,.48,.08);ctx.fill();
  for(const side of [-1,1]){
    const left=side*.33-.08,top=-.35,beltWidth=.16,beltLength=.70;
    ctx.save();
    ctx.shadowColor='#080b0bcc';ctx.shadowBlur=tile*.025;ctx.shadowOffsetY=tile*.015;
    ctx.fillStyle='#171d1d';ctx.strokeStyle='#101516';ctx.lineWidth=.016;
    ctx.beginPath();ctx.roundRect(left,top,beltWidth,beltLength,.075);ctx.fill();ctx.stroke();
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.beginPath();ctx.roundRect(left+.012,top+.012,beltWidth-.024,beltLength-.024,.065);ctx.clip();
    const rubber=ctx.createLinearGradient(left,0,left+beltWidth,0);
    rubber.addColorStop(0,'#665f50');rubber.addColorStop(.13,'#373b36');
    rubber.addColorStop(.50,'#1b2425');rubber.addColorStop(.84,'#4b4d42');rubber.addColorStop(1,'#80715a');
    ctx.fillStyle=rubber;ctx.fillRect(left,top,beltWidth,beltLength);
    for(let i=-2;i<15;i++){
      const y=top+i*.072+roll;
      const metal=ctx.createLinearGradient(0,y,0,y+.057);
      metal.addColorStop(0,'#a39a7b');metal.addColorStop(.16,'#6b6b5b');
      metal.addColorStop(.48,'#424a45');metal.addColorStop(1,'#242d2a');
      ctx.fillStyle=metal;ctx.fillRect(left+.018,y,beltWidth-.036,.057);
      // Raised crosswise grousers, dark joints and small hinge pins.
      ctx.fillStyle='#99917a';ctx.fillRect(left+.025,y+.012,beltWidth-.05,.009);
      ctx.fillStyle='#111b1b';ctx.fillRect(left+.017,y+.055,beltWidth-.034,.012);
      for(const pinX of [left+.029,left+beltWidth-.029]){
        ctx.fillStyle='#c0aa7a';ctx.beginPath();ctx.arc(pinX,y+.032,.008,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#2b302c';ctx.fillRect(pinX-.004,y+.028,.008,.003);
      }
      ctx.fillStyle=i%2?'#b69b6440':'#d1b47530';
      ctx.fillRect(left+.049+(i%3)*.019,y+.025,.036,.005);
    }
    // Narrow continuous side chains stay readable outside the yellow body.
    ctx.strokeStyle='#9d8a64';ctx.lineWidth=.010;
    for(const rail of [left+.009,left+beltWidth-.009]){
      ctx.beginPath();ctx.moveTo(rail,top+.06);ctx.lineTo(rail,top+beltLength-.06);ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawStation(point, index, color) {
  const x = boardX(point.x);
  const y = boardY(point.y);
  if (stationReady) {
    const atlas=index!==1&&lampStationImage.naturalWidth?lampStationImage:stationImage;
    const sw=atlas.width/3;
    ctx.drawImage(atlas, index * sw, 0, sw, atlas.height, x + tile * .025, y + tile * .025, tile * .95, tile * .95);
  } else {
    ctx.fillStyle = '#262e2b';
    ctx.fillRect(x + tile * .08, y + tile * .08, tile * .84, tile * .84);
    ctx.strokeStyle = color;
    ctx.strokeRect(x + tile * .1, y + tile * .1, tile * .8, tile * .8);
  }
}

function liftEase(elapsed, start, duration) {
  const progress = Math.max(0, Math.min(1, (elapsed - start) / duration));
  return progress * progress * (3 - 2 * progress);
}

function makeLampGlass(source) {
  const surface=document.createElement('canvas');
  surface.width=source.naturalWidth;surface.height=source.naturalHeight;
  const paint=surface.getContext('2d',{willReadFrequently:true});
  paint.drawImage(source,0,0);
  const pixels=paint.getImageData(0,0,surface.width,surface.height);
  const data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2];
    if(g<=r*1.08||g<=b*1.3||g-r<=12){data[i+3]=0;continue;}
    const gray=18+(.2126*r+.7152*g+.0722*b)*.16;
    data[i]=gray*.96;data[i+1]=gray;data[i+2]=gray*.98;
  }
  paint.putImageData(pixels,0,0);
  lampGlassStates.set(source,surface);
}

function drawLampState(point,corner,intensity,source=lampStationImage) {
  if(intensity>=.999)return;
  const x=boardX(point.x),y=boardY(point.y);
  const ramp=source===rampImage;
  const material=lampGlassStates.get(source);
  if(!material)return;
  const [column,row]=[[0,0],[1,0],[1,1],[0,1]][corner];
  const sw=ramp?source.naturalWidth:source.naturalWidth/3;
  const sh=source.naturalHeight;
  const inset=ramp?0:.025;
  const scale=ramp?1:.95;
  ctx.save();
  ctx.globalAlpha=1-Math.max(0,intensity);
  ctx.drawImage(material,(ramp?0:2*sw)+column*sw/2,row*sh/2,sw/2,sh/2,
    x+tile*(inset+column*scale/2),y+tile*(inset+row*scale/2),tile*scale/2,tile*scale/2);
  ctx.restore();
}

function makeChargingLensOff() {
  const {x,y,radius}=chargingLens;
  const sourceSize=rampImage.naturalWidth;
  const diameter=radius*2*sourceSize;
  const surface=document.createElement('canvas');
  surface.width=surface.height=Math.ceil(diameter);
  const paint=surface.getContext('2d');
  const center=surface.width/2;
  paint.beginPath();
  paint.arc(center,center,center,0,Math.PI*2);
  paint.clip();
  paint.filter='brightness(.23) saturate(.55)';
  paint.drawImage(rampImage,(x-radius)*sourceSize,(y-radius)*sourceSize,diameter,diameter,0,0,surface.width,surface.height);
  return surface;
}

function drawChargingPlatform(point,charges,time,reserve=false,usedAt=stationChargeUsedAt) {
  if(!rampImage.naturalWidth)return;
  const x=boardX(point.x),y=boardY(point.y);
  ctx.save();
  if(reserve)ctx.filter='brightness(.70) saturate(.58)';
  ctx.drawImage(rampImage,x,y,tile,tile);
  ctx.restore();
  for(let index=0;index<4;index++){
    let lit=index<charges?1:0;
    if(!reserve&&index===charges)lit=1-liftEase(time-usedAt,0,700);
    drawLampState(point,index,lit,rampImage);
  }
  if(!chargingLensOff)return;
  const lens=chargingLens;
  const diameter=2*lens.radius*tile;
  const dimAmount=charges>0?.35*(1-Math.cos(time*Math.PI*2/1800)):1;
  ctx.save();
  ctx.globalAlpha=dimAmount;
  ctx.drawImage(chargingLensOff,x+(lens.x-lens.radius)*tile,y+(lens.y-lens.radius)*tile,diameter,diameter);
  ctx.restore();
}

function drawPortalLabel(point,destination){
  // Each mine has its own numbering; never wrap a destination into three digits.
  const isExit=destination==='EXIT';
  if(!isExit&&(!Number.isInteger(destination)||destination<1||destination>99))return;
  const label=isExit?destination:String(destination).padStart(2,'0');
  if(!portalLabelArt.has(label)){
    const surface=document.createElement('canvas');
    surface.width=surface.height=128;
    const ink=surface.getContext('2d');
    ink.font='900 82px Impact, "Arial Narrow", sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';
    ink.strokeStyle='#171b1b';ink.lineWidth=7;ink.lineJoin='round';
    ink.strokeText(label,64,65,110);
    ink.fillStyle='#e7d9b4';ink.fillText(label,64,65,110);
    ink.globalCompositeOperation='destination-out';
    ink.fillRect(8,49,112,3);ink.fillRect(8,79,112,2);
    let seed=(isExit?100:destination)*193;
    for(let i=0;i<100;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=seed%128;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const y=seed%128;
      ink.globalAlpha=.25+(i%4)*.15;
      ink.fillRect(x,y,1+(i%3),1+(i%2));
    }
    portalLabelArt.set(label,surface);
  }
  ctx.save();
  ctx.translate(boardX(point.x)+tile*.5,boardY(point.y)+tile*.48);
  if(landscape)ctx.rotate(-Math.PI/2);
  const size=tile*(isExit?.29:.235);
  ctx.drawImage(portalLabelArt.get(label),-size/2,-size/2,size,size);
  ctx.restore();
}

function drawHatch(point,up,opening,destination=up?state.floor:state.floor+2) {
  const x=boardX(point.x),y=boardY(point.y);
  ctx.save();
  ctx.translate(x+tile*.5,y+tile*.5);ctx.scale(1.08,1.08);
  ctx.translate(-x-tile*.5,-y-tile*.5);
  drawStation(point,2,up?'#94c4b0':'#d8b464');
  for(let corner=0;corner<4;corner++)drawLampState(point,corner,opening);
  // Keep the industrial base, with the original rotating blue field above it.
  if(opening>0){
    const time=performance.now(),pulse=.7+.3*Math.sin(time/600),active=opening*pulse;
    ctx.translate(x+tile*.5,y+tile*.5);ctx.scale(tile*.8,tile*.8);
    ctx.globalCompositeOperation='lighter';
    const glow=ctx.createRadialGradient(0,0,.02,0,0,.37);
    glow.addColorStop(0,`rgba(161,247,255,${active*.48})`);
    glow.addColorStop(.65,`rgba(37,160,205,${active*.33})`);
    glow.addColorStop(1,'rgba(26,125,184,0)');
    ctx.fillStyle=glow;ctx.fillRect(-.38,-.38,.76,.76);
    ctx.shadowColor='#69e9ff';ctx.shadowBlur=tile*active*.12;
    for(const radius of [.24,.34]){
      ctx.strokeStyle=`rgba(121,232,255,${opening*(.2+pulse*.7)})`;
      ctx.lineWidth=radius===.34?.025:.012;
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
    }
    ctx.strokeStyle=`rgba(205,253,255,${active})`;ctx.lineWidth=.018;
    for(let i=0;i<3;i++){
      const angle=time/1400*(up?-1:1)+i*Math.PI*2/3;
      ctx.beginPath();ctx.arc(0,0,.29,angle,angle+.52);ctx.stroke();
    }
  }
  ctx.restore();
  drawPortalLabel(point,destination);
}

function transportNoise(index) {
  const n=Math.sin(index*127.1+311.7)*43758.5453;
  return n-Math.floor(n);
}

function clipTransportBody(dissolve) {
  // Plan-view fragments dissolve from the outline inward; arrival reverses the mask.
  ctx.beginPath();
  const count=28, size=tile/count;
  for(let row=0;row<count;row++)for(let col=0;col<count;col++){
    const radius=Math.min(1,Math.hypot((col+.5-count/2)/(count/2),(row+.5-count/2)/(count/2)));
    const threshold=.12+.7*(1-radius)+.18*transportNoise(row*count+col);
    if(dissolve<threshold)ctx.rect(-tile*.5+col*size,-tile*.5+row*size,size+.3,size+.3);
  }
  ctx.clip();
}

function drawTransportEnergy(transit,time,foreground=false) {
  if(transit?.dissolve===undefined)return;
  const {dissolve,beam,departing}=transit;
  const x=boardX(transit.x)+tile*.5,y=boardY(transit.y)+tile*.5;
  ctx.save();ctx.translate(x,y);ctx.scale(tile,tile);
  ctx.globalCompositeOperation='lighter';
  if(!foreground){
    const glow=ctx.createRadialGradient(0,0,0,0,0,.85);
    glow.addColorStop(0,`rgba(115,225,255,${beam*.32})`);
    glow.addColorStop(1,'rgba(33,143,255,0)');ctx.fillStyle=glow;ctx.fillRect(-.85,-.85,1.7,1.7);
    // All energy stays in the horizontal floor plane, viewed directly from above.
    ctx.lineWidth=.012;
    for(let i=0;i<3;i++){
      const phase=(time/1300+i/3)%1;
      const radius=departing?.52-phase*.42:.10+phase*.42;
      ctx.strokeStyle=`rgba(147,237,255,${beam*Math.sin(phase*Math.PI)*.5})`;
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
    }
  }else{
    const intensity=Math.sin(Math.PI*dissolve);
    const scanRadius=Math.max(.035,.5*(1-dissolve));
    ctx.shadowColor='#9cf5ff';ctx.shadowBlur=tile*.13;
    ctx.strokeStyle=`rgba(211,253,255,${intensity*.9})`;ctx.lineWidth=.022;
    ctx.beginPath();ctx.arc(0,0,scanRadius,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<115;i++){
      const seed=transportNoise(i+17), phase=(time/1100+seed)%1;
      const radius=(departing?1-phase:phase)*(.20+transportNoise(i+180)*.30);
      const angle=seed*Math.PI*2+(departing?1:-1)*phase*1.8;
      const px=Math.cos(angle)*radius,py=Math.sin(angle)*radius;
      const alpha=beam*Math.sin(phase*Math.PI)*(.3+.7*dissolve);
      ctx.fillStyle=`rgba(${i%4===0?'255,226,167':'160,241,255'},${alpha})`;
      const size=.007+transportNoise(i+360)*.013;
      ctx.beginPath();ctx.arc(px,py,size,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle=`rgba(166,244,255,${beam*.65})`;ctx.lineWidth=.02;
    ctx.beginPath();ctx.arc(0,0,.43,0,Math.PI*2);ctx.stroke();
    const core=ctx.createRadialGradient(0,0,0,0,0,.12);
    core.addColorStop(0,`rgba(221,253,255,${beam*dissolve*.9})`);
    core.addColorStop(1,'rgba(96,222,255,0)');
    ctx.fillStyle=core;ctx.fillRect(-.12,-.12,.24,.24);
  }
  ctx.restore();
}

function drawOre(crate) {
  if (!crateImage.naturalWidth) return;
  ctx.save();ctx.beginPath();ctx.roundRect(-.277,-.277,.554,.554,.06);ctx.clip();
  ctx.filter=oreFilters[crate.ore] || 'none';
  ctx.drawImage(crateImage,-.49,-.49,.98,.98);
  ctx.restore();
}

function drawOrePile(deposit, scale = 1, opacity = 1) {
  const [shadow,base,face,glint]=pileColors[deposit.ore]??pileColors.S;
  const seed=deposit.x*419+deposit.y*179+state.floor*613;
  ctx.save();
  ctx.translate(boardX(deposit.x)+tile*.5,boardY(deposit.y)+tile*.5);
  ctx.scale(tile,tile);
  ctx.beginPath();ctx.rect(-.5,-.5,1,1);ctx.clip();
  ctx.scale(scale,scale);
  ctx.globalAlpha=opacity;

  const dust=ctx.createRadialGradient(-.05,.025,.06,-.035,.04,.49);
  dust.addColorStop(0,shadow+'cc');
  dust.addColorStop(.58,base+'55');
  dust.addColorStop(1,base+'00');
  ctx.fillStyle=dust;ctx.fillRect(-.5,-.5,1,1);
  for(let i=0;i<86;i++){
    const n=seed+i*17;
    const angle=transportNoise(n)*Math.PI*2;
    const radius=.16+transportNoise(n+1)*.33;
    const x=Math.cos(angle)*radius;
    const y=Math.sin(angle)*radius*.88;
    const grain=.004+transportNoise(n+2)*.012;
    ctx.fillStyle=i%4===0?glint+'65':base+'95';
    ctx.beginPath();ctx.ellipse(x,y,grain,grain*.6,angle,0,Math.PI*2);ctx.fill();
  }
  // Layer a wide, uneven skirt of fragments under the larger central chunks.
  for(let i=0;i<40;i++){
    const n=seed+i*23+301;
    const angle=i*2.39996;
    const radius=.43*Math.sqrt(1-i/40);
    const x=Math.cos(angle)*radius-.027;
    const y=Math.sin(angle)*radius*.8+.025+Math.sin(angle*2)*.045;
    const size=(.021+transportNoise(n)*.05)*(1+i/36);
    ctx.save();ctx.translate(x,y);ctx.rotate(transportNoise(n+1)*Math.PI*2);
    ctx.fillStyle=shadow;
    ctx.beginPath();ctx.ellipse(.19*size,.23*size,1.05*size,.72*size,0,0,Math.PI*2);ctx.fill();
    ctx.scale(size,size);
    ctx.beginPath();ctx.moveTo(-.92,-.13);ctx.lineTo(-.43,-.77);ctx.lineTo(.49,-.61);
    ctx.lineTo(.94,.12);ctx.lineTo(.26,.68);ctx.lineTo(-.67,.45);ctx.closePath();
    ctx.fillStyle=base;ctx.fill();
    ctx.beginPath();ctx.moveTo(-.92,-.13);ctx.lineTo(-.43,-.77);ctx.lineTo(.49,-.61);
    ctx.lineTo(.21,.07);ctx.lineTo(-.3,.22);ctx.closePath();
    ctx.fillStyle=i%5===0?glint:face;ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCrate(crate, crateVisual, scale = 1, doors = null, drop = 0) {
  const cx = boardX(crateVisual.x) + .5 * tile;
  const cy = boardY(crateVisual.y) + .5 * tile;
  ctx.save();ctx.translate(cx, cy);ctx.scale(tile * scale, tile * scale);
  ctx.fillStyle = '#252321';
  for (const side of [-1,1]) {
    for (const axle of [-.26,.26]) ctx.fillRect(side * .43 - .053, axle - .075, .106, .15);
  }
  if (crateReady) {
    ctx.drawImage(crateImage,-.49,-.49,.98,.98);
    const tray=ctx.createLinearGradient(-.27,-.27,.27,.27);
    tray.addColorStop(0,'#484941');tray.addColorStop(.3,'#252b29');tray.addColorStop(1,'#535146');
    ctx.fillStyle=tray;
    ctx.beginPath();ctx.roundRect(-.277,-.277,.554,.554,.06);ctx.fill();
    ctx.strokeStyle='#65635a';ctx.lineWidth=.014;
    ctx.strokeRect(-.235,-.235,.47,.47);
    ctx.strokeStyle='#7c78613d';ctx.lineWidth=.01;
    for(const rib of [-.16,0,.16]){
      ctx.beginPath();ctx.moveTo(-.22,rib);ctx.lineTo(.22,rib);ctx.stroke();
    }
    if (doors !== null) drawCartDoors(doors);
    if (!crate.empty && drop < 1) {
      ctx.save();
      const oreScale=(1-(doors??0)*.18)*(1-drop*.85);
      ctx.scale(oreScale,oreScale);
      ctx.globalAlpha=1-drop;
      drawOre(crate);
      ctx.restore();
    }

  } else {
  const metal = ctx.createLinearGradient(-.4, -.4, .4, .4);
  metal.addColorStop(0, '#a59371');metal.addColorStop(.45, '#615c4c');metal.addColorStop(1, '#373e38');
  ctx.fillStyle = metal;ctx.beginPath();ctx.roundRect(-.39, -.39, .78, .78, .07);ctx.fill();
  ctx.strokeStyle = '#b6a47a';ctx.lineWidth = .022;ctx.stroke();
  ctx.fillStyle = '#252b28';ctx.beginPath();ctx.roundRect(-.30, -.30, .60, .60, .025);ctx.fill();
  // Angular ore chunks, kept distinct from the mechanical casing.
  const chunks = [
    {p:[[-.24,-.15],[-.12,-.26],[.04,-.20],[.01,-.02],[-.13,.03]],c:'#79909a'},
    {p:[[.03,-.22],[.20,-.18],[.27,-.04],[.11,.07],[-.01,-.03]],c:'#a4afb0'},
    {p:[[-.22,.04],[-.06,-.02],[.07,.14],[-.03,.25],[-.23,.19]],c:'#596d76'},
    {p:[[.12,.03],[.27,.07],[.22,.23],[.02,.24],[.03,.11]],c:'#859a9c'},
  ];
  for (const {p,c} of (crate.empty ? [] : chunks)) {
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(...p[0]);for (const v of p.slice(1))ctx.lineTo(...v);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c3c9b855';ctx.lineWidth=.012;ctx.stroke();
  }
  ctx.strokeStyle='#cec09a';ctx.lineWidth=.025;
  for (const x of [-.32,.32]) for (const y of [-.32,.32]) {
    ctx.fillStyle='#30372f';ctx.beginPath();ctx.arc(x,y,.025,0,Math.PI*2);ctx.fill();
  }
  }
  const sockets = crate.sockets || CRATE_SOCKETS;
  for (let side=0;side<4;side++) {
    ctx.save();ctx.rotate(side*Math.PI/2);ctx.translate(0,-.36);
    const plate=ctx.createLinearGradient(-.12,-.08,.12,.08);
    plate.addColorStop(0,'#8d8876');plate.addColorStop(.3,'#55574b');plate.addColorStop(1,'#303a33');
    ctx.fillStyle=plate;ctx.strokeStyle='#252b26';ctx.lineWidth=.012;
    ctx.beginPath();ctx.roundRect(-.12,-.073,.24,.146,.022);ctx.fill();ctx.stroke();
    ctx.fillStyle='#c1b18a';
    for(const bolt of [-.094,.094]){
      ctx.beginPath();ctx.arc(bolt,0,.009,0,Math.PI*2);ctx.fill();
    }
    const socket=crate.pushOnly?null:sockets[side];
    if(!socket){
      const locked=Boolean(crate.bonds?.[side]);
      const active=crate.magnets?.includes(side);
      ctx.fillStyle='#292d28';
      ctx.beginPath();ctx.arc(0,-.052,.031,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=locked?'#ff4c41':active?'#9aff71':'#525952';
      if(locked||active){ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=tile*.055;}
      ctx.beginPath();ctx.arc(0,-.052,.019,0,Math.PI*2);ctx.fill();
      ctx.restore();
      continue;
    }
    ctx.fillStyle='#151f1b';ctx.strokeStyle='#9b947c';ctx.lineWidth=.012;
    ctx.beginPath();
    if(socket==='ball')ctx.arc(0,0,.047,0,Math.PI*2);
    else if(socket==='spike'){ctx.moveTo(0,-.054);ctx.lineTo(.055,.042);ctx.lineTo(-.055,.042);ctx.closePath();}
    else ctx.roundRect(-.045,-.045,.09,.09,.009);
    ctx.fill();ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

function drawCartDoors(opening) {
  ctx.fillStyle = '#0d1110';
  ctx.fillRect(-.265,-.265,.53,.53);
  const panelWidth=.265*(1-opening);
  for (const side of [-1,1]) {
    const x=side<0?-.265:.265-panelWidth;
    const steel=ctx.createLinearGradient(x,-.25,x+panelWidth,.25);
    steel.addColorStop(0,'#777366');steel.addColorStop(.4,'#353e38');steel.addColorStop(1,'#535649');
    ctx.fillStyle=steel;ctx.fillRect(x,-.265,panelWidth,.53);
    ctx.strokeStyle='#a79976';ctx.lineWidth=.012;
    ctx.strokeRect(x,-.265,panelWidth,.53);
  }
}

function deliveryPose({crate,origin,push,started},time) {
    const elapsed=Math.max(0,time-started);
    const approach=Math.min(1,(1-Math.exp(-elapsed/44))/(1-Math.exp(-UNLOAD.climbEnd/44)));
    const height=liftEase(elapsed,90,UNLOAD.climbEnd-90)
      *(1-liftEase(elapsed,UNLOAD.settleStart,UNLOAD.end-UNLOAD.settleStart));
    const x=origin.x+(crate.x-origin.x)*approach;
    const y=origin.y+(crate.y-origin.y)*approach;
    const offset=push?.dy===1?.035:.12;
    return {x,groundY:y,y:y-offset*height,height};
}

function drawDeliveries(time) {
  for (let i = deliveries.length - 1; i >= 0; i--) {
    const delivery=deliveries[i];
    const {crate, started} = delivery;
    const elapsed = time - started;
    if (elapsed >= UNLOAD.end) {
      deliveries.splice(i, 1);
      continue;
    }
    const soundStage=elapsed>=UNLOAD.closeStart?3:elapsed>=UNLOAD.dropStart?2:elapsed>=UNLOAD.openStart?1:0;
    if(soundStage>delivery.soundStage){
      delivery.soundStage=soundStage;
      playSound(['cargo','cargoOpen','cargoDrop','cargoClose'][soundStage]);
    }
    const {x,groundY,y,height}=deliveryPose(delivery,time);
    const doors=liftEase(elapsed,UNLOAD.openStart,UNLOAD.openEnd-UNLOAD.openStart)
      *(1-liftEase(elapsed,UNLOAD.closeStart,UNLOAD.closeEnd-UNLOAD.closeStart));
    const drop=liftEase(elapsed,UNLOAD.dropStart,UNLOAD.dropEnd-UNLOAD.dropStart);
    if(height>0){
      ctx.save();
      ctx.translate(boardX(x)+tile*(.51+.06*height),boardY(groundY)+tile*(.54+.06*height));
      ctx.scale(tile,tile*.84);
      const reach=.46+.08*height;
      const shadow=ctx.createRadialGradient(0,0,reach*.2,0,0,reach);
      shadow.addColorStop(0,'#130e0b85');
      shadow.addColorStop(.56,'#130e0b3b');
      shadow.addColorStop(1,'#130e0b00');
      ctx.globalAlpha=height;
      ctx.fillStyle=shadow;
      ctx.fillRect(-reach,-reach,2*reach,2*reach);
      ctx.restore();
    }
    drawCrate({...crate,empty:drop===1},{x,y},1+.04*height,
      elapsed>=UNLOAD.openStart&&elapsed<=UNLOAD.closeEnd?doors:null,drop);

    if (elapsed > UNLOAD.dropEnd) {
      const rise = liftEase(elapsed,UNLOAD.dropEnd,UNLOAD.end-UNLOAD.dropEnd);
      ctx.save();
      ctx.globalAlpha = (1 - rise) * Math.min(1, (elapsed - UNLOAD.dropEnd) / 140);
      ctx.fillStyle = '#ffe18c';
      ctx.strokeStyle = '#251a0d';
      ctx.lineWidth = 2;
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.max(11,tile * .22)}px ui-monospace,monospace`;
      const label = `+${crate.value} CR`;
      const x = boardX(crate.x) + .5 * tile;
      const y = boardY(crate.y) + (.43 - rise * .64) * tile;
      ctx.strokeText(label, x, y);
      ctx.fillText(label, x, y);
      ctx.restore();
    }
  }
}

function drawContactDust(time) {
  if(!contactDust)return;
  const {x,y,dx,dy,started}=contactDust;
  const progress=Math.max(0,(time-started)/340);
  if(progress>=1){contactDust=null;return;}
  ctx.save();
  for(let i=0;i<7;i++){
    const spread=(transportNoise(i+240)-.5)*(.16+.33*progress);
    const retreat=(.06+transportNoise(i+33)*.16)*progress;
    const px=boardX(x)+tile*(.5+dy*spread-dx*retreat);
    const py=boardY(y)+tile*(.5-dx*spread-dy*retreat);
    const radius=tile*(.024+.045*progress);
    const puff=ctx.createRadialGradient(px,py,0,px,py,radius);
    puff.addColorStop(0,'#d1b996');
    puff.addColorStop(1,'#d1b99600');
    ctx.globalAlpha=.26*Math.sin(progress*Math.PI);
    ctx.fillStyle=puff;
    ctx.fillRect(px-radius,py-radius,2*radius,2*radius);
  }
  ctx.restore();
}

function drawRobotSprite(surface,size){
 const x=-size*.48,y=-size*.46,w=size*.96,h=size*.92;
 const lastToolSlot=linkedCrate(state)?.lastToolSlot;
 surface.save();
 surface.beginPath();
 surface.rect(x,y,w,h);
 state.equipment.slots.forEach((tool,slot)=>{
  if(tool?.type===originalRobotTools[slot]&&(tool.uses>0||slot===lastToolSlot))return;
  const [left,top,width,height]=robotToolCutouts[slot];
  surface.rect(x+left*w/680,y+top*h/650,width*w/680,height*h/650);
 });
 surface.clip('evenodd');
 surface.drawImage(image,140,205,680,650,x,y,w,h);
 surface.restore();
}

function drawToolIcon(surface,type,size){
 const original=originalRobotTools.indexOf(type);
 if(original!==-1&&image.naturalWidth){
  const [x,y,w,h]=robotToolCutouts[original];
  const scale=size*.72/Math.max(w,h);
  surface.save();
  surface.translate(size/2,size/2);
  surface.rotate(-(original+1)*Math.PI/2);
  surface.drawImage(image,140+x,205+y,w,h,-w*scale/2,-h*scale/2,w*scale,h*scale);
  surface.restore();
  return;
 }
 surface.save();
 surface.scale(size,size);
 const metal=surface.createLinearGradient(.26,.18,.72,.81);
 metal.addColorStop(0,'#d3ba80');
 metal.addColorStop(.45,'#756044');
 metal.addColorStop(1,'#302b24');
 surface.fillStyle=metal;
 surface.strokeStyle='#171613';
 surface.lineWidth=.045;
 surface.beginPath();
 surface.roundRect(.23,.18,.54,.64,.12);
 surface.fill();
 surface.stroke();
 surface.fillStyle=type==='light'?'#fff2a8':type==='magnet'?'#ec825f':'#c0d7d2';
 surface.textAlign='center';
 surface.textBaseline='middle';
 surface.font='bold .49px system-ui';
 surface.fillText(TOOLS[type].symbol,.5,.49);
 surface.restore();
}

function drawToolCrack(surface,width,height=width){
 surface.save();
 surface.scale(width,height);
 surface.globalCompositeOperation='source-atop';
 surface.lineJoin='round';
 surface.beginPath();
 surface.moveTo(.42,.09);
 surface.lineTo(.54,.35);
 surface.lineTo(.44,.48);
 surface.lineTo(.59,.60);
 surface.lineTo(.48,.90);
 surface.moveTo(.44,.48);
 surface.lineTo(.33,.50);
 surface.lineTo(.21,.64);
 surface.moveTo(.59,.60);
 surface.lineTo(.74,.54);
 surface.strokeStyle='#ffe1a2';
 surface.lineWidth=.060;
 surface.stroke();
 surface.strokeStyle='#26130f';
 surface.lineWidth=.036;
 surface.stroke();
 surface.restore();
}

function getCrackedToolArt(type,originalSlot){
 const key=originalSlot??type;
 if(crackedToolArt.has(key))return crackedToolArt.get(key);
 const piece=document.createElement('canvas');
 const paint=piece.getContext('2d');
 if(originalSlot!=null){
  const [left,top,width,height]=robotToolCutouts[originalSlot];
  piece.width=width;
  piece.height=height;
  paint.drawImage(image,140+left,205+top,width,height,0,0,width,height);
 }else{
  piece.width=piece.height=96;
  drawToolIcon(paint,type,96);
 }
 drawToolCrack(paint,piece.width,piece.height);
 crackedToolArt.set(key,piece);
 return piece;
}

function drawEquipmentOnRobot(surface,size){
 const lastToolSlot=linkedCrate(state)?.lastToolSlot??linkedGround(state)?.magnetSlot;
 state.equipment.slots.forEach((tool,slot)=>{
  if(!tool)return;
  const broken=tool.uses===0&&slot!==lastToolSlot;
  if(tool.type===originalRobotTools[slot]){
   if(broken){
    const [left,top,width,height]=robotToolCutouts[slot];
    const sx=size*.96/680,sy=size*.92/650;
    surface.drawImage(getCrackedToolArt(tool.type,slot),-size*.48+left*sx,-size*.46+top*sy,width*sx,height*sy);
   }
   return;
  }
  surface.save();
  surface.rotate((slot+1)*Math.PI/2);
  surface.translate(-size*.13,-size*.52);
  if(broken)surface.drawImage(getCrackedToolArt(tool.type),0,0,size*.26,size*.26);
  else drawToolIcon(surface,tool.type,size*.26);
  surface.restore();
 });
}
function updateBattery(){
 const level=batteryLevel(state.over?MAX_ENERGY:energyTransfer?.displayMoves??state.moves);
  if (!batteryReady) return;
  const artKey = [level.greenOff,level.amberOff,level.reserveOff,level.redOn,level.onReserve].join(':');
  if (artKey===batteryArtKey) return;
  batteryArtKey=artKey;
  batteryCtx.clearRect(0, 0, 1024, 1024);
  batteryCtx.save();
  // The standalone art has a white backdrop; clip to the metal casing.
  batteryCtx.beginPath();batteryCtx.arc(512, 512, 436, 0, Math.PI * 2);batteryCtx.clip();
  batteryCtx.drawImage(batteryImage, 0, 0, 1024, 1024);
  for (let i = 0; i < level.greenOff; i++) darkenLed(i, 277, 397);
  for (let i = 0; i < level.amberOff; i++) darkenLed(i, 191, 280);
  drawReserveLeds(level.reserveOff);
  if (!level.redOn || level.onReserve) {
    batteryCtx.beginPath();batteryCtx.arc(512, 512, 119, 0, Math.PI * 2);
    batteryCtx.save();batteryCtx.clip();
    batteryCtx.drawImage(dimCenterArt,0,0);
    batteryCtx.restore();
  }
  batteryCtx.restore();
}

function drawHazard(point, time) {
  const x = boardX(point.x), y = boardY(point.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(tile, tile);
  if(hazardImage.naturalWidth){
    const neighbors=current(state).hazards;
    const horizontal=neighbors.some(p=>p.y===point.y&&Math.abs(p.x-point.x)===1);
    const vertical=neighbors.some(p=>p.x===point.x&&Math.abs(p.y-point.y)===1);
    ctx.translate(.5,.5);
    if(vertical&&!horizontal)ctx.rotate(Math.PI/2);
    ctx.drawImage(hazardImage,-.49,-.16,.98,.32);
    // Electrical emission stays localized to the damaged insulation.
    const tick=Math.floor(time/85)+point.x*19+point.y*31;
    const intensity=.35+.65*(.5+.5*Math.sin(time/110+point.x+point.y));
    const glow=ctx.createRadialGradient(.055,0,0,.055,0,.16);
    glow.addColorStop(0,`rgba(116,241,255,${intensity*.65})`);
    glow.addColorStop(1,'rgba(116,241,255,0)');
    ctx.fillStyle=glow;ctx.fillRect(-.12,-.17,.36,.34);
    if(tick%5!==0){
      ctx.beginPath();ctx.moveTo(.025,.045);
      ctx.lineTo(.075,-.015);ctx.lineTo(.03+.04*Math.sin(tick*2.3),-.06);
      ctx.lineTo(.08+.035*Math.cos(tick*1.7),-.115);
      ctx.strokeStyle=`rgba(111,226,255,${intensity*.55})`;ctx.lineWidth=.032;ctx.stroke();
      ctx.strokeStyle=`rgba(226,255,255,${intensity})`;ctx.lineWidth=.012;ctx.stroke();
    }
    ctx.restore();return;
  }
  ctx.fillStyle = '#292420d9';
  ctx.fillRect(.14, .26, .72, .48);
  ctx.strokeStyle = '#a07a48';
  ctx.lineWidth = .023;
  ctx.strokeRect(.14, .26, .72, .48);
  ctx.strokeStyle = '#66492f';
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(.14 + i * .12, .28);
    ctx.lineTo(.14 + i * .12, .72);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(125, 223, 228, ${.53 + Math.sin(time / 125 + point.x + point.y) * .26})`;
  ctx.lineWidth = .025;
  ctx.beginPath();
  ctx.moveTo(.24, .55);ctx.lineTo(.43, .38);ctx.lineTo(.50, .56);ctx.lineTo(.72, .43);
  ctx.stroke();
  ctx.restore();
}
const wreckPreviews = {original:wreckImage};
function wreckArtwork(wreck) {
  const model = wreck.model ?? 'original';
  if (model !== 'crushed' && model !== 'burnt') return wreckImage;
  return wreckPreviews[model] ??= load('wreck-'+model+'.png');
}
function drawWreck(time, wreck=current(state).wreck) {
  if (!wreck) return;
  const x = boardX(wreck.x) + .5 * tile;
  const y = boardY(wreck.y) + .5 * tile;
  const angle = (wreck.rotation ?? 0) * Math.PI / 180;
  const socketX = tile * .36, socketY = tile * .19;
  const transferring = time < chargeTransferUntil && energyTransfer?.wreck === wreck;
  if (transferring) {
    // O cabo fica no tabuleiro e acompanha o conector girado.
    const plugX = x + socketX * Math.cos(angle) - socketY * Math.sin(angle);
    const plugY = y + socketX * Math.sin(angle) + socketY * Math.cos(angle);
    const endX = boardX(visual.x) + (.5 - (state.x - wreck.x) * .34) * tile;
    const endY = boardY(visual.y) + (.5 - (state.y - wreck.y) * .34) * tile;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(plugX, plugY);
    ctx.quadraticCurveTo((plugX + endX) / 2 + tile * .12, (plugY + endY) / 2 + tile * .16, endX, endY);
    ctx.strokeStyle = '#191d20';
    ctx.lineWidth = tile * .09;
    ctx.stroke();
    ctx.strokeStyle = '#9ef4e5';
    ctx.lineWidth = tile * .035;
    ctx.stroke();
    ctx.strokeStyle = '#26767e';
    ctx.setLineDash([tile * .065, tile * .11]);
    ctx.lineDashOffset = -time * tile * .002;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.save();
  ctx.scale(tile*1.14,tile*1.08);
  paintRobotTracks(ctx,0);
  ctx.restore();
  ctx.translate(-x,-y);
  const plugX = x + socketX, plugY = y + socketY;
  const wreckImage = wreckArtwork(wreck);
  if (wreckImage.naturalWidth) {
    ctx.drawImage(wreckImage, x - tile * .48, y - tile * .46, tile * .96, tile * .92);
  } else if (ready) {
    if(state.over)ctx.filter='brightness(.65) saturate(.45)';
    ctx.drawImage(image, 140, 205, 680, 650, x - tile * .48, y - tile * .46, tile * .96, tile * .92);
  }

  const reserve=energyTransfer?.wreck===wreck
    ? energyTransfer.startCharge-(energyTransfer.startMoves-energyTransfer.displayMoves)
    : wreck.charge;
  {
    ctx.strokeStyle='#56523a';ctx.lineWidth=tile*.032;
    for(let i=0;i<12;i++){
      const angle=(-.485+i*2/22)*Math.PI;
      ctx.beginPath();ctx.arc(x,y-tile*.032,tile*.115,angle,angle+.06*Math.PI);ctx.stroke();
    }
  }
  if (reserve > 0) {
    ctx.strokeStyle = '#efad50';
    ctx.lineWidth = tile * .032;
    for (let i = 0; i < reserve; i++) {
      const angle = (-.485 + i * 2 / 22) * Math.PI;
      ctx.beginPath();
      ctx.arc(x, y - tile * .032, tile * .115, angle, angle + .06 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#181e21';
  ctx.fillRect(plugX - tile * .065, plugY - tile * .065, tile * .13, tile * .13);
  ctx.strokeStyle = '#a99576';
  ctx.lineWidth = tile * .022;
  ctx.strokeRect(plugX - tile * .052, plugY - tile * .052, tile * .104, tile * .104);
  ctx.fillStyle = transferring ? '#a9f7ed' : reserve > 0 ? '#dbaa63' : '#5a5751';
  ctx.fillRect(plugX - tile * .022, plugY - tile * .029, tile * .044, tile * .058);
  ctx.restore();
}
function drawWorkshopRoof(point,time){
 if(workshopImage.naturalWidth){
  ctx.save();
  ctx.translate(boardX(point.x)+tile*.5,boardY(point.y)+tile*.5);
  const entrance=workshopEntrance(state);
  ctx.rotate(Math.atan2(entrance.x-point.x,point.y-entrance.y));
  ctx.drawImage(workshopImage,-tile*.5,-tile*.5,tile,tile);
  // Small recessed status lens beside the entrance; occupancy follows the robot.
  const lx=tile*.29,ly=-tile*.30,r=tile*.036;
  const occupied=sameCell(state,point);
  const pulse=.55+.45*(.5+.5*Math.sin(time/240));
  ctx.fillStyle='#202521';ctx.beginPath();ctx.arc(lx,ly,r*1.35,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#8a8874';ctx.lineWidth=tile*.009;ctx.stroke();
  if(occupied){
    const glow=ctx.createRadialGradient(lx,ly,0,lx,ly,r*2.8);
    glow.addColorStop(0,`rgba(111,255,89,${pulse})`);glow.addColorStop(1,'rgba(111,255,89,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(lx,ly,r*2.8,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle=occupied?`rgba(128,255,87,${pulse})`:'#294132';ctx.beginPath();ctx.arc(lx,ly,r,0,Math.PI*2);ctx.fill();
  ctx.restore();
  return;
 }
 ctx.save();
 ctx.translate(boardX(point.x)+tile*.5,boardY(point.y)+tile*.5);
 ctx.scale(tile,tile);
 // Roof is metal, with a single recessed entrance facing the approach.
 const entrance=workshopEntrance(state);
 ctx.rotate(Math.atan2(point.x-entrance.x,entrance.y-point.y));
 ctx.fillStyle='#171a18';ctx.fillRect(-.46,-.46,.92,.92);
 const roof=ctx.createLinearGradient(-.42,-.42,.42,.42);
 roof.addColorStop(0,'#77756b');roof.addColorStop(.48,'#55554d');roof.addColorStop(1,'#373b38');
 ctx.fillStyle=roof;ctx.fillRect(-.40,-.40,.80,.72);
 ctx.lineWidth=.027;ctx.strokeStyle='#bd8b42';ctx.strokeRect(-.40,-.40,.80,.72);
 ctx.strokeStyle='#242826';ctx.lineWidth=.012;
 for(const y of [-.32,-.20,-.08,.04,.16,.28]){ctx.beginPath();ctx.moveTo(-.38,y);ctx.lineTo(.38,y);ctx.stroke();}
 for(const x of [-.35,.35])for(const y of [-.35,.27]){ctx.fillStyle='#252822';ctx.beginPath();ctx.arc(x,y,.018,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#101513';ctx.fillRect(-.28,.32,.56,.13);
 ctx.fillStyle='#d6a658';ctx.fillRect(-.40,.32,.12,.13);ctx.fillRect(.28,.32,.12,.13);
 ctx.fillStyle='#e7d9b4';ctx.beginPath();ctx.moveTo(-.07,.475);ctx.lineTo(.07,.475);ctx.lineTo(.07,.43);ctx.lineTo(.14,.43);ctx.lineTo(0,.345);ctx.lineTo(-.14,.43);ctx.lineTo(-.07,.43);ctx.closePath();ctx.fill();
 ctx.translate(0,-.035);
 ctx.beginPath();
 for(let tooth=0;tooth<12;tooth++){
  for(const [offset,radius] of [[0,.152],[.20,.192],[.57,.192],[.77,.152]]){
   const angle=(tooth+offset)*Math.PI/6;
   const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
   if(tooth===0&&offset===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
 }
 ctx.closePath();
 ctx.moveTo(.075,0);ctx.arc(0,0,.075,0,Math.PI*2);
 ctx.fillStyle='#e7d9b4';ctx.globalAlpha=.78;ctx.fill('evenodd');
 ctx.restore();
}
function drawDock(time) {
  const active=dockActive(state);
  const elapsed=state.floor===dockActivationFloor?time-dockActivatedAt:Infinity;
  const warm=active?liftEase(elapsed,200,1200):0;
  const dock=dockPosition(state.floor);
  if(networkDockImage.naturalWidth){
    // Keep the landing disk centered; orient the small extension toward clear floor.
    const angle=state.floor===0?Math.PI:[19,29].includes(state.floor)?-Math.PI/2:0;
    ctx.save();ctx.translate(boardX(dock.x)+tile*.5,boardY(dock.y)+tile*.5);
    ctx.rotate(angle);ctx.scale(tile,tile);
    ctx.drawImage(networkDockImage,-.45,-.46,1.14,.92);
    const pending=active&&(warm<.999||liftTimer!==null);
    const lamp=(x,colour,alpha)=>{
      if(alpha<=0)return;
      const y=-.115,r=.019;
      const glow=ctx.createRadialGradient(x,y,0,x,y,r*2.4);
      glow.addColorStop(0,`rgba(${colour},${alpha*.7})`);glow.addColorStop(1,`rgba(${colour},0)`);
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r*2.4,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=`rgba(${colour},${alpha})`;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    lamp(.525,'255,187,73',pending?.55+.35*Math.sin(time/140):0);
    lamp(.578,'113,255,95',warm);
    ctx.restore();return;
  }
  drawStation(dock,2,'#91b8b0');
  for(let corner=0;corner<4;corner++)drawLampState(dock,corner,warm);
}
function drawReserveBerths() {
  for(const point of BASE_RESERVE_BERTHS)drawChargingPlatform(point,0,0,true);
}
 function terrain(){
  const base=Boolean(state.floors[state.floor].studioBase),art=base?baseFloorImage:floorImage;
  ctx.fillStyle=base?'#3f3c36':'#38312b';ctx.fillRect(0,0,width,height);
  if(art.naturalWidth){if(base)ctx.drawImage(art,art.width*.12,art.height*.08,art.width*.76,art.height*.64,0,0,width,height);else{const scale=Math.max(width/art.width,height/art.height),w=art.width*scale,h=art.height*scale;ctx.drawImage(art,(width-w)/2,(height-h)/2,w,h);}}
  const light=ctx.createRadialGradient(width*.44,height*.36,0,width*.5,height*.5,Math.max(width,height)*.7);light.addColorStop(0,base?'#15131404':'#15131418');light.addColorStop(1,base?'#14151636':'#1415168c');ctx.fillStyle=light;ctx.fillRect(0,0,width,height);
 }
 function environment(time){const level=state.floors[state.floor];
  if(level.collector)drawStation(level.collector,1,'#e9ba61');
  if(level.charger)drawChargingPlatform(level.charger,level.charges,time);
  if(level.entry&&!sameCell(level.entry,level.exit))drawHatch(level.entry,true,1,state.floor);
  if(level.exit){const target=level.exitDestination,destination=target?.kind==='phase'?state.phaseIds.indexOf(target.phaseId)+1:'EXIT';drawHatch(level.exit,false,mineExitOpen(state)?liftEase(time-hatchOpenedAt,0,900):0,destination);}
  for(const p of level.walls){ctx.save();ctx.translate(boardX(p.x)+tile/2,boardY(p.y)+tile/2);ctx.rotate(((p.x*7+p.y*3)%5-2)*.18+(p.rotation??0)*Math.PI/180);ctx.scale((p.x+p.y)%2?1:-1,1);if(rockImage.naturalWidth)ctx.drawImage(rockImage,-tile*.49,-tile*.49,tile*.98,tile*.98);ctx.restore();}
 }
 function transit(time){if(!transition)return null;const elapsed=time-transition.started,departing=elapsed<1550,age=departing?elapsed:elapsed-1550;if(!departing&&!transition.arrived){transition.arrived=true;visual={x:transition.after.x,y:transition.after.y,turns:transition.after.turns};crateVisuals.clear();playSound('teleportIn');}if(elapsed>=2900){state=transition.after;transition=null;visual={x:state.x,y:state.y,turns:state.turns};return null;}state=departing?transition.before:transition.after;const approach=departing?liftEase(age,0,260):1;return {x:departing?transition.before.x+(transition.origin.x-transition.before.x)*approach:state.x,y:departing?transition.before.y+(transition.origin.y-transition.before.y)*approach:state.y,scale:1,alpha:1,fade:0,dissolve:departing?liftEase(age,300,1000):1-liftEase(age,180,1000),departing,beam:departing?liftEase(age,180,300):1-liftEase(age,1050,300)};}
 function paint(time){request=null;if(disposed||!state||document.hidden)return;if(reduced.matches)time=0;paintTime=time;const dt=Math.min(Math.max(0,(time-lastTime)/1000),.1);lastTime=time;const ease=1-Math.exp(-22*dt),t=transit(time),level=state.floors[state.floor];
  const w=board.clientWidth,h=board.clientHeight;if(!w||!h)return;width=w;height=h;tile=Math.min(w/6,h/11);cellWidth=w/6;cellHeight=h/11;sceneDpr=Math.min(2,win.devicePixelRatio||1);if(canvas.width!==Math.round(w*sceneDpr)||canvas.height!==Math.round(h*sceneDpr)){canvas.width=Math.round(w*sceneDpr);canvas.height=Math.round(h*sceneDpr);batteryArtKey=null;}ctx.setTransform(sceneDpr,0,0,sceneDpr,0,0);
  if(energyTransfer){const p=Math.max(0,Math.min(1,(time-energyTransfer.started-250)/(energyTransfer.duration-250)));energyTransfer.displayMoves=energyTransfer.startMoves-Math.floor(energyTransfer.count*p);const received=Math.floor(energyTransfer.count*p);if(received>(energyTransfer.received??0))playChargeTick(p);energyTransfer.received=received;if(p===1){playSound('chargeFull');energyTransfer=null;}}
  if(component){ctx.clearRect(0,0,width,height);tile=Math.min(width,height);cellWidth=cellHeight=tile;const point={x:0,y:0};if(component==='entry'||component==='exit'){const destination=component==='exit'&&componentOptions.final?'EXIT':componentOptions.number??0;drawHatch(point,component==='entry',componentOptions.open?1:0,destination);}else if(component==='collector')drawStation(point,1,'#e9ba61');else if(component==='charger')drawChargingPlatform(point,componentOptions.sessions??4,time);else if(component==='crate')drawCrate({id:'preview',x:0,y:0,pushOnly:componentOptions.mobility!=='official',sockets:componentOptions.sockets,magnets:componentOptions.magnets,ore:componentOptions.ore??'B',empty:Boolean(componentOptions.empty)},point);else if(component==='hazard')drawHazard(point,time);else if(component==='wreck'){current(state).wreck={...point,charge:componentOptions.charge??22,model:componentOptions.model,rotation:componentOptions.rotation};drawWreck(time);}else if(component==='shop'){current(state).shop={...point,facing:componentOptions.facing??'east'};drawWorkshopRoof(point,time);}else if(component==='dock'){const p=dockPosition(state.floor);ctx.save();ctx.translate(-p.x*tile,-p.y*tile);drawDock(time);ctx.restore();}else if(component==='ore')drawOrePile({...point,ore:{bronze:'B',silver:'S',gold:'G'}[componentOptions.ore]??'S'});else if(component==='tool')drawToolIcon(ctx,componentOptions.tool??'magnet',tile);else if((component==='wall'||component==='fragile')&&rockImage.naturalWidth){const p=componentOptions.at??{x:0,y:0};ctx.save();ctx.translate(tile/2,tile/2);ctx.rotate(((p.x*7+p.y*3)%5-2)*.18+(componentOptions.rotation??0)*Math.PI/180);ctx.scale((p.x+p.y)%2?1:-1,1);ctx.drawImage(rockImage,-tile*.49,-tile*.49,tile*.98,tile*.98);ctx.restore();}return;}
  if(!component)updateSoundscape({powered:!paused&&!state.over&&!state.completed&&!transition,moving:!paused&&Math.hypot(state.x-visual.x,state.y-visual.y)>.07,charge:!paused&&energyTransfer?Math.max(0,Math.min(1,(time-energyTransfer.started)/energyTransfer.duration)):null,reservePulse:!paused&&!state.over&&batteryLevel(state.moves).onReserve?reserveAlertPulse(time):null});
  updateBattery();visual.x+=(state.x-visual.x)*ease;visual.y+=(state.y-visual.y)*ease;const delta=((state.turns-visual.turns+6)%4)-2;visual.turns+=delta*ease;
  updateRobotTracks(t,dt);terrain();environment(time);
  for(const c of level.crates){let pos=crateVisuals.get(c.id);if(!pos){pos={x:c.x,y:c.y};crateVisuals.set(c.id,pos);}pos.x+=(c.x-pos.x)*ease;pos.y+=(c.y-pos.y)*ease;if(!deliveries.some(d=>d.crate.id===c.id))drawCrate(c,pos);}
  drawDeliveries(time);drawContactDust(time);
  if(image.naturalWidth){if(!t)drawRobotShadow();drawTransportEnergy(t,time);ctx.save();ctx.translate(boardX(t?.x??visual.x)+.5*tile,boardY(t?.y??visual.y)+.5*tile);if(t?.dissolve!==undefined)clipTransportBody(t.dissolve);drawRobotTracks();ctx.rotate(visual.turns*Math.PI/2);if(state.over)ctx.filter='brightness(.65) saturate(.45)';drawRobotSprite(ctx,tile);ctx.filter='none';drawEquipmentOnRobot(ctx,tile);if(batteryReady){ctx.fillStyle='#25221b';ctx.beginPath();ctx.arc(0,-tile*.017,tile*.237,0,Math.PI*2);ctx.fill();ctx.drawImage(batterySurface,-tile*.275,-tile*.292,tile*.55,tile*.55);if(!state.over&&batteryLevel(state.moves).onReserve)drawReservePulse(reserveAlertPulse(time));}ctx.restore();drawTransportEnergy(t,time,true);}
  if(busyUntil&&time>=busyUntil){busyUntil=0;onBusy(false);}if(!paused&&!reduced.matches)schedule();
 }
 function schedule(){if(!request&&!disposed&&!document.hidden&&state)request=win.requestAnimationFrame(paint);}
 function finish(){if(!component)updateSoundscape({powered:false});if(transition){state=transition.after;transition=null;}energyTransfer=null;deliveries.length=0;contactDust=null;if(state){visual={x:state.x,y:state.y,turns:state.turns};tracks.x=state.x;tracks.y=state.y;if(reduced.matches)tracks.angle=tracks.heading;for(const c of state.floors[state.floor].crates)crateVisuals.set(c.id,{x:c.x,y:c.y});}if(busyUntil){busyUntil=0;onBusy(false);}schedule();}
 function reset(){finish();state=null;renderKey=null;crateVisuals.clear();batteryArtKey=null;}
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');const hidden=()=>{if(document.hidden){finish();releaseSound();if(request)win.cancelAnimationFrame(request);request=null;}else schedule();};const reduce=()=>{if(reduced.matches)finish();};if(!component){document.addEventListener('visibilitychange',hidden);reduced.addEventListener?.('change',reduce);}
 return {get busy(){return busyUntil>0;},render(next,{attempt,paused:pauseState=false}={}){paused=pauseState;if(paused)updateSoundscape({powered:false});const key=JSON.stringify(next);if(key===renderKey&&!attempt){schedule();return;}renderKey=key;const before=state?structuredClone(transition?.after??state):null,event=describeV100Event(before,next,attempt),now=win.performance.now();finish();state=structuredClone(next);paintTime=now;
   if(event.kind==='initial'||event.kind==='reset'||event.kind==='restart'){visual={x:state.x,y:state.y,turns:state.turns};tracks.x=state.x;tracks.y=state.y;crateVisuals.clear();hatchOpenedAt=-Infinity;}else{
    if(event.activation){hatchOpenedAt=now;playSound('portalReady');}
    if(before.floors[before.floor].charges>state.floors[state.floor].charges)stationChargeUsedAt=now;
    if(event.kind==='portal'){transition={before,after:state,origin:event.origin,started:now};playSound('teleportOut');}
    if(event.kind==='charge')energyTransfer={started:now,duration:event.duration,startMoves:before.moves,displayMoves:before.moves,count:event.gained};
    for(const d of event.deliveries){deliveries.push({...d,started:now,soundStage:0});playSound('cargo');}if(event.kind==='motion'){if(before.x!==state.x||before.y!==state.y)playSound('move');else if(before.turns!==state.turns)playSound('turn');else if(attempt?.command?.type==='move'&&attempt.result?.ok)playSound('bump');}
    if(before.x!==state.x||before.y!==state.y)tracks.heading=Math.atan2(state.x-before.x,-(state.y-before.y));
    if(state.over&&!before.over)playSound('powerDown');
   }
   if(reduced.matches){finish();}else if(event.duration){busyUntil=now+event.duration;onBusy(true);}lastTime=now;schedule();},finish,reset,interact(){unlockSound();},sound(){toggleSound();return soundMuted();},get muted(){return soundMuted();},dispose(){reset();disposed=true;document.removeEventListener('visibilitychange',hidden);reduced.removeEventListener?.('change',reduce);if(request)win.cancelAnimationFrame(request);canvas.remove();releaseSound();}};
}

export function createV100ComponentPreview(host,type,options={}){
 const view=createV100Presenter(host,{asset:options.asset??(name=>new URL('../../assets/'+name,import.meta.url).href),component:type,componentOptions:options});
 view.render({x:0,y:0,turns:0,floor:0,mine:1,moves:0,paid:[],credits:0,phaseIds:['preview'],equipment:{slots:[]},floors:[{exit:{x:0,y:0},crates:[],walls:[],required:['preview-closed'],hazards:[]}]});return view;
}
