// Fixed experimental preparation room, outside the 1–50 authored phases.
// Construct fresh data rather than copying the official Base or its migrations.
export const STANDARD_BASE_ID = 'studio-base-v1';

export function standardBasePhase(firstPhaseId) {
  return { id: STANDARD_BASE_ID, initialState: {
    name: 'Base padrão', studioBase: true,
    entry: { x: 1, y: 9, turns: 0 },
    charger: { x: 1, y: 8 }, charges: 4,
    exit: { x: 3, y: 1 }, exitDestination: { kind: 'phase', phaseId: firstPhaseId },
    walls: [], hazards: [], crates: [], tools: [], wreck: null, required: [],
  } };
}
