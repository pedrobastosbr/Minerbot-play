// W3C Standard Gamepad: PlayStation X=0, Circle=1, Square=2, L2=6, R2=7, Options=9.
const pressed=(pad,index)=>Boolean(pad.buttons[index]?.pressed||pad.buttons[index]?.value>.5);

export function gamepadDirection(pad){
 const dx=Number(pressed(pad,15))-Number(pressed(pad,14));
 const dy=Number(pressed(pad,13))-Number(pressed(pad,12));
 if(dx||dy)return Math.abs(dx)>=Math.abs(dy)?[dx,0]:[0,dy];
 const x=pad.axes[0]??0,y=pad.axes[1]??0;
 if(Math.max(Math.abs(x),Math.abs(y))<.42)return null;
 return Math.abs(x)>=Math.abs(y)?[Math.sign(x),0]:[0,Math.sign(y)];
}

export class GamepadInput{
 constructor(){this.reset();}
 reset(){this.identity=null;this.buttons=[];this.direction=null;this.nextMove=0;this.context=null;this.screenTurn=0;this.waitForNeutral=false;}
 sample(pad,time,context='play',screenTurn=0){
  const idle={move:null,confirm:false,cancel:false,dock:false,restart:false,inventory:false,tool:null,turn:0};
  if(!pad?.connected||pad.mapping!=='standard'){this.reset();return idle;}
  const identity=`${pad.index}:${pad.id}`;
  if(identity!==this.identity){this.reset();this.identity=identity;}
  const held=[0,1,2,9,4,3,5,6,7,8].map(index=>pressed(pad,index));
  const edges=held.map((value,index)=>value&&!this.buttons[index]);
  this.buttons=held;
  const direction=gamepadDirection(pad);
  if(this.context!==null&&(context!==this.context||screenTurn!==this.screenTurn)){
   this.waitForNeutral=Boolean(direction);this.direction=null;
  }
  this.context=context;
  this.screenTurn=screenTurn;
  if(!direction){this.waitForNeutral=false;this.direction=null;}
  if(context==='busy'||context==='inactive')return idle;
  let move=null;
  if(direction&&!this.waitForNeutral){
   const changed=String(direction)!==String(this.direction);
   if(changed||time>=this.nextMove){
    const [dx,dy]=direction;
    // Map the player's direction back to the screen's coordinates.
    move=direction;
    if(screenTurn)move=dx?[0,-screenTurn*dx]:[screenTurn*dy,0];
    this.nextMove=time+(changed?360:180);
   }
   this.direction=direction;
  }
  const tool=edges.slice(4,7).indexOf(true);
  const turn=context==='play'?Number(edges[8])-Number(edges[7]):0;
  return {move,turn,tool:tool<0?null:tool,confirm:edges[0],cancel:edges[1],dock:edges[2],restart:edges[3],inventory:edges[9]};
 }
}
