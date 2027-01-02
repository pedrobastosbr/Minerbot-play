import {storage as localStorage} from './../preview-storage.mjs';
import {gatePaint,gateInk} from '../desafios/v1/phase-portal.mjs?v=5';
import {slatePainter} from '../slate.mjs';
import {drawInternal} from '../internal-art.mjs';
import {FINISHES} from '../mc07.mjs?v=1';
import {activeDrafts,editableLimit,capacityMessage} from './capacity.mjs?build=829fe79c651c';
import {drawPipes,pipeTypes,fit,orientations,outlets,directionNames} from '../desafios/v100/pipes.mjs';
import {publishCommunity,ownPublications,withdrawPublication,readAuthor} from './community-publish.mjs?build=829fe79c651c';
import {nativePreview,restoreV100Session} from './runtime-router.mjs?build=829fe79c651c';
import {createRobotPresenter,chargeControl,soundMuted,toggleSound} from '../desafios/v1/robot-motion.mjs';
import {createV100ComponentPreview} from '../desafios/v1/v100-presentation.mjs?build=829fe79c651c';
import {encodeChallengeLink} from '../desafios/v1/link-codec.mjs';
import {prepareChallengeShare,openChallengeFile} from './simple-flow.mjs?build=829fe79c651c';
import {configureCrate,portalSettings,createBlankCampaign,createStudioDocument,saveStudioDocument,saveStudioEdit,readStudioDocuments,isStudioDocumentTrashed,trashStudioDocument,restoreTrashedStudioDocument} from './model.mjs?build=829fe79c651c';
import {readCard,updateCard,BASE_SELECTION,CAMPAIGN_STATES,inspectCampaign,completedTestFor,filterCampaigns,saveVerifiedRecord,readVerifiedRecord,saveEditorView,readEditorView,duplicateCampaignDocument} from './catalog.mjs?build=829fe79c651c';
import {validatePilotCampaign,isV100,createCommunitySession,commandCommunitySession,pauseCommunitySession,saveCommunityProgress,loadCommunityProgress,createCompletionProof,verifyCompletionProof,hashProofData,canonicalProofJSON} from './runtime-router.mjs?build=829fe79c651c';
import {squareCoupling,insideBase,gateAvailable,GATE_COLORS,baseGates,baseLayout,baseStations,workshopOffer,classicBaseId,openBaseId,phaseLimit,usesBaseZero,defaultV100Props,freeLetter,chargerSessionLimit,PHASE_THEMES,VEGETATION_TYPES,receiverAt,ROCK_TYPES,WRECK_MODELS,V100_LABELS,V100_TYPES,V100_TOOLS,V100_TOOL_LABELS,officialBase,upgradeToV100} from '../desafios/v100/authoring.mjs';
import {createV100Embed} from './v100-embed.mjs?build=829fe79c651c';
import {standardBasePhase} from '../engine/standard-base.mjs?v=1';
import {mineExitOpen} from '../world.mjs';
import {verifyWithLocalService} from './service-client.mjs?build=829fe79c651c';
import {SERVICE_STATES,loadServiceStates,filterServiceCampaigns} from './service-status.mjs?build=829fe79c651c';
import {readServiceLibrary,recoverServiceCampaign} from './service-library.mjs?build=829fe79c651c';
import {readServiceRecord,readServiceRecordHistory} from './service-record.mjs?build=829fe79c651c';
import {createServicePreviewController} from './service-preview.mjs?build=829fe79c651c';
import {createServiceReplayController,describeReplayCommand} from './service-replay.mjs?build=829fe79c651c';
import {comparePackageOrigin,isPackageComparisonCurrent,differenceEditorTarget,resolvePackageDifferenceTarget,createOriginNavigationContext,describeOriginReturn,resolveServiceDifferenceTarget} from './package-comparison.mjs?build=829fe79c651c';
import {createPackagePreviewController,createPackageReplayController} from './package-playback.mjs?build=829fe79c651c';
import {MAX_PACKAGE_BYTES,createCampaignPackage,readCampaignPackage,importCampaignPackage,hasPackageOrigin,readPackageOrigin} from './campaign-package.mjs?build=829fe79c651c';
import {compareWithService,resolveServiceConflict,readServiceRevision,presentCampaignDifference} from './conflicts.mjs?build=829fe79c651c';

const $=id=>document.getElementById(id),validate=validatePilotCampaign,labels={...V100_LABELS,crate:'Caixa',charger:'Carregador'};
const toolPaletteLabels={bar:'Encaixe quadrado',light:'Lanterna',magnet:'Ímã',drill:'Perfurador (broca)'};
const componentPalette=V100_TYPES.flatMap(type=>type==='wreck'?
 Object.entries(WRECK_MODELS).map(([model,name])=>model==='original'?{key:type,type,label:labels[type]}:
  {key:type+':'+model,type,model,label:'Robô '+name.toLowerCase()}):
 type==='tool'?V100_TOOLS.map(toolType=>({key:'tool:'+toolType,type,toolType,label:toolPaletteLabels[toolType]})):[{key:type,type,label:labels[type]}]);
const placementChoice=key=>componentPalette.find(choice=>choice.key===key)??rockVariants.find(choice=>choice.key===key);

const oreVariants=[['bronze','Bronze'],['silver','Prata'],['gold','Ouro'],['radioactive','Radioativo']]
 .map(([ore,label])=>({key:'ore:'+ore,type:'ore',ore,label}));
const rockVariants=[...oreVariants,
 {key:'gravel',type:'fragile',material:'gravel',label:'Cascalho'},
 {key:'obsidian',type:'wall',material:'obsidian',label:'Obsidiana'}];
const paletteGroups=[
 {icon:'wall',label:'Rochas',variants:rockVariants},
 {icon:'pipe',label:'Cano',variants:componentPalette.filter(choice=>pipeTypes.includes(choice.type))},
 {icon:'wreck',label:'Robô avariado',variants:componentPalette.filter(choice=>choice.type==='wreck')},
 {icon:VEGETATION_TYPES[0],label:'Plantas',variants:componentPalette.filter(choice=>VEGETATION_TYPES.includes(choice.type))},
];
const groupFor=type=>paletteGroups.find(group=>group.variants.some(choice=>choice.type===type));
const groupTool=group=>'group:'+group.icon;
const browsingGroup=()=>paletteGroups.find(group=>groupTool(group)===tool);
const placementGroup=()=>browsingGroup()??groupFor(placementChoice(tool)?.type);
function componentLabel(node){
 if(node.type==='internal')return 'Portal '+node.props.letter+(node.props.cover?' · oculto':'');
 if(node.type==='collector'&&node.props.cover)return 'Coletor · '+rockVariants.find(v=>(v.ore??v.material)===node.props.cover)?.label;
 if(node.type==='exit'&&node.props.cover)return 'Saída oculta · '+rockVariants.find(v=>(v.ore??v.material)===node.props.cover)?.label;
 if(node.type==='ore'){
  const metal=oreVariants.find(v=>v.ore===node.props.ore).label;
  return metal+(node.props.rock?' · Rocha intacta':' · Minério triturado');
 }
 if(node.props.material)return rockVariants.find(v=>v.material===node.props.material).label;
 if(node.props.radioactive)return 'Caixa radioativa';

 return node.type==='tool'?toolPaletteLabels[squareCoupling(node.props.tool)]:labels[node.type];
}

const originNavigation=createOriginNavigationContext(),serviceNavigation=createOriginNavigationContext();
const webStudio=document.documentElement.dataset.studioWeb==='true';
let trashMode=false;
let advancedMode=false,shareGeneration=0,shareResult=null;
const automaticJobs=new WeakMap(),readyShares=new WeakMap();
// Navigation belongs to the open document, never to its saved content or proof.
const editorContexts=new WeakMap();
const workflowCards=new WeakMap(),dialogFocus=new WeakMap();
let testPresentation=null,testPresentationRuntime=null,v100Test=null,v100EmbedKey='';

function syncTestMotion(){if(!testSession)return;const state=testSession.state,busy=testPresentation?.busy??false,charge=chargeControl(state);$('test-wait').textContent=charge.label;$('test-wait').title=charge.hint;for(const button of document.querySelectorAll('[data-move],#test-left,#test-right,#test-wait'))button.disabled=busy||testSession.paused||state.completed;$('test-restart').disabled=busy||testSession.paused||state.completed;$('test-new').disabled=busy;}
let phaseClipboard=null;
const groupSelection=new Set();

function selectionKind({type,props}){
 switch(type){
  case 'ore': return [type,props.ore,Boolean(props.rock)].join(':');
  case 'tool': return type+':'+squareCoupling(props.tool);
  case 'wreck': return type+':'+props.model;
  case 'crate': return [type,Boolean(props.radioactive),props.finish??0].join(':');
  default: return type;
 }
}
function toggleComponentSelection(p,node){
 const ids=new Set(groupSelection);
 if(selectedId)ids.add(selectedId);
 const first=p.components.find(c=>ids.has(c.id));
 if(first&&selectionKind(node)!==selectionKind(first)){
  announce('Use Shift com peças do mesmo tipo e variante.',true);
  return;
 }
 if(ids.has(node.id))ids.delete(node.id);
 else ids.add(node.id);
 groupSelection.clear();
 selectedId=null;selectedCell=null;tool='select';pairFirst=null;
 if(ids.size===1)selectedId=ids.values().next().value;
 else for(const id of ids)groupSelection.add(id);
 render();
}
const documents=new Map();let doc,phaseId,selectedId=null,selectedCell=null,tool='select',testSession=null,testConfig=null,proofGeneration=0,managerGeneration=0,managerCards=[],managerServiceAbort=null,managerServiceLoading=false,recordGeneration=0;
function element(tag,attrs={},text){const node=document.createElement(tag);for(const [key,value]of Object.entries(attrs)){if(key==='class')node.className=value;else node.setAttribute(key,value);}if(text!==undefined)node.textContent=text;return node;}
function button(text,fn,attrs={}){const b=element('button',attrs,text);b.onclick=fn;return b;}
let noticeTimer;
function announce(text,error=false){
 const notice=$('notice');
 clearTimeout(noticeTimer);
 notice.textContent=text;
 notice.style.color=error?'var(--red)':'var(--green)';
 noticeTimer=setTimeout(()=>{notice.textContent='';},error?9000:4500);
}
function savedStatus(ok){
 const status=$('save-status');
 status.textContent=ok?'Salvo neste navegador':'Não salvo. Baixe a campanha antes de sair.';
 status.dataset.state=ok?'saved':'error';
 status.removeAttribute('title');
}
function backupDraft(target){
 download(target.serialize(),target.source.campaignId+'-rascunho.json');
 announce('Para recuperar as fases, use Meus desafios → Abrir desafio.');
}
$('backup-draft').onclick=()=>backupDraft(doc);
$('retry-local').onclick=()=>{
 persist();
};
function persist(edited=false){
 try{
  const result=edited?saveStudioEdit(localStorage,doc,validate):saveStudioDocument(localStorage,doc);
  savedStatus(result.ok);
  if(!result.ok){$('save-status').title=result.message;return false;}
  if(result.copy){
   documents.set(result.latest.source.campaignId,result.latest);
   doc=result.copy;
   documents.set(doc.source.campaignId,doc);
   if($('metadata-dialog').open)$('metadata-title').value=doc.source.title;
   announce('Outra aba salvou uma versão diferente. Você está editando uma cópia em Meus desafios.');
  }
  saveEditorView(localStorage,doc,phaseId);
  return true;
 }catch{savedStatus(false);return false;}
}
window.addEventListener('beforeunload',event=>{
 if($('save-status').dataset.state==='error'){event.preventDefault();event.returnValue=true;}
});
function updateWorkflowStatus(){
 const captured=doc,snapshot=doc.serialize(),validation=doc.validate();
 let entry=workflowCards.get(captured);
 if(!entry||entry.snapshot!==snapshot){
  entry={snapshot,card:null};workflowCards.set(captured,entry);
  inspectCampaign(managerStorage(),captured,{readProgress:loadCommunityProgress,verifyProof:verifyCompletionProof}).then(card=>{if(workflowCards.get(captured)!==entry||captured.serialize()!==snapshot)return;entry.card=card.stale?null:card;if(doc===captured)drawWorkflowStatus(validation,entry.card);}).catch(()=>{});
 }
 drawWorkflowStatus(validation,entry.card);
}
function drawWorkflowStatus(validation,card){
 const ready=readyShares.get(doc),verified=ready?.snapshot===doc.serialize()&&ready.result.ok;
 const live=!testConfig?.missionIndex&&testConfig?.revision===doc.revision&&testSession?.mode==='campaign'?testSession:null;
 let state=!validation.ok?'fixes':verified||card?.state==='verified'?'verified':live?.state.completed?'completed':live?.commandCount>0?'testing':card?.state??'checking';
 let text={fixes:'Precisa de ajuste',verified:'Pronto para compartilhar',completed:'Conferindo solução…',testing:'Teste em andamento',ready:'Pronto para testar',checking:'Conferindo estado…'}[state];
 if(state==='completed'&&(!live||automaticJobs.get(live)?.result?.ok===false))text='Teste concluído · abra Compartilhar';
 if(state==='testing'&&(live?.state.over||(!live&&card?.progress?.over)))text='Bateria esgotada · retome o teste';
 else if(state==='testing'&&(live?.paused||(!live&&card?.progress?.paused)))text='Teste pausado';
 if(verified&&!ready.result.saved)text='Conferido · confirmação não salva';
 $('workflow-status').textContent=text;$('workflow-status').dataset.state=state;$('workflow-status').title=text;
 $('test').textContent=state==='testing'?'▷ Retomar teste':state==='verified'||state==='completed'?'▷ Ver teste':'▷ Testar';
}
function showFlowDialog(id){const dialog=$(id);if(dialog.open)return;dialogFocus.set(dialog,document.activeElement);dialog.showModal();}
for(const id of ['metadata-dialog','test-dialog','share-dialog'])$(id).addEventListener('close',()=>{updateWorkflowStatus();if(document.querySelector('dialog[open]')||!dialogFocus.has($(id)))return;const origin=dialogFocus.get($(id));dialogFocus.delete($(id));if(origin?.isConnected&&origin.getClientRects().length)origin.focus({preventScroll:true});else if(!$('manager-view').hidden)$('manager-heading').focus();else focusEditor();});
function closeTest(){if(v100Test){v100Test.pause(true);const saved=loadCommunityProgress(localStorage,testConfig.source,testConfig.options);if(saved.ok&&!testSession.state.completed)testSession=saved.runtime;}if(!$('test-dialog').open)return;testPresentation?.finish();if(testSession){pauseCommunitySession(testSession,true);persistTest();}workflowCards.delete(doc);$('test-dialog').close();updateWorkflowStatus();}
function clearTest(){v100Test?.dispose();v100Test=null;v100EmbedKey='';testPresentation?.reset();testPresentationRuntime=null;if(testSession)pauseCommunitySession(testSession,true);testSession=null;testConfig=null;proofGeneration++;$('test-proof').value='';$('test-proof-status').textContent='Concluir desde a base permite gerar um registro local. Publicação bloqueada.';}
function rememberEditor(){if(doc)editorContexts.set(doc,{phaseId,selectedId,selectedCell:selectedCell?{...selectedCell}:null,tool,expanded:document.querySelector('.phase-panel').classList.contains('expanded'),scroll:document.querySelector('.workspace').scrollTop});}
function focusEditor(){const target=tool==='select'||tool==='move'?selectedCell?$('editor-board').querySelector('[data-cell="'+String.fromCharCode(65+selectedCell.x)+(selectedCell.y+1)+'"]'):null:$('library').querySelector('[data-type="'+tool+'"]');(target??$('phase-title')).focus({preventScroll:true});}
async function selectDocument(next,{startAtBase=false}={}){
 if(next.source.campaignId==='classic-master-draft'&&!usesBaseZero(next.source)&&window.minerbotStudio?.account?.master){
  try{
   const {classicDraft}=await import('../classico/v100/classic-maps.mjs');
   if(!usesBaseZero(next.source)){
    const updated=next.upgradeClassicDraft(classicDraft(next.source));
    if(!updated.ok){announce(updated.message,true);return;}
   }
  }catch{announce('Não foi possível atualizar o rascunho da Clássica.',true);return;}
 }
 if(isTrashed(next.source.campaignId)){announce('Restaure este desafio pela lixeira antes de abrir.',true);showCampaigns();return;}
 trashMode=false;rememberEditor();hideManager();
 if(next!==doc){groupSelection.clear();pairFirst=null;doc=next;const context=editorContexts.get(doc);try{phaseId=context?.phaseId??readEditorView(localStorage,doc);}catch{phaseId=doc.source.phases[0].id;}if(phaseId!==BASE_SELECTION&&!doc.source.phases.some(p=>p.id===phaseId))phaseId=doc.source.phases[0].id;selectedId=context?.selectedId??null;selectedCell=context?.selectedCell??null;tool=context?.tool??'select';document.querySelector('.phase-panel').classList.toggle('expanded',context?.expanded??false);$('toggle-phases').setAttribute('aria-expanded',String(context?.expanded??false));clearTest();}
 if(startAtBase&&isV100(doc.source))selectPhase(BASE_SELECTION);
 else render();
 persist();document.querySelector('.workspace').scrollTop=editorContexts.get(doc)?.scroll??0;focusEditor();
}
function edit(command){
 const grouped=groupSelection.has(command.componentId);
 const result=grouped?doc.editComponents(command,[...groupSelection]):doc.execute(command);
 applyEdit(result,grouped&&command.type!=='remove');
 return result;
}
function applyEdit(result,keepGroup=false){
 if(result.switchMission){
  phaseId=doc.missionIndex?doc.editorSource.phases[0].id:BASE_SELECTION;
  selectedCell=selectedId=pairFirst=null;tool='select';
  document.body.classList.remove('components-open');
 }
 if(result.ok)baseAction=null;if(!result.ok){announce(result.message,true);render();return;}if(result.changed){if(!keepGroup)groupSelection.clear();documents.set(doc.editorSource.campaignId,doc);clearTest();if(!doc.editorSource.phases.some(p=>p.id===phaseId)&&phaseId!==BASE_SELECTION)phaseId=doc.editorSource.phases.at(-1).id;persist(true);if(!$('manager-view').hidden)refreshManager();}render();}
function phase(){return doc.editorSource.phases.find(p=>p.id===phaseId);}
const componentPreviews=new Map();
const pipeImages=['pipe-straight-v1.png','pipe-elbow-v1.png'].map(name=>{
 const image=new Image();
 image.src='../assets/'+name;
 return image;
});
function pipePreview(host,type,options){
 const canvas=element('canvas',{class:'v100-canvas','aria-hidden':'true'});
 canvas.width=canvas.height=160;
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 host.append(canvas);
 const render=()=>drawPipes(canvas.getContext('2d'),...pipeImages,160,0,[{x:0,y:0,type,turns:options.turns??0,connected:options.connected,power:options.power}]);
 for(const image of pipeImages)image.addEventListener('load',render);
 render();
 return {dispose(){for(const image of pipeImages)image.removeEventListener('load',render);canvas.remove();}};
}
const pairImage=new Image();
pairImage.src='../assets/portal-interno-a.png';
function previewComponent(host,type,options){
 if(type==='internal'){
  const canvas=element('canvas',{'aria-hidden':'true'});
  canvas.width=canvas.height=160;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  host.append(canvas);
  const draw=()=>drawInternal(canvas.getContext('2d'),pairImage,{letter:options.letter??'A'},80,80,160,0,options.open!==false);
  if(pairImage.naturalWidth)draw();else pairImage.addEventListener('load',draw,{once:true});
  return;
 }
 if(options.radioactive||options.receiver){
  const sprite=element('span',{'aria-hidden':'true',class:'energy-art'});
  const cargo=options.cargo?.ore;
  const index=options.radioactive?(cargo==='radioactive'?5:6):options.plate?7:8+(options.initialCharges??0);
  sprite.style.backgroundImage="url('../assets/energia-dupla.png')";
  sprite.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100/3+'%';
  if(options.receiver)sprite.style.transform='rotate('+({east:0,south:90,west:180,north:270})[options.receiver]+'deg)';
  host.append(sprite);
  if(options.radioactive&&cargo&&cargo!=='radioactive'){
   const layer={bronze:12,silver:13,gold:14}[cargo];
   const metal=element('span',{'aria-hidden':'true',class:'energy-art'});
   metal.style.backgroundImage="url('../assets/mc07-v1.png')";
   metal.style.backgroundSize='500% 500%';
   metal.style.backgroundPosition=(layer%5)*25+'% 50%';
   host.append(metal);
  }
  return;
 }
 if(type==='crate'&&options.cargo?.ore==='radioactive'){
  const view=previewComponent(host,type,{...options,cargo:null,empty:true});
  const pile=element('span',{'aria-hidden':'true'});
  pile.style.cssText='position:absolute;inset:16%;pointer-events:none;z-index:11';
  previewComponent(pile,'ore',{ore:'radioactive'});
  host.append(pile);
  return view;
 }
 if(type==='ore'||options.material){
  const {x,y}=options.at??{x:0,y:0};
  const sprite=element('span',{'aria-hidden':'true'});
  const row={bronze:0,silver:1,gold:2,radioactive:3,gravel:4,obsidian:5}[options.material??options.ore]??1;
  const column=options.material||options.rock?(x+2*y)%3:3;
  sprite.style.cssText='position:absolute;inset:-5%;pointer-events:none;background-size:400% 600%;background-repeat:no-repeat';
  sprite.style.backgroundImage=column!==3 && !options.vegetation
    ? "url('../assets/afloramentos.png')"
    : "url('../assets/minerais-128.png?v=5')";
  sprite.style.backgroundPosition=column*100/3+'% '+row*20+'%';
  host.append(sprite);
  return;
 }
 const plant=VEGETATION_TYPES.indexOf(type);
 if(plant!==-1){
  const sprite=element('span',{'aria-hidden':'true'});
  sprite.style.cssText='position:absolute;inset:10%;pointer-events:none;background-size:200% 200%;background-repeat:no-repeat';
  sprite.style.backgroundImage="url('../assets/cave-plants.png')";
  sprite.style.backgroundPosition=(plant%2)*100+'% '+Math.floor(plant/2)*100+'%';
  if(options.inactive)sprite.style.opacity='.35';
  host.append(sprite);
  return;
 }
 if(type==='crate'&&Object.hasOwn(options,'cargo')){
  options.empty=!options.cargo;
  options.ore={bronze:'B',silver:'S',gold:'G'}[options.cargo?.ore]??'B';
 }
 const view=pipeTypes.includes(type)?pipePreview(host,type,options):createV100ComponentPreview(host,type,options);componentPreviews.set(host,view);return view;}
function pruneComponentPreviews(){for(const [host,view]of componentPreviews)if(!host.isConnected){view.dispose();componentPreviews.delete(host);}}
function artwork(type,options={}){const wrap=element('span',{class:'art-wrap'});wrap.style.position='relative';previewComponent(wrap,type,{asset:name=>'../assets/'+name,...options});return wrap;}
function exitArtwork(source,destination){
 if(destination?.kind==='phase')return {number:source.phases.findIndex(phase=>phase.id===destination.phaseId)+1};
 return {final:true};
}
function putArt(cell,type,cargo,props={},source=doc.editorSource,currentPhase=phaseId){cell.classList.toggle('placed-tool',type==='tool');const label=cell.getAttribute('aria-label')??'A1',options={asset:name=>'../assets/'+name,at:{x:label.charCodeAt(0)-65,y:parseInt(label.slice(1),10)-1}};Object.assign(options,props);if(type==='crate')options.cargo=cargo;if(type==='exit'){options.open=props.activation==='always'||(!props.activation&&!source.phases.find(p=>p.id===currentPhase)?.objectives.length&&currentPhase!==BASE_SELECTION);Object.assign(options,exitArtwork(source,props.destination??(currentPhase===BASE_SELECTION?{kind:'phase',phaseId:source.phases[0].id}:undefined)));}if(type==='entry'){const index=source.phases.findIndex(p=>p.id===currentPhase);options.number=index;options.open=true;}if(type==='internal')options.open=!source.phases.find(p=>p.id===currentPhase)?.components.some(c=>c.type==='internal'&&c.props.letter===props.letter&&c.props.cover);
 options.vegetation=source.phases.find(p=>p.id===currentPhase)?.environment?.theme==='vegetation';
 if(['internal','exit','collector'].includes(type)&&options.cover){
  previewComponent(cell,'ore',{ore:options.cover,rock:true,at:options.at,vegetation:options.vegetation});
  const mark=element('span',{'aria-hidden':'true'},type==='collector'?'C':type==='internal'?options.letter:options.final?'EXIT':String(options.number).padStart(2,'0'));
  mark.style.cssText='position:absolute;bottom:1px;right:1px;background:#11212b;color:#83edff;font:bold 11px monospace;padding:2px;border-radius:4px';
  if(cell.hasAttribute('data-cell'))cell.append(mark);
  return;
 }
 previewComponent(cell,type,options);}
function field(parent,label,control){control.setAttribute('aria-label',label);const wrap=element('label',{},label);wrap.append(control);parent.append(wrap);return control;}
function input(value,onchange,attrs={}){const c=element('input',attrs);c.value=value;c.onchange=()=>onchange(c.value);return c;}
function select(value,choices,onchange){const c=element('select');for(const [v,label]of choices)c.append(element('option',{value:v},label));c.value=value;c.onchange=()=>onchange(c.value);return c;}
const isPlant=node=>VEGETATION_TYPES.includes(node?.type);
const plantPlacement=()=>VEGETATION_TYPES.includes(tool);
$('plant-snap').onchange=render;

function paintGate(node,color){
 node.dataset.color=color;
 node.style.setProperty('--gate',gatePaint[color]);
 node.style.setProperty('--ink',gateInk(color));
}
const gateNames={yellow:'amarelo',green:'verde',blue:'azul',red:'vermelho',black:'preto',white:'branco'};
const gateLabel=color=>'Portal '+gateNames[color];
function missionName(gate){
 return gate.name||'Missão '+({yellow:'amarela',red:'vermelha',black:'preta',white:'branca'}[gate.color]??gateNames[gate.color]);
}
function renderGates(source,hub){
 const gates=baseGates(source),first=gates[0];
 const current=gates[doc.missionIndex]??first;
 $('current-mission').textContent=missionName(current);
 $('current-mission').title=gateLabel(current.color);
 if(!hub)return;
 const chosen=gates.find(g=>samePosition(selectedCell,g.at));
 $('base-card').setAttribute('aria-pressed',String(!chosen||!!baseAction));
 $('enter-mission').hidden=!chosen||!!baseAction;
 $('base-tools').hidden=!!selectedCell&&!baseAction;
 const layout=baseLayout(source);
 const machines=$('base-machines');
 machines.replaceChildren();
 for(const [key,label,count] of [['shop','Loja',Number(!!layout.shop)],['chargers','Carregador',layout.chargers.length],['collectors','Coletor',layout.collector?1+(layout.extraCollectors?.length??0):0]]){
  const locate=key==='shop'&&count;
  const control=button('',()=>{
   if(locate){
    selectedCell=layout.shop;baseAction=null;render();$('properties').scrollTop=0;
   }else startBaseAction({key,label});
  },{'data-machine':key,'aria-label':(locate?'Selecionar ':'Adicionar ')+label.toLowerCase(),'aria-pressed':String(baseAction?.key===key)});
  control.append(element('span',{},label),element('small',{},String(count)),element('span',{'aria-hidden':'true'},locate?'→':'+'));
  machines.append(control);
 }
 const count=chosen===first?source.phases.length:chosen?.phases?.length??0;
 $('enter-mission').textContent=count?'Editar missão':'Criar fase 01';
 $('gate-picker').replaceChildren();
 $('gate-list').replaceChildren();
 // Preview all reachable missions, including chains, without changing the draft.
 const reachable=new Set();
 for(let step=0;step<gates.length;step++){
  for(const g of gates)if((g===first||g.phases?.length)&&gateAvailable(g,reachable))reachable.add(g.color);
 }
 for(const color of GATE_COLORS){
  const gate=gates.find(g=>g.color===color);
  const selected=gate?gate===chosen&&!baseAction:baseAction?.color===color;
  const label=(gate?'Selecionar ':'Adicionar ')+gateLabel(color).toLowerCase();
  const pick=()=>{
   if(!gate){startBaseAction({key:'gate',color});return;}
   baseAction=null;selectedCell=gate.at;
   $('close-phases').click();
   if(mobileEditor.matches)document.body.classList.add('components-open');
   render();$('properties').scrollTop=0;
  };
  const swatch=button(gate?'H':'+',pick,{'aria-label':label,title:label,'aria-pressed':String(selected)});
  paintGate(swatch,color);
  $('gate-picker').append(swatch);
  if(!gate)continue;
  const row=button('',pick,{'aria-pressed':String(selected)});
  paintGate(row,color);
  const {x,y}=gate.at;
  const size=gate===first?source.phases.length:gate.phases?.length??0;
  row.append(element('strong',{},missionName(gate)),element('small',{},size+(size===1?' fase':' fases')),element('small',{},gateLabel(color)+' · '+String.fromCharCode(65+x)+(y+1)+' · '+(gate.open?'Aberto':'Bloqueado')));
  const unlocks=gates.filter(g=>g.requires?.includes(color));
  if(unlocks.length)row.append(element('small',{class:'gate-links'},'Libera '+unlocks.map(g=>gateNames[g.color]).join(', ')));
  if(!gateAvailable(gate,reachable))row.append(element('small',{class:'gate-warning'},'Sem caminho de acesso'));
  $('gate-list').append(row);
 }
}
function unlockSettings(container,gates,gate){
 const panel=element('fieldset',{class:'unlock-rules'});
 panel.append(element('legend',{},'Ao concluir esta missão, liberar'));
 if(!gates.some(g=>g!==gate&&(g.color!=='yellow'||!g.open))){
  panel.append(element('p',{},'Adicione outro portal à Base para criar uma regra.'));
 }else{
  for(const target of gates){
   if(target===gate)continue;
   const label=element('label');
   paintGate(label,target.color);
   const box=element('input',{type:'checkbox','data-unlock':target.color,'aria-label':'Liberar '+gateLabel(target.color).toLowerCase()});
   box.checked=target.requires?.includes(gate.color)??false;
   if(target.color==='yellow'&&target.open)continue;
   box.onchange=()=>{
    const scroll=$('properties').scrollTop;
    const result=edit({type:'base-unlock',from:gate.color,to:target.color,enabled:box.checked});
    const next=$('properties').querySelector('[data-unlock="'+target.color+'"]');
    next.focus({preventScroll:true});
    $('properties').scrollTop=scroll;
    if(!result.ok){
     const error=element('small',{role:'alert',class:'gate-warning'},result.message);
     next.parentElement.querySelector('span').append(error);
     error.scrollIntoView({block:'nearest'});
     return;
    }
    const updated=baseGates(doc.source).find(g=>g.color===target.color);
    announce(gateLabel(target.color)+(updated.open?' aberto desde o início.':box.checked?' será liberado ao concluir '+missionName(gate)+'.':' ainda depende de outra missão.'));
   };
   const text=element('span',{},gateLabel(target.color));
   if(target.name)text.append(element('small',{},target.name));
   if(target.requires?.length&&!box.checked)text.append(element('small',{},'Já tem outra regra'));
   label.append(box,element('i',{'aria-hidden':'true'}),text);
   panel.append(label);
  }
  panel.append(element('p',{},'Os portais marcados começam bloqueados. Basta concluir uma das missões que os liberam. Desmarcar a última regra abre o portal desde o início.'));
 }
 container.append(panel);
}
function inspectGate(container,piece){
 const gates=baseGates(doc.source),gate=gates[piece.index];
 const update=patch=>{
  Object.assign(gate,patch);
  edit({type:'base-gates',gates});
 };
 const options=GATE_COLORS.filter(color=>color!=='yellow'||gate.color==='yellow').map(color=>{
  const used=color!==gate.color&&gates.some(g=>g.color===color);
  return [color,used?'Trocar com '+gateLabel(color).toLowerCase():gateLabel(color)];
 });
 if(gate.color!=='yellow')field(container,'Cor',select(gate.color,options,color=>{
  const other=gates.find(g=>g.color===color);
  if(other)other.color=gate.color;
  update({color});
 }));
 field(container,'Nome da missão',input(gate.name,value=>update({name:value.trim()}),{maxlength:60,placeholder:missionName({...gate,name:''})}));
 if(gate.color==='yellow'&&gate.open)container.append(element('p',{class:'gate-note'},'Missão inicial obrigatória · Portal aberto'));
 else field(container,'Estado inicial',select(String(gate.open),[['true','Aberto'],['false','Bloqueado']],v=>update({open:v==='true'})));
 if(gate.requires){
  const names=gate.requires.map(color=>missionName(gates.find(g=>g.color===color)));
  container.append(element('p',{class:'gate-note'},'Abre ao concluir '+names.join(' ou ')+'. Abrir desde o início remove essa condição.'));
 }else if(!gate.open){
  container.append(element('p',{class:'gate-note gate-warning'},'Nenhuma missão libera este portal. Selecione outra missão e marque este destino.'));
 }
 rotateModule(container,gate,gate.module==='auto'?{}:gate,(key,module)=>update({module}));
 const count=piece.index?gate.phases?.length??0:doc.source.phases.length;
 if(!count&&gates.some(g=>g.requires?.includes(gate.color))){
  container.append(element('p',{class:'gate-note gate-warning'},'Crie a primeira fase para que esta missão possa liberar outros portais.'));
 }
 container.append(button(count?'Editar missão':'Criar fase 01',()=>enterMission(piece.index),{class:'primary'}));
 unlockSettings(container,gates,gate);
 if(piece.index>0&&gate.color!=='yellow'){
  container.append(button('Excluir portal',()=>confirmRemoveGate(gates,gate,count),{class:'remove-gate','aria-haspopup':'dialog'}));
 }
}
function confirmRemoveGate(gates,gate,count){
 const dialog=$('remove-gate-dialog'),target=doc,revision=doc.revision;
 const affected=gates.filter(g=>g.requires?.includes(gate.color));
 const opened=affected.filter(g=>g.requires.length===1);
 $('remove-gate-heading').textContent='Excluir o '+gateLabel(gate.color).toLowerCase()+'?';
 const phases=count===1?' e sua única fase':count?' e todas as suas '+count+' fases':'';
 let warning='Você perderá a missão “'+missionName(gate)+'”'+phases+', incluindo todo o conteúdo dela.';
 if(affected.length)warning+=' As regras de desbloqueio ligadas a essa missão serão removidas.';
 if(opened.length)warning+=' Com isso, '+opened.map(g=>gateLabel(g.color)).join(', ')+(opened.length===1?' ficará aberto':' ficarão abertos')+' desde o início.';
 $('remove-gate-description').textContent=warning;
 dialog.returnValue='';
 dialog.onclose=()=>{
  dialog.onclose=null;
  if(dialog.returnValue!=='remove')return;
  if(target!==doc||revision!==doc.revision){announce('O desafio mudou. Selecione o portal novamente.',true);return;}
  const result=doc.execute({type:'base-remove-gate',color:gate.color});
  if(result.ok)selectedCell=null;
  applyEdit(result);
  if(result.ok){announce(gateLabel(gate.color)+' excluído.');$('base-card').focus({preventScroll:true});}
 };
 dialog.showModal();
}
// Topmost first. Picking, inspection and rendering share this stacking order.
function basePieces(source){
 const layout=baseLayout(source);
 const pieces=[
  ['spawn','Robô'],['down','Saída para a primeira fase'],
 ].map(([key,label])=>({key,label,at:layout[key]}));
 if(layout.shop)pieces.push({key:'shop',label:'Loja',at:layout.shop,index:0});
 if(layout.collector)[layout.collector,...(layout.extraCollectors??[])].forEach((at,index)=>pieces.push({key:'collectors',label:'Coletor '+(index+1),at,index}));
 for(const [key,name] of [['chargers','Carregador'],['walls','Parede'],['plants','Samambaia']]){
  layout[key].forEach((at,index)=>pieces.push({key,index,at,label:key==='chargers'?name+' '+(index+1):name}));
 }
 baseGates(source).forEach((gate,index)=>pieces.push({...gate,index,key:'gate',label:gateLabel(gate.color)}));
 return source.base.gates?pieces.filter(piece=>piece.key!=='down'):pieces;
}
function samePosition(a,b){return a?.x===b?.x&&a?.y===b?.y;}
let baseAction=null;
function startBaseAction(piece){
 baseAction=piece;selectedCell=null;
 document.body.classList.remove('components-open');
 render();
 announce(piece?'Escolha o destino no mapa da Base.':'Seleção cancelada.');
}
function changeBase(piece,at){
 if(at&&!insideBase(at)){announce('A moldura é fixa. Use uma célula entre B2 e E11.',true);return;}
 const layout=baseLayout(doc.editorSource);
 let result;
 if(['shop','collectors','chargers'].includes(piece.key)){
  result=doc.execute({type:'base-machine',key:piece.key,index:piece.index,at});
 }else if(piece.key==='gate'&&piece.index!==0){
  const gates=baseGates(doc.source);
  if(piece.index===undefined)gates.push({color:piece.color,at,name:'',open:true,module:'auto'});
  else gates[piece.index].at=at;
  result=doc.execute({type:'base-gates',gates});
 }else{
  if(piece.key==='gate')layout.dock=at;
  else if(piece.index===undefined)layout[piece.key]=at;
  else if(!at)layout[piece.key].splice(piece.index,1);
  else layout[piece.key][piece.index]=at;
  result=doc.execute({type:'base-layout',layout});
 }
 if(result.ok){selectedCell=at;baseAction=null;announce(at?'Posição atualizada.':'Componente removido.');}
 applyEdit(result);
}
const baseCells=new WeakMap();
function baseDropAllowed(piece,cell){
 if(!insideBase(dropPoint(cell)))return false;
 if(samePosition(piece.at,dropPoint(cell)))return true;
 return baseCells.get(cell)?.every(other=>
  (piece.key==='spawn'&&other.key==='chargers')||(piece.key==='chargers'&&other.key==='spawn'));
}
function drawBaseCell(cell,coordinate,at,pieces,base,stations){
 const here=pieces.filter(piece=>samePosition(piece.at,at));
 if(!insideBase(at)){
  cell.classList.add('base-frame');
  if(!here.length){
   cell.disabled=true;
   cell.setAttribute('aria-label',coordinate+' · Moldura da Base');
   return;
  }
 }
 if(here.length&&!baseAction)cell.dataset.basePiece=here[0].key;
 const labels=here.map(piece=>piece.label);
 if(base.crates.some(cart=>samePosition(cart,at))){
  putArt(cell,'crate',{ore:'bronze'});labels.push('Carrinho de bronze');
 }else baseCells.set(cell,here);
 for(const piece of [...here].reverse()){
  const {key,index,color,module,open}=piece;
  if(piece===here[0]&&here.length>1)for(const node of cell.children)node.dataset.covered='';
  if(key==='spawn'){
   const sprite=robot({x:0,y:0,turns:0}).firstElementChild;
   sprite.classList.add('base-robot');cell.append(sprite);
  }else if(key==='gate'){
   putArt(cell,'dock',null,{module:module==='auto'?undefined:module,gateColor:color,open});
   cell.dataset.color=color;
   labels.push(open?'Aberto':'Bloqueado');
  }else if(key==='collectors')putArt(cell,'collector');
  else if(key==='shop')putArt(cell,'shop',null,{facing:base.shop.facing??'west'});
  else if(key==='chargers')putArt(cell,'charger',null,{sessions:stations[index].charges});
  else if(key==='down')putArt(cell,'exit',null,{activation:base.required.length?'objectives':'always'});
  else putArt(cell,({walls:'wall',plants:'fern'})[key]??key);
 }
 if(labels.length)cell.setAttribute('aria-label',coordinate+' · '+labels.join(' · '));
 cell.disabled=false;
 cell.onclick=()=>{
  if(baseAction){changeBase(baseAction,at);return;}
  selectedCell=here.length?at:null;
  if(here.length&&matchMedia('(max-width:700px)').matches)document.body.classList.add('components-open');
  render();
  $('properties').scrollTop=0;
 };
}
function inspectBase(container){
 const base=officialBase(doc.editorSource);
 const here=basePieces(doc.source).filter(piece=>samePosition(piece.at,selectedCell));
 $('inspector-title').textContent=baseAction?(baseAction.color?gateLabel(baseAction.color):baseAction.label):here[0]?.label||'Base';
 if(baseAction){
  container.append(element('p',{class:'help-card'},'Selecione uma célula livre entre B2 e E11.'),button('Cancelar',()=>startBaseAction(null)));
  return;
 }
 if(here.length&&!insideBase(selectedCell))container.append(element('p',{class:'gate-warning'},'Arraste esta peça para dentro da Base, entre B2 e E11.'));
 else if(here.length>1)container.append(element('p',{class:'help-card'},'Arraste a peça de cima para acessar a de baixo.'));
 else if(!here.length||here[0].key==='spawn')container.append(element('p',{class:'help-card'},'Arraste as peças entre B2 e E11. O robô pode iniciar sobre um carregador.'));
 if(here.length){
  const piece=here[0],{key,index}=piece;
  if(key==='gate')inspectGate(container,piece);
  if(key==='walls'||key==='plants')container.append(button('Remover',()=>changeBase(piece,null)));
  if(key==='shop'||key==='collectors'||key==='chargers'){
   const name={shop:'loja',collectors:'coletor',chargers:'carregador'}[key];
   container.append(button('Remover '+name,()=>changeBase(piece,null),{class:'remove-machine'}));
  }
  if(key==='shop')shopPanel(container,doc.editorSource.base);
  if(key==='chargers')field(container,'Sessões disponíveis',select(String(baseStations(base)[index].charges),Array.from({length:6},(_,n)=>[String(n),String(n)]),value=>edit({type:'base-charger',index,sessions:Number(value)})));
 }
}
function enterMission(index){
 const gates=baseGates(doc.source);
 const target=index??Math.max(0,gates.findIndex(g=>samePosition(selectedCell,g.at)));
 const result=doc.openMission(target);
 if(!result.ok){announce(result.message,true);return;}
 if(result.changed){clearTest();persist(true);}
 announce(missionName(gates[target]));
 document.body.classList.remove('components-open');
 selectPhase(doc.editorSource.phases[0].id);
 focusEditor();
}
function editorValidation(){
 return phaseId===BASE_SELECTION?doc.validate():validate(doc.editorSource);
}
function render(){$('test-phase').disabled=phaseId===BASE_SELECTION;
 $('campaign-settings').disabled=isTrashed(doc.editorSource.campaignId);
 $('toggle-components').setAttribute('aria-expanded',String(document.body.classList.contains('components-open')));
 const serviceContext=serviceNavigation.get(doc);$('service-return').hidden=!serviceContext;$('service-return').title=serviceContext?'Retomar serviço: '+serviceContext.label:'';
 const context=originNavigation.get(doc);$('origin-return').hidden=!context;$('origin-return').title=context?'Retomar: '+context.label:'';
 const source=phaseId===BASE_SELECTION?doc.source:doc.editorSource,p=phase(),vegetation=p?.environment?.theme==='vegetation';
 if(!vegetation&&(plantPlacement()||VEGETATION_TYPES.includes(browsingGroup()?.icon)))tool='select';
 if(tool!=='select'||selectedId||!p)groupSelection.clear();
 if(p&&selectedId&&!p.components.some(c=>c.id===selectedId))selectedId=null;
 $('plant-snap-label').hidden=!vegetation||!(plantPlacement()||isPlant(p.components.find(c=>c.id===selectedId)));
 $('campaign-title').textContent=source.title;$('revision').textContent='revisão '+doc.revision;$('undo').disabled=!doc.canUndo;$('redo').disabled=!doc.canRedo;$('phase-count').textContent=source.phases.length+' / '+phaseLimit(source);
 $('phase-add').disabled=$('rail-add').disabled=source.phases.length>=phaseLimit(source);$('phase-duplicate').disabled=!p||source.phases.length>=phaseLimit(source);$('phase-remove').disabled=!p||source.phases.length===1;
 const index=source.phases.findIndex(p=>p.id===phaseId);$('phase-copy').disabled=!p;
 $('phase-paste').disabled=!phaseClipboard||$('phase-add').disabled;
 $('phase-paste').title=phaseClipboard?'Colar '+phaseClipboard.phase.name:'Copie uma fase primeiro';
 const offset=1;
 const modern=isV100(source),hub=modern&&!p;
 document.body.classList.toggle('editing-base',hub);
 $('base-path').hidden=!modern;
 $('base-link').disabled=hub;
 $('base-link').setAttribute('aria-current',hub?'page':'false');
 $('mission-path').hidden=hub;
 $('mission-path').setAttribute('aria-current',hub?'false':'page');
 $('sequence-title').textContent=hub?'BASE':modern?'FASES DA MISSÃO':'FASES DO DESAFIO';
 $('back-to-base').hidden=!modern||hub;
 $('base-card').hidden=$('gate-list').hidden=$('base-tools').hidden=$('enter-mission').hidden=!hub;
 if(modern)renderGates(source,hub);

 $('rail-phase').textContent=index<0?'B':String(index+offset).padStart(2,'0');
 $('base').hidden=modern;
 $('base').classList.toggle('active',!p);
 $('editor-board').setAttribute('aria-label',hub?'Grade da Base 6 por 11':'Grade da fase 6 por 11');
 const validation=editorValidation();
 $('phase-list').replaceChildren();
 if(!hub)source.phases.forEach((item,i)=>{
  const issues=validation.issues.filter(issue=>issue.phaseId===item.id||issue.path.startsWith('/phases/'+i+'/'));
  const warning=issues.length?' · '+issues.length+' pendência(s)':'';
  const label='Fase '+(i+offset)+': '+item.name+warning;
  const b=button('',()=>selectPhase(item.id),{class:'phase-item'+(item.id===phaseId?' active':''),'aria-label':label,'aria-current':String(item.id===phaseId),title:label});
  b.dataset.index=i;
  b.dataset.phaseId=item.id;
  b.append(element('span',{class:'phase-grip','aria-hidden':'true',title:'Arrastar para reordenar'},'⠿'));
  b.append(element('span',{class:'phase-index'},String(i+offset).padStart(2,'0')),element('strong',{},item.name));
  if(issues.length)b.append(element('span',{class:'phase-warning','aria-hidden':'true'},'!'));
  $('phase-list').append(b);
 });
 const number=String(index+offset).padStart(2,'0');
 $('phase-number').textContent=p?number:'Base';
 const title=p?'Fase '+number+' · '+p.name:'Base';
 $('phase-title').setAttribute('aria-label',title);
 $('phase-title').title=title;
 $('reset-phase').disabled=!p||!isV100(source);
 const activeGroup=placementGroup();
 for(const b of $('library').children){
 const type=b.dataset.componentType,group=groupFor(type);
 const active=b.dataset.type===tool||(isV100(source)&&Boolean(group)&&group===activeGroup);
 b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
 b.hidden=(!isV100(source)&&!['entry','exit','collector','crate','wall','charger'].includes(type))||(!vegetation&&VEGETATION_TYPES.includes(type));
 b.disabled=!p;
 if(type==='wall'){
  const theme=isV100(source)?'minerals':vegetation?'vegetation':'classic';
  if(b.dataset.theme!==theme){b.dataset.theme=theme;b.firstElementChild.replaceWith(theme==='minerals'?artwork('ore',{ore:'gold',rock:true}):artwork('wall',{mossy:vegetation}));}
 }}document.querySelector('.library .panel-heading .muted').textContent=Array.from($('library').children).filter(b=>!b.hidden).length+' opções';$('migrate-v100').hidden=isV100(source);$('phase-add').disabled=source.phases.length>=phaseLimit(source);
 drawEditor(validation);renderProperties();renderIssues(validation);updateWorkflowStatus();pruneComponentPreviews();
}
function selectPhase(id,{keepPanel=false}={}){
 const returning=id===BASE_SELECTION&&doc.missionIndex;
 const origin=returning?doc.source.base.gates[doc.missionIndex].at:null;
 if(id===BASE_SELECTION)doc.openMission(0);
 baseAction=null;groupSelection.clear();pairFirst=null;phaseId=id;try{saveEditorView(localStorage,doc,id);}catch{}selectedId=null;selectedCell=origin;tool='select';if(!keepPanel){document.querySelector('.phase-panel').classList.remove('expanded');$('toggle-phases').setAttribute('aria-expanded','false');}render();}
let pairFirst=null;
// Transient settings belong to the open document and phase, never to a save.
const placementSettings=new WeakMap();
function settings(){
 let phases=placementSettings.get(doc);
 if(!phases)placementSettings.set(doc,phases=new Map());
 if(!phases.has(phaseId))phases.set(phaseId,{
  pieces:new Map(),charger:{sessions:1},ore:{rock:true,required:true},pair:{singleUse:false,covers:[]}
 });
 return phases.get(phaseId);
}
const canRequireDelivery=p=>!isV100(doc.editorSource)||p.components.some(c=>c.type==='collector');
const uniquePiece=type=>['entry','shop','dock','collector'].includes(type);
function placementNode(p){
 const choice=placementChoice(tool);
 if(!choice)return;
 const {type,model,toolType}=choice;
 if(['charger','exit','internal','ore','fragile','wall'].includes(type))return;
 const existing=uniquePiece(type)&&p.components.find(c=>c.type===type);
 const pieces=settings().pieces;
 const joined=type==='collector'&&Boolean(p.environment?.requiresMagneticDelivery);
 const original=existing?JSON.stringify([existing.props,joined]):null;
 if(!pieces.has(tool)||pieces.get(tool).original!==original){
  const props=structuredClone(existing?.props??defaultV100Props(type));
  if(type==='crate'){
   props.mobility='push-only';
   if(!isV100(doc.editorSource)){delete props.sockets;delete props.magnets;}
  }
  if(model)props.model=model;
  if(toolType)Object.assign(props,{tool:toolType,uses:toolType==='magnet'?1:5});
  pieces.set(tool,{id:'@'+phaseId+':'+tool,type,props,preset:true,original,joined});
 }
 const node=pieces.get(tool);
 node.at=existing?.at??{x:2,y:5};
 if(node.goalId&&(!canRequireDelivery(p)||!['default','none'].includes(node.goalId)&&!p.objectives.some(o=>o.id===node.goalId)))node.goalId='none';
 return node;
}
function changePiece(node,cmd){
 if(!node.preset)return edit(cmd);
 const previousTool=tool;
 const {props}=node;
 if(cmd.type==='crate'){
  props.cargo=cmd.ore==='empty'?null:{ore:cmd.ore};
  node.goalId=!props.cargo||cmd.ore==='radioactive'&&!props.radioactive?'none':cmd.goalId;
 }else if(cmd.type==='crate-finish'||cmd.type==='crate-socket'){
  const error=configureCrate(node,cmd,doc.editorSource.profile,()=>{node.goalId='none';});
  if(error)return announce(error.message,true);
 }else if(cmd.type==='facing')props.facing=cmd.facing;
 else if(cmd.type==='portal')node.props=portalSettings(props,cmd.key,cmd.value);
 else if(cmd.type==='variant')tool=cmd.value;
 else if(cmd.type==='property'){
  if(cmd.key==='model')tool=cmd.value==='original'?'wreck':'wreck:'+cmd.value;
  else if(cmd.key==='tool')tool='tool:'+cmd.value;
  else{
   if(['charge','uses'].includes(cmd.key)&&(!Number.isInteger(cmd.value)||cmd.value<0||cmd.value>(cmd.key==='charge'?53:5))){
    announce('Quantidade inválida.',true);renderProperties();pruneComponentPreviews();return;
   }
   props[cmd.key]=cmd.value;
   if(cmd.key==='turns')node.manualRotation=true;
  }
 }
 if(previousTool!==tool)render();
 else{renderProperties();pruneComponentPreviews();}
}
function placementActions(container){
 const actions=element('div',{class:'placement-actions'});
 actions.append(button('Restaurar padrão',()=>{
  const state=settings();
  if(tool==='internal'){state.pair={singleUse:false,covers:[]};pairFirst=null;}
  else if(tool==='charger')state.charger={sessions:1};
  else if(tool==='exit')delete state.exit;
  else if(placementGroup()?.icon==='wall')state.ore={rock:true,required:true};
  else{
   const node=state.pieces.get(tool);
   if(node)uniformCrates.get(doc)?.delete(node.id);
   state.pieces.delete(tool);
   if(node&&uniquePiece(node.type)){
    const fresh=placementNode(phase());
    fresh.props=defaultV100Props(node.type);
    if(node.type==='collector')fresh.joined=false;
   }
  }
  render();
 }));
 actions.append(button('Colocar no tabuleiro',()=>{
  $('close-components').click();$('phase-title').focus();
 },{class:'mobile-components primary'}));
 container.append(actions);
}

function cancelPair(){pairFirst=null;tool='select';render();announce('Criação do par cancelada.');}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(tool==='internal')cancelPair();
 if(baseAction&&!document.querySelector('dialog[open]'))startBaseAction(null);
});
// Keep the floor outside the grid flow and reuse it across edits.
const slateCanvas=element('canvas',{'aria-hidden':'true',class:'slate-floor'});
slateCanvas.width=630;
slateCanvas.height=1155;
const firstSlate=new Image();
let slateFloor=0;
function repaintSlate(){
 if(slateFloor)paintEditorSlate(slateCanvas.getContext('2d'),slateFloor,0,0,slateCanvas.width,slateCanvas.height);
}
const paintEditorSlate=slatePainter(firstSlate,repaintSlate);
firstSlate.onload=repaintSlate;
firstSlate.src='../assets/ardosia.png';
function drawEditor(validation){
 if(tool!=='internal')pairFirst=null;
 const p=phase(),board=$('editor-board'),base=isV100(doc.editorSource)?officialBase(doc.editorSource):standardBasePhase(doc.editorSource.phases[0].id).initialState;board.replaceChildren();const vegetation=p?.environment?.theme==='vegetation';
 board.style.backgroundImage=vegetation?"url('../assets/moss-floor.png')":p?"url('../assets/ardosia.png')":"url('../assets/base-industrial.png')";
 if(p && !vegetation && isV100(doc.editorSource)){
  const floor=doc.editorSource.phases.findIndex(item=>item.id===p.id)+1;
  if(floor!==slateFloor){slateFloor=floor;repaintSlate();}
  board.append(slateCanvas);
 }
 board.classList.toggle('ignore-plants',plantPlacement()||(!['select','move'].includes(tool))||(tool==='move'&&isPlant(p?.components.find(c=>c.id===selectedId))));
 const pieces=!p&&isV100(doc.editorSource)?basePieces(doc.source):null;
 const stations=pieces?baseStations(base):[];
 const errorCells=new Set(validation.issues.filter(i=>i.phaseId===phaseId&&i.cell).map(i=>i.cell.x+','+i.cell.y));
 for(let y=0;y<11;y++)for(let x=0;x<6;x++){
  const component=p?.components.find(c=>!isPlant(c)&&c.at.x===x&&c.at.y===y),coordinate=String.fromCharCode(65+x)+(y+1),cell=button('',event=>cellClick(x,y,event),{class:'cell',role:'gridcell','aria-label':coordinate+(component?' · '+componentLabel(component): ' · Livre'),'data-cell':coordinate});
  const station=p?.components.find(c=>{const r=receiverAt(c);return r&&r.x===x&&r.y===y;});
  if(station){
   previewComponent(cell,'charger',{receiver:station.props.receiver,plate:true});
   cell.setAttribute('aria-label',coordinate+' · Receptor da estação'+(component?' · '+componentLabel(component):''));
   if(!component&&tool==='select')cell.onclick=event=>cellClick(station.at.x,station.at.y,event);
  }
  if(tool==='internal'&&pairFirst?.x===x&&pairFirst.y===y){
   previewComponent(cell,'internal',{letter:freeLetter(p)});
   cell.classList.add('pair-target');
  }
  if(component?.type==='internal'&&component.id!==selectedId&&p.components.some(c=>c.id===selectedId&&c.type==='internal'&&c.props.letter===component.props.letter))cell.classList.add('pair-target');
  if(component){
   const props=pipeTypes.includes(component.type)
    ? {...component.props,connected:fit(p.components,component).connected}
    : component.props;
   putArt(cell,component.type,component.type==='crate'?component.props.cargo:undefined,{...props,mossy:vegetation,inactive:!vegetation});
  }else if(!p&&!pieces){for(const type of ['entry','exit','charger'])if(base[type]?.x===x&&base[type]?.y===y)putArt(cell,type);}
  cell.classList.toggle('selected',component?.id===selectedId||groupSelection.has(component?.id)||(!selectedId&&selectedCell?.x===x&&selectedCell?.y===y));cell.setAttribute('aria-selected',String(cell.classList.contains('selected')));cell.classList.toggle('error',errorCells.has(x+','+y));cell.disabled=!p;
  if(pieces)drawBaseCell(cell,coordinate,{x,y},pieces,base,stations);
  if(component)cell.dataset.component=component.id;board.append(cell);
 }
 for(const plant of p?.components.filter(isPlant)??[]){
  const cell=button('',event=>cellClick(Math.floor(plant.at.x+.5),Math.floor(plant.at.y+.5),event,plant),{
   class:'cell plant-piece','aria-label':componentLabel(plant),'data-component':plant.id
  });
  cell.style.left=(plant.at.x+.5)/6*100+'%';
  cell.style.top=(plant.at.y+.5)/11*100+'%';
  cell.classList.toggle('selected',plant.id===selectedId||groupSelection.has(plant.id));
  cell.setAttribute('aria-pressed',String(cell.classList.contains('selected')));
  const art=element('span',{class:'plant-art'+(plant.props.layer==='above'?' above':''),'aria-hidden':'true'});
  art.style.left=cell.style.left;
  art.style.top=cell.style.top;
  previewComponent(art,plant.type,{inactive:!vegetation});
  board.append(cell,art);
 }
 const node=p?.components.find(c=>c.id===selectedId);
 for(const [axis,index] of [['column-labels',node?.at.x],['row-labels',node?.at.y]]){
  Array.from($(axis).children).forEach((label,i)=>label.classList.toggle('coordinate-active',i===index));
 }
 $('selection-label').textContent=groupSelection.size?groupSelection.size+' objetos selecionados':node?componentLabel(node)+(isPlant(node)?'':' · '+String.fromCharCode(65+node.at.x)+(node.at.y+1)):selectedCell?'Célula '+String.fromCharCode(65+selectedCell.x)+(selectedCell.y+1):p?'Nenhum componente selecionado':isV100(doc.editorSource)?'Base':'Base · somente leitura';
 const svg=$('connection');svg.replaceChildren();const deliveryId=node?.type==='ore'?node.props.deliveryId:node?.props.cargo?.deliveryId;if(deliveryId){const objective=p.objectives.find(o=>o.deliveryIds.includes(deliveryId)),collector=(node.props.ore??node.props.cargo?.ore)==='radioactive'?(objective&&p.components.find(c=>c.props.receiver)):p.components.find(c=>c.id===objective?.collectorId);if(collector){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',`M${(node.at.x+.5)*100} ${(node.at.y+.5)*100}H${(collector.at.x+.5)*100}V${(collector.at.y+.5)*100}`);path.setAttribute('fill','none');path.setAttribute('stroke','#f2be5c');path.setAttribute('stroke-width','3');path.setAttribute('stroke-dasharray','8 8');svg.append(path);}}
}
function plantPoint(clientX,clientY){
 const box=$('editor-board').getBoundingClientRect();
 const x=(clientX-box.left)/box.width*6-.5,y=(clientY-box.top)/box.height*11-.5;
 if($('plant-snap').checked)return {x:Math.max(0,Math.min(5,Math.round(x))),y:Math.max(0,Math.min(10,Math.round(y)))};
 return {x:Math.max(-.5,Math.min(5.5,Number(x.toFixed(4)))),y:Math.max(-.5,Math.min(10.5,Number(y.toFixed(4))))};
}
function cellClick(x,y,event,plant){
 const p=phase();if(!p)return;
 const node=plant??p.components.find(c=>!isPlant(c)&&c.at.x===x&&c.at.y===y);
 if(event.shiftKey){
  if(node)toggleComponentSelection(p,node);
  return;
 }
 groupSelection.clear();
 if(tool==='internal'&&!node){
  if(!freeLetter(p))return announce('Todos os quatro pares já estão em uso.',true);
  if(p.components.some(c=>{const r=receiverAt(c);return r&&r.x===x&&r.y===y;}))return announce('Escolha uma casa livre.',true);
  if(!pairFirst){pairFirst={x,y};render();announce('Escolha a segunda ponta do par '+freeLetter(p)+'.');return;}
  const result=doc.execute({type:'place-pair',phaseId,first:pairFirst,x,y,singleUse:settings().pair.singleUse,covers:settings().pair.covers});
  if(result.ok){pairFirst=null;announce('Par '+freeLetter(p)+' criado.');}
  applyEdit(result);return;
 }
 const freePoint=()=>event.detail?plantPoint(event.clientX,event.clientY):{x,y};
 if(tool==='select'||browsingGroup()||(node&&placementChoice(tool)&&!plantPlacement())){
  if(node){tool='select';pairFirst=null;}
  selectedId=node?.id??null;selectedCell=plant?null:{x,y};
  if(selectedId&&matchMedia('(max-width:700px)').matches)document.body.classList.add('components-open');
  render();$('properties').scrollTop=0;return;
 }

 if(tool==='move'){
  if(!selectedId){
   if(node){selectedId=node.id;render();}
   else announce('Selecione o componente que deseja mover.',true);
  }else{
   const moving=p.components.find(c=>c.id===selectedId);
   edit({type:'move',phaseId,componentId:selectedId,...(isPlant(moving)?freePoint():{x,y})});
  }
  return;
 }
 const choice=placementChoice(tool),type=choice?.type??tool;
 if(type==='exit'&&isV100(doc.editorSource)&&doc.editorSource.phases.length===1&&p.components.some(c=>c.type==='exit')){
  return announce('Esta fase já tem uma saída. Selecione a peça para editá-la.',true);
 }
 const draft=placementNode(p);
 let preset;
 if(draft&&type!=='hazard'&&(type!=='collector'||isV100(doc.editorSource))){
  preset={type,props:{...draft.props},goalId:draft.goalId};
  if(type==='collector')preset.joined=draft.joined;
  if(pipeTypes.includes(type)&&!draft.manualRotation)delete preset.props.turns;
 }
 const result=doc.execute({type:'place',phaseId,componentType:type,preset,
  ...(tool==='charger'?chargerDefaults():tool==='exit'&&isV100(doc.editorSource)?{portal:settings().exit}:{}),
  ...(choice?.ore?{ore:choice.ore,...settings().ore}:{}),
  ...(choice?.material?{material:choice.material}:{}),...(plantPlacement()?freePoint():{x,y})});
 if(result.ok){
  selectedId=null;selectedCell=null;
  // Never silently change an automatic or final destination between placements.
  const reusableExit=settings().exit?.fixed&&settings().exit.destination?.kind==='phase';
  if(uniquePiece(type)||type==='exit'&&!reusableExit){
   settings().pieces.delete(tool);
   tool='select';selectedId=result.componentId;selectedCell={x,y};
  }
 }
 applyEdit(result);
}
function propertySwitch(id,label,checked,onchange){
 const toggle=element('input',{id,type:'checkbox',role:'switch',class:'property-switch','aria-label':label,title:label});
 toggle.checked=checked;
 toggle.onchange=()=>{onchange(toggle.checked);$(id)?.focus({preventScroll:true});};
 return toggle;
}
function rockPanel(container,p,node){
 const active=node?(node.type==='ore'?'ore:'+node.props.ore:node.props.material):tool;
 const choice=rockVariants.find(v=>v.key===active);
 renderVariants(container,'Material',rockVariants,active,v=>{
  if(node){
   const linked=node.type==='ore'&&p.objectives.some(o=>o.deliveryIds.includes(node.props.deliveryId));
   const change=edit({type:'material',phaseId,componentId:node.id,value:v.ore??v.material});
   if(change.ok&&linked&&v.material)announce('Objetivo removido. Esta rocha não produz minério. Use Desfazer para restaurar.');
  }
  else{tool=v.key;selectedCell=null;render();}
 },true);
 if(!choice){
  if(node){
   container.append(element('p',{class:'help-card'},'Rocha original. Selecione um material para substituir esta peça.'));
   rotateControl(container,'Rotação',(node.props.rotation??0)+'°',()=>edit({type:'property',phaseId,componentId:node.id,key:'rotation',value:((node.props.rotation??0)+90)%360}));
  }
  return;
 }
 if(choice.material){
  container.append(element('p',{class:'help-card'},choice.material==='obsidian'?'Indestrutível. Bloqueia o robô e as caixas.':'Após perfurar, só o robô passa. O cascalho não rende minério.'));
 }else{
  const rock=node?!!node.props.rock:settings().ore.rock;
  const goal=node?p.objectives.find(g=>g.deliveryIds.includes(node.props.deliveryId)):null;
  const required=canRequireDelivery(p)&&(node?!!goal:settings().ore.required);
  const pair=(label,values,index,change)=>{
   const grid=element('div',{class:'variant-grid rock-options',role:'group','aria-label':label});
   container.append(element('h3',{class:'rock-heading'},label),grid);
   values.forEach((value,i)=>grid.append(button(value,()=>{if(groupSelection.size||i!==index)change(i);},{'aria-pressed':String(i===index)})));
  };
  pair('Estado inicial',['Rocha intacta','Minério triturado'],rock?0:1,i=>{
   if(node)edit({type:'ore-state',phaseId,componentId:node.id,rock:i===0});
   else{settings().ore.rock=i===0;render();}
  });
  const link=goalId=>edit({type:'ore-delivery',phaseId,componentId:node.id,goalId});
  if(canRequireDelivery(p))pair('Objetivo da fase',['Opcional','Obrigatório'],required?1:0,i=>{
   if(node)link(i?'default':'none');
   else{settings().ore.required=!!i;render();}
  });
  if(goal&&p.objectives.length>1)field(container,'Vínculo',select(goal.id,p.objectives.map((g,i)=>[g.id,'Objetivo '+(i+1)]),link));
  const info=element('div',{class:'help-card rock-info'});
  const radio=choice.ore==='radioactive';
  info.append(artwork('ore',{ore:choice.ore,rock}),element('span',{},(rock?'Perfure para liberar os grãos. ':'')+
   (radio?'Use a caixa radioativa e a recarga com receptor. '+(required?'Transfira as cinco cargas.':'Recarga opcional.'):
    !canRequireDelivery(p)?'Adicione um coletor para exigir entregas.':required?'Entregue no coletor para liberar a saída.':'A entrega no coletor é opcional.')));
  container.append(info);
 }

}
function deliveryField(container,phase,currentGoal,onchange){
 const choices=[['none','Sem vínculo'],['default','Coletor da fase'],...phase.objectives.map((goal,index)=>[goal.id,'Objetivo '+(index+1)+' · coletor da fase'])];
 field(container,'Entrega obrigatória',select(currentGoal?.id??'none',choices,onchange));
}
const uniformCrates=new WeakMap();
const socketChoices=[['none','Sem encaixe'],['bar','Quadrado'],['magnetic','Face magnética']];
function renderCrateSockets(container,node){
 const section=element('div',{class:'crate-sockets'});
 const uniform=uniformCrates.get(doc)?.has(node.id)??false;
 const faces=node.props.sockets.map((socket,side)=>node.props.magnets.includes(side)?'magnetic':squareCoupling(socket)??'none');
 const addSelect=(label,side,value)=>{
  const id=side===null?'crate-socket-all':'crate-socket-'+side;
  const choices=value===null?[['','Escolha um encaixe'],...socketChoices]:socketChoices;
  const control=select(value??'',choices,next=>{
   changePiece(node,{type:'crate-socket',phaseId,componentId:node.id,side,value:next});
   $(id)?.focus({preventScroll:true});
  });
  control.id=id;
  if(value===null)control.options[0].disabled=true;
  field(section,label,control);
 };
 if(uniform)addSelect('Encaixe das quatro faces',null,faces.every(face=>face===faces[0])?faces[0]:null);
 else ['Norte ↑','Leste →','Sul ↓','Oeste ←'].forEach((label,side)=>addSelect('Encaixe '+label,side,faces[side]));
 const row=element('label',{class:'property-switch-row'},'Todas iguais');
 row.append(propertySwitch('crate-sockets-uniform','Todas iguais',uniform,checked=>{
  const crates=uniformCrates.get(doc)??new Set();
  if(checked)crates.add(node.id);
  else crates.delete(node.id);
  uniformCrates.set(doc,crates);
  renderProperties();pruneComponentPreviews();
 }));
 section.append(row);
 container.append(section);
}
function variantArt(choice,rock){
 return artwork(choice.type,{mossy:phase()?.environment?.theme==='vegetation',model:choice.model,material:choice.material,rock,ore:choice.ore??(choice.type==='ore'?'silver':undefined)});
}
function renderVariants(container,label,variants,active,onchange,rock=false){
 const section=element('section',{class:'variant-section','aria-label':label});
 section.append(element('h3',{},label));
 const grid=element('div',{class:'variant-grid',role:'group','aria-label':label});
 for(const choice of variants){
  const control=button('',()=>{
   onchange(choice);
   container.querySelector('[data-variant="'+choice.key+'"]')?.focus({preventScroll:true});
  },{'data-variant':choice.key,'aria-pressed':String(choice.key===active)});
  control.append(variantArt(choice,rock),element('span',{},choice.label));
  grid.append(control);
 }
 section.append(grid);
 container.append(section);
}
const facingOptions=['north','east','south','west'];
const facingLabels=['Norte ↑','Leste →','Sul ↓','Oeste ←'];
function rotateControl(container,label,value,onrotate){
 const row=element('div',{class:'rotation-control',role:'group','aria-label':label});
 row.append(element('span',{},label+' · '+value),button('↻ Girar 90°',()=>{
  onrotate();
  container.querySelector('.rotation-control[aria-label="'+label+'"] button')?.focus({preventScroll:true});
 }));
 container.append(row);
}
function rotateModule(container,node,props,change){
 const side=props.module??(node?.at?.x===5?'west':'east');
 const index=facingOptions.indexOf(side);
 rotateControl(container,'Módulo',facingLabels[index],()=>change('module',facingOptions[(index+1)%4]));
 if(props.module)container.append(button('Posição automática',()=>change('module','auto'),{class:'module-auto'}));
}
function rotateFacing(container,node,label){
 const index=facingOptions.indexOf(node.props.facing??'east');
 rotateControl(container,label,facingLabels[index],()=>{
  const offsets=[[0,-1],[1,0],[0,1],[-1,0]];
  for(let step=1;step<4;step++){
   const next=(index+step)%4,[dx,dy]=offsets[next],{x,y}=node.at;
   if(node.type==='shop'&&!node.preset&&(x+dx<0||x+dx>5||y+dy<0||y+dy>10))continue;
   changePiece(node,{type:'facing',phaseId,componentId:node.id,facing:facingOptions[next]});
   return;
  }
 });
}
function chargerDefaults(){
 return isV100(doc.editorSource)?settings().charger:{sessions:Math.min(settings().charger.sessions,chargerSessionLimit(doc.editorSource.profile))};
}
function chargerPanel(container,p,node){
 const props=node?.props??chargerDefaults();
 const preview=element('div',{class:'charger-preview','aria-hidden':'true'});
 preview.append(artwork('charger',props));
 if(props.receiver){
  preview.classList.add(props.receiver);
  preview.append(artwork('charger',{receiver:props.receiver,plate:true}));
 }
 container.append(preview);
 if(isV100(doc.editorSource)){
  const allowed=facingOptions.filter(receiver=>{
   if(!node)return true;
   const {x,y}=receiverAt({...node,props:{receiver}});
   const at=q=>q?.x===x&&q?.y===y;
   return x>=0&&x<6&&y>=0&&y<11&&!p.components.some(c=>c!==node&&!isPlant(c)&&((c.type!=='crate'&&at(c.at))||at(receiverAt(c))));
  });
  const change=value=>{
   if(node)return edit({type:'receiver',phaseId,componentId:node.id,value});
   if(value==='none'){delete settings().charger.receiver;delete settings().charger.initialCharges;}
   else settings().charger.receiver=value;
   renderProperties();pruneComponentPreviews();
  };
  const row=element('label',{class:'property-switch-row'},'Radioativo');
  row.append(propertySwitch('charger-radioactive','Radioativo',!!props.receiver,checked=>{
   if(!checked)return change('none');
   if(allowed.length)return change(allowed.includes('east')?'east':allowed[0]);
   renderProperties();pruneComponentPreviews();
   announce('A placa precisa de uma casa livre ou com uma caixa ao lado do carregador.',true);
  }));
  container.append(row);
  if(props.receiver){
   const index=facingOptions.indexOf(props.receiver);
   const next=[1,2,3].map(step=>facingOptions[(index+step)%4]).find(side=>allowed.includes(side));
   rotateControl(container,'Receptor',facingLabels[index],()=>next?change(next):announce('Sem outro lado livre.',true));
   field(container,'Cargas iniciais',select(String(props.initialCharges??0),[0,1,2,3,4,5].map(n=>[String(n),n===1?'1 carga':n+' cargas']),value=>{
    if(node)return edit({type:'initial-charges',phaseId,componentId:node.id,value:Number(value)});
    settings().charger.initialCharges=Number(value);
    renderProperties();pruneComponentPreviews();
   }));
   container.append(element('p',{class:'help-card'},'A reserva funciona mesmo sem caixa. A placa aceita qualquer caixa, mas só recebe energia de uma caixa radioativa com minério radioativo.'));
   return;
  }
 }
 field(container,'Sessões disponíveis',select(String(props.sessions),Array.from({length:chargerSessionLimit(doc.editorSource.profile)},(_,i)=>i+1).map(n=>[String(n),n===1?'1 sessão':n+' sessões']),value=>{
  if(node)return edit({type:'sessions',phaseId,componentId:node.id,sessions:Number(value)});
  settings().charger.sessions=Number(value);
  renderProperties();pruneComponentPreviews();
 }));
}

function portalPanel(container,p,node){
 const source=doc.editorSource;
 const entry=node?.type==='entry';
 const other=p.components.filter(c=>c.type==='exit'&&c.id!==node?.id);
 const automatic=source.phases[source.phases.findIndex(q=>q.id===p.id)+1];
 const targets=source.phases.flatMap((q,i)=>q.id===p.id?[]:[['phase:'+q.id,String(i+1).padStart(2,'0')+' · '+q.name]]);
 const choices=[];
 const hasExit=other.some(c=>c.props.destination.kind==='complete');
 if(!other.some(c=>!c.props.fixed)&&(automatic||!hasExit))choices.push(['auto',automatic?'Automático · próxima fase':'Automático · EXIT']);
 if(!hasExit)choices.push(['complete','EXIT · concluir campanha']);
 choices.push(...targets);
 if(!node&&!choices.length){
  const exit=other.find(c=>c.props.destination.kind==='complete');
  container.append(element('p',{class:'help-card'},'Esta fase já tem EXIT. Adicione outra fase para criar mais destinos.'),
   button('Editar saída existente',()=>{tool='select';selectedId=exit.id;selectedCell=exit.at;render();}));
  return;
 }
 const saved=settings().exit;
 if(!node&&saved?.selected){
  const available=new Set(p.objectives.flatMap(o=>o.deliveryIds));
  saved.selected=saved.selected.filter(id=>available.has(id));
  if(!available.size){delete saved.activation;delete saved.selected;}
 }
 const savedKey=!saved?.fixed?'auto':saved.destination.kind==='complete'?'complete':'phase:'+saved.destination.phaseId;
 if(!node&&(!saved||!choices.some(([key])=>key===savedKey))){
  const preferred=choices.find(([v])=>v==='auto')??targets.find(([v])=>!other.some(c=>v==='phase:'+c.props.destination.phaseId))??choices[0];
  settings().exit=portalSettings(saved??{},'destination',preferred[0]);
 }
 const props=node?.props??settings().exit;
 const change=(key,value)=>{
  if(node)return changePiece(node,{type:'portal',phaseId,componentId:node.id,key,value});
  settings().exit=portalSettings(props,key,value);
  renderProperties();pruneComponentPreviews();
 };
 const destination=props.fixed?props.destination:automatic?{kind:'phase',phaseId:automatic.id}:{kind:'complete'};
 const preview=element('div',{class:'charger-preview portal-preview','aria-hidden':'true'});
 preview.append(artwork(entry?'entry':'exit',{...(entry?{number:source.phases.findIndex(q=>q.id===p.id)}:exitArtwork(source,destination)),module:props.module,at:node?.at,open:true}));
 container.append(preview);
 if(!entry){
  const key=props.fixed?(destination.kind==='phase'?'phase:'+destination.phaseId:'complete'):'auto';
  field(container,'Destino',select(key,choices,value=>change('destination',value)));
  const deliveries=p.objectives.flatMap(o=>o.deliveryIds);
  const activation=field(container,'Ativação',select(props.activation??'all',[['all','Objetivos da fase'],['always','Sempre ativo'],['selected','Objetivos específicos']],value=>change('activation',value)));
  activation.options[2].disabled=!deliveries.length;
  if(props.activation==='selected'){
   container.append(element('p',{class:'muted'},'A saída abre após todas as entregas marcadas.'));
   for(const id of deliveries){
    const c=p.components.find(c=>(c.props.cargo?.deliveryId??c.props.deliveryId)===id);
    if(!c)continue;
    const ore=c.props.cargo?.ore??c.props.ore;
    const label=String.fromCharCode(65+c.at.x)+(c.at.y+1)+' · '+oreVariants.find(v=>v.ore===ore)?.label;
    const row=element('label',{class:'property-switch-row'},label);
    row.append(propertySwitch('portal-'+id,label,props.selected.includes(id),checked=>change('selected',checked?[...props.selected,id]:props.selected.filter(x=>x!==id))));
    container.append(row);
   }
  }
  field(container,'Rocha sobre o portal',select(props.cover??'none',[['none','Nenhuma'],['gravel','Cascalho'],...oreVariants.map(v=>[v.ore,v.label])],value=>change('cover',value)));
  if(props.cover)container.append(element('p',{class:'muted'},'A broca revela o portal. A condição de ativação continua valendo.'));
 }
 rotateModule(container,node,props,change);
}
function internalPanel(container,p,node){
 const letter=node?.props.letter??freeLetter(p);
 $('inspector-title').textContent=letter?'Portal interno · '+letter:'Quatro pares em uso';
 if(!letter){container.append(element('p',{class:'help-card'},'Remova um par para liberar uma letra.'),button('Cancelar',cancelPair));return;}
 const change=(key,value)=>edit({type:'internal',phaseId,componentId:node.id,key,value});
 const row=element('label',{class:'property-switch-row'},'Uso único');
 row.append(propertySwitch('pair-single','Uso único',node?.props.singleUse??settings().pair.singleUse,value=>{
  if(node)change('singleUse',value);else settings().pair.singleUse=value;
 }));
 container.append(row,element('p',{class:'muted'},'No uso único, a primeira travessia de uma caixa ou do robô queima as duas pontas.'));
 if(!node){
  const {covers}=settings().pair;
  for(const i of [0,1])field(container,'Rocha · ponta '+(i+1),select(covers[i]??'none',
   [['none','Nenhuma'],['gravel','Cascalho'],...oreVariants.map(v=>[v.ore,v.label])],
   value=>{if(value==='none')delete covers[i];else covers[i]=value;}));
  container.append(element('p',{class:'help-card'},pairFirst?'Escolha a segunda casa do par '+letter+'.':'Escolha duas casas livres para o par '+letter+'.'),
   button('Cancelar',cancelPair));
  placementActions(container);
  return;
 }
 const other=p.components.find(c=>c.type==='internal'&&c.props.letter===letter&&c.id!==node.id);
 field(container,'Rocha sobre esta ponta',select(node.props.cover??'none',[['none','Nenhuma'],['gravel','Cascalho'],...oreVariants.map(v=>[v.ore,v.label])],value=>change('cover',value)));
 if(other)container.append(button('Ir à outra ponta · '+String.fromCharCode(65+other.at.x)+(other.at.y+1),()=>{selectedId=other.id;tool='select';render();}));
 if(node.props.cover||other?.props.cover)container.append(element('p',{class:'help-card'},'As duas pontas ficam desligadas até a broca quebrar a última cobertura.'));
}
function collectorPanel(container,p,node){
 const cover=node.props.cover,joined=node.preset?node.joined:Boolean(p.environment?.requiresMagneticDelivery);
 const preview=element('div',{class:'charger-preview collector-preview','aria-hidden':'true'});
 if(cover)preview.append(artwork('ore',{ore:cover,rock:true,at:node.at}),element('span',{},'→'));
 preview.append(artwork('collector'));
 container.append(preview);
 const count=p.objectives.reduce((n,o)=>n+o.deliveryIds.length,0);
 container.append(element('p',{class:'muted'},count===1?'1 entrega obrigatória na fase':count+' entregas obrigatórias na fase'));
 if(!isV100(doc.editorSource))return;
 function change(nextCover,nextJoined){
  if(!node.preset)return edit({type:'collector',phaseId,componentId:node.id,cover:nextCover,joined:nextJoined});
  if(nextCover)node.props.cover=nextCover;
  else delete node.props.cover;
  node.joined=nextJoined;
  renderProperties();pruneComponentPreviews();
 }
 field(container,'Funcionamento',select(joined?'joined':'standard',[
  ['standard','Entrega padrão'],['joined','Caixas unidas']
 ],value=>change(cover,value==='joined')));
 if(joined)container.append(element('p',{class:'muted'},'A entrega exige pelo menos duas caixas unidas na mesma manobra.'));
 field(container,'Rocha sobre o coletor',select(cover??'none',[
  ['none','Nenhuma'],['gravel','Cascalho'],...oreVariants.map(v=>[v.ore,v.label])
 ],value=>change(value==='none'?undefined:value,joined)));
 if(cover){
  const hasDrill=p.components.some(c=>c.type==='tool'&&c.props.tool==='drill');
  const hint=hasDrill?'Use a broca para liberar o coletor.':'Garanta que o jogador tenha uma broca antes de chegar ao coletor.';
  container.append(element('p',{class:'help-card'},hint+' Ele suga a rocha inteira, sem gerar créditos nem contar uma entrega.'));
 }
 const existing=node.preset&&p.components.find(c=>c.type==='collector');
 if(existing){
  const {x,y}=existing.at;
  container.append(button('Aplicar em '+String.fromCharCode(65+x)+(y+1),()=>{
   const result=doc.execute({type:'collector',phaseId,componentId:existing.id,cover,joined});
   if(result.ok){
    settings().pieces.delete('collector');
    selectedId=existing.id;selectedCell={x,y};tool='select';
   }
   applyEdit(result);
  },{class:'primary apply-collector'}));
 }
}
function shopPanel(container,shop,componentId){
 container.append(element('p',{class:'help-card'},'Na quantidade, use 0 para tirar o item de venda ou deixe em branco para estoque ilimitado.'));
 for(const type of V100_TOOLS){
  const offer=workshopOffer(shop,type);
  const row=element('fieldset',{class:'shop-offer'});
  row.append(element('legend',{},toolPaletteLabels[type]));
  function amount(label,key){
   const stock=key==='stock';
   const control=input(offer[key]??'',()=>{
    if(control.reportValidity())edit({type:'shop-offer',phaseId,componentId,tool:type,key,value:control.value===''?null:control.valueAsNumber});
   },{type:'number',min:'0',max:'99999',step:'1',inputmode:'numeric',...(stock?{placeholder:'Ilimitado'}:{required:''})});
   field(row,label,control);
  }
  amount('Quantidade','stock');
  amount('Venda (CR)','price');
  if(type==='light')amount('Reparo completo (CR)','repairCost');
  container.append(row);
 }
}
function renderProperties(){
 const container=$('properties'),actions=$('component-actions');
 container.replaceChildren();actions.replaceChildren();actions.hidden=true;
 const p=phase(),choice=placementChoice(tool),group=placementGroup();
 const grouped=groupSelection.size>1;
 const placing=p&&(choice||group);
 const node=placing?placementNode(p):p?.components.find(c=>grouped?groupSelection.has(c.id):c.id===selectedId);
 $('inspector-kicker').textContent=grouped?'SELEÇÃO MÚLTIPLA':placing?'COLOCAR COMPONENTE':node?'COMPONENTE SELECIONADO':'PROPRIEDADES';
 $('inspector-title').textContent=grouped?groupSelection.size+' objetos selecionados':placing?(choice?.label??group.label):node?componentLabel(node):p?'Fase selecionada':'Base padrão';
 if(grouped)container.append(element('p',{class:'help-card'},'O painel mostra a primeira peça. Cada alteração se aplica a toda a seleção.'));
 if(!p&&isV100(doc.editorSource))return inspectBase(container);
 if(!p){container.append(element('p',{class:'help-card'},'A base é um modelo fixo. A saída leva à primeira fase editável, preservando energia e equipamento.'));return;}
 if(tool==='internal'){
  const letter=freeLetter(p);
  if(letter){
   const preview=element('div',{class:'charger-preview','aria-hidden':'true'});
   preview.append(artwork('internal',{letter}));container.append(preview);
  }
  internalPanel(container,p);return;
 }
 if(tool==='exit'&&isV100(doc.editorSource)){
  portalPanel(container,p);
  if(container.querySelector('.portal-preview'))placementActions(container);
  return;
 }
 if(tool==='charger'){
  chargerPanel(container,p);placementActions(container);return;
 }
 if(group&&isV100(doc.editorSource)){
  if(group.icon==='wall'){
   rockPanel(container,p);
   if(choice)placementActions(container);
   return;
  }
  if(!choice){
   renderVariants(container,'Variante',group.variants,tool,v=>{tool=v.key;render();});
   return;
  }
 }
 if(placing&&!node){
  const preview=element('div',{class:'charger-preview'});preview.append(artwork(choice.type));
  container.append(preview,element('p',{class:'help-card'},'Escolha uma casa no tabuleiro para colocar a peça.'));
  placementActions(container);return;
 }
 const plants=p.components.filter(isPlant);
 if(!grouped&&!placing&&plants.length&&(!node||isPlant(node))){
  field(container,'Planta no tabuleiro',select(node?.id??'',[['','Selecione uma planta'],...plants.map((plant,index)=>[
   plant.id,(index+1)+'. '+componentLabel(plant)
  ])],id=>{selectedId=id||null;selectedCell=null;tool='select';render();}));
 }
 if(!node){field(container,'Nome da fase',input(p.name,name=>edit({type:'rename-phase',phaseId,name}),{maxlength:80}));if(isV100(doc.editorSource)){field(container,'Tema da fase',select(p.environment?.theme??'classic',Object.entries(PHASE_THEMES),value=>edit({type:'theme',phaseId,value})));for(const [key,label]of [['dark','Fase escura'],['requiresMagneticDelivery','Entrega com carrinhos unidos']]){if(key==='requiresMagneticDelivery'&&!canRequireDelivery(p))continue;const row=element('label',{class:'property-switch-row'},label);row.append(propertySwitch('switch-'+key,label,Boolean(p.environment?.[key]),value=>edit({type:'environment',phaseId,key,value})));container.append(row);}}container.append(element('p',{class:'help-card'},'Selecione na grade para mover, configurar ou remover. Somente saídas automáticas acompanham a ordem das fases.'));container.append(element('p',{class:'details-id advanced-only'},'ID estável: '+p.id));return;}
 if(!['entry','exit','dock','collector','charger','ore','wall','fragile'].includes(node.type)||!isV100(doc.editorSource)&&['entry','exit','wall'].includes(node.type)){
  const preview=element('div',{class:'charger-preview','aria-hidden':'true'});
  preview.append(artwork(node.type,{...node.props,at:node.at,open:!node.props.cover}));
  container.append(preview);
 }
 if(placing&&uniquePiece(node.type)&&p.components.some(c=>c.type===node.type)){
  container.append(element('p',{class:'muted'},'Escolha uma casa para reposicionar a peça única desta fase.'));
 }
 if(node.type==='crate'){
  const currentGoal=node.preset?(node.goalId&&node.goalId!=='none'?{id:node.goalId}:null):p.objectives.find(o=>o.deliveryIds.includes(node.props.cargo?.deliveryId));
  const finishes=FINISHES.map((name,i)=>[String(i),name]);
  if(isV100(doc.editorSource))finishes.push(['radioactive','Caixa radioativa']);
  const finish=select(node.props.radioactive?'radioactive':String(node.props.finish??0),finishes,value=>{
   changePiece(node,{type:'crate-finish',phaseId,componentId:node.id,value:value==='radioactive'?value:Number(value)});
   $('crate-finish')?.focus({preventScroll:true});
  });
  finish.id='crate-finish';
  field(container,'Acabamento',finish);
  field(container,'Conteúdo',select(node.props.cargo?.ore??'empty',[['bronze','● Bronze'],['silver','● Prata'],['gold','● Ouro'],['empty','Caixa vazia'],...(isV100(doc.editorSource)?[['radioactive','● Radioativo']]:[])],ore=>changePiece(node,{type:'crate',phaseId,componentId:node.id,ore,keepGoal:grouped,goalId:currentGoal?.id??(node.props.cargo||!canRequireDelivery(p)?'none':'default')})));
  const radioactiveOre=node.props.cargo?.ore==='radioactive';
  if(!canRequireDelivery(p)&&node.props.cargo)container.append(element('p',{class:'help-card'},'Adicione um coletor para exigir entregas.'));
  else if(radioactiveOre&&node.props.radioactive){
   field(container,'Abastecimento obrigatório',propertySwitch('energy-required','Abastecimento obrigatório',!!currentGoal,required=>
    changePiece(node,{type:'crate',phaseId,componentId:node.id,keepCargo:grouped,ore:'radioactive',goalId:required?'default':'none'})));
  }else if(node.props.cargo&&!radioactiveOre)deliveryField(container,p,currentGoal,goalId=>changePiece(node,{type:'crate',phaseId,componentId:node.id,keepCargo:grouped,ore:node.props.cargo.ore,goalId}));
  if(!placing&&p.components.some(c=>{const plate=receiverAt(c);return plate?.x===node.at.x&&plate.y===node.at.y;}))
   container.append(element('p',{class:'muted'},node.props.radioactive&&radioactiveOre?'Na placa · 5 cargas. A transferência começa na primeira ação.':'Na placa · sem carga de energia.'));
  if(node.props.radioactive)container.append(element('p',{class:'help-card'},'Dois encaixes. Só o radioativo gera cinco cargas. Entregue os outros metais no coletor.'));
  else if(isV100(doc.editorSource)){
   if(radioactiveOre)container.append(element('p',{class:'help-card'},'Esta caixa transporta radioativo sem gerar energia. Para abastecer a estação, escolha o acabamento Caixa radioativa.'));
   const enabled=node.props.mobility==='official';
   const row=element('label',{class:'property-switch-row'},'Encaixes');
   row.append(propertySwitch('crate-sockets-enabled','Encaixes',enabled,checked=>{
    changePiece(node,{type:'property',phaseId,componentId:node.id,key:'mobility',value:checked?'official':'push-only'});
   }));
   container.append(row);
   if(enabled)renderCrateSockets(container,node);
   else container.append(element('p',{class:'muted'},'Somente empurrar.'));
  }else container.append(element('p',{class:'help-card'},'Caixa de empurrar, sem encaixes. Uma carga por caixa. A entrega vinculada libera a saída.'));
 }else if(node.type==='entry'){
  rotateFacing(container,node,'Chegada');
  container.append(element('p',{class:'muted'},'A entrada fica sempre ativa. Girar a chegada muda a direção do robô.'));
 }
 else if(node.type==='charger')chargerPanel(container,p,node);
 else if(node.type==='exit'&&!isV100(doc.editorSource)){const destination=node.props.destination;container.append(element('p',{class:'help-card'},destination.kind==='complete'?'Última saída: conclui o desafio.':'Destino: '+(doc.editorSource.phases.find(p=>p.id===destination.phaseId)?.name??'Próxima fase')));container.append(element('p',{class:'muted'},'Abre após cumprir todos os objetivos desta fase.'));
 }else if(node.type==='collector')collectorPanel(container,p,node);
 if(isV100(doc.editorSource)){
  if(node.type==='internal')internalPanel(container,p,node);
  if(['entry','exit'].includes(node.type))portalPanel(container,p,node);
  const property=(key,value)=>changePiece(node,{type:'property',phaseId,componentId:node.id,key,value});
  if(pipeTypes.includes(node.type)){
   renderVariants(container,'Tipo de cano',groupFor(node.type).variants,node.type,choice=>
    changePiece(node,{type:'variant',phaseId,componentId:node.id,value:choice.type}));
   if(node.type==='rupture'){
    field(container,'Energia',select(node.props.power??'on',[
     ['on','Ligado'],['off','Desligado'],['pulse','Intermitente']
    ],value=>property('power',value)));
    if(node.props.power==='pulse')field(container,'Intervalo',select(node.props.interval??'1',[
     ['1','1 segundo'],['2','2 segundos'],['3','3 segundos'],['random','Aleatório (1 a 3 s)']
    ],value=>property('interval',value)));
   }
   const count=orientations(node.type),turns=node.props.turns;
   if(count>1)rotateControl(container,'Rotação',turns*90+'°',()=>property('turns',(turns+1)%count));
   if(!placing){
    const {connected,mismatch}=fit(p.components,node);
    const info=connected.length+' de '+outlets(node.type,turns).length+' pontas encaixadas.';
    container.append(element('p',{class:'help-card'},info+(mismatch.length?' Confira a conexão no lado '+mismatch.map(d=>directionNames[d]).join(' e ')+'.':'')+' '+(node.type==='rupture'?(node.props.power==='off'?'Passagem livre de choque.':'Quando energizado, custa 2 LEDs ao entrar e 1 por segundo de contato.'):'Bloqueia a passagem do robô e das caixas.')));
   }
  }
  if(node.type==='shop'){
   rotateFacing(container,node,'Entrada da oficina');
   if(!placing)shopPanel(container,node.props,node.id);
  }
  if(node.type==='wreck'){
   const model=node.props.model??'original';
   renderVariants(container,'Modelo do robô',groupFor('wreck').variants,model==='original'?'wreck':'wreck:'+model,
    choice=>property('model',choice.model??'original'));
   rotateControl(container,'Rotação',(node.props.rotation??0)+'°',()=>property('rotation',((node.props.rotation??0)+90)%360));
   field(container,'LEDs disponíveis',input(node.props.charge,value=>property('charge',Number(value)),{type:'number',min:0,max:53}));
  }
  if(ROCK_TYPES.includes(node.type)||node.type==='ore')rockPanel(container,p,node);
  if(isPlant(node)){
   field(container,'Camada',select(node.props.layer??'below',[['below','Por baixo dos objetos'],['above','Por cima dos objetos']],value=>property('layer',value)));
  }
  if(isPlant(node)&&p.environment?.theme==='vegetation'){
   renderVariants(container,'Tipo de planta',groupFor(node.type).variants,node.type,choice=>
    changePiece(node,{type:'variant',phaseId,componentId:node.id,value:choice.type}));
  }
  if(node.type==='tool'){field(container,'Ferramenta',select(squareCoupling(node.props.tool),V100_TOOLS.map(k=>[k,V100_TOOL_LABELS[k]]),value=>property('tool',value)));if(node.props.tool==='magnet')container.append(element('p',{class:'muted'},'Ímã permanente · 5 LEDs da bateria por passo com carga.'));else if(node.props.tool!=='light')container.append(element('p',{class:'muted'},'Uso ilimitado · não precisa de reparo.'));else field(container,'Usos restantes',input(node.props.uses,value=>property('uses',Number(value)),{type:'number',min:0,max:5}));}
  if(node.type==='dock'){
   const preview=element('div',{class:'charger-preview portal-preview','aria-hidden':'true'});
   preview.append(artwork('dock',{module:node.props.module,at:node.at}));
   container.append(preview);
   rotateModule(container,node,node.props,(key,value)=>changePiece(node,{type:'portal',phaseId,componentId:node.id,key,value}));
  }
  if(['shop','dock','hazard','fragile'].includes(node.type))container.append(element('p',{class:'help-card'},{shop:'Compra, instalação e reparo. Entrada exclusiva pelo lado escolhido acima.',dock:'Entre no H para voltar à Base. A Base guarda os quatro últimos destinos. Depois de ativar o H, empurre uma caixa para enviá-la à Base.',hazard:'Conduíte original: entrar custa ao menos dois LEDs.',fragile:'Rocha original removível com o perfurador.'}[node.type]));
 }
 if(placing){
  if(node.type!=='hazard'&&(node.type!=='collector'||isV100(doc.editorSource)))placementActions(container);
  else container.append(button('Colocar no tabuleiro',()=>$('close-components').click(),{class:'mobile-components primary'}));
  return;
 }
 if(grouped){
  actions.hidden=false;
  actions.append(button('Excluir selecionados',()=>edit({type:'remove',phaseId,componentId:node.id})));
  return;
 }
 container.append(element('p',{class:'details-id advanced-only'},'ID: '+node.id));actions.hidden=false;actions.append(button('Mover',()=>{tool='move';render();}),button(node.type==='internal'?'Remover par':'Remover',()=>edit({type:'remove',phaseId,componentId:node.id})));
}
function issuePhase(issue,phases=doc.editorSource.phases){
 const index=issue.path?.match(/\/phases\/(\d+)(?:\/|$)/)?.[1];
 return phases.find(p=>p.id===issue.phaseId)??(index!==undefined?phases[Number(index)]:null);
}
function missingIssueComponent(issue){
 if(issue.code!=='COMPONENT_CARDINALITY')return null;
 const type=issue.message.match(/tipo (entry|exit|collector)\.$/)?.[1],p=issuePhase(issue);
 return type&&p&&!p.components.some(c=>c.type===type)?type:null;
}
function issueMessage(issue){
 const missing=missingIssueComponent(issue);
 if(missing)return 'Adicione '+({entry:'uma entrada',exit:'uma saída',collector:'um coletor'}[missing])+'.';
 if(issue.code==='ARRAY_LIMIT'){
  if(/\/objectives$/.test(issue.path))return 'Vincule ao menos uma caixa com minério ao coletor.';
  if(/\/objectiveIds$/.test(issue.path))return 'A saída precisa de um objetivo de entrega.';
  if(/\/deliveryIds$/.test(issue.path))return 'Vincule uma entrega a este objetivo.';
  if(/\/components$/.test(issue.path))return 'Adicione entrada, saída, coletor e uma caixa com minério.';
 }
 return issue.message.replace(/tipo (entry|exit|collector)/,(_,type)=>'tipo '+labels[type].toLowerCase());
}
function renderIssues(validation){
 const panel=$('issues'),count=$('validation-count');
 $('valid-state').hidden=!validation.ok;
 count.hidden=validation.ok;
 panel.replaceChildren();
 if(validation.ok){panel.hidePopover?.();return;}
 count.textContent=validation.issues.length===1?'1 ajuste ▴':validation.issues.length+' ajustes ▴';
 const source=doc.source;
 for(const issue of validation.issues){
  const mission=issue.missionIndex??doc.missionIndex;
  const gate=source.base.gates?.[mission];
  const phases=mission?gate.phases:source.phases;
  const p=issuePhase(issue,phases);
  const prefix=gate?missionName(gate)+' · ':'';
  const scope=p?prefix+'Fase '+String(phases.indexOf(p)+1).padStart(2,'0')+' · '+p.name+' · ':'Desafio · ';
  const cell=issue.cell?' · '+String.fromCharCode(65+issue.cell.x)+(issue.cell.y+1):'';
  panel.append(button(scope+issueMessage(issue)+cell,()=>{panel.hidePopover();focusIssue(issue);}));
 }
}
function focusIssue(issue){groupSelection.clear();
 if(issue.missionIndex)doc.openMission(issue.missionIndex);
 if(['/title','/description'].includes(issue.path)){$('campaign-settings').click();$(issue.path==='/title'?'metadata-title':'metadata-description').focus();announce(issueMessage(issue),true);return;}
 const p=issuePhase(issue);if(p)phaseId=p.id;
 const current=phase(),match=issue.path.match(/\/components\/(\d+)/);selectedId=issue.componentId??(match?current?.components[Number(match[1])]?.id:null);
 if(!selectedId&&issue.path.includes('/objectives'))selectedId=current?.components.find(c=>c.type==='crate')?.id??null;
 selectedCell=issue.cell??current?.components.find(c=>c.id===selectedId)?.at??null;tool=missingIssueComponent(issue)??'select';
 render();
 const target=tool!=='select'?$('library').querySelector('[data-type="'+tool+'"]'):selectedCell?$('editor-board').querySelector('[data-cell="'+String.fromCharCode(65+selectedCell.x)+(selectedCell.y+1)+'"]'):$('phase-title');
 if(target){if(!target.hasAttribute('tabindex')&&target.tagName!=='BUTTON')target.setAttribute('tabindex','-1');target.focus();}
 announce(issueMessage(issue)+(tool!=='select'?' Clique em uma célula livre para colocar.':''),true);
}

function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));const link=element('a',{href:url,download:name});document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function showJSON(exporting){$('json-heading').textContent=exporting?'Exportar campanha':'Importar campanha';$('json-apply').hidden=exporting;$('json-download').hidden=!exporting;$('file-label').hidden=exporting;$('json-text').readOnly=exporting;$('json-error').textContent='';if(exporting){const result=doc.exportJSON();if(!result.ok){announce(result.message,true);render();return;}$('json-text').value=result.text;$('json-help').textContent='JSON autoral compatível com o perfil piloto. Não contém partidas ou registros de conclusão.';}else{$('json-text').value='';$('json-help').textContent='Campanhas válidas abrem como rascunhos locais; outras campanhas são mantidas. Limite: 1 MiB.';}$('json-dialog').showModal();}
function isTrashed(id){try{return isStudioDocumentTrashed(managerStorage(),id);}catch{return false;}}
function editableCount(){
 let active;
 try{active=activeDrafts(managerStorage());}catch{active=new Set();}
 for(const id of documents.keys())if(!isTrashed(id))active.add(id);
 if(window.minerbotStudio?.account?.master)active.delete('classic-master-draft');
 return active.size;
}
function canAddChallenge(){
 if(editableCount()<editableLimit)return true;
 $('capacity-hint').hidden=false;
 $('capacity-hint').focus();
 return false;
}
function downloadButton(target){
 return button('Baixar campanha',()=>backupDraft(target),{class:'quiet',title:'Guardar as fases sem o progresso dos testes'});
}
const trashDialog=$('trash-dialog');
function confirmTrash(target){
 $('trash-title').textContent='“'+target.source.title+'”';
 $('trash-confirm').onclick=()=>{
  trashDialog.close();
  moveToTrash(target);
 };
 trashDialog.showModal();
}
$('trash-cancel').onclick=()=>trashDialog.close();
trashDialog.addEventListener('close',()=>{$('trash-confirm').onclick=null;});
function moveToTrash(target){
 const saved=saveStudioDocument(managerStorage(),target,{activate:false});if(!saved.ok){announce(saved.message,true);return;}
 const result=trashStudioDocument(managerStorage(),target);if(!result.ok){announce(result.message,true);return;}
 if(target===doc){clearTest();editorOpened=false;}
 announce('Desafio movido para a lixeira. Você pode restaurá-lo.');showCampaigns();
}
function drawTrash(){
 const items=[...documents.values()].filter(d=>isTrashed(d.source.campaignId));
 $('manager-status').textContent=items.length+' desafio(s) na lixeira. Fases e progresso estão preservados.';$('campaign-grid').replaceChildren();
 for(const target of items){const article=element('article',{class:'campaign-card','aria-label':target.source.title}),body=element('div',{class:'card-body'});body.append(element('h2',{},target.source.title),element('p',{class:'muted'},target.source.phases.length+' fase(s) · Na lixeira'),downloadButton(target),button('Restaurar',()=>{if(!canAddChallenge())return;const r=restoreTrashedStudioDocument(managerStorage(),target.source.campaignId,validate);if(!r.ok){announce(r.message,true);return;}documents.set(target.source.campaignId,r.document);announce('Desafio restaurado com suas fases e progresso.');refreshManager();}));article.append(body);$('campaign-grid').append(article);}
 if(!items.length)$('campaign-grid').append(element('p',{class:'empty-campaigns'},'Nenhum desafio na lixeira.'));
}
function managerStorage(){try{return localStorage;}catch{return {getItem(){throw Error('unavailable');},setItem(){throw Error('unavailable');}};}}
let editorOpened=false;
function hideManager(){
 editorOpened=true;
 managerGeneration++;managerServiceAbort?.abort();managerServiceLoading=false;
 document.body.classList.remove('manager-open');
 $('manager-view').hidden=true;
 $('campaigns').removeAttribute('aria-current');
 if(location.hash==='#campaigns')history.replaceState(null,'',location.pathname+location.search);
}
function showCampaigns({initial=false}={}){
 if(doc.missionIndex){doc.openMission(0);phaseId=BASE_SELECTION;selectedCell=selectedId=null;tool='select';}
 baseAction=null;groupSelection.clear();
 if(editorOpened)rememberEditor();
 document.body.classList.remove('components-open');
 document.body.classList.add('manager-open');
 $('manager-view').hidden=false;
 $('campaigns').setAttribute('aria-current','page');
 history.replaceState(null,'','#campaigns');
 if(!initial)$('manager-heading').focus();
 refreshManager();
}
async function refreshManager(){
 const token=++managerGeneration;managerServiceAbort?.abort();const controller=new AbortController();managerServiceAbort=controller;managerServiceLoading=true;
 $('manager-status').textContent='Conferindo revisões e progresso no navegador…';
 const storage=managerStorage(),snapshot=[...documents.values()].filter(d=>!isTrashed(d.source.campaignId));
 const cards=await Promise.all(snapshot.map(document=>inspectCampaign(storage,document,{readProgress:loadCommunityProgress,verifyProof:verifyCompletionProof})));
 if(token!==managerGeneration||$('manager-view').hidden)return;
 managerCards=cards.filter(c=>!c.stale).map(c=>({...c,service:{state:'loading'}}));if(!advancedMode||webStudio){managerServiceLoading=false;drawManager();return;}drawManager();
 const states=await loadServiceStates(snapshot,{validate,signal:controller.signal});
 if(token!==managerGeneration||$('manager-view').hidden||controller.signal.aborted)return;
 const byId=new Map(states.map(s=>[s.campaignId,s]));
 managerCards=managerCards.map(card=>{const service=byId.get(card.id),current=documents.get(card.id);return service&&service.revision===card.revision&&service.contentVersion===card.contentVersion&&current?.revision===card.revision?{...card,service}:card;});
 managerServiceLoading=false;drawManager();
}
const icons={
 camera:'<path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
 Editar:'<path d="m3 21 1-5L16.5 3.5a2.83 2.83 0 0 1 4 4L8 20zM14 6l4 4"/>',
 Testar:'<path fill="none" d="m6 3 14 9-14 9Z"/>',
 Compartilhar:'<circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8 10.5 7-4m-7 7 7 4"/>',
 'Mais opções':'<g fill="currentColor"><circle cx="4" cy="12" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="20" cy="12" r="1.1"/></g>'};
function actionIcon(key){return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>'}
function iconButton(key,action,label=key){
 const control=button('',action,{class:'icon-action'+(key==='Editar'?' accent':''),title:label,'aria-label':label});
 control.innerHTML=actionIcon(key);
 return control;
}
const phaseLabel=index=>'Fase '+String(index+1).padStart(2,'0');
function drawCover(host,source,index){
 const p=source.phases[index],mossy=p.environment?.theme==='vegetation';
 host.classList.toggle('mossy',mossy);
 for(const c of p.components){
  const piece=element('span',{class:'cover-piece','aria-hidden':'true'});
  piece.style.left=c.at.x*100/6+'%';
  piece.style.top=c.at.y*100/11+'%';
  if(isPlant(c))piece.style.zIndex=c.props.layer==='above'?2:0;
  host.append(piece);
  const props={...c.props,at:c.at,mossy,inactive:!mossy};
  if(pipeTypes.includes(c.type))props.connected=fit(p.components,c).connected;
  putArt(piece,c.type,props.cargo,props,source,p.id);
  const plate=receiverAt(c);
  if(plate){
   const receiver=piece.cloneNode(false);
   receiver.style.left=plate.x*100/6+'%';
   receiver.style.top=plate.y*100/11+'%';
   previewComponent(receiver,'charger',{receiver:props.receiver,plate:true});
   host.prepend(receiver);
  }
 }
}
function observePhaseBoards(root,source){
 // Restrict the number of active canvas renderers on large campaigns.
 return new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!target.isConnected)continue;
   if(!isIntersecting)target.replaceChildren();
   else if(!target.childElementCount)drawCover(target,source,Number(target.dataset.index));
  }
  pruneComponentPreviews();
 },{root,rootMargin:'60px'});
}

const overview=$('phase-overview'),phaseGrid=$('phase-grid');
// Keep one set of controls and restore the original desktop layout on resize.
const mobileEditor=matchMedia('(max-width:700px)');
function placeEditorTools(){
 const tools=document.querySelector('.canvas-tools');
 if(mobileEditor.matches){
  document.querySelector('.rail').append(tools);
  $('undo').before($('toggle-components'));
 }else{
  document.querySelector('.canvas-heading-actions').prepend($('toggle-components'));
  document.querySelector('.canvas-area').prepend(tools);
 }
}
if(mobileEditor.matches)placeEditorTools();
mobileEditor.addEventListener('change',placeEditorTools);

const desktopGrid=matchMedia('(min-width:701px) and (pointer:fine) and (hover:hover)');
function updateGridAccess(){
 $('show-phase-grid').hidden=!desktopGrid.matches;
 if(!desktopGrid.matches&&overview.open)overview.close();
}
desktopGrid.addEventListener('change',updateGridAccess);
updateGridAccess();
let gridObserver,draggedPhase;
function clearGridDrag(){
 draggedPhase?.classList.remove('dragging');
 draggedPhase=null;
 phaseGrid.querySelector('[data-drop]')?.removeAttribute('data-drop');
}
function clearPhaseGrid(){
 clearGridDrag();
 gridObserver?.disconnect();
 phaseGrid.replaceChildren();
 pruneComponentPreviews();
}
function renderPhaseGrid(){
 const scrollTop=phaseGrid.scrollTop;
 clearPhaseGrid();
 const source=doc.editorSource;
 gridObserver=observePhaseBoards(phaseGrid,source);
 source.phases.forEach((phase,index)=>{
  const item=element('li');
  const board=element('span',{class:'cover-board','data-index':index});
  const tile=button('',()=>{
   overview.close();
   selectPhase(phase.id);
   $('phase-title').focus({preventScroll:true});
  },{title:phase.name,draggable:'true','data-phase-id':phase.id,'data-index':index});
  tile.append(board,phaseLabel(index));
  item.append(tile);
  phaseGrid.append(item);
  gridObserver.observe(board);
 });
 phaseGrid.scrollTop=scrollTop;
}
phaseGrid.addEventListener('dragstart',event=>{
 const tile=event.target.closest('button');
 if(!tile)return;
 draggedPhase=tile;
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',tile.textContent);
 tile.classList.add('dragging');
});
phaseGrid.addEventListener('dragover',event=>{
 if(!draggedPhase)return;
 const tile=event.target.closest('button');
 const previous=phaseGrid.querySelector('[data-drop]');
 if(previous!==tile)previous?.removeAttribute('data-drop');
 if(!tile||tile===draggedPhase)return;
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
 const from=Number(draggedPhase.dataset.index);
 const to=Number(tile.dataset.index);
 tile.dataset.drop=from<to?'after':'before';
});
phaseGrid.addEventListener('dragleave',event=>{
 const tile=event.target.closest('button');
 if(tile&&!tile.contains(event.relatedTarget))tile.removeAttribute('data-drop');
});
phaseGrid.addEventListener('drop',event=>{
 if(!draggedPhase)return;
 event.preventDefault();
 const tile=event.target.closest('button');
 const id=draggedPhase.dataset.phaseId;
 clearGridDrag();
 if(!tile||tile.dataset.phaseId===id)return;
 const index=Number(tile.dataset.index);
 if(edit({type:'reorder-phase',phaseId:id,index}).ok)renderPhaseGrid();
});
phaseGrid.addEventListener('dragend',clearGridDrag);
overview.addEventListener('close',()=>{if(!overview.open)clearPhaseGrid();});
$('show-phase-grid').onclick=()=>{
 if(!desktopGrid.matches||overview.open)return;
 overview.showModal();
 renderPhaseGrid();
 phaseGrid.scrollTop=0;
};
$('close-phase-grid').onclick=()=>overview.close();
// Keep editor shortcuts from changing the selected phase behind the grid.
overview.addEventListener('keydown',event=>event.stopPropagation());

const picker=$('cover-dialog'),choices=$('cover-grid');
let coverObserver;
function clearCoverPicker(){
 coverObserver?.disconnect();
 choices.replaceChildren();
 $('cover-apply').onclick=null;
 pruneComponentPreviews();
}
$('cover-cancel').onclick=()=>picker.close();
picker.addEventListener('close',()=>{if(!picker.open)clearCoverPicker();});
function chooseCover(source,index,render){
 clearCoverPicker();
 $('cover-name').textContent=source.title;
 $('cover-error').textContent='';
 let selected=index;
 const select=i=>{
  choices.children[selected].setAttribute('aria-pressed','false');
  selected=i;
  choices.children[i].setAttribute('aria-pressed','true');
 };
 coverObserver=observePhaseBoards(choices,source);
 source.phases.forEach((p,i)=>{
  const option=button('',()=>select(i),{'aria-pressed':String(i===index),title:p.name});
  const board=element('span',{class:'cover-board','data-index':i});
  option.append(board,phaseLabel(i));
  choices.append(option);
  coverObserver.observe(board);
 });
 $('cover-apply').onclick=()=>{
  if(!updateCard(managerStorage(),source,{phaseId:source.phases[selected].id})){
   $('cover-error').textContent='Não foi possível salvar a capa. Tente novamente.';
   return;
  }
  render(selected);
  picker.close();
 };
 picker.showModal();
 choices.children[index].focus();
}
function closeCardMenu(){
 const open=document.querySelector('.card-menu:not([hidden])');
 if(!open)return;
 open.hidden=true;
 open.previousElementSibling.setAttribute('aria-expanded','false');
 return open.previousElementSibling;
}
document.addEventListener('click',e=>{if(!e.target.closest('.card-options'))closeCardMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCardMenu()?.focus();});
function drawCompactCard(article,card,target,source){
 const prefs=readCard(managerStorage(),source);
 const cover=button('',()=>chooseCover(source,index,render),{class:'cover-board cover-button',title:'Escolher capa','aria-label':'Escolher capa de '+card.title,'aria-haspopup':'dialog'});
 const camera=element('span',{class:'cover-camera'});
 camera.innerHTML=actionIcon('camera');
 const meta=element('p',{class:'muted'});
 let index=prefs.index;
 function render(i){
  index=i;
  cover.replaceChildren();
  drawCover(cover,source,i);
  cover.append(camera);
  meta.textContent=card.phases+(card.phases===1?' fase':' fases')+' · Capa · '+phaseLabel(i);
  pruneComponentPreviews();
 }
 const info=element('div',{class:'card-info'});
 const shared=prefs.shared===card.revision;
 const status=shared?'Compartilhado':({fixes:'Em desenvolvimento',ready:'Pronto para testar',testing:'Em teste',completed:'Teste concluído',verified:'Pronto para compartilhar'})[card.state];
 const badge=element('span',{class:'card-status'+(shared?' shared':'')},status);
 const heading=element('div');
 heading.append(element('h2',{title:card.title},card.title),meta);
 info.append(badge,heading);
 if(card.notice)info.append(element('p',{class:'card-notice'},card.notice));
 const actions=element('div',{class:'card-controls'});
 const options=element('div',{class:'card-options'});
 const menu=element('div',{class:'card-menu',hidden:''});
 const more=iconButton('Mais opções',()=>{
  const show=menu.hidden;
  closeCardMenu();
  if(show){menu.hidden=false;more.setAttribute('aria-expanded','true');}
 });
 more.setAttribute('aria-expanded','false');
 menu.append(downloadButton(target),button('Mover para a lixeira',()=>confirmTrash(target),{'aria-haspopup':'dialog',class:'quiet card-delete','aria-label':'Mover para a lixeira · '+card.title}));
 menu.addEventListener('click',()=>closeCardMenu()?.focus(),true);
 options.append(more,menu);
 actions.append(iconButton('Editar',()=>editCard(target,card)),
  iconButton('Testar',()=>openCampaignTest(card),card.state==='testing'?'Continuar teste':'Testar'),
  iconButton('Compartilhar',()=>{selectDocument(target);openShare();}),options);
 info.append(actions);
 article.classList.add('compact-card');
 article.append(cover,info);
 $('campaign-grid').append(article);
 render(index);
}
function editCard(target,card){
 selectDocument(target,{startAtBase:true});
 if(!isV100(target.source)&&card.state==='fixes'){const issue=doc.validate().issues[0];if(issue)focusIssue(issue);}
}
function markShared(result){
 if(result.snapshot!==result.document.serialize())return;
 updateCard(managerStorage(),result.document.source,{shared:result.document.revision});
}

function drawManager(){
 const trashCount=[...documents.keys()].filter(isTrashed).length;
 $('manager-trash').textContent=trashMode?'Voltar aos desafios':'Lixeira'+(trashCount?' ('+trashCount+')':'');$('manager-trash').setAttribute('aria-pressed',String(trashMode));
 $('manager-heading').textContent=trashMode?'Lixeira':'Meus desafios';
 $('campaign-settings').disabled=isTrashed(doc.source.campaignId);
 const used=editableCount();
 $('manager-count').hidden=$('manager-subtitle').hidden=trashMode;
 $('manager-count').textContent=used+' / '+editableLimit;
 $('capacity-hint').hidden=used<editableLimit;
  $('capacity-hint').textContent=used>editableLimit
  ?'Seus '+used+' desafios foram mantidos. Para adicionar outro, deixe menos de '+editableLimit+' ativos.'
  :capacityMessage;
 if(trashMode){drawTrash();return;}
 managerCards=managerCards.filter(c=>!isTrashed(c.id));
 const shown=filterServiceCampaigns(filterCampaigns(managerCards,{state:advancedMode?$('manager-filter').value:'all',sort:advancedMode?$('manager-sort').value:'title'}),advancedMode?$('manager-service-filter').value:'all');
 $('manager-fixes').textContent=String(managerCards.filter(c=>c.state==='fixes').length).padStart(2,'0');$('manager-verified').textContent=String(managerCards.filter(c=>c.state==='verified').length).padStart(2,'0');$('manager-status').textContent=advancedMode?shown.length+' de '+managerCards.length+(managerCards.length===1?' desafio':' desafios'):'';$('campaign-grid').replaceChildren();
 const checked=managerCards.filter(c=>c.service?.state==='verified').length,different=managerCards.filter(c=>c.service?.state==='diverged').length,unavailable=managerCards.filter(c=>c.service?.state==='unavailable').length;
 $('manager-service-status').textContent=managerServiceLoading?'Consultando revisões no serviço. O editor e os testes continuam disponíveis.':checked+' conferida(s) no serviço · '+different+' com cópias diferentes'+(unavailable?' · '+unavailable+' consulta(s) indisponível(is)':'')+' · use Atualizar serviço para consultar novamente.';
 for(const card of shown){
  const document=documents.get(card.id),source=document.source,first=source.phases[0],article=element('article',{class:'campaign-card state-'+card.state,'data-campaign':card.id,'aria-label':card.title});
  if(!advancedMode){drawCompactCard(article,card,document,source);continue;}
  const preview=element('div',{class:'card-preview'});preview.append(element('span',{class:'pill card-grid-label'},'6 × 11 células'));
  for(const component of first.components){const art=artwork(component.type,['wreck','ore','wall','fragile','charger','crate'].includes(component.type)?component.props:component.type==='tool'?{tool:component.props.tool}:component.type==='exit'?exitArtwork(source,component.props.destination):{});art.classList.add('mini-component');art.style.left=(component.at.x+.5)*100/6+'%';art.style.top=(component.at.y+.5)*100/11+'%';preview.append(art);}
  const badge=element('span',{class:'card-badge'},CAMPAIGN_STATES[card.state]);preview.append(badge);article.append(preview);
  const body=element('div',{class:'card-body'});body.append(element('h2',{},card.title),element('p',{class:'muted'},card.phases+(card.phases===1?' fase':' fases')+(advancedMode?' · Base padrão · revisão '+card.revision:'')));if(card.description)body.append(element('p',{class:'card-description'},card.description));
  const detail=card.state==='fixes'?card.issues+' pendência(s) a corrigir':card.progress?(card.progress.completed?'Campanha concluída':card.progress.over?'Bateria esgotada · reinício disponível':card.progress.paused?'Teste pausado':'Teste em andamento')+' · '+card.progress.phaseName:card.state==='verified'?'✓ Registro desta revisão conferido por reprodução':'Estrutura válida · campanha ainda não concluída';body.append(element('p',{class:'card-detail'},detail));
  if(card.notice)body.append(element('p',{class:'card-notice'},card.notice));
  const service=card.service??{state:'loading'},servicePanel=element('section',{class:'advanced-only card-service service-'+service.state,'aria-label':'Estado no serviço'});
  servicePanel.append(element('span',{class:'eyebrow'},'SERVIÇO LOCAL'),element('strong',{},SERVICE_STATES[service.state]));
  if(service.serviceRevision)servicePanel.append(element('small',{},'Versão '+service.serviceRevision+' no serviço'));
  if(service.detail)servicePanel.append(element('p',{},service.detail));
  if(service.serviceRevision)servicePanel.append(button('Jogar versão do serviço',()=>openServicePreview(card.id,card.title,service.serviceRevision),{class:'quiet'}));
  if(service.serviceRevision)servicePanel.append(button('Registros do serviço',()=>openServiceRecord(card.id,card.title,service.serviceRevision),{class:'quiet service-record-action'}));
  servicePanel.append(button(service.state==='diverged'?'Comparar diferenças →':service.state==='missing'?'Comparar e enviar →':'Comparar versões →',()=>{selectDocument(document);openServiceComparison();},{class:'quiet service-compare-action'}));body.append(servicePanel);
  const actions=element('div',{class:'card-actions'});
  actions.append(button(card.state==='fixes'?'Ajustar':'Editar',()=>editCard(document,card),{class:card.state==='fixes'?'primary':''}));
  if(card.state==='testing'||card.state==='completed')actions.append(button(card.state==='completed'?'Gerar registro':'Retomar teste',()=>openCampaignTest(card),{class:'primary'}));
  else if(card.state==='verified')actions.append(button('Ver registro',()=>showSavedRecord(document),{class:'primary'}));
  else if(card.state==='ready')actions.append(button('Testar campanha',()=>openCampaignTest(card)));
  if(hasPackageOrigin(managerStorage(),card.id))actions.append(button('Pacote de origem',()=>showPackageOrigin(document),{class:'quiet'}),button('Comparar com origem',()=>openOriginComparison(document),{class:'quiet'}));
  actions.append(downloadButton(document),button('Mover para a lixeira',()=>confirmTrash(document),{'aria-haspopup':'dialog',class:'quiet card-delete','aria-label':'Mover para a lixeira · '+card.title}));
  body.append(actions,button('Duplicar campanha',()=>{if(!canAddChallenge())return;const id='campaign-'+crypto.randomUUID(),copy=duplicateCampaignDocument(document,id,createStudioDocument,validate);documents.set(id,copy);const saved=saveStudioDocument(managerStorage(),copy);if(!saved.ok)announce(saved.message,true);else announce('Cópia criada como rascunho, sem herdar progresso ou registro.');$('manager-filter').value='all';refreshManager();},{class:'quiet card-duplicate advanced-only'}));article.append(body);$('campaign-grid').append(article);
 }
 if(!shown.length)$('campaign-grid').append(element('p',{class:'empty-campaigns'},'Crie seu primeiro desafio.'));
 pruneComponentPreviews();
 for(const item of document.querySelectorAll('[data-manager-state]'))item.classList.toggle('active',item.dataset.managerState===$('manager-filter').value);
}
function testFullChallenge(){
 $('test-mode').value='campaign';
 openTest();
}
function openCampaignTest(card){selectDocument(documents.get(card.id));testFullChallenge();}
async function showSavedRecord(document){const token=++recordGeneration;$('record-summary').textContent=document.source.title+' · revisão '+document.revision;$('record-status').textContent='Conferindo conteúdo e registro…';$('record-json').value='';$('record-download').disabled=true;$('record-package').disabled=true;$('record-dialog').showModal();const result=await readVerifiedRecord(managerStorage(),document,verifyCompletionProof);if(token!==recordGeneration||!$('record-dialog').open)return;if(result.ok){$('record-json').value=result.text;$('record-status').textContent='Registro conferido no navegador · '+result.summary.credits+' CR · '+result.summary.tick+' unidades. Publicação bloqueada.';$('record-download').disabled=false;$('record-package').disabled=false;$('record-package').onclick=()=>exportCampaignPackage(document.source,document.contentVersion,result.text);$('record-download').onclick=()=>download(result.text,document.source.campaignId+'-registro-'+document.contentVersion+'.json');}else $('record-status').textContent=result.message;}

// Test snapshots belong to this authoring revision. A change discards the live
// test/candidate; progress saved for old revisions stays in its own namespace.
function testSource(mode){
 if(mode==='campaign')return doc.source;
 const source=doc.editorSource;
 if(doc.missionIndex&&source.base.templateId===classicBaseId)source.base.templateId=openBaseId;
 const p=phase()??source.phases[0];if(isV100(source)&&p.components.some(c=>c.type==='exit'&&c.props.fixed))return source;source.phases=[p];if(source.base.templateId===classicBaseId)source.base.templateId=openBaseId;for(const c of p.components.filter(c=>c.type==='exit'))c.props.destination={kind:'complete'};return source;}
function isolatedPortalNumber(source){
 if(!isV100(source)||source.phases.length!==1)return;
 const campaign=doc.editorSource,index=campaign.phases.findIndex(p=>p.id===source.phases[0].id);
 const exit=campaign.phases[index]?.components.find(c=>c.type==='exit');
 if(!exit||exit.props.fixed)return;
 if(index+1<campaign.phases.length||campaign.base.templateId===classicBaseId)return index+2;
}
function startTest(){const mode=$('test-mode').value;const source=testSource(mode),contentVersion=doc.contentVersion+(mode==='phase'&&doc.missionIndex?'-m'+doc.missionIndex:'')+(mode==='phase'?'-'+phaseId:'');const options={mode:mode==='campaign'?'campaign':'phase-sequence',contentVersion};if(mode==='phase')options.isolatedPortal=isolatedPortalNumber(source);
 const result=createCommunitySession(source,options);if(!result.ok){announce(result.issues[0].message,true);render();return false;}testSession=result.runtime;testConfig={source,options,missionIndex:mode==='phase'?doc.missionIndex:0,selectedPhase:phaseId,revision:doc.revision};proofGeneration++;$('test-proof').value='';$('test-proof-status').textContent='Concluir desde a base permite gerar um registro local. Publicação bloqueada.';$('test-save').textContent='Seu progresso será salvo automaticamente.';renderTest('Jogue seu desafio. Use as setas; A e D giram o robô.');return true;}
function openTest(){
 $('test-mode').querySelector('[value=phase]').disabled=phaseId===BASE_SELECTION;if(phaseId===BASE_SELECTION)$('test-mode').value='campaign';const mode=$('test-mode').value,isolatedId=(phase()??doc.editorSource.phases[0]).id;
 if(mode==='campaign'&&isV100(doc.source)){
  const outside=basePieces(doc.source).find(piece=>!insideBase(piece.at));
  if(outside){
   if($('test-dialog').open)closeTest();
   selectPhase(BASE_SELECTION);selectedCell=outside.at;render();
   announce('Antes de testar, mova '+outside.label+' para dentro da Base (B2 a E11).',true);
   return;
  }
 }
 const validation=validate(testSource(mode));if(!validation.ok){const message='Antes de testar: '+issueMessage(validation.issues[0]);focusIssue(validation.issues[0]);announce(message,true);if($('test-dialog').open){$('test-mode').value=testConfig?.options.mode==='phase-sequence'?'phase':'campaign';$('test-mode-help').textContent=message;}return;}
 const needsStart=!testSession||testConfig?.missionIndex!==(mode==='phase'?doc.missionIndex:0)||testConfig?.revision!==doc.revision||testConfig.options.mode!==(mode==='campaign'?'campaign':'phase-sequence')||(mode==='phase'&&testConfig.selectedPhase!==isolatedId);
 if(needsStart){if(testSession){pauseCommunitySession(testSession,true);persistTest();}if(!startTest())return;try{const saved=loadCommunityProgress(managerStorage(),testConfig.source,testConfig.options);if(saved.ok){testSession=saved.runtime;pauseCommunitySession(testSession,false);proofGeneration++;renderTest('Teste retomado. Continue de onde parou.');$('test-save').textContent='✓ Progresso salvo automaticamente';}}catch{}}
 $('test-edit-context').textContent=doc.editorSource.title+' · ao voltar: '+(phase()?.name??'Base')+' · '+$('selection-label').textContent;
 setTestMenu(false);
 pauseCommunitySession(testSession,false);renderTest('Teste aberto. Use as setas; A e D giram o robô.');showFlowDialog('test-dialog');
 // A reused game frame does not send another ready event when the dialog reopens.
 v100Test?.frame.focus({preventScroll:true});
}
function persistTest(){if(isV100(testConfig?.source)){v100Test?.pause(testSession.paused);return;}try{const result=saveCommunityProgress(localStorage,testSession);$('test-save').textContent=result.ok?'✓ Progresso salvo automaticamente':result.issues[0].message;}catch{$('test-save').textContent='Progresso apenas em memória.';}}
function testCommand(command){if(!testSession||isV100(testConfig?.source))return;if(testPresentation?.busy){if(!testSession.state.completed)$('test-message').textContent='Comando ignorado durante a animação. Tente novamente.';return;}if(command.type==='restart')testPresentation?.reset();testPresentation?.interact();const result=commandCommunitySession(testSession,command);if(result.ok){proofGeneration++;$('test-proof').value='';$('test-proof-status').textContent='O registro será gerado para esta revisão.';persistTest();}renderTest(result.ok?result.message:result.issues[0].message,{command,result});}
function robot(s){const wrap=element('div',{class:'robot'});wrap.style.left=(s.x*100/6)+'%';wrap.style.top=(s.y*100/11)+'%';wrap.style.transform='rotate('+(s.turns*90)+'deg)';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),image=document.createElementNS('http://www.w3.org/2000/svg','image');svg.setAttribute('viewBox','140 205 680 650');image.setAttribute('href','../assets/robot-spritesheet.png');image.setAttribute('width','3508');image.setAttribute('height','2480');svg.append(image);wrap.append(svg);return wrap;}
function updateTestModeHelp(){const isolated=testConfig?.options.mode==='phase-sequence';$('test-mode-help').textContent=isolated?(testSession.state.completed?'Fase concluída! Para publicar, conclua também o desafio completo.':'Teste a partir de '+(testConfig.source.phases.find(p=>p.id===testConfig.selectedPhase)??testConfig.source.phases[0]).name+'. Não libera publicação.'):phaseId===BASE_SELECTION?'Teste desde a Base. Selecione uma fase no editor para testá-la sozinha.':'Teste desde a Base até o fim. A conclusão permite publicar.';}
function renderTest(message,attempt){$('test-new').hidden=isV100(testConfig?.source)&&testSession.mode==='campaign';updateTestModeHelp();$('test-dialog').classList.toggle('native-session',isV100(testConfig?.source));if(isV100(testConfig?.source)){renderV100Test(message);return;}v100Test?.dispose();v100Test=null;v100EmbedKey='';$('v100-test-stage').hidden=true;$('legacy-test-layout').hidden=false;const s=testSession.state,level=s.floors[s.floor],board=$('test-board');$('test-title').textContent=level.name;$('test-message').textContent=s.completed?(testConfig.options.mode==='phase-sequence'?'Fase concluída. Teste o desafio completo para compartilhar.':'Desafio concluído!'):message;$('test-scope').textContent=testConfig.options.mode==='campaign'?'Conclua todas as fases. A conferência da solução é automática.':'Teste rápido desta fase. Para compartilhar, conclua o desafio completo.';$('test-floor').textContent=level.studioBase?'Base':(s.floor+(s.floors[0].studioBase?0:1))+' / '+(s.floors.length-(s.floors[0].studioBase?1:0));$('test-energy').textContent=(53-s.moves)+' / 53 LEDs';$('test-credits').textContent=s.credits+' CR';$('test-paid').textContent=s.paid.length;$('test-tick').textContent=testSession.tick+' unid.';$('test-pause').textContent=testSession.paused?'Continuar':'Pausar';$('test-restart').disabled=testSession.paused||s.completed;$('test-prove').disabled=!s.completed||testSession.mode!=='campaign';$('test-verify').disabled=!$('test-proof').value;renderRuntimeBoard(board,testSession,attempt);if(chargeControl(s).ready)$('test-scope').textContent+=' '+chargeControl(s).hint;$('test-completion').hidden=!s.completed||testSession.mode!=='campaign';if(s.completed&&testSession.mode==='campaign')checkAutomaticCompletion();updateWorkflowStatus();}

function renderV100Test(message){
 $('test-dialog').classList.add('native-session');
 const s=testSession.state,key=JSON.stringify([testConfig.source,testConfig.options]);testPresentation?.finish();$('legacy-test-layout').hidden=true;$('v100-test-stage').hidden=false;$('test-title').textContent=s.floors[s.floor].name;$('test-save').textContent='✓ Progresso salvo automaticamente';$('test-new').disabled=false;
 if(!v100Test||key!==v100EmbedKey){
  v100Test?.dispose();
  v100EmbedKey=key;
  const captured=doc,config=testConfig;
  v100Test=createV100Embed($('v100-test-stage'),{
   source:config.source,contentVersion:config.options.contentVersion,mode:config.options.mode,
   isolatedPortal:config.options.isolatedPortal,
   startFloor:config.source.phases.findIndex(p=>p.id===config.selectedPhase)+1,
   slateFloor:config.options.mode==='phase-sequence' && config.source.phases.length===1 ? captured.editorSource.phases.findIndex(p=>p.id===config.selectedPhase)+1 : undefined,
   onTestBack:()=>{if(doc===captured&&testConfig===config&&$('test-dialog').open)closeTest();},
   onFinishAction:()=>{
    if(doc!==captured||testConfig!==config||!$('test-dialog').open||$('share-dialog').open)return;
    if(config.options.mode==='phase-sequence')testFullChallenge();
    else openShare();
   },
   onProgress:({commands,completion})=>{
    if(doc!==captured||testConfig!==config)return;
    const replay=completion&&restoreV100Session(completion,{source:config.source,...config.options});
    const saved=replay?.ok&&replay.runtime.state.completed?replay:loadCommunityProgress(managerStorage(),config.source,config.options);
    if(!saved.ok)return;
    testSession=saved.runtime;
    proofGeneration++;
    workflowCards.delete(doc);
    const state=testSession.state;

    $('test-title').textContent=state.floors[state.floor].name;
    $('test-completion').hidden=!state.completed||testSession.mode!=='campaign';
    updateWorkflowStatus();
    updateTestModeHelp();
    if(state.completed&&testSession.mode==='campaign')checkAutomaticCompletion();
   }
  });
 }
 v100Test.pause(false);$('test-completion').hidden=!s.completed||testSession.mode!=='campaign';if(s.completed&&testSession.mode==='campaign')checkAutomaticCompletion();updateWorkflowStatus();
}
const nativeBoards=new Map();
function clearNativeBoard(board){board.parentElement.classList.remove('native-board-wrap');nativeBoards.get(board)?.dispose();nativeBoards.delete(board);board.classList.remove('native-runtime-board');}
function renderRuntimeBoard(board,runtime,attempt){const native=runtime.nativePreview??nativePreview(runtime);if(native){clearNativeBoard(board);board.replaceChildren();board.classList.add('native-runtime-board');board.parentElement.classList.add('native-board-wrap');nativeBoards.set(board,createV100Embed(board,{...native,preview:true}));return;}clearNativeBoard(board);const s=runtime.state,level=s.floors[s.floor];board.style.backgroundImage=level.studioBase?"url('../assets/base-industrial.png')":"url('../assets/ardosia.png')";board.querySelectorAll(':scope > .cell').forEach(c=>c.remove());for(let y=0;y<11;y++)for(let x=0;x<6;x++){const cell=element('div',{class:'cell',role:'gridcell','aria-label':String.fromCharCode(65+x)+(y+1)}),at=p=>p&&p.x===x&&p.y===y;if(board.id!=='test-board'){for(const type of ['entry','exit','collector','charger'])if(at(level[type]))putArt(cell,type);if(level.walls.some(at))putArt(cell,'wall');}const crate=level.crates.find(at);if(crate){if(board.id==='test-board')cell.setAttribute('aria-label',String.fromCharCode(65+x)+(y+1)+' · '+(crate.empty?'Caixa vazia':'Caixa '+({B:'bronze',S:'prata',G:'ouro'}[crate.ore])));else putArt(cell,'crate',crate.empty?null:{ore:{B:'bronze',S:'silver',G:'gold'}[crate.ore]});}if(at(level.exit)){const open=mineExitOpen(s);cell.setAttribute('aria-label',String.fromCharCode(65+x)+(y+1)+' · Saída '+(open?'aberta':'fechada'));if(board.id!=='test-board'&&open)cell.style.boxShadow='inset 0 0 0 2px #8bd3a3';}board.append(cell);}if(board.id==='test-board'){if(!testPresentation)testPresentation=createRobotPresenter(board,{asset:name=>'../assets/'+name,onBusy:syncTestMotion});if(testPresentationRuntime!==runtime){testPresentation.reset();testPresentationRuntime=runtime;}testPresentation.render(s,{attempt,paused:runtime.paused});syncTestMotion();return;}const previous=board.querySelector('.robot');if(previous){previous.style.left=s.x*100/6+'%';previous.style.top=s.y*100/11+'%';previous.style.transform='rotate('+(s.turns*90)+'deg)';}else board.append(robot(s));}

// The dashboard and the closed phone inspector give preview canvases zero size.
// Schedule a fresh frame when a palette button becomes visible.
const paletteResize=new ResizeObserver(entries=>{
 for(const {target,contentRect} of entries){
  if(contentRect.width&&contentRect.height)componentPreviews.get(target.firstElementChild)?.finish?.();
 }
});
for(const choice of componentPalette){
 const group=groupFor(choice.type);
 if(group&&(choice.type!==group.icon||choice.model))continue;
 const label=group?.label??choice.label;
 const b=button('',()=>{
  const grouped=group&&isV100(doc.source);
  const active=grouped?placementGroup()===group:tool===choice.key;
  tool=active?'select':grouped?groupTool(group):choice.key;
  selectedId=null;selectedCell=null;pairFirst=null;
  render();
  $('properties').scrollTop=0;
  if(grouped&&!active)$('properties').querySelector('[data-variant]')?.focus({preventScroll:true});
 },{'data-type':choice.key,'data-component-type':choice.type,'aria-label':group?label:'Colocar '+label.toLowerCase(),title:label});b.append(artwork(choice.type,choice.model?{model:choice.model}:choice.toolType?{tool:choice.toolType}:choice.type==='exit'?{final:true,open:true}:{}),element('span',{},label));$('library').append(b);paletteResize.observe(b);}
for(let x=0;x<6;x++)$('column-labels').append(element('span',{},String.fromCharCode(65+x)));for(let y=0;y<11;y++)$('row-labels').append(element('span',{},String(y+1).padStart(2,'0')));
$('base-card').onclick=()=>{
 baseAction=null;selectedCell=null;
 $('close-phases').click();
 if(mobileEditor.matches)document.body.classList.add('components-open');
 render();$('properties').scrollTop=0;
};
$('back-to-base').onclick=$('base-link').onclick=()=>{document.body.classList.remove('components-open');selectPhase(BASE_SELECTION);focusEditor();};
$('enter-mission').onclick=()=>enterMission();
$('undo').onclick=()=>applyEdit(doc.undo());$('redo').onclick=()=>applyEdit(doc.redo());$('base').onclick=()=>selectPhase(BASE_SELECTION);$('phase-add').onclick=$('rail-add').onclick=()=>{const result=edit({type:'add-phase'});if(result.ok)selectPhase(doc.editorSource.phases.at(-1).id);};
$('phase-duplicate').onclick=()=>{const index=doc.editorSource.phases.findIndex(p=>p.id===phaseId);const result=edit({type:'duplicate-phase',phaseId});if(result.ok){selectPhase(doc.editorSource.phases[index+1].id);}};$('phase-remove').onclick=()=>edit({type:'remove-phase',phaseId});
$('phase-copy').onclick=()=>{
 const source=doc.editorSource, selected=source.phases.find(p=>p.id===phaseId);
 if(!selected)return;
 phaseClipboard={missionIndex:doc.missionIndex,campaignId:source.campaignId,profile:source.profile,phase:selected,names:Object.fromEntries(source.phases.map(p=>[p.id,p.name]))};
 render();
 announce('Fase copiada: '+selected.name);
};
function insertCopiedPhase(destinations={}){
 const index=doc.editorSource.phases.findIndex(p=>p.id===phaseId);
 const result=edit({type:'paste-phase',phaseId,clipboard:phaseClipboard,destinations});
 if(result.ok){selectPhase(doc.editorSource.phases[index+1].id);announce('Fase colada.');}
}
$('phase-paste').onclick=()=>{
 const source=doc.editorSource;
 if(!phaseClipboard||source.profile!==phaseClipboard.profile){announce('Copie uma fase de uma missão do mesmo formato.',true);return;}
 const links=new Set();
 for(const component of phaseClipboard.phase.components){
  const props=component.props;
  if(component.type==='exit'&&props.fixed&&props.destination?.kind==='phase'&&
    (source.campaignId!==phaseClipboard.campaignId||phaseClipboard.missionIndex!==doc.missionIndex||!source.phases.some(p=>p.id===props.destination.phaseId)))links.add(props.destination.phaseId);
 }
 if(!links.size){insertCopiedPhase();return;}
 const fields=$('paste-links');
 fields.replaceChildren();
 for(const id of links){
  const label=element('label',{},'Destino original: '+(phaseClipboard.names[id]??id));
  const select=element('select');
  select.dataset.origin=id;
  source.phases.forEach((p,i)=>select.append(element('option',{value:p.id},(i+1)+' · '+p.name)));
  label.append(select);fields.append(label);
 }
 const dialog=$('paste-destinations');
 dialog.returnValue='';
 dialog.showModal();
};
$('paste-destinations').addEventListener('close',()=>{
 if($('paste-destinations').returnValue==='paste')insertCopiedPhase(Object.fromEntries([...$('paste-links').querySelectorAll('select')].map(s=>[s.dataset.origin,s.value])));
});

const phaseList=$('phase-list');
let phaseDrag=null;
function finishPhaseDrag(){
 phaseList.querySelector('[data-drop]')?.removeAttribute('data-drop');
 phaseDrag=null;
}
phaseList.addEventListener('pointerdown',e=>{
 const row=e.target.closest('.phase-item');
 if(!row||e.button!==0||!e.isPrimary||(e.pointerType==='touch'&&!e.target.closest('.phase-grip')))return;
 phaseDrag={row,id:e.pointerId,startY:e.clientY,started:false};
});
function phaseDropIndex(y){
 const rows=[...phaseList.children];
 const index=rows.findIndex(row=>{const rect=row.getBoundingClientRect();return y<rect.top+rect.height/2;});
 return index<0?rows.length:index;
}
phaseList.addEventListener('pointermove',e=>{
 const drag=phaseDrag;
 if(!drag||drag.id!==e.pointerId||(!drag.started&&Math.abs(e.clientY-drag.startY)<5))return;
 drag.started=true;
 phaseList.setPointerCapture(e.pointerId);
 const bounds=phaseList.getBoundingClientRect();
 if(e.clientY<bounds.top+24)phaseList.scrollTop-=18;
 else if(e.clientY>bounds.bottom-24)phaseList.scrollTop+=18;
 const index=phaseDropIndex(e.clientY);
 phaseList.querySelector('[data-drop]')?.removeAttribute('data-drop');
 const row=phaseList.children[index]??phaseList.lastElementChild;
 if(row)row.dataset.drop=index===phaseList.children.length?'after':'before';
});
phaseList.addEventListener('pointerup',e=>{
 const drag=phaseDrag;
 if(!drag||drag.id!==e.pointerId)return;
 finishPhaseDrag();
 if(!drag.started||!phaseList.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
 const slot=phaseDropIndex(e.clientY), from=Number(drag.row.dataset.index);
 const index=slot>from?slot-1:slot;
 if(from!==index){
  const id=drag.row.dataset.phaseId;
  if(edit({type:'reorder-phase',phaseId:id,index}).ok)selectPhase(id,{keepPanel:true});
 }
});
phaseList.addEventListener('pointerleave',()=>{if(!phaseDrag?.started)finishPhaseDrag();});
phaseList.addEventListener('lostpointercapture',e=>{if(e.target===phaseList)finishPhaseDrag();});
phaseList.addEventListener('pointercancel',finishPhaseDrag);

$('toggle-phases').onclick=()=>{
 if(mobileEditor.matches&&document.body.classList.contains('components-open'))$('close-components').click();
 const open=document.querySelector('.phase-panel').classList.toggle('expanded');$('toggle-phases').setAttribute('aria-expanded',String(open));};$('close-phases').onclick=()=>{document.querySelector('.phase-panel').classList.remove('expanded');$('toggle-phases').setAttribute('aria-expanded','false');$('toggle-phases').focus();};
$('reset-phase').onclick=()=>{
 if(!phase()||!isV100(doc.editorSource))return;
 const result=doc.execute({type:'reset-phase',phaseId});
 if(result.ok){
  placementSettings.get(doc)?.delete(phaseId);
  selectedId=null;selectedCell=null;pairFirst=null;tool='select';
 }
 applyEdit(result);
 if(result.ok)announce(result.changed?'Fase limpa. Use Desfazer para restaurar.':'A fase já está limpa.');
};
$('clear-tool').onclick=()=>{tool='select';render();};$('validate').onclick=()=>{const v=editorValidation();if(!v.ok)focusIssue(v.issues[0]);announce(v.ok?'Estrutura válida. Teste a campanha para verificar a solução.':v.issues.length+' pendência(s) encontradas.',!v.ok);};
$('export').onclick=()=>showJSON(true);$('import').onclick=()=>showJSON(false);$('json-file').onchange=async()=>{const file=$('json-file').files[0];if(!file)return;if(file.size>1024*1024){$('json-error').textContent='O arquivo excede 1 MiB.';return;}$('json-text').value=await file.text();};
$('json-apply').onclick=()=>{const temp=createStudioDocument(createBlankCampaign('import-probe'),{validate});const result=temp.importJSON($('json-text').value);if(!result.ok){$('json-error').textContent=result.message+' '+(result.issues?.[0]?.message??'');return;}const source=temp.source;let target=documents.get(source.campaignId);if(target){const imported=target.importJSON($('json-text').value);if(!imported.ok){$('json-error').textContent=imported.message;return;}}else{if(!canAddChallenge())return;target=createStudioDocument(source,{validate});documents.set(source.campaignId,target);}$('json-dialog').close();selectDocument(target);announce('Campanha importada. Outros rascunhos foram mantidos.');};
$('json-download').onclick=()=>download($('json-text').value,doc.source.campaignId+'.json');$('campaigns').onclick=()=>{trashMode=false;showCampaigns();};$('new-campaign').onclick=()=>{if(!canAddChallenge())return;const id='campaign-'+crypto.randomUUID();const source=createBlankCampaign(id,{v100:true});source.title='Novo desafio';source.base.gates=baseGates(source);const next=createStudioDocument(source,{validate});documents.set(id,next);selectDocument(next,{startAtBase:true});announce('Configure a Base e edite a missão amarela.');};
const migrationButton=button('Usar Base e componentes v100',()=>{if(!canAddChallenge())return;const source=upgradeToV100(doc.source,'campaign-'+crypto.randomUUID());const checked=validate(source);if(!checked.ok){announce(checked.issues[0].message,true);return;}const copy=createStudioDocument(source,{validate});documents.set(source.campaignId,copy);selectDocument(copy);announce('Cópia v100 criada. O desafio anterior e seu progresso foram preservados. Teste esta nova versão.');},{id:'migrate-v100',class:'quiet'});$('campaign-settings').after(migrationButton);
// Preserve existing controls/listeners while giving each game view a full-height stage.
function gameDialogShell(dialog){
 const menu=element('aside',{class:'game-dialog-menu','aria-label':'Controles e informações'}),stage=element('div',{class:'game-dialog-stage'});
 dialog.classList.add('game-dialog');dialog.append(menu,stage);return {menu,stage};
}
const testLayout=document.querySelector('#test-dialog>.test-layout');testLayout.id='legacy-test-layout';
const testControls=testLayout.querySelector('aside');testControls.classList.add('game-session-controls');testControls.prepend($('test-message'));
const completion=$('test-completion'),testShell=gameDialogShell($('test-dialog'));
testShell.menu.append($('test-dialog').querySelector('.dialog-heading'),$('test-dialog').querySelector('.test-toolbar'),testControls,completion);
// Keep the live game mounted while the phone controls cover it.
const phoneTest=matchMedia('(pointer:coarse)');
const testDialog=$('test-dialog');
testShell.menu.id='test-menu';
const menuToggle=element('button',{id:'test-menu-toggle',type:'button','aria-controls':'test-menu'});
const menuShade=element('div',{id:'test-menu-shade','aria-hidden':'true'});
testDialog.prepend(menuToggle,menuShade);
function setTestMenu(open){
 const phone=phoneTest.matches;
 const expanded=phone&&open;
 testDialog.classList.toggle('phone-test',phone);
 menuToggle.hidden=!phone;
 menuToggle.setAttribute('aria-expanded',String(expanded));
 menuToggle.setAttribute('aria-label',expanded?'Fechar menu do teste':'Abrir menu do teste');
 menuShade.hidden=!expanded;
 testShell.menu.hidden=phone&&!expanded;
 testShell.stage.inert=expanded;
 if(expanded){
  testShell.menu.scrollTop=0;
  menuToggle.focus({preventScroll:true});
 }
}
function dismissTestMenu(){
 setTestMenu(false);
 (v100Test?.frame??menuToggle).focus({preventScroll:true});
}
menuToggle.onclick=()=>menuShade.hidden?setTestMenu(true):dismissTestMenu();
menuShade.onclick=dismissTestMenu;
phoneTest.addEventListener('change',()=>setTestMenu(false));
testDialog.addEventListener('close',()=>setTestMenu(false));
testDialog.addEventListener('cancel',event=>{
 event.preventDefault();
 if(!menuShade.hidden)dismissTestMenu();
 else closeTest();
});
setTestMenu(false);
const fullStage=element('div',{id:'v100-test-stage',hidden:''});testShell.stage.append(fullStage,testLayout);
const previewContent=$('service-preview-content'),previewControls=previewContent.querySelector('aside');previewControls.id='service-preview-controls';previewControls.hidden=true;
const previewShell=gameDialogShell($('service-preview-dialog'));
for(const node of [...$('service-preview-dialog').children])if(node!==previewShell.menu&&node!==previewShell.stage&&node!==previewContent)previewShell.menu.append(node);
previewShell.menu.append(previewControls);previewShell.stage.append(previewContent);
const replayContent=$('service-replay-content'),replayLayout=replayContent.querySelector('.test-layout'),replayControls=element('div',{id:'service-replay-controls',hidden:''}),replayShell=gameDialogShell($('service-replay-dialog'));
for(const node of [...$('service-replay-dialog').children])if(node!==replayShell.menu&&node!==replayShell.stage&&node!==replayContent)replayShell.menu.append(node);
for(const node of [...replayContent.children])if(node!==replayLayout)replayControls.append(node);
replayControls.append(replayLayout.querySelector('aside'));replayShell.menu.append(replayControls);replayShell.stage.append(replayContent);
$('campaign-settings').onclick=()=>{$('metadata-title').value=doc.source.title;$('metadata-description').value=doc.source.description;showFlowDialog('metadata-dialog');};$('metadata-close').onclick=()=>$('metadata-dialog').close();const saveMetadata=()=>edit({type:'metadata',title:$('metadata-title').value,description:$('metadata-description').value});$('metadata-title').onchange=$('metadata-description').onchange=saveMetadata;$('metadata-form').onsubmit=e=>{e.preventDefault();const result=edit({type:'metadata',title:$('metadata-title').value,description:$('metadata-description').value});if(result.ok)$('metadata-dialog').close();};
const soundButton=element('button',{id:'test-sound',type:'button'},soundMuted()?'Som: desligado':'Som: ligado');soundButton.onclick=()=>{toggleSound();soundButton.textContent=soundMuted()?'Som: desligado':'Som: ligado';soundButton.setAttribute('aria-pressed',String(!soundMuted()));};$('test-pause').after(soundButton);
$('test').onclick=testFullChallenge;$('test-phase').onclick=()=>{$('test-mode').value='phase';openTest();};$('test-close').onclick=closeTest;$('test-mode').onchange=openTest;
$('test-new').onclick=()=>{
 if(v100Test)v100Test.restart();else startTest();
 if(!menuShade.hidden)dismissTestMenu();
};
$('test-resume').onclick=()=>{if(!testConfig)return;try{const result=loadCommunityProgress(localStorage,testConfig.source,testConfig.options);if(result.ok){testSession=result.runtime;proofGeneration++;$('test-proof').value='';renderTest('Progresso recuperado.');$('test-save').textContent='✓ Retomado sem energia offline.';}else $('test-save').textContent=result.issues[0].message;}catch{$('test-save').textContent='Armazenamento indisponível.';}};
for(const b of document.querySelectorAll('[data-move]'))b.onclick=()=>{const [dx,dy]=b.dataset.move.split(',').map(Number);testCommand({type:'move',dx,dy});};$('test-left').onclick=()=>testCommand({type:'rotate',direction:-1});$('test-right').onclick=()=>testCommand({type:'rotate',direction:1});$('test-wait').onclick=()=>testCommand({type:'wait',ticks:1});$('test-restart').onclick=()=>testCommand({type:'restart'});$('test-pause').onclick=()=>{testPresentation?.finish();pauseCommunitySession(testSession,!testSession.paused);persistTest();renderTest(testSession.paused?'Teste pausado.':'Teste retomado.');};
let libraryItems=[],libraryCursor=null,libraryGeneration=0,libraryAbort=null,libraryBusy=false;
function closeLibrary(){libraryGeneration++;libraryAbort?.abort();libraryBusy=false;$('service-library-dialog').close();}
function drawLibrary(){
 $('service-library-list').replaceChildren();
 for(const item of libraryItems){const article=element('article',{class:'service-library-card','aria-label':item.title??item.campaignId});
 article.append(element('h3',{},item.title??'Campanha indisponível'),element('p',{class:'muted'},item.state==='saved'?item.phases+' fase(s) · versão '+item.revision+' no serviço':'Não foi possível ler esta campanha. Os arquivos foram preservados.'));
 if(item.description)article.append(element('p',{class:'library-catalog-description'},item.description));
 if(item.state==='saved'){const exists=documents.has(item.campaignId);article.append(element('p',{class:'library-catalog-scope'},exists?'Já está neste navegador. Compare antes de alterar.':'Disponível para recuperar como novo rascunho.'));
 const action=button(exists?'Comparar com minha cópia':'Recuperar no navegador',()=>{if(documents.has(item.campaignId)){closeLibrary();selectDocument(documents.get(item.campaignId));$('conflict-dialog').showModal();refreshComparison();}else recoverLibraryItem(item);},{class:exists?'quiet':'primary'});action.disabled=libraryBusy;article.append(action);const records=button('Registros do serviço',()=>{closeLibrary();openServiceRecord(item.campaignId,item.title,item.revision);},{class:'quiet'});records.disabled=libraryBusy;article.append(records);const play=button('Jogar versão do serviço',()=>{closeLibrary();openServicePreview(item.campaignId,item.title,item.revision);},{class:'quiet'});play.disabled=libraryBusy;article.append(play);}
 $('service-library-list').append(article);}
 if(!libraryItems.length)$('service-library-list').append(element('p',{class:'empty-campaigns'},'Nenhuma campanha carregada. Consulte o catálogo para ver as versões salvas no serviço.'));
 $('service-library-more').hidden=libraryCursor===null;$('service-library-more').disabled=libraryBusy;$('service-library-refresh').disabled=libraryBusy;
}
async function loadLibrary(reset){
 const token=++libraryGeneration;libraryAbort?.abort();libraryAbort=new AbortController();libraryBusy=true;drawLibrary();$('service-library-status').textContent='Consultando catálogo do serviço…';
 const result=await readServiceLibrary({after:reset?null:libraryCursor,signal:libraryAbort.signal});
 if(token!==libraryGeneration||!$('service-library-dialog').open)return;
 libraryBusy=false;if(result.ok){libraryItems=reset?result.items:[...libraryItems,...result.items];libraryCursor=result.nextCursor;$('service-library-status').textContent=libraryItems.length+' campanha(s) carregada(s)'+(libraryCursor?' · há mais versões para consultar.':'.');}else $('service-library-status').textContent=result.message??'Consulta interrompida.';drawLibrary();
}
async function recoverLibraryItem(item){
 if(libraryBusy)return;const token=++libraryGeneration;libraryAbort?.abort();libraryAbort=new AbortController();libraryBusy=true;drawLibrary();$('service-library-status').textContent='Recuperando e preservando suas cópias…';
 const result=await recoverServiceCampaign(item,{storage:managerStorage(),validate,exists:id=>documents.has(id),signal:libraryAbort.signal,stillCurrent:()=>token===libraryGeneration&&$('service-library-dialog').open});
 if(result.document)documents.set(result.document.source.campaignId,result.document);
 if(token!==libraryGeneration||!$('service-library-dialog').open)return;
 libraryBusy=false;
 if(result.ok){closeLibrary();selectDocument(result.document);announce(result.message);return;}
 $('service-library-status').textContent=(result.message??'Recuperação interrompida.')+(result.document?' O rascunho está disponível no gerenciador, mesmo que não tenha sido salvo.':'');drawLibrary();if(result.document)refreshManager();
}
$('service-library-open').onclick=()=>{$('service-library-dialog').showModal();loadLibrary(true);};$('service-library-close').onclick=closeLibrary;$('service-library-dialog').addEventListener('cancel',()=>{libraryGeneration++;libraryAbort?.abort();libraryBusy=false;});$('service-library-refresh').onclick=()=>loadLibrary(true);$('service-library-more').onclick=()=>loadLibrary(false);
let originComparison=null,originComparisonDocument=null,originComparisonGeneration=0,originOpenedFromEditor=false;
function clearOriginComparison(){originComparison=null;$('origin-local-download').disabled=$('origin-package-download').disabled=true;$('origin-rows').replaceChildren();$('origin-context').textContent='';$('origin-local').textContent=$('origin-source').textContent=$('origin-count').textContent='';}
function closeOriginComparison(){originComparisonGeneration++;clearOriginComparison();$('origin-dialog').close();if(originOpenedFromEditor&&doc===originComparisonDocument)$('origin-return').focus();originOpenedFromEditor=false;}
async function openOriginComparison(document,{fromEditor=false}={}){originComparisonDocument=document;originOpenedFromEditor=fromEditor;$('origin-close').textContent=fromEditor?'Voltar ao editor':'Fechar comparação';$('origin-dialog').showModal();await refreshOriginComparison();}
$('origin-return').onclick=()=>openOriginComparison(doc,{fromEditor:true});
async function refreshOriginComparison(){
 const token=++originComparisonGeneration,document=originComparisonDocument;clearOriginComparison();$('origin-status').textContent='Conferindo a origem e comparando com o rascunho…';
 const result=await comparePackageOrigin(document,{...packageOptions,storage:managerStorage(),stillCurrent:()=>token===originComparisonGeneration&&$('origin-dialog').open});if(token!==originComparisonGeneration||!$('origin-dialog').open)return;
 if(!result.ok){$('origin-status').textContent=result.message??'Comparação interrompida.';return;}originComparison=result;
 $('origin-local').textContent=result.localSource.title+' · '+result.localVersion+' · ID '+result.localSource.campaignId+' · '+result.localSource.phases.length+' fase(s)';$('origin-source').textContent=result.originSource.title+' · '+result.originVersion+' · ID '+result.originSource.campaignId+' · '+result.originSource.phases.length+' fase(s)';
 $('origin-status').textContent=(result.differences.total?'As cópias têm diferenças.':'O conteúdo das cópias é igual.')+(result.localValid?'':' O rascunho tem pendências de validação.')+' O registro original não aprova esta revisão.';
 $('origin-count').textContent=result.differences.total+' diferença(s)'+(result.differences.truncated?' · mostrando as primeiras 200; baixe as cópias para ver tudo.':'')+' · comparação do rascunho em memória com a origem arquivada.';
 for(const row of result.differences.rows){const presented=presentCampaignDifference(row,result.localSource,result.originSource),tr=element('tr');for(const value of [presented.label,presented.local,presented.remote])tr.append(element('td',{},value.length>500?value.slice(0,500)+'…':value));const target=differenceEditorTarget(result.localSource,row.path),action=element('td');if(target.ok)action.append(button(target.label,()=>navigateOriginDifference(row.path),{'aria-label':target.label+': '+presented.label}));else action.append(element('span',{class:'muted'},target.message));tr.append(action);tr.dataset.differencePath=row.path;$('origin-rows').append(tr);}
 const returning=describeOriginReturn(result,originNavigation.get(document));$('origin-context').textContent=returning.message;if(returning.path){const row=[...$('origin-rows').children].find(tr=>tr.dataset.differencePath===returning.path);if(row){row.classList.add('origin-current');row.setAttribute('tabindex','-1');row.focus();}}
 if(!result.differences.total){const tr=element('tr');tr.append(element('td',{colspan:'4'},'Nenhuma diferença de conteúdo. As revisões permanecem independentes.'));$('origin-rows').append(tr);}$('origin-local-download').disabled=$('origin-package-download').disabled=false;
}
function navigateOriginDifference(path){
 const comparison=currentOriginComparison();if(!comparison)return;const target=resolvePackageDifferenceTarget(comparison,path,{document:originComparisonDocument,storage:managerStorage()});if(!target.ok){$('origin-status').textContent=target.message;return;}
 const next=originComparisonDocument,presented=presentCampaignDifference(comparison.differences.rows.find(row=>row.path===path),comparison.localSource,comparison.originSource);originNavigation.remember(next,{path,label:presented.label});closeOriginComparison();openDifferenceEditor(next,target);
}
function openDifferenceEditor(next,target){
 groupSelection.clear();hideManager();if(doc!==next){clearTest();doc=next;}doc.openMission(0);phaseId=target.kind==='base'?BASE_SELECTION:target.phaseId??(doc.source.phases.some(p=>p.id===phaseId)?phaseId:doc.source.phases[0].id);selectedId=target.componentId??null;selectedCell=target.cell??null;tool='select';render();announce(target.message);
 if(target.kind==='campaign'){$('campaign-settings').click();if(target.field)$(target.field==='title'?'metadata-title':'metadata-description').focus();}
 else if(target.kind==='sequence'){document.querySelector('.phase-panel').classList.add('expanded');$('toggle-phases').setAttribute('aria-expanded','true');$('phase-list').querySelector('button')?.focus();}
 else if(target.kind==='phase')$('properties').querySelector('input')?.focus();
 else if(target.kind==='component')$('properties').querySelector('select')?.focus();
}
function currentOriginComparison(){if(originComparison&&isPackageComparisonCurrent(originComparison,{document:originComparisonDocument,storage:managerStorage()}))return originComparison;clearOriginComparison();$('origin-status').textContent='O rascunho ou pacote salvo mudou. Atualize a comparação antes de baixar ou abrir o editor.';return null;}
$('origin-close').onclick=closeOriginComparison;$('origin-dialog').addEventListener('cancel',event=>{event.preventDefault();closeOriginComparison();});$('origin-refresh').onclick=refreshOriginComparison;
$('origin-local-download').onclick=()=>{const result=currentOriginComparison();if(result)download(result.draftText,result.localSource.campaignId+'-rascunho.json');};$('origin-package-download').onclick=()=>{const result=currentOriginComparison();if(result)download(result.packageText,result.originSource.campaignId+'-pacote.json');};
window.addEventListener('storage',()=>{if($('origin-dialog').open){originComparisonGeneration++;currentOriginComparison();}});
function shareOptions(){return {...packageOptions,storage:managerStorage(),createProof:createCompletionProof,loadProgress:loadCommunityProgress};}
async function checkAutomaticCompletion(){
 const captured=doc,runtime=testSession,snapshot=captured.serialize(),count=runtime.commandCount,token=proofGeneration;
 const prior=automaticJobs.get(runtime);if(prior?.snapshot===snapshot&&prior.count===count)return;automaticJobs.set(runtime,{snapshot,count});$('test-share').disabled=true;$('test-completion-status').textContent='Você concluiu! Conferindo sua solução…';
 const result=await prepareChallengeShare(captured,{...shareOptions(),runtime,stillCurrent:()=>captured===doc&&runtime===testSession&&token===proofGeneration});
 if(captured!==doc||runtime!==testSession||token!==proofGeneration)return;
 automaticJobs.get(runtime).result=result;
 if(result.ok){readyShares.set(captured,{snapshot,result});updateWorkflowStatus();$('test-proof').value=result.proofText;$('test-proof-status').textContent=result.message;$('test-share').disabled=false;}
 $('test-completion-status').textContent=result.message??'A edição mudou. Teste a versão atual.';if(!result.ok)$('test-share').disabled=false;updateWorkflowStatus();
}
function officialDraft(document){
 return window.minerbotStudio?.account?.master&&document.source.campaignId==='classic-master-draft';
}
async function openShare(){
 const backup=$('share-backup');
 backup.hidden=true;
 backup.onclick=null;
 v100Test?.pause(true);const captured=doc,snapshot=captured.serialize(),token=++shareGeneration;shareResult=null;$('share-publish').textContent=officialDraft(captured)?'Publicar Clássica oficial':'Publicar na comunidade';$('share-publish').hidden=$('share-author-label').hidden=$('share-publish-help').hidden=$('share-withdraw').hidden=true;$('share-publish').disabled=false;$('share-public-status').textContent='';$('share-author').value=readAuthor();$('share-campaign').textContent=captured.source.title;$('share-status').textContent='Preparando seu desafio…';$('share-download').disabled=true;$('share-download').hidden=true;$('share-copy').hidden=$('share-link-label').hidden=true;$('share-link').value='';$('share-channel').hidden=true;$('share-help').textContent='';$('share-fix').hidden=$('share-test').hidden=$('share-retry').hidden=true;showFlowDialog('share-dialog');
 const cache=readyShares.get(captured),result=cache?.snapshot===snapshot?cache.result:await prepareChallengeShare(captured,{...shareOptions(),runtime:captured===doc&&!testConfig?.missionIndex&&testConfig?.revision===captured.revision?testSession:undefined,stillCurrent:()=>token===shareGeneration&&captured===doc&&$('share-dialog').open});
 if(token!==shareGeneration||captured!==doc||!$('share-dialog').open)return;$('share-status').textContent=result.message??'A edição mudou. Abra Compartilhar novamente.';$('share-help').textContent=result.ok?'Baixe o desafio e envie o arquivo para outra pessoa. Para abrir, ela escolhe Abrir desafio no Studio.':result.state==='test'?'Jogue até o final. O Studio confere a solução e prepara o arquivo.':result.state==='fixes'?'Volte ao editor para ajustar os itens indicados.':'Sua edição foi mantida. Tente preparar o arquivo novamente.';
 if(!result.ok&&isV100(captured.source)){
  const completed=completedTestFor(captured);
  if(completed){
   backup.hidden=false;
   backup.onclick=()=>{
    const text=nativePreview(completed)?.sessionText;
    if(text)download(text,captured.source.campaignId+'-teste.json');
   };
   $('share-help').textContent='O teste concluído foi preservado. A cópia contém esta campanha e os movimentos gravados para análise.';
  }
 }
 if(result.ok){const link=await encodeChallengeLink(result.pkg.text,isV100(captured.source)?{baseURL:'https://pedrobastosbr.github.io/Minerbot-play/desafios/v100/'}:{});if(token!==shareGeneration||captured!==doc||snapshot!==doc.serialize()||!$('share-dialog').open)return;shareResult={...result,document:captured,snapshot,link:link.ok?link.url:null};if(officialDraft(captured))$('share-public-status').textContent='Classic Mission · Coming soon';else if(isV100(captured.source)){$('share-publish').hidden=$('share-author-label').hidden=$('share-publish-help').hidden=false;void ownPublications().then(list=>{if(token!==shareGeneration||captured!==doc||!$('share-dialog').open)return;const publication=list.items.find(m=>m.campaignId===captured.source.campaignId);if(publication){shareResult.publication=publication;$('share-withdraw').hidden=publication.status!=='published';$('share-public-status').textContent=publication.status==='published'?'Esta missão já está na comunidade. Publicar esta edição preserva as versões anteriores.':'Esta missão foi retirada do catálogo. Você pode publicar novamente.';}}).catch(()=>{});}readyShares.set(captured,{snapshot,result});updateWorkflowStatus();$('share-download').disabled=false;$('share-download').hidden=false;$('share-channel').hidden=false;$('share-copy').hidden=$('share-link-label').hidden=!link.ok;$('share-link').value=link.ok?link.url:'';$('share-help').textContent=link.ok?'Copie o link e envie. A outra pessoa abre para jogar, sem instalar o Studio.':link.message;$('share-channel').textContent=link.ok?'O link leva à versão testada. As próximas edições não mudam esse desafio.':'Você também pode enviar o arquivo e abri-lo pelo Studio.';$('share-download').classList.toggle('primary',!link.ok);}else{$('share-fix').hidden=result.state!=='fixes';$('share-test').hidden=result.state!=='test';$('share-retry').hidden=result.state!=='error';}
}
function closeShare({restoreFocus=true}={}){if($('test-dialog').open)v100Test?.pause(false);shareGeneration++;shareResult=null;if(!restoreFocus)dialogFocus.delete($('share-dialog'));$('share-dialog').close();}
$('share').onclick=openShare;$('share-close').onclick=closeShare;$('share-dialog').addEventListener('cancel',event=>{event.preventDefault();closeShare();});$('share-retry').onclick=()=>{closeShare({restoreFocus:false});openShare();};

$('share-publish').onclick=async()=>{
 if(officialDraft(doc))return;
 const result=shareResult;if(!result||result.document!==doc||result.snapshot!==doc.serialize()){closeShare();announce('Sua edição mudou. Compartilhe a versão atual.',true);return;}
 const author=$('share-author').value.trim();if(!author){$('share-public-status').textContent='Informe seu nome para publicar.';$('share-author').focus();return;}
 const token=shareGeneration;$('share-publish').disabled=true;$('share-public-status').textContent='Conferindo e publicando sua missão…';
 try{const mission=await publishCommunity(result.pkg,author,officialDraft(doc));if(token!==shareGeneration||shareResult!==result)return;markShared(result);result.publication=mission;$('share-withdraw').hidden=officialDraft(doc);$('share-public-status').textContent=officialDraft(doc)?'Clássica publicada no card principal.':'Publicada! Sua missão já aparece na entrada do Minerbot.';$('share-publish').textContent='Publicar esta versão novamente';}
 catch(error){if(token===shareGeneration)$('share-public-status').textContent=error.message??'Não foi possível publicar. Sua criação foi preservada.';}
 finally{if(token===shareGeneration)$('share-publish').disabled=false;}
};
$('share-withdraw').onclick=async()=>{const result=shareResult,mission=result?.publication;if(!mission)return;const token=shareGeneration;$('share-withdraw').disabled=true;try{await withdrawPublication(mission.id);if(token!==shareGeneration||shareResult!==result)return;$('share-withdraw').hidden=true;$('share-public-status').textContent='Missão retirada do catálogo. Seu rascunho e as partidas existentes foram preservados.';}catch(error){if(token===shareGeneration)$('share-public-status').textContent=error.message;}finally{$('share-withdraw').disabled=false;}};

$('share-copy').onclick=async()=>{if(!shareResult?.link||shareResult.document!==doc||shareResult.snapshot!==doc.serialize()){closeShare();announce('Sua edição mudou. Compartilhe a versão atual.',true);return;}const token=shareGeneration;try{await navigator.clipboard.writeText(shareResult.link);if(token===shareGeneration)markShared(shareResult);if(token===shareGeneration)$('share-status').textContent='Link copiado! Envie para quem você quer desafiar.';}catch{if(token===shareGeneration){$('share-link').focus();$('share-link').select();$('share-status').textContent='Selecione e copie o link abaixo para enviar.';}}};
$('share-download').onclick=()=>{if(!shareResult||shareResult.document!==doc||shareResult.snapshot!==doc.serialize()){closeShare();announce('Sua edição mudou. Compartilhe a versão atual.',true);return;}download(shareResult.pkg.text,doc.source.campaignId+'-desafio.json');};
$('share-test').onclick=()=>{closeShare({restoreFocus:false});testFullChallenge();};$('share-fix').onclick=()=>{closeShare({restoreFocus:false});closeTest();const issue=doc.validate().issues[0];if(issue)focusIssue(issue);};$('test-share').onclick=()=>openShare();
$('challenge-open').onclick=()=>{if(canAddChallenge())$('challenge-file').click();};let challengeImportGeneration=0;
$('challenge-file').onchange=async()=>{const file=$('challenge-file').files[0];if(!file)return;const token=++challengeImportGeneration;$('challenge-open').disabled=true;try{if(file.size>MAX_PACKAGE_BYTES){announce('Este arquivo é grande demais. Abra um desafio de até 6 MiB.',true);return;}const text=await file.text();if(!canAddChallenge())return;const result=await openChallengeFile(text,{...packageOptions,storage:managerStorage(),exists:id=>documents.has(id),copyId:'import-'+crypto.randomUUID(),stillCurrent:()=>token===challengeImportGeneration});if(result.document)documents.set(result.document.source.campaignId,result.document);if(token!==challengeImportGeneration)return;if(result.ok){selectDocument(result.document);announce('Desafio aberto como sua cópia. Os outros desafios foram mantidos.');}else announce(result.message??'Não foi possível abrir este desafio.',true);}catch{announce('Não foi possível abrir o arquivo. Seus desafios foram mantidos.',true);}finally{if(token===challengeImportGeneration){$('challenge-open').disabled=false;$('challenge-file').value='';}}};
const more=$('studio-more');
document.addEventListener('click',event=>{
 if(!more.contains(event.target)||event.target.closest('button'))more.open=false;
});
more.addEventListener('keydown',event=>{
 if(event.key==='Escape'){more.open=false;more.querySelector('summary').focus();}
});
$('advanced-toggle').onclick=()=>{advancedMode=!advancedMode;document.body.classList.toggle('advanced-mode',advancedMode);$('advanced-toggle').setAttribute('aria-pressed',String(advancedMode));$('advanced-toggle').textContent=advancedMode?'Fechar avançado':'Avançado';if(!advancedMode){$('manager-service-filter').value=$('manager-filter').value='all';$('manager-sort').value='title';}if(!$('manager-view').hidden)refreshManager();render();};
const packageOptions={validate,verifyProof:verifyCompletionProof,hashProof:hashProofData,canonicalJSON:canonicalProofJSON};
let packageGeneration=0,packageMode='import',packageChecked=null,packageBusy=false;
function invalidatePackage(){packageGeneration++;packageBusy=false;$('package-check').disabled=false;packageChecked=null;$('package-play').disabled=$('package-replay').disabled=$('package-import').disabled=$('package-download').disabled=true;$('package-summary').textContent='';$('package-status').textContent='Confira o pacote antes de importar.';}
function openPackage(mode){packageMode=mode;packageBusy=false;invalidatePackage();$('package-title').textContent=mode==='import'?'Importar pacote':'Pacote de campanha e registro';$('package-help').textContent=mode==='import'?'Arquivo JSON de até 6 MiB. A campanha e a conclusão original serão conferidas antes de gravar. Cópias existentes são preservadas; o novo rascunho precisa ser testado novamente.':'Arquivo original da campanha e sua conclusão conferida. Este registro não aprova as alterações do rascunho atual.';$('package-file-label').hidden=mode!=='import';$('package-check').hidden=$('package-import').hidden=mode!=='import';$('package-json').readOnly=mode!=='import';$('package-json').value='';$('package-file').value='';$('package-check').disabled=false;$('package-dialog').showModal();}
function displayPackage(result){packageChecked=result;$('package-json').value=result.text;$('package-play').disabled=$('package-replay').disabled=$('package-download').disabled=false;$('package-status').textContent='Campanha e registro original conferidos por reprodução. Publicação online bloqueada.';$('package-summary').textContent=result.source.title+' · origem '+result.source.campaignId+' · '+result.contentVersion+' · '+result.source.phases.length+' fase(s) · '+result.summary.credits+' CR · '+result.summary.tick+' unidades. O registro fica separado do novo rascunho.';
 if(packageMode==='import'){let existing=documents.has(result.source.campaignId);try{existing||=managerStorage().getItem('minerbot-studio:draft:v1:'+result.source.campaignId)!==null;}catch{}$('package-import').textContent=existing?'Importar como cópia independente':'Recuperar como novo rascunho';$('package-import').disabled=false;}}
async function exportCampaignPackage(source,version,text){openPackage('export');const token=packageGeneration;$('package-status').textContent='Preparando e conferindo pacote…';const result=await createCampaignPackage(source,version,text,{...packageOptions,stillCurrent:()=>token===packageGeneration&&$('package-dialog').open});if(token!==packageGeneration||!$('package-dialog').open)return;if(result.ok)displayPackage(result);else $('package-status').textContent=result.message??'Consulta interrompida.';}
async function showPackageOrigin(document){openPackage('export');const token=packageGeneration;$('package-status').textContent='Conferindo o pacote original salvo…';const result=await readPackageOrigin(managerStorage(),document.source.campaignId,{...packageOptions,stillCurrent:()=>token===packageGeneration&&$('package-dialog').open});if(token!==packageGeneration||!$('package-dialog').open)return;if(result.ok)displayPackage(result);else $('package-status').textContent=result.message??'Consulta interrompida.';}
$('package-open').onclick=()=>openPackage('import');$('package-close').onclick=()=>{packageGeneration++;$('package-dialog').close();};$('package-dialog').addEventListener('cancel',()=>{packageGeneration++;});$('package-json').oninput=invalidatePackage;
$('package-file').onchange=async()=>{const file=$('package-file').files[0];if(!file)return;invalidatePackage();const token=packageGeneration;if(file.size>MAX_PACKAGE_BYTES){$('package-status').textContent='O pacote excede 6 MiB.';return;}const text=await file.text();if(token!==packageGeneration||!$('package-dialog').open)return;$('package-json').value=text;};
$('package-check').onclick=async()=>{if(packageBusy)return;const text=$('package-json').value,token=++packageGeneration;packageChecked=null;$('package-play').disabled=$('package-replay').disabled=$('package-import').disabled=$('package-download').disabled=true;packageBusy=true;$('package-check').disabled=true;$('package-status').textContent='Conferindo estrutura e reproduzindo o registro…';try{const result=await readCampaignPackage(text,{...packageOptions,stillCurrent:()=>token===packageGeneration&&$('package-dialog').open&&text===$('package-json').value});if(token!==packageGeneration||!$('package-dialog').open)return;if(result.ok)displayPackage(result);else $('package-status').textContent=result.message??'Consulta interrompida.';}finally{if(token===packageGeneration){packageBusy=false;$('package-check').disabled=false;}}};
$('package-import').onclick=async()=>{if(packageBusy||!packageChecked)return;const text=packageChecked.text,token=++packageGeneration;packageBusy=true;$('package-import').disabled=$('package-check').disabled=true;$('package-status').textContent='Conferindo novamente e preservando as cópias…';try{const result=await importCampaignPackage(text,{...packageOptions,storage:managerStorage(),exists:id=>documents.has(id),copyId:'import-'+crypto.randomUUID(),stillCurrent:()=>token===packageGeneration&&$('package-dialog').open&&text===$('package-json').value});if(result.document)documents.set(result.document.source.campaignId,result.document);if(token!==packageGeneration||!$('package-dialog').open)return;if(result.ok){$('package-dialog').close();selectDocument(result.document);announce(result.message);}else {$('package-status').textContent=(result.message??'Importação interrompida.')+(result.document?' O rascunho está disponível em memória no gerenciador.':'');if(result.document)refreshManager();}}finally{if(token===packageGeneration){packageBusy=false;$('package-check').disabled=false;}}};
$('package-download').onclick=()=>{if(packageChecked)download(packageChecked.text,packageChecked.filename);};$('service-record-package').onclick=()=>{if(serviceRecordDownload)exportCampaignPackage(serviceRecordDownload.source,serviceRecordDownload.contentVersion,serviceRecordDownload.text);};
const remotePreview=createServicePreviewController({validate,createSession:createCommunitySession,commandSession:commandCommunitySession,pauseSession:pauseCommunitySession});
const packagePreview=createPackagePreviewController({...packageOptions,createSession:createCommunitySession,commandSession:commandCommunitySession,pauseSession:pauseCommunitySession});
let servicePreview=remotePreview;
let servicePreviewTarget=null,servicePreviewGeneration=0,servicePreviewHistoryAbort=null;
function clearPreviewView(){servicePreview.clear();$('service-preview-controls').hidden=true;$('service-preview-content').classList.remove('native-practice');clearNativeBoard($('service-preview-board'));$('service-preview-content').hidden=true;$('service-preview-board').replaceChildren();$('service-preview-new').disabled=true;}
function closeServicePreview(){servicePreviewGeneration++;servicePreviewHistoryAbort?.abort();clearPreviewView();$('service-preview-dialog').close();}
async function openServicePreview(id,title,selectedRevision){clearPreviewView();servicePreview=remotePreview;servicePreviewTarget={id,title};$('service-preview-version-label').hidden=$('service-preview-version').hidden=$('service-preview-refresh').hidden=false;$('service-preview-title').textContent=title;$('service-preview-dialog').showModal();await refreshPreviewHistory(selectedRevision);}
async function refreshPreviewHistory(selectedRevision=Number($('service-preview-version').value)){
 const token=++servicePreviewGeneration,target=servicePreviewTarget;servicePreviewHistoryAbort?.abort();servicePreviewHistoryAbort=new AbortController();clearPreviewView();$('service-preview-version').disabled=true;$('service-preview-message').textContent='Consultando versões…';$('service-preview-scope').textContent=target.title;
 const result=await readServiceRecordHistory(target.id,{signal:servicePreviewHistoryAbort.signal});if(token!==servicePreviewGeneration||!$('service-preview-dialog').open)return;
 if(!result.ok){$('service-preview-message').textContent=result.message??'Consulta interrompida.';return;}
 $('service-preview-version').replaceChildren();for(const row of [...result.revisions].reverse())$('service-preview-version').append(element('option',{value:String(row.revision)},'Versão '+row.revision+' · '+row.contentVersion));if(result.revisions.some(v=>v.revision===selectedRevision))$('service-preview-version').value=String(selectedRevision);$('service-preview-version').disabled=false;await loadPreviewSelection();
}
async function loadPreviewSelection(){
 if(servicePreviewTarget?.packageText)return loadPackagePreview();
 const token=++servicePreviewGeneration,target=servicePreviewTarget,revision=Number($('service-preview-version').value);clearPreviewView();$('service-preview-message').textContent='Carregando a versão escolhida…';$('service-preview-scope').textContent=target.title+' · versão '+revision+' no serviço';
 const result=await servicePreview.select(target.id,revision);if(token!==servicePreviewGeneration||!$('service-preview-dialog').open)return;
 if(!result.ok){$('service-preview-message').textContent=result.message??'Consulta interrompida.';return;}
 $('service-preview-scope').textContent=result.title+' · versão '+result.revision+' · '+result.contentVersion+(result.revision<result.latestRevision?' · versão anterior':' · versão atual');$('service-preview-content').hidden=false;$('service-preview-new').disabled=false;renderServicePreview('Partida iniciada na base. Seu rascunho continua intacto.');
}
async function openPackagePreview(){
 if(!packageChecked)return;const text=packageChecked.text,title=packageChecked.source.title;
 clearPreviewView();servicePreviewHistoryAbort?.abort();servicePreview=packagePreview;servicePreviewTarget={packageText:text,title};$('service-preview-title').textContent=title;$('service-preview-version-label').hidden=$('service-preview-version').hidden=$('service-preview-refresh').hidden=true;$('service-preview-dialog').showModal();await loadPackagePreview();
}
async function loadPackagePreview(){
 const token=++servicePreviewGeneration,text=servicePreviewTarget.packageText;clearPreviewView();$('service-preview-scope').textContent='Origem do pacote · conferência local';$('service-preview-message').textContent='Conferindo o pacote antes de jogar…';
 const result=await servicePreview.select(text);if(token!==servicePreviewGeneration||!$('service-preview-dialog').open)return;
 if(!result.ok){$('service-preview-message').textContent=result.message??'Consulta interrompida.';return;}
 $('service-preview-scope').textContent=result.title+' · origem do pacote · '+result.contentVersion;$('service-preview-content').hidden=false;$('service-preview-new').disabled=false;renderServicePreview('Prévia da origem iniciada na base. Nenhuma partida será salva.');
}
$('package-play').onclick=openPackagePreview;
function renderServicePreview(message){const current=servicePreview.current;if(!current)return;const r=current.runtime,s=r.state,level=s.floors[s.floor],native=nativePreview(r);$('service-preview-controls').hidden=Boolean(native);$('service-preview-content').classList.toggle('native-practice',Boolean(native));if(native){const board=$('service-preview-board');if(!nativeBoards.has(board)){board.replaceChildren();board.classList.add('native-runtime-board');board.parentElement.classList.add('native-board-wrap');nativeBoards.set(board,createV100Embed(board,{...native,practice:true}));}$('service-preview-message').textContent='Prévia v100 em memória. Use os controles originais do jogo.';return;}$('service-preview-message').textContent=s.completed?'Campanha concluída nesta prévia. Nenhum registro ou aprovação foi gravado.':message;$('service-preview-floor').textContent=level.studioBase?'Base':s.floor+' / '+(s.floors.length-1);$('service-preview-energy').textContent=(53-s.moves)+' / 53 LEDs';$('service-preview-credits').textContent=s.credits+' CR';$('service-preview-paid').textContent=s.paid.length;$('service-preview-tick').textContent=r.tick+' unidades';$('service-preview-pause').textContent=r.paused?'Continuar prévia':'Pausar prévia';$('service-preview-restart').disabled=r.paused||s.completed;renderRuntimeBoard($('service-preview-board'),r);}
function previewCommand(value){const result=servicePreview.command(value);renderServicePreview(result.ok?result.message:result.message??result.issues?.[0]?.message??'Comando recusado.');}
$('service-preview-close').onclick=closeServicePreview;$('service-preview-dialog').addEventListener('cancel',()=>{servicePreviewGeneration++;servicePreviewHistoryAbort?.abort();clearPreviewView();});$('service-preview-version').onchange=loadPreviewSelection;$('service-preview-new').onclick=loadPreviewSelection;$('service-preview-refresh').onclick=()=>refreshPreviewHistory();
for(const b of document.querySelectorAll('[data-preview-move]'))b.onclick=()=>{const [dx,dy]=b.dataset.previewMove.split(',').map(Number);previewCommand({type:'move',dx,dy});};$('service-preview-left').onclick=()=>previewCommand({type:'rotate',direction:-1});$('service-preview-right').onclick=()=>previewCommand({type:'rotate',direction:1});$('service-preview-wait').onclick=()=>previewCommand({type:'wait',ticks:1});$('service-preview-restart').onclick=()=>previewCommand({type:'restart'});$('service-preview-pause').onclick=()=>{const current=servicePreview.current;if(current){servicePreview.pause(!current.runtime.paused);renderServicePreview(current.runtime.paused?'Prévia pausada.':'Prévia retomada.');}};
$('service-record-play').onclick=()=>{if(serviceRecordTarget)openServicePreview(serviceRecordTarget.id,serviceRecordTarget.title,Number($('service-record-version').value));};$('conflict-play-history').onclick=()=>{if(serviceComparison?.remote)openServicePreview(doc.source.campaignId,doc.source.title,Number($('conflict-history').value));};
const remoteReplay=createServiceReplayController({previewSession:nativePreview,validate,verifyProof:verifyCompletionProof,createSession:createCommunitySession,commandSession:commandCommunitySession});
const packageReplay=createPackageReplayController({previewSession:nativePreview,...packageOptions,createSession:createCommunitySession,commandSession:commandCommunitySession});
let serviceReplay=remoteReplay,packageReplayMode=false;
let serviceReplayGeneration=0,serviceReplayTimer=null,serviceReplayPlaying=false;
function stopServiceReplay(){clearTimeout(serviceReplayTimer);serviceReplayTimer=null;serviceReplayPlaying=false;$('service-replay-play').textContent='Reproduzir';}
function closeServiceReplay(){stopServiceReplay();serviceReplayGeneration++;serviceReplay.clear();$('service-replay-content').hidden=true;$('service-replay-controls').hidden=true;clearNativeBoard($('service-replay-board'));$('service-replay-board').replaceChildren();$('service-replay-dialog').close();}
async function openServiceReplay(id,title,revision,expectedText){
 serviceReplay.clear();serviceReplay=remoteReplay;packageReplayMode=false;
 stopServiceReplay();const token=++serviceReplayGeneration;serviceReplay.clear();$('service-replay-content').hidden=true;$('service-replay-controls').hidden=true;clearNativeBoard($('service-replay-board'));$('service-replay-board').replaceChildren();$('service-replay-title').textContent=title;$('service-replay-scope').textContent='Versão '+revision+' do serviço · '+title;$('service-replay-status').textContent='Conferindo o registro antes de reproduzir…';$('service-replay-dialog').showModal();
 const result=await serviceReplay.select(id,revision,{expectedText});if(token!==serviceReplayGeneration||!$('service-replay-dialog').open)return;if(!result.ok){$('service-replay-status').textContent=result.message??'Consulta interrompida.';return;}$('service-replay-content').hidden=false;renderServiceReplay();
}
async function openPackageReplay(){
 if(!packageChecked)return;const text=packageChecked.text,title=packageChecked.source.title;
 stopServiceReplay();serviceReplay.clear();serviceReplay=packageReplay;packageReplayMode=true;const token=++serviceReplayGeneration;$('service-replay-content').hidden=true;$('service-replay-controls').hidden=true;clearNativeBoard($('service-replay-board'));$('service-replay-board').replaceChildren();$('service-replay-title').textContent=title;$('service-replay-scope').textContent='Origem do pacote · conferência local';$('service-replay-status').textContent='Conferindo o pacote antes de reproduzir…';$('service-replay-dialog').showModal();
 const result=await serviceReplay.select(text);if(token!==serviceReplayGeneration||!$('service-replay-dialog').open)return;if(!result.ok){$('service-replay-status').textContent=result.message??'Consulta interrompida.';return;}$('service-replay-content').hidden=false;renderServiceReplay();
}
$('package-replay').onclick=openPackageReplay;
function renderServiceReplay(){
 $('service-replay-controls').hidden=false;
 const view=serviceReplay.view;if(!view)return;const s=view.state,level=s.floors[s.floor],atEnd=view.position===view.total;
 $('service-replay-scope').textContent=view.title+(packageReplayMode?' · origem do pacote · ':' · versão '+view.revision+' do serviço · ')+view.contentVersion;$('service-replay-status').textContent=atEnd?'Registro reproduzido até a conclusão original. Nenhuma alteração foi gravada.':view.position===0?'Registro conferido. Reprodução posicionada na base.':view.message;
 $('service-replay-position').max=view.total;$('service-replay-position').value=view.position;$('service-replay-count').textContent=view.position+' / '+view.total+' comandos';$('service-replay-command').textContent=describeReplayCommand(view.command);$('service-replay-next-command').textContent=atEnd?'Fim do registro.':'Próximo: '+describeReplayCommand(view.nextCommand);
 $('service-replay-floor').textContent=level.studioBase?'Base':s.floor+' / '+(s.floors.length-1);$('service-replay-energy').textContent=(53-s.moves)+' / 53 LEDs';$('service-replay-credits').textContent=s.credits+' CR';$('service-replay-paid').textContent=s.paid.length;$('service-replay-tick').textContent=view.tick+' unidades';$('service-replay-restarts').textContent=view.restarts;
 $('service-replay-start').disabled=$('service-replay-back').disabled=view.position===0;$('service-replay-next').disabled=$('service-replay-end').disabled=atEnd;$('service-replay-play').disabled=atEnd;renderRuntimeBoard($('service-replay-board'),{state:s,nativePreview:view.nativePreview});
}
function replaySeek(position){stopServiceReplay();const result=serviceReplay.seek(position);if(result.ok){clearNativeBoard($('service-replay-board'));$('service-replay-board').replaceChildren();renderServiceReplay();}else $('service-replay-status').textContent=result.message;}
function replayStep(direction){stopServiceReplay();const result=serviceReplay.step(direction);if(result.ok)renderServiceReplay();else $('service-replay-status').textContent=result.message;}
function scheduleServiceReplay(){serviceReplayTimer=setTimeout(()=>{if(!serviceReplayPlaying||!$('service-replay-dialog').open)return;const result=serviceReplay.step();if(!result.ok){stopServiceReplay();$('service-replay-status').textContent=result.message;return;}renderServiceReplay();const view=serviceReplay.view;if(view.position===view.total)stopServiceReplay();else scheduleServiceReplay();},Number($('service-replay-speed').value));}
function toggleServiceReplay(){if(serviceReplayPlaying){stopServiceReplay();return;}const view=serviceReplay.view;if(!view||view.position===view.total)return;serviceReplayPlaying=true;$('service-replay-play').textContent='Pausar reprodução';scheduleServiceReplay();}
$('service-record-replay').onclick=()=>{if(serviceRecordDownload)openServiceReplay(serviceRecordDownload.campaignId,serviceRecordDownload.title,serviceRecordDownload.revision,serviceRecordDownload.text);};$('service-replay-close').onclick=closeServiceReplay;$('service-replay-dialog').addEventListener('cancel',()=>{stopServiceReplay();serviceReplayGeneration++;serviceReplay.clear();$('service-replay-content').hidden=true;$('service-replay-controls').hidden=true;clearNativeBoard($('service-replay-board'));$('service-replay-board').replaceChildren();});$('service-replay-start').onclick=()=>replaySeek(0);$('service-replay-end').onclick=()=>{const view=serviceReplay.view;if(view)replaySeek(view.total);};$('service-replay-back').onclick=()=>replayStep(-1);$('service-replay-next').onclick=()=>replayStep(1);$('service-replay-play').onclick=toggleServiceReplay;$('service-replay-position').oninput=()=>replaySeek(Number($('service-replay-position').value));$('service-replay-speed').onchange=()=>{if(serviceReplayPlaying){clearTimeout(serviceReplayTimer);scheduleServiceReplay();}};document.addEventListener('visibilitychange',()=>{if(document.hidden)stopServiceReplay();});
let serviceRecordTarget=null,serviceRecordGeneration=0,serviceRecordAbort=null,serviceRecordDownload=null;
function resetServiceRecord(){serviceRecordDownload=null;$('service-record-download').disabled=true;$('service-record-package').disabled=true;$('service-record-replay').disabled=true;$('service-record-json').value='';$('service-record-summary').hidden=true;$('service-record-hash').textContent='';}
function closeServiceRecord(){serviceRecordGeneration++;serviceRecordAbort?.abort();resetServiceRecord();$('service-record-dialog').close();}
async function openServiceRecord(id,title,selectedRevision){
 serviceRecordTarget={id,title};$('service-record-title').textContent=title;$('service-record-dialog').showModal();await refreshServiceRecordHistory(selectedRevision);
}
async function refreshServiceRecordHistory(selectedRevision=Number($('service-record-version').value)){
 const token=++serviceRecordGeneration,target=serviceRecordTarget;serviceRecordAbort?.abort();serviceRecordAbort=new AbortController();resetServiceRecord();$('service-record-version').disabled=true;$('service-record-play').disabled=true;$('service-record-status').textContent='Consultando versões no serviço…';$('service-record-scope').textContent=target.title;
 const result=await readServiceRecordHistory(target.id,{signal:serviceRecordAbort.signal});
 if(token!==serviceRecordGeneration||target!==serviceRecordTarget||!$('service-record-dialog').open)return;
 if(!result.ok){$('service-record-status').textContent=result.message??'Consulta interrompida.';return;}
 $('service-record-version').replaceChildren();for(const row of [...result.revisions].reverse())$('service-record-version').append(element('option',{value:String(row.revision)},'Versão '+row.revision+' · '+row.contentVersion));
 if(result.revisions.some(v=>v.revision===selectedRevision))$('service-record-version').value=String(selectedRevision);
 $('service-record-version').disabled=false;$('service-record-play').disabled=false;await loadServiceRecord();
}
async function loadServiceRecord(){
 const token=++serviceRecordGeneration,target=serviceRecordTarget,revision=Number($('service-record-version').value);serviceRecordAbort?.abort();serviceRecordAbort=new AbortController();resetServiceRecord();$('service-record-scope').textContent=target.title+' · versão '+revision+' no serviço';$('service-record-status').textContent='Reproduzindo e conferindo o registro desta versão…';
 const result=await readServiceRecord(target.id,revision,{validate,verifyProof:verifyCompletionProof,signal:serviceRecordAbort.signal});
 if(token!==serviceRecordGeneration||target!==serviceRecordTarget||!$('service-record-dialog').open||Number($('service-record-version').value)!==revision)return;
 if(!result.ok){$('service-record-status').textContent=result.message??'Consulta interrompida.';return;}
 serviceRecordDownload=result;$('service-record-scope').textContent=result.title+' · versão '+result.revision+' no serviço · '+result.contentVersion+(result.revision<result.latestRevision?' · versão anterior':' · versão atual');$('service-record-status').textContent='Registro desta versão reproduzido pelo serviço e conferido nesta consulta. Não aprova outra revisão.';
 $('service-record-tick').textContent=result.summary.tick+' unidades';$('service-record-restarts').textContent=result.summary.restarts;$('service-record-credits').textContent=result.summary.credits+' CR';$('service-record-deliveries').textContent=result.summary.deliveries;$('service-record-energy').textContent=result.summary.energyRemaining+' / 53 LEDs';$('service-record-summary').hidden=false;$('service-record-hash').textContent='SHA-256 do conteúdo: '+result.contentHash;$('service-record-json').value=result.text;$('service-record-download').disabled=false;$('service-record-package').disabled=false;$('service-record-replay').disabled=false;
}
$('service-record-close').onclick=closeServiceRecord;$('service-record-dialog').addEventListener('cancel',()=>{serviceRecordGeneration++;serviceRecordAbort?.abort();resetServiceRecord();});$('service-record-refresh').onclick=()=>refreshServiceRecordHistory();$('service-record-version').onchange=loadServiceRecord;$('service-record-download').onclick=()=>{if(serviceRecordDownload)download(serviceRecordDownload.text,serviceRecordDownload.filename);};
$('conflict-record-history').onclick=()=>{if(serviceComparison?.remote)openServiceRecord(doc.source.campaignId,doc.source.title,Number($('conflict-history').value));};
let serviceComparison=null,comparisonGeneration=0,comparisonAbort=null,comparisonSavedDraft=null,serviceOpenedFromEditor=false;
function openServiceComparison({fromEditor=false}={}){serviceOpenedFromEditor=fromEditor;$('conflict-dialog').showModal();refreshComparison();}
function closeServiceComparison(){comparisonGeneration++;comparisonAbort?.abort();serviceComparison=null;$('conflict-dialog').close();if(serviceOpenedFromEditor)$('service-return').focus();serviceOpenedFromEditor=false;}
$('service-return').onclick=()=>openServiceComparison({fromEditor:true});
function comparisonButtons(enabled){$('conflict-use-service').disabled=!enabled||!serviceComparison?.remote;$('conflict-keep-local').disabled=!enabled||!doc.validate().ok;}
async function refreshComparison(){
 const token=++comparisonGeneration,captured=doc;comparisonAbort?.abort();const controller=new AbortController();comparisonAbort=controller;comparisonSavedDraft=null;try{comparisonSavedDraft=managerStorage().getItem('minerbot-studio:draft:v1:'+encodeURIComponent(captured.source.campaignId));}catch{}const savedDraft=comparisonSavedDraft;serviceComparison=null;comparisonButtons(false);$('conflict-close').textContent=serviceOpenedFromEditor?'Voltar ao editor':'Voltar sem resolver';$('service-comparison-context').textContent='';$('conflict-status').textContent='Consultando versões no serviço deste computador…';$('comparison-rows').replaceChildren();$('comparison-local').textContent=captured.source.title+' · '+captured.contentVersion;$('comparison-remote').textContent='Consultando…';$('comparison-count').textContent='';$('conflict-download-remote').disabled=true;$('conflict-download-history').disabled=true;$('conflict-record-history').disabled=true;$('conflict-play-history').disabled=true;$('conflict-history').disabled=true;
 const timeout=setTimeout(()=>controller.abort(),5000);let result;try{result=await compareWithService(captured,{validate,signal:controller.signal});}finally{clearTimeout(timeout);}
 if(token!==comparisonGeneration||captured!==doc||!$('conflict-dialog').open)return;
 if(!result.ok){$('conflict-status').textContent=result.message??'Consulta interrompida ou prazo excedido. Sua edição foi mantida.';$('comparison-remote').textContent='Não foi possível comparar.';return;}
 try{if(managerStorage().getItem('minerbot-studio:draft:v1:'+encodeURIComponent(captured.source.campaignId))!==savedDraft){$('conflict-status').textContent='Outra cópia local mudou. Atualize a comparação.';return;}}catch{$('conflict-status').textContent='Armazenamento indisponível. Sua edição foi mantida.';return;}
 serviceComparison=result;$('conflict-status').textContent=result.remote?(result.differences.total?'As cópias têm diferenças. Revise antes de escolher.':'O conteúdo das cópias é igual. As revisões podem ser diferentes.'):'Esta campanha ainda não está no serviço local.';
 $('comparison-local').textContent=result.localSource.title+' · '+result.localVersion+' · '+result.localSource.phases.length+' fase(s)';
 $('comparison-remote').textContent=result.remote?result.remote.source.title+' · versão '+result.remote.revision+' · '+result.remote.contentVersion+' · '+result.remote.source.phases.length+' fase(s)':'Nenhuma versão salva.';
 $('comparison-count').textContent=result.remote?result.differences.total+' diferença(s)'+(result.differences.truncated?' · mostrando as primeiras 200; baixe os JSONs para ver tudo.':''):'O envio criará a primeira versão.';
 for(const row of result.remote?result.differences.rows:[]){const presented=presentCampaignDifference(row,result.localSource,result.remote.source),tr=element('tr');for(const value of [presented.label,presented.local,presented.remote])tr.append(element('td',{},value.length>500?value.slice(0,500)+'…':value));const target=differenceEditorTarget(result.localSource,row.path),action=element('td');if(target.ok)action.append(button(target.label,()=>navigateServiceDifference(row.path),{'aria-label':target.label+' no rascunho (comparação com serviço): '+presented.label}));else action.append(element('span',{class:'muted'},target.message));tr.append(action);tr.dataset.differencePath=row.path;$('comparison-rows').append(tr);}
 const returning=result.remote?describeOriginReturn(result,serviceNavigation.get(captured)):{path:null,message:serviceNavigation.get(captured)?'Esta campanha ainda não tem versão no serviço. Contexto do editor preservado.':''};$('service-comparison-context').textContent=returning.message;if(returning.path){const row=[...$('comparison-rows').children].find(tr=>tr.dataset.differencePath===returning.path);if(row){row.classList.add('origin-current');row.setAttribute('tabindex','-1');row.focus();}}
 if(!result.remote||!result.differences.total){const tr=element('tr');tr.append(element('td',{colspan:'4'},result.remote?'Nenhuma diferença de conteúdo.':'Primeiro envio: ainda não há outra cópia para comparar.'));$('comparison-rows').append(tr);}
 $('conflict-history').replaceChildren();for(const v of [...result.history].reverse())$('conflict-history').append(element('option',{value:String(v.revision)},'Versão '+v.revision+' · '+v.contentVersion+' · '+v.phases+' fase(s)'));
 $('conflict-download-remote').disabled=!result.remote;$('conflict-history').disabled=!result.remote;$('conflict-download-history').disabled=!result.remote;$('conflict-record-history').disabled=!result.remote;$('conflict-play-history').disabled=!result.remote;comparisonButtons(true);
}
$('service-compare').onclick=()=>openServiceComparison();
$('conflict-close').onclick=closeServiceComparison;$('conflict-dialog').addEventListener('cancel',event=>{event.preventDefault();closeServiceComparison();});
function navigateServiceDifference(path){
 const comparison=serviceComparison,target=resolveServiceDifferenceTarget(comparison,path,{document:doc,storage:managerStorage(),savedDraft:comparisonSavedDraft});if(!target.ok){comparisonButtons(false);$('comparison-rows').replaceChildren();serviceComparison=null;$('conflict-status').textContent=target.message;return;}
 const presented=presentCampaignDifference(comparison.differences.rows.find(row=>row.path===path),comparison.localSource,comparison.remote.source);serviceNavigation.remember(doc,{path,label:presented.label});closeServiceComparison();openDifferenceEditor(doc,target);
}
$('conflict-refresh').onclick=refreshComparison;
$('conflict-download-local').onclick=()=>download(JSON.stringify(serviceComparison?.localSource??doc.source,null,2),doc.source.campaignId+'-navegador.json');
$('conflict-download-remote').onclick=()=>{if(serviceComparison?.remote)download(JSON.stringify(serviceComparison.remote.source,null,2),doc.source.campaignId+'-servico-v'+serviceComparison.remote.revision+'.json');};
$('conflict-download-history').onclick=async()=>{const captured=doc,revision=Number($('conflict-history').value);$('conflict-download-history').disabled=true;try{const result=await readServiceRevision(captured.source.campaignId,revision,{validate});if(result.ok)download(JSON.stringify(result.source,null,2),captured.source.campaignId+'-servico-v'+revision+'.json');else $('conflict-status').textContent=result.message;}finally{$('conflict-download-history').disabled=!serviceComparison?.remote;}};
async function resolveComparison(choice){
 const captured=doc,token=++comparisonGeneration,comparison=serviceComparison;comparisonButtons(false);$('conflict-refresh').disabled=true;$('conflict-status').textContent='Preservando cópias e resolvendo…';
 try{const result=await resolveServiceConflict({document:captured,comparison,choice,storage:localStorage,validate,backupId:'backup-'+crypto.randomUUID(),stillCurrent:()=>captured===doc&&token===comparisonGeneration&&$('conflict-dialog').open});
 if(result.backup)documents.set(result.backup.source.campaignId,result.backup);
 if(result.localChanged&&captured===doc){clearTest();doc.openMission(0);phaseId=captured.source.phases[0].id;selectedId=null;selectedCell=null;render();}
 if(token!==comparisonGeneration||captured!==doc)return;
 serviceComparison=null;if(result.ok)$('conflict-close').textContent='Voltar ao editor';$('conflict-status').textContent=result.message??'Compare novamente antes de continuar.';announce(result.message??'Resolução interrompida.',!result.ok);
 }finally{$('conflict-refresh').disabled=false;}
}
$('conflict-use-service').onclick=()=>resolveComparison('use-service');$('conflict-keep-local').onclick=()=>resolveComparison('keep-local');
$('test-service').onclick=async()=>{
 const text=$('test-proof').value,token=proofGeneration,captured=doc;
 if(!text||testConfig?.options.mode!=='campaign'){$('test-proof-status').textContent='Conclua desde a base e gere o registro antes de enviar.';return;}
 $('test-service').disabled=true;$('test-proof-status').textContent='Conferindo no serviço deste computador…';
 try{const result=await verifyWithLocalService({source:captured.source,contentVersion:captured.contentVersion,proof:text,storage:localStorage});
 if(token!==proofGeneration||captured!==doc||text!==$('test-proof').value)return;
 $('test-proof-status').textContent=result.ok?'Conferido pelo serviço local · revisão '+result.revision+'. Publicação online bloqueada.':result.message??'Não foi possível conferir no serviço.';
 }finally{$('test-service').disabled=false;}
};
$('test-prove').onclick=async()=>{const token=++proofGeneration,captured=testSession;$('test-prove').disabled=true;try{const result=await createCompletionProof(captured);if(token!==proofGeneration||captured!==testSession)return;if(result.ok){$('test-proof').value=JSON.stringify(result.proof,null,2);$('test-proof-status').textContent='Registro gerado. SHA-256: '+result.proof.contentHash;$('test-verify').disabled=false;}else $('test-proof-status').textContent=result.issues[0].message;}catch{$('test-proof-status').textContent='Não foi possível gerar o registro.';}finally{if(captured===testSession)$('test-prove').disabled=!captured.state.completed||captured.mode!=='campaign';}};
$('test-verify').onclick=async()=>{const token=proofGeneration,text=$('test-proof').value;try{const result=await saveVerifiedRecord(managerStorage(),doc,text,verifyCompletionProof,()=>token===proofGeneration&&text===$('test-proof').value&&testConfig?.options.mode==='campaign');if(token!==proofGeneration||text!==$('test-proof').value)return;$('test-proof-status').textContent=result.ok?'Registro conferido e salvo para esta revisão. Publicação permanece bloqueada.':result.message??result.issues?.[0]?.message??'Registro não conferido.';}catch{$('test-proof-status').textContent='Não foi possível conferir o registro.';}};$('test-proof').oninput=()=>{proofGeneration++;$('test-verify').disabled=!$('test-proof').value;};$('proof-download').onclick=()=>{if($('test-proof').value)download($('test-proof').value,doc.source.campaignId+'-registro.json');};
document.addEventListener('keydown',e=>{if($('share-dialog').open||$('metadata-dialog').open)return;if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;if($('service-replay-dialog').open){if(e.key==='ArrowLeft'){e.preventDefault();replayStep(-1);}else if(e.key==='ArrowRight'){e.preventDefault();replayStep(1);}else if(e.key===' '){e.preventDefault();toggleServiceReplay();}else if(e.key==='Home'){e.preventDefault();replaySeek(0);}else if(e.key==='End'){e.preventDefault();const view=serviceReplay.view;if(view)replaySeek(view.total);}return;}if($('service-preview-dialog').open){const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(move){e.preventDefault();previewCommand({type:'move',dx:move[0],dy:move[1]});}else if(e.key.toLowerCase()==='a')previewCommand({type:'rotate',direction:-1});else if(e.key.toLowerCase()==='d')previewCommand({type:'rotate',direction:1});return;}if($('test-dialog').open){if(isV100(testConfig?.source))return;const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(move){e.preventDefault();testCommand({type:'move',dx:move[0],dy:move[1]});}else if(e.key.toLowerCase()==='a')testCommand({type:'rotate',direction:-1});else if(e.key.toLowerCase()==='d')testCommand({type:'rotate',direction:1});return;}if(document.querySelector('dialog[open]')||!$('manager-view').hidden)return;if(e.target.isContentEditable)return;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&['c','v'].includes(e.key.toLowerCase())){
  if(e.key.toLowerCase()==='c'&&window.getSelection()?.toString())return;
  e.preventDefault();
  if(!e.repeat)$(e.key.toLowerCase()==='c'?'phase-copy':'phase-paste').click();
  return;
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();applyEdit(e.shiftKey?doc.redo():doc.undo());}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();applyEdit(doc.redo());}else if(e.key==='Delete'||e.key==='Backspace'){const id=selectedId??groupSelection.values().next().value;if(id){e.preventDefault();edit({type:'remove',phaseId,componentId:id});}}else if(e.key.toLowerCase()==='v'){tool='select';render();}});

let recovered;try{recovered=readStudioDocuments(localStorage,validate,{migrate:true});}catch{recovered={documents:[],issues:['Armazenamento indisponível; edição em memória.']};}
for(const item of [...recovered.documents,...(recovered.trashedDocuments??[])])documents.set(item.source.campaignId,item);
// The editor needs a document in memory, but visiting the dashboard must not create a draft.
doc=documents.get(recovered.activeId)??[...documents.values()].find(d=>!isTrashed(d.source.campaignId))??documents.values().next().value;
if(!doc)doc=createStudioDocument(createBlankCampaign('campaign-'+crypto.randomUUID(),{v100:true}),{validate});
try{phaseId=readEditorView(localStorage,doc);}catch{phaseId=doc.source.phases[0].id;}
render();
if(recovered.issues?.length)announce(recovered.issues[0],true);

$('manager-trash').onclick=()=>{trashMode=!trashMode;refreshManager();};
$('manager-service-filter').onchange=drawManager;$('manager-service-refresh').onclick=refreshManager;
$('toggle-components').onclick=()=>{
 if($('toggle-phases').getAttribute('aria-expanded')==='true')$('close-phases').click();
 document.body.classList.toggle('components-open');render();};
$('close-components').onclick=()=>{document.body.classList.remove('components-open');render();};
$('manager-filter').onchange=drawManager;$('manager-sort').onchange=drawManager;
for(const item of document.querySelectorAll('[data-manager-state]'))item.onclick=()=>{$('manager-filter').value=item.dataset.managerState;drawManager();};
window.addEventListener('storage',event=>{if(event.key?.startsWith('minerbot-studio:')){workflowCards.delete(doc);readyShares.delete(doc);updateWorkflowStatus();if(isTrashed(doc.source.campaignId)){clearTest();showCampaigns();}else if(!$('manager-view').hidden)refreshManager();announce('Uma alteração local chegou de outra aba. Sua edição atual foi mantida.',true);}});
showCampaigns({initial:true});

// Pointer capture belongs to the stable board, never a cell replaced by render().
let pieceDrag=null,suppressDropClick=false;
const dragBoard=$('editor-board');
function dropCell(event){
 const box=dragBoard.getBoundingClientRect(),x=Math.floor((event.clientX-box.left)/box.width*6),y=Math.floor((event.clientY-box.top)/box.height*11);
 if(x<0||x>=6||y<0||y>=11)return null;
 return dragBoard.querySelector('[data-cell="'+String.fromCharCode(65+x)+(y+1)+'"]');
}
function dropPoint(cell){const c=cell?.dataset.cell;return c?{x:c.charCodeAt(0)-65,y:Number(c.slice(1))-1}:null;}
function clearPieceDrag(){const d=pieceDrag;pieceDrag=null;if(!d)return;d.ghost?.remove();document.body.classList.remove('dragging-piece');dragBoard.querySelectorAll('.drop-target,.drop-denied,.drag-origin').forEach(c=>c.classList.remove('drop-target','drop-denied','drag-origin'));if(dragBoard.hasPointerCapture(d.pointerId))dragBoard.releasePointerCapture(d.pointerId);}
dragBoard.addEventListener('pointerdown',event=>{
 const cell=event.target.closest('[data-component],[data-base-piece]');
 if(event.shiftKey||pieceDrag||event.button!==0||!event.isPrimary||!cell||!dragBoard.contains(cell))return;
 const basePiece=!baseAction&&baseCells.get(cell)?.[0];
 const drag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,cell,phaseId,document:doc,revision:doc.revision,started:false};
 if(basePiece){pieceDrag={...drag,basePiece};return;}
 const p=phase();
 if(tool==='move'||plantPlacement()||!p)return;
 const node=p.components.find(c=>c.id===cell.dataset.component);if(!node)return;tool='select';
 pieceDrag={...drag,plant:isPlant(node),componentId:node.id};
});
window.addEventListener('pointermove',event=>{
 const d=pieceDrag;if(!d||event.pointerId!==d.pointerId)return;
 if(!d.started&&Math.hypot(event.clientX-d.startX,event.clientY-d.startY)<6)return;
 if(!d.started){
  groupSelection.clear();d.started=true;dragBoard.setPointerCapture(event.pointerId);if(!d.basePiece){selectedId=d.componentId;selectedCell=dropPoint(d.cell);}
  const box=d.cell.getBoundingClientRect();d.offsetX=d.startX-box.x;d.offsetY=d.startY-box.y;d.ghost=d.cell.cloneNode(true);d.ghost.className='drag-preview'+(d.cell.classList.contains('placed-tool')?' placed-tool':'');d.ghost.setAttribute('aria-hidden','true');d.ghost.removeAttribute('data-cell');d.ghost.removeAttribute('data-component');d.ghost.style.width=box.width+'px';d.ghost.style.height=box.height+'px';
  if(d.plant)d.ghost.append(d.cell.nextElementSibling.firstElementChild.cloneNode(true));
  const originals=d.cell.querySelectorAll('canvas');d.ghost.querySelectorAll('canvas').forEach((canvas,i)=>{canvas.width=originals[i].width;canvas.height=originals[i].height;canvas.getContext('2d').drawImage(originals[i],0,0);});
  if(d.basePiece)d.ghost.querySelectorAll('[data-covered]').forEach(node=>node.remove());
  document.body.append(d.ghost);d.cell.classList.add('drag-origin');document.body.classList.add('dragging-piece');
 }
 event.preventDefault();d.ghost.style.left=(event.clientX-d.offsetX)+'px';d.ghost.style.top=(event.clientY-d.offsetY)+'px';d.ghost.classList.toggle('duplicate',!d.basePiece&&event.altKey);
 dragBoard.querySelectorAll('.drop-target,.drop-denied').forEach(c=>c.classList.remove('drop-target','drop-denied'));const cell=dropCell(event);if(cell&&!d.plant){
  const denied=d.basePiece?!baseDropAllowed(d.basePiece,cell):cell.dataset.component&&(event.altKey||cell.dataset.component!==d.componentId);
  cell.classList.add(denied?'drop-denied':'drop-target');
 }
},{passive:false});
window.addEventListener('pointerup',event=>{
 const d=pieceDrag;if(!d||event.pointerId!==d.pointerId)return;
 if(!d.started){clearPieceDrag();return;}
 const box=dragBoard.getBoundingClientRect();
 const inside=event.clientX>=box.left&&event.clientX<box.right&&event.clientY>=box.top&&event.clientY<box.bottom;
 const target=d.plant&&inside
  ?plantPoint(event.clientX-d.offsetX+d.cell.offsetWidth/2,event.clientY-d.offsetY+d.cell.offsetHeight/2)
  :d.plant?null:dropPoint(dropCell(event));
 clearPieceDrag();
 event.preventDefault();suppressDropClick=true;setTimeout(()=>{suppressDropClick=false;},0);
 if(doc!==d.document||doc.revision!==d.revision||phaseId!==d.phaseId){announce('A edição mudou durante o arraste. Tente novamente.',true);return;}
 if(!target){announce(d.plant?'Arraste para dentro do tabuleiro.':'Arraste para uma célula livre da grade.',true);render();return;}
 if(d.basePiece){
  if(!samePosition(d.basePiece.at,target))changeBase(d.basePiece,target);
  return;
 }
 const result=doc.execute({type:event.altKey?'duplicate-component':'move',phaseId,componentId:d.componentId,...target});
 if(result.ok){selectedId=result.componentId??d.componentId;selectedCell=d.plant?null:target;tool='select';}applyEdit(result);
});
dragBoard.addEventListener('click',event=>{if(suppressDropClick){event.preventDefault();event.stopImmediatePropagation();suppressDropClick=false;}},true);
window.addEventListener('pointercancel',event=>{if(event.pointerId===pieceDrag?.pointerId)clearPieceDrag();});
window.addEventListener('blur',clearPieceDrag);
window.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(pieceDrag){clearPieceDrag();event.preventDefault();return;}
 if(event.defaultPrevented||document.querySelector('dialog[open]')||!$('manager-view').hidden)return;
 if(placementChoice(tool)||browsingGroup()){
  tool='select';
  render();
  $('phase-title').focus({preventScroll:true});
  event.preventDefault();
 }
});
