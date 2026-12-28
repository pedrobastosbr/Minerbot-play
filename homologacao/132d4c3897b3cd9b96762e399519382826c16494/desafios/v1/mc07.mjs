// Indices are permanent: saved challenges refer to the Blender catalog order.
export const FINISHES = Object.freeze([
  'Amarelo MB',
  'Vermelho porto',
  'Azul naval',
  'Preto carvão',
  'Aço galvanizado',
  'Verde estaleiro',
  'Óleo',
  'Ferrugem',
  'Socorro',
  'Interdição',
  'Pichação',
  'Grafite',
]);

// The 62 Classic crates round to 50 yellow, 9 oily and 3 rusty.
// Stable IDs keep wear unchanged through travel, delivery and reload.
const oily = new Set([
  'ore-4-1', 'magnetic-helper-10', 'ore-19-1', 'ore-24-1', 'ore-29-1',
  'ore-35-2', 'ore-38-1', 'ore-41-1', 'ore-50-1',
]);
const rusty = new Set(['ore-14-1', 'ore-32-2', 'ore-46-1']);

export function campaignFinish(crate) {
  if (oily.has(crate.id)) return 6;
  if (rusty.has(crate.id)) return 7;
  return 0;
}

export function plateFor(crate, side, defaults) {
  const socket = crate.pushOnly ? null : (crate.sockets ?? defaults)[side];
  if (socket) return { bar: 15, ball: 16, spike: 17 }[socket] ?? 18;
  if (crate.bonds?.[side]) return 21;
  if (crate.magnets?.includes(side)) return 20;
  return crate.pushOnly && !crate.magnets?.length ? 18 : 19;
}

export function layer(ctx, atlas, index) {
  const size = atlas.naturalWidth / 5;
  ctx.drawImage(atlas, (index % 5) * size, Math.floor(index / 5) * size, size, size, -0.5, -0.5, 1, 1);
}

// The face ends at 2.29 units on a 5.2-unit cell. Draw only exposed metal.
// The fixed-width tongue slides out from under the plate, never across its LED.
export const MOUTH = 0.438;
export function jointPose(distance, progress) {
  const gap = Math.max(0, distance - 2 * MOUTH);
  const travel = Math.min(0.145, gap);
  return { gap, stroke: travel * progress, receiver: distance - MOUTH - 0.028 };
}

export function drawJoint(ctx, distance, progress, receiver = true) {
  const { stroke, receiver: x } = jointPose(distance, progress);
  const steel = ctx.createLinearGradient(0, -0.065, 0, 0.065);
  for (const [at, color] of [
    [0, '#eee4c8'],
    [0.24, '#999b93'],
    [0.62, '#555c59'],
    [1, '#262e2d'],
  ])
    steel.addColorStop(at, color);
  if (stroke > 0) {
    ctx.fillStyle = '#171d1c';
    ctx.fillRect(MOUTH - 0.005, -0.054, stroke + 0.01, 0.108);
    ctx.fillStyle = steel;
    ctx.fillRect(MOUTH - 0.005, -0.045, stroke + 0.01, 0.09);
    ctx.fillStyle = '#343d3d';
    ctx.fillRect(MOUTH, -0.017, stroke, 0.034);
    ctx.fillStyle = '#c3bca5';
    ctx.fillRect(MOUTH, -0.017, stroke, 0.008);
  }
  if (receiver) {
    ctx.fillStyle = steel;
    ctx.strokeStyle = '#1e2423';
    ctx.lineWidth = 0.009;
    ctx.beginPath();
    ctx.roundRect(x, -0.075, 0.045, 0.15, 0.009);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#262e2d';
    ctx.fillRect(x + 0.01, -0.054, 0.015, 0.108);
  }
}
