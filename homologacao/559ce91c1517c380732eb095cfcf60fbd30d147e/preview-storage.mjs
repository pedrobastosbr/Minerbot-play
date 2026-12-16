
const prefix='minerbot-homologacao:';
export const storage={
  getItem:key=>window.localStorage.getItem(prefix+key),
  setItem:(key,value)=>window.localStorage.setItem(prefix+key,value),
  removeItem:key=>window.localStorage.removeItem(prefix+key),
  key(index){return Object.keys(window.localStorage).filter(k=>k.startsWith(prefix))[index]?.slice(prefix.length)??null;},
  get length(){return Object.keys(window.localStorage).filter(k=>k.startsWith(prefix)).length;}
};