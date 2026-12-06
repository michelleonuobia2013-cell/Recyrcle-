import type {
  ConsequenceFlags,
  GameSaveState,
  InventoryItem,
  NpcId,
  NpcMemory,
} from './types';

export interface LoreFragment {
  id: string;
  title: string;
  year: string;
  source: string;
  text: string;
  flashbackTone: 'sepia' | 'crimson' | 'cold';
}

export const ITEMS_CATALOG: Record<string, InventoryItem> = {
  brass_foyer_key: {
    id: 'brass_foyer_key',
    name: 'Tarnished Wing Key',
    description: 'Stamped "1945 — Cellar & Study". Cold to the touch.',
    weight: 0.4,
    category: 'key',
    year: 1945,
    iconKey: 'key',
  },
  sebastian_master_key: {
    id: 'sebastian_master_key',
    name: 'Sebastian’s Master Key',
    description: 'Heavy iron ring opening sealed wings and elevator cages.',
    weight: 0.8,
    category: 'key',
    year: 1945,
    iconKey: 'key-round',
  },
  mary_silver_locket: {
    id: 'mary_silver_locket',
    name: 'Mary’s Silver Locket',
    description: 'Engraved inside: "M.B. — Never leave the stairs, 1945."',
    weight: 0.3,
    category: 'artifact',
    year: 1945,
    iconKey: 'locket',
  },
  laundry_ledger_1945: {
    id: 'laundry_ledger_1945',
    name: 'Stained 1945 Linen Note',
    description: 'Washed ink reveals a sequence: "Aether Salt · Distilled Rain · Cinnabar".',
    weight: 0.2,
    category: 'record',
    year: 1945,
    iconKey: 'scroll',
  },
  herb_broth_bowl: {
    id: 'herb_broth_bowl',
    name: 'Warm Thyme Broth',
    description: 'Prepared on the cast-iron stove. Emily still remembers the recipe.',
    weight: 1.4,
    category: 'household',
    iconKey: 'bowl',
  },
  reagent_aether: {
    id: 'reagent_aether',
    name: 'Aether Salt Vial',
    description: 'Crystalline pale powder from Dr. Vance’s 1945 cabinet.',
    weight: 1.2,
    category: 'reagent',
    year: 1945,
    iconKey: 'flask',
  },
  reagent_cinnabar: {
    id: 'reagent_cinnabar',
    name: 'Cinnabar Tincture',
    description: 'Deep mercury-crimson fluid that settles upward when shaken.',
    weight: 1.3,
    category: 'reagent',
    year: 1945,
    iconKey: 'flask',
  },
  reagent_rain: {
    id: 'reagent_rain',
    name: 'Distilled Garden Rain',
    description: 'Collected from the mansion cistern during an unlogged storm.',
    weight: 1.5,
    category: 'reagent',
    year: 1945,
    iconKey: 'droplet',
  },
  reagent_phosphor: {
    id: 'reagent_phosphor',
    name: 'Phosphor Ash',
    description: 'Unstable grey residue. Reacts violently with Cinnabar.',
    weight: 1.1,
    category: 'reagent',
    year: 1945,
    iconKey: 'flame',
  },
  elevator_token_316: {
    id: 'elevator_token_316',
    name: 'Brass Token 316',
    description: 'Allows the rooftop Changer lift to lock onto Original Frequency 00.',
    weight: 0.5,
    category: 'key',
    year: 1945,
    iconKey: 'coin',
  },
  vance_recording_reel: {
    id: 'vance_recording_reel',
    name: 'Magnetic Tape Reel (1945)',
    description: 'Labelled "Test 14 — Mary & the Mirror Threshold".',
    weight: 0.9,
    category: 'record',
    year: 1945,
    iconKey: 'tape',
  },
  heavy_iron_candelabra: {
    id: 'heavy_iron_candelabra',
    name: 'Wrought-Iron Candelabra',
    description: 'Heavy antique fixture. Slows your stride if carried too long.',
    weight: 4.5,
    category: 'artifact',
    year: 1945,
    iconKey: 'candle',
  },
};

export const LORE_FRAGMENTS: Record<string, LoreFragment> = {
  photo_1945_sisters: {
    id: 'photo_1945_sisters',
    title: 'Portrait of the Three Sisters',
    year: 'Autumn 1945',
    source: 'Foyer Sideboard Photograph',
    text: 'Three girls stand at the base of the curved staircase. The youngest—Mary—looks slightly blurred, as if she stepped backward during the long exposure while the others held still.',
    flashbackTone: 'sepia',
  },
  phone_1945_call: {
    id: 'phone_1945_call',
    title: 'Disconnected Rotary Line',
    year: 'November 14, 1945',
    source: 'Library Rotary Telephone',
    text: 'A crackle bleeds through the dead receiver: "...the house folded the east wing inward at midnight. Sebastian locked the stairwell, yet Mary’s footsteps are still upstairs."',
    flashbackTone: 'cold',
  },
  radio_1945_broadcast: {
    id: 'radio_1945_broadcast',
    title: 'Shortwave Archive 1945',
    year: 'December 1945',
    source: 'Parlor Valve Radio',
    text: 'Between static bursts, Dr. Vance reads calibration notes: "Do not use Phosphor Ash. Only Aether Salt, Distilled Rain, and Cinnabar stabilize the mirror threshold."',
    flashbackTone: 'sepia',
  },
  clock_1945_chime: {
    id: 'clock_1945_chime',
    title: 'Stopped Pendulum at 3:16',
    year: '1945',
    source: 'Grandfather Clock',
    text: 'When the brass weights swing, the wall behind the staircase briefly turns translucent—revealing seven servants setting a dinner table for guests who never arrived.',
    flashbackTone: 'sepia',
  },
  typewriter_1945_confession: {
    id: 'typewriter_1945_confession',
    title: 'Emily’s Unsent Letter',
    year: '1945',
    source: 'Servants’ Quarters Typewriter',
    text: '"Sebastian refuses to unlock Door 316. He says if the sister leaves, the house will forget how to hold its walls together. I hid Mary’s locket in the laundry so she remembers her name."',
    flashbackTone: 'crimson',
  },
  lab_ledger_1945: {
    id: 'lab_ledger_1945',
    title: 'Sub-Level Experiment Log',
    year: '1945',
    source: 'Underground Specimen Table',
    text: '"The Mansion is not haunted by spirits—it is haunted by spatial recall. Every room remembers an arrangement from 1945 and repeats it out of order."',
    flashbackTone: 'cold',
  },
};

export function createInitialNpcMemories(): Record<NpcId, NpcMemory> {
  return {
    emily: {
      npcId: 'emily',
      trust: 1,
      conversations: 0,
      promisesMade: [],
      rememberedEvents: [],
      lastRoomId: 'kitchen',
      suspiciousOfPlayer: false,
    },
    sebastian: {
      npcId: 'sebastian',
      trust: 0,
      conversations: 0,
      promisesMade: [],
      rememberedEvents: [],
      lastRoomId: 'foyer',
      suspiciousOfPlayer: false,
    },
    mary: {
      npcId: 'mary',
      trust: 2,
      conversations: 0,
      promisesMade: [],
      rememberedEvents: [],
      lastRoomId: 'unknown_hall',
      suspiciousOfPlayer: false,
    },
    dr_vance: {
      npcId: 'dr_vance',
      trust: 0,
      conversations: 0,
      promisesMade: [],
      rememberedEvents: [],
      lastRoomId: 'lab_main',
      suspiciousOfPlayer: false,
    },
    clara: {
      npcId: 'clara',
      trust: 0,
      conversations: 0,
      promisesMade: [],
      rememberedEvents: [],
      lastRoomId: 'garden',
      suspiciousOfPlayer: false,
    },
  };
}

export function createInitialConsequences(): ConsequenceFlags {
  return {
    helpedEmilyCook: false,
    helpedEmilyClean: false,
    washed1945Linens: false,
    unlockedMasterKey: false,
    chemicalPuzzleSolved: false,
    chemicalBackfires: 0,
    mazeEscaped: false,
    room316Escaped: false,
    changerOriginalFound: false,
    listenedTo1945Tape: false,
    confrontedSebastian: false,
    promisedMaryReturn: false,
    blackoutsSurvived: 0,
    itemsTakenFromEmily: 0,
  };
}

export function createInitialSaveState(): GameSaveState {
  return {
    version: 1,
    currentMap: 'mansion',
    currentRoomId: 'foyer',
    playerPos: { x: 0, y: 0, z: 7 },
    playerYaw: 0,
    stamina: 100,
    torchOn: true,
    inventory: [],
    droppedItems: [],
    collectedItemIds: [],
    visitedRooms: ['foyer'],
    discoveredLoreIds: [],
    unlockedAchievements: [],
    mansionMood: 'dormant',
    moodIntensity: 12,
    doorOverrides: {},
    hiddenRoomIds: [],
    npcMemories: createInitialNpcMemories(),
    consequenceFlags: createInitialConsequences(),
    changerDestination: 13,
    playTimeSeconds: 0,
    endingReached: null,
    updatedAt: new Date().toISOString(),
  };
}
