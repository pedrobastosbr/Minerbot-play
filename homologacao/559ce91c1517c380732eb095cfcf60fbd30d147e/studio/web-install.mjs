const button=document.getElementById('install-studio');
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let promptEvent=null;
button.hidden=installed();
addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;button.hidden=installed();});
addEventListener('appinstalled',()=>{promptEvent=null;button.hidden=true;});
button.addEventListener('click',async()=>{
 if(promptEvent){const event=promptEvent;promptEvent=null;await event.prompt();const result=await event.userChoice;if(result.outcome==='accepted')button.hidden=true;return;}
 const dialog=document.createElement('dialog'),heading=document.createElement('h2'),text=document.createElement('p'),close=document.createElement('button');
 heading.textContent='Instalar o Studio';text.textContent='No iPhone, abra Compartilhar no navegador e escolha Adicionar à Tela de Início. No Android, abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial. Você também pode usar o editor diretamente pelo navegador.';close.textContent='Entendi';dialog.setAttribute('aria-label','Instalar o Studio');dialog.style.cssText='max-width:440px;width:90vw;padding:24px';text.style.cssText='line-height:1.6;margin:16px 0';close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.append(heading,text,close);document.body.append(dialog);dialog.showModal();close.focus();
});
