export type MapId =
  | 'mansion'
  | 'maze'
  | 'underground'
  | 'room316'
  | 'changer'
  | 'unknown';

export type MansionMood = 'dormant' | 'restless' | 'distorted' | 'unstable';

export type CameraMode = 'first-person' | 'omniscient';

export type ThemeMode = 'dark-shade' | 'complete-darkness' | 'red-light';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type NpcId = 'emily' | 'sebastian' | 'mary' | 'dr_vance' | 'clara';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CharacterCustomization {
  displayName: string;
  coatColor: string;
  lanternTint: string;
  archetype: 'investigator' | 'archivist' | 'sibling';
}

export interface GameSettings {
  masterVolume: number;
  musicEffectsVolume: number;
  voiceVolume: number;
  microphoneEnabled: boolean;
  cameraSensitivity: number;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  touchControlsMode: 'auto' | 'always' | 'off';
  theme: ThemeMode;
  language: 'en' | 'fr' | 'es';
  safeMode: boolean;
  highContrastPrompts: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  weight: number; // kg — affects walk/run speed when total > 6kg
  category: 'key' | 'artifact' | 'reagent' | 'household' | 'record';
  year?: number;
  iconKey: string;
}

export interface NpcMemory {
  npcId: NpcId;
  trust: number; // -10 to +10
  conversations: number;
  promisesMade: string[];
  rememberedEvents: string[];
  lastRoomId: string;
  suspiciousOfPlayer: boolean;
}

export interface ConsequenceFlags {
  helpedEmilyCook: boolean;
  helpedEmilyClean: boolean;
  washed1945Linens: boolean;
  unlockedMasterKey: boolean;
  chemicalPuzzleSolved: boolean;
  chemicalBackfires: number;
  mazeEscaped: boolean;
  room316Escaped: boolean;
  changerOriginalFound: boolean;
  listenedTo1945Tape: boolean;
  confrontedSebastian: boolean;
  promisedMaryReturn: boolean;
  blackoutsSurvived: number;
  itemsTakenFromEmily: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  secret?: boolean;
}

export interface GameSaveState {
  version: number;
  currentMap: MapId;
  currentRoomId: string;
  playerPos: Vec3;
  playerYaw: number;
  stamina: number;
  torchOn: boolean;
  inventory: InventoryItem[];
  droppedItems: Array<{ item: InventoryItem; mapId: MapId; pos: Vec3 }>;
  collectedItemIds: string[];
  visitedRooms: string[];
  discoveredLoreIds: string[];
  unlockedAchievements: string[];
  mansionMood: MansionMood;
  moodIntensity: number; // 0-100 internal
  doorOverrides: Record<string, MapId>; // Dynamic door shifts
  hiddenRoomIds: string[]; // Disappearing rooms mechanic
  npcMemories: Record<NpcId, NpcMemory>;
  consequenceFlags: ConsequenceFlags;
  changerDestination: number; // 00, 01, 07, 13, 45, 1945
  playTimeSeconds: number;
  endingReached?: string | null;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  customization: CharacterCustomization;
  createdAt: string;
}

export interface RoomSummary {
  code: string;
  hostUsername: string;
  mapId: MapId;
  isPrivate: boolean;
  playerCount: number;
  maxPlayers: number;
}

export interface RemotePlayerState {
  userId: string;
  username: string;
  customization: CharacterCustomization;
  mapId: MapId;
  pos: Vec3;
  yaw: number;
  torchOn: boolean;
  isSpeaking?: boolean;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  solid: boolean;
}

export interface StairSlope {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  startY: number;
  endY: number;
  axis: 'x' | 'z';
}

export interface DoorNode {
  id: string;
  label: string;
  pos: Vec3;
  yaw: number;
  targetMap: MapId;
  targetSpawn?: Vec3;
  requiresItemId?: string;
  isFakeMirrorExit?: boolean;
  isTrueExit?: boolean;
  roomId: string;
}

export interface InteractableProp {
  id: string;
  kind:
    | 'pickup'
    | 'cupboard'
    | 'stove'
    | 'wash_tub'
    | 'cleaning_spot'
    | 'telephone'
    | 'radio'
    | 'clock'
    | 'typewriter'
    | 'photograph'
    | 'chem_bench'
    | 'elevator_dial'
    | 'switch'
    | 'chair'
    | 'npc';
  label: string;
  pos: Vec3;
  roomId: string;
  itemId?: string;
  loreId?: string;
  npcId?: NpcId;
  requiresItemId?: string;
  modelType: string;
}

export interface RoomZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export interface NpcScheduleSlot {
  startSec: number;
  endSec: number;
  roomId: string;
  pos: Vec3;
  activity: string;
}

export interface NpcRuntimeState {
  id: NpcId;
  name: string;
  role: string;
  currentMap: MapId;
  currentRoomId: string;
  pos: Vec3;
  targetPos: Vec3;
  yaw: number;
  activity: string;
  coatColor: number;
  accentColor: number;
  schedule: NpcScheduleSlot[];
}

export interface MapDefinition {
  id: MapId;
  title: string;
  subtitle: string;
  yearTag: string;
  spawn: Vec3;
  spawnYaw: number;
  ambientColor: number;
  fogColor: number;
  fogDensity: number;
  isOutdoorWeather?: boolean;
  rooms: RoomZone[];
  colliders: ColliderBox[];
  stairs: StairSlope[];
  doors: DoorNode[];
  interactables: InteractableProp[];
}

export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  displayName: 'Evelyn',
  coatColor: '#2c302e',
  lanternTint: '#f5d08a',
  archetype: 'sibling',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  musicEffectsVolume: 0.75,
  voiceVolume: 0.85,
  microphoneEnabled: false,
  cameraSensitivity: 1.0,
  cameraMode: 'first-person',
  graphicsQuality: 'high',
  touchControlsMode: 'auto',
  theme: 'dark-shade',
  language: 'en',
  safeMode: false,
  highContrastPrompts: false,
};

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: 'entered_1945',
    title: 'Echoes of 1945',
    description: 'Witness your first playable memory fragment of the mansion past.',
  },
  {
    id: 'house_servant',
    title: 'Domestic Routine',
    description: 'Cook at the hearth, clean the dining hall, and launder the 1945 linens.',
  },
  {
    id: 'mirror_breaker',
    title: 'Unreflected Path',
    description: 'Escape Map 1: The Maze through the genuine un-reflected doorway.',
  },
  {
    id: 'alchemist_1945',
    title: 'Formula of 1945',
    description: 'Synthesize the correct reagent solution in The Underground.',
  },
  {
    id: 'corridor_316',
    title: 'Beyond Door 316',
    description: 'Follow the true resonance out of the endless corridor of 316.',
  },
  {
    id: 'home_universe',
    title: 'Original Frequency',
    description: 'Identify and return to the original universe from The Changer rooftop.',
  },
  {
    id: 'reunited_mary',
    title: 'The Missing Sister',
    description: 'Uncover Mary and reach one of the mansion endings.',
  },
  {
    id: 'survived_blackout',
    title: 'Blind Reckoning',
    description: 'Navigate through a complete mansion blackout without freezing.',
  },
];
