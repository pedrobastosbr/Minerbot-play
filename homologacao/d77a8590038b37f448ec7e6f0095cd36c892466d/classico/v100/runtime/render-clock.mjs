// Keep game time based on real timestamps; only the expensive rendering is paced.
export const renderPixelRatio=(ratio=1,phone=false)=>Math.min(ratio||1,phone?2:3);

export class RenderClock{
  #last=-Infinity;
  invalidate(){this.#last=-Infinity;}
  shouldRender(time,phone,active){
    const interval=phone?1000/(active?30:12):0;
    if(time-this.#last<interval-1)return false;
    this.#last=time;
    return true;
  }
}
