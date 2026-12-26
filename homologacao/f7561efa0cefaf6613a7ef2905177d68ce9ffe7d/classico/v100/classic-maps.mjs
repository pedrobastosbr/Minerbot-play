// Cada par XY é uma casa, com origem no canto superior esquerdo.
// Nome, saída, coletor, caixas, depósitos, rochas e mecanismos adicionais.
// Uma caixa sem depósito correspondente já vem carregada, salvo na remessa.
const rooms=[
 ['Primeira carga',21,24,'27','',''],
 ['Veio de bronze',31,23,'27','25','13 33'],
 ['Desvio',41,14,'17','16','21 22 23 24 35 45'],
 ['Galeria leste',11,44,'24','34','13 23 33 43 46 47'],
 ['Cotovelo',41,45,'27','25','14 24 34 44 17 37'],
 ['Travessia',11,15,'37','35','24 34 44 27 47 12 32'],
 ['Rampa oeste',31,12,'46','16','25 35 44 43 22 28'],
 ['Poço central',41,33,'17','13','22 32 42 24 34 26 36 37'],
 ['Duas frentes',21,24,'17 47','14 44','13 33 43 26 36'],
 ['Bifurcação',41,34,'16 47','14 44','13 23 43 25 26 36 48'],
 ['Pátio estreito',11,25,'37 14','35 15','24 34 44 27 47 42'],
 ['Interseção',31,23,'17 46','15 43','12 22 42 34 35 36 28'],
 ['Parede dupla',41,35,'16 43','15 45','14 24 33 26 36 37 22'],
 ['Eixo comum',11,33,'27 47','25 43','12 22 32 42 16 36 38'],
 ['Linha de prata',21,14,'47 17','44 15','13 23 33 43 25 35 26 37'],
 ['Cruzamento',31,24,'37 16','34 14','13 23 33 43 25 26 27 46'],
 ['Ponte',41,34,'17 46','16 43','23 25 26 36 37 12 32'],
 ['Fenda',21,13,'47 17','43 14','12 22 32 42 24 34 35 26 37'],
 ['Três remessas',31,24,'17 37 46','14 34 44','13 23 33 43 26 27'],
 ['Gargalo',11,33,'16 27 47','13 23 43','12 22 32 42 35 36 37'],
 ['Ferrovia',41,15,'47 16 33','45 14 35','12 22 32 42 26 36 37'],
 ['Entre pilares',21,34,'17 27 46','14 24 44','13 23 33 43 36 37 38'],
 ['Última fundição',11,23,'47 16 37','43 13 33','12 22 32 42 25 26 27 28'],
 ['Frete intersetorial',42,null,'27','','16 36 14 34 44 17 37',{send:true}],
 ['Recepção',11,45,'','25','14 24 34 44 16 36',{shop:8}],
 ['Encaixe quadrado',41,46,'24','','22 13 33 14 34 15 35',{pull:'bar',shop:8}],
 ['Encaixe redondo',11,16,'34','','23 32 43 24 44 25 45',{pull:'ball',shop:8}],
 ['Encaixe triangular',31,45,'23','','12 21 32 13 33 14 34 36',{pull:'spike',shop:8}],
 ['Campo magnético',21,15,'33','','22 32 42 23 43 24 44 26',{pull:'magnet',shop:8}],
 ['Linha de força',41,44,'17','14','13 23 33 43 26 36',{pipe:6}],
 ['Fuga de corrente',11,14,'47','44','13 23 33 43 25 35',{pipe:8,pulse:true}],
 ['Apagão',31,35,'17','15','14 24 34 44 26 36',{pipe:3,dark:true,shop:8}],
 ['Frete no escuro',12,null,'37','','22 32 42 23 43 26 46',{send:true,dark:true,shop:8}],
 ['Retorno da energia',41,13,'','23','12 22 32 42 17 36',{pipe:6,pulse:true}],
 ['Primeira perfuração',11,24,'27','25','14 34 44 16 36',{drill:true,shop:8}],
 ['Ouro bruto',41,15,'47','45','14 24 34 44 26 36',{drill:true,shop:8,pipe:6}],
 ['Saída soterrada',31,34,'17','14','13 23 33 43 25 35',{exitCover:true,shop:8}],
 ['Despejo oculto',11,45,'27','25','14 24 34 44 16 36',{pitCover:true,shop:8}],
 ['Escavação dupla',41,24,'17 47','14 44','13 23 33 43 26 36',{exitCover:true,pitCover:true,shop:8}],
 ['Sombra da mina',21,16,'34','','23 32 43 24 44 25 45',{pull:'ball',dark:true,shop:8,exitCover:true}],
 ['Carga de precisão',41,46,'24','','13 22 33 14 34 15 35',{pull:'spike',shop:8,pitCover:true,pipe:7}],
 ['Veio profundo',31,14,'37','34','13 23 33 43 26 46',{drill:true,shop:8,pitCover:true,pipe:6,pulse:true}],
 ['Reserva',11,35,'17','15','14 24 34 44 26 36',{charge:28,shop:8}],
 ['Último fôlego',41,24,'17 47','14 44','13 23 43 26 36',{charge:18,shop:8,exitCover:true,pipe:2}],
 ['Reator',21,null,'27','25','13 23 33 43 16 36',{reactor:24,shop:8}],
 ['Isótopos',41,null,'47','45','13 23 33 43 26 36',{reactor:44,shop:8,pipe:6,exitCover:true}],
 ['Circuito misto',31,14,'47 17','45 15','13 23 33 43 26 36',{reactor:44,shop:8,pitCover:true}],
 ['Núcleo escuro',11,44,'17 47','15 45','13 23 33 43 26 36',{reactor:14,shop:8,dark:true,pipe:2,pulse:true,exitCover:true}],
 ['Coração da mina',31,44,'17 47','15 45','13 23 43 26 36 37',{reactor:14,shop:8,pipe:2,pulse:true,exitCover:true,pitCover:true,drill:true}]
];
const cells=row=>row?row.split(' ').map(Number):[];
export const settings=n=>rooms[n-2]?.[6]??{};
export function campaign(){
 const phases=rooms.map(([name,exit,pit,boxes,ore,walls,opt={}],i)=>{
  const n=i+2,id='mine-'+n,components=[],objectives=[],deliveryIds=[];
  function add(type,xy,props={}){
   const key=id+'-'+type+'-'+components.length;
   components.push({id:key,type,at:{x:Math.floor(xy/10),y:xy%10},props});
   return key;
  }
  add('entry',29,{facing:'north'});
  if(n%5===0)add('dock',52);
  if(opt.shop)add('shop',opt.shop,{facing:'east'});
  if(opt.charge)add('charger',opt.charge,{sessions:2});
  if(opt.reactor)add('charger',opt.reactor-10,{sessions:5,receiver:'east',initialCharges:0});
  if(opt.pipe){
   add('pipe',opt.pipe,{turns:0});
   add('rupture',opt.pipe+10,{turns:0,power:opt.pulse?'pulse':'on',...(opt.pulse?{interval:'2'}:{})});
  }
  const collectorId=opt.send?undefined:pit!==null?add('collector',pit,opt.pitCover?{cover:'gold'}:{}):add('collector',54);
  const deposits=cells(ore),crates=cells(boxes);
  for(let k=0;k<Math.max(deposits.length,crates.length);k++){
   const radioactive=!!opt.reactor&&k===0;
   const cargo={deliveryId:id+'-load-'+k,ore:radioactive?'radioactive':n<11?'bronze':n<21?'silver':'gold'};
   if(!opt.send)deliveryIds.push(cargo.deliveryId);
   if(deposits[k])add('ore',deposits[k],{...cargo,...(opt.drill&&!radioactive?{rock:true}:{})});
   if(crates[k])add('crate',crates[k],{mobility:n<26?'push-only':'official',
    cargo:deposits[k]||opt.send?null:cargo,sockets:radioactive?[null,'bar',null,'bar']:opt.pull?[null,null,opt.pull==='magnet'?null:opt.pull,null]:['ball','spike','bar','bar'],
    magnets:[],...(radioactive?{radioactive:true}:{})});
  }
  if(deliveryIds.length)objectives.push({id:id+'-goal',type:'delivery',collectorId,deliveryIds});
  add('exit',exit,{objectiveIds:objectives.map(o=>o.id),destination:n===50?{kind:'complete'}:{kind:'phase',phaseId:'mine-'+(n+1)},...(opt.exitCover?{cover:'gold'}:{})});
  for(const xy of cells(walls))add('wall',xy,{material:'obsidian'});
  return {id,name,components,objectives,grid:{columns:6,rows:11},environment:{dark:!!opt.dark,requiresMagneticDelivery:false}};
 });
 return {schemaVersion:'2.0.0',profile:'v100-authoring-v1',rulesetVersion:'minerbot-v100',campaignId:'classic-2',title:'Clássica',description:'',base:{templateId:'official-base-v100'},phases};
}
