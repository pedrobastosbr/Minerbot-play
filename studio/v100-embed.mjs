export function createV100Embed(container,{source,contentVersion,mode='campaign',preview=false,practice=false,isolatedPortal,startFloor,slateFloor,sessionText,onProgress=()=>{},onFinishAction=()=>{},onTestBack=()=>{}}){
 const nonce=crypto.randomUUID(),frame=document.createElement('iframe');frame.title=preview?'Base oficial da versão 100':'Minerbot versão 100 — teste jogável';frame.src=(document.documentElement.dataset.studioWeb==='true'?'./play/':'/__studio-v100/')+'#'+nonce;frame.className='v100-game-frame';frame.style.cssText='width:100%;height:100%;border:0;display:block';if(preview){frame.style.pointerEvents='none';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');}let disposed=false;
 // An iframe may report zero safe-area insets even when it extends under the notch.
 frame.style.setProperty('--host-top','env(safe-area-inset-top, 0px)');
 frame.style.setProperty('--host-bottom','env(safe-area-inset-bottom, 0px)');
 function syncSafeArea(){
   const root=frame.contentDocument?.documentElement;
   if(!root)return;
   const style=getComputedStyle(frame),bounds=frame.getBoundingClientRect();
   const top=parseFloat(style.getPropertyValue('--host-top'))||0;
   const bottom=parseFloat(style.getPropertyValue('--host-bottom'))||0;
   root.style.setProperty('--embed-safe-top',Math.max(0,top-bounds.top)+'px');
   root.style.setProperty('--embed-safe-bottom',Math.max(0,bounds.bottom-innerHeight+bottom)+'px');
 }
 const observer=new ResizeObserver(syncSafeArea);
 if(!preview){
   observer.observe(frame);
   frame.addEventListener('load',syncSafeArea);
   window.addEventListener('resize',syncSafeArea);
 }
 const send=data=>frame.contentWindow?.postMessage({...data,nonce},location.origin);
 const listener=event=>{if(disposed||event.source!==frame.contentWindow||event.origin!==location.origin||event.data?.nonce!==nonce)return;if(event.data.kind==='minerbot-v100-ready'){send({kind:'minerbot-v100-load',source:structuredClone(source),contentVersion,mode,preview,practice,isolatedPortal,startFloor,slateFloor,sessionText});if(!preview)frame.focus();}else if(event.data.kind==='minerbot-v100-progress')onProgress(event.data);
 else if(event.data.kind==='minerbot-v100-test-back'&&!preview&&!practice)onTestBack();
 else if(event.data.kind==='minerbot-v100-finish-action'&&!preview&&!practice)onFinishAction();
 };
 window.addEventListener('message',listener);container.append(frame);
 return {frame,pause:paused=>send({kind:'minerbot-v100-pause',paused}),restart:()=>send({kind:'minerbot-v100-restart'}),dispose(){disposed=true;observer.disconnect();window.removeEventListener('resize',syncSafeArea);window.removeEventListener('message',listener);frame.remove();}};
}
