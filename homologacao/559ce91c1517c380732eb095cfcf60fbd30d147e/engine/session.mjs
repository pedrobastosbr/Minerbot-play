// Resolved runtime definitions, not the user-authored Studio JSON format.
// This module has no dependency on official maps, DOM, storage or a clock.
const definitions = new WeakSet();

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function assertData(value, ancestors = new Set()) {
  if (value === null || value === undefined || ['string', 'boolean'].includes(typeof value)) return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object' ||
      (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value)))) {
    throw new TypeError('Campaign definitions must contain plain data.');
  }
  if (ancestors.has(value)) throw new TypeError('Campaign definitions cannot contain cycles.');
  ancestors.add(value);
  for (const child of Object.values(value)) assertData(child, ancestors);
  ancestors.delete(value);
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function identifier(value) {
  return typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value);
}

export function defineCampaign(input) {
  if (definitions.has(input)) return input;
  assertData(input);
  if (!object(input) || input.definitionVersion !== 1 || !identifier(input.id) ||
      ![input.contentVersion, input.rulesetVersion].every(v => typeof v === 'string' && v.length > 0) ||
      !object(input.initialState) || Object.hasOwn(input.initialState, 'floors') ||
      !Array.isArray(input.phases) || input.phases.length === 0) {
    throw new TypeError('Invalid resolved campaign definition.');
  }
  const ids = new Set();
  for (const phase of input.phases) {
    if (!object(phase) || !identifier(phase.id) || ids.has(phase.id) || !object(phase.initialState)) {
      throw new TypeError('Campaign phases need unique IDs and initial state.');
    }
    ids.add(phase.id);
  }
  if (!ids.has(input.startPhaseId)) throw new TypeError('Unknown campaign start phase.');
  const definition = freeze(structuredClone(input));
  definitions.add(definition);
  return definition;
}

export function createSession(input) {
  const definition = defineCampaign(input);
  // Clone the complete graph in one operation, preserving optional undefined
  // fields and any intentional shared references inside an official session.
  const state = structuredClone({
    ...definition.initialState,
    floor: definition.phases.findIndex(phase => phase.id === definition.startPhaseId),
    floors: definition.phases.map(phase => phase.initialState),
  });
  return Object.freeze({
    campaignId: definition.id,
    contentVersion: definition.contentVersion,
    rulesetVersion: definition.rulesetVersion,
    definition,
    state,
  });
}
