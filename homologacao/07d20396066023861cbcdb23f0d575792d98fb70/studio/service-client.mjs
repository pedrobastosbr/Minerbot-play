// Independent of DOM and runtime handles. The browser retains its acknowledged
// server revision; it never silently adopts somebody else's newer content.
export async function verifyWithLocalService({source,contentVersion,proof,storage,fetcher=fetch}){
  const id=source.campaignId,key='minerbot-studio:service:v1:'+id;
  const snapshot=JSON.parse(JSON.stringify(source));
  let expectedRevision=0;
  try{const saved=JSON.parse(storage.getItem(key)??'null');if(saved&&Number.isSafeInteger(saved.revision)&&saved.revision>0)expectedRevision=saved.revision;}catch{}
  const route='/__studio-api/v1/campaigns/'+encodeURIComponent(id);
  const send=async(url,body)=>{
    const response=await fetcher(url,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json','x-minerbot-studio':'local-v1'},body:JSON.stringify(body)});
    const data=await response.json();return {ok:response.ok,...data};
  };
  try{
    let saved=await send(route,{source:snapshot,contentVersion,expectedRevision});
    // Recover a lost save response only if the exact content already exists.
    if(!saved.ok&&saved.code==='REVISION_CONFLICT'){
      const head=await send(route);
      if(head.ok&&head.contentVersion===contentVersion&&JSON.stringify(head.source)===JSON.stringify(snapshot))saved=head;
    }
    if(!saved.ok)return saved;
    try{storage.setItem(key,JSON.stringify({revision:saved.revision}));}catch{return {ok:false,message:'Versão salva no serviço, mas vínculo local indisponível. Exporte uma cópia antes de continuar.'};}
    return await send(route+'/verify',{revision:saved.revision,proof});
  }catch{return {ok:false,message:'Serviço local indisponível. Seu rascunho e registro continuam neste navegador.'};}
}
