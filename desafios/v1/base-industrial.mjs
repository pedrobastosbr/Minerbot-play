export function isIndustrialBase({mine,floor}) {
  return mine===1 && floor===0;
}

// The frame belongs to the artwork, regardless of screen size or input device.
export function boardLayout(state,width,height,columns,rows) {
  const sceneTile=Math.min(width/columns,height/rows);
  const framed=isIndustrialBase(state);
  return {sceneTile,framed,tile:framed ? sceneTile*.78 : sceneTile};
}

export function drawBaseArchitecture(ground,level,tile,homePads,pipeStraight,pipeElbow) {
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
  const returns=[...homePads].sort((a,b)=>a.y-b.y);
  const first=returns[0],last=returns.at(-1);
  slab(first.x-.19,first.y-.16,1.36,last.y-first.y+1.32,'#233940c9','#719ca9');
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
  // Route the long runs outside the walking lanes on every screen.
  const left=-.15, right=6.15, top=-.15;
  conduit([[left,charger.y+1.9],[left,charger.y-.35],[left,charger.y-.62],[left,first.y+.46],[first.x-.12,first.y+.46]]);
  for(const pad of returns.slice(1)){
    conduit([[left,pad.y+.46],[pad.x-.12,pad.y+.46]]);
  }
  conduit([[shop.x+1.12,shop.y+.52],[right,shop.y+.52],[right,collector.y+.53],[collector.x+1.16,collector.y+.53]]);
  conduit([[exit.x+.56,exit.y-.22],[exit.x+.56,top],[right,top],[right,collector.y+.1]]);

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
    ...returns.map(p=>[p.x+.5,p.y+.5,1.12,'#80bbb125']),
    [exit.x+.5,exit.y+.55,1.46,'#7aacc650'],
    [collector.x+.53,collector.y+.83,1.34,'#db9f4c36']
  ]){
    const pool=ground.createRadialGradient(x,y,0,x,y,r);
    pool.addColorStop(0,color);
    pool.addColorStop(1,'#0000');
    ground.fillStyle=pool;
    ground.fillRect(x-r,y-r,r*2,r*2);
  }

  ground.restore();
}
