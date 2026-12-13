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

export type CameraViewMode = 'standard' | 'first_person' | 'top_down';

export type WeaponId =
  | 'hammer'
  | 'crowbar'
  | 'sledgehammer'
  | 'double_axe'
  | 'chainsaw'
  | 'jackhammer'
  | 'flamethrower'
  | 'circular_saw'
  | 'drill'
  | 'rocket_launcher'
  | 'laser_sword'
  | 'seismic_maul'
  | 'sonic_hammer'
  | 'hydraulic_ram'
  | 'vibro_katana'
  | 'plasma_cannon'
  | 'cryo_disruptor'
  | 'gravity_maul'
  | 'emp_pulverizer'
  | 'orbital_laser';

export type WeaponAnimationStyle = 'swing' | 'thrust' | 'spin' | 'flame' | 'slam';

export interface WeaponDefinition {
  id: WeaponId;
  level: number;
  baseLevel: number;
  name: string;
  shortLabel: string;
  style: WeaponAnimationStyle;
  accentColor: string;
  flashColor: string;
  shockwaveColor: string;
  shockwaveRings: number;
  chaosScale: number;
  scale: number;
  isSparkling: boolean;
  imagePath: string;
}

export type NpcDifficulty = 'low' | 'medium' | 'high' | 'director' | 'cyber' | 'galactic';

export interface NpcArchetypeSpec {
  difficulty: NpcDifficulty;
  tier: number;
  maxHp: number;
  xp: number;
  label: string;
  speed: number;
  radius: number;
  colorHex: string;
  accentHex: string;
  scale: number;
  description: string;
  imagePath: string;
}

export interface NpcDefinition {
  id: string;
  roomIndex: number;
  difficulty: NpcDifficulty;
  tier: number;
  maxHp: number;
  xp: number;
  label: string;
  speed: number;
  radius: number;
  startX: number;
  startZ: number;
  colorHex: string;
  accentHex: string;
  scale: number;
}

export interface WallSegment {
  id: string;
  edge: CardinalDir;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  isHedge?: boolean;
  tier: number;
  maxHp: number;
  xp: number;
  label: string;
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
  npcs: NpcDefinition[];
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
  destroyedWallIds: string[];
  destroyedNpcIds: string[];
  wallHpMap: Record<string, number>;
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
  destroyedPropsCount: number;
  destroyedWallsCount: number;
  destroyedNpcsCount: number;
  discoveredPropsCount: number;
  currentRoomIndex: number;
  currentRoomName: string;
  currentRoomSubtitle: string;
  visitedRoomsCount: number;
  unlockedRoomsCount: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponAccentColor: string;
  isWeaponSparkling: boolean;
}

export interface BreakdownPropLevelEntry {
  tier: number;
  count: number;
}

export interface BreakdownPropTypeEntry {
  label: string;
  tier: number;
  count: number;
}

export interface BreakdownNpcLevelEntry {
  tier: number;
  label: string;
  count: number;
}

export interface BreakdownWallEntry {
  kind: 'wall' | 'gate';
  label: string;
  tier: number;
  count: number;
}

export interface DestroyedBreakdown {
  total: number;
  propsTotal: number;
  npcsTotal: number;
  wallsTotal: number;
  propsByLevel: BreakdownPropLevelEntry[];
  propsByType: BreakdownPropTypeEntry[];
  npcsByLevel: BreakdownNpcLevelEntry[];
  wallsByTypeLevel: BreakdownWallEntry[];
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
  brokenWallsCount: number;
  aliveNpcsCount: number;
  connections: {
    dir: CardinalDir;
    targetIndex: number;
    targetVisited: boolean;
    gateTier: number | null;
    gateBroken: boolean;
  }[];
}
