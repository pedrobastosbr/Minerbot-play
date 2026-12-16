const buttons=document.querySelectorAll('[data-refresh-app]');
for(const button of buttons){
 button.addEventListener('click',()=>{
  if(navigator.onLine===false){
   window.alert('Conecte-se à internet para atualizar o app.');
   return;
  }
  const url=new URL(window.location.href);
  url.searchParams.set('_refresh',Date.now().toString(36));
  window.location.replace(url.href);
 });
}
