import { defineCampaign } from './session.mjs?v=1';
import { STANDARD_BASE_ID, standardBasePhase } from './standard-base.mjs?v=1';
import { initialEquipment } from '../equipment.mjs?v=8';
import { ORES } from '../campaign.mjs?v=17';

const PROFILE = 'delivery-pilot-v1';
const ID = /^[a-z][a-z0-9-]{0,63}$/;
const TYPES = ['entry', 'exit', 'collector', 'crate', 'wall', 'charger'];
const FACING = ['north', 'east', 'south', 'west'];
const ORE = { bronze: 'B', silver: 'S', gold: 'G' };
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v));

// Explicit validation of the small draft profile, not a general JSON Schema
// interpreter. Keep the schema's structural constraints and semantic checks in
// parity; nothing is executed or accepted as a completion proof here.
export function validatePilotCampaign(input) {
  const issues = [];
  const issue = (code, path, message, context = {}) => {
    if (issues.length < 100) issues.push({ code, severity: 'error', path, message, ...context });
  };
  const record = (v, keys, path) => {
    if (!plain(v)) { issue('OBJECT_REQUIRED', path, 'É necessário um objeto de dados.'); return false; }
    for (const key of keys) if (!Object.hasOwn(v, key)) issue('FIELD_REQUIRED', path + '/' + key, 'Campo obrigatório.');
    for (const key of Object.keys(v)) if (!keys.includes(key)) issue('FIELD_UNKNOWN', path + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1'), 'Campo não permitido.');
    return true;
  };
  const string = (v, min, max, path) => {
    if (typeof v !== 'string' || [...v].length < min || [...v].length > max) issue('STRING_INVALID', path, 'Texto fora dos limites permitidos.');
  };
  const id = (v, path) => { if (typeof v !== 'string' || !ID.test(v)) issue('ID_INVALID', path, 'Identificador inválido.'); };
  const one = (v, values, path) => { if (!values.includes(v)) issue('VALUE_UNSUPPORTED', path, 'Valor não suportado por este perfil.'); };
  const list = (v, min, max, path) => {
    if (!Array.isArray(v)) { issue('ARRAY_REQUIRED', path, 'É necessária uma lista.'); return false; }
    if (v.length < min || v.length > max) issue('ARRAY_LIMIT', path, 'Quantidade fora dos limites permitidos.');
    return true;
  };
  const references = (v, path) => {
    if (!list(v, 1, 66, path)) return;
    v.slice(0, 66).forEach((x, i) => id(x, path + '/' + i));
    if (new Set(v).size !== v.length) issue('REFERENCE_DUPLICATE', path, 'Referência repetida.');
  };
  if (!record(input, ['schemaVersion', 'profile', 'rulesetVersion', 'campaignId', 'title', 'description', 'base', 'phases'], '')) return { ok: false, issues };
  one(input.schemaVersion, ['1.0.0-draft.1'], '/schemaVersion');
  one(input.profile, [PROFILE], '/profile');
  one(input.rulesetVersion, ['community-pilot-draft.1'], '/rulesetVersion');
  id(input.campaignId, '/campaignId'); string(input.title, 1, 100, '/title'); string(input.description, 0, 2000, '/description');
  if (record(input.base, ['templateId'], '/base')) one(input.base.templateId, ['studio-base-v1'], '/base/templateId');
  if (!list(input.phases, 1, 50, '/phases')) return { ok: false, issues };
  for (const [i, p] of input.phases.slice(0, 50).entries()) {
    const path = '/phases/' + i;
    if (!record(p, ['id', 'name', 'grid', 'components', 'objectives'], path)) continue;
    id(p.id, path + '/id'); string(p.name, 1, 80, path + '/name');
    if (record(p.grid, ['columns', 'rows'], path + '/grid')) {
      one(p.grid.columns, [6], path + '/grid/columns'); one(p.grid.rows, [11], path + '/grid/rows');
    }
    if (list(p.components, 4, 66, path + '/components')) {
      for (const [j, c] of p.components.slice(0, 66).entries()) {
        const cp = path + '/components/' + j;
        if (!record(c, ['id', 'type', 'at', 'props'], cp)) continue;
        id(c.id, cp + '/id'); one(c.type, TYPES, cp + '/type');
        if (record(c.at, ['x', 'y'], cp + '/at')) for (const [axis, max] of [['x', 5], ['y', 10]]) {
          if (!Number.isInteger(c.at[axis]) || c.at[axis] < 0 || c.at[axis] > max) issue('CELL_OUT_OF_BOUNDS', cp + '/at/' + axis, 'Célula fora da grade.');
        }
        const fields = !TYPES.includes(c.type) ? null : { entry: ['facing'], exit: ['objectiveIds', 'destination'], collector: [], crate: ['mobility', 'cargo', ...(Object.hasOwn(c.props??{},'finish') ? ['finish'] : [])], wall: [], charger: ['sessions'] }[c.type];
        if (!fields || !record(c.props, fields, cp + '/props')) continue;
        if (c.type === 'entry') one(c.props.facing, FACING, cp + '/props/facing');
        if (c.type === 'exit') {
          references(c.props.objectiveIds, cp + '/props/objectiveIds');
          const d = c.props.destination, keys = plain(d) && d.kind === 'phase' ? ['kind', 'phaseId'] : ['kind'];
          if (record(d, keys, cp + '/props/destination')) {
            one(d.kind, ['phase', 'complete'], cp + '/props/destination/kind');
            if (d.kind === 'phase') id(d.phaseId, cp + '/props/destination/phaseId');
          }
        }
        if (c.type === 'crate') {
          if (c.props.finish !== undefined && (!Number.isInteger(c.props.finish) || c.props.finish < 0 || c.props.finish > 11))
            issue('VALUE_UNSUPPORTED', cp + '/props/finish', 'Acabamento de caixa inválido.');
          one(c.props.mobility, ['push-only'], cp + '/props/mobility');
          if (c.props.cargo !== null && record(c.props.cargo, ['deliveryId', 'ore'], cp + '/props/cargo')) {
            id(c.props.cargo.deliveryId, cp + '/props/cargo/deliveryId'); one(c.props.cargo.ore, Object.keys(ORE), cp + '/props/cargo/ore');
          }
        }
        if (c.type === 'charger' && (!Number.isInteger(c.props.sessions) || c.props.sessions < 1 || c.props.sessions > 4)) issue('SESSIONS_INVALID', cp + '/props/sessions', 'Use de uma a quatro sessões.');
      }
      for (const type of ['entry', 'exit', 'collector']) if (p.components.filter(c => c?.type === type).length !== 1) issue('COMPONENT_CARDINALITY', path + '/components', 'A fase precisa de exatamente um componente do tipo ' + type + '.');
    }
    if (list(p.objectives, 1, 66, path + '/objectives')) for (const [j, o] of p.objectives.slice(0, 66).entries()) {
      const op = path + '/objectives/' + j;
      if (!record(o, ['id', 'type', 'collectorId', 'deliveryIds'], op)) continue;
      id(o.id, op + '/id'); one(o.type, ['delivery'], op + '/type'); id(o.collectorId, op + '/collectorId'); references(o.deliveryIds, op + '/deliveryIds');
    }
  }
  if (issues.length) return { ok: false, issues };
  const ids = new Set();
  const unique = (value, path, context) => {
    if (value === STANDARD_BASE_ID) issue('ID_RESERVED', path, 'Identificador reservado para a base padrão.', context);
    if (ids.has(value)) issue('ID_DUPLICATE', path, 'Identificador repetido na campanha.', context);
    ids.add(value);
  };
  for (const [i, p] of input.phases.entries()) {
    const path = '/phases/' + i, context = { phaseId: p.id };
    unique(p.id, path + '/id', context);
    const components = new Map(p.components.map(c => [c.id, c]));
    const objectives = new Map(p.objectives.map(o => [o.id, o]));
    const cells = new Set(), deliveries = new Set(), claimed = new Set();
    p.components.forEach((c, j) => {
      const cp = path + '/components/' + j, here = { ...context, componentId: c.id, cell: c.at };
      unique(c.id, cp + '/id', here);
      const cell = c.at.x + ',' + c.at.y;
      if (cells.has(cell)) issue('CELL_OCCUPIED', cp + '/at', 'Dois componentes ocupam a mesma célula.', here);
      cells.add(cell);
      if (c.type === 'crate' && c.props.cargo) {
        const delivery = c.props.cargo.deliveryId;
        unique(delivery, cp + '/props/cargo/deliveryId', here); deliveries.add(delivery);
      }
    });
    p.objectives.forEach((o, j) => {
      const op = path + '/objectives/' + j;
      unique(o.id, op + '/id', context);
      if (components.get(o.collectorId)?.type !== 'collector') issue('OBJECTIVE_COLLECTOR_NOT_FOUND', op + '/collectorId', 'O coletor referenciado não existe nesta fase.', context);
      o.deliveryIds.forEach((delivery, k) => {
        if (!deliveries.has(delivery)) issue('OBJECTIVE_DELIVERY_NOT_FOUND', op + '/deliveryIds/' + k, 'A entrega referenciada não existe nesta fase.', context);
        if (claimed.has(delivery)) issue('DELIVERY_REUSED', op + '/deliveryIds/' + k, 'A entrega já é exigida por outro objetivo.', context);
        claimed.add(delivery);
      });
    });
    const exit = p.components.find(c => c.type === 'exit'), ep = path + '/components/' + p.components.indexOf(exit) + '/props';
    const here = { ...context, componentId: exit.id, cell: exit.at };
    if (exit.props.objectiveIds.length !== objectives.size || exit.props.objectiveIds.some(id => !objectives.has(id))) issue('EXIT_OBJECTIVES_INVALID', ep + '/objectiveIds', 'A saída deve referenciar todos os objetivos desta fase.', here);
    const dest = exit.props.destination;
    if (i === input.phases.length - 1 ? dest.kind !== 'complete' : dest.kind !== 'phase' || dest.phaseId !== input.phases[i + 1].id) issue('PHASE_DESTINATION_INVALID', ep + '/destination', 'A saída deve apontar para a próxima fase ou encerrar a última.', here);
  }
  return { ok: issues.length === 0, issues };
}

export function compilePilotCampaign(source, { mode = 'campaign', contentVersion = 'draft-1' } = {}) {
  let input = source;
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).length > 1024 * 1024) return { ok: false, issues: [{ code: 'CONTENT_TOO_LARGE', severity: 'error', path: '', message: 'O JSON excede 1 MiB.' }] };
    try { input = JSON.parse(input); } catch { return { ok: false, issues: [{ code: 'JSON_INVALID', severity: 'error', path: '', message: 'JSON inválido.' }] }; }
  }
  const validation = validatePilotCampaign(input);
  if (!validation.ok) return validation;
  if (!['campaign', 'phase-sequence'].includes(mode)) return { ok: false, issues: [{ code: 'MODE_UNSUPPORTED', severity: 'error', path: '', message: 'Modo de teste não suportado.' }] };
  if (typeof contentVersion !== 'string' || contentVersion.length === 0) return { ok: false, issues: [{ code: 'CONTENT_VERSION_INVALID', severity: 'error', path: '', message: 'Identifique a revisão do teste.' }] };
  const phases = input.phases.map(p => {
    const of = type => p.components.filter(c => c.type === type), at = type => ({ ...of(type)[0].at });
    const entry = of('entry')[0], charger = of('charger')[0];
    return { id: p.id, initialState: {
      name: p.name, entry: { ...entry.at, turns: FACING.indexOf(entry.props.facing) },
      exit: at('exit'), exitDestination: structuredClone(of('exit')[0].props.destination),
      collector: at('collector'), walls: of('wall').map(c => ({ ...c.at })), hazards: [], tools: [], wreck: null,
      charger: charger && { ...charger.at }, charges: charger?.props.sessions ?? 0,
      required: p.objectives.flatMap(o => o.deliveryIds),
      crates: of('crate').map(c => {
        const cargo = c.props.cargo, ore = cargo ? ORE[cargo.ore] : 'B';
        return { id: c.id, ...c.at, ore, value: cargo ? ORES[ore].value : 0, deliveryId: cargo?.deliveryId,
          ...(c.props.finish !== undefined ? {finish:c.props.finish} : {}),
          empty: cargo === null, pushOnly: true, linked: false };
      }),
    } };
  });
  if (mode === 'campaign') phases.unshift(standardBasePhase(phases[0].id));
  const entry = phases[0].initialState.entry;
  const definition = defineCampaign({ definitionVersion: 1, id: input.campaignId, contentVersion, rulesetVersion: input.rulesetVersion,
    startPhaseId: phases[0].id, phases,
    initialState: { mine: 'community-pilot', floor: 0, x: entry.x, y: entry.y, turns: entry.turns, moves: 0,
      credits: 0, score: 0, unlocked: 0, over: false, completed: false, docks: [], paid: [], equipment: initialEquipment(),
      phaseIds: phases.map(p => p.id), campaign: { id: input.campaignId, profile: PROFILE, testMode: mode, startedFromBase: mode === 'campaign', publishable: false } },
  });
  return { ok: true, issues: [], definition };
}
