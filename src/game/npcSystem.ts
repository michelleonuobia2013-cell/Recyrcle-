import type { GameSaveState, MapId, MansionMood, NpcId, NpcMemory, NpcRuntimeState } from './types';

export interface DialogueChoice {
  label: string;
  trustDelta: number;
  promiseTag?: string;
  eventTag?: string;
  grantItemId?: string;
  setFlag?: keyof GameSaveState['consequenceFlags'];
  reply: string;
}

export interface DialogueNode {
  npcName: string;
  npcRole: string;
  greeting: string;
  choices: DialogueChoice[];
}

export function createInitialNpcs(): Record<NpcId, NpcRuntimeState> {
  return {
    emily: {
      id: 'emily',
      name: 'Maid Emily',
      role: 'Housekeeper · Est. 1945',
      currentMap: 'mansion',
      currentRoomId: 'kitchen',
      pos: { x: -19, y: 0, z: 2.5 },
      targetPos: { x: -19, y: 0, z: 2.5 },
      yaw: 0.4,
      activity: 'tending the cast-iron stove',
      coatColor: 0x2a2d30,
      accentColor: 0xd8d3c8,
      schedule: [
        { startSec: 0, endSec: 25, roomId: 'kitchen', pos: { x: -19, y: 0, z: 2.5 }, activity: 'simmering 1945 herb broth' },
        { startSec: 25, endSec: 50, roomId: 'dining', pos: { x: 16, y: 0, z: 2 }, activity: 'wiping dust from the dining table' },
        { startSec: 50, endSec: 75, roomId: 'laundry', pos: { x: -18, y: 0, z: -17 }, activity: 'folding damp 1945 linens' },
        { startSec: 75, endSec: 95, roomId: 'atrium', pos: { x: -4, y: 0, z: -12 }, activity: 'watching the shifting staircase' },
      ],
    },
    sebastian: {
      id: 'sebastian',
      name: 'Butler Sebastian',
      role: 'Steward of Locked Wings',
      currentMap: 'mansion',
      currentRoomId: 'foyer',
      pos: { x: 4.5, y: 0, z: 1.5 },
      targetPos: { x: 4.5, y: 0, z: 1.5 },
      yaw: -0.6,
      activity: 'inspecting the foyer ledger',
      coatColor: 0x161918,
      accentColor: 0x8c1d1d,
      schedule: [
        { startSec: 0, endSec: 35, roomId: 'foyer', pos: { x: 4.5, y: 0, z: 1.5 }, activity: 'keeping watch beside the grand stairs' },
        { startSec: 35, endSec: 65, roomId: 'study', pos: { x: 18, y: 0, z: -15 }, activity: 'locking the 1945 archive' },
        { startSec: 65, endSec: 95, roomId: 'atrium', pos: { x: 4, y: 0, z: -18 }, activity: 'guarding the rooftop lift' },
      ],
    },
    mary: {
      id: 'mary',
      name: 'Mary',
      role: 'Your Missing Sister',
      currentMap: 'unknown',
      currentRoomId: 'unknown_hall',
      pos: { x: 0, y: 0, z: -12 },
      targetPos: { x: 0, y: 0, z: -12 },
      yaw: 0,
      activity: 'waiting beyond the crimson curtains',
      coatColor: 0x451a1a,
      accentColor: 0xe6e1d6,
      schedule: [
        { startSec: 0, endSec: 95, roomId: 'unknown_hall', pos: { x: 0, y: 0, z: -12 }, activity: 'humming a 1945 lullaby' },
      ],
    },
    dr_vance: {
      id: 'dr_vance',
      name: 'Dr. Arthur Vance',
      role: '1945 Researcher',
      currentMap: 'underground',
      currentRoomId: 'lab_main',
      pos: { x: -5, y: 0, z: -7 },
      targetPos: { x: -5, y: 0, z: -7 },
      yaw: 0.7,
      activity: 'measuring reagent ratios',
      coatColor: 0x3b3d38,
      accentColor: 0x6ea8a1,
      schedule: [
        { startSec: 0, endSec: 95, roomId: 'lab_main', pos: { x: -5, y: 0, z: -7 }, activity: 'logging spatial anomalies' },
      ],
    },
    clara: {
      id: 'clara',
      name: 'Clara Beaumont',
      role: 'Wandering Former Resident',
      currentMap: 'mansion',
      currentRoomId: 'garden',
      pos: { x: -5, y: 0, z: 18 },
      targetPos: { x: -5, y: 0, z: 18 },
      yaw: 0.2,
      activity: 'listening to the rain',
      coatColor: 0x2e2933,
      accentColor: 0xc2b8a3,
      schedule: [
        { startSec: 0, endSec: 50, roomId: 'garden', pos: { x: -5, y: 0, z: 18 }, activity: 'tending dead roses in the mist' },
        { startSec: 50, endSec: 95, roomId: 'foyer', pos: { x: -8, y: 0, z: 8 }, activity: 'staring up at the chandelier' },
      ],
    },
  };
}

/**
 * Advances independent NPC schedules even when the player is in another room.
 * During 'distorted' or 'unstable' moods, Emily may appear inside unexpected maps!
 */
export function tickNpcs(
  npcs: Record<NpcId, NpcRuntimeState>,
  elapsedSec: number,
  dt: number,
  mood: MansionMood,
  playerMap: MapId
): Record<NpcId, NpcRuntimeState> {
  const cycleSec = elapsedSec % 95;
  const next: Record<NpcId, NpcRuntimeState> = { ...npcs };

  for (const key of Object.keys(next) as NpcId[]) {
    const npc = { ...next[key] };
    // Unpredictable appearances: Emily can manifest briefly in Room 316 or The Maze during distorted+ moods
    if (npc.id === 'emily' && (mood === 'distorted' || mood === 'unstable') && playerMap === 'room316') {
      npc.currentMap = 'room316';
      npc.targetPos = { x: 0, y: 0, z: -8 };
      npc.activity = 'standing silently outside Door III';
    } else if (npc.id === 'emily' || npc.id === 'sebastian' || npc.id === 'clara') {
      npc.currentMap = 'mansion';
      const slot =
        npc.schedule.find((s) => cycleSec >= s.startSec && cycleSec < s.endSec) || npc.schedule[0];
      if (slot) {
        npc.currentRoomId = slot.roomId;
        npc.targetPos = { ...slot.pos };
        npc.activity = slot.activity;
      }
    }

    // Smooth autonomous movement toward targetPos
    const dx = npc.targetPos.x - npc.pos.x;
    const dz = npc.targetPos.z - npc.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.15) {
      const speed = 1.6;
      const step = Math.min(dist, speed * dt);
      npc.pos = {
        x: npc.pos.x + (dx / dist) * step,
        y: npc.targetPos.y,
        z: npc.pos.z + (dz / dist) * step,
      };
      npc.yaw = Math.atan2(dx, dz);
    }

    next[key] = npc;
  }

  return next;
}

export function buildNpcDialogue(
  npcId: NpcId,
  save: GameSaveState,
  playerName: string
): DialogueNode {
  const mem: NpcMemory = save.npcMemories[npcId];
  const flags = save.consequenceFlags;
  const hasDoorShift = Boolean(save.doorOverrides['door_to_maze']);

  if (npcId === 'emily') {
    let greeting = `Good evening, ${playerName}. Keep your voice low—Sebastian hears every latch.`;
    if (flags.itemsTakenFromEmily > 0) {
      greeting = `You opened my cupboards without asking, ${playerName}. I remember what goes missing.`;
    } else if (flags.helpedEmilyCook && flags.helpedEmilyClean) {
      greeting = `The broth is warm and the table is laid, ${playerName}. Because you helped me, I will tell you: Mary's silver locket fell beside the laundry tub.`;
    } else if (mem.conversations > 0) {
      greeting = `You came back, ${playerName}. Did you notice the staircase moved while you were upstairs?`;
    }

    return {
      npcName: 'Maid Emily',
      npcRole: 'Housekeeper · 1945 Archive',
      greeting,
      choices: [
        {
          label: 'Ask about Mary and 1945',
          trustDelta: 1,
          eventTag: 'asked_emily_1945',
          reply:
            'In November 1945, Dr. Vance tried to keep the house from losing its daughters. Instead, the house began repeating corridors. Do not trust reflections in the northern mirror.',
        },
        {
          label: 'Offer to help with the kitchen & dining chores',
          trustDelta: 2,
          promiseTag: 'help_emily',
          reply:
            'Thank you. Cook at the iron stove, dust the dining hall, and wash the stained linens. The laundry water reveals ink that dry eyes cannot read.',
        },
        {
          label: 'Ask why you appeared outside my wing',
          trustDelta: -1,
          eventTag: 'questioned_emily',
          reply:
            'Doors do not stay pinned to one frame here. When you walk away, I take the shortest corridor that still remembers me.',
        },
      ],
    };
  }

  if (npcId === 'sebastian') {
    let greeting = `State your business, ${playerName}. The upper wings are sealed for your own preservation.`;
    if (hasDoorShift) {
      greeting = `The northern staircase? Nonsense, ${playerName}—that staircase has always stood right there since 1945.`;
    } else if (flags.unlockedMasterKey) {
      greeting = `You already hold my Master Key, ${playerName}. Whatever waits on the rooftop is on your conscience.`;
    }

    const canEarnKey =
      !flags.unlockedMasterKey &&
      (mem.trust >= 2 || flags.helpedEmilyClean || save.discoveredLoreIds.length >= 2);

    return {
      npcName: 'Butler Sebastian',
      npcRole: 'Steward of Locked Wings',
      greeting,
      choices: [
        {
          label: canEarnKey
            ? 'Request the Master Key for the Rooftop Lift'
            : 'Demand the Master Key immediately',
          trustDelta: canEarnKey ? 1 : -2,
          grantItemId: canEarnKey ? 'sebastian_master_key' : undefined,
          setFlag: canEarnKey ? 'unlockedMasterKey' : 'confrontedSebastian',
          reply: canEarnKey
            ? 'Very well. You have shown respect for the house routines. Take the Master Key—the Rooftop Lift leads to The Changer.'
            : 'I do not hand iron keys to strangers who tear through closets. Earn trust in the household or uncover the 1945 records first.',
        },
        {
          label: 'Confront him about the disappearing sisters',
          trustDelta: -1,
          setFlag: 'confrontedSebastian',
          reply:
            'Nobody vanished against the house’s will. The mansion simply preserved what it could not bear to bury in 1945.',
        },
        {
          label: 'Promise to restore the original universe',
          trustDelta: 2,
          promiseTag: 'restore_order',
          reply:
            'If you reach The Changer on the roof, ignore the false numbers. Only Frequency 00 belongs to the world outside.',
        },
      ],
    };
  }

  if (npcId === 'mary') {
    return {
      npcName: 'Mary',
      npcRole: 'Your Lost Sister',
      greeting: save.inventory.some((i) => i.id === 'mary_silver_locket')
        ? `${playerName}... you found my locket. I remember our names again.`
        : `You took so long, ${playerName}. Every door I opened just brought me back to 1945.`,
      choices: [
        {
          label: 'Promise to take Mary home now',
          trustDelta: 3,
          promiseTag: 'take_mary_home',
          setFlag: 'promisedMaryReturn',
          reply:
            'Hold on to what is real. If Sebastian tries to keep the cycle turning, choose the doorway where the light does not shake.',
        },
        {
          label: 'Ask what Dr. Vance did in The Underground',
          trustDelta: 1,
          eventTag: 'mary_explained_lab',
          reply:
            'He mixed Aether Salt, Distilled Rain, and Cinnabar to stitch the rooms together. When he added Phosphor Ash by mistake, the house split into five fragments.',
        },
      ],
    };
  }

  if (npcId === 'dr_vance') {
    return {
      npcName: 'Dr. Arthur Vance',
      npcRole: '1945 Chief Researcher',
      greeting:
        'Do not touch the Phosphor Ash unless you want the walls to fold again. Read the Specimen Log before touching the mixing bench.',
      choices: [
        {
          label: 'Ask for the stabilization formula',
          trustDelta: 1,
          eventTag: 'asked_vance_formula',
          reply:
            'Aether Salt from the Mirror Maze, Distilled Rain, and Cinnabar Tincture. Never add Phosphor. The vault holds Brass Token 316.',
        },
      ],
    };
  }

  return {
    npcName: 'Clara Beaumont',
    npcRole: '1945 Resident',
    greeting: `Listen to the rain, ${playerName}. Even the weather here repeats the storm of November 1945.`,
    choices: [
      {
        label: 'Ask about the Rooftop Changer',
        trustDelta: 1,
        eventTag: 'clara_changer_tip',
        reply:
          'When you ride the rooftop lift, look at the clock hands. Only Universe 00 ticks forward instead of backward.',
      },
    ],
  };
}
