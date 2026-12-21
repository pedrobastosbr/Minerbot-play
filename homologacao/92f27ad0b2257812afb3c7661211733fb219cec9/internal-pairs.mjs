const same = (a, b) => a && b && a.x === b.x && a.y === b.y;
export const clockwise = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];
export function internalRoute(level, point) {
  const pads = level.internalPortals;
  const from = pads?.find((p) => same(p, point));
  if (!from || from.burnt) return null;
  const pair = pads.filter((p) => p.letter === from.letter);
  const pad = pair.find((p) => !same(p, from));
  if (pair.length !== 2 || !pad) return { error: 'Par ' + from.letter + ' inválido.' };
  if (pair.some((p) => p.burnt || level.walls.some((w) => same(w, p)))) return null;
  return { from, pad };
}
export function consumePair({ from, pad }) {
  if (from.singleUse) from.burnt = pad.burnt = true;
}
export function enclosed(pad, blocked) {
  return clockwise.every(([x, y]) => blocked(pad.x + x, pad.y + y));
}
