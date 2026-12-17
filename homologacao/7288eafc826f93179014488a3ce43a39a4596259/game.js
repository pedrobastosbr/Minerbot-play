import {storage as localStorage} from './preview-storage.mjs';
import { batteryLevel, MAX_ENERGY, RESERVE_LEDS, contactFit, CRATE_SOCKETS, TOOL_NAMES } from './battery.mjs?v=5';
import {newGame,restartFloor,inspectFloor,restoreGame,current,linkedCrate,linkedGround,step,charge,canCharge,rotate as rotateWorld,travel,hasLift,canUseLift,dockActive,liftEnergyCost,hasDownHatch,hasUpHatch,downHatchOpen,mineExitOpen,sameCell,dockPosition,COLS,ROWS,DOCK_FLOORS,ORES,BASE_RESERVE_BERTHS,near,atWorkshop,workshopEntrance,toolPurchaseIssue,buyTool,swapTools,repairTool,useTool,dropTool} from './world.mjs?v=49';
import {playSound,playChargeTick,reserveAlertPulse,updateSoundscape,unlockSound,releaseSound,soundMuted,toggleSound} from './sound.mjs?v=25';
import {TOOLS,toolCapacity,repairPrice} from './equipment.mjs?v=8';
import {GamepadInput} from './gamepad.mjs?v=5';
import {RenderClock,renderPixelRatio} from './render-clock.mjs?v=1';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const arena = document.querySelector('#arena');
const stage = document.querySelector('.mine-stage');
const mainView = document.querySelector('main');
const floorSurface = document.createElement('canvas');
const floorImage = new Image();
floorImage.onload = () => {if (state.mine !== 1 || state.floor !== 0) buildFloor();};
floorImage.src = 'assets/mine-floor-v2.png';
const cavePlants = new Image();
const mossFloor = new Image();
const mossRock = new Image();
cavePlants.onload = mossFloor.onload = () => {
  if (currentNature()) buildFloor();
};
// Fases da Mina 1, numeradas como no seletor. O atlas 2×2 usa centros e tamanhos em casas.
const fern = 0, sprout = 1, ivy = 2, moss = 3;
const natureFloors = {
  8: {
    rocks: [{x:0,y:1}, {x:2,y:2}, {x:4,y:5}, {x:2,y:10}],
    plants: [
      [fern, 1.16, .6, .76], [sprout, 1.48, .82, .4],
      [ivy, .47, 2.27, .78], [moss, 1.96, 2.9, .63],
      [fern, 5.48, .47, .72], [ivy, 5.67, 4.72, .77],
      [fern, 4.01, 5.65, .66], [sprout, 3.78, 5.91, .38],
      [moss, .38, 6.19, .63], [fern, .58, 6.4, .7],
      [ivy, 1.8, 10.45, .79], [sprout, 3.14, 10.61, .46],
      [moss, 5.31, 9.95, .73], [fern, 5.54, 10.21, .76],
    ],
  },
  10: {
    rocks: [{x:4,y:2}, {x:5,y:3}, {x:4,y:6}, {x:1,y:9}],
    plants: [
      [fern, .47, .6, .8], [moss, .81, .82, .57],
      [ivy, .33, 1.36, .66], [sprout, 5.55, .48, .52],
      [moss, 4.14, 1.92, .59], [fern, 4.48, 1.88, .71],
      [ivy, 5.59, 2.72, .78], [sprout, 3.86, 6.31, .49],
      [fern, 4.12, 8.08, .69], [moss, 4.47, 8.12, .49],
      [ivy, .83, 9.91, .71], [fern, 1.9, 10.53, .62],
      [moss, 5.41, 10.38, .72], [sprout, 5.12, 10.58, .45],
    ],
  },
  12: {
    rocks: [{x:1,y:2}, {x:3,y:4}, {x:0,y:5}],
    plants: [
      [ivy, .51, .71, .83], [sprout, .87, 1.05, .39],
      [fern, 1.04, 2.91, .63], [moss, 1.36, 3.06, .43],
      [moss, 5.19, .82, .61], [fern, 5.47, .62, .69],
      [ivy, 5.67, 3.86, .69], [sprout, 4.08, 4.87, .46],
      [moss, .57, 6.1, .76], [fern, .4, 6.28, .8],
      [sprout, .82, 6.44, .35], [fern, 5.6, 7.74, .64],
      [ivy, .46, 10.23, .76], [moss, 4.98, 10.56, .73],
      [sprout, 5.33, 10.41, .57],
    ],
  },
  14: {
    rocks: [{x:5,y:0}, {x:1,y:2}, {x:5,y:3}, {x:0,y:5}, {x:2,y:7}, {x:3,y:8}],
    plants: [
      [ivy, .57, .54, .87], [sprout, .88, .97, .44],
      [fern, 3.93, .43, .63], [moss, .94, 2.65, .57],
      [fern, .72, 2.91, .77], [sprout, 1.21, 4.08, .45],
      [ivy, 5.64, 2.49, .76], [fern, 5.12, 4.67, .69], [sprout, 5.42, 4.89, .39],
      [moss, .46, 4.94, .7], [fern, .42, 7.16, .74],
      [sprout, 2.09, 8.04, .47], [ivy, 4.23, 7.43, .76],
      [moss, .81, 10.49, .69], [fern, .49, 10.33, .74],
      [sprout, 5.59, 10.44, .53],
    ],
  },
  16: {
    rocks: [{x:0,y:0}, {x:4,y:0}, {x:2,y:3}, {x:5,y:5}, {x:3,y:9}, {x:0,y:10}],
    plants: [
      [moss, 1.12, .43, .64], [fern, 1.46, .62, .73],
      [ivy, .44, 1.29, .71], [fern, 5.48, 1.15, .73],
      [sprout, 5.16, 1.38, .43], [ivy, 1.85, 3.27, .66],
      [moss, 5.47, 4.89, .69], [fern, 5.23, 4.67, .78],
      [sprout, .46, 6.48, .52], [ivy, .72, 9.73, .79],
      [fern, 3.91, 10.12, .68], [moss, 3.59, 10.17, .57],
      [ivy, 5.54, 10.36, .75],
    ],
  },
  17: {
    bareFloor: true,
    rocks: [{x:0,y:2}, {x:4,y:6}],
    plants: [
      [fern, .56, 1.94, .68], [moss, .91, 1.83, .46],
      [ivy, 5.55, 2.99, .65], [sprout, 1.04, 5.92, .44],
      [fern, 4.96, 6.93, .6], [ivy, .77, 10.15, .65],
    ],
  },
  18: {
    bareFloor: true,
    rocks: [{x:3,y:4}],
    plants: [
      [ivy, .91, .82, .66], [fern, 5.48, 3.65, .62],
      [sprout, 4.08, 4.83, .42], [moss, 1.95, 10.13, .56],
    ],
  },
};
function currentNature() {
  return state.mine === 1 ? natureFloors[state.floor + 1] : undefined;
}
const baseFloorImage = new Image();
baseFloorImage.onload = () => {if (state.mine === 1 && state.floor === 0) buildFloor();};
baseFloorImage.src = 'assets/base-warehouse-v2.png';
const status = document.querySelector('#status');
const toolsReadout=document.querySelector('#tools-readout');
const image = new Image();
image.fetchPriority = 'high';
image.src = 'assets/robot-spritesheet.png';
const workshopImage = new Image();
workshopImage.src = 'assets/workshop-garage-v2.png';
const pipeStraight = new Image();
const pipeElbow = new Image();
pipeStraight.onload = pipeElbow.onload = () => buildFloor();
pipeStraight.src = 'assets/pipe-straight-v1.png';
pipeElbow.src = 'assets/pipe-elbow-v1.png';
const hazardImage = new Image();
hazardImage.src = 'assets/electric-conduit-v1.png';
const networkDockImage = new Image();
networkDockImage.src = 'assets/network-dock-v1.png';
const crateImage = new Image();
let crateReady = false;
crateImage.onload = () => {crateReady = true;};
crateImage.src = 'assets/ore-crate-v2.png';
const batteryImage = new Image();
const batterySurface = document.createElement('canvas');
batterySurface.width = 1024; batterySurface.height = 1024;
const batteryCtx = batterySurface.getContext('2d');
let dimBatteryArt, dimCenterArt;
let batteryReady = false;
let batteryArtKey = null;
// Boundaries follow the slightly irregular segments in the supplied artwork.
const ledAngles = [0,16,33,50,67,84,101,118,134,151,167,181,195,210,226,242,259,276,293,311,329,345,360];

// Pre-render dark variants once. Canvas filters are disabled in Safari/WebKit.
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

function updateBattery() {
  const level = batteryLevel(state.over ? MAX_ENERGY : energyTransfer?.displayMoves ?? state.moves);
  const count=document.querySelector('#energy-count');
  count.textContent=`${level.remaining} / ${MAX_ENERGY}`;
  count.classList.toggle('on-reserve',level.onReserve);
  document.querySelector('#online').innerHTML = level.remaining ? '<i></i> ROBÔ ONLINE' : '<i class="empty"></i> SEM ENERGIA';
  if (!batteryReady) return;
  const dimCenter = !level.redOn || level.onReserve || reservePulseStarted!==null;
  const artKey = [level.greenOff,level.amberOff,level.reserveOff,dimCenter].join(':');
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
  if (dimCenter) {
    batteryCtx.beginPath();batteryCtx.arc(512, 512, 119, 0, Math.PI * 2);
    batteryCtx.save();batteryCtx.clip();
    batteryCtx.drawImage(dimCenterArt,0,0);
    batteryCtx.restore();
  }
  batteryCtx.restore();
}
batteryImage.onload = () => {
  dimBatteryArt = createDimBatteryArt(.30, .35);
  dimCenterArt = createDimBatteryArt(.18, .45);
  batteryReady = true;
  updateBattery();
};
batteryImage.onerror = () => {status.textContent = 'Não foi possível carregar a bateria. Recarregue a página.';};
batteryImage.src = 'assets/battery.png';
let state = newGame();
try {
  const saved = JSON.parse(localStorage.getItem('minerbot-operation-v1'));
  if (saved) state = restoreGame(saved);
} catch { /* Storage may be unavailable in a private browser session. */ }
let tile = 0, width = 0, height = 0, cellWidth = 0, cellHeight = 0;
let landscape = false;
let orientationBlocked=false;
const portraitQuery=matchMedia('(orientation: portrait)');
// Scene bounds are in board coordinates; on phones they include the safe-area bleed.
let sceneX=0,sceneY=0,sceneWidth=0,sceneHeight=0;
let layoutKey='', sceneDpr=1;
const phonePortrait=()=>matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<600;
function lockPhonePortrait(){if(phonePortrait()){try{screen.orientation?.lock?.('portrait-primary')?.catch(()=>{});}catch{}}}
const boardX = column => column * cellWidth + (cellWidth - tile) / 2;
const boardY = row => row * cellHeight + (cellHeight - tile) / 2;
let visual = {x:state.x,y:state.y,turns:state.turns}, lastTime = 0, pointer = null;
const tracks={angle:0,heading:0,roll:0,x:state.x,y:state.y};
const crateVisuals = new Map();
const groundVisuals = new Map();
const groundArt = new Map();
const cargoTransits = [];
const deliveries = [];
const magneticContacts = new Map();
const magneticReleases = [];
const pickups = new Map();
const PICKUP = {approach: 460, gather: 590, filled: 1260, end: 1530};
const UNLOAD = {
  climbEnd: 420,
  openStart: 650, openEnd: 950,
  dropStart: 920, dropEnd: 1320,
  closeStart: 1390, closeEnd: 1680,
  settleStart: 1720, end: 2050,
};
let contactDust = null;
let shockStarted = -Infinity;
let transition = null;
let workshopArrival = null;
const WORKSHOP_CLIMB_MS = 480;
const WORKSHOP_OPEN_MS = 1000;
let gameOverStarted = null;
let reservePulseStarted = null;
let energyTransfer = null;
let stationChargeUsedAt = -Infinity;
const stationUsage = new WeakMap();
let dockActivatedAt = -Infinity;
let dockActivationFloor = -1;
let hatchOpenedAt = -Infinity;
let hatchUnlockSoundPending = false;
const stationImage = new Image();let stationReady=false;
stationImage.onload=()=>{stationReady=true;};stationImage.src='assets/stations-v1.png';
const lampGlassStates=new WeakMap();
const lampStationImage=new Image();
lampStationImage.onload=()=>makeLampGlass(lampStationImage);
lampStationImage.src='assets/stations-v2.png';
const rockImage = new Image();
rockImage.onload = () => buildFloor();
rockImage.src = 'assets/deep-rock-v1.png';
const fragileRockImage = new Image();
fragileRockImage.onload = () => renderClock.invalidate();
fragileRockImage.src = 'assets/fragile-rock-v1.png';
const originalWreck = new Image();
originalWreck.src = 'assets/minerbot-wreck-v1.png';
const crushedWreck = new Image();
const burntWreck = new Image();
const scenery = new Map([
  [crushedWreck, 'assets/wreck-crushed.png'],
  [burntWreck, 'assets/wreck-burnt.png'],
  [mossFloor, 'assets/moss-floor.png'],
  [mossRock, 'assets/moss-rock.png'],
  [cavePlants, 'assets/cave-plants.png'],
]);
function prepareArt(art, priority) {
  // Retry a failed background request only when the scene needs it.
  if (art.src && !(priority === 'high' && art.complete && !art.naturalWidth)) return;
  art.fetchPriority = priority;
  art.src = scenery.get(art);
  art.decode?.().catch(()=>{}); // The normal image drawing path remains available.
}
function prepareFloorArt(destination) {
  if (destination.mine !== 1) return;
  const phase = destination.floor + 1;
  if (phase === 2) prepareArt(crushedWreck,'high');
  if (phase === 3) prepareArt(burntWreck,'high');
  const nature = natureFloors[phase];
  if (!nature) return;
  if (!nature.bareFloor) prepareArt(mossFloor,'high');
  prepareArt(mossRock,'high');
  prepareArt(cavePlants,'high');
}
const rampImage = new Image();
// Sprite coordinates of the glass inside the center collar.
const chargingLens={x:.5,y:.481,radius:.046};
let chargingLensOff=null;
rampImage.onload=()=>{
  makeLampGlass(rampImage);
  chargingLensOff=makeChargingLensOff();
};
rampImage.src = 'assets/charging-ramp-v5.png';
let mineArrival = null;
let chargeTransferUntil = 0;
const LIFT_DELAY_MS = 2000;
let liftTimer = null;
let ready = false;

function resize() {
  const phone=phonePortrait();
  const standalone=phone&&(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches);
  orientationBlocked=phone&&!portraitQuery.matches;
  document.body.toggleAttribute('data-portrait-required',orientationBlocked);
  mainView.inert=orientationBlocked;
  pointer=null;
  // Never resize the playable board into a tiny landscape portrait column.
  if(orientationBlocked)return;
  // iOS standalone can report a dynamic viewport shorter than the physical CSS screen.
  // Restore the missing bottom safe-area only in portrait installed mode.
  const fullHeight=standalone?Math.max(screen.height,screen.width):0;
  mainView.style.setProperty('--installed-screen-height',`${fullHeight}px`);
  mainView.toggleAttribute('data-phone-bleed',phone);
  const {width: stageWidth, height: stageHeight} = stage.getBoundingClientRect();
  landscape = !phone&&stageWidth > stageHeight;
  const columns = landscape ? ROWS : COLS;
  const rows = landscape ? COLS : ROWS;
  // Turn the view in landscape while keeping the mine and its square cells intact.
  tile = Math.min(stageWidth / columns, stageHeight / rows);
  cellWidth = cellHeight = tile;
  width = tile * COLS;
  height = tile * ROWS;
  arena.toggleAttribute('data-landscape', landscape);
  arena.style.width = `${tile * columns}px`;
  arena.style.height = `${tile * rows}px`;
  // The board remains the same size; its single canvas covers the entire viewport.
  const board=arena.getBoundingClientRect(),view=mainView.getBoundingClientRect();
  sceneX=phone?view.left-board.left:0;
  sceneY=phone?view.top-board.top:0;
  sceneWidth=phone?view.width:width;
  sceneHeight=phone?view.height:height;
  canvas.style.width = `${sceneWidth}px`;
  canvas.style.height = `${sceneHeight}px`;
  canvas.style.left = phone?`${sceneX}px`:'';
  canvas.style.top = phone?`${sceneY}px`:'';

  pointer = null;
  const dpr=renderPixelRatio(window.devicePixelRatio,phone);
  const nextLayoutKey=[sceneWidth,sceneHeight,sceneX,sceneY,tile,landscape,dpr].join(':');
  if(layoutKey===nextLayoutKey)return;
  layoutKey=nextLayoutKey;
  sceneDpr=dpr;
  canvas.width=Math.round(sceneWidth*dpr);canvas.height=Math.round(sceneHeight*dpr);
  ctx.setTransform(dpr,0,0,dpr,-sceneX*dpr,-sceneY*dpr);
  buildFloor();updateLabel();
}

function buildFloor() {
  // Cache the continuous terrain at display resolution, without cell outlines.
  floorSurface.width = canvas.width;
  floorSurface.height = canvas.height;
  if (width <= 0 || height <= 0 || tile <= 0) return;
  const ground = floorSurface.getContext('2d');
  const dpr = sceneDpr;
  ground.setTransform(dpr,0,0,dpr,-sceneX*dpr,-sceneY*dpr);
  const base=state.mine===1&&state.floor===0;
  ground.fillStyle = base ? '#3f3c36' : '#38312b';
  ground.fillRect(sceneX,sceneY,sceneWidth,sceneHeight);
  const nature = currentNature();
  const useMossFloor = nature && !nature.bareFloor;
  prepareFloorArt(state);
  const terrain = base ? baseFloorImage :
    (useMossFloor && mossFloor.naturalWidth ? mossFloor : floorImage);
  if (base && terrain.naturalWidth) {
    // Sample the concrete interior; the old paint layout is outside this crop.
    if(mainView.hasAttribute('data-phone-bleed')){
      const cropWidth=terrain.width*.76,cropHeight=terrain.height*.64;
      const scale=Math.max(sceneWidth/cropWidth,sceneHeight/cropHeight);
      const sw=sceneWidth/scale,sh=sceneHeight/scale;
      ground.drawImage(terrain,terrain.width*.12+(cropWidth-sw)/2,terrain.height*.08+(cropHeight-sh)/2,sw,sh,sceneX,sceneY,sceneWidth,sceneHeight);
    }else ground.drawImage(terrain,terrain.width*.12,terrain.height*.08,terrain.width*.76,terrain.height*.64,0,0,width,height);
  } else if (terrain.naturalWidth) {
    const scale = Math.max(sceneWidth / terrain.width, sceneHeight / terrain.height);
    const artWidth = terrain.width * scale;
    const artHeight = terrain.height * scale;
    ground.drawImage(terrain, sceneX+(sceneWidth-artWidth)/2, sceneY+(sceneHeight-artHeight)/2, artWidth, artHeight);
  }

  const light = ground.createRadialGradient(width * .44, height * .36, 0, width * .5, height * .5, Math.max(width, height) * .7);
  light.addColorStop(0, base?'#15131404':'#15131418');
  light.addColorStop(1, base?'#14151636':'#1415168c');
  ground.fillStyle = light;
  ground.fillRect(sceneX,sceneY,sceneWidth,sceneHeight);

  const level = current(state);
  if (nature && cavePlants.naturalWidth) {
    const side = cavePlants.naturalWidth / 2;
    for (const [plant, x, y, size] of nature.plants) {
      ground.drawImage(cavePlants, plant % 2 * side, Math.floor(plant / 2) * side, side, side,
        (x - size / 2) * tile, (y - size / 2) * tile, size * tile, size * tile);
    }
  }
  if(base)drawBaseArchitecture(ground,level);
  if(!base){
    if (hasLift(state)) drawStationStones(ground, dockPosition(state.floor), [[.92, .26, .075], [.97, .33, .04]]);
    if (level.charger) drawStationStones(ground, level.charger, [[.06, .65, .075], [.01, .75, .04]]);
    if (level.collector) drawStationStones(ground, level.collector, [[.29, .91, .07], [.38, .96, .045]]);
  }
}


function drawBaseArchitecture(ground,level) {
  const dock=dockPosition(0);
  const charger=level.charger;
  const collector=level.collector;
  const shop=level.shop;
  const exit=level.down;
  ground.save();
  ground.scale(tile,tile);

  function slab(x,y,w,h,color,edge) {
    ground.beginPath();
    ground.roundRect(x,y,w,h,.11);
    ground.fillStyle=color;
    ground.fill();
    ground.strokeStyle=edge;
    ground.lineWidth=.028;
    ground.stroke();
  }

  // Each plinth extends just beyond its machine and leaves its approach clear.
  slab(charger.x-.17,charger.y-.16,2.34,2.31,'#3e352ecf','#8a7559');
  slab(shop.x-.16,shop.y-.15,1.34,1.65,'#353b36cd','#81745b');
  slab(dock.x-.18,dock.y-.17,1.35,1.35,'#303a39cb','#607571');
  slab(exit.x-.21,exit.y-.23,1.44,1.44,'#303d40cc','#74817a');
  slab(collector.x-.19,collector.y-.19,1.44,2.91,'#3337319e','#75684c');

  // Embedded seams divide the pads while the perimeter reads as one installation.
  ground.strokeStyle='#221f1b';
  ground.lineWidth=.027;
  ground.beginPath();
  ground.moveTo(charger.x+1,charger.y-.15);
  ground.lineTo(charger.x+1,charger.y+2.15);
  ground.moveTo(charger.x-.15,charger.y+1);
  ground.lineTo(charger.x+2.15,charger.y+1);
  ground.stroke();

  function conduit(points) {
    if(pipeStraight.naturalWidth&&pipeElbow.naturalWidth){
      const elbows=new Map();
      for(let i=1;i<points.length-1;i++){
        const [x,y]=points[i],a=points[i-1],b=points[i+1];
        const u=[a[0]-x,a[1]-y],v=[b[0]-x,b[1]-y];
        if(Math.abs(u[0]*v[0]+u[1]*v[1])>.00001)continue;
        if(Math.min(Math.hypot(...u),Math.hypot(...v))<.28)continue;
        const sides=[u,v].map(([dx,dy])=>Math.round(Math.atan2(dy,dx)/(Math.PI/2)+4)%4);
        for(let k=0;k<4;k++)if(sides.includes(k)&&sides.includes((k+1)%4)){elbows.set(i,k);break;}
      }
      for(let i=1;i<points.length;i++){
        const [x,y]=points[i-1],[ex,ey]=points[i];
        const dx=ex-x,dy=ey-y,distance=Math.hypot(dx,dy);
        const start=elbows.has(i-1)?.19:0,end=elbows.has(i)?.19:0;
        const length=Math.max(.03,distance-start-end),count=Math.max(1,Math.ceil(length/.52)),piece=length/count;
        ground.save();ground.translate(x,y);ground.rotate(Math.atan2(dy,dx));
        for(let j=0;j<count;j++)ground.drawImage(pipeStraight,start+j*piece-.008,-.085,piece+.016,.17);
        ground.restore();
      }
      for(const [i,k] of elbows){
        ground.save();ground.translate(...points[i]);ground.rotate(k*Math.PI/2);
        ground.drawImage(pipeElbow,-.091,-.091,.28,.28);ground.restore();
      }
      return;
    }
    ground.beginPath();
    points.forEach(([x,y],index)=>index?ground.lineTo(x,y):ground.moveTo(x,y));
    ground.lineJoin='round';
    ground.lineCap='round';
    ground.strokeStyle='#191c19';
    ground.lineWidth=.13;
    ground.stroke();
    ground.strokeStyle='#886647';
    ground.lineWidth=.042;
    ground.stroke();
  }
  conduit([[.69,charger.y+1.9],[.69,charger.y-.35],[.45,charger.y-.62],[.45,dock.y+.46],[dock.x-.18,dock.y+.46]]);
  conduit([[shop.x+1.12,shop.y+.52],[5.53,shop.y+.52],[5.53,collector.y+.53],[collector.x+1.16,collector.y+.53]]);
  conduit([[exit.x+.56,exit.y-.22],[exit.x+.56,.48],[5.45,.48],[5.45,collector.y+.1]]);

  // Worn guidance marks frame the entrances and the ore handling lane.
  ground.strokeStyle='#d5a451a0';
  ground.lineWidth=.048;
  ground.setLineDash([.16,.045,.052,.065]);
  ground.beginPath();
  ground.moveTo(charger.x-.14,charger.y-.34);
  ground.lineTo(charger.x+2.13,charger.y-.34);
  ground.moveTo(shop.x-.14,shop.y+1.29);
  ground.lineTo(shop.x+.12,shop.y+1.29);
  ground.moveTo(shop.x+.88,shop.y+1.29);
  ground.lineTo(shop.x+1.14,shop.y+1.29);
  ground.moveTo(collector.x-.16,collector.y+1.14);
  ground.lineTo(collector.x-.16,collector.y+2.66);
  ground.moveTo(collector.x+1.15,collector.y+1.14);
  ground.lineTo(collector.x+1.15,collector.y+2.66);
  ground.stroke();
  ground.setLineDash([]);

  for(const [x,y,r,color] of [
    [charger.x+.56,charger.y+.53,2.35,'#d4a05a58'],
    [shop.x+.5,shop.y+.63,1.27,'#71b7a84a'],
    [dock.x+.5,dock.y+.5,1.35,'#80bbb137'],
    [exit.x+.5,exit.y+.55,1.46,'#7aacc650'],
    [collector.x+.53,collector.y+.83,1.34,'#db9f4c36']
  ]){
    const pool=ground.createRadialGradient(x,y,0,x,y,r);
    pool.addColorStop(0,color);
    pool.addColorStop(1,'#0000');
    ground.fillStyle=pool;
    ground.fillRect(x-r,y-r,r*2,r*2);
  }

  // Rock overhangs stay at the frame, outside the centers of walkable cells.
  if(rockImage.naturalWidth){
    for(let row=0;row<=ROWS;row++){
      const ripple=Math.sin(row*3.7)*.12;
      drawRock(-.19+ripple,row+.06,.91+Math.cos(row*2.7)*.37,row*1.7);
      drawRock(COLS+.15+ripple,row-.19,1.02+Math.sin(row*4.3)*.37,row*2.3);
    }
    for(let col=0;col<=COLS;col++){
      drawRock(col+.4,-.17+Math.sin(col*3)*.18,1.28,col*2.5);
      drawRock(col+.2,ROWS+.24+Math.cos(col*4)*.08,.89,col*1.6);
    }
  }
  ground.restore();

  function drawRock(x,y,size,angle) {
    ground.save();
    ground.translate(x,y);
    ground.rotate(angle);
    ground.filter='brightness(.79) saturate(.72)';
    ground.drawImage(rockImage,-size/2,-size/2,size,size);
    ground.restore();
  }
}

function drawFloorStencil(ground, hatch, destination, used, approach) {
  const level = current(state);
  const machines = [level.up,level.down,level.collector,level.charger,level.wreck,level.exit,level.shop,
    ...(level.extraChargers??[]),...(level.extraWrecks??[]),
    ...(hasLift(state) ? [dockPosition(state.floor)] : [])].filter(Boolean);
  const adjacent = [[-1,0],[1,0],[0,-1],[0,1]]
    .map(([dx,dy]) => ({x:hatch.x+dx,y:hatch.y+dy}))
    .filter(p => p.x>=0 && p.x<COLS && p.y>=0 && p.y<ROWS);
  const penalty = point => level.walls.some(p=>sameCell(p,point))*100
    + machines.some(p=>sameCell(p,point))*60
    + used.some(p=>sameCell(p,point))*40
    + level.hazards.some(p=>sameCell(p,point))*20;
  adjacent.sort((a,b)=>penalty(a)-penalty(b));
  const point = approach ?? adjacent[0];
  if (!point) return;
  used.push(point);

  const surface = document.createElement('canvas');
  surface.width=256;surface.height=256;
  const ink = surface.getContext('2d');
  ink.scale(256,256);
  const dx=hatch.x-point.x,dy=hatch.y-point.y;
  ink.fillStyle='#e7d9b4';
  ink.textAlign='center';ink.textBaseline='middle';
  ink.font='900 .26px Impact, "Arial Narrow", sans-serif';
  ink.fillText(String(destination),.5-dx*.12,.5-dy*.20,.79);
  ink.save();
  ink.translate(.5+dx*.30,.5+dy*.30);
  ink.rotate(Math.atan2(dy,dx));
  ink.beginPath();
  ink.moveTo(-.12,-.042);ink.lineTo(.015,-.042);
  ink.lineTo(.015,-.11);ink.lineTo(.145,0);
  ink.lineTo(.015,.11);ink.lineTo(.015,.042);
  ink.lineTo(-.12,.042);ink.closePath();ink.fill();
  ink.restore();
  // Preserve the workshop's existing stencil and arrow.
  ink.globalCompositeOperation='destination-out';
  ink.fillRect(.10,.705,.80,.018);
  let seed=41*193+hatch.x*31+hatch.y*79;
  for(let i=0;i<170;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const x=(seed%1000)/1000;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const y=(seed%1000)/1000;
    ink.globalAlpha=.25+(i%4)*.15;
    ink.fillRect(x,y,.003+(i%3)*.004,.004+(i%5)*.003);
  }
  ground.save();
  ground.globalAlpha=.78;
  ground.drawImage(surface,boardX(point.x),boardY(point.y),tile,tile);
  ground.restore();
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
function updateLabel() {
  document.querySelector('#position').textContent = `${String(state.x + 1).padStart(2, '0')} : ${String(state.y + 1).padStart(2, '0')}`;
  document.querySelector('#floor-name').textContent=current(state).name;
  document.querySelector('#credits').textContent=`${state.credits} CR`;
  document.querySelector('#score').textContent=`MINÉRIO ${state.score}`;
  const {actions,completedIn,lastAttempt}=current(state);
  document.querySelector('#phase-moves').textContent=actions??0;
  const result=document.querySelector('#phase-move-result');
  result.textContent=lastAttempt
    ?lastAttempt.completedIn==null
      ?`Tentativa anterior incompleta · ${lastAttempt.actions} jogadas`
      :`Tentativa anterior · concluída em ${lastAttempt.completedIn} jogadas`
    :'';
  const completion=document.querySelector('#phase-completion');
  completion.textContent=completedIn==null?'':`Fase concluída em ${completedIn} jogadas`;
  updateEquipmentReadout();
}
function syncVisuals(){visual={x:state.x,y:state.y,turns:state.turns};tracks.x=state.x;tracks.y=state.y;crateVisuals.clear();cargoTransits.length=0;deliveries.length=0;magneticContacts.clear();magneticReleases.length=0;pickups.clear();contactDust=null;shockStarted=-Infinity;energyTransfer=null;stationChargeUsedAt=-Infinity;dockActivatedAt=-Infinity;hatchUnlockSoundPending=false;chargeTransferUntil=0;mineArrival=null;workshopArrival=null;}
let boardHintTimer;
function showBoardHint(message){
  const hint=document.querySelector('#board-hint');
  hint.textContent=message;
  hint.hidden=false;
  clearTimeout(boardHintTimer);
  boardHintTimer=setTimeout(()=>{hint.hidden=true;},4200);
}
function refresh(message){
  if(message){
    status.textContent=message;
    if(/sem carga|iluminada|puxada|removida|Aponte|oficina/i.test(message)){
      showBoardHint(message);
    }
  }
  updateLabel();updateBattery();
  try {localStorage.setItem('minerbot-operation-v1',JSON.stringify({version:4,state}));} catch { /* Play continues without saved progress. */ }
  if(state.over&&!workshop.open)showGameOver();
}
function interactionBusy() {
  return orientationBlocked || state.over || transition !== null || cargoTransits.length>0 || workshopArrival !== null || energyTransfer?.kind==='salvage' || mineArrival !== null || performance.now()-dockActivatedAt<1500;
}
function beginCargoTransfer({cart,origin,portal}){
  cargoTransits.push({cart:structuredClone(cart),origin:{...(crateVisuals.get(cart.id)??origin)},portal,started:performance.now()});
  crateVisuals.delete(cart.id);pickups.delete(cart.id);playSound('portalReady');
}
function beginTransition(before, after, message, portal) {
  cancelLiftDelay();
  state = before;
  prepareFloorArt(after);
  transition = {phase:'depart', started:performance.now(), before, after, message, portal, teleport:before.mine===after.mine||sameCell(portal,current(before).exit)};
  status.textContent = transition.teleport ? 'Teletransporte: convertendo o robô em energia…' : message;
  playSound(transition.teleport ? 'teleportOut' : 'liftHatch');
}
function updateTransition(time) {
  if (!transition) return null;
  let elapsed = time - transition.started;
  if (transition.phase === 'depart' && elapsed >= (transition.teleport ? 1550 : 1150)) {
    state = transition.after;
    transition.phase = 'arrive';
    transition.started = time;
    syncVisuals();
    buildFloor();
    refresh(transition.teleport ? 'Sinal recebido. Reconstituindo o robô…' : transition.message);
    playSound(transition.teleport ? 'teleportIn' : 'liftReady');
    elapsed = 0;
  }
  if (transition.phase === 'arrive' && elapsed >= (transition.teleport ? 1350 : 950)) {
    const {message,before}=transition;
    transition = null;
    refresh(message);
    if(state.mine===1 && state.floor===39 && before.floor===38){
      showBoardHint('Use o teletransporte para voltar à Base. Leve o perfurador com 4 cargas para as próximas barreiras.');
    }else if(state.mine===1 && [42,46,48].includes(state.floor) && current(state).fragile?.length){
      showBoardHint('Aponte o perfurador para a pedra rachada e avance. A fase 40 tem teletransporte para a Base.');
    }else if(current(state).requiresMagneticDelivery&&!current(state).completedIn){
      showBoardHint(state.floor===9?'Una as caixas pelos LEDs verdes. O encaixe quadrado está à venda na oficina.':'Una as caixas pelos LEDs verdes e use o encaixe quadrado para mover o par.');
    }else if(state.mine===1&&state.floor===9&&before.floor===8){
      showBoardHint('Encaixe quadrado à venda na oficina, ao lado do dock.');
    }else if(state.mine===1&&state.floor===10&&before.floor===9){
      showBoardHint('Use o encaixe quadrado para puxar a caixa para fora da borda.');
    }
    return null;
  }
  if (transition.teleport) {
    const departing = transition.phase === 'depart';
    const approach = departing ? liftEase(elapsed,0,260) : 1;
    const dissolve = departing ? liftEase(elapsed,300,1000) : 1-liftEase(elapsed,180,1000);
    return {
      x:departing ? transition.before.x+(transition.portal.x-transition.before.x)*approach : state.x,
      y:departing ? transition.before.y+(transition.portal.y-transition.before.y)*approach : state.y,
      scale:1, alpha:1, fade:0, dissolve, elapsed, departing,
      beam:departing ? liftEase(elapsed,180,300) : 1-liftEase(elapsed,1050,300),
    };
  }
  if (transition.phase === 'depart') {
    const approach = liftEase(elapsed, 0, 260);
    const sink = liftEase(elapsed, 260, 760);
    return {
      x:transition.before.x + (transition.portal.x - transition.before.x) * approach,
      y:transition.before.y + (transition.portal.y - transition.before.y) * approach,
      scale:1 - sink * .93, alpha:1 - sink,
      fade:liftEase(elapsed, 940, 210),
    };
  }
  const rise = liftEase(elapsed, 90, 700);
  return {x:state.x,y:state.y,scale:.07 + .93 * rise,alpha:rise,fade:1 - liftEase(elapsed,0,220)};
}
function move(dx,dy){
  if (interactionBusy()) return;
  const wasAtWorkshop=atWorkshop(state);
  const destination = {x:state.x + dx,y:state.y + dy};
  const changingRoom = sameCell(destination,current(state).down) || sameCell(destination,current(state).up) || sameCell(destination,current(state).exit);
  if(energyTransfer?.kind==='station'&&!sameCell(destination,current(state).charger)){
    // A blocked attempt keeps the session alive; cancel only after moving off.
    updateEnergyTransfer(performance.now());
  }
  const before = changingRoom ? structuredClone(state) : null;
  const previousMine = state.mine;
  const previousFloor = state.floor;
  const wasDownOpen = downHatchOpen(state);
  const wasOnLift = canUseLift(state);
  const wasDockActive = dockActive(state);
  const {x, y} = state;
  const level = current(state);
  const linked = linkedCrate(state);
  const movingCrate = linked || level.crates.find(crate => crate.x === x + dx && crate.y === y + dy);
  const carts=level.crates.map(cart=>({cart,empty:cart.empty,bonds:Object.values(cart.bonds??{}),origin:{...(crateVisuals.get(cart.id)??cart)}}));
  const deposits = level.looseOre;
  const wasPaid = state.paid.length;
  const wreck = level.wreck;
  const previousCharge = wreck?.charge;
  const previousMoves = state.moves;
  const previousCharges = level.charges;
  const previousRocks = level.fragile?.length;
  let brokenTool;
  const message = step(state, dx, dy, {crateBusy:crateAnimating,onToolBreak:tool=>{brokenTool=tool;},onCargoTransfer:beginCargoTransfer});
  if(level.fragile?.length < previousRocks){
    buildFloor();
    playSound('drill');
  }
  if(state.x!==x||state.y!==y||state.floor!==previousFloor||state.mine!==previousMine){
    tracks.heading=Math.atan2(dx,-dy);
  }
  if (state.mine !== previousMine || state.floor !== previousFloor) {
    if(brokenTool){
      openWorkshop(brokenTool);
      refresh(message);
    }
    beginTransition(before, state, message, destination);
    return;
  }
  if(energyTransfer?.kind==='station'&&!sameCell(state,level.charger)){
    energyTransfer=null;
    updateBattery();
  }
  const unloaded=carts.filter(({cart,empty})=>cart.empty&&(!empty||
    (state.paid.length>wasPaid&&deposits?.some(deposit=>sameCell(deposit,cart)))));
  for(const {cart,empty,origin} of carts){
    if(empty&&!cart.empty)startPickup(cart,origin,deposits,level);
  }
  const delivered=unloaded.length>0;
  recordMagneticContacts(carts,movingCrate);
  if (!wasDownOpen && downHatchOpen(state)) {
    hatchOpenedAt = performance.now();
    hatchUnlockSoundPending = true;
  }
  for(const {cart,origin} of unloaded)startDelivery(cart,origin,linked?null:{dx,dy});
  if(delivered&&movingCrate&&!linked){
    const {origin}=carts.find(({cart})=>cart===movingCrate);
    contactDust={x:origin.x-dx*.5,y:origin.y-dy*.5,dx,dy,started:performance.now()};
    playSound('metalContact');
  }
  if(level.charges < previousCharges)stationChargeUsedAt=performance.now();
  const salvaged = wreck && wreck.charge < previousCharge;
  const moved = state.x !== x || state.y !== y;
  const shocked=moved&&level.hazards.some(point=>sameCell(state,point));
  if(shocked){shockStarted=performance.now();playSound('surge');}
  if (moved && !state.over && (salvaged || canCharge(state))) {
    const consumed=level.hazards.some(p=>sameCell(p,state))?2:1;
    const startMoves=salvaged?Math.min(MAX_ENERGY,previousMoves+consumed):state.moves;
    const targetMoves=salvaged?state.moves:0;
    const count=startMoves-targetMoves;
    if(count>0){
      energyTransfer={kind:salvaged?'salvage':'station',started:performance.now(),duration:650+count*48,
        startMoves,endMoves:targetMoves,displayMoves:startMoves,count,
        wreck:salvaged?wreck:null,startCharge:previousCharge,applied:0};
      if(salvaged)chargeTransferUntil=energyTransfer.started+energyTransfer.duration;
    }
  }
  if (salvaged && !energyTransfer) chargeTransferUntil = performance.now() + 1050;
  if (wreck && !near(state, wreck)) chargeTransferUntil = 0;

  if (state.over || !canUseLift(state)) cancelLiftDelay();
  if(brokenTool){
    openWorkshop(brokenTool);
    refresh(message);
    return;
  }
  const enteredLift = !state.over && !wasOnLift && canUseLift(state);
  if (enteredLift) {
    if(!wasDockActive){dockActivatedAt=performance.now();dockActivationFloor=state.floor;}
    startLiftDelay(!wasDockActive);
  }
  refresh(message);
  if (state.over) return;
  if(!wasAtWorkshop&&atWorkshop(state)){
    workshopArrival={started:performance.now(),x:visual.x,y:visual.y};
    playSound('move');
    return;
  }
  if (enteredLift) status.textContent = 'Plataforma acionada. O painel já vai abrir.';
  else if (!linked && linkedCrate(state)) playSound('connect');
  else if (state.x === x && state.y === y) {
    if(/^(Lado bloqueado|Entre na oficina|Separe as caixas|Portal de chegada ocupado|Sem espaço livre ao lado|Minério no caminho)/.test(message)){showBoardHint(message);playSound('pushDenied');}
    else playSound('bump');
  }
  else if (salvaged) playSound('salvage');
  else if (shocked) return;
  else if (!delivered && !(level.fragile?.length < previousRocks)) playSound(movingCrate ? 'push' : 'move');
}
function rotate(direction=1){
  if (interactionBusy()) return;
  const previous=state.turns;
  const previousLink=linkedCrate(state);
  let brokenTool;
  const message=rotateWorld(state,direction,{crateBusy:crateAnimating,onToolBreak:tool=>{brokenTool=tool;}});
  if(previous!==state.turns){
    // Keep each quarter turn in the requested direction across the 0° wrap.
    visual.turns+=state.turns-previous-direction;
    if(energyTransfer?.kind==='station')energyTransfer=null;
    playSound('turn');
    if(linkedCrate(state)&&linkedCrate(state)!==previousLink)playSound('connect');
  }
  if(brokenTool)openWorkshop(brokenTool);
  refresh(message);
}
function describeCrate(crate){
  playSound('inspect');
  const fit=contactFit({...state,crate});
  const ore=crate.empty?'Caçambinha vazia. Passe sobre minério solto para carregar.':`${ORES[crate.ore]?.name ?? 'Minério'} · ${crate.value} CR.`;
  status.textContent=crate.linked?`${ore} Caixa conectada.`:fit?`${ore} Ferramenta ${TOOL_NAMES[fit.tool]}, encaixe ${TOOL_NAMES[fit.socket]}.`:ore;
}
const workshop=document.querySelector('#workshop-dialog');
const workshopMessage=document.querySelector('#workshop-message');
const workshopBag=document.querySelector('#workshop-bag');
const carryBag=document.querySelector('#carry-bag');
const workshopCatalog=document.querySelector('#workshop-catalog');
const workshopSlots=document.querySelector('#workshop-slots');
const workshopBlueprint=document.querySelector('#workshop-blueprint');
const workshopRepair=document.querySelector('#workshop-repair');
const workshopClose=document.querySelector('#workshop-close');
const workshopSelection=document.querySelector('#workshop-selection');
const slotSides=['Direita','Traseira','Esquerda'];
let selectedTool=null;
let breakNotice=null;
let robotInventoryOpen=false;

function makeEquipmentButton(label,action,disabled=false){
 const button=document.createElement('button');
 button.type='button';
 button.textContent=label;
 button.disabled=disabled;
 button.addEventListener('click',action);
 return button;
}
function toolLabel(tool){
 return tool?`${TOOLS[tool.type].symbol} ${TOOLS[tool.type].name}`:'Vazio';
}
function isSpecial(tool){
 return tool?.uses>0&&TOOLS[tool.type].special;
}
const toolButtons=Array.from({length:3},(_,slot)=>makeEquipmentButton('',()=>activateTool(slot)));
toolsReadout.append(...toolButtons);
function updateEquipmentReadout(){
 state.equipment.slots.forEach((tool,slot)=>{
  const button=toolButtons[slot];
  button.textContent=`${slot+1} · ${toolLabel(tool)}`;
  button.append(makeToolLeds(tool));
  button.setAttribute('aria-label',tool?`${slot+1} · ${toolLabel(tool)}, ${tool.type==='magnet'?'permanente, 5 LEDs por passo com carga':`${tool.uses} de ${toolCapacity(tool.type)} LEDs`}`:`${slot+1} · Vazio`);
  button.disabled=!isSpecial(tool);
 });
}
function makeToolLeds(tool){
 const leds=document.createElement('span');
 leds.className='tool-leds';
 leds.setAttribute('aria-hidden','true');
 if(tool?.type==='magnet'){leds.textContent='∞';return leds;}
 if(tool)for(let i=0;i<toolCapacity(tool.type);i++){
  const led=document.createElement('i');
  led.classList.toggle('lit',i<tool.uses);
  leds.append(led);
 }
 return leds;
}
function groundToolIcon({type,uses}){
 // Os encaixes usam recortes da imagem do robô. Um canvas criado antes da carga ficaria vazio no cache.
 if(!ready&&originalRobotTools.includes(type))return null;
 const key=type+':'+Boolean(uses);
 if(!groundArt.has(key))groundArt.set(key,makeWorkshopIcon(type,!uses));
 return groundArt.get(key);
}
function makeWorkshopIcon(type,broken=false){
 const icon=document.createElement('canvas');
 icon.width=icon.height=96;
 icon.setAttribute('aria-hidden','true');
 const surface=icon.getContext('2d');
 drawToolIcon(surface,type,96);
 if(broken)drawToolCrack(surface,96);
 return icon;
}
function purchaseWorkshopTool(type){
 const issue=buyTool(state,type);
 if(issue){
  workshopMessage.textContent=issue;
  playSound('pushDenied');
  return;
 }
 selectedTool=null;
 workshopMessage.textContent='Compra concluída. Ferramenta adicionada ao inventário do robô.';
 playSound('equip');
 refresh();
 renderWorkshop();
 (Array.from(workshopCatalog.children).find(button=>!button.disabled&&button.title.startsWith('Comprar '+TOOLS[type].name))??workshop.querySelector('#workshop-open-robot')).focus();
}
function selectWorkshopCell(group,index){
 const tool=state.equipment[group][index];
 if(selectedTool){
  const from=selectedTool;
  selectedTool=null;
  if(group!==from.group||index!==from.index){
   let brokenTool;
   const result=swapTools(state,from.group,from.index,group,index,{onToolBreak:tool=>{brokenTool=tool;}});
   if(brokenTool){
    openWorkshop(brokenTool);
    refresh(result);
    return;
   }
   workshopMessage.textContent=result;
   playSound(result?'pushDenied':'equip');
   refresh();
  }
 }else if(tool){
  playSound('uiMove');
  selectedTool={group,index};
  workshopMessage.textContent='';
 }
 renderWorkshop(group,index);
}
function renderWorkshop(focusGroup,focusIndex){
 document.querySelector('#workshop-balance').textContent=`${state.credits} CR`;
 const inventory=[];
 const slots=state.equipment.slots;
 const carry=breakNotice?[]:state.equipment.carry;
 const lastToolSlot=linkedCrate(state)?.lastToolSlot??linkedGround(state)?.magnetSlot;
 for(const [group,container] of [['slots',workshopSlots],['carry',carryBag],['bag',workshopBag]]){
  const items=group==='slots'?slots:group==='carry'?carry:inventory;
  const buttons=items.map((tool,index)=>{
   const position=group==='slots'?slotSides[index]:group==='carry'?`Reserva portátil ${index+1}`:`Estoque local ${index+1}`;
   const pending=group==='slots'&&index===lastToolSlot;
   const label=tool?`${position}, ${TOOLS[tool.type].name}, ${tool.type==='magnet'?'permanente, 5 LEDs por passo com carga':pending?'acoplada com zero LEDs':tool.uses?`${tool.uses} de ${toolCapacity(tool.type)} LEDs`:'quebrada'}`:`${position}, vazio`;
   const button=makeEquipmentButton('',()=>selectWorkshopCell(group,index),Boolean(breakNotice));
   button.setAttribute('aria-label',label);
   button.title=label;
   button.setAttribute('aria-pressed',String(selectedTool?.group===group&&selectedTool.index===index));
   button.classList.toggle('tool-just-broke',group==='slots'&&breakNotice?.slot===index);
   if(tool)button.append(makeWorkshopIcon(tool.type,!tool.uses&&!pending),makeToolLeds(tool));
   return button;
  });
  container.replaceChildren(...buttons);
  if(group===focusGroup)buttons[focusIndex]?.focus({preventScroll:true});
 }
 if(!breakNotice&&!robotInventoryOpen){
  const offers=Object.entries(TOOLS).map(([type,{name,price}])=>{
   const issue=toolPurchaseIssue(state,type);
   const button=makeEquipmentButton('',()=>purchaseWorkshopTool(type),Boolean(issue));
   const label=`Comprar ${name} por ${price} CR${issue?`. ${issue}`:''}`;
   button.setAttribute('aria-label',label);
   button.title=label;
   const details=document.createElement('span');
   const cost=document.createElement('small');
   cost.textContent=`${price} CR`;
   details.append(name,cost);
   button.append(makeWorkshopIcon(type),details);
   return button;
  });
  workshopCatalog.replaceChildren(...offers);
 }
 const tool=selectedTool&&(selectedTool.group==='slots'?slots:selectedTool.group==='carry'?carry:inventory)[selectedTool.index];
 const pending=selectedTool?.group==='slots'&&selectedTool.index===lastToolSlot;
 const cost=tool&&!pending?repairPrice(tool):0;
 const condition=tool?.type==='magnet'?' · 5 LEDs por passo com carga':pending?' · Ainda acoplada':tool&&!tool.uses?' · Quebrada':'';
 workshopSelection.textContent=tool?`${TOOLS[tool.type].name}${condition}`:'Selecione uma ferramenta e depois outro espaço para movê-la.';
 workshopRepair.textContent=cost?`Reparar · ${cost} CR`:'Reparar';
 workshopRepair.hidden=tool?.type==='magnet'||Boolean(breakNotice)||!robotInventoryOpen||!atWorkshop(state);
 workshopRepair.disabled=Boolean(breakNotice)||!robotInventoryOpen||!atWorkshop(state)||!cost||cost>state.credits;
 document.querySelector('#drop-controls').hidden=!robotInventoryOpen||!tool;

 const blueprint=workshopBlueprint.getContext('2d');
 const size=workshopBlueprint.width;
 blueprint.clearRect(0,0,size,size);
 blueprint.save();
 blueprint.translate(size/2,size/2);
 if(image.naturalWidth){
  drawRobotSprite(blueprint,size*.82);
  drawEquipmentOnRobot(blueprint,size*.82);
 }
 blueprint.restore();
}
function openRobotInventory(){
 if(!ready||interactionBusy()||dialog.open||phaseDialog.open||overDialog.open||workshop.open)return;
 openWorkshop(null,true);
}
document.querySelector('#open-inventory-mobile').addEventListener('click',()=>{
 if(!ready||interactionBusy()||dialog.open||phaseDialog.open||overDialog.open||workshop.open)return;
 inventoryFromMenu=true;
 setFloatingMenu(false);
 openRobotInventory();
});
function openWorkshop(brokenTool,inventoryOnly=false){
 if(dialog.open||phaseDialog.open||overDialog.open)return;
 if(!brokenTool&&(workshop.open||interactionBusy()||(!inventoryOnly&&!atWorkshop(state))))return;
 robotInventoryOpen=inventoryOnly&&!brokenTool;
 workshop.toggleAttribute('data-portable',robotInventoryOpen);
 document.querySelector('#workshop-title').textContent=robotInventoryOpen?'Inventário':'Oficina';
 document.querySelector('#workshop-balance').hidden=robotInventoryOpen;
 breakNotice=brokenTool??null;
 selectedTool=brokenTool?{group:'slots',index:brokenTool.slot}:null;
 if(brokenTool)cancelLiftDelay();
 workshopMessage.textContent=brokenTool?'A ferramenta continua encaixada. Visite uma oficina para repará-la.':'';
 document.querySelector('#workshop-controls').hidden=Boolean(brokenTool);
 document.querySelector('#carry-inventory').hidden=Boolean(brokenTool)||!robotInventoryOpen;
 workshop.querySelector('.workshop-schematic').hidden=!robotInventoryOpen&&!brokenTool;
 workshop.querySelector('.workshop-repair').hidden=!robotInventoryOpen;
 document.querySelector('#workshop-inventory').hidden=Boolean(brokenTool)||robotInventoryOpen;
 renderWorkshop();
 if(!workshop.open)workshop.showModal();
 if(!brokenTool)refresh();
 playSound('uiOpen');
 (brokenTool?workshopClose:robotInventoryOpen?workshopSlots.children[2]:workshopCatalog.querySelector('button:not(:disabled)')??document.querySelector('#workshop-open-robot')).focus();
}
document.querySelector('#workshop-open-robot').addEventListener('click',()=>{
 if(!workshop.open||breakNotice)return;
 robotInventoryOpen=true;
 workshop.setAttribute('data-portable','');
 document.querySelector('#workshop-title').textContent='Inventário';
 document.querySelector('#workshop-balance').hidden=true;
 document.querySelector('#carry-inventory').hidden=false;
 workshop.querySelector('.workshop-schematic').hidden=false;
 workshop.querySelector('.workshop-repair').hidden=false;
 document.querySelector('#workshop-inventory').hidden=true;
 renderWorkshop('slots',2);
});
workshopRepair.addEventListener('click',()=>{
 if(!selectedTool)return;
 const {group,index}=selectedTool;
 workshopMessage.textContent=repairTool(state,group,index);
 playSound('repair');
 refresh();
 renderWorkshop(group,index);
});
document.querySelector('#drop-controls').addEventListener('click',event=>{
 const button=event.target.closest('button[data-direction]');
 if(!button||!selectedTool)return;
 const [screenX,screenY]=button.dataset.direction.split(',').map(Number);
 const [dx,dy]=landscape?[screenY,-screenX]:[screenX,screenY];
 const result=dropTool(state,selectedTool.group,selectedTool.index,dx,dy);
 workshopMessage.textContent=result||'Ferramenta deixada no chão.';
 if(!result){selectedTool=null;refresh();}
 renderWorkshop();
});
workshopClose.addEventListener('click',()=>workshop.close());
workshop.addEventListener('close',()=>{
 const returnToMenu=inventoryFromMenu;
 inventoryFromMenu=false;
 breakNotice=null;
 robotInventoryOpen=false;
 workshop.removeAttribute('data-portable');
 playSound('uiBack');
 if(state.over)showGameOver();
 else if(returnToMenu){setFloatingMenu(true);document.querySelector('#open-inventory-mobile').focus({preventScroll:true});}
 else canvas.focus({preventScroll:true});
});

function controlWorkshop(input){
 if(breakNotice){
  if(input.confirm||input.cancel)workshop.close();
  return;
 }
 const focused=document.activeElement;
 if(input.cancel){
  if(selectedTool){
   playSound('uiBack');
   selectedTool=null;
   workshopMessage.textContent='';
   const group=workshopBag.contains(focused)?'bag':carryBag.contains(focused)?'carry':'slots';
   const buttons=group==='bag'?workshopBag.children:group==='carry'?carryBag.children:workshopSlots.children;
   const index=Array.from(buttons).indexOf(focused);
   renderWorkshop(group,index<0?2:index);
  }else workshop.close();
  return;
 }

 const [right,bottom,left]=workshopSlots.children;
 const rows=robotInventoryOpen?[[left,right],[bottom],Array.from(carryBag.children)]:[];
 if(!robotInventoryOpen&&workshopBag.children.length)rows.push(Array.from(workshopBag.children));
 const offers=robotInventoryOpen?[]:Array.from(workshopCatalog.children);
 for(const row of [offers.slice(0,3),offers.slice(3)]){
  const available=row.filter(button=>!button.disabled);
  if(available.length)rows.push(available);
 }
 if(!workshopRepair.disabled)rows.push([workshopRepair]);
 if(robotInventoryOpen&&!document.querySelector('#drop-controls').hidden)rows.push(Array.from(document.querySelectorAll('#drop-controls button')));
 if(!robotInventoryOpen)rows.push([document.querySelector('#workshop-open-robot')]);
 rows.push([workshopClose]);
 let target=focused;
 if(input.move){
  const [dx,dy]=input.move;
  const rowIndex=rows.findIndex(row=>row.includes(focused));
  if(rowIndex<0)target=rows[0][0];
  else if(dx){
   const row=rows[rowIndex];
   target=row[row.indexOf(focused)+dx]??focused;
  }else{
   const row=rows[rowIndex+dy];
   if(row){
    const center=button=>{
     const rect=button.getBoundingClientRect();
     return rect.left+rect.width/2;
    };
    const x=center(focused);
    target=row.reduce((nearest,button)=>Math.abs(center(button)-x)<Math.abs(center(nearest)-x)?button:nearest);
   }
  }
  if(target!==focused){target.focus();playSound('uiMove');}
 }
 if(input.confirm)(rows.some(row=>row.includes(target))?target:rows[0][0]).click();
}

function activateTool(slot){
 if(!ready||interactionBusy()||workshop.open||dialog.open||phaseDialog.open||overDialog.open)return;
 const level=current(state);
 const wasDownOpen=downHatchOpen(state);
 const carts=level.crates.map(cart=>({cart,empty:cart.empty,bonds:Object.values(cart.bonds??{}),origin:{...(crateVisuals.get(cart.id)??cart)}}));
 const deposits=level.looseOre;
 const previousActions=level.actions;
 const previousCharges=level.charges;
 const tool=state.equipment.slots[slot];
 const position={x:state.x,y:state.y};
 let brokenTool;
 const message=useTool(state,slot,{crateBusy:crateAnimating,onToolBreak:tool=>{brokenTool=tool;},onCargoTransfer:beginCargoTransfer});
 if(level.charges<previousCharges)stationChargeUsedAt=performance.now();
 if(!sameCell(state,position)){
  tracks.heading=Math.atan2(state.x-position.x,position.y-state.y);
  if(energyTransfer?.kind==='station')energyTransfer=null;
  if(level.hazards.some(p=>sameCell(p,state))){shockStarted=performance.now();playSound('surge');}
 }
 for(const {cart,empty,origin} of carts){
  if(empty&&!cart.empty)startPickup(cart,origin,deposits,level);
 }
 const unloaded=carts.filter(({cart,empty})=>!empty&&cart.empty);
 for(const {cart,origin} of unloaded)startDelivery(cart,origin);
 if(!wasDownOpen&&downHatchOpen(state)){
  hatchOpenedAt=performance.now();
  hatchUnlockSoundPending=true;
 }
 if(level.actions!==previousActions){
  playSound(tool.type);
  recordMagneticContacts(carts);
 }else{if(/^(Separe as caixas|Portal de chegada ocupado|Sem espaço livre ao lado|Minério no caminho)/.test(message))showBoardHint(message);playSound('pushDenied');}
 if(brokenTool)openWorkshop(brokenTool);
 refresh(message);
}

const dialog = document.querySelector('#lift-dialog');
const liftFloors = document.querySelector('#lift-floors');
const liftMessage = document.querySelector('#lift-message');

function cancelLiftDelay() {
  if (liftTimer === null) return;
  clearTimeout(liftTimer);
  liftTimer = null;
  status.textContent = 'Abertura do painel cancelada.';
}
function startLiftDelay(activating=false) {
  playSound(activating?'dockOn':'liftStart');
  liftTimer = setTimeout(() => {
    liftTimer = null;
    updateLabel();
    if (canUseLift(state) && !overDialog.open) openLift();
  }, LIFT_DELAY_MS);
}
function renderLiftFloors() {
  document.querySelector('#lift-floor').textContent = String(state.floor + 1).padStart(2, '0');
  document.querySelector('#lift-balance').textContent = `${state.credits} CR`;

  const keys = document.createDocumentFragment();
  for (const floor of DOCK_FLOORS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.floor = floor;
      const number = document.createElement('strong');
      number.textContent = floor === 0 ? 'Base' : String(floor + 1).padStart(2, '0');
      button.append(number);

      const currentFloor = floor === state.floor;
      const available = floor < state.floors.length;
      const powered = available && dockActive(state,floor);
      button.disabled = currentFloor || !powered;
      let description;
      if (currentFloor) {
        button.setAttribute('aria-current', 'true');
        description = 'andar atual';
      } else if (powered) {
        const leds = liftEnergyCost(state.floor, floor);
        const cost = document.createElement('span');
        cost.textContent = `${leds} ${leds === 1 ? 'LED' : 'LEDs'}`;
        button.append(cost);
        description = cost.textContent;
      } else {
        description = 'dock desativado';

      }
      button.setAttribute('aria-label', `${floor === 0 ? "Base" : "Andar " + (floor + 1)}, ${description}`);
      keys.append(button);
  }
  liftFloors.replaceChildren(keys);

}
function openLift() {
  if (interactionBusy() || !dockActive(state) || state.over || dialog.open || workshop.open || liftTimer !== null) return;
  if (!canUseLift(state)) {
    status.textContent = 'Entre no dock de teletransporte para escolher um andar.';
    playSound('inspect');
    return;
  }
  renderLiftFloors();
  liftMessage.textContent = '';
  dialog.showModal();
  status.textContent = 'Painel de teletransporte pronto.';
  playSound('liftReady');
}
document.querySelector('#lift-close').addEventListener('click',()=>{playSound('uiBack');dialog.close();});
liftFloors.addEventListener('click', event => {
  const button = event.target.closest('button[data-floor]');
  if (!button || button.disabled) return;
  if (interactionBusy()) return;
  const before = structuredClone(state);
  const previous = state.floor;
  let brokenTool;
  const message = travel(state, Number(button.dataset.floor),{onToolBreak:tool=>{brokenTool=tool;}});
  if (previous !== state.floor) {
    dialog.close();
    if(brokenTool){
      openWorkshop(brokenTool);
      refresh(message);
    }
    beginTransition(before,state,message,dockPosition(before.floor));
    return;
  } else {
    playSound('bump');
    liftMessage.textContent = message;
  }
  refresh(message);
});
const overDialog=document.querySelector('#restart-dialog');
const phaseDialog=document.querySelector('#phase-dialog');
const phaseButtons=document.querySelector('#phase-buttons');
const campaignGuide=document.querySelector('#campaign-guide');

function renderCampaignGuide(){
  const {floors}=newGame();
  const number=index=>String(index+1).padStart(2,'0');
  const phases=matches=>floors.flatMap((level,index)=>matches(level,index)?[number(index)]:[]).join(', ');
  const sections=[
    ['Oficinas', floors.flatMap((level,index)=>level.shop?[
      `${level.name} — coluna ${level.shop.x+1}, linha ${level.shop.y+1}${index===0?' (na Base)':' (acima do dock de teletransporte)'}.`
    ]:[])],
    ['Ferramentas à venda nas oficinas', Object.entries({
      bar:'Acopla e puxa caixas com encaixe quadrado.',
      ball:'Acopla e puxa caixas com encaixe redondo.',
      spike:'Acopla e puxa caixas com encaixe triangular.',
      light:'Ilumina uma fase escura.',
      magnet:'Acopla automaticamente a caixas e ferramentas. Não quebra. Cada passo com a carga custa 5 LEDs da bateria. Gire para soltar.',
      drill:'Avance contra uma rocha frágil com a broca apontada para ela.',
    }).map(([type,description])=>`${TOOLS[type].name} · ${TOOLS[type].price} CR. ${description}`)],
    ['Mudanças de regra e de desafio', [
      `Fases ${phases(level=>level.wreck)} — recupere LEDs da bateria ao passar ao lado de um destroço.`,
      `Fases ${phases(level=>!level.charger)} — sem estação de recarga.`,
      'A partir da fase 11, as estações comuns oferecem uma recarga; docks oferecem duas.',
      `Fases ${phases(level=>level.looseOre?.length)} — passe uma caixa vazia sobre o minério solto antes de entregar a carga.`,
      `Fases ${DOCK_FLOORS.slice(1).map(number).join(', ')} — pise no dock e escolha Base. Para voltar, selecione a fase no dock da Base. A viagem custa até 10 LEDs.`,
      `Fases ${phases(level=>level.requiresMagneticDelivery)} — a entrega exige duas caixas unidas pelas faces com LEDs verdes. Use o encaixe quadrado para mover o par.`,
      'Fase 11 — use o encaixe quadrado para puxar a caixa vazia para fora da borda.',
      `Fases ${phases(level=>level.dark)} — iluminação reduzida. Uma lanterna instalada pode iluminar a fase.`,
      `A partir da fase ${number(floors.findIndex(level=>level.hazards.length))} — há pisos eletrificados. Entrar neles custa pelo menos 2 LEDs.`,
      `Fases ${phases(level=>level.required.length>1)} — duas entregas por fase.`,
      `A partir da fase ${number(floors.findIndex(level=>level.fragile?.length))} — rochas frágeis que podem ser removidas com o perfurador.`,
      `Fase ${phases(level=>level.exit)} — as entregas abrem a porta para a entrada da Mina 2.`,
    ]],
  ];
  const content=document.querySelector('#campaign-guide-content');
  for(const [title,entries] of sections){
    const heading=document.createElement('h3');heading.textContent=title;
    const list=document.createElement('ul');
    for(const entry of entries){
      const item=document.createElement('li');item.textContent=entry;list.append(item);
    }
    content.append(heading,list);
  }
}
renderCampaignGuide();

function openPhaseDialog(showGuide){
  if(interactionBusy()&&!state.over)return;
  cancelLiftDelay();dialog.close();overDialog.close();
  const floors=state.mine===1?state.floors:newGame().floors;
  const fragment=document.createDocumentFragment();
  for(const [index,level]of floors.entries()){
    const button=document.createElement('button');button.type='button';button.dataset.phase=index;
    button.setAttribute('aria-label',`Fase ${level.name.replace(' · ',' — ')}`);
    if(state.mine===1&&state.floor===index)button.setAttribute('aria-current','true');
    const number=document.createElement('strong');number.textContent=String(index+1).padStart(2,'0');
    const name=document.createElement('span');name.textContent=level.name.replace(/^\d+\s*·\s*/,'');
    button.append(number,name);fragment.append(button);
  }
  campaignGuide.open=showGuide;
  phaseButtons.replaceChildren(fragment);phaseDialog.showModal();playSound('uiOpen');
  const focusTarget=showGuide?campaignGuide.querySelector('summary'):phaseButtons.querySelector('[aria-current="true"]');
  focusTarget?.focus({preventScroll:true});
  phaseDialog.scrollTop=0;
}
document.querySelector('#open-phases').addEventListener('click',()=>openPhaseDialog(false));
document.querySelector('#open-progression').addEventListener('click',()=>openPhaseDialog(true));
document.querySelector('#close-phases').addEventListener('click',()=>{phaseDialog.close();playSound('uiBack');});
phaseButtons.addEventListener('click',event=>{
  const button=event.target.closest('button[data-phase]');if(!button)return;
  let brokenTool;
  const message=inspectFloor(state,Number(button.dataset.phase),{onToolBreak:tool=>{brokenTool=tool;}});
  if(!state.inspection){document.querySelector('#phase-note').textContent=message;return;}
  transition=null;cancelLiftDelay();gameOverStarted=null;gameOverOverlay.hidden=true;
  tracks.angle=tracks.heading=tracks.roll=0;syncVisuals();buildFloor();refresh(message);
  phaseDialog.close();canvas.focus({preventScroll:true});playSound('liftReady');
  if(brokenTool)openWorkshop(brokenTool);
});
const gameOverOverlay=document.querySelector('#game-over');
document.querySelector('#reset-phase').addEventListener('click',()=>{
  transition=null;cancelLiftDelay();pointer=null;
  let brokenTool;
  const message=restartFloor(state,{onToolBreak:tool=>{brokenTool=tool;}});
  gameOverStarted=null;gameOverOverlay.hidden=true;
  phaseDialog.close();overDialog.close();dialog.close();
  tracks.angle=tracks.heading=tracks.roll=0;
  syncVisuals();hatchOpenedAt=-Infinity;buildFloor();refresh(message);
  canvas.focus({preventScroll:true});playSound('liftReady');
  if(brokenTool)openWorkshop(brokenTool);
});
overDialog.addEventListener('cancel',e=>e.preventDefault());
function showGameOver(){
  dialog.close();overDialog.close();cancelLiftDelay();pointer=null;
  energyTransfer=null;chargeTransferUntil=0;
  if(gameOverStarted!==null)return;
  gameOverStarted=performance.now();
  gameOverOverlay.hidden=false;
  status.textContent='Game Over. Bateria esgotada. Selecione Restart para começar uma nova partida.';
  playSound('powerDown');
  document.querySelector('#restart').focus({preventScroll:true});
}
function restart(){
  setFloatingMenu(false);
  transition=null;cancelLiftDelay();gameOverStarted=null;gameOverOverlay.hidden=true;
  tracks.angle=tracks.heading=tracks.roll=0;
  state=newGame();overDialog.close();dialog.close();syncVisuals();buildFloor();
  refresh('Nova operação. Leve a primeira caixa ao coletor para obter créditos.');
  canvas.focus({preventScroll:true});
  playSound('powerOn');
}
document.querySelector('#restart').addEventListener('click',restart);
document.querySelector('#confirm-restart').addEventListener('click',restart);
document.querySelector('#continue').addEventListener('click',()=>overDialog.close());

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

const trackSurface=document.createElement('canvas');
let trackArtKey='';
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
function drawEnvironment(time,rockAt){
  if(hatchUnlockSoundPending && time >= hatchOpenedAt){hatchUnlockSoundPending=false;playSound('portalReady');}
  const level = current(state);
  if (hasLift(state)) drawDock(time);
  if (hasUpHatch(state)) drawHatch(level.up,true,1);
  if (hasDownHatch(state)) {
    const progress=downHatchOpen(state)?liftEase(time-hatchOpenedAt,0,900):0;
    drawHatch(level.down,false,progress);
  }
  if (liftTimer !== null && !networkDockImage.naturalWidth) {
    const dock = dockPosition(state.floor);
    const x = boardX(dock.x);
    const y = boardY(dock.y);

    ctx.fillStyle = `rgba(245, 187, 90, ${.55 + Math.sin(time / 145) * .35})`;
    ctx.fillRect(x + tile * .08, y + tile * .07, tile * .15, tile * .035);
    ctx.fillRect(x + tile * .77, y + tile * .07, tile * .15, tile * .035);
  }
  if(level.shop){
    if(state.mine===1&&state.floor===0)drawReserveBerths();
    drawWorkshop(level.shop);
  }
  for(const deposit of level.looseOre??[])drawOrePile(deposit);
  for(const {deposit,started} of pickups.values()){
    const gathered=liftEase(time-started,PICKUP.gather,PICKUP.filled-PICKUP.gather);
    if(gathered<1)drawOrePile(deposit,1-gathered*.72,1-gathered);
  }
  if (level.collector) drawStation(level.collector, 1, '#e9ba61');
  if(level.charger)drawChargingPlatform(level.charger,level.charges,time,false,
    level.extraChargers ? stationUsage.get(level.charger) ?? -Infinity : stationChargeUsedAt);
  for(const pad of level.extraChargers??[])drawChargingPlatform(pad,pad.charges,time,false,stationUsage.get(pad)??-Infinity);
  if (level.exit) drawHatch(level.exit,false,mineExitOpen(state)?1:0,'EXIT');
  const hasPipeArt=level.pipes && pipeStraight.naturalWidth && pipeElbow.naturalWidth;
  for (const p of level.hazards) if(!p.pipe || !hasPipeArt)drawHazard(p, time);
  for(const p of level.walls){
    if(p.pipe && hasPipeArt)continue;
    const x=boardX(p.x),y=boardY(p.y);
    if (rockImage.naturalWidth) {
      ctx.save();
      ctx.translate(x + tile / 2, y + tile / 2);
      ctx.rotate(((p.x * 7 + p.y * 3) % 5 - 2) * .18 + (p.rotation ?? 0) * Math.PI / 180);
      ctx.scale((p.x + p.y) % 2 ? 1 : -1, 1);
      const fragile = level.fragile?.some(q=>sameCell(p,q));
      const rock = fragile && fragileRockImage.naturalWidth ? fragileRockImage : (rockAt?.(p) ?? rockImage);
      ctx.drawImage(rock, -tile * .49, -tile * .49, tile * .98, tile * .98);
      ctx.restore();
      continue;
    }
    const shade=ctx.createLinearGradient(x,y,x+tile,y+tile);shade.addColorStop(0,'#716953');shade.addColorStop(.3,'#4b4b3d');shade.addColorStop(1,'#222a24');
    ctx.fillStyle=shade;ctx.strokeStyle='#171c17';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+tile*.12,y+tile*.06);ctx.lineTo(x+tile*.78,y+tile*.02);ctx.lineTo(x+tile*.98,y+tile*.3);ctx.lineTo(x+tile*.91,y+tile*.88);ctx.lineTo(x+tile*.3,y+tile*.98);ctx.lineTo(x+tile*.02,y+tile*.7);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#a8996c55';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+tile*.12,y+tile*.17);ctx.lineTo(x+tile*.5,y+tile*.32);ctx.lineTo(x+tile*.8,y+tile*.13);ctx.moveTo(x+tile*.5,y+tile*.32);ctx.lineTo(x+tile*.65,y+tile*.8);ctx.stroke();
  }
}

function drawWorkshop(point){
 if(!workshopImage.naturalWidth){
  drawStation(point,0,'#80c6bb');
 }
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

function drawDarkness(){
 const level=current(state);
 if(!level.dark||level.lit)return;
 const x=boardX(visual.x)+tile*.5,y=boardY(visual.y)+tile*.5;
 const shade=ctx.createRadialGradient(x,y,tile*.42,x,y,tile*1.9);
 shade.addColorStop(0,'#06080a08');shade.addColorStop(1,'#05070be8');
 ctx.fillStyle=shade;ctx.fillRect(sceneX,sceneY,sceneWidth,sceneHeight);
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

function drawRobotShock(time){
 const elapsed=time-shockStarted,duration=440;
 if(elapsed<0||elapsed>=duration)return;
 const fade=1-elapsed/duration,frame=Math.floor(elapsed/55);
 ctx.save();ctx.translate(boardX(visual.x)+tile*.5,boardY(visual.y)+tile*.5);ctx.scale(tile,tile);
 for(let i=0;i<7;i++){
  const angle=i*Math.PI*2/7+frame*.41;
  const inner=.36+.025*Math.sin(i+frame),outer=.57+.07*Math.sin(i*2.1+frame*1.7);
  ctx.beginPath();ctx.moveTo(Math.cos(angle)*inner,Math.sin(angle)*inner);
  for(let j=1;j<=4;j++){
   const r=inner+(outer-inner)*j/4,a=angle+(j%2?.10:-.08)*Math.sin(i+frame*2+j);
   ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  ctx.strokeStyle=`rgba(78,210,255,${fade*.65})`;ctx.lineWidth=.048;ctx.stroke();
  ctx.strokeStyle=`rgba(224,255,255,${fade})`;ctx.lineWidth=.015;ctx.stroke();
 }
 ctx.restore();
}

function wreckArtwork(wreck) {
  const model = state.mine === 1 ? ({2:'crushed',3:'burnt'})[state.floor+1] : undefined;
  if (model !== 'crushed' && model !== 'burnt') return originalWreck;
  const art = model === 'crushed' ? crushedWreck : burntWreck;
  return art.naturalWidth ? art : originalWreck;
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

function drawReserveBerths() {
  for(const point of BASE_RESERVE_BERTHS)drawChargingPlatform(point,0,0,true);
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

// Conventional hatches retain their original compact platform beneath the blue field.
// Cache the tiny worn stencils; the central disk is about .26 of a tile.
const portalLabelArt = new Map();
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

const oreFilters = {
  B: 'grayscale(1) sepia(1) saturate(2.7) hue-rotate(-24deg) brightness(.90)',
  S: 'grayscale(.82) brightness(1.28)',
  G: 'grayscale(1) sepia(1) saturate(3.4) hue-rotate(8deg) brightness(1.23)',
};
const pileColors = {
  B: ['#463026','#81543a','#be8256','#dfaa78'],
  S: ['#44494b','#767f82','#adb7b8','#dae0dc'],
  G: ['#554020','#956e32','#cc9e45','#edd17a'],
};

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

function drawCargoTransits(time){
 for(let i=cargoTransits.length-1;i>=0;i--){
  const entry=cargoTransits[i],elapsed=time-entry.started;
  if(elapsed>=780){cargoTransits.splice(i,1);continue;}
  const approach=liftEase(elapsed,0,230),dissolve=liftEase(elapsed,230,510);
  const x=entry.origin.x+(entry.portal.x-entry.origin.x)*approach,y=entry.origin.y+(entry.portal.y-entry.origin.y)*approach;
  const transit={x:entry.portal.x,y:entry.portal.y,dissolve,beam:Math.sin(Math.PI*dissolve),departing:true};
  drawTransportEnergy(transit,time);
  ctx.save();ctx.globalAlpha=1-dissolve;drawCrate(entry.cart,{x,y},Math.max(.04,1-dissolve*.92));ctx.restore();
  drawTransportEnergy(transit,time,true);
 }
}

function recordMagneticContacts(carts,movingCrate) {
  let latched=false;
  let released=false;
  for(const {cart,bonds,origin} of carts){
    for(const other of bonds){
      if(Object.values(cart.bonds??{}).includes(other))continue;
      magneticContacts.delete([cart.id,other].sort().join('/'));
      if(cart===movingCrate){
        const partner=carts.find(entry=>entry.cart.id===other);
        if(partner)magneticReleases.push({cart,from:origin,
          to:partner.origin,started:performance.now()});
      }
      released=true;
    }
    for(const other of Object.values(cart.bonds??{})){
      if(bonds.includes(other))continue;
      const key=[cart.id,other].sort().join('/');
      if(magneticContacts.has(key))continue;
      magneticContacts.set(key,performance.now());
      latched=true;
    }
  }
  if(latched)playSound('magneticLatch');
  if(released)playSound('metalContact');
}

function drawMagneticContacts(time) {
  const carts=current(state).crates;
  const positions=new Map();
  for(const crate of carts){
    if(!crate.bonds)continue;
    const delivery=deliveries.find(entry=>entry.crate.id===crate.id);
    positions.set(crate.id,delivery?deliveryPose(delivery,time):crateVisuals.get(crate.id));
  }
  for(const crate of carts){
    const from=positions.get(crate.id);
    if(!from)continue;
    for(const id of Object.values(crate.bonds)){
      if(crate.id>=id)continue;
      const to=positions.get(id);
      if(!to)continue;
      const key=crate.id+'/'+id;
      const age=time-(magneticContacts.get(key)??-Infinity);
      const dx=to.x-from.x,dy=to.y-from.y;
      const distance=Math.hypot(dx,dy);
      const gap=Math.max(.03,distance-.79);
      const extension=liftEase(age,0,260);
      const tongue=gap*(.16+.95*extension);
      ctx.save();
      ctx.translate(boardX(from.x)+tile*.5,boardY(from.y)+tile*.5);
      ctx.rotate(Math.atan2(dy,dx));
      ctx.scale(tile,tile);
      const steel=ctx.createLinearGradient(0,-.075,0,.075);
      steel.addColorStop(0,'#d6ccb0');steel.addColorStop(.24,'#818075');
      steel.addColorStop(.58,'#494b43');steel.addColorStop(1,'#292d27');
      ctx.fillStyle=steel;ctx.strokeStyle='#242821';ctx.lineWidth=.012;
      ctx.beginPath();ctx.roundRect(.395,-.055,tongue,.11,.014);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.roundRect(distance-.475,-.077,.08,.154,.016);ctx.fill();ctx.stroke();
      ctx.fillStyle='#c8b98f';
      ctx.fillRect(.409,-.047,tongue*.68,.013);
      ctx.fillStyle='#272c27';ctx.fillRect(distance-.432,-.063,.016,.126);

      const cycle=(time+transportNoise(crate.x*11+crate.y)*800)%4100;
      const spark=age>=230&&age<470?(age-230)/240:cycle/185;
      if(extension>.85&&spark<1){
        const joint=distance-.43;
        ctx.globalAlpha=.8*Math.sin(spark*Math.PI);
        ctx.strokeStyle='#bdf3ff';ctx.shadowColor='#66c9ff';ctx.shadowBlur=tile*.085;
        ctx.lineWidth=.017;
        ctx.beginPath();ctx.moveTo(joint-.04,-.071);
        ctx.lineTo(joint+.015,-.064+transportNoise(Math.floor(time/34))*.06);
        ctx.lineTo(joint-.021,.025);ctx.lineTo(joint+.021,.072);ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawMagneticReleases(time) {
  for(let i=magneticReleases.length-1;i>=0;i--){
    const {cart,from,to,started}=magneticReleases[i];
    const age=Math.max(0,time-started);
    if(age>=260){magneticReleases.splice(i,1);continue;}
    const position=crateVisuals.get(cart.id);
    if(!position)continue;
    const dx=to.x-from.x,dy=to.y-from.y;
    const angle=Math.atan2(dy,dx);
    const length=Math.max(.04,Math.hypot(dx,dy)-.79)*(1-liftEase(age,0,205));
    ctx.save();
    ctx.translate(boardX(position.x)+tile*.5,boardY(position.y)+tile*.5);
    ctx.rotate(angle);
    ctx.scale(tile,tile);
    if(length>0){
      const steel=ctx.createLinearGradient(0,-.055,0,.055);
      steel.addColorStop(0,'#d6ccb0');steel.addColorStop(.28,'#818075');steel.addColorStop(1,'#292d27');
      ctx.fillStyle=steel;ctx.strokeStyle='#242821';ctx.lineWidth=.012;
      ctx.beginPath();ctx.roundRect(.395,-.054,length,.108,.014);ctx.fill();ctx.stroke();
    }
    ctx.restore();

    const spark=Math.sin(Math.PI*Math.min(1,age/170));
    ctx.save();
    ctx.translate(boardX((from.x+to.x)/2)+tile*.5,boardY((from.y+to.y)/2)+tile*.5);
    ctx.rotate(angle);
    ctx.scale(tile,tile);
    ctx.strokeStyle='#c7f4ff';ctx.shadowColor='#66c9ff';ctx.shadowBlur=tile*.09;
    ctx.lineWidth=.016;ctx.globalAlpha=.85*spark;
    ctx.beginPath();ctx.moveTo(-.065,-.038);ctx.lineTo(-.015,.016);
    ctx.lineTo(.029,-.022);ctx.lineTo(.076,.044);ctx.stroke();
    ctx.restore();
  }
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

function drawCoupling(cart) {
  if(!cart)return;
  const x=boardX(visual.x)+tile*.5,y=boardY(visual.y)+tile*.5;
  const cx=boardX(cart.x)+tile*.5,cy=boardY(cart.y)+tile*.5;
  const distance=Math.hypot(cx-x,cy-y);
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(cy-y,cx-x));
  const tip=distance-tile*.36;
  const steel=ctx.createLinearGradient(0,-tile*.05,0,tile*.05);
  steel.addColorStop(0,'#b7ae91');steel.addColorStop(.28,'#716f60');steel.addColorStop(.7,'#343c34');steel.addColorStop(1,'#85816b');
  ctx.fillStyle=steel;ctx.strokeStyle='#232c26';ctx.lineWidth=tile*.012;
  ctx.beginPath();ctx.roundRect(tile*.37,-tile*.045,Math.max(tile*.02,tip-tile*.37),tile*.09,tile*.014);ctx.fill();ctx.stroke();
  ctx.fillStyle='#47483b';ctx.fillRect(tip-tile*.055,-tile*.073,tile*.066,tile*.146);
  ctx.strokeStyle='#b1a37e';ctx.lineWidth=tile*.012;
  ctx.beginPath();ctx.moveTo(tip-tile*.035,-tile*.06);ctx.lineTo(tip-tile*.008,-tile*.06);ctx.lineTo(tip-tile*.008,tile*.06);ctx.lineTo(tip-tile*.035,tile*.06);ctx.stroke();
  ctx.restore();
}

function startPickup(crate, origin, deposits, level) {
  if(deposits===level.looseOre)return;
  const deposit=deposits?.find(point=>sameCell(point,crate));
  if(deposit){pickups.set(crate.id,{deposit,origin,started:performance.now()});playSound('pickup');}
}

function drawPickup(crate, position, elapsed) {
  const gatherDuration=PICKUP.filled-PICKUP.gather;
  const fill=liftEase(elapsed,PICKUP.gather+120,gatherDuration-120);
  const lift=liftEase(elapsed,100,PICKUP.approach-100)
    *(1-liftEase(elapsed,PICKUP.filled,PICKUP.end-PICKUP.filled));
  const raised={x:position.x,y:position.y-.11*lift};
  const doors=liftEase(elapsed,PICKUP.approach,180)
    *(1-liftEase(elapsed,PICKUP.filled-150,300));
  drawCrate({...crate,empty:fill===0},raised,1+.04*lift,doors||null,1-fill);

  // Stagger loose fragments around the rim so the load visibly rises into the tray.
  const [,base,face,glint]=pileColors[crate.ore]??pileColors.S;
  ctx.save();
  ctx.translate(boardX(position.x)+tile*.5,boardY(position.y)+tile*.5);
  ctx.scale(tile,tile);
  for(let i=0;i<24;i++){
    const delay=i*15;
    const flight=(elapsed-PICKUP.gather-delay)/(gatherDuration-350);
    if(flight<=0||flight>=1)continue;
    const angle=transportNoise(i+410)*Math.PI*2;
    const radius=.34+transportNoise(i+520)*.12;
    const travel=liftEase(flight,0,1);
    const x=Math.cos(angle)*radius*(1-travel);
    const y=Math.sin(angle)*radius*.85*(1-travel)-.11*lift*travel-.25*Math.sin(flight*Math.PI);
    const size=.012+transportNoise(i+640)*.024;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle+flight*2);
    ctx.globalAlpha=Math.min(1,flight*8,(1-flight)*8);
    ctx.fillStyle=i%5===0?glint:i%2?face:base;
    ctx.beginPath();ctx.moveTo(-size,-size*.3);ctx.lineTo(-size*.22,-size);
    ctx.lineTo(size,-size*.44);ctx.lineTo(size*.6,size*.8);ctx.lineTo(-size*.55,size*.62);
    ctx.closePath();ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function crateAnimating(crate) {
  const pickup=pickups.get(crate.id);
  if(pickup&&performance.now()-pickup.started<PICKUP.end)return 'A caixa ainda está recolhendo minério.';
  return crateUnloading(crate);
}

function crateUnloading(crate, time = performance.now()) {
  return deliveries.some(entry=>entry.crate.id===crate.id&&time-entry.started<UNLOAD.end);
}

function startDelivery(crate, origin, push = null) {
  deliveries.push({crate:{...crate,empty:false},origin,push,started:performance.now(),soundStage:0});
  playSound('cargo');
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

function drawMineArrival(time) {
  if (mineArrival === null) return;
  const elapsed = time - mineArrival;
  if (elapsed >= 1750) {
    mineArrival = null;
    return;
  }
  const fade = 1 - liftEase(elapsed, 540, 1210);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#110e0b';
  ctx.fillRect(sceneX,sceneY,sceneWidth,sceneHeight);
  ctx.fillStyle = '#efd093';
  ctx.font = `700 ${Math.min(44,width * .12)}px Georgia,serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MINA 2', width / 2, height * .47);
  ctx.font = '600 12px ui-monospace,monospace';
  ctx.fillText('MINA 1 CONCLUÍDA', width / 2, height * .47 + 25);
  ctx.restore();
}
function updateEnergyTransfer(time) {
  if(!energyTransfer){
    if(transition||!canCharge(state)||state.moves===0)return;
    const count=state.moves;
    energyTransfer={kind:'station',started:time,duration:650+count*48,startMoves:count,endMoves:0,
      displayMoves:count,count,wreck:null,applied:0};
  }
  const session=energyTransfer;
  if(session.kind==='station'&&!canCharge(state)){
    energyTransfer=null;updateBattery();return;
  }
  const progress=Math.max(0,Math.min(1,(time-session.started-250)/(session.duration-250)));
  const received=Math.floor(session.count*progress);
  if(received>session.applied)playChargeTick(progress);
  if(session.kind==='station'&&received>session.applied){
    charge(state,received-session.applied);
    session.applied=received;
    session.displayMoves=state.moves;
    refresh();
  }else if(session.kind==='salvage'){
    session.applied=received;
    const moves=session.startMoves-received;
    if(moves!==session.displayMoves){session.displayMoves=moves;updateBattery();}
  }
  if(progress===1){
    if(session.endMoves===0)playSound('chargeFull');
    energyTransfer=null;updateBattery();
  }
}

function frame(time) {
  for(const [id,pickup] of pickups){
    if(time-pickup.started<PICKUP.end)continue;
    pickups.delete(id);
  }
  updateEnergyTransfer(time);
  const robotTransit = updateTransition(time);
  updateGamepad(time);
  const audible=!document.hidden&&ready&&!state.over&&!transition&&!mineArrival;
  const reserve=audible&&!energyTransfer&&!canCharge(state)&&batteryLevel(state.moves).remaining<=22;
  const alertChanged=reserve!==(reservePulseStarted!==null);
  reservePulseStarted=reserve?(reservePulseStarted??time):null;
  const reservePulse=reserve ? reserveAlertPulse(time-reservePulseStarted):null;
  if(alertChanged)updateBattery();
  updateSoundscape({
    powered:audible,
    reservePulse,
    moving:audible&&Math.hypot(state.x-visual.x,state.y-visual.y)>.07,
    charge:audible&&energyTransfer
      ?Math.max(0,Math.min(1,(time-energyTransfer.started)/energyTransfer.duration))
      :null,
  });
  const dt = Math.min((time - lastTime) / 1000, .1); lastTime = time;
  const ease = 1 - Math.exp(-22 * dt);
  visual.turns += (state.turns - visual.turns) * ease;
  if(Math.abs(state.turns-visual.turns)<.001)visual.turns=state.turns;
  if(workshopArrival){
    const {started,x,y}=workshopArrival;
    const elapsed=time-started;
    const climb=liftEase(elapsed,0,WORKSHOP_CLIMB_MS);
    visual.x=x+(state.x-x)*climb;
    visual.y=y+(state.y-y)*climb;
    if(elapsed>=WORKSHOP_OPEN_MS){
      workshopArrival=null;
      openWorkshop();
    }
  }else{
    visual.x += (state.x - visual.x) * ease;
    visual.y += (state.y - visual.y) * ease;
    if(Math.abs(state.x-visual.x)<.001)visual.x=state.x;
    if(Math.abs(state.y-visual.y)<.001)visual.y=state.y;
  }
  updateRobotTracks(robotTransit,dt);
  for(const crate of current(state).crates){
    if(!crateVisuals.has(crate.id))crateVisuals.set(crate.id,{x:crate.x,y:crate.y});
    const position=crateVisuals.get(crate.id);
    const pickup=pickups.get(crate.id);
    for(const axis of ['x','y']){
      position[axis]=pickup
        ?pickup.origin[axis]+(crate[axis]-pickup.origin[axis])*liftEase(time-pickup.started,0,PICKUP.approach)
        :position[axis]+(crate[axis]-position[axis])*ease;
    }
  }
  ctx.clearRect(sceneX,sceneY,sceneWidth,sceneHeight);
  ctx.drawImage(floorSurface,sceneX,sceneY,sceneWidth,sceneHeight);
  const nature = currentNature();
  drawEnvironment(time, nature && mossRock.naturalWidth
    ? p => nature.rocks.some(q => sameCell(p,q)) ? mossRock : rockImage
    : undefined);
  drawWreck(time);
  const groundEntries=current(state).tools??[];
  for(const entry of groundVisuals.keys())if(!groundEntries.includes(entry))groundVisuals.delete(entry);
  for(const entry of groundEntries){
    const pose=groundVisuals.get(entry)??{x:entry.x,y:entry.y};
    pose.x+=(entry.x-pose.x)*ease;pose.y+=(entry.y-pose.y)*ease;
    groundVisuals.set(entry,pose);
    const icon=groundToolIcon(entry.tool);
    if(!icon)continue;
    ctx.save();
    ctx.translate(boardX(pose.x)+tile*.27,boardY(pose.y)+tile*.27);
    ctx.drawImage(icon,0,0,tile*.46,tile*.46);
    ctx.restore();
  }
  const attached=linkedCrate(state);
  for(const crate of current(state).crates){
    if(!crateUnloading(crate,time)){
      const position=crateVisuals.get(crate.id);
      const pickup=pickups.get(crate.id);
      if(pickup)drawPickup(crate,position,time-pickup.started);
      else drawCrate(crate,position);
    }
  }
  if(attached)drawCoupling(crateVisuals.get(attached.id));
  if(linkedGround(state))drawCoupling(groundVisuals.get(linkedGround(state)));
  drawCargoTransits(time);
  drawDeliveries(time);
  drawMagneticContacts(time);
  drawMagneticReleases(time);
  drawContactDust(time);
  const shop=current(state).shop;
  const garageDistance=shop?Math.hypot(visual.x-shop.x,visual.y-shop.y):Infinity;
  const garageAlpha=Math.max(0,Math.min(1,garageDistance/.8));
  if (ready&&garageAlpha>0) {
    if (!robotTransit&&garageAlpha>.65) drawRobotShadow();
    drawTransportEnergy(robotTransit,time);
    ctx.save();
    const robotX = robotTransit?.x ?? visual.x;
    const robotY = robotTransit?.y ?? visual.y;
    ctx.translate(boardX(robotX)+.5*tile,boardY(robotY)+.5*tile);
    ctx.globalAlpha=garageAlpha;
    if (robotTransit) {
      ctx.scale(robotTransit.scale,robotTransit.scale);
      ctx.globalAlpha=robotTransit.alpha;
    }
    if(robotTransit?.dissolve!==undefined)clipTransportBody(robotTransit.dissolve);
    drawRobotTracks();
    ctx.rotate(visual.turns * Math.PI / 2);
    if(state.over)ctx.filter='brightness(.65) saturate(.45)';
    drawRobotSprite(ctx,tile);
    ctx.filter='none';
    drawEquipmentOnRobot(ctx,tile);
    if (batteryReady) {
      // Replace the baked-in battery with its current LED state.
      ctx.fillStyle = '#25221b';ctx.beginPath();ctx.arc(0, -tile * .017, tile * .237, 0, Math.PI * 2);ctx.fill();
      ctx.drawImage(batterySurface, -tile * .275, -tile * .292, tile * .55, tile * .55);
      if(reservePulse!==null)drawReservePulse(reservePulse);
      else if(!state.over&&batteryLevel(energyTransfer?.displayMoves??state.moves).onReserve)drawReservePulse(1);
    }
    ctx.restore();
    drawTransportEnergy(robotTransit,time,true);
  }
  if(current(state).shop)drawWorkshopRoof(current(state).shop,time);
  drawRobotShock(time);
  drawDarkness();
  if (robotTransit?.fade > 0) {
    ctx.fillStyle=`rgba(12,14,12,${robotTransit.fade})`;
    ctx.fillRect(sceneX,sceneY,sceneWidth,sceneHeight);
  }
  drawMineArrival(time);
}
const renderClock=new RenderClock();
let frameRequest=null,gamepadConnected=false;
function activeAnimation(time){
  const level=current(state);
  return !ready||gamepadConnected||transition!==null||workshopArrival!==null||
    mineArrival!==null||energyTransfer!==null||(!state.over&&state.moves>0&&canCharge(state))||
    reservePulseStarted!==null||
    liftTimer!==null||cargoTransits.length>0||deliveries.length>0||pickups.size>0||
    magneticReleases.length>0||contactDust!==null||time-shockStarted<440||
    time-hatchOpenedAt<900||time-dockActivatedAt<1500||time-stationChargeUsedAt<700||
    time<chargeTransferUntil||Math.abs(state.turns-visual.turns)>.001||
    Math.hypot(state.x-visual.x,state.y-visual.y)>.001||
    level.crates.some(crate=>{
      const pose=crateVisuals.get(crate.id);
      return !pose||Math.hypot(crate.x-pose.x,crate.y-pose.y)>.001;
    });
}
function renderLoop(time){
  frameRequest=null;
  if(document.hidden)return;
  const phone=phonePortrait();
  if(!orientationBlocked&&renderClock.shouldRender(time,phone,phone&&activeAnimation(time)))frame(time);
  startRenderLoop();
}
function startRenderLoop(){
  if(frameRequest===null&&!document.hidden)frameRequest=requestAnimationFrame(renderLoop);
}
function stopRenderLoop(){
  if(frameRequest!==null)cancelAnimationFrame(frameRequest);
  frameRequest=null;
  renderClock.invalidate();
}
const originalRobotTools=['bar','ball','spike'];
// The original sprite includes protruding tools. Clip them at the hull when
// the corresponding equipment has been removed or replaced.
const robotToolCutouts=[
 [558,244,122,115],
 [258,520,166,130],
 [0,241,124,118]
];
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
const crackedToolArt=new Map();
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
function point(event) {
  const rect = arena.getBoundingClientRect();
  if (landscape) return {x: event.clientY - rect.top, y: rect.right - event.clientX};
  return {x: event.clientX - rect.left, y: event.clientY - rect.top};
}
function moveInView(dx, dy) {
  if (landscape) move(dy, -dx);
  else move(dx, dy);
}
stage.addEventListener('pointerdown', event => {
  if(!event.isPrimary){pointer=null;return;}
  if (interactionBusy() || pointer || event.button !== 0 || (event.pointerType!=='touch'&&event.target!==canvas)) return;
  if(event.pointerType==='touch')lockPhonePortrait();
  pointer = {...point(event), id: event.pointerId, touch:event.pointerType==='touch', screenX:event.clientX, dragged:false};
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event=>{
  if(pointer?.id!==event.pointerId)return;
  const p=point(event);
  if(Math.hypot(p.x-pointer.x,p.y-pointer.y)>=Math.min(26,tile*.35))pointer.dragged=true;
});
stage.addEventListener('pointerup', event => {
  if (interactionBusy()) { pointer=null; return; }
  if (!pointer || pointer.id !== event.pointerId) return;
  const start = pointer; pointer = null;
  const end = point(event), dx = end.x - start.x, dy = end.y - start.y;
  const threshold = Math.min(26, tile * .35);
  if (Math.hypot(dx, dy) >= threshold) {
    Math.abs(dx) > Math.abs(dy) ? move(Math.sign(dx), 0) : move(0, Math.sign(dy));
  } else {
    if(start.dragged)return;
    const cell={x:Math.floor(end.x / cellWidth),y:Math.floor(end.y / cellHeight)};
    if(start.touch){
      if(atWorkshop(state)&&sameCell(cell,current(state).shop)){openWorkshop();return;}
      if(canUseLift(state)&&sameCell(cell,dockPosition(state.floor))){openLift();return;}
      const rect=stage.getBoundingClientRect();
      rotate(start.screenX<rect.left+rect.width/2?-1:1);
      return;
    }
    if(sameCell(cell,current(state).shop)){
      if(atWorkshop(state))openWorkshop();
      else refresh('Suba no DOCK para comprar e instalar ferramentas.');
      return;
    }
    if(hasLift(state)&&sameCell(cell,dockPosition(state.floor))){openLift();return;}
    const tapped=current(state).crates.find(c=>c.x===cell.x&&c.y===cell.y);
    if(tapped){describeCrate(tapped);return;}
    const wreck = current(state).wreck;
    if (wreck && wreck.x === cell.x && wreck.y === cell.y) {
      playSound('inspect');
      status.textContent = wreck.charge > 0
        ? `Reserva de ${wreck.charge} LEDs. Encoste no robô avariado para conectar o cabo.`
        : 'O robô avariado está sem carga.';
      return;
    }
    const rx = boardX(visual.x) + .5 * tile, ry = boardY(visual.y) + .5 * tile;
    if (Math.abs(start.x - rx) <= tile / 2 && Math.abs(start.y - ry) <= tile / 2 && Math.abs(end.x - rx) <= tile / 2 && Math.abs(end.y - ry) <= tile / 2) rotate();
    else if (sameCell(cell,current(state).charger)) {
      playSound('inspect');
      status.textContent = 'Suba na estação para recarregar enquanto houver sessões disponíveis.';
    }
  }
});
for (const type of ['pointercancel', 'lostpointercapture']) stage.addEventListener(type, event => { if(pointer?.id===event.pointerId)pointer=null; });
for(const event of ['gesturestart','gesturechange','gestureend','contextmenu'])stage.addEventListener(event,e=>e.preventDefault(),{passive:false});
stage.addEventListener('touchstart',event=>{if(event.touches.length>1){pointer=null;event.preventDefault();}},{passive:false});
function confirmRestart(){
 if(interactionBusy()||overDialog.open)return;
 cancelLiftDelay();updateLabel();
 const keepPlaying=document.querySelector('#continue');
 keepPlaying.hidden=false;
 document.querySelector('#over-title').textContent='Deseja realmente reiniciar a partida?';
 document.querySelector('#over-copy').textContent='O progresso atual será substituído por uma nova partida na Base.';
 overDialog.showModal();
 keepPlaying.focus({preventScroll:true});
}
document.querySelector('#reset').addEventListener('click',confirmRestart);
const soundButton = document.querySelector('#sound');
function updateSoundButton() {
  const enabled=!soundMuted();
  soundButton.setAttribute('aria-pressed',String(enabled));
  soundButton.title=enabled?'Silenciar som':'Ativar som';
  soundButton.textContent=enabled?'🔊':'🔇';
}
soundButton.addEventListener('click', () => {
  toggleSound();
  updateSoundButton();
});
updateSoundButton();

const floatingMenu=document.querySelector('.floating-menu');
const floatingToggle=document.querySelector('#floating-menu-toggle');
const floatingActions=floatingMenu.querySelectorAll('.floating-menu-actions');
const exitButton=document.querySelector('#floating-exit');
const exitDialog=document.querySelector('#exit-dialog');
let inventoryFromMenu=false,menuIdleTimer;
function resetFloatingMenuTimer(){
 clearTimeout(menuIdleTimer);
 if(floatingToggle.getAttribute('aria-expanded')!=='true'||!panel.hidden||document.querySelector('dialog[open]'))return;
 menuIdleTimer=setTimeout(()=>{
  if(!panel.hidden||document.querySelector('dialog[open]'))return;
  if(floatingMenu.contains(document.activeElement))floatingToggle.focus({preventScroll:true});
  setFloatingMenu(false);
 },5000);
}
function setFloatingMenu(open){
 floatingToggle.setAttribute('aria-expanded',String(open));
 const label=open?'Fechar menu de ações':'Abrir menu de ações';
 floatingToggle.setAttribute('aria-label',label);
 floatingToggle.title=label;
 floatingToggle.firstElementChild.textContent=open?'×':'+';
 for(const group of floatingActions)group.hidden=!open;
 resetFloatingMenuTimer();
}
floatingToggle.addEventListener('click',()=>{
 setFloatingMenu(floatingToggle.getAttribute('aria-expanded')!=='true');
});
floatingMenu.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||floatingToggle.getAttribute('aria-expanded')!=='true')return;
 event.preventDefault();
 setFloatingMenu(false);
 floatingToggle.focus({preventScroll:true});
});
document.querySelector('#floating-restart').addEventListener('click',confirmRestart);
exitButton.addEventListener('click',()=>{
 if(exitDialog.open)return;
 exitDialog.returnValue='';
 exitDialog.showModal();
 resetFloatingMenuTimer();
});
exitDialog.addEventListener('close',()=>{
 if(exitDialog.returnValue==='exit')location.assign(exitButton.dataset.missionsUrl);
});
for(const event of ['pointerdown','keydown','focusin'])document.addEventListener(event,resetFloatingMenuTimer);
floatingMenu.addEventListener('pointermove',resetFloatingMenuTimer);
document.addEventListener('close',resetFloatingMenuTimer,true);

const panel = document.querySelector('#technical-panel');
const panelButton = document.querySelector('#toggle-panel');
const techPinDialog=document.querySelector('#technical-pin-dialog');
const techPinForm=document.querySelector('#technical-pin-form');
const techPinInput=document.querySelector('#technical-pin');
const techPinError=document.querySelector('#technical-pin-error');

function setPanelOpen(open) {
  panel.hidden = !open;
  panelButton.setAttribute('aria-expanded', String(open));
  resetFloatingMenuTimer();
}
panelButton.addEventListener('click',()=>{
  if(!panel.hidden){setPanelOpen(false);return;}
  if(orientationBlocked||techPinDialog.open||workshop.open||phaseDialog.open||overDialog.open||dialog.open)return;
  techPinInput.value='';
  techPinError.textContent='';
  techPinDialog.showModal();
  techPinInput.focus();
});
techPinForm.addEventListener('submit',event=>{
  event.preventDefault();
  // This intentionally is a local UI gate, not server-side authentication.
  if(techPinInput.value!=='4321'){
    techPinError.textContent='Senha incorreta.';
    techPinInput.select();
    return;
  }
  techPinInput.value='';
  techPinDialog.close();
  setPanelOpen(true);
});
document.querySelector('#technical-pin-cancel').addEventListener('click',()=>techPinDialog.close());
techPinDialog.addEventListener('close',()=>{techPinInput.value='';techPinError.textContent='';if(panel.hidden)panelButton.focus({preventScroll:true});});
document.addEventListener('pointerdown', event => {
  if (!panel.hidden && !panel.contains(event.target) && !panelButton.contains(event.target)) {
    setPanelOpen(false);
  }
});
const gamepadInput=new GamepadInput();
const gamepadStatus=document.querySelector('#gamepad-status');
let gamepadStatusKey='';
function setGamepadStatus(key,label,hint){
  if(key===gamepadStatusKey)return;
  gamepadStatusKey=key;gamepadStatus.textContent=label;gamepadStatus.title=hint;
  gamepadStatus.dataset.connected=key==='connected'?'true':'false';
}
function updateGamepad(time){
  let pads;
  try{
    if(typeof navigator.getGamepads!=='function')throw new Error('unsupported');
    pads=Array.from(navigator.getGamepads()).filter(pad=>pad?.connected);
  }catch{
    gamepadConnected=false;
    gamepadInput.reset();
    setGamepadStatus('unavailable','🎮 INDISPONÍVEL','Este navegador não disponibilizou acesso ao controle. Abra o jogo no Chrome ou Safari.');
    return;
  }
  const pad=pads.find(pad=>pad.mapping==='standard'&&`${pad.index}:${pad.id}`===gamepadInput.identity)
    ??pads.find(pad=>pad.mapping==='standard');
  if(!pad){
    gamepadConnected=false;
    gamepadInput.reset();
    setGamepadStatus(pads.length?'unmapped':'waiting',pads.length?'🎮 SEM MAPEAMENTO':'🎮 PRESSIONE UM BOTÃO',
      pads.length?'O navegador detectou o controle, mas não reconheceu seu mapeamento padrão.':'Com o jogo em foco, pressione um botão do controle para ativá-lo.');
    return;
  }
  gamepadConnected=true;
  setGamepadStatus('connected','🎮 CONTROLE ATIVO','Direcional / analógico: mover · L2 / R2: girar à esquerda / direita · X: confirmar · ○: voltar · □: dock / ferramenta · L1, △, R1: ferramentas · Share/Create: inventário · Options: reiniciar');
  const context=orientationBlocked||techPinDialog.open||document.hidden||!document.hasFocus()?'inactive':workshop.open?'workshop':phaseDialog.open?'phases':overDialog.open?'restart':exitDialog.open?'exit':dialog.open?'dock':state.over?'over':interactionBusy()||!ready?'busy':'play';
  const input=gamepadInput.sample(pad,time,context,0);
  if(context==='inactive'||context==='busy')return;
  if(input.move||input.turn||input.confirm||input.cancel||input.inventory||input.restart||input.dock||input.tool!==null)resetFloatingMenuTimer();
  if(context==='over'){
    if(input.confirm||input.restart)restart();
    return;
  }
  if(context==='workshop'){if(input.inventory&&robotInventoryOpen)workshop.close();else controlWorkshop(input);return;}
  if(context==='restart'||context==='exit'||context==='dock'||context==='phases'){
    const modal=context==='phases'?phaseDialog:context==='restart'?overDialog:context==='exit'?exitDialog:dialog;
    if(input.cancel){playSound('uiBack');modal.close();if(context!=='restart'&&context!=='exit')canvas.focus({preventScroll:true});return;}
    const buttons=Array.from(modal.querySelectorAll('button:not(:disabled)')).filter(button=>!button.hidden);
    if(input.move&&buttons.length){
      const index=buttons.indexOf(document.activeElement),delta=input.move[0]||input.move[1]*(context==='phases'?5:1);
      buttons[index<0?(delta>0?0:buttons.length-1):(index+delta+buttons.length)%buttons.length].focus({preventScroll:true});
      playSound('uiMove');
    }
    if(input.confirm)(buttons.includes(document.activeElement)?document.activeElement:buttons[0])?.click();
    return;
  }
  if(input.inventory){openRobotInventory();return;}
  if(input.restart){document.querySelector('#reset').click();return;}
  if(input.tool!==null){activateTool(input.tool);return;}
  if(input.dock){
    if(atWorkshop(state))openWorkshop();
    else if(canUseLift(state))openLift();
    else activateTool(state.equipment.slots.findIndex(isSpecial));
    return;
  }
  if(input.turn){rotate(input.turn);return;}
  if(input.move)moveInView(...input.move);
}
window.addEventListener('keydown', event => {
  if(orientationBlocked){event.preventDefault();return;}
  if(techPinDialog.open||exitDialog.open||event.defaultPrevented)return;
  if(event.code==='KeyI'&&!event.metaKey&&!event.ctrlKey&&!event.altKey){
    event.preventDefault();
    if(!event.repeat){if(workshop.open&&robotInventoryOpen)workshop.close();else openRobotInventory();}
    return;
  }
  if(interactionBusy()||dialog.open||overDialog.open||phaseDialog.open||workshop.open)return;
  if(event.key==='Escape'&&!panel.hidden){
    setPanelOpen(false);
    panelButton.focus({preventScroll:true});
    return;
  }
  if(panel.contains(event.target))return;
  const turnLeft=event.code==='KeyA'||(event.shiftKey&&event.key==='ArrowLeft');
  const turnRight=event.code==='KeyD'||(event.shiftKey&&event.key==='ArrowRight');
  if(turnLeft||turnRight){
    if(!ready||event.metaKey||event.ctrlKey||event.altKey)return;
    event.preventDefault();
    if(!event.repeat)rotate(turnLeft?-1:1);
    return;
  }
  if(['1','2','3'].includes(event.key)){activateTool(Number(event.key)-1);return;}
  const directions = {ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0]};
  if (directions[event.key]) {event.preventDefault();moveInView(...directions[event.key]);}
  if(event.key==='Enter'&&event.target===canvas&&atWorkshop(state)){event.preventDefault();openWorkshop();return;}
  if (event.key === 'Enter' && event.target === canvas && canUseLift(state)) {event.preventDefault();openLift();}
  if (event.code === 'Space' && event.target === canvas) {event.preventDefault();rotate();}
});
image.onload = () => {
  ready = true;
  renderClock.invalidate();
  document.querySelector('#loading').hidden = true;
  document.querySelector('#loading').style.display = 'none';
  if (!navigator.connection?.saveData) {
    for (const art of scenery.keys()) prepareArt(art,'low');
  }
};
if(image.complete&&image.naturalWidth)image.onload();
image.onerror = () => {document.querySelector('#loading').textContent = 'Não foi possível carregar a arte. Recarregue a página.';};
const layoutObserver=new ResizeObserver(resize);
layoutObserver.observe(stage);
let orientationTimers=[];
function refreshOrientation(){
  resize();
  renderClock.invalidate();
  orientationTimers.forEach(clearTimeout);
  // WebKit may settle the standalone viewport in several steps after rotation.
  orientationTimers=[80,250,650].map(delay=>setTimeout(resize,delay));
}
window.addEventListener('resize',refreshOrientation);
window.visualViewport?.addEventListener('resize',refreshOrientation);
window.addEventListener('orientationchange',refreshOrientation);
portraitQuery.addEventListener?.('change',refreshOrientation);
screen.orientation?.addEventListener?.('change',refreshOrientation);
window.addEventListener('pageshow',refreshOrientation);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopRenderLoop();
  else{lastTime=performance.now();refreshOrientation();startRenderLoop();}
});
lockPhonePortrait();
for(const event of ['pointerup','touchend','click','keydown'])window.addEventListener(event,e=>{if(e.isTrusted)unlockSound();},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseSound();});
window.addEventListener('pagehide',()=>{stopRenderLoop();releaseSound();});
window.addEventListener('pageshow',startRenderLoop);
window.addEventListener('gamepadconnected',()=>renderClock.invalidate());
resize();refresh();startRenderLoop();



