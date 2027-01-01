// The standalone station uses the same 160 px frame as the paired one.
// Mirror only the free edge to close both chamfers without touching the LEDs.
const body=[[0,0],[90,0],[90,5],[96,11],[96,21],[98,21],[98,79],[96,79],[96,89],[90,95],[90,100],[0,100]];
const edge=[[0,0],[11,0],[11,5],[5,11],[5,22],[3,22],[3,78],[5,78],[5,89],[11,95],[11,100],[0,100]];
export function drawSingleCharger(ctx,atlas,x,y,size,charges){
 const index=8+Math.max(0,Math.min(5,Math.trunc(charges)||0));
 ctx.save();
 ctx.translate(x,y);
 ctx.scale(size/100,size/100);
 for(const outline of [body,edge]){
  ctx.save();
  if(outline===edge){ctx.translate(100,0);ctx.scale(-1,1);}
  ctx.beginPath();
  for(const [u,v] of outline)ctx.lineTo(u,v);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(atlas,index%4*160,Math.floor(index/4)*160,160,160,0,0,100,100);
  ctx.restore();
 }
 ctx.restore();
}
