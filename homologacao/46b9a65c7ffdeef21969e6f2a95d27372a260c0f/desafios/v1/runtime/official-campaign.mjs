import { mineOne, STATIONS } from './campaign.mjs?v=17';
import { initialEquipment } from './equipment.mjs?v=8';
import { defineCampaign } from './engine/session.mjs?v=1';

let definition;

export function officialCampaignDefinition() {
  // Cache a frozen blueprint. Each session receives its own mutable copy.
  return definition ??= defineCampaign({
    definitionVersion: 1,
    id: 'official-mine-1',
    contentVersion: 'v100',
    rulesetVersion: 'minerbot-v100',
    startPhaseId: 'official-floor-01',
    initialState: {
      mine: 1, floor: 0, ...STATIONS.charger, turns: 0, moves: 0,
      credits: 0, score: 0, unlocked: 0, over: false, docks: [], paid: [],
      equipment: initialEquipment(),
    },
    phases: mineOne().map((initialState, index) => ({
      id: `official-floor-${String(index + 1).padStart(2, '0')}`,
      initialState,
    })),
  });
}
