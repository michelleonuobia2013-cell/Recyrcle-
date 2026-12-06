import { ITEMS_CATALOG } from './itemsAndLore';
import type { ConsequenceFlags, GameSaveState, InventoryItem, NpcId } from './types';

export type ReagentId =
  | 'reagent_aether'
  | 'reagent_cinnabar'
  | 'reagent_rain'
  | 'reagent_phosphor';

export interface ChemicalResult {
  success: boolean;
  effect: 'stabilized' | 'toxic_disorientation' | 'containment_blast';
  message: string;
  grantedItem?: InventoryItem;
}

/**
 * Evaluates the fictional 1945 chemical-combination puzzle in Map 2: THE UNDERGROUND.
 * Correct mix: Aether Salt + Distilled Rain + Cinnabar Tincture (no Phosphor Ash).
 */
export function evaluateChemicalMix(selected: ReagentId[]): ChemicalResult {
  const unique = Array.from(new Set(selected));
  if (unique.length !== 3) {
    return {
      success: false,
      effect: 'toxic_disorientation',
      message: 'Three distinct reagents are required in the condenser.',
    };
  }

  if (unique.includes('reagent_phosphor')) {
    return {
      success: false,
      effect: 'containment_blast',
      message: 'Phosphor Ash ignited on contact with air! Containment pressure spiked and warped the lab.',
    };
  }

  const hasAether = unique.includes('reagent_aether');
  const hasRain = unique.includes('reagent_rain');
  const hasCinnabar = unique.includes('reagent_cinnabar');

  if (hasAether && hasRain && hasCinnabar) {
    return {
      success: true,
      effect: 'stabilized',
      message: 'The condenser hums clear silver. The Sealed Vault clicks open and reveals Brass Token 316.',
      grantedItem: ITEMS_CATALOG.elevator_token_316,
    };
  }

  return {
    success: false,
    effect: 'toxic_disorientation',
    message: 'Unbalanced solution releases cold vapor. Your sense of direction blurs.',
  };
}

/**
 * Inventory Weight mechanic: carrying > 6 kg progressively slows stride and sprint.
 */
export function computeInventoryWeight(inventory: InventoryItem[]): number {
  return Number(inventory.reduce((acc, item) => acc + item.weight, 0).toFixed(2));
}

export function computeCarrySpeed(
  baseWalkSpeed: number,
  sprinting: boolean,
  stamina: number,
  inventory: InventoryItem[]
): number {
  const totalWeight = computeInventoryWeight(inventory);
  const weightPenalty = totalWeight > 6 ? Math.min(0.42, (totalWeight - 6) * 0.055) : 0;
  const sprintMult = sprinting && stamina > 5 ? 1.52 : 1.0;
  return baseWalkSpeed * sprintMult * (1 - weightPenalty);
}

export function grantAchievements(state: GameSaveState): string[] {
  const unlocked = new Set(state.unlockedAchievements);
  const f = state.consequenceFlags;

  if (state.discoveredLoreIds.length >= 1) unlocked.add('entered_1945');
  if (f.helpedEmilyCook && f.helpedEmilyClean && f.washed1945Linens) unlocked.add('house_servant');
  if (f.mazeEscaped) unlocked.add('mirror_breaker');
  if (f.chemicalPuzzleSolved) unlocked.add('alchemist_1945');
  if (f.room316Escaped) unlocked.add('corridor_316');
  if (f.changerOriginalFound) unlocked.add('home_universe');
  if (f.promisedMaryReturn) unlocked.add('reunited_mary');
  if (f.blackoutsSurvived >= 1) unlocked.add('survived_blackout');

  return Array.from(unlocked);
}

export interface EndingOutcome {
  id: string;
  title: string;
  epilogue: string;
}

/**
 * Multiple Endings driven by the Consequence System & NPC Memory.
 */
export function resolveEnding(
  flags: ConsequenceFlags,
  inventory: InventoryItem[],
  npcMemories: Record<NpcId, { trust: number }>
): EndingOutcome {
  const hasLocket = inventory.some((i) => i.id === 'mary_silver_locket');
  const emilyTrust = npcMemories.emily?.trust ?? 0;

  if (flags.promisedMaryReturn && hasLocket && flags.changerOriginalFound && emilyTrust >= 2) {
    return {
      id: 'true_awakening',
      title: 'Ending I · The True Awakening',
      epilogue:
        'With Mary’s locket warm in your palm and Frequency 00 locked on the rooftop lift, the 1945 fog peels back. You and Mary step out onto dawn-lit gravel as the mansion’s impossible staircases finally settle into silence.',
    };
  }

  if (flags.confrontedSebastian || flags.chemicalBackfires >= 2) {
    return {
      id: 'lost_in_cycle',
      title: 'Ending II · Lost in the 1945 Cycle',
      epilogue:
        'The mansion folds its outer doors shut behind you. Sebastian turns the foyer key once more, and a new grandfather clock begins ticking backward from 3:16.',
    };
  }

  return {
    id: 'keepers_bargain',
    title: 'Ending III · The Keeper’s Bargain',
    epilogue:
      'You found Mary inside the crimson hall, yet the house refused to surrender all of its memories. You remain as its quiet archivist so Mary may walk free into morning.',
  };
}
