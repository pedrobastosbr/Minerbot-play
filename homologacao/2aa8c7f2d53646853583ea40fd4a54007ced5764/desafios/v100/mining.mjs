// Amostras dos pixels opacos de deep-rock-v1, das sombras às lascas iluminadas.
export const earth=['#382b20','#4b3a2d','#5b493a','#665242','#785e47','#9a7659'];
export const CRUSH=630;

export function fleck(ctx,x,y,size,angle,color){
  ctx.save();
  ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
  ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(-1,-.35);ctx.lineTo(-.3,-1);ctx.lineTo(1,-.45);
  ctx.lineTo(.7,.7);ctx.lineTo(-.5,.8);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff5';ctx.beginPath();ctx.moveTo(-1,-.35);ctx.lineTo(-.3,-1);
  ctx.lineTo(1,-.45);ctx.lineTo(-.4,-.5);ctx.fill();
  ctx.restore();
}

// A frente de ruptura parte do lado da broca. Os recortes usam a própria rocha.
export function crush(ctx,sprite,{rock,dx,dy},ms,ease,noise,pileColors){
  const impact=ease(ms,0,100);
  const wobble=Math.sin(ms*.16)*.018*impact;
  ctx.save();
  ctx.translate(-dy*wobble,dx*wobble);
  if(ms<95)ctx.drawImage(sprite,-.555,-.555,1.11,1.11);
  else for(let i=0;i<12;i++){
    const angle=i*Math.PI/6+.21;
    const x=Math.cos(angle),y=Math.sin(angle);
    const delay=95+55*(1+x*dx+y*dy)+noise(i)*30;
    const t=ease(ms,delay,230);
    if(t===1)continue;
    ctx.save();
    ctx.translate(.23*x,.23*y);
    ctx.translate(t*x*.095,t*y*.095-.07*Math.sin(Math.PI*t));
    ctx.rotate(t*(noise(20+i)-.5)*1.4);
    ctx.scale(1-t,1-t);ctx.translate(-.23*x,-.23*y);
    ctx.beginPath();ctx.moveTo(0,0);
    for(const a of [angle-.263,angle+.263])ctx.lineTo(Math.cos(a),Math.sin(a));
    ctx.closePath();ctx.clip();
    ctx.drawImage(sprite,-.555,-.555,1.11,1.11);
    ctx.restore();
  }
  ctx.restore();
  const colors=pileColors[rock.ore];
  for(let i=0;i<15;i++){
    const t=ease(ms,95+noise(80+i)*135,385);
    if(t===0||t===1)continue;
    const a=i*2.4,r=.12+.34*t;
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    const cloud=ctx.createRadialGradient(x,y,0,x,y,.11+.16*t);
    cloud.addColorStop(0,earth[3+i%3]);cloud.addColorStop(1,earth[2]+'00');
    ctx.save();ctx.globalAlpha=.46*Math.sin(Math.PI*t);ctx.fillStyle=cloud;
    ctx.fillRect(x-.3,y-.3,.6,.6);ctx.restore();
  }
  for(let i=0;i<49;i++){
    const t=(ms-100-noise(140+i)*162)/(220+noise(i+201)*145);
    if(t<=0||t>=1)continue;
    const a=2.4*i,r=.09+.41*noise(i+101);
    const h=4*t*(1-t)*(.08+.12*noise(i+53));
    const x=Math.cos(a)*r*(.42+.58*t),y=Math.sin(a)*r*(.42+.58*t)-h;
    ctx.save();ctx.globalAlpha=Math.min(1,t*8,(1-t)*5);
    fleck(ctx,x,y,.012+noise(i+412)*.033,a+t*4,colors&&i%3?colors[1+i%3]:earth[i%6]);
    ctx.restore();
  }
}

export function gravelTexture(atlas){
  const surface=document.createElement('canvas');
  surface.width=surface.height=128;
  const brush=surface.getContext('2d');
  brush.drawImage(atlas,384,512,128,128,0,0,128,128);
  const pixels=brush.getImageData(0,0,128,128),d=pixels.data;
  const tones=earth.map(hex=>hex.match(/[0-9a-f]{2}/g).map(v=>parseInt(v,16)));
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const tone=Math.min(5,Math.max(0,Math.floor((d[i]-137)/8)));
    d.set(tones[tone],i);
  }
  brush.putImageData(pixels,0,0);
  return surface;
}

export function mineralObstruction(level,cart,target,sameCell,legacyCargo=false){
  if(level.gravel?.some(p=>sameCell(p,target)))return 'Cascalho: somente o robô pode passar.';
  const deposit=level.looseOre?.find(p=>sameCell(p,target));
  if(deposit&&(deposit.ore==='R'||cart.radioactive)){
   if(!cart.empty)return 'Esvazie a caixa antes de coletar.';
   if(!legacyCargo)return;
   if(deposit.ore!=='R')return 'Esta caixa só recolhe radioativo.';
   if(!cart.radioactive)return 'Use uma caixa radioativa.';
  }
}

// Discarding never adds a delivery to paid. Only the receiver can do that.
export function discardEnergy(cart,level){
 const unfinished=(!cart.radioactive||cart.energy>0)&&level.required.includes(cart.deliveryId);
 cart.empty=true;
 if(cart.radioactive)cart.energy=0;
 delete cart.deliveryId;
 return unfinished?'Carga obrigatória descartada. Reinicie a fase para recuperá-la.':'Minério radioativo descartado.';
}

// Tile-local animation. Each shard pivots around its own centre, then falls
// down the intake. Nothing is added to the playable floor.
export function collectFragments(ctx,{sprite,rock,dx,dy},ms,ease,noise,pileColors){
  const pulse=ease(ms,50,140)*(1-ease(ms,400,CRUSH-400));
  ctx.save();
  ctx.globalAlpha=pulse;
  const light=ctx.createRadialGradient(0,0,.04,0,0,.47);
  light.addColorStop(0,'#100a03');
  light.addColorStop(.6,'#f79f323d');
  light.addColorStop(.76,'#ffbc5077');
  light.addColorStop(1,'#e37b0000');
  ctx.fillStyle=light;
  ctx.fillRect(-.48,-.48,.96,.96);
  ctx.restore();
  if(ms<75){
    ctx.drawImage(sprite,-.555,-.555,1.11,1.11);
    return;
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+.21,x=Math.cos(a),y=Math.sin(a);
    const start=75+42*(1+x*dx+y*dy)+noise(i)*45;
    const t=ease(ms,start,330+noise(i+24)*80);
    if(t===1)continue;
    const spread=Math.sin(t*Math.PI),fall=t*t;
    ctx.save();
    ctx.rotate(.88*fall);
    const radius=.23*(1-t)+.085*spread;
    ctx.translate(radius*x,radius*y-.048*spread);
    ctx.rotate((noise(20+i)-.5)*t*2);
    ctx.scale(1-t,1-t);
    ctx.translate(-.23*x,-.23*y);
    ctx.beginPath();ctx.moveTo(0,0);
    for(const edge of [a-.263,a+.263])ctx.lineTo(Math.cos(edge),Math.sin(edge));
    ctx.closePath();ctx.clip();
    ctx.drawImage(sprite,-.555,-.555,1.11,1.11);
    ctx.restore();
  }
  const colors=pileColors[rock.ore]??earth;
  for(let i=0;i<22;i++){
    const t=ease(ms,100+noise(i+84)*125,300+noise(i+42)*100);
    if(!t||t===1)continue;
    const a=i*2.4+1.55*t,r=(.25+.19*noise(i+68))*(1-t*t);
    fleck(ctx,Math.cos(a)*r,Math.sin(a)*r,.026*Math.sin(Math.PI*t),a+t*3,colors[i%3]);
  }
}
