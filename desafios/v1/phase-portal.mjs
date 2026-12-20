// Coordinates relative to the landing pad, in network-dock-v1 pixels.
function drawPhasePortalLed(ctx,time,opening){
  const step=time/350;
  const x=214+24*(Math.floor(step)%3),y=-48;
  ctx.save();
  ctx.globalAlpha=opening*(.8+.2*Math.sin(Math.PI*(step%1)));
  const halo=ctx.createRadialGradient(x,y,4,x,y,21);
  halo.addColorStop(0,'#59faff');
  halo.addColorStop(.28,'#00cfffad');
  halo.addColorStop(1,'#008bff00');
  ctx.fillStyle=halo;
  ctx.fillRect(x-21,y-21,42,42);
  ctx.fillStyle='#bcffff';
  ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

const angles={north:-Math.PI/2,east:0,south:Math.PI/2,west:Math.PI};
export function drawPhasePortal(ctx,art,x,y,tile,up,opening,side,column,time){
  if(!art.naturalWidth)return;
  const angle=angles[side]??(column===5?Math.PI:0);
  ctx.save();
  ctx.translate(x+tile*.5,y+tile*.5);
  ctx.save();
  ctx.rotate(angle);
  // Only the square housing (390 px around the pad) sets the scale.
  ctx.scale(tile/390,tile/390);
  ctx.drawImage(art,-200,-204,512,412);
  if(opening>0)drawPhasePortalLed(ctx,time,opening);
  ctx.restore();
  if(opening>0){
    const pulse=.72+.28*Math.sin(time/340);
    const active=opening*pulse;
    const scale=tile*(460/390)*(.69+.045*pulse);
    ctx.scale(scale,scale);
    ctx.globalCompositeOperation='lighter';
    {
      const halo=ctx.createRadialGradient(0,0,.18,0,0,.51);
      halo.addColorStop(0,'rgba(0,160,255,0)');
      halo.addColorStop(.45,`rgba(16,169,255,${active*.62})`);
      halo.addColorStop(1,'rgba(0,122,255,0)');
      ctx.fillStyle=halo;ctx.fillRect(-.51,-.51,1.02,1.02);
    }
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
}
