import { internalRoute } from './internal-pairs.mjs';
const lamps = new WeakMap(),
  scorched = new WeakMap();
function flicker(pad, time) {
  let lamp = lamps.get(pad);
  if (!lamp) {
    lamp = { until: time + 0.35 + Math.random(), off: false, left: 0 };
    lamps.set(pad, lamp);
  }
  if (time >= lamp.until) {
    if (!lamp.left) lamp.left = 2 * (1 + Math.floor(Math.random() * 3));
    lamp.off = !lamp.off;
    lamp.left--;
    lamp.until =
      time +
      (lamp.left === 0
        ? 0.35 + Math.random() * 1.7
        : lamp.left === 1
          ? 0.15 + Math.random() * 0.37
          : 0.065 + Math.random() * 0.09);
  }
  return lamp.off;
}
export function drawInternal(g, image, pad, x, y, d, time, active = true, burnt = false, elapsed = Infinity) {
  if (!image.naturalWidth) return;
  const tau = Math.PI * 2,
    cl = (x) => Math.max(0, Math.min(1, x));
  let seed = 90;
  function rnd() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  function glow(x, y, r, col, a = 1) {
    g.save();
    g.globalAlpha *= cl(a);
    let grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, col);
    grad.addColorStop(1, col + '00');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
    g.restore();
  }
  function stroke(col, w) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  }
  function line(x, y, u, v, col, w) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    stroke(col, w);
  }
  function ring(r, col, w, a = 0, b = tau) {
    g.beginPath();
    g.arc(0, 0, r, a, b);
    stroke(col, w);
  }
  function portal(x, y, d, state, t, id = -1) {
    g.save();
    g.translate(x, y);
    g.scale(d / 320, d / 320);
    g.drawImage(image, -160, -160, 320, 320);
    if (pad.letter !== 'A') {
      // Reuse the central steel plate and its surrounding bolts.
      g.fillStyle = '#655950';
      g.beginPath();
      g.arc(0, 0, 35, 0, tau);
      g.fill();
      for (let i = 0; i < 850; i++) {
        const x = rnd() * 60 - 30,
          y = rnd() * 60 - 30;
        if (x * x + y * y < 1156) {
          g.fillStyle = i % 2 ? '#e3c39830' : '#221b1840';
          g.fillRect(x, y, 2, 2);
        }
      }
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 62px sans-serif';
      g.lineWidth = 4;
      g.strokeStyle = '#241d19';
      g.strokeText(pad.letter, 0, 3);
      g.fillStyle = '#ebdebf';
      g.fillText(pad.letter, 0, 3);
      line(1, -24, 1, 24, '#5a5047', 2);
    }
    const live = state === 1,
      fault = live && pad.singleUse && flicker(pad, t);
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      function led(col, w) {
        g.beginPath();
        g.moveTo(-105, -132);
        g.arcTo(-132, -132, -132, -105, 10);
        g.lineTo(-132, -105);
        stroke(col, w);
      }
      if (!live || (i === 0 && fault)) {
        glow(-129, -129, 40, '#151514', 0.85);
        led('#161917', 15);
        led('#343831', 9);
        led('#45493f', 4);
      } else {
        g.save();
        g.globalCompositeOperation = 'lighter';
        glow(-128, -128, 51, '#76ff24', 0.28);
        led('#77ff4138', 8);
        g.restore();
      }
    }
    if (live) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(0, 0, 104, '#007bff', 0.58);
      g.shadowBlur = d * 0.06;
      g.shadowColor = '#1edaff';
      g.globalAlpha = 0.885;
      ring(49, '#6fe9ff', 4);
      ring(68, '#38beef', 2);
      for (let i = 0; i < 3; i++) {
        let a = t * 1.3 + (i * tau) / 3;
        ring(58, '#a4faff', 3, a, a + 0.55);
      }
      g.restore();
    }
    if (state === 2) {
      // Apenas o contato do LED superior direito fica chamuscado.
      seed = 113 + id * 713;
      glow(120, -120, 44, '#150e08', 0.64);
      glow(127, -125, 25, '#090705', 0.78);
      for (let i = 0; i < 32; i++) {
        const angle = rnd() * tau, radius = rnd() * 27;
        glow(121 + radius * Math.cos(angle), -120 + radius * Math.sin(angle),
          2 + 8 * rnd(), '#100b07', 0.18 + 0.24 * rnd());
      }
    }
    g.restore();
  }

  function smoke(t, id) {
    // Uma baforada curta sobe do mesmo contato e se dissipa.
    for (let i = 0; i < 10; i++) {
      const age = (t - i * 0.041) / 1.05;
      if (age < 0 || age >= 1) continue;
      const drift = Math.sin(7 * age + id) * (4 + 10 * age);
      const x = 124 + drift + Math.cos(i * 2.4) * (3 + 9 * age);
      const y = -124 - 96 * age;
      glow(x, y, 10 + 25 * age, '#d8d3c9', 0.21 * Math.sin(Math.PI * Math.sqrt(age)));
    }
  }

  const id = (pad.x ?? 0) + 6 * (pad.y ?? 0);
  if (burnt && typeof document !== 'undefined') {
    let cache = scorched.get(pad);
    if (!cache) {
      cache = document.createElement('canvas');
      cache.width = cache.height = 320;
      const target = g;
      g = cache.getContext('2d');
      portal(160, 160, 320, 2, 0, id);
      g = target;
      scorched.set(pad, cache);
    }
    g.drawImage(cache, x - d / 2, y - d / 2, d, d);
  } else portal(x, y, d, burnt ? 2 : active ? 1 : 0, time / 1000, id);
  if (burnt && elapsed >= 0 && elapsed < 1450) {
    g.save();
    g.translate(x, y);
    g.scale(d / 320, d / 320);
    smoke(elapsed / 1000, id);
    g.restore();
  }
}
const starts = new WeakMap();
export function drawPairs(ctx, image, level, time, tile, boardX, boardY, transition, cargo, landscape) {
  for (const p of level.internalPortals ?? []) {
    if (level.walls.some((w) => w.x === p.x && w.y === p.y)) continue;
    const waiting =
      p.burnt &&
      (transition?.internal === p.letter ||
        cargo.some((e) => e.receiver?.letter === p.letter && time - e.started < 1540));
    if (waiting) starts.set(p, null);
    if (!waiting && starts.get(p) === null) starts.set(p, time);
    ctx.save();
    ctx.translate(boardX(p.x) + tile / 2, boardY(p.y) + tile / 2);
    if (landscape) ctx.rotate(-Math.PI / 2);
    drawInternal(
      ctx,
      image,
      p,
      0,
      0,
      tile,
      time,
      waiting || !!internalRoute(level, p)?.pad,
      p.burnt && !waiting,
      time - (starts.get(p) ?? -Infinity),
    );
    ctx.restore();
  }
}
