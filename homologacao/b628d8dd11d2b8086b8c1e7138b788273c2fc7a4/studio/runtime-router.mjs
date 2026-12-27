import * as legacy from '../engine/community-runtime.mjs';
import * as proof from '../engine/community-proof.mjs';
import {validatePilotCampaign as validateLegacy} from '../engine/pilot-compiler.mjs';
import {V100_PROFILE,validateV100Campaign} from '../desafios/v100/authoring.mjs';
import * as v100 from '../desafios/v100/session.mjs';
export const isV100=source=>source?.profile===V100_PROFILE;
export const validatePilotCampaign=source=>isV100(source)?validateV100Campaign(source):validateLegacy(source);
export const createCommunitySession=(source,options)=>isV100(source)?v100.createV100Session(source,options):legacy.createCommunitySession(source,options);
export const commandCommunitySession=(runtime,command,options)=>v100.isV100Runtime(runtime)?v100.commandV100Session(runtime,command,options):legacy.commandCommunitySession(runtime,command);
export const pauseCommunitySession=(runtime,paused)=>v100.isV100Runtime(runtime)?v100.pauseV100Session(runtime,paused):legacy.pauseCommunitySession(runtime,paused);
export const saveCommunityProgress=(storage,runtime)=>v100.isV100Runtime(runtime)?v100.saveV100Progress(storage,runtime):legacy.saveCommunityProgress(storage,runtime);
export const loadCommunityProgress=(storage,source,options)=>isV100(source)?v100.loadV100Progress(storage,source,options):legacy.loadCommunityProgress(storage,source,options);
export const createCompletionProof=runtime=>v100.isV100Runtime(runtime)?v100.createV100Proof(runtime):proof.createCompletionProof(runtime);
export const verifyCompletionProof=(text,options)=>isV100(options?.source)?v100.verifyV100Proof(text,options):proof.verifyCompletionProof(text,options);
// Plant positions can be fractional in v100. Use the player's own JSON and
// digest for both the campaign and its package, keeping v1 integer-only.
const usesV100Format=value=>isV100(value)||(value?.kind==='minerbot-campaign-package'&&isV100(value.source));
export const hashProofData=value=>usesV100Format(value)?v100.hashV100Data(value):proof.hashProofData(value);
export const canonicalProofJSON=value=>usesV100Format(value)?v100.canonicalV100JSON(value):proof.canonicalProofJSON(value);

export const restoreV100Session=v100.restoreV100Session;
export const listV100Checkpoints=v100.listV100Checkpoints,restoreV100Checkpoint=v100.restoreV100Checkpoint;

export const nativePreview=runtime=>v100.isV100Runtime(runtime)?{source:v100.sourceV100(runtime),sessionText:v100.serializeV100Session(runtime).text,contentVersion:runtime.contentVersion,mode:runtime.mode}:null;
