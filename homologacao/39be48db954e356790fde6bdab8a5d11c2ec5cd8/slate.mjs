// O andar zero é a Base. As fases 02 a 04 compartilham a ardósia original.
// A orientação avança a cada bloco, sem depender da ordem de visita ou do save.
const order = [1, 7, 3, 9, 5, 2, 10, 4, 8, 6];
const orientation = [0, 2, 1, 3, 1, 0, 3, 2, 0, 1];
export function slateFor(floor) {
  // Manter o índice das demais fases para preservar os cenários já atribuídos.
  const index = floor <= 3 ? 0 : (floor - 1) % 40;
  const slot = index % 10;
  const pattern = order[slot];
  const flip = (orientation[slot] + Math.floor(index / 10)) % 4;
  return {
    file: pattern === 1 ? 'ardosia.png' : `ardosia-${pattern}.png`,
    x: flip & 1 ? -1 : 1,
    y: flip & 2 ? -1 : 1,
  };
}

export function slatePainter(fallback, invalidate) {
  let selected, image;
  // The editor can still paint synchronously. Players warm the actual destination
  // during departure and keep just the current and next variants in memory.
  const variants = new Map();
  function variant(file) {
    if (file === 'ardosia.png') return fallback;
    let art = variants.get(file);
    if (!art) {
      art = new Image();
      art.onload = () => { if (image === art) invalidate(); };
      art.src = new URL(file, fallback.src).href;
    }
    variants.delete(file);
    variants.set(file, art);
    if (variants.size > 2) variants.delete(variants.keys().next().value);
    return art;
  }
  function paint(ctx, floor, left, top, width, height) {
    const {file, x, y} = slateFor(floor);
    if (selected !== file) {
      selected = file;
      image = variant(file);
    }
    const art = image.naturalWidth ? image : fallback;
    if (!art.naturalWidth) return;
    const scale = Math.max(width / art.width, height / art.height);
    const w = art.width * scale, h = art.height * scale;
    ctx.save();
    ctx.translate(left + width / 2, top + height / 2);
    ctx.scale(x, y);
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
    ctx.restore();
    // Atenua o destaque que saiu do canto superior esquerdo ao espelhar.
    if (x < 0 || y < 0) {
      const light = ctx.createLinearGradient(left, top,
        left + (x < 0 ? width : 0), top + (y < 0 ? height : 0));
      light.addColorStop(0, 'rgba(255,206,146,.055)');
      light.addColorStop(.5, 'rgba(0,0,0,0)');
      light.addColorStop(1, 'rgba(24,16,10,.12)');
      ctx.fillStyle = light;
      ctx.fillRect(left, top, width, height);
    }
  }
  paint.prepare = async floor => {
    const {file} = slateFor(floor);
    const art = variant(file);
    if (await loadArt(art)) return true;
    if (art === fallback) return false;
    return loadArt(fallback);
  };
  return paint;
}

// A failed or stalled request gets one retry. Share work across resize, preload
// and arrival without retaining decoded bitmaps after their owners release them.
const pending = new WeakMap();
export function loadArt(art) {
  if (pending.has(art)) return pending.get(art);
  const attempt = () => new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      art.removeEventListener('load', finish);
      art.removeEventListener('error', finish);
      resolve(art.complete && art.naturalWidth > 0);
    };
    const timer = setTimeout(finish, 8000);
    art.addEventListener('load', finish);
    art.addEventListener('error', finish);
    if (art.complete) finish();
  });
  const request = (async () => {
    if (!await attempt()) {
      art.src = art.src;
      if (!await attempt()) return false;
    }
    // Safari can reject decode() on an otherwise drawable image.
    try { await art.decode?.(); } catch {}
    return art.naturalWidth > 0;
  })().finally(() => pending.delete(art));
  pending.set(art, request);
  return request;
}
