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

// Só a textura da fase atual permanece referenciada. Reutiliza a ardósia
// original durante o download ou se uma variação ficar indisponível.
export function slatePainter(fallback, invalidate) {
  let selected, image;
  return (ctx, floor, left, top, width, height) => {
    const {file, x, y} = slateFor(floor);
    if (selected !== file) {
      selected = file;
      image = fallback;
      if (file !== 'ardosia.png') {
        const next = new Image();
        next.onload = () => { if (image === next) invalidate(); };
        next.src = new URL(file, fallback.src).href;
        image = next;
      }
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
  };
}
