// Clockwise from east. A joint requires two outlets facing each other.
export const pipePowerModes=['on','off','pulse'];
export const pipeIntervals=['1','2','3','random'];
export const pipeTypes=['pipe','elbow','tee','cross','rupture'];
const offsets=[[1,0],[0,1],[-1,0],[0,-1]];
export const directionNames=['Leste','Sul','Oeste','Norte'];
const ports={pipe:[0,2],elbow:[0,1],tee:[0,1,2],cross:[0,1,2,3],rupture:[0,2]};
const rotations={pipe:2,elbow:4,tee:4,cross:1,rupture:2};
export const orientations=type=>rotations[type];
export const outlets=(type,turns)=>ports[type].map(direction=>(direction+turns)%4);

export function fit(components,{type,at,props}){
  const ports=outlets(type,props.turns);
  const connected=[],mismatch=[];
  offsets.forEach(([dx,dy],side)=>{
    const other=components.find(c=>pipeTypes.includes(c.type)&&c.at.x===at.x+dx && c.at.y===at.y+dy);
    if(!other)return;
    const here=ports.includes(side);
    const there=outlets(other.type,other.props.turns).includes((side+2)%4);
    if(here && there)connected.push(side);
    else if(here!==there)mismatch.push(side);
  });
  return {connected,mismatch};
}

export function bestRotation(components,type,at){
  let best=0,score=-Infinity;
  for(let turns=0;turns<orientations(type);turns++){
    const {connected,mismatch}=fit(components,{type,at,props:{turns}});
    const value=connected.length*4-mismatch.length;
    if(value>score){score=value;best=turns;}
  }
  return best;
}

export function addPipes(level,components){
  const pieces=components.filter(c=>pipeTypes.includes(c.type));
  if(!pieces.length)return;
  level.pipes=pieces.map(c=>({...c.at,type:c.type,turns:c.props.turns,...(c.props.power?{power:c.props.power}:{}),...(c.props.interval?{interval:c.props.interval}:{})}));
  for(const piece of level.pipes){
    if(piece.power==='off')continue;
    (piece.type==='rupture'?level.hazards:level.walls).push({
      x:piece.x,y:piece.y,pipe:true,...(piece.power==='pulse'?{interval:piece.interval??'1'}:{})
    });
  }
}

// Keep elapsed wall time out of the replay. Record only whole LEDs lost.
export function pipeClock(){
  let last=null,contact=null,elapsed=0;
  return (piece,now,paused)=>{
    if(contact!==piece){contact=piece;last=null;elapsed=0;}
    if(!piece || paused){last=null;return 0;}
    if(last!==null)elapsed+=now-last;
    last=now;
    const ticks=Math.floor(elapsed/1000);
    elapsed-=ticks*1000;
    return ticks;
  };
}

// The clock advances only during gameplay. Track energized milliseconds
// separately so time spent on an inactive rupture cannot drain the battery.
export function pipePulseClock(interval,random=Math.random){
  const duration=()=>interval==='random'?(1+Math.floor(random()*3))*1000:Number(interval)*1000;
  let last=null,powered=true,remaining=duration(),energized=0;
  return (now,paused=false)=>{
    let elapsed=last===null||paused?0:Math.max(0,now-last);
    last=paused?null:now;
    while(elapsed>=remaining){
      if(powered)energized+=remaining;
      elapsed-=remaining;
      powered=!powered;
      remaining=duration();
    }
    if(powered)energized+=elapsed;
    remaining-=elapsed;
    return {powered,energized};
  };
}

// The elbow's bare outlets span x=26..77 and y=25..77 in the source.
// Scale each axis to the straight tube and extend under the shared collar.
const diameter=.68;
function drawElbow(ctx,elbow){
  const sx=diameter/52,sy=diameter/53;
  ctx.drawImage(elbow,22,21,71,71,-30*sx,-30.5*sy,71*sx,71*sy);
}

function drawStraight(ctx,straight){
  ctx.drawImage(straight,72,25,110,78,-.51,-diameter/2,1.02,diameter);
}

function drawJunction(ctx,straight,type){
  ctx.save();
  ctx.rotate(Math.PI/2);
  if(type==='cross')drawStraight(ctx,straight);
  else ctx.drawImage(straight,127,25,55,78,0,-diameter/2,.51,diameter);
  ctx.restore();
  drawStraight(ctx,straight);
}

function broken(ctx,straight,time,powered){
  // Torn insulation and copper wires leave the walkable center visible.
  for(const side of [-1,1]){
    ctx.save();
    ctx.scale(side,1);
    for(const y of [-.16,0,.16]){
      ctx.beginPath();
      ctx.moveTo(.31,y);
      ctx.lineTo(.19,y*.7);
      ctx.lineTo(.11,y*.5+.03*side);
      ctx.strokeStyle='#26160e';ctx.lineWidth=.06;ctx.stroke();
      ctx.strokeStyle='#ec9e58';ctx.lineWidth=.027;ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(.51,-.34);
    for(let i=0;i<=10;i++)ctx.lineTo(.27+.065*Math.cos(i*2.7+side),-.34+i*.068);
    ctx.lineTo(.51,.34);
    ctx.closePath();
    ctx.fillStyle='#241b15';ctx.fill();
    ctx.strokeStyle='#ba8a59';ctx.lineWidth=.025;ctx.stroke();
    ctx.clip();
    ctx.drawImage(straight,75,25,105,78,.18,-diameter/2,.34,diameter);
    ctx.restore();
  }
  if(!powered)return;
  const glow=ctx.createRadialGradient(0,0,0,0,0,.42);
  glow.addColorStop(0,'#46dbff99');glow.addColorStop(1,'#008cff00');
  ctx.fillStyle=glow;ctx.fillRect(-.42,-.42,.84,.84);
  const tick=Math.floor(time/95);
  for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(-.17,.08*side);
    for(let i=1;i<6;i++)ctx.lineTo(-.17+.055*i,side*(.07+.09*Math.sin(i*4+tick*side)));
    ctx.lineTo(.17,.08*side);
    ctx.strokeStyle='#009ce8';ctx.lineWidth=.055;ctx.stroke();
    ctx.strokeStyle='#dcffff';ctx.lineWidth=.024;ctx.stroke();
  }
}

export function drawPipes(ctx,straight,elbow,tile,time,pipes,isPowered=pipe=>pipe.power!=='off'){
  if(!straight.naturalWidth || !elbow.naturalWidth)return;
  ctx.save();
  ctx.scale(tile,tile);
  const joints=new Map();
  for(const piece of pipes){
    const {x,y,type,turns,connected}=piece;
    ctx.save();
    ctx.translate(x+.5,y+.5);
    ctx.rotate(turns*Math.PI/2);
    if(type==='rupture')broken(ctx,straight,time+x*37,isPowered(piece));
    else if(type==='elbow')drawElbow(ctx,elbow);
    else if(type==='tee'||type==='cross')drawJunction(ctx,straight,type);
    else drawStraight(ctx,straight);
    ctx.restore();
    // One shared collar at each boundary, including the ends at the frame.
    for(const direction of outlets(type,turns)){
      const [dx,dy]=offsets[direction];
      const cx=x+.5+dx*.5,cy=y+.5+dy*.5;
      const key=cx+','+cy;
      joints.set(key,{cx,cy,dx,dy,paired:joints.has(key) || connected?.includes(direction)});
    }
  }
  for(const {cx,cy,dx,dy,paired} of joints.values()){
    ctx.save();ctx.translate(cx,cy);
    if(dy)ctx.rotate(Math.PI/2);
    // A free end stays inside its own cell. Joined ends share one full collar.
    const width=paired ? .35 : .17;
    const start=paired?-.175:dx+dy>0?-width:0;
    ctx.drawImage(straight,10,0,57,128,start,-.48,width,.96);
    ctx.restore();
  }
  ctx.restore();
}
