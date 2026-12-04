import { MAX_ENERGY } from '../battery.mjs?v=5';
import { serializeCommunitySession, restoreCommunitySession,
  COMMUNITY_RUNTIME_VERSION, COMMUNITY_RESTART_POLICY } from './community-runtime.mjs';

const MAX_BYTES = 4 * 1024 * 1024;
const failure = (code, message) => ({ ok: false, issues: [{ code, severity: 'error', path: '', message }] });
const record = (v, keys) => v !== null && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const normalized = v => JSON.parse(JSON.stringify(v));

// Versioned private format, not RFC 8785/JCS. JSON data only: safe integers,
// UTF-16 key sorting, JSON.stringify string escaping, original array ordering.
export function canonicalProofJSON(value) {
  const visit = (v, ancestors) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return JSON.stringify(v);
    if (typeof v === 'number' && Number.isSafeInteger(v)) return JSON.stringify(v);
    if (!v || typeof v !== 'object' || ancestors.has(v) ||
      (!Array.isArray(v) && ![Object.prototype,null].includes(Object.getPrototypeOf(v)))) throw new TypeError('Expected acyclic JSON data with safe integers.');
    ancestors.add(v);
    let text;
    if (Array.isArray(v)) {
      if (Object.keys(v).length !== v.length || Array.from({length:v.length},(_,i)=>i).some(i=>!Object.hasOwn(v,i))) throw new TypeError('Expected a dense JSON array.');
      text = '[' + v.map(x=>visit(x,ancestors)).join(',') + ']';
    } else text = '{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+visit(v[k],ancestors)).join(',') + '}';
    ancestors.delete(v);
    return text;
  };
  return visit(value,new Set());
}

export async function hashProofData(value) {
  const bytes = new TextEncoder().encode(canonicalProofJSON(value));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}

export async function createCompletionProof(runtime) {
  const s = runtime.state;
  if (runtime.mode !== 'campaign' || !s.campaign.startedFromBase || !s.completed || s.over) return failure('PROOF_INCOMPLETE', 'É preciso concluir a campanha desde a base.');
  if (!globalThis.crypto?.subtle) return failure('CRYPTO_UNAVAILABLE', 'SHA-256 indisponível neste ambiente.');
  // Capture all mutable values before awaiting a digest. No UI or storage writes.
  const saved = serializeCommunitySession(runtime);
  if (!saved.ok) return saved;
  const progress = JSON.parse(saved.text), definition = normalized(runtime.definition), state = normalized(s);
  const summary = { campaignId: definition.id, contentVersion: definition.contentVersion, rulesetVersion: definition.rulesetVersion,
    tick: runtime.tick, restarts: runtime.restartCount, credits: s.credits, deliveries: s.paid.length, energyRemaining: MAX_ENERGY-s.moves };
  const content = { format: 'minerbot-content-v1', runtimeVersion: COMMUNITY_RUNTIME_VERSION, restartPolicy: COMMUNITY_RESTART_POLICY,
    maxEnergy: MAX_ENERGY, source: progress.source, definition };
  const [contentHash,commandsHash,finalStateHash] = await Promise.all([hashProofData(content),hashProofData(progress.commands),hashProofData(state)]);
  const proof = { kind: 'minerbot-completion-candidate', version: 1, runtimeVersion: COMMUNITY_RUNTIME_VERSION,
    restartPolicy: COMMUNITY_RESTART_POLICY, hashAlgorithm: 'SHA-256', canonicalization: 'minerbot-json-integer-v1',
    contentHash, commandsHash, finalStateHash, summary, progress };
  if (new TextEncoder().encode(JSON.stringify(proof)).length > MAX_BYTES) return failure('PROOF_TOO_LARGE','Registro excede 4 MiB.');
  return { ok: true, issues: [], proof, publishable: false };
}

export async function verifyCompletionProof(text, { source, contentVersion = 'draft-1' } = {}) {
  if (source === undefined) return failure('EXPECTED_CONTENT_REQUIRED', 'Informe o conteúdo esperado para conferir o registro.');
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES) return failure('PROOF_INVALID','Registro inválido ou excessivo.');
  let proof;
  try { proof = JSON.parse(text); } catch { return failure('PROOF_INVALID','JSON do registro inválido.'); }
  if (!record(proof,['kind','version','runtimeVersion','restartPolicy','hashAlgorithm','canonicalization','contentHash','commandsHash','finalStateHash','summary','progress']) ||
      proof.kind !== 'minerbot-completion-candidate' || proof.version !== 1 || proof.runtimeVersion !== COMMUNITY_RUNTIME_VERSION ||
      proof.restartPolicy !== COMMUNITY_RESTART_POLICY || proof.hashAlgorithm !== 'SHA-256' || proof.canonicalization !== 'minerbot-json-integer-v1' ||
      ![proof.contentHash,proof.commandsHash,proof.finalStateHash].every(v=>typeof v==='string' && /^[a-f0-9]{64}$/.test(v)) ||
      !record(proof.summary,['campaignId','contentVersion','rulesetVersion','tick','restarts','credits','deliveries','energyRemaining']) ||
      !Object.values(proof.summary).every(v=>typeof v==='string' || Number.isSafeInteger(v))) return failure('PROOF_UNSUPPORTED','Formato do registro não suportado.');
  const replay = restoreCommunitySession(JSON.stringify(proof.progress),{source,mode:'campaign',contentVersion});
  if (!replay.ok) return replay;
  const regenerated = await createCompletionProof(replay.runtime);
  if (!regenerated.ok) return regenerated;
  if (canonicalProofJSON(proof) !== canonicalProofJSON(regenerated.proof)) return failure('PROOF_MISMATCH','Hashes ou resultado não conferem com a execução reproduzida.');
  return { ok: true, issues: [], verifiedLocally: true, publishable: false, summary: regenerated.proof.summary, contentHash: regenerated.proof.contentHash };
}
