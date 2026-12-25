const singleton = new Set(['minerbot-classic-v2','minerbot-operation-v1','minerbot-muted','minerbot-community:author:v1',
  'minerbot-community:played:v1','minerbot-studio:active:v1']);
const studio = /^minerbot-studio:(draft|trash|view|card|package-origin|proof):v1:([a-z][a-z0-9-]{0,63})(:([^:]+))?$/;
const archive = /^minerbot-studio:package:v1:[a-f0-9]{64}$/;
const session = /^minerbot-community:(v1|v100):([^:]+):/;
const timer = 'minerbot-mission-time:';


export function identify(key) {
  if (singleton.has(key)) return {group:key};
  if (archive.test(key)) return {group:key,type:'archive'};
  const draft = studio.exec(key);
  if (draft && (draft[1] === 'proof') === Boolean(draft[3])) return {group:'campaign:'+draft[2],type:draft[1],id:draft[2]};
  const saved = session.exec(key);
  if (saved) return {group:'campaign:'+saved[2],type:saved[1]};
  if (key.startsWith(timer)) {
    const tuple = JSON.parse(key.slice(timer.length));
    if (!Array.isArray(tuple) || tuple.length !== 3 || !tuple.every(x=>typeof x==='string')) throw Error('Relógio inválido');
    return {group:'campaign:'+encodeURIComponent(tuple[0]),type:'timer'};
  }
  return null;
}

// Use the account adapter on the destination, never raw window.localStorage.
export function inventory(storage) {
  const entries=[];
  for(let i=0;i<storage.length;i++) {
    const key=storage.key(i);
    if(typeof key!=='string') throw Error('Inventário instável.');
    if(!identify(key)) continue;
    const value=storage.getItem(key);
    if(value===null) throw Error('Inventário instável.');
    entries.push([key,value]);
  }
  return entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
}
