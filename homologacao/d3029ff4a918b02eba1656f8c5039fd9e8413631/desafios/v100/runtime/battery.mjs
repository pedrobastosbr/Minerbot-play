// The artwork has two 22-light rings, an eight-light reserve and one center light.
export const RING_LEDS = 22;
export const RESERVE_LEDS = 8;
export const MAX_ENERGY = RING_LEDS * 2 + RESERVE_LEDS + 1;
// Clockwise from the top, as seen in the unrotated robot sprite.
export const ROBOT_TOOLS = ['none', 'bar', 'bar', 'bar'];
export const CRATE_SOCKETS = ['bar', 'bar', 'bar', 'bar'];
export const TOOL_NAMES = {none:'sem ferramenta', bar:'barra', light:'lanterna',magnet:'ímã',drill:'perfurador'};

// Legacy identifiers stay readable in saves and published challenges.
export const squareCoupling=type=>type==='ball'||type==='spike'?'bar':type;

export function toolAtSide(turns, side) {
  return ROBOT_TOOLS[((side - turns) % 4 + 4) % 4];
}

export function contactFit(state,legacyShapes=false) {
  const coupling=legacyShapes?type=>type:squareCoupling;
  if (!state.crate || state.crate.pushOnly) return null;
  const dx = state.crate.x - state.x, dy = state.crate.y - state.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  const side = dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0;
  const slot = ((side - (state.turns || 0)) % 4 + 4) % 4 - 1;
  const installed = state.equipment?.slots[slot];
  const tool = state.equipment ? (installed?.uses > 0 ? coupling(installed.type) : 'none') : toolAtSide(state.turns || 0, side);
  const socket = coupling((state.crate.sockets || CRATE_SOCKETS)[(side + 2) % 4]);
  return {tool, socket, fits: tool !== 'none' && tool === socket};
}

export function batteryLevel(moves) {
  const spent = Math.max(0, Math.min(MAX_ENERGY, moves));
  return {
    remaining: MAX_ENERGY - spent,
    greenOff: Math.min(RING_LEDS, spent),
    amberOff: Math.max(0, Math.min(RING_LEDS, spent - RING_LEDS)),
    reserveOff: Math.max(0, Math.min(RESERVE_LEDS, spent - RING_LEDS * 2)),
    onReserve: spent >= RING_LEDS * 2 && spent < MAX_ENERGY,
    redOn: spent < MAX_ENERGY,
  };
}

