import { MAPS_DATA } from './mapsData';
import type { GameSaveState, MapId, MansionMood, Vec3 } from './types';

export function computeMansionMood(intensity: number): MansionMood {
  if (intensity < 25) return 'dormant';
  if (intensity < 50) return 'restless';
  if (intensity < 75) return 'distorted';
  return 'unstable';
}

export function findRoomAtPosition(mapId: MapId, pos: Vec3): string {
  const map = MAPS_DATA[mapId];
  for (const room of map.rooms) {
    if (pos.x >= room.minX && pos.x <= room.maxX && pos.z >= room.minZ && pos.z <= room.maxZ) {
      return room.id;
    }
  }
  return map.rooms[0]?.id || 'foyer';
}

/**
 * Evaluates Living Mansion shifts when the player leaves a room or after elapsed time.
 * Guarantees essential progression paths remain reachable (never locks out required keys/exits).
 */
export function advanceLivingMansion(
  state: GameSaveState,
  newRoomId: string,
  seed: number
): {
  nextState: GameSaveState;
  blackoutTriggered: boolean;
  doorShifted: boolean;
  disappearedRoom: string | null;
} {
  const prevRoomId = state.currentRoomId;
  const visitedSet = new Set(state.visitedRooms);
  visitedSet.add(newRoomId);

  let moodIntensity = state.moodIntensity;
  if (newRoomId !== prevRoomId) {
    moodIntensity = Math.min(100, moodIntensity + 3);
  }

  const mansionMood = computeMansionMood(moodIntensity);
  const doorOverrides = { ...state.doorOverrides };
  let doorShifted = false;
  let disappearedRoom: string | null = null;
  let blackoutTriggered = false;

  // Spatial memory & Dynamic Doors: when mood is restless+, occasional door destinations shift
  // while leaving critical return exits intact.
  if (newRoomId !== prevRoomId && moodIntensity >= 28 && seed % 5 === 0) {
    // Dining -> Kitchen / Atrium illusion: door_to_316 or door_to_maze can swap briefly when restless+
    if (state.currentMap === 'mansion') {
      const currentlySwapped = doorOverrides['door_to_maze'] === 'room316';
      if (!currentlySwapped) {
        doorOverrides['door_to_maze'] = 'room316';
        doorOverrides['door_to_316'] = 'maze';
      } else {
        delete doorOverrides['door_to_maze'];
        delete doorOverrides['door_to_316'];
      }
      doorShifted = true;
    }
  }

  // Disappearing Room mechanic: optional side chamber ('study' or 'garden') can temporarily seal
  // ONLY when not currently occupied and ONLY if the player isn't missing an essential item trapped inside.
  const hiddenRooms = new Set(state.hiddenRoomIds);
  if (moodIntensity >= 52 && seed % 7 === 0 && newRoomId !== 'garden') {
    if (hiddenRooms.has('garden')) {
      hiddenRooms.delete('garden');
    } else if (state.consequenceFlags.unlockedMasterKey || !state.collectedItemIds.includes('mary_silver_locket')) {
      // Never hide a room that permanently blocks progression; garden only temporarily shifts if player isn't inside
      hiddenRooms.add('garden');
      disappearedRoom = 'garden';
    }
  } else if (hiddenRooms.size > 0 && seed % 3 === 0) {
    // Restore previously disappeared rooms so player never gets softlocked
    hiddenRooms.clear();
  }

  // Blackout system trigger on restless/distorted/unstable transitions
  if (moodIntensity >= 30 && seed % 9 === 0) {
    blackoutTriggered = true;
  }

  return {
    nextState: {
      ...state,
      currentRoomId: newRoomId,
      visitedRooms: Array.from(visitedSet),
      moodIntensity,
      mansionMood,
      doorOverrides,
      hiddenRoomIds: Array.from(hiddenRooms),
    },
    blackoutTriggered,
    doorShifted,
    disappearedRoom,
  };
}

/**
 * Resolves the effective destination of a door taking Living Mansion overrides into account.
 */
export function resolveDoorDestination(state: GameSaveState, doorId: string, defaultTarget: MapId): MapId {
  return state.doorOverrides[doorId] || defaultTarget;
}

/**
 * Verifies that essential progression doors and keys are never permanently softlocked.
 */
export function ensureProgressionReachable(state: GameSaveState): boolean {
  // Mansion always retains return exits and at least one accessible path to Maze, Laundry, Kitchen, and Study
  const criticalRooms = ['foyer', 'kitchen', 'laundry', 'atrium', 'study'];
  for (const room of criticalRooms) {
    if (state.hiddenRoomIds.includes(room)) {
      return false;
    }
  }
  return true;
}
