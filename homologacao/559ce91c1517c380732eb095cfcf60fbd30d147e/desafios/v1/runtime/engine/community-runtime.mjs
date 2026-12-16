import { compilePilotCampaign } from './pilot-compiler.mjs?v=1';
import { createSession } from './session.mjs?v=1';
import { step, rotate, charge } from '../world.mjs';

// Experimental logical turns. Never reads wall time, DOM or browser storage.
export const COMMUNITY_RUNTIME_VERSION = 'community-turns-draft.2';
export const COMMUNITY_RESTART_POLICY = 'phase-entry-rollback-v1';
const LEGACY_RUNTIME_VERSION = 'community-turns-draft.1';
const supportedRuntime = v => [LEGACY_RUNTIME_VERSION, COMMUNITY_RUNTIME_VERSION].includes(v);
export const MAX_COMMUNITY_COMMANDS = 4096;
const MAX_BYTES = 2 * 1024 * 1024;
const contexts = new WeakMap();
const failure = (code, message) => ({ ok: false, issues: [{ code, severity: 'error', path: '', message }] });
const record = (v, keys) => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const canonical = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
function validCommand(c) {
  if (c?.type === 'restart') return record(c, ['type']);
  if (c?.type === 'move') return record(c, ['type','dx','dy']) &&
    Number.isInteger(c.dx) && Number.isInteger(c.dy) && Math.abs(c.dx) + Math.abs(c.dy) === 1;
  if (c?.type === 'rotate') return record(c, ['type','direction']) && [-1,1].includes(c.direction);
  return c?.type === 'wait' && record(c, ['type','ticks']) && Number.isInteger(c.ticks) && c.ticks >= 1 && c.ticks <= 53;
}
function context(runtime) {
  const c = contexts.get(runtime);
  if (!c) throw new TypeError('Expected a community runtime handle.');
  return c;
}

export function createCommunitySession(source, { mode = 'campaign', contentVersion = 'draft-1' } = {}) {
  if (typeof contentVersion !== 'string' || contentVersion.length < 1 || contentVersion.length > 128) return failure('REVISION_INVALID', 'Revisão inválida.');
  const result = compilePilotCampaign(source, { mode, contentVersion });
  if (!result.ok) return result;
  // Validated author data only; normalization drops optional undefined values.
  const author = typeof source === 'string' ? JSON.parse(source) : JSON.parse(JSON.stringify(source));
  const c = { source: author, mode, contentVersion, session: createSession(result.definition), tick: 0, paused: false, commands: [], entryState: null };
  c.entryState = structuredClone(c.session.state);
  const runtime = Object.freeze({
    get state() { return structuredClone(c.session.state); },
    get tick() { return c.tick; },
    get paused() { return c.paused; },
    get restartCount() { return c.commands.filter(cmd => cmd.type === 'restart').length; },
    get commandCount() { return c.commands.length; },
    get mode() { return c.mode; },
    get contentVersion() { return c.contentVersion; },
    definition: result.definition,
  });
  contexts.set(runtime, c);
  return { ok: true, issues: [], runtime };
}

export function commandCommunitySession(runtime, command) {
  const c = context(runtime), s = c.session.state;
  if (!validCommand(command)) return failure('COMMAND_INVALID', 'Comando lógico inválido.');
  if (c.paused) return failure('SESSION_PAUSED', 'Teste pausado.');
  if (s.completed || (s.over && command.type !== 'restart')) return failure('SESSION_FINISHED', s.completed ? 'Campanha concluída.' : 'Bateria esgotada.');
  if (c.commands.length >= MAX_COMMUNITY_COMMANDS) return failure('COMMAND_LIMIT', 'Limite de comandos deste teste atingido.');
  let message, charged = 0;
  const previousFloor = s.floor;
  if (command.type === 'restart') {
    c.session = Object.freeze({ ...c.session, state: structuredClone(c.entryState) });
    message = 'Fase reiniciada no estado de chegada.';
  } else if (command.type === 'move') message = step(s, command.dx, command.dy);
  else if (command.type === 'rotate') message = rotate(s, command.direction);
  else {
    charged = charge(s, command.ticks);
    message = charged ? `Recarga: ${charged} LED(s).` : 'Espera concluída, sem recarga ativa.';
  }
  if (command.type !== 'restart' && c.session.state.floor !== previousFloor) c.entryState = structuredClone(c.session.state);
  // A valid attempted move/rotation consumes one logical turn, even if blocked.
  // Waiting alone drives passive charging; action turns do not award free LEDs.
  c.tick += command.type === 'wait' ? command.ticks : 1;
  c.commands.push({ ...command });
  return { ok: true, issues: [], message, charged, tick: c.tick };
}

export function pauseCommunitySession(runtime, paused) {
  if (typeof paused !== 'boolean') return failure('PAUSE_INVALID', 'Estado de pausa inválido.');
  context(runtime).paused = paused;
  return { ok: true, issues: [] };
}

export function serializeCommunitySession(runtime) {
  const c = context(runtime);
  const text = JSON.stringify({ kind: 'minerbot-community', version: 1, runtimeVersion: COMMUNITY_RUNTIME_VERSION,
    campaignId: c.session.campaignId, contentVersion: c.contentVersion, rulesetVersion: c.session.rulesetVersion,
    mode: c.mode, source: c.source, paused: c.paused, tick: c.tick, commands: c.commands });
  if (new TextEncoder().encode(text).length > MAX_BYTES) return failure('SAVE_TOO_LARGE', 'Progresso excede o limite de 2 MiB.');
  return { ok: true, issues: [], text };
}

export function restoreCommunitySession(text, expected = {}) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES) return failure('SAVE_INVALID', 'Progresso inválido ou excessivo.');
  let data;
  try { data = JSON.parse(text); } catch { return failure('SAVE_INVALID', 'Progresso não contém JSON válido.'); }
  if (!record(data, ['kind','version','runtimeVersion','campaignId','contentVersion','rulesetVersion','mode','source','paused','tick','commands']) ||
      data.kind !== 'minerbot-community' || data.version !== 1 || !supportedRuntime(data.runtimeVersion) ||
      typeof data.paused !== 'boolean' || !Number.isSafeInteger(data.tick) || data.tick < 0 ||
      !Array.isArray(data.commands) || data.commands.length > MAX_COMMUNITY_COMMANDS || !data.commands.every(cmd => validCommand(cmd) && (data.runtimeVersion !== LEGACY_RUNTIME_VERSION || cmd.type !== 'restart'))) {
    return failure('SAVE_UNSUPPORTED', 'Formato, relógio ou comandos do progresso não suportados.');
  }
  const result = createCommunitySession(data.source, { mode: data.mode, contentVersion: data.contentVersion });
  if (!result.ok) return result;
  const runtime = result.runtime;
  if (runtime.definition.id !== data.campaignId || runtime.definition.rulesetVersion !== data.rulesetVersion) return failure('SAVE_IDENTITY_MISMATCH', 'Identidade da campanha não confere.');
  if (Object.hasOwn(expected, 'source')) {
    const check = createCommunitySession(expected.source, { mode: expected.mode ?? 'campaign', contentVersion: expected.contentVersion ?? 'draft-1' });
    if (!check.ok) return check;
    if (canonical(context(check.runtime).source) !== canonical(context(runtime).source) || canonical(check.runtime.definition) !== canonical(runtime.definition)) return failure('SAVE_CONTENT_MISMATCH', 'Progresso pertence a outro conteúdo, revisão ou modo.');
  }
  for (const command of data.commands) {
    const replay = commandCommunitySession(runtime, command);
    if (!replay.ok) return failure('SAVE_COMMAND_SEQUENCE_INVALID', 'Sequência salva contém ações não permitidas pelo runtime.');
  }
  if (runtime.tick !== data.tick) return failure('SAVE_CLOCK_MISMATCH', 'Relógio salvo não confere com os comandos.');
  pauseCommunitySession(runtime, data.paused);
  return { ...result, migratedFrom: data.runtimeVersion === LEGACY_RUNTIME_VERSION ? LEGACY_RUNTIME_VERSION : null };
}

export function communityStorageKey(runtime) {
  const c = context(runtime);
  return ['minerbot-community', 'v1', c.session.campaignId, c.contentVersion, c.session.rulesetVersion, c.mode].map(encodeURIComponent).join(':');
}

export function saveCommunityProgress(storage, runtime) {
  const saved = serializeCommunitySession(runtime);
  if (!saved.ok) return saved;
  try {
    const storageKey = communityStorageKey(runtime), previous = storage.getItem(storageKey), c = context(runtime);
    if (previous !== null) {
      if (typeof previous !== 'string' || new TextEncoder().encode(previous).length > MAX_BYTES) return failure('SAVE_CONFLICT', 'Progresso anterior inválido; não foi substituído.');
      let old;
      try { old = JSON.parse(previous); } catch { return failure('SAVE_CONFLICT', 'Progresso anterior inválido; não foi substituído.'); }
      if (old?.kind !== 'minerbot-community' || old.version !== 1 || !supportedRuntime(old.runtimeVersion) ||
          old.campaignId !== c.session.campaignId || old.contentVersion !== c.contentVersion || old.mode !== c.mode ||
          old.rulesetVersion !== c.session.rulesetVersion || canonical(old.source) !== canonical(c.source)) {
        return failure('SAVE_CONTENT_MISMATCH', 'Já existe progresso de outro conteúdo nesta revisão. Use uma nova revisão.');
      }
    }
    storage.setItem(storageKey, saved.text);
  }
  catch { return failure('STORAGE_UNAVAILABLE', 'Não foi possível salvar neste navegador. O teste continua em memória.'); }
  return { ok: true, issues: [] };
}

export function loadCommunityProgress(storage, source, options = {}) {
  const fresh = createCommunitySession(source, options);
  if (!fresh.ok) return fresh;
  let text;
  try { text = storage.getItem(communityStorageKey(fresh.runtime)); }
  catch { return failure('STORAGE_UNAVAILABLE', 'Não foi possível ler o progresso deste navegador.'); }
  if (text === null) return failure('SAVE_NOT_FOUND', 'Nenhum progresso salvo para esta campanha, revisão e modo.');
  return restoreCommunitySession(text, { ...options, source });
}
