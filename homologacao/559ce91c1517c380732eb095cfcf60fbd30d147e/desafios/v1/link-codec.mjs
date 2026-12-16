export const PUBLIC_CHALLENGE_URL='https://pedrobastosbr.github.io/Minerbot-play/desafios/v1/';
export const MAX_LINK_LENGTH=16000;
export const MAX_LINK_DATA_BYTES=6*1024*1024;
const fail=message=>({ok:false,message});
async function collect(stream,limit){const reader=stream.getReader(),chunks=[];let size=0;try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>limit){await reader.cancel();throw Error('limit');}chunks.push(part.value);}}finally{reader.releaseLock();}const result=new Uint8Array(size);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return result;}
export async function encodeChallengeLink(text,{baseURL=PUBLIC_CHALLENGE_URL}={}){
 try{
  const base=new URL(baseURL);if(base.search||base.hash||!(base.protocol==='https:'||(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname))))return fail('Endereço de compartilhamento incompatível.');
  if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_LINK_DATA_BYTES)return fail('Desafio grande demais para um link. Compartilhe o arquivo.');
  if(typeof CompressionStream==='undefined')return fail('Este navegador pode compartilhar o desafio por arquivo.');
  const data=await collect(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate')),MAX_LINK_LENGTH);
  let binary='';for(const byte of data)binary+=String.fromCharCode(byte);
  const encoded=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const url=base.href+'#v1.'+encoded;
  return url.length<=MAX_LINK_LENGTH?{ok:true,url}:fail('Desafio grande demais para um link. Compartilhe o arquivo.');
 }catch{return fail('Não foi possível preparar o link. Você pode compartilhar o arquivo.');}
}
export async function decodeChallengeLink(hash){
 try{
  if(typeof hash!=='string'||hash.length>MAX_LINK_LENGTH||!/^#v1\.[A-Za-z0-9_-]+$/.test(hash))return fail('Este link de desafio está incompleto ou é incompatível.');
  if(typeof DecompressionStream==='undefined')return fail('Abra o link em um navegador atualizado para jogar.');
  const encoded=hash.slice(4).replace(/-/g,'+').replace(/_/g,'/'),binary=atob(encoded+'='.repeat((4-encoded.length%4)%4));
  const compressed=Uint8Array.from(binary,c=>c.charCodeAt(0)),data=await collect(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate')),MAX_LINK_DATA_BYTES);
  return {ok:true,text:new TextDecoder('utf-8',{fatal:true}).decode(data)};
 }catch{return fail('Não foi possível abrir este link. Peça uma nova cópia a quem enviou.');}
}
