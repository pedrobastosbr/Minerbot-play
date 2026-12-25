// Keep the normal close handler for focus, sound and equipped tools.
export function bindInventoryClose(dialog,button){
  button.addEventListener('click',()=>dialog.close());
  // Require a new gesture on the backdrop. In touch training the opening
  // pointerup can also generate a click targeting the newly opened dialog.
  function outside(event){
    if(event.target!==dialog)return false;
    const {left,right,top,bottom}=dialog.getBoundingClientRect();
    return event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom;
  }
  let startedOutside=false;
  dialog.addEventListener('pointerdown',event=>{
    startedOutside=event.isPrimary&&event.button===0&&outside(event);
  });
  dialog.addEventListener('click',event=>{
    if(startedOutside&&outside(event))dialog.close();
    startedOutside=false;
  });
}
