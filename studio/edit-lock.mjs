// Acquire before loading drafts. A waiting page never runs the editor or its
// initial autosave. Reload on handoff to read the latest confirmed revision.
export async function lockStudio({scope=location.pathname.replace(/index\.html$/,''),remote,flush,clean}={}) {
  const holder=crypto.randomUUID();
  const dialog=document.createElement('dialog');
  dialog.className='studio-lock';
  dialog.innerHTML='<div class="eyebrow">MINERBOT STUDIO</div><h2></h2><p></p><button class="primary">Tentar novamente</button>';
  dialog.oncancel=e=>e.preventDefault();
  dialog.querySelector('button').onclick=()=>location.reload();
  document.body.append(dialog);
  function show(title,message,retry=true) {
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=message;
    dialog.querySelector('button').hidden=!retry;
    if(!dialog.open) dialog.showModal();
  }
  const wait=()=>new Promise(()=>{});
  const back=document.querySelector('#back-to-missions')?.cloneNode(true);
  if(back) {
    back.removeAttribute('id');
    dialog.append(back);
  }
  const busy='Na tela em uso, clique em “Salvar e liberar”. Depois, tente novamente aqui. Se a tela fechou, aguarde até dois minutos.';
  let unlock,timer,deadline=Infinity,closed=false,renewing=false;
  if(navigator.locks) {
    const acquired=await new Promise((resolve,reject)=>{
      navigator.locks.request('minerbot-studio:'+scope,{ifAvailable:true},lock=>{
        if(!lock) return resolve(false);
        return new Promise(done=>{unlock=done;resolve(true);});
      }).catch(reject);
    });
    if(!acquired) {
      show('Studio em uso em outra aba',busy);
      return wait();
    }
  } else if(!remote) {
    show('Não foi possível proteger a edição','Abra o Studio em um navegador atualizado com suporte a Web Locks.');
    return wait();
  }
  const backup=document.createElement('button');
  backup.textContent='Baixar cópia da edição';
  backup.hidden=true;
  dialog.append(' ',backup);
  function freeze(message) {
    if(closed) return;
    unlock?.();
    backup.hidden=!backup.onclick;
    closed=true;
    clearInterval(timer);
    show('Edição pausada',message);
  }
  const lost='A conexão com a sessão expirou. Confira a cópia local ao reabrir. Alterações pendentes podem ainda não estar na conta.';
  function guard() {
    if(!closed && Date.now()>=deadline) freeze(lost);
    if(closed) throw Error('Edição pausada.');
  }
  async function renew(action) {
    if(closed||renewing) return;
    renewing=true;
    const start=Date.now();
    try {
      await remote(action,holder);
      if(!closed) deadline=start+110000;
    } catch(error) {
      if(action==='acquire') {
        unlock?.();
        closed=true;
        if(error.status===423) show('Studio em uso em outra tela',busy);
        else show('Não foi possível iniciar a edição','Confira a conexão e tente novamente. Nenhum rascunho foi alterado.');
      } else if([401,403,409,423].includes(error.status)||Date.now()>=deadline) freeze(lost);
    } finally {renewing=false;}
  }
  if(remote) {
    show('Conferindo a edição','Verificando se o Studio está livre…',false);
    await renew('acquire');
    if(closed) return wait();
    timer=setInterval(()=>void renew('renew'),30000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) void renew('renew');});
    // Also pause before user input when waking from a suspended browser.
    for(const type of ['pointerdown','keydown','beforeinput']) addEventListener(type,event=>{
      if(!closed&&Date.now()>=deadline) {
        event.preventDefault();
        event.stopImmediatePropagation();
        freeze(lost);
      }
    },true);
    dialog.close();
  }
  function finish() {
    closed=true;
    clearInterval(timer);
    unlock?.();
  }
  addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
  return {holder,guard,freeze,activate(download) {
    backup.onclick=download;
    const button=document.createElement('button');
    button.id='release-studio';
    button.textContent='Salvar e liberar';
    document.querySelector('.topbar nav').prepend(button);
    const saved=()=>document.querySelector('#save-status').dataset.state!=='error';
    button.onclick=async()=>{
      if(closed) return;
      show('Salvando antes de liberar','Aguarde a confirmação do salvamento.',false);
      try {
        guard();
        if(!saved() || (flush && (!await flush()||!clean()))) throw Error();
        guard();
        if(remote) {
          try { await remote('release',holder); }
          catch {
            freeze('O salvamento foi confirmado, mas a liberação ficou sem resposta. Confira a conexão e tente novamente em até dois minutos.');
            return;
          }
        }
        finish();
        show('Edição liberada','Você já pode continuar na outra tela.');
        dialog.querySelector('button').textContent='Editar aqui novamente';
      } catch {
        if(closed) return;
        dialog.close();
        button.textContent='Falha ao salvar · tentar liberar';
        alert('Não foi possível confirmar o salvamento e a liberação. Mantenha esta aba aberta e confira o aviso de salvamento.');
      }
    };
    addEventListener('beforeunload',event=>{
      if(!closed&&(!saved()||(clean&&!clean()))) {
        event.preventDefault();
        event.returnValue=true;
      }
    });
    addEventListener('pagehide',()=>{
      if(!closed&&remote&&saved()&&clean()) void remote('release',holder).catch(()=>{});
      finish();
    });
  }};
}
