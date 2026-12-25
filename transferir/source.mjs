import {inventory} from './transfer-keys.mjs';
const destination=location.origin==='http://localhost:4184'?'http://127.0.0.1:4183':'https://minerbot.pedrobastos.com.br';
const form=document.querySelector('form'),field=form.querySelector('input');
const button=form.querySelector('button'),output=document.querySelector('output');
const summary=document.querySelector('#summary');
let checked;
function capture() {
  const entries=inventory(window.localStorage);
  const drafts=entries.filter(([k])=>k.startsWith('minerbot-studio:draft:')).length;
  const classic=entries.some(([k])=>k==='minerbot-operation-v1'||k==='minerbot-classic-v2');
  summary.textContent=entries.length?
    'Neste navegador · '+(classic?'Clássica salva':'Sem clássica')+' · Rascunhos: '+drafts+' · Total de registros: '+entries.length:
    'Nenhum progresso encontrado. Abra esta página no navegador em que jogou.';
  button.disabled=!entries.length;
  return entries;
}
function reset() {
  checked=null;
  button.textContent='Conferir destino';
  output.textContent='';
}
field.oninput=reset;
capture();
form.onsubmit=async event=>{
  event.preventDefault();
  const code=field.value.replace(/[\s-]/g,'').toLowerCase();
  const entries=capture();
  if(!entries.length) return;
  if(checked&&(checked.code!==code||checked.text!==JSON.stringify(entries))) {
    reset();output.textContent='O conteúdo mudou. Confira novamente.';return;
  }
  button.disabled=true;field.disabled=true;
  try {
    const body=checked?{action:'send',code,entries}:{action:'check',code};
    const response=await fetch(destination+'/v1/auth/from-pages',{method:'POST',credentials:'omit',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store'});
    if(!response.ok) throw Error('Código inválido ou expirado. Confira a conta de destino.');
    const result=await response.json();
    if(!checked) {
      checked={code,text:JSON.stringify(entries)};
      output.textContent='Destino: '+result.owner+'. Envie apenas se esta conta for sua.';
      button.textContent='Enviar cópia para conferência';
    } else {
      checked=null;field.value='';form.hidden=true;
      output.textContent='Cópia enviada. Volte a Minha conta para revisar e confirmar.';
    }
  } catch(error) {reset();output.textContent=error.message;}
  finally {button.disabled=false;field.disabled=false;}
};
