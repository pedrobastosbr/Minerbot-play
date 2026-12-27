// Default entitlement. Only the server can authorize additional slots.
export const editableLimit=10;
export const capacityMessage=`Limite de ${editableLimit} desafios editáveis. Baixe uma campanha e mova-a para a lixeira para liberar uma vaga.`;
const prefix='minerbot-studio:draft:v1:';
export function activeDrafts(storage){
 const active=new Set();
 const size=storage.length;
 for(let i=0;i<size;i++){
  const key=storage.key(i);
  if(!key?.startsWith(prefix))continue;
  const id=key.slice(prefix.length);
  if(storage.classicDraftSlot&&id==='classic-master-draft')continue;
  if(storage.getItem('minerbot-studio:trash:v1:'+id)!=='trashed')active.add(id);
 }
 return active;
}

export function hasDraftSlot(storage,id){
 return (storage.classicDraftSlot&&id==='classic-master-draft') || activeDrafts(storage).size<editableLimit;
}
