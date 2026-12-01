export type ZoneTheme =
  | 'ufficio_base'
  | 'open_space'
  | 'sala_riunioni'
  | 'area_relax'
  | 'mensa'
  | 'archivio'
  | 'lab_tech'
  | 'palestra'
  | 'giardino'
  | 'garage'
  | 'auditorium'
  | 'direzione';

export type CardinalDir = 'N' | 'S' | 'E' | 'W';

export type PropMaterial =
  | 'ceramic'
  | 'paper'
  | 'plastic'
  | 'plant'
  | 'wood'
  | 'glass'
  | 'metal';

export type PropKind =
  // Tier 1
  | 'mug'
  | 'papers'
  | 'keyboard'
  | 'mouse'
  | 'small_plant'
  | 'pen_holder'
  // Tier 2
  | 'plate_stack'
  | 'lamp'
  | 'trash_bin'
  | 'cardboard_box'
  | 'stool'
  // Tier 3
  | 'office_chair'
  | 'monitor'
  | 'printer'
  | 'whiteboard'
  | 'projector'
  | 'dining_chair'
  | 'hydrant'
  // Tier 4
  | 'desk'
  | 'treadmill'
  | 'gate_wood_glass'
  // Tier 5
  | 'long_table'
  | 'bookcase'
  | 'sofa'
  | 'foosball'
  | 'coffee_machine'
  | 'bench'
  | 'garage_shelf'
  // Tier 6
  | 'vending_machine'
  | 'bar_counter'
  | 'fridge'
  | 'server_rack'
  | 'trophy'
  | 'gate_partition'
  // Tier 7
  | 'safe'
  | 'phone_booth'
  | 'scooter'
  | 'reinforced_door'
  // Tier 8
  | 'pillar'
  | 'car'
  // Tier 9
  | 'suv'
  | 'monument'
  // Tier 10
  | 'truck'
  | 'forklift';

export interface WallSegment {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  isHedge?: boolean;
}

export interface PropDefinition {
  id: string;
  kind: PropKind;
  label: string;
  roomIndex: number;
  tier: number; // 1..10
  xp: number;
  material: PropMaterial;
  x: number;
  y: number;
  z: number;
  rotY: number;
  radius: number;
  halfW: number;
  halfD: number;
  height: number;
  solid: boolean;
  colorHex: string;
  accentHex?: string;
  unlocksRoomIndex?: number;
  debrisCount?: number;
}

export interface RoomConnection {
  dir: CardinalDir;
  targetIndex: number;
  gateTier: number | null;
  gateId: string | null;
}

export interface RoomCell {
  index: number;
  gx: number;
  gz: number;
  theme: ZoneTheme;
  name: string;
  subtitle: string;
  floorColor: string;
  floorGrainColor: string;
  floorPattern: 'wood' | 'tile' | 'asphalt' | 'lawn';
  accentColor: string;
  isOutdoor: boolean;
  tierBand: number;
  connections: RoomConnection[];
  walls: WallSegment[];
  props: PropDefinition[];
}

export interface LevelThreshold {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  characterScale: number;
  smashRadius: number;
  moveSpeed: number;
}

export interface SaveState {
  version: number;
  worldSeed: number;
  xp: number;
  powerLevel: number;
  score: number;
  playerPos: { x: number; y: number; z: number };
  playerRotY: number;
  destroyedIds: string[];
  visitedRoomIndices: number[];
  unlockedRoomIndices: number[];
  musicMuted: boolean;
  sfxMuted: boolean;
  savedAt: number;
}

export interface SmashAttemptResult {
  outcome: 'smashed' | 'locked' | 'already_destroyed';
  requiredTier: number;
  xpGained: number;
  scoreGained: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  unlockedRoomIndex?: number;
}

export interface GameHudSnapshot {
  xp: number;
  powerLevel: number;
  levelTitle: string;
  levelProgress: number;
  xpToNext: number | null;
  score: number;
  destroyedCount: number;
  discoveredPropsCount: number;
  currentRoomIndex: number;
  currentRoomName: string;
  currentRoomSubtitle: string;
  visitedRoomsCount: number;
  unlockedRoomsCount: number;
}

export interface MapRoomSummary {
  index: number;
  gx: number;
  gz: number;
  theme: ZoneTheme;
  name: string;
  accentColor: string;
  isOutdoor: boolean;
  visited: boolean;
  unlocked: boolean;
  smashedProps: number;
  totalProps: number;
  connections: {
    dir: CardinalDir;
    targetIndex: number;
    targetVisited: boolean;
    gateTier: number | null;
    gateBroken: boolean;
  }[];
}
