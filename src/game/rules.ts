import { generateWorldSeed } from './prng';
import type {
  BreakdownNpcLevelEntry,
  BreakdownPropLevelEntry,
  BreakdownPropTypeEntry,
  BreakdownWallEntry,
  CameraViewMode,
  DestroyedBreakdown,
  GameHudSnapshot,
  LevelThreshold,
  NpcDefinition,
  PropDefinition,
  SaveState,
  SmashAttemptResult,
  WallSegment,
  WeaponDefinition,
} from './types';
import {
  ROOM_SIZE,
  clampPositionInsideRooms,
  findRoomIndexAtPosition,
  getRoomIndexAtPosition,
  isExteriorBoundaryWall,
  type WorldGraph,
} from './worldGen';

export const SAVE_STORAGE_KEY = 'ufficio_smash_save_v2';

export const MIN_CAMERA_ZOOM = 0.42;
export const MAX_CAMERA_ZOOM = 2.35;
export const DEFAULT_CAMERA_ZOOM = 1.0;

export const MIN_MAP_ZOOM = 0.08;
export const MAX_MAP_ZOOM = 5.0;

const BASE_LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, title: 'Principiante', minXp: 0, nextXp: 260, characterScale: 1.0, smashRadius: 1.05, moveSpeed: 7.4 },
  { level: 2, title: 'Apprendista', minXp: 260, nextXp: 720, characterScale: 1.12, smashRadius: 1.18, moveSpeed: 7.8 },
  { level: 3, title: 'Impiegato', minXp: 720, nextXp: 1500, characterScale: 1.24, smashRadius: 1.32, moveSpeed: 8.2 },
  { level: 4, title: 'Caporeparto', minXp: 1500, nextXp: 2600, characterScale: 1.36, smashRadius: 1.48, moveSpeed: 8.6 },
  { level: 5, title: 'Manager', minXp: 2600, nextXp: 4100, characterScale: 1.48, smashRadius: 1.62, moveSpeed: 9.0 },
  { level: 6, title: 'Direttore', minXp: 4100, nextXp: 6000, characterScale: 1.6, smashRadius: 1.78, moveSpeed: 9.4 },
  { level: 7, title: 'Vicepresidente', minXp: 6000, nextXp: 8500, characterScale: 1.72, smashRadius: 1.92, moveSpeed: 9.8 },
  { level: 8, title: 'CEO', minXp: 8500, nextXp: 11800, characterScale: 1.84, smashRadius: 2.08, moveSpeed: 10.2 },
  { level: 9, title: 'Magnate', minXp: 11800, nextXp: 16000, characterScale: 1.96, smashRadius: 2.24, moveSpeed: 10.6 },
  { level: 10, title: 'Colosso', minXp: 16000, nextXp: 21500, characterScale: 2.08, smashRadius: 2.4, moveSpeed: 11.0 },
  { level: 11, title: 'Titano Aziendale', minXp: 21500, nextXp: 28000, characterScale: 2.2, smashRadius: 2.55, moveSpeed: 11.4 },
  { level: 12, title: 'Leggenda Aziendale', minXp: 28000, nextXp: 35500, characterScale: 2.32, smashRadius: 2.7, moveSpeed: 11.8 },
];

const EXTRA_LEVEL_TITLES: Record<number, string> = {
  13: 'Campione Sonico',
  14: 'Sfonda-Reparti',
  15: 'Maestro Vibro',
  16: 'Dominatore al Plasma',
  17: 'Signore del Gelo',
  18: 'Arciduca Gravitazionale',
  19: 'Imperatore EMP',
  20: 'Supremo Orbitale',
  21: 'Sfavillante I',
  22: 'Sfavillante II',
  23: 'Sfavillante III',
  24: 'Sfavillante IV',
  25: 'Sfavillante V',
  26: 'Astro Demolitore',
  27: 'Supernova Aziendale',
  28: 'Flagello Dorato',
  29: 'Cometa Sfondamuri',
  30: 'Sovrano Sfavillante',
  31: 'Avatar Turbolento',
  32: 'Furia Prismatica',
  33: 'Tempesta Diamante',
  34: 'Incudine Celestiale',
  35: 'Vortice Solare',
  36: 'Meteora Scintillante',
  37: 'Cataclisma Glaciale',
  38: 'Singolarità d’Oro',
  39: 'Dio del Tuono EMP',
  40: 'Leggenda Infinita',
};

function buildAllLevelThresholds(): LevelThreshold[] {
  const list: LevelThreshold[] = [...BASE_LEVEL_THRESHOLDS];
  let curMinXp = 35500;
  for (let lvl = 13; lvl <= 40; lvl++) {
    const step = 7500 + (lvl - 13) * 500;
    const nextXp = curMinXp + step;
    const extra = lvl - 12;
    list.push({
      level: lvl,
      title: EXTRA_LEVEL_TITLES[lvl] ?? `Campione Lv.${lvl}`,
      minXp: curMinXp,
      nextXp,
      characterScale: +Math.min(2.85, 2.32 + extra * 0.02).toFixed(3),
      smashRadius: +Math.min(3.65, 2.7 + extra * 0.034).toFixed(3),
      moveSpeed: +Math.min(13.8, 11.8 + extra * 0.07).toFixed(3),
    });
    curMinXp = nextXp;
  }
  return list;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = buildAllLevelThresholds();

const LEVEL_40_MIN_XP = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1].minXp;
const LEVEL_40_NEXT_XP = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1].nextXp ?? LEVEL_40_MIN_XP + 21000;
const INFINITE_STEP_XP = LEVEL_40_NEXT_XP - LEVEL_40_MIN_XP;

export const DEFAULT_SPAWN = { x: -4.5, y: 0, z: 0 };

function weaponImagePath(level: number): string {
  return `./screenshots/weapons/weapon-${String(level).padStart(2, '0')}.png`;
}

export const BASE_WEAPON_CATALOG: WeaponDefinition[] = [
  {
    id: 'hammer',
    level: 1,
    baseLevel: 1,
    name: 'Martello da Carpentiere',
    shortLabel: 'Martello',
    style: 'swing',
    accentColor: '#ea580c',
    flashColor: '#fde047',
    shockwaveColor: '#fb923c',
    shockwaveRings: 1,
    chaosScale: 1.0,
    scale: 1.0,
    isSparkling: false,
    imagePath: weaponImagePath(1),
  },
  {
    id: 'crowbar',
    level: 2,
    baseLevel: 2,
    name: 'Piede di Porco Pesante',
    shortLabel: 'Piede di Porco',
    style: 'swing',
    accentColor: '#dc2626',
    flashColor: '#facc15',
    shockwaveColor: '#f97316',
    shockwaveRings: 1,
    chaosScale: 1.18,
    scale: 1.08,
    isSparkling: false,
    imagePath: weaponImagePath(2),
  },
  {
    id: 'sledgehammer',
    level: 3,
    baseLevel: 3,
    name: 'Mazza da Demolizione',
    shortLabel: 'Mazza a 2 Mani',
    style: 'slam',
    accentColor: '#10b981',
    flashColor: '#fef08a',
    shockwaveColor: '#f59e0b',
    shockwaveRings: 2,
    chaosScale: 1.4,
    scale: 1.18,
    isSparkling: false,
    imagePath: weaponImagePath(3),
  },
  {
    id: 'double_axe',
    level: 4,
    baseLevel: 4,
    name: 'Ascia da Pompiere Doppia',
    shortLabel: 'Ascia Doppia',
    style: 'swing',
    accentColor: '#8b5cf6',
    flashColor: '#fb7185',
    shockwaveColor: '#ef4444',
    shockwaveRings: 2,
    chaosScale: 1.55,
    scale: 1.22,
    isSparkling: false,
    imagePath: weaponImagePath(4),
  },
  {
    id: 'chainsaw',
    level: 5,
    baseLevel: 5,
    name: 'Motosega Gigante',
    shortLabel: 'Motosega',
    style: 'spin',
    accentColor: '#f97316',
    flashColor: '#fde047',
    shockwaveColor: '#fb923c',
    shockwaveRings: 2,
    chaosScale: 1.75,
    scale: 1.26,
    isSparkling: false,
    imagePath: weaponImagePath(5),
  },
  {
    id: 'jackhammer',
    level: 6,
    baseLevel: 6,
    name: 'Martello Pneumaticone',
    shortLabel: 'Pneumatico',
    style: 'thrust',
    accentColor: '#eab308',
    flashColor: '#fef08a',
    shockwaveColor: '#f59e0b',
    shockwaveRings: 2,
    chaosScale: 1.9,
    scale: 1.28,
    isSparkling: false,
    imagePath: weaponImagePath(6),
  },
  {
    id: 'flamethrower',
    level: 7,
    baseLevel: 7,
    name: 'Lanciafiamme Devastante',
    shortLabel: 'Lanciafiamme',
    style: 'flame',
    accentColor: '#ef4444',
    flashColor: '#ff6b00',
    shockwaveColor: '#ef4444',
    shockwaveRings: 2,
    chaosScale: 2.15,
    scale: 1.32,
    isSparkling: false,
    imagePath: weaponImagePath(7),
  },
  {
    id: 'circular_saw',
    level: 8,
    baseLevel: 8,
    name: 'Sega Circolare Turbo',
    shortLabel: 'Sega Turbo',
    style: 'spin',
    accentColor: '#06b6d4',
    flashColor: '#67e8f9',
    shockwaveColor: '#38bdf8',
    shockwaveRings: 2,
    chaosScale: 2.3,
    scale: 1.35,
    isSparkling: false,
    imagePath: weaponImagePath(8),
  },
  {
    id: 'drill',
    level: 9,
    baseLevel: 9,
    name: 'Trivella Sfondamuri',
    shortLabel: 'Trivella',
    style: 'spin',
    accentColor: '#14b8a6',
    flashColor: '#fde047',
    shockwaveColor: '#14b8a6',
    shockwaveRings: 3,
    chaosScale: 2.5,
    scale: 1.38,
    isSparkling: false,
    imagePath: weaponImagePath(9),
  },
  {
    id: 'rocket_launcher',
    level: 10,
    baseLevel: 10,
    name: 'Lanciarazzi Aziendale',
    shortLabel: 'Lanciarazzi',
    style: 'flame',
    accentColor: '#f59e0b',
    flashColor: '#ff4500',
    shockwaveColor: '#f97316',
    shockwaveRings: 3,
    chaosScale: 2.75,
    scale: 1.42,
    isSparkling: false,
    imagePath: weaponImagePath(10),
  },
  {
    id: 'laser_sword',
    level: 11,
    baseLevel: 11,
    name: 'Spada Laser Iper-Ruggente',
    shortLabel: 'Spada Laser',
    style: 'swing',
    accentColor: '#a855f7',
    flashColor: '#f0abfc',
    shockwaveColor: '#c084fc',
    shockwaveRings: 3,
    chaosScale: 2.95,
    scale: 1.45,
    isSparkling: false,
    imagePath: weaponImagePath(11),
  },
  {
    id: 'seismic_maul',
    level: 12,
    baseLevel: 12,
    name: 'Maglio Sismico Cosmico',
    shortLabel: 'Maglio Cosmico',
    style: 'slam',
    accentColor: '#f43f5e',
    flashColor: '#38bdf8',
    shockwaveColor: '#f43f5e',
    shockwaveRings: 3,
    chaosScale: 3.25,
    scale: 1.5,
    isSparkling: false,
    imagePath: weaponImagePath(12),
  },
  {
    id: 'sonic_hammer',
    level: 13,
    baseLevel: 13,
    name: 'Martello Sonico Risonante',
    shortLabel: 'Martello Sonico',
    style: 'swing',
    accentColor: '#0ea5e9',
    flashColor: '#7dd3fc',
    shockwaveColor: '#0284c7',
    shockwaveRings: 3,
    chaosScale: 3.4,
    scale: 1.52,
    isSparkling: false,
    imagePath: weaponImagePath(13),
  },
  {
    id: 'hydraulic_ram',
    level: 14,
    baseLevel: 14,
    name: 'Ariete Idraulico Sfondatutto',
    shortLabel: 'Ariete Idraulico',
    style: 'thrust',
    accentColor: '#d97706',
    flashColor: '#fde68a',
    shockwaveColor: '#f59e0b',
    shockwaveRings: 3,
    chaosScale: 3.55,
    scale: 1.55,
    isSparkling: false,
    imagePath: weaponImagePath(14),
  },
  {
    id: 'vibro_katana',
    level: 15,
    baseLevel: 15,
    name: 'Katana Vibro-Neon',
    shortLabel: 'Katana Neon',
    style: 'swing',
    accentColor: '#10b981',
    flashColor: '#6ee7b7',
    shockwaveColor: '#34d399',
    shockwaveRings: 3,
    chaosScale: 3.7,
    scale: 1.58,
    isSparkling: false,
    imagePath: weaponImagePath(15),
  },
  {
    id: 'plasma_cannon',
    level: 16,
    baseLevel: 16,
    name: 'Cannone al Plasma Aziendale',
    shortLabel: 'Cannone Plasma',
    style: 'flame',
    accentColor: '#7c3aed',
    flashColor: '#c4b5fd',
    shockwaveColor: '#8b5cf6',
    shockwaveRings: 3,
    chaosScale: 3.85,
    scale: 1.6,
    isSparkling: false,
    imagePath: weaponImagePath(16),
  },
  {
    id: 'cryo_disruptor',
    level: 17,
    baseLevel: 17,
    name: 'Disgregatore Criogenico',
    shortLabel: 'Criogenico',
    style: 'flame',
    accentColor: '#06b6d4',
    flashColor: '#cffafe',
    shockwaveColor: '#22d3ee',
    shockwaveRings: 3,
    chaosScale: 4.0,
    scale: 1.62,
    isSparkling: false,
    imagePath: weaponImagePath(17),
  },
  {
    id: 'gravity_maul',
    level: 18,
    baseLevel: 18,
    name: 'Maglio Gravitazionale',
    shortLabel: 'Maglio Gravità',
    style: 'slam',
    accentColor: '#4f46e5',
    flashColor: '#a5b4fc',
    shockwaveColor: '#6366f1',
    shockwaveRings: 3,
    chaosScale: 4.15,
    scale: 1.65,
    isSparkling: false,
    imagePath: weaponImagePath(18),
  },
  {
    id: 'emp_pulverizer',
    level: 19,
    baseLevel: 19,
    name: 'Polverizzatore EMP',
    shortLabel: 'Mazza EMP',
    style: 'spin',
    accentColor: '#eab308',
    flashColor: '#fef08a',
    shockwaveColor: '#38bdf8',
    shockwaveRings: 3,
    chaosScale: 4.3,
    scale: 1.68,
    isSparkling: false,
    imagePath: weaponImagePath(19),
  },
  {
    id: 'orbital_laser',
    level: 20,
    baseLevel: 20,
    name: 'Laser Orbitale Tascabile',
    shortLabel: 'Laser Orbitale',
    style: 'flame',
    accentColor: '#e11d48',
    flashColor: '#fda4af',
    shockwaveColor: '#fbbf24',
    shockwaveRings: 3,
    chaosScale: 4.45,
    scale: 1.7,
    isSparkling: false,
    imagePath: weaponImagePath(20),
  },
];

export const WEAPON_CATALOG: WeaponDefinition[] = [
  ...BASE_WEAPON_CATALOG,
  ...BASE_WEAPON_CATALOG.map((base, idx) => {
    const level = 21 + idx;
    return {
      ...base,
      level,
      baseLevel: base.level,
      name: `${base.name} Sfavillante`,
      shortLabel: `${base.shortLabel} ★`,
      flashColor: '#fef08a',
      shockwaveColor: '#fbbf24',
      shockwaveRings: Math.min(4, base.shockwaveRings + 1),
      chaosScale: +(4.65 + idx * 0.16).toFixed(2),
      scale: +(base.scale * 1.5).toFixed(3),
      isSparkling: true,
      imagePath: weaponImagePath(level),
    };
  }),
];

export function getWeaponForLevel(powerLevel: number): WeaponDefinition {
  const idx = Math.max(0, Math.min(WEAPON_CATALOG.length - 1, Math.floor(powerLevel) - 1));
  return WEAPON_CATALOG[idx];
}

export function getLevelFromXp(xp: number): number {
  if (xp < LEVEL_40_NEXT_XP) {
    let lvl = 1;
    for (const t of LEVEL_THRESHOLDS) {
      if (xp >= t.minXp) lvl = t.level;
    }
    return lvl;
  }
  const extra = Math.floor((xp - LEVEL_40_NEXT_XP) / INFINITE_STEP_XP);
  return 41 + extra;
}

export function getLevelInfo(level: number): LevelThreshold {
  if (level <= LEVEL_THRESHOLDS.length) {
    const idx = Math.max(0, level - 1);
    return LEVEL_THRESHOLDS[idx];
  }
  const extra = level - 40;
  const minXp = LEVEL_40_NEXT_XP + (extra - 1) * INFINITE_STEP_XP;
  return {
    level,
    title: `Leggenda Infinita +${extra}`,
    minXp,
    nextXp: minXp + INFINITE_STEP_XP,
    characterScale: 2.85,
    smashRadius: Math.min(4.0, 3.65 + extra * 0.04),
    moveSpeed: Math.min(14.5, 13.8 + extra * 0.08),
  };
}

export function getLevelProgressRatio(xp: number): {
  ratio: number;
  xpToNext: number | null;
} {
  const level = getLevelFromXp(xp);
  const info = getLevelInfo(level);
  if (info.nextXp === null) {
    return { ratio: 1, xpToNext: null };
  }
  const span = Math.max(1, info.nextXp - info.minXp);
  const ratio = Math.max(0, Math.min(1, (xp - info.minXp) / span));
  return { ratio, xpToNext: Math.max(0, info.nextXp - xp) };
}

export function canSmashProp(playerLevel: number, propTier: number): boolean {
  return playerLevel >= propTier;
}

export function resolveSmashAttempt(
  state: Pick<SaveState, 'xp' | 'powerLevel' | 'score' | 'destroyedIds'>,
  prop: PropDefinition,
): SmashAttemptResult {
  if (state.destroyedIds.includes(prop.id)) {
    return {
      outcome: 'already_destroyed',
      requiredTier: prop.tier,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }

  if (!canSmashProp(state.powerLevel, prop.tier)) {
    return {
      outcome: 'locked',
      requiredTier: prop.tier,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }

  const xpGained = prop.xp;
  const scoreGained = prop.xp * 10;
  const newXp = state.xp + xpGained;
  const newLevel = getLevelFromXp(newXp);

  return {
    outcome: 'smashed',
    requiredTier: prop.tier,
    xpGained,
    scoreGained,
    newXp,
    newLevel,
    leveledUp: newLevel > state.powerLevel,
    unlockedRoomIndex: prop.unlocksRoomIndex,
  };
}

export function createInitialSaveState(worldSeed = generateWorldSeed()): SaveState {
  return {
    version: 2,
    worldSeed,
    xp: 0,
    powerLevel: 1,
    score: 0,
    playerPos: { ...DEFAULT_SPAWN },
    playerRotY: Math.PI / 2,
    destroyedIds: [],
    destroyedWallIds: [],
    destroyedNpcIds: [],
    wallHpMap: {},
    visitedRoomIndices: [0],
    unlockedRoomIndices: [0],
    musicMuted: false,
    sfxMuted: false,
    savedAt: Date.now(),
  };
}

export function serializeSaveState(state: SaveState): string {
  return JSON.stringify(state);
}

export function parseSaveState(raw: string | null): SaveState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.worldSeed !== 'number' ||
      !Number.isFinite(parsed.worldSeed) ||
      parsed.worldSeed <= 0
    ) {
      return null;
    }

    const xp =
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0
        ? parsed.xp
        : 0;
    const score =
      typeof parsed.score === 'number' && Number.isFinite(parsed.score) && parsed.score >= 0
        ? parsed.score
        : 0;
    const powerLevel = getLevelFromXp(xp);

    const pos = parsed.playerPos;
    const validPos =
      pos &&
      typeof pos.x === 'number' &&
      Number.isFinite(pos.x) &&
      typeof pos.z === 'number' &&
      Number.isFinite(pos.z)
        ? { x: pos.x, y: 0, z: pos.z }
        : { ...DEFAULT_SPAWN };

    const destroyedIds = Array.isArray(parsed.destroyedIds)
      ? parsed.destroyedIds.filter((id): id is string => typeof id === 'string')
      : [];

    const destroyedWallIds = Array.isArray(parsed.destroyedWallIds)
      ? parsed.destroyedWallIds.filter((id): id is string => typeof id === 'string')
      : [];

    const destroyedNpcIds = Array.isArray(parsed.destroyedNpcIds)
      ? parsed.destroyedNpcIds.filter((id): id is string => typeof id === 'string')
      : [];

    const wallHpMap: Record<string, number> = {};
    if (parsed.wallHpMap && typeof parsed.wallHpMap === 'object') {
      for (const [k, v] of Object.entries(parsed.wallHpMap)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          wallHpMap[k] = v;
        }
      }
    }

    const visitedSet = new Set<number>([0]);
    if (Array.isArray(parsed.visitedRoomIndices)) {
      for (const idx of parsed.visitedRoomIndices) {
        if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) {
          visitedSet.add(idx);
        }
      }
    }

    const unlockedSet = new Set<number>([0]);
    if (Array.isArray(parsed.unlockedRoomIndices)) {
      for (const idx of parsed.unlockedRoomIndices) {
        if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0) {
          unlockedSet.add(idx);
        }
      }
    }

    return {
      version: 2,
      worldSeed: Math.floor(parsed.worldSeed),
      xp,
      powerLevel,
      score,
      playerPos: validPos,
      playerRotY:
        typeof parsed.playerRotY === 'number' && Number.isFinite(parsed.playerRotY)
          ? parsed.playerRotY
          : Math.PI / 2,
      destroyedIds,
      destroyedWallIds,
      destroyedNpcIds,
      wallHpMap,
      visitedRoomIndices: Array.from(visitedSet),
      unlockedRoomIndices: Array.from(unlockedSet),
      musicMuted: Boolean(parsed.musicMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export interface AABBBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function wallToAABB(w: WallSegment): AABBBox {
  return {
    minX: w.x - w.w / 2,
    maxX: w.x + w.w / 2,
    minZ: w.z - w.d / 2,
    maxZ: w.z + w.d / 2,
  };
}

export function wallsToAABBs(walls: WallSegment[]): AABBBox[] {
  return walls.map(wallToAABB);
}

export function propToAABB(prop: PropDefinition): AABBBox {
  const cos = Math.abs(Math.cos(prop.rotY));
  const sin = Math.abs(Math.sin(prop.rotY));
  const hw = prop.halfW * cos + prop.halfD * sin;
  const hd = prop.halfW * sin + prop.halfD * cos;
  return {
    minX: prop.x - hw,
    maxX: prop.x + hw,
    minZ: prop.z - hd,
    maxZ: prop.z + hd,
  };
}

export function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  box: AABBBox,
): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      collided: true,
    };
  }

  const leftPen = x - box.minX;
  const rightPen = box.maxX - x;
  const topPen = z - box.minZ;
  const bottomPen = box.maxZ - z;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: box.minX - radius, z, collided: true };
  if (minPen === rightPen) return { x: box.maxX + radius, z, collided: true };
  if (minPen === topPen) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

export function ensureSafePlayerPosition(
  graph: WorldGraph,
  state: Pick<
    SaveState,
    'playerPos' | 'visitedRoomIndices' | 'destroyedIds' | 'destroyedWallIds' | 'powerLevel'
  >,
): { x: number; y: number; z: number } {
  const levelInfo = getLevelInfo(state.powerLevel);
  const radius = 0.44 * levelInfo.characterScale;
  const destroyedProps = new Set(state.destroyedIds);
  const destroyedWalls = new Set(state.destroyedWallIds);

  const isSpotFree = (roomIdx: number, px: number, pz: number): boolean => {
    const room = graph.rooms[roomIdx];
    if (!room) return false;
    for (const w of room.walls) {
      const broken = !isExteriorBoundaryWall(graph, room, w.edge) && destroyedWalls.has(w.id);
      if (broken) continue;
      if (resolveCircleAABB(px, pz, radius, wallToAABB(w)).collided) {
        return false;
      }
    }
    for (const p of room.props) {
      if (!p.solid || p.y > 0 || destroyedProps.has(p.id)) continue;
      if (resolveCircleAABB(px, pz, radius, propToAABB(p)).collided) {
        return false;
      }
    }
    return true;
  };

  const currentIdx = findRoomIndexAtPosition(graph, state.playerPos.x, state.playerPos.z);
  if (currentIdx !== null) {
    const room = graph.rooms[currentIdx];
    let px = state.playerPos.x;
    let pz = state.playerPos.z;
    const clamped = clampPositionInsideRooms(graph, px, pz, radius, px, pz);
    px = clamped.x;
    pz = clamped.z;
    // Push cleanly out of any intact walls (e.g., exterior perimeter walls)
    for (const w of room.walls) {
      const broken = !isExteriorBoundaryWall(graph, room, w.edge) && destroyedWalls.has(w.id);
      if (broken) continue;
      const col = resolveCircleAABB(px, pz, radius, wallToAABB(w));
      px = col.x;
      pz = col.z;
    }
    if (findRoomIndexAtPosition(graph, px, pz) !== null) {
      return { x: px, y: 0, z: pz };
    }
  }

  // Fallback for out-of-bounds saves: place safely inside the most recent valid visited room
  let fallbackIdx = 0;
  for (let i = state.visitedRoomIndices.length - 1; i >= 0; i--) {
    const candidate = state.visitedRoomIndices[i];
    if (graph.rooms[candidate]) {
      fallbackIdx = candidate;
      break;
    }
  }

  const targetRoom = graph.rooms[fallbackIdx] ?? graph.rooms[0];
  if (!targetRoom) return { ...DEFAULT_SPAWN };

  if (targetRoom.index === 0 && isSpotFree(0, DEFAULT_SPAWN.x, DEFAULT_SPAWN.z)) {
    return { ...DEFAULT_SPAWN };
  }

  const cx = targetRoom.gx * ROOM_SIZE;
  const cz = targetRoom.gz * ROOM_SIZE;
  const offsets: Array<[number, number]> = [
    [0, 0],
    [-4.5, 0],
    [4.5, 0],
    [0, -4.5],
    [0, 4.5],
    [-2.5, -2.5],
    [2.5, 2.5],
    [-2.5, 2.5],
    [2.5, -2.5],
    [-6.5, 0],
    [6.5, 0],
  ];
  for (const [ox, oz] of offsets) {
    const tx = cx + ox;
    const tz = cz + oz;
    if (isSpotFree(targetRoom.index, tx, tz)) {
      return { x: tx, y: 0, z: tz };
    }
  }

  return { x: cx, y: 0, z: cz };
}

export function computeCameraOrbitOffset(
  cameraYaw: number,
  distance: number,
): { offsetX: number; offsetZ: number; forwardX: number; forwardZ: number } {
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  return {
    offsetX: sin * distance,
    offsetZ: cos * distance,
    forwardX: -sin,
    forwardZ: -cos,
  };
}

export function computeCameraRelativeMove(
  inputForward: number,
  inputRight: number,
  cameraYaw: number,
): { moveX: number; moveZ: number } {
  if (inputForward === 0 && inputRight === 0) {
    return { moveX: 0, moveZ: 0 };
  }
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  const forwardX = -sin;
  const forwardZ = -cos;
  const rightX = cos;
  const rightZ = -sin;

  const rawX = forwardX * inputForward + rightX * inputRight;
  const rawZ = forwardZ * inputForward + rightZ * inputRight;
  const len = Math.hypot(rawX, rawZ) || 1;
  return {
    moveX: rawX / len,
    moveZ: rawZ / len,
  };
}

export function computeContextualControls(
  keys: ReadonlySet<string>,
  _viewMode: CameraViewMode = 'standard',
): { inputForward: number; inputRight: number; yawTurn: number } {
  let inputForward = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;

  // Unified across all views: A/Left rotate left, D/Right rotate right, Q strafe left, E strafe right
  let yawTurn = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) yawTurn += 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) yawTurn -= 1;

  let inputRight = 0;
  if (keys.has('KeyQ')) inputRight -= 1;
  if (keys.has('KeyE')) inputRight += 1;
  return { inputForward, inputRight, yawTurn };
}

export function detectTouchMobileEnvironment(params: {
  hasCoarsePointer: boolean;
  maxTouchPoints: number;
  innerWidth: number;
  innerHeight: number;
  userAgent: string;
}): boolean {
  if (params.hasCoarsePointer) return true;
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(params.userAgent)) {
    return true;
  }
  return params.maxTouchPoints > 0 && Math.min(params.innerWidth, params.innerHeight) <= 900;
}

export function computeTouchDragControls(
  dx: number,
  dy: number,
  viewMode: CameraViewMode,
  maxRadius = 52,
  deadzone = 6,
): { inputForward: number; inputRight: number; yawTurn: number; magnitude: number } {
  const dist = Math.hypot(dx, dy);
  if (dist <= deadzone || maxRadius <= deadzone) {
    return { inputForward: 0, inputRight: 0, yawTurn: 0, magnitude: 0 };
  }
  const clamped = Math.min(1, (dist - deadzone) / (maxRadius - deadzone));
  const nx = (dx / dist) * clamped;
  const ny = (dy / dist) * clamped;

  if (viewMode === 'first_person') {
    // Dragging up/down walks forward/backward; dragging left/right rotates view smoothly
    return {
      inputForward: -ny,
      inputRight: 0,
      yawTurn: -nx * 1.15,
      magnitude: clamped,
    };
  }

  // Standard 3rd person: full 360-degree camera-relative steering via press-and-drag
  return {
    inputForward: -ny,
    inputRight: nx,
    yawTurn: 0,
    magnitude: clamped,
  };
}

export function formatVideoModeLabel(params: {
  hasWebGL: boolean;
  isWebGL2?: boolean;
  isSoftwareGl?: boolean;
}): string {
  if (!params.hasWebGL) {
    return 'Software 3D (Canvas 2D)';
  }
  if (params.isSoftwareGl) {
    return params.isWebGL2 ? 'WebGL 2 (Software)' : 'WebGL (Software)';
  }
  return params.isWebGL2 ? 'WebGL 2' : 'WebGL';
}

export function computeAimDirection(
  fromX: number,
  fromZ: number,
  targetX: number,
  targetZ: number,
): { dirX: number; dirZ: number; rotY: number } | null {
  const dx = targetX - fromX;
  const dz = targetZ - fromZ;
  const len = Math.hypot(dx, dz);
  if (len <= 0.12) return null;
  const dirX = dx / len;
  const dirZ = dz / len;
  return {
    dirX,
    dirZ,
    rotY: Math.atan2(dirX, dirZ),
  };
}

export function clampCameraZoom(zoomScale: number): number {
  return Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoomScale));
}

export function stepCameraZoom(currentScale: number, delta: number): number {
  // Negative delta = zoom in (closer camera), positive delta = zoom out (farther camera)
  return clampCameraZoom(+(currentScale + delta).toFixed(3));
}

export function toggleCameraViewMode(current: CameraViewMode): CameraViewMode {
  if (current === 'standard') return 'first_person';
  if (current === 'first_person') return 'top_down';
  return 'standard';
}

export function computeTopDownCameraTransform(
  playerX: number,
  playerZ: number,
  characterScale: number,
  cameraYaw: number,
  cameraZoom: number,
): {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
} {
  const camHeight = (21.5 + (characterScale - 1) * 4.5) * cameraZoom;
  const camDist = (2.9 + (characterScale - 1) * 0.6) * cameraZoom;
  const orbit = computeCameraOrbitOffset(cameraYaw, camDist);
  return {
    camX: playerX + orbit.offsetX,
    camY: camHeight,
    camZ: playerZ + orbit.offsetZ,
    lookX: playerX,
    lookY: 0.4 * characterScale,
    lookZ: playerZ,
  };
}

export function computeFirstPersonCameraTransform(
  playerX: number,
  playerZ: number,
  characterScale: number,
  cameraYaw: number,
  cameraPitch: number,
): {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
} {
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  const forwardX = -sin;
  const forwardZ = -cos;
  const pitchClamped = Math.max(-0.55, Math.min(0.45, cameraPitch));
  const cosPitch = Math.cos(pitchClamped);
  const sinPitch = Math.sin(pitchClamped);

  const eyeY = 1.06 * characterScale;
  const camX = playerX + forwardX * 0.16 * characterScale;
  const camZ = playerZ + forwardZ * 0.16 * characterScale;

  return {
    camX,
    camY: eyeY,
    camZ,
    lookX: camX + forwardX * cosPitch * 8,
    lookY: eyeY + sinPitch * 8,
    lookZ: camZ + forwardZ * cosPitch * 8,
  };
}

export function clampMapZoom(zoom: number): number {
  return Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, zoom));
}

export function computeResponsiveMapViewBox(
  containerWidth: number,
  containerHeight: number,
  windowWidth: number,
  windowHeight: number,
): { minX: number; minY: number; width: number; height: number; baseScale: number } {
  const safeW = Math.max(320, containerWidth || windowWidth || 800);
  const safeH = Math.max(220, containerHeight || windowHeight || 520);
  const refMin = Math.max(360, Math.min(windowWidth || safeW, windowHeight || safeH));
  const baseScale = Math.max(0.62, Math.min(1.35, refMin / 820));
  const vbW = safeW / baseScale;
  const vbH = safeH / baseScale;
  return {
    minX: -vbW / 2,
    minY: -vbH / 2,
    width: vbW,
    height: vbH,
    baseScale,
  };
}

export function computeSmashDamage(powerLevel: number, isDashing: boolean): number {
  const sparklingBonus = powerLevel >= 21 ? (powerLevel - 20) * 16 : 0;
  const base = 75 + powerLevel * 30 + sparklingBonus;
  return Math.round(base * (isDashing ? 1.85 : 1.0));
}

export interface EntityHitResult {
  outcome: 'locked' | 'damaged' | 'destroyed';
  damage: number;
  remainingHp: number;
  xpGained: number;
  scoreGained: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
}

export function resolveWallHitAttempt(
  state: Pick<SaveState, 'xp' | 'powerLevel'>,
  wall: Pick<WallSegment, 'tier' | 'maxHp' | 'xp'>,
  currentHp: number,
  isDashing: boolean,
): EntityHitResult {
  if (!canSmashProp(state.powerLevel, wall.tier)) {
    return {
      outcome: 'locked',
      damage: 0,
      remainingHp: currentHp,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }
  const damage = computeSmashDamage(state.powerLevel, isDashing);
  const remainingHp = Math.max(0, currentHp - damage);
  if (remainingHp > 0) {
    return {
      outcome: 'damaged',
      damage,
      remainingHp,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }
  const xpGained = wall.xp;
  const scoreGained = wall.xp * 10;
  const newXp = state.xp + xpGained;
  const newLevel = getLevelFromXp(newXp);
  return {
    outcome: 'destroyed',
    damage,
    remainingHp: 0,
    xpGained,
    scoreGained,
    newXp,
    newLevel,
    leveledUp: newLevel > state.powerLevel,
  };
}

export function resolveNpcHitAttempt(
  state: Pick<SaveState, 'xp' | 'powerLevel'>,
  npc: Pick<NpcDefinition, 'tier' | 'maxHp' | 'xp'>,
  currentHp: number,
  isDashing: boolean,
): EntityHitResult {
  if (!canSmashProp(state.powerLevel, npc.tier)) {
    return {
      outcome: 'locked',
      damage: 0,
      remainingHp: currentHp,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }
  const damage = computeSmashDamage(state.powerLevel, isDashing);
  const remainingHp = Math.max(0, currentHp - damage);
  if (remainingHp > 0) {
    return {
      outcome: 'damaged',
      damage,
      remainingHp,
      xpGained: 0,
      scoreGained: 0,
      newXp: state.xp,
      newLevel: state.powerLevel,
      leveledUp: false,
    };
  }
  const xpGained = npc.xp;
  const scoreGained = npc.xp * 10;
  const newXp = state.xp + xpGained;
  const newLevel = getLevelFromXp(newXp);
  return {
    outcome: 'destroyed',
    damage,
    remainingHp: 0,
    xpGained,
    scoreGained,
    newXp,
    newLevel,
    leveledUp: newLevel > state.powerLevel,
  };
}

export function isGateProp(
  prop: Pick<PropDefinition, 'id' | 'kind' | 'unlocksRoomIndex'>,
): boolean {
  return (
    prop.unlocksRoomIndex !== undefined ||
    prop.id.startsWith('gate_') ||
    prop.kind === 'gate_wood_glass' ||
    prop.kind === 'gate_partition' ||
    prop.kind === 'reinforced_door'
  );
}

export function buildHudSnapshot(state: SaveState, graph: WorldGraph): GameHudSnapshot {
  const levelInfo = getLevelInfo(state.powerLevel);
  const { ratio, xpToNext } = getLevelProgressRatio(state.xp);
  const currentRoomIndex = getRoomIndexAtPosition(graph, state.playerPos.x, state.playerPos.z);
  const room = graph.rooms[currentRoomIndex] ?? graph.rooms[0];

  const discoveredPropsCount = state.visitedRoomIndices.reduce((sum, idx) => {
    const r = graph.rooms[idx];
    return sum + (r ? r.props.length : 0);
  }, 0);

  const destroyedGateCount = state.destroyedIds.filter((id) => id.startsWith('gate_')).length;
  const destroyedPropsCount = Math.max(0, state.destroyedIds.length - destroyedGateCount);
  const destroyedWallsCount = state.destroyedWallIds.length + destroyedGateCount;
  const destroyedNpcsCount = state.destroyedNpcIds.length;
  const destroyedCount = destroyedPropsCount + destroyedWallsCount + destroyedNpcsCount;
  const weapon = getWeaponForLevel(state.powerLevel);

  return {
    xp: state.xp,
    powerLevel: state.powerLevel,
    levelTitle: levelInfo.title,
    levelProgress: ratio,
    xpToNext,
    score: state.score,
    destroyedCount,
    destroyedPropsCount,
    destroyedWallsCount,
    destroyedNpcsCount,
    discoveredPropsCount,
    currentRoomIndex,
    currentRoomName: room.name,
    currentRoomSubtitle: room.subtitle,
    visitedRoomsCount: state.visitedRoomIndices.length,
    unlockedRoomsCount: state.unlockedRoomIndices.length,
    weaponId: weapon.id,
    weaponName: weapon.name,
    weaponAccentColor: weapon.accentColor,
    isWeaponSparkling: weapon.isSparkling,
  };
}

export function buildDestroyedBreakdown(
  state: Pick<SaveState, 'destroyedIds' | 'destroyedWallIds' | 'destroyedNpcIds'>,
  graph: WorldGraph,
): DestroyedBreakdown {
  const propSet = new Set(state.destroyedIds);
  const wallSet = new Set(state.destroyedWallIds);
  const npcSet = new Set(state.destroyedNpcIds);

  const propLevelMap = new Map<number, BreakdownPropLevelEntry>();
  const propTypeMap = new Map<string, BreakdownPropTypeEntry>();
  const npcLevelMap = new Map<string, BreakdownNpcLevelEntry>();
  const wallMap = new Map<string, BreakdownWallEntry>();

  let propsTotal = 0;
  let npcsTotal = 0;
  let wallsTotal = 0;

  const bumpWallOrGate = (kind: 'wall' | 'gate', label: string, tier: number) => {
    wallsTotal += 1;
    const key = `${kind}::${label}::${tier}`;
    let entry = wallMap.get(key);
    if (!entry) {
      entry = { kind, label, tier, count: 0 };
      wallMap.set(key, entry);
    }
    entry.count += 1;
  };

  for (const room of graph.rooms) {
    for (const prop of room.props) {
      if (!propSet.has(prop.id)) continue;

      if (isGateProp(prop)) {
        bumpWallOrGate('gate', prop.label, prop.tier);
        continue;
      }

      propsTotal += 1;
      let lvlEntry = propLevelMap.get(prop.tier);
      if (!lvlEntry) {
        lvlEntry = { tier: prop.tier, count: 0 };
        propLevelMap.set(prop.tier, lvlEntry);
      }
      lvlEntry.count += 1;

      const typeKey = `${prop.label}::${prop.tier}`;
      let typeEntry = propTypeMap.get(typeKey);
      if (!typeEntry) {
        typeEntry = { label: prop.label, tier: prop.tier, count: 0 };
        propTypeMap.set(typeKey, typeEntry);
      }
      typeEntry.count += 1;
    }

    for (const npc of room.npcs) {
      if (!npcSet.has(npc.id)) continue;
      npcsTotal += 1;
      const npcKey = `${npc.tier}::${npc.label}`;
      let entry = npcLevelMap.get(npcKey);
      if (!entry) {
        entry = { tier: npc.tier, label: npc.label, count: 0 };
        npcLevelMap.set(npcKey, entry);
      }
      entry.count += 1;
    }

    for (const wall of room.walls) {
      if (!wallSet.has(wall.id)) continue;
      bumpWallOrGate('wall', wall.label, wall.tier);
    }
  }

  return {
    total: propsTotal + npcsTotal + wallsTotal,
    propsTotal,
    npcsTotal,
    wallsTotal,
    propsByLevel: Array.from(propLevelMap.values()).sort((a, b) => a.tier - b.tier),
    propsByType: Array.from(propTypeMap.values()).sort(
      (a, b) => b.count - a.count || a.tier - b.tier || a.label.localeCompare(b.label),
    ),
    npcsByLevel: Array.from(npcLevelMap.values()).sort(
      (a, b) => a.tier - b.tier || a.label.localeCompare(b.label),
    ),
    wallsByTypeLevel: Array.from(wallMap.values()).sort(
      (a, b) => a.tier - b.tier || a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label),
    ),
  };
}

export interface ChaosEffectBudget {
  ringCount: number;
  ringMaxScale: number;
  flashMaxScale: number;
  scorchScale: number;
  sparkCount: number;
}

export function computeChaosEffectBudget(params: {
  chaosScale: number;
  intensity: number;
  shockwaveRings: number;
  isTouchMode: boolean;
}): ChaosEffectBudget {
  const safeChaos = Math.max(0.5, Number.isFinite(params.chaosScale) ? params.chaosScale : 1);
  const safeIntensity = Math.max(0.4, Math.min(2.0, Number.isFinite(params.intensity) ? params.intensity : 1));
  const rawBoost = safeChaos * safeIntensity;
  // Logarithmic compression prevents Lv.15-40 weapons from generating screen-filling transparent rings
  const compressedBoost = Math.min(3.4, Math.log1p(rawBoost) * 1.45);
  const maxRings = params.isTouchMode ? 2 : 3;
  const ringCount = Math.max(1, Math.min(maxRings, Math.round(params.shockwaveRings)));
  const ringMaxScale = Math.min(
    params.isTouchMode ? 4.4 : 5.4,
    +(1.45 + compressedBoost * 1.1).toFixed(3),
  );
  const flashMaxScale = Math.min(
    params.isTouchMode ? 1.85 : 2.35,
    +(0.7 + compressedBoost * 0.48).toFixed(3),
  );
  const scorchScale = Math.min(
    params.isTouchMode ? 1.7 : 2.15,
    +(0.68 + compressedBoost * 0.42).toFixed(3),
  );
  const maxSparks = params.isTouchMode ? 8 : 12;
  const sparkCount = Math.max(
    3,
    Math.min(maxSparks, Math.round(3 + compressedBoost * (params.isTouchMode ? 1.5 : 2.4))),
  );
  return { ringCount, ringMaxScale, flashMaxScale, scorchScale, sparkCount };
}

