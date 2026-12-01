import { generateWorldSeed } from './prng';
import type {
  GameHudSnapshot,
  LevelThreshold,
  PropDefinition,
  SaveState,
  SmashAttemptResult,
  WallSegment,
} from './types';
import { getRoomIndexAtPosition, type WorldGraph } from './worldGen';

export const SAVE_STORAGE_KEY = 'ufficio_smash_save_v2';

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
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
  { level: 12, title: 'Leggenda Infinita', minXp: 28000, nextXp: 35500, characterScale: 2.32, smashRadius: 2.7, moveSpeed: 11.8 },
];

const INFINITE_STEP_XP = 7500;

export const DEFAULT_SPAWN = { x: -4.5, y: 0, z: 0 };

export function getLevelFromXp(xp: number): number {
  if (xp < 28000) {
    let lvl = 1;
    for (const t of LEVEL_THRESHOLDS) {
      if (xp >= t.minXp) lvl = t.level;
    }
    return lvl;
  }
  const extra = Math.floor((xp - 28000) / INFINITE_STEP_XP);
  return 12 + extra;
}

export function getLevelInfo(level: number): LevelThreshold {
  if (level <= LEVEL_THRESHOLDS.length) {
    const idx = Math.max(0, level - 1);
    return LEVEL_THRESHOLDS[idx];
  }
  const extra = level - 12;
  const minXp = 28000 + extra * INFINITE_STEP_XP;
  return {
    level,
    title: `Leggenda Infinita +${extra}`,
    minXp,
    nextXp: minXp + INFINITE_STEP_XP,
    characterScale: Math.min(2.85, 2.32 + extra * 0.06),
    smashRadius: Math.min(3.3, 2.7 + extra * 0.08),
    moveSpeed: Math.min(13.5, 11.8 + extra * 0.2),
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

export function wallsToAABBs(walls: WallSegment[]): AABBBox[] {
  return walls.map((w) => ({
    minX: w.x - w.w / 2,
    maxX: w.x + w.w / 2,
    minZ: w.z - w.d / 2,
    maxZ: w.z + w.d / 2,
  }));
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

export function buildHudSnapshot(state: SaveState, graph: WorldGraph): GameHudSnapshot {
  const levelInfo = getLevelInfo(state.powerLevel);
  const { ratio, xpToNext } = getLevelProgressRatio(state.xp);
  const currentRoomIndex = getRoomIndexAtPosition(graph, state.playerPos.x, state.playerPos.z);
  const room = graph.rooms[currentRoomIndex] ?? graph.rooms[0];

  const discoveredPropsCount = state.visitedRoomIndices.reduce((sum, idx) => {
    const r = graph.rooms[idx];
    return sum + (r ? r.props.length : 0);
  }, 0);

  return {
    xp: state.xp,
    powerLevel: state.powerLevel,
    levelTitle: levelInfo.title,
    levelProgress: ratio,
    xpToNext,
    score: state.score,
    destroyedCount: state.destroyedIds.length,
    discoveredPropsCount,
    currentRoomIndex,
    currentRoomName: room.name,
    currentRoomSubtitle: room.subtitle,
    visitedRoomsCount: state.visitedRoomIndices.length,
    unlockedRoomsCount: state.unlockedRoomIndices.length,
  };
}
