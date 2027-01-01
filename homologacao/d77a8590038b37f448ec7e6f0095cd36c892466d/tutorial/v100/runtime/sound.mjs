import {storage as localStorage} from './../../../preview-storage.mjs';
// Each tone is [start Hz, end Hz, duration, volume, waveform, delay].
const cues = {
  powerDown: [[660,440,.17,.040,'square',0],[440,220,.23,.036,'square',.19],[220,55,.65,.040,'triangle',.44],[80,30,.55,.025,'sawtooth',.68]],
  move: [[128, 76, .085, .023, 'triangle', 0], [176, 91, .048, .012, 'triangle', .034]],
  magneticLatch: [[294,165,.09,.034,'triangle',0],[440,660,.09,.026,'sine',.02],[660,660,.085,.017,'sine',.095]],
  pickup: [[110,196,.28,.030,'triangle',0],[330,440,.18,.023,'sine',.24],[660,660,.08,.017,'sine',.48]],
  cargoOpen: [[220,108,.17,.027,'triangle',0],[440,330,.09,.020,'sine',.10]],
  cargoDrop: [[136,59,.25,.032,'triangle',0],[196,98,.095,.023,'triangle',.11]],
  cargoClose: [[155,72,.10,.036,'triangle',0],[660,440,.085,.020,'sine',.009]],
  chargeFull: [[330,330,.095,.025,'sine',0],[440,440,.095,.023,'sine',.08],[660,660,.24,.026,'sine',.16]],
  salvage: [[110,137,.18,.026,'triangle',0],[220,330,.20,.018,'sine',.12]],
  uiMove: [[330,330,.043,.012,'sine',0]],
  uiOpen: [[220,220,.08,.018,'triangle',0],[330,440,.12,.019,'sine',.06]],
  uiBack: [[440,294,.085,.019,'sine',0]],
  equip: [[196,147,.08,.025,'triangle',0],[660,440,.074,.019,'sine',.024]],
  repair: [[220,330,.13,.027,'triangle',0],[440,440,.08,.023,'sine',.1],[660,660,.14,.019,'sine',.19]],
  light: [[220,330,.16,.025,'triangle',0],[440,660,.22,.022,'sine',.07]],
  magnet: [[98,147,.22,.032,'triangle',0],[294,440,.15,.014,'sine',.045]],
  drill: [[98,147,.23,.036,'triangle',0],[220,110,.16,.021,'triangle',.11]],
  powerOn: [[98,147,.24,.029,'triangle',0],[220,330,.12,.023,'sine',.10],[440,440,.16,.022,'sine',.21]],
  metalContact: [[370,150,.05,.04,'triangle',0],[920,620,.075,.03,'sine',.012]],
  pushDenied: [[154,103,.08,.045,'square',0],[110,73,.11,.035,'triangle',.09]],
  bump: [[105, 45, .095, .055, 'triangle', 0]],
  push: [[114, 57, .11, .045, 'triangle', 0], [280, 160, .052, .022, 'triangle', .035]],
  connect: [[165, 78, .08, .045, 'triangle', 0], [530, 390, .07, .032, 'sine', .055]],
  turn: [[360, 210, .055, .031, 'triangle', 0], [230, 120, .055, .027, 'triangle', .058]],
  inspect: [[470, 375, .055, .023, 'sine', 0]],
  surge: [[153, 91, .15, .032, 'sawtooth', 0], [420, 157, .08, .024, 'triangle', .045]],
  cargo: [[165, 72, .13, .034, 'triangle', 0], [98, 147, .28, .019, 'triangle', .09]],
  mineDoor: [[110, 52, .46, .05, 'triangle', 0], [226, 168, .28, .027, 'sine', .38], [336, 452, .47, .031, 'sine', .67]],
  dockOn: [[96,72,.075,.028,'triangle',0],[162,116,.07,.027,'triangle',.17],[245,380,.36,.025,'sine',.39],[520,600,.25,.026,'sine',1.08]],
  liftStart: [[112, 58, .19, .049, 'triangle', 0], [182, 131, .36, .025, 'sine', .1]],
  liftHatch: [
    [380, 160, .1, .044, 'triangle', 0],
    [89, 61, 1.0, .021, 'sawtooth', .05],
    [293, 213, .36, .019, 'triangle', .24],
    [240, 72, .15, .032, 'triangle', .91],
  ],
  liftReady: [[480, 480, .11, .033, 'sine', 0], [640, 640, .19, .030, 'sine', .09]],
  portalReady: [[330,660,.45,.024,'sine',0],[495,990,.65,.018,'sine',.12]],
  teleportOut: [[180,950,1.25,.032,'sine',.18],[270,1425,1.1,.020,'triangle',.28],[720,1440,.55,.016,'sine',.80]],
  teleportIn: [[1200,300,1.15,.028,'sine',0],[1800,450,1.05,.017,'triangle',.08],[520,780,.28,.023,'sine',1.02]],
  travel: [[145, 46, .38, .046, 'triangle', 0]],
};

// Filtered short bursts give steel and stone a shared tactile layer.
const textures = {
  move:[580,.075,.021], turn:[930,.105,.031], push:[420,.11,.037],
  bump:[320,.055,.028], metalContact:[1700,.048,.034], magneticLatch:[1180,.065,.025],
  pickup:[1100,.31,.033], cargo:[490,.18,.024], cargoDrop:[740,.31,.060],
  cargoClose:[1450,.065,.038], equip:[1420,.055,.027], drill:[860,.26,.055],
};

let context, output, noise, motor, charger, reserveAlarm;
let lastChargeTick = -Infinity;
let muted = false;
try { muted = localStorage.getItem('minerbot-muted') === 'true'; } catch { /* Audio works without storage. */ }

function createVoice(type,frequency){
  const oscillator=context.createOscillator();
  const envelope=context.createGain();
  oscillator.type=type;
  oscillator.frequency.value=frequency;
  envelope.gain.value=0;
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start();
  return {oscillator,envelope};
}

function openAudio(){
  if(context&&context.state!=='closed')return context;
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)return null;
  try{if(globalThis.navigator?.audioSession)navigator.audioSession.type='playback';}catch{}
  context=new Audio();
  output=context.createGain();
  output.gain.value=muted?0:.78;
  output.connect(context.destination);
  motor=createVoice('triangle',54);
  charger=createVoice('triangle',64);
  reserveAlarm=createVoice('square',780);
  return context;
}

export function unlockSound(){
  if(muted||globalThis.document?.hidden)return;
  try{
    const audio=openAudio();
    if(audio&&audio.state!=='running')void audio.resume().catch(()=>{});
  }catch{ /* Audio availability does not affect play. */ }
}

export function releaseSound(){
  const audio=context;
  context=output=noise=motor=charger=reserveAlarm=undefined;
  lastChargeTick=-Infinity;
  try{if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});}catch{}
  try{if(globalThis.navigator?.audioSession)navigator.audioSession.type='auto';}catch{}
}

export function soundMuted(){return muted;}

export function toggleSound(){
  muted=!muted;
  if(output)output.gain.setTargetAtTime(muted?0:.78,context.currentTime,.018);
  try { localStorage.setItem('minerbot-muted', String(muted)); } catch { /* Keep the setting for this page. */ }
  if(muted)releaseSound();
  else{unlockSound();playSound('uiOpen');}
}

function scheduleTones(tones,time){
  for(const [from,to,duration,volume,type,delay] of tones){
    const start=time+delay;
    const tone=context.createOscillator();
    const envelope=context.createGain();
    tone.type=type;
    tone.frequency.setValueAtTime(from,start);
    tone.frequency.exponentialRampToValueAtTime(to,start+duration);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+.009);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    tone.connect(envelope);
    envelope.connect(output);
    tone.start(start);
    tone.stop(start+duration);
  }
}

function scheduleTexture([frequency,duration,volume],time){
  if(!noise){
    noise=context.createBuffer(1,Math.ceil(context.sampleRate*.36),context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const source=context.createBufferSource();
  const filter=context.createBiquadFilter();
  const envelope=context.createGain();
  source.buffer=noise;
  filter.type='bandpass';
  filter.frequency.value=frequency;
  filter.Q.value=.8;
  envelope.gain.setValueAtTime(.0001,time);
  envelope.gain.exponentialRampToValueAtTime(volume,time+.01);
  envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
  source.connect(filter);filter.connect(envelope);envelope.connect(output);
  source.start(time,Math.random()*(noise.duration-duration),duration);
}

export function playSound(cue){
  if(muted||globalThis.document?.hidden||(!cues[cue]&&!textures[cue]))return;
  if(context?.state!=='running')return;
  try{
    const time=context.currentTime;
    if(cues[cue])scheduleTones(cues[cue],time);
    if(textures[cue])scheduleTexture(textures[cue],time);
  }catch{ /* A failed sound should never interrupt play. */ }
}

function tuneVoice(voice,frequency,volume,smoothing=.07){
  if(voice.frequency===frequency&&voice.volume===volume)return;
  voice.frequency=frequency;voice.volume=volume;
  const time=context.currentTime;
  voice.oscillator.frequency.setTargetAtTime(frequency,time,.045);
  voice.envelope.gain.setTargetAtTime(volume,time,smoothing);
}

export function reserveAlertPulse(elapsed){
  const phase=Math.max(0,elapsed)%1350;
  const local=phase<150?phase:phase-150;
  const length=phase<150?78:100;
  return Math.max(0,Math.min(1,local/14,(length-local)/20));
}

export function updateSoundscape({powered=false,moving=false,charge=null,reservePulse=null}={}){
  if(!context||!motor||context.state!=='running')return;
  const chargeProgress=charge===null?null:Math.round(charge*32)/32;
  tuneVoice(motor,moving?79:54,powered?(moving ? .014 : .006):0);
  tuneVoice(charger,chargeProgress===null?64:64+chargeProgress*145,chargeProgress===null?0:.024);
  const pulse=muted?0:reservePulse??0;
  tuneVoice(reserveAlarm,780,pulse*.010,.008);
}

export function playChargeTick(progress){
  if(muted||context?.state!=='running'||globalThis.document?.hidden)return;
  const time=context.currentTime;
  if(time-lastChargeTick<.072)return;
  lastChargeTick=time;
  const note=220*Math.pow(2,Math.round(progress*12)/12);
  scheduleTones([[note,note*1.5,.075,.022,'sine',0]],time);
}
