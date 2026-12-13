import { mulberry32, pick, randRange } from './prng';
import type {
  CardinalDir,
  NpcDefinition,
  NpcDifficulty,
  PropDefinition,
  PropKind,
  PropMaterial,
  RoomCell,
  RoomConnection,
  WallSegment,
  ZoneTheme,
} from './types';

export const ROOM_SIZE = 20;
export const ROOM_HALF = ROOM_SIZE / 2;

const DIR_DELTA: Record<CardinalDir, { dx: number; dz: number; opp: CardinalDir }> = {
  N: { dx: 0, dz: -1, opp: 'S' },
  S: { dx: 0, dz: 1, opp: 'N' },
  E: { dx: 1, dz: 0, opp: 'W' },
  W: { dx: -1, dz: 0, opp: 'E' },
};

const ALL_DIRS: CardinalDir[] = ['N', 'E', 'S', 'W'];

interface ThemeSpec {
  name: string;
  subtitle: string;
  floorColor: string;
  floorGrainColor: string;
  floorPattern: RoomCell['floorPattern'];
  accentColor: string;
  wallColor: string;
  isOutdoor: boolean;
}

export const THEME_SPECS: Record<ZoneTheme, ThemeSpec> = {
  ufficio_base: {
    name: 'Ufficio Base',
    subtitle: 'Cubicoli, tazze e cancelleria',
    floorColor: '#e4cba8',
    floorGrainColor: '#c8a77e',
    floorPattern: 'wood',
    accentColor: '#ea580c',
    wallColor: '#ebe2d4',
    isOutdoor: false,
  },
  open_space: {
    name: 'Open Space',
    subtitle: 'Postazioni operative e stampanti',
    floorColor: '#d7e6ea',
    floorGrainColor: '#bfd4dc',
    floorPattern: 'tile',
    accentColor: '#0284c7',
    wallColor: '#e6eaee',
    isOutdoor: false,
  },
  sala_riunioni: {
    name: 'Sala Riunioni',
    subtitle: 'Tavoli lunghi, lavagne e proiettori',
    floorColor: '#dfdcd2',
    floorGrainColor: '#c4bfb2',
    floorPattern: 'tile',
    accentColor: '#0d9488',
    wallColor: '#ece7df',
    isOutdoor: false,
  },
  area_relax: {
    name: 'Sala Relax & Giochi',
    subtitle: 'Divani, biliardino e pausa caffè',
    floorColor: '#ebd6be',
    floorGrainColor: '#d2b494',
    floorPattern: 'wood',
    accentColor: '#e07a5f',
    wallColor: '#efe6da',
    isOutdoor: false,
  },
  mensa: {
    name: 'Mensa e Bar',
    subtitle: 'Banconi, piatti e frigoriferi',
    floorColor: '#f5f0e6',
    floorGrainColor: '#dcd4c4',
    floorPattern: 'tile',
    accentColor: '#10b981',
    wallColor: '#eeeae0',
    isOutdoor: false,
  },
  archivio: {
    name: 'Archivio & Logistica',
    subtitle: 'Librerie, scatoloni e faldoni',
    floorColor: '#dec8ab',
    floorGrainColor: '#c2a684',
    floorPattern: 'wood',
    accentColor: '#b45309',
    wallColor: '#e9e0d2',
    isOutdoor: false,
  },
  lab_tech: {
    name: 'Laboratorio Tech',
    subtitle: 'Server rack, cabine e prototipi',
    floorColor: '#d5dde8',
    floorGrainColor: '#b9c5d6',
    floorPattern: 'tile',
    accentColor: '#6366f1',
    wallColor: '#e2e7ef',
    isOutdoor: false,
  },
  palestra: {
    name: 'Palestra Aziendale',
    subtitle: 'Tapis roulant, panche e trofei',
    floorColor: '#d9e6dc',
    floorGrainColor: '#bcd1c1',
    floorPattern: 'tile',
    accentColor: '#16a34a',
    wallColor: '#e6ede7',
    isOutdoor: false,
  },
  direzione: {
    name: 'Piano Direzione',
    subtitle: 'Casseforti, trofei e scrivanie VIP',
    floorColor: '#d9c2a3',
    floorGrainColor: '#b89b76',
    floorPattern: 'wood',
    accentColor: '#d97706',
    wallColor: '#ede4d5',
    isOutdoor: false,
  },
  auditorium: {
    name: 'Auditorium & Lounge',
    subtitle: 'Monumenti, pod acustici e sedute',
    floorColor: '#e3d9ec',
    floorGrainColor: '#cabbd9',
    floorPattern: 'tile',
    accentColor: '#9333ea',
    wallColor: '#ebe5f0',
    isOutdoor: false,
  },
  giardino: {
    name: 'Terrazza Giardino',
    subtitle: 'Panchine, alberelli e scooter',
    floorColor: '#8fc973',
    floorGrainColor: '#78b25d',
    floorPattern: 'lawn',
    accentColor: '#15803d',
    wallColor: '#4f854f',
    isOutdoor: true,
  },
  garage: {
    name: 'Piazzale & Garage',
    subtitle: 'Auto, SUV, muletti e camioncini',
    floorColor: '#9aa5b1',
    floorGrainColor: '#818d9a',
    floorPattern: 'asphalt',
    accentColor: '#2563eb',
    wallColor: '#4f854f',
    isOutdoor: true,
  },
};

interface PropSpec {
  label: string;
  tier: number;
  xp: number;
  material: PropMaterial;
  radius: number;
  halfW: number;
  halfD: number;
  height: number;
  solid: boolean;
  colorHex: string;
  accentHex?: string;
  debrisCount: number;
}

export const PROP_SPECS: Record<PropKind, PropSpec> = {
  // Tier 1
  mug: { label: 'Tazza di Caffè', tier: 1, xp: 16, material: 'ceramic', radius: 0.34, halfW: 0.24, halfD: 0.24, height: 0.4, solid: false, colorHex: '#f97316', accentHex: '#fef3c7', debrisCount: 8 },
  papers: { label: 'Pila di Faldoni', tier: 1, xp: 16, material: 'paper', radius: 0.42, halfW: 0.32, halfD: 0.28, height: 0.42, solid: false, colorHex: '#f8fafc', accentHex: '#38bdf8', debrisCount: 9 },
  keyboard: { label: 'Tastiera', tier: 1, xp: 16, material: 'plastic', radius: 0.44, halfW: 0.38, halfD: 0.2, height: 0.12, solid: false, colorHex: '#334155', accentHex: '#e2e8f0', debrisCount: 9 },
  mouse: { label: 'Mouse Wireless', tier: 1, xp: 14, material: 'plastic', radius: 0.28, halfW: 0.18, halfD: 0.22, height: 0.14, solid: false, colorHex: '#475569', accentHex: '#38bdf8', debrisCount: 6 },
  small_plant: { label: 'Pianta in Vaso', tier: 1, xp: 20, material: 'plant', radius: 0.48, halfW: 0.34, halfD: 0.34, height: 0.85, solid: false, colorHex: '#4d7c0f', accentHex: '#d97706', debrisCount: 10 },
  pen_holder: { label: 'Portapenne', tier: 1, xp: 15, material: 'plastic', radius: 0.32, halfW: 0.2, halfD: 0.2, height: 0.42, solid: false, colorHex: '#0ea5e9', accentHex: '#facc15', debrisCount: 8 },
  cardboard_box: { label: 'Scatolone Archivi', tier: 1, xp: 22, material: 'paper', radius: 0.56, halfW: 0.44, halfD: 0.44, height: 0.64, solid: true, colorHex: '#d4a373', accentHex: '#fef3c7', debrisCount: 12 },

  // Tier 2
  plate_stack: { label: 'Pila di Piatti', tier: 2, xp: 28, material: 'ceramic', radius: 0.4, halfW: 0.3, halfD: 0.3, height: 0.36, solid: false, colorHex: '#f8fafc', accentHex: '#38bdf8', debrisCount: 10 },
  lamp: { label: 'Lampada da Terra', tier: 2, xp: 30, material: 'glass', radius: 0.38, halfW: 0.28, halfD: 0.28, height: 1.35, solid: true, colorHex: '#fbbf24', accentHex: '#334155', debrisCount: 10 },
  trash_bin: { label: 'Cestino Ufficio', tier: 2, xp: 28, material: 'metal', radius: 0.36, halfW: 0.28, halfD: 0.28, height: 0.54, solid: true, colorHex: '#64748b', accentHex: '#cbd5e1', debrisCount: 9 },
  stool: { label: 'Sgabello Alto', tier: 2, xp: 30, material: 'wood', radius: 0.38, halfW: 0.26, halfD: 0.26, height: 0.72, solid: true, colorHex: '#f97316', accentHex: '#334155', debrisCount: 9 },

  // Tier 3
  office_chair: { label: 'Sedia Girevole', tier: 3, xp: 48, material: 'plastic', radius: 0.55, halfW: 0.42, halfD: 0.42, height: 1.05, solid: true, colorHex: '#3b82f6', accentHex: '#1e293b', debrisCount: 11 },
  monitor: { label: 'Monitor HD', tier: 3, xp: 45, material: 'glass', radius: 0.44, halfW: 0.42, halfD: 0.18, height: 0.55, solid: false, colorHex: '#1e293b', accentHex: '#38bdf8', debrisCount: 10 },
  printer: { label: 'Stampante Laser', tier: 3, xp: 52, material: 'plastic', radius: 0.55, halfW: 0.42, halfD: 0.36, height: 0.5, solid: true, colorHex: '#e2e8f0', accentHex: '#475569', debrisCount: 12 },
  whiteboard: { label: 'Lavagna Magnetica', tier: 3, xp: 55, material: 'glass', radius: 0.78, halfW: 0.9, halfD: 0.28, height: 1.7, solid: true, colorHex: '#f8fafc', accentHex: '#64748b', debrisCount: 12 },
  projector: { label: 'Proiettore', tier: 3, xp: 48, material: 'plastic', radius: 0.4, halfW: 0.32, halfD: 0.28, height: 0.28, solid: false, colorHex: '#cbd5e1', accentHex: '#0ea5e9', debrisCount: 10 },
  dining_chair: { label: 'Sedia Mensa', tier: 3, xp: 42, material: 'wood', radius: 0.44, halfW: 0.34, halfD: 0.34, height: 0.92, solid: true, colorHex: '#d97706', accentHex: '#78350f', debrisCount: 9 },
  hydrant: { label: 'Idrante Rosso', tier: 3, xp: 54, material: 'metal', radius: 0.42, halfW: 0.3, halfD: 0.3, height: 0.95, solid: true, colorHex: '#ef4444', accentHex: '#cbd5e1', debrisCount: 12 },

  // Tier 4
  desk: { label: 'Scrivania', tier: 4, xp: 85, material: 'wood', radius: 1.05, halfW: 1.0, halfD: 0.55, height: 0.78, solid: true, colorHex: '#d4a373', accentHex: '#475569', debrisCount: 15 },
  treadmill: { label: 'Tapis Roulant', tier: 4, xp: 95, material: 'metal', radius: 0.95, halfW: 0.48, halfD: 1.05, height: 1.32, solid: true, colorHex: '#334155', accentHex: '#10b981', debrisCount: 16 },
  gate_wood_glass: { label: 'Porta a Vetri', tier: 2, xp: 60, material: 'glass', radius: 1.6, halfW: 2.35, halfD: 0.25, height: 2.8, solid: true, colorHex: '#93c5fd', accentHex: '#b45309', debrisCount: 18 },

  // Tier 5
  long_table: { label: 'Tavolo Riunioni', tier: 5, xp: 135, material: 'wood', radius: 1.55, halfW: 2.05, halfD: 0.72, height: 0.78, solid: true, colorHex: '#bc8a5f', accentHex: '#334155', debrisCount: 18 },
  bookcase: { label: 'Libreria', tier: 5, xp: 125, material: 'wood', radius: 0.92, halfW: 0.85, halfD: 0.34, height: 1.9, solid: true, colorHex: '#a47148', accentHex: '#e11d48', debrisCount: 16 },
  sofa: { label: 'Divano Lounge', tier: 5, xp: 130, material: 'wood', radius: 1.15, halfW: 1.25, halfD: 0.6, height: 0.92, solid: true, colorHex: '#e07a5f', accentHex: '#f4f1de', debrisCount: 16 },
  foosball: { label: 'Biliardino', tier: 5, xp: 140, material: 'wood', radius: 1.0, halfW: 0.95, halfD: 0.58, height: 0.92, solid: true, colorHex: '#15803d', accentHex: '#f59e0b', debrisCount: 18 },
  coffee_machine: { label: 'Macchina Caffè', tier: 5, xp: 115, material: 'metal', radius: 0.55, halfW: 0.42, halfD: 0.38, height: 0.85, solid: true, colorHex: '#991b1b', accentHex: '#d6d3d1', debrisCount: 14 },
  bench: { label: 'Panchina', tier: 5, xp: 115, material: 'wood', radius: 1.0, halfW: 1.15, halfD: 0.45, height: 0.85, solid: true, colorHex: '#b45309', accentHex: '#334155', debrisCount: 14 },
  garage_shelf: { label: 'Scaffale Metallo', tier: 5, xp: 130, material: 'metal', radius: 1.0, halfW: 1.08, halfD: 0.45, height: 1.85, solid: true, colorHex: '#64748b', accentHex: '#f97316', debrisCount: 16 },

  // Tier 6
  vending_machine: { label: 'Distributore Automatico', tier: 6, xp: 195, material: 'metal', radius: 0.85, halfW: 0.65, halfD: 0.55, height: 2.05, solid: true, colorHex: '#0284c7', accentHex: '#fde047', debrisCount: 18 },
  bar_counter: { label: 'Bancone Bar', tier: 6, xp: 210, material: 'wood', radius: 1.65, halfW: 2.15, halfD: 0.6, height: 1.05, solid: true, colorHex: '#52b788', accentHex: '#f8fafc', debrisCount: 20 },
  fridge: { label: 'Frigorifero', tier: 6, xp: 195, material: 'metal', radius: 0.8, halfW: 0.58, halfD: 0.55, height: 2.0, solid: true, colorHex: '#e2e8f0', accentHex: '#38bdf8', debrisCount: 18 },
  server_rack: { label: 'Armadio Server', tier: 6, xp: 220, material: 'metal', radius: 0.75, halfW: 0.52, halfD: 0.52, height: 2.15, solid: true, colorHex: '#1e293b', accentHex: '#22c55e', debrisCount: 18 },
  trophy: { label: 'Trofeo Aziendale', tier: 6, xp: 185, material: 'metal', radius: 0.55, halfW: 0.42, halfD: 0.42, height: 1.75, solid: true, colorHex: '#eab308', accentHex: '#334155', debrisCount: 15 },
  gate_partition: { label: 'Parete Divisoria', tier: 4, xp: 140, material: 'wood', radius: 1.6, halfW: 2.35, halfD: 0.25, height: 2.8, solid: true, colorHex: '#fbbf24', accentHex: '#475569', debrisCount: 20 },

  // Tier 7
  safe: { label: 'Cassaforte Blindata', tier: 7, xp: 290, material: 'metal', radius: 0.72, halfW: 0.56, halfD: 0.54, height: 1.35, solid: true, colorHex: '#334155', accentHex: '#fbbf24', debrisCount: 20 },
  phone_booth: { label: 'Cabina Acustica', tier: 7, xp: 310, material: 'glass', radius: 0.85, halfW: 0.68, halfD: 0.68, height: 2.25, solid: true, colorHex: '#6366f1', accentHex: '#bae6fd', debrisCount: 20 },
  scooter: { label: 'Scooter Elettrico', tier: 7, xp: 280, material: 'metal', radius: 0.85, halfW: 0.42, halfD: 0.95, height: 1.15, solid: true, colorHex: '#06b6d4', accentHex: '#1e293b', debrisCount: 18 },
  reinforced_door: { label: 'Porta Blindata', tier: 6, xp: 240, material: 'metal', radius: 1.6, halfW: 2.35, halfD: 0.28, height: 2.9, solid: true, colorHex: '#475569', accentHex: '#f59e0b', debrisCount: 24 },

  // Tier 8
  pillar: { label: 'Colonna Portante', tier: 8, xp: 380, material: 'metal', radius: 0.75, halfW: 0.52, halfD: 0.52, height: 3.2, solid: true, colorHex: '#cbd5e1', accentHex: '#64748b', debrisCount: 22 },
  car: { label: 'Automobile', tier: 8, xp: 420, material: 'metal', radius: 1.85, halfW: 1.1, halfD: 2.1, height: 1.45, solid: true, colorHex: '#ef4444', accentHex: '#bae6fd', debrisCount: 24 },

  // Tier 9
  suv: { label: 'SUV Aziendale', tier: 9, xp: 560, material: 'metal', radius: 2.0, halfW: 1.2, halfD: 2.3, height: 1.75, solid: true, colorHex: '#3b82f6', accentHex: '#cbd5e1', debrisCount: 26 },
  monument: { label: 'Scultura Atrio', tier: 9, xp: 520, material: 'metal', radius: 0.95, halfW: 0.75, halfD: 0.75, height: 2.6, solid: true, colorHex: '#a855f7', accentHex: '#fde047', debrisCount: 24 },

  // Tier 10
  forklift: { label: 'Muletto Elevatore', tier: 10, xp: 720, material: 'metal', radius: 1.45, halfW: 0.82, halfD: 1.45, height: 2.05, solid: true, colorHex: '#f59e0b', accentHex: '#1e293b', debrisCount: 26 },
  truck: { label: 'Furgone Consegne', tier: 10, xp: 820, material: 'metal', radius: 2.25, halfW: 1.25, halfD: 2.65, height: 2.25, solid: true, colorHex: '#10b981', accentHex: '#f8fafc', debrisCount: 28 },
};

function makeProp(
  id: string,
  kind: PropKind,
  roomIndex: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  overrides: Partial<PropDefinition> = {},
): PropDefinition {
  const s = PROP_SPECS[kind];
  return {
    id,
    kind,
    label: s.label,
    roomIndex,
    tier: s.tier,
    xp: s.xp,
    material: s.material,
    x,
    y,
    z,
    rotY,
    radius: s.radius,
    halfW: s.halfW,
    halfD: s.halfD,
    height: s.height,
    solid: s.solid,
    colorHex: s.colorHex,
    accentHex: s.accentHex,
    debrisCount: s.debrisCount,
    ...overrides,
  };
}

const ACCENT_PALETTE = [
  '#f97316',
  '#3b82f6',
  '#10b981',
  '#ec4899',
  '#eab308',
  '#8b5cf6',
  '#06b6d4',
  '#ef4444',
];

function pickThemeForRoom(index: number, rng: () => number): ZoneTheme {
  if (index === 0) return 'ufficio_base';
  if (index === 1) return pick(rng, ['open_space', 'sala_riunioni']);
  if (index === 2) return pick(rng, ['archivio', 'area_relax', 'open_space']);
  if (index <= 5) {
    return pick(rng, ['sala_riunioni', 'area_relax', 'mensa', 'archivio', 'palestra']);
  }
  if (index <= 10) {
    return pick(rng, [
      'area_relax',
      'mensa',
      'lab_tech',
      'palestra',
      'giardino',
      'direzione',
      'archivio',
    ]);
  }
  return pick(rng, [
    'open_space',
    'sala_riunioni',
    'area_relax',
    'mensa',
    'archivio',
    'lab_tech',
    'palestra',
    'direzione',
    'auditorium',
    'giardino',
    'garage',
  ]);
}

function makeWallMeta(
  rng: () => number,
  room: RoomCell,
  edge: CardinalDir,
  segKey: string,
): Pick<WallSegment, 'id' | 'edge' | 'tier' | 'maxHp' | 'xp' | 'label'> {
  const isHedge = room.isOutdoor;
  const roll = rng();
  const baseTier = isHedge
    ? 3 + (roll > 0.65 ? 1 : 0) + (room.tierBand >= 6 ? 1 : 0)
    : Math.min(8, Math.max(4, 3 + Math.ceil(room.tierBand * 0.55) + (roll > 0.7 ? 1 : roll < 0.25 ? -1 : 0)));
  const tier = isHedge ? Math.min(5, Math.max(3, baseTier)) : Math.min(8, Math.max(4, baseTier));
  const hpJitter = Math.round(randRange(rng, 0.85, 1.22) * 10) / 10;
  const maxHp = Math.round((isHedge ? 95 + tier * 26 : 110 + tier * 46) * hpJitter);
  const xp = tier * 42;
  const label = isHedge
    ? 'Siepe Spessa'
    : tier >= 7
      ? 'Parete Portante'
      : tier >= 5
        ? 'Muro Rinforzato'
        : 'Muro Divisorio';

  return {
    id: `w_${room.index}_${edge}_${segKey}`,
    edge,
    tier,
    maxHp,
    xp,
    label,
  };
}

export function computeRoomWalls(room: RoomCell, worldSeed = 1): WallSegment[] {
  const cx = room.gx * ROOM_SIZE;
  const cz = room.gz * ROOM_SIZE;
  const wallColor = THEME_SPECS[room.theme].wallColor;
  const isHedge = room.isOutdoor;
  const h = isHedge ? 0.9 : 3.2;
  const thick = isHedge ? 0.42 : 0.3;
  const offset = ROOM_HALF - thick / 2;

  const connDirs = new Set(room.connections.map((c) => c.dir));
  const walls: WallSegment[] = [];
  const rng = mulberry32((worldSeed ^ ((room.index + 97) * 19349663)) >>> 0);

  const pushSpanSegments = (
    edge: CardinalDir,
    axis: 'x' | 'z',
    startCoord: number,
    totalLen: number,
    count: number,
    fixedCoord: number,
    keyPrefix: string,
  ) => {
    const segLen = totalLen / count;
    for (let i = 0; i < count; i++) {
      const center = startCoord + (i + 0.5) * segLen;
      const meta = makeWallMeta(rng, room, edge, `${keyPrefix}${i}`);
      if (axis === 'x') {
        walls.push({
          ...meta,
          x: cx + center,
          z: cz + fixedCoord,
          w: segLen,
          d: thick,
          h,
          color: wallColor,
          isHedge,
        });
      } else {
        walls.push({
          ...meta,
          x: cx + fixedCoord,
          z: cz + center,
          w: thick,
          d: segLen,
          h,
          color: wallColor,
          isHedge,
        });
      }
    }
  };

  // North edge (z = cz - offset)
  if (connDirs.has('N')) {
    pushSpanSegments('N', 'x', -ROOM_HALF, 7.5, 2, -offset, 'n1_');
    pushSpanSegments('N', 'x', 2.5, 7.5, 2, -offset, 'n2_');
  } else {
    pushSpanSegments('N', 'x', -ROOM_HALF, ROOM_SIZE, 6, -offset, 'n_');
  }

  // South edge (z = cz + offset)
  if (connDirs.has('S')) {
    pushSpanSegments('S', 'x', -ROOM_HALF, 7.5, 2, offset, 's1_');
    pushSpanSegments('S', 'x', 2.5, 7.5, 2, offset, 's2_');
  } else {
    pushSpanSegments('S', 'x', -ROOM_HALF, ROOM_SIZE, 6, offset, 's_');
  }

  // West edge (x = cx - offset)
  if (connDirs.has('W')) {
    pushSpanSegments('W', 'z', -ROOM_HALF, 7.5, 2, -offset, 'w1_');
    pushSpanSegments('W', 'z', 2.5, 7.5, 2, -offset, 'w2_');
  } else {
    pushSpanSegments('W', 'z', -ROOM_HALF, ROOM_SIZE, 6, -offset, 'w_');
  }

  // East edge (x = cx + offset)
  if (connDirs.has('E')) {
    pushSpanSegments('E', 'z', -ROOM_HALF, 7.5, 2, offset, 'e1_');
    pushSpanSegments('E', 'z', 2.5, 7.5, 2, offset, 'e2_');
  } else {
    pushSpanSegments('E', 'z', -ROOM_HALF, ROOM_SIZE, 6, offset, 'e_');
  }

  return walls;
}

/**
 * Populate rooms richly with medium & large props in quadrants, wall bays, and central rugs,
 * while strictly keeping doorway thresholds and walkable lanes unobstructed and omitting tiny floor specks.
 */
function populateRoomProps(room: RoomCell, worldSeed: number): PropDefinition[] {
  const rng = mulberry32((worldSeed ^ ((room.index + 1) * 2654435761)) >>> 0);
  const cx = room.gx * ROOM_SIZE;
  const cz = room.gz * ROOM_SIZE;
  const props: PropDefinition[] = [];
  const placedFloorBoxes: { lx: number; lz: number; hw: number; hd: number; solid: boolean }[] = [];
  let seq = 0;
  const nextId = (tag: string) => `r${room.index}_${tag}_${seq++}`;

  const isDoorwayZone = (lx: number, lz: number, hw: number, hd: number): boolean => {
    // Keep 5.6m doorway channels near outer walls completely clear of furniture
    if (Math.abs(lx) - hw < 2.85 && Math.abs(lz) + hd > 6.4) return true;
    if (Math.abs(lz) - hd < 2.85 && Math.abs(lx) + hw > 6.4) return true;
    // Keep within room walls
    if (Math.abs(lx) + hw > 9.1 || Math.abs(lz) + hd > 9.1) return true;
    // Keep Room 0 spawn (-4.5, 0) clear
    if (room.index === 0 && Math.hypot(lx - -4.5, lz) < 2.2 + Math.max(hw, hd)) return true;
    return false;
  };

  const placeProp = (
    kind: PropKind,
    lx: number,
    y: number,
    lz: number,
    rotY = 0,
    overrides: Partial<PropDefinition> = {},
    strictCollision = true,
  ): boolean => {
    const spec = PROP_SPECS[kind];
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    const hw = spec.halfW * cos + spec.halfD * sin;
    const hd = spec.halfW * sin + spec.halfD * cos;

    if (y === 0) {
      if (isDoorwayZone(lx, lz, hw, hd)) return false;
      if (strictCollision) {
        const pad = spec.solid ? 0.38 : 0.25;
        for (const box of placedFloorBoxes) {
          if (!box.solid && !spec.solid) continue;
          if (Math.abs(lx - box.lx) < hw + box.hw + pad && Math.abs(lz - box.lz) < hd + box.hd + pad) {
            return false;
          }
        }
      }
      placedFloorBoxes.push({ lx, lz, hw, hd, solid: spec.solid });
    }

    props.push(makeProp(nextId(kind), kind, room.index, cx + lx, y, cz + lz, rotY, overrides));
    return true;
  };

  const addWorkstation = (qx: number, qz: number, rotY = 0) => {
    if (!placeProp('desk', qx, 0, qz, rotY)) return;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const rx = (dx: number, dz: number) => qx + dx * cos + dz * sin;
    const rz = (dx: number, dz: number) => qz - dx * sin + dz * cos;

    placeProp('monitor', rx(0, -0.2), 0.78, rz(0, -0.2), rotY, {}, false);
    placeProp('keyboard', rx(0, 0.2), 0.78, rz(0, 0.2), rotY, {}, false);
    placeProp(
      'mug',
      rx(-0.62, 0.14),
      0.78,
      rz(-0.62, 0.14),
      rotY,
      { colorHex: pick(rng, ACCENT_PALETTE) },
      false,
    );
    placeProp(
      'papers',
      rx(0.6, -0.14),
      0.78,
      rz(0.6, -0.14),
      rotY + 0.15,
      { accentHex: pick(rng, ACCENT_PALETTE) },
      false,
    );
    placeProp(
      'office_chair',
      rx(0, 1.32),
      0,
      rz(0, 1.32),
      rotY + Math.PI,
      { colorHex: pick(rng, ACCENT_PALETTE) },
    );
  };

  // Fill remaining floor space ONLY with chunky, visible Tier 1-2 items (plants, boxes, binder stacks, bins, stools)
  const sprinkleFloorChunky = (count: number) => {
    const floorKinds: PropKind[] = ['small_plant', 'cardboard_box', 'papers', 'trash_bin', 'stool'];
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 5) {
      attempts++;
      const k = pick(rng, floorKinds);
      const lx = randRange(rng, -8.2, 8.2);
      const lz = randRange(rng, -8.2, 8.2);
      const ok = placeProp(k, lx, 0, lz, randRange(rng, 0, Math.PI * 2), {
        accentHex: k === 'papers' ? pick(rng, ACCENT_PALETTE) : PROP_SPECS[k].accentHex,
        colorHex: k === 'stool' ? pick(rng, ACCENT_PALETTE) : PROP_SPECS[k].colorHex,
      });
      if (ok) placed++;
    }
  };

  switch (room.theme) {
    case 'ufficio_base': {
      addWorkstation(-6.3, -6.4, 0);
      addWorkstation(6.3, -6.4, 0);
      addWorkstation(-6.3, 6.4, Math.PI);
      addWorkstation(6.3, 6.4, Math.PI);
      // Center break island (right of spawn)
      placeProp('sofa', 0.8, 0, 0, Math.PI / 2, { colorHex: '#e07a5f' });
      placeProp('lamp', 0.8, 0, -2.0, 0);
      placeProp('small_plant', 0.8, 0, 2.0, 0);
      // Inner-quadrant medium props
      placeProp('printer', -3.7, 0, -4.0, Math.PI / 4);
      placeProp('printer', 3.7, 0, 4.0, -Math.PI * 0.75);
      placeProp('bookcase', -3.9, 0, 8.2, Math.PI);
      placeProp('bookcase', 3.9, 0, -8.2, 0);
      placeProp('trash_bin', -3.8, 0, -6.4, 0);
      placeProp('trash_bin', 3.8, 0, 6.4, 0);
      placeProp('lamp', -8.0, 0, -4.0, 0);
      placeProp('lamp', 8.0, 0, 4.0, 0);
      placeProp('cardboard_box', -3.6, 0, 4.0, 0.2);
      placeProp('cardboard_box', 3.6, 0, -4.0, -0.3);
      placeProp('stool', -1.8, 0, -3.2, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('stool', 2.6, 0, 1.8, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      sprinkleFloorChunky(7);
      break;
    }
    case 'open_space': {
      addWorkstation(-6.4, -6.4, 0);
      addWorkstation(6.4, -6.4, 0);
      addWorkstation(-6.4, 6.4, Math.PI);
      addWorkstation(6.4, 6.4, Math.PI);
      // Center collaboration table
      placeProp('long_table', 0, 0, 0, 0, { colorHex: '#d4a373' });
      placeProp('projector', 0, 0.78, 0, 0, {}, false);
      placeProp('papers', -1.2, 0.78, 0.1, 0.2, {}, false);
      placeProp('office_chair', -1.1, 0, -1.5, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('office_chair', 1.1, 0, 1.5, Math.PI, { colorHex: pick(rng, ACCENT_PALETTE) });
      // Dense office equipment
      placeProp('printer', -3.8, 0, -4.0, 0);
      placeProp('printer', 3.8, 0, 4.0, Math.PI);
      placeProp('whiteboard', -3.8, 0, 4.2, Math.PI / 4);
      placeProp('whiteboard', 3.8, 0, -4.2, -Math.PI / 4);
      placeProp('bookcase', -4.2, 0, -8.3, 0);
      placeProp('bookcase', 4.2, 0, 8.3, Math.PI);
      placeProp('phone_booth', 7.8, 0, -3.8, -Math.PI / 2);
      placeProp('trash_bin', -8.0, 0, 3.8, 0);
      placeProp('trash_bin', 3.8, 0, -6.2, 0);
      placeProp('lamp', -3.8, 0, -6.2, 0);
      placeProp('lamp', 8.0, 0, 3.8, 0);
      sprinkleFloorChunky(8);
      break;
    }
    case 'sala_riunioni': {
      // Grand center meeting table
      placeProp('long_table', 0, 0, 0, 0);
      placeProp('projector', 0, 0.78, 0, 0, {}, false);
      placeProp('papers', -1.3, 0.78, 0.1, 0.2, {}, false);
      placeProp('plate_stack', 1.3, 0.78, -0.1, 0, {}, false);
      placeProp('office_chair', -1.2, 0, -1.5, 0, { colorHex: '#0284c7' });
      placeProp('office_chair', 1.2, 0, -1.5, 0, { colorHex: '#0284c7' });
      placeProp('office_chair', -1.2, 0, 1.5, Math.PI, { colorHex: '#0284c7' });
      placeProp('office_chair', 1.2, 0, 1.5, Math.PI, { colorHex: '#0284c7' });
      // Quadrant breakout areas
      placeProp('long_table', -5.8, 0, -5.8, 0);
      placeProp('office_chair', -6.8, 0, -4.3, Math.PI);
      placeProp('office_chair', -4.8, 0, -4.3, Math.PI);
      placeProp('sofa', 5.8, 0, -5.8, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('phone_booth', 6.2, 0, 5.8, -Math.PI / 2);
      addWorkstation(-6.0, 6.2, Math.PI);
      placeProp('whiteboard', -4.0, 0, -3.8, 0.4);
      placeProp('whiteboard', 4.0, 0, 3.8, -0.4);
      placeProp('whiteboard', 7.8, 0, -3.6, Math.PI / 2);
      placeProp('bookcase', -4.2, 0, -8.2, 0);
      placeProp('bookcase', 4.2, 0, 8.2, Math.PI);
      placeProp('lamp', -8.0, 0, -3.8, 0);
      placeProp('lamp', 3.8, 0, -6.2, 0);
      placeProp('trash_bin', -3.6, 0, 3.8, 0);
      sprinkleFloorChunky(7);
      break;
    }
    case 'area_relax': {
      // Center games zone
      placeProp('foosball', 0, 0, -0.5, 0);
      placeProp('stool', -1.8, 0, -0.5, 0, { colorHex: '#f97316' });
      placeProp('stool', 1.8, 0, -0.5, 0, { colorHex: '#0ea5e9' });
      placeProp('small_plant', 0, 0, 1.6, 0);
      // Quadrant lounges & snack bars
      placeProp('sofa', -6.0, 0, -5.8, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('sofa', 6.0, 0, -5.8, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('sofa', -6.0, 0, 5.8, Math.PI, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('foosball', -5.6, 0, -3.5, Math.PI / 2);
      placeProp('vending_machine', 7.4, 0, 6.0, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('vending_machine', 5.2, 0, 6.0, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('bar_counter', 5.6, 0, -3.6, 0);
      placeProp('coffee_machine', 5.6, 1.05, -3.6, 0, {}, false);
      placeProp('bookcase', -4.0, 0, 8.2, Math.PI);
      placeProp('lamp', -8.0, 0, -3.8, 0);
      placeProp('lamp', 3.8, 0, -6.2, 0);
      placeProp('lamp', 8.0, 0, 3.8, 0);
      placeProp('trash_bin', 3.6, 0, 5.8, 0);
      placeProp('trash_bin', -3.6, 0, 3.8, 0);
      sprinkleFloorChunky(8);
      break;
    }
    case 'mensa': {
      // Center communal dining table
      placeProp('long_table', 0, 0, 0, 0, { colorHex: '#e2e8f0' });
      placeProp('plate_stack', -0.9, 0.78, 0, 0, {}, false);
      placeProp('plate_stack', 0.9, 0.78, 0, 0, {}, false);
      placeProp('dining_chair', -1.2, 0, -1.4, 0);
      placeProp('dining_chair', 1.2, 0, -1.4, 0);
      placeProp('dining_chair', -1.2, 0, 1.4, Math.PI);
      placeProp('dining_chair', 1.2, 0, 1.4, Math.PI);
      // Quadrant bar & dining clusters
      placeProp('bar_counter', -5.6, 0, -6.2, 0);
      placeProp('coffee_machine', -6.4, 1.05, -6.2, 0, {}, false);
      placeProp('plate_stack', -4.8, 1.05, -6.1, 0, {}, false);
      placeProp('bar_counter', 5.6, 0, -6.2, 0, { colorHex: '#0284c7' });
      placeProp('coffee_machine', 5.6, 1.05, -6.2, 0, {}, false);
      placeProp('fridge', 7.4, 0, 5.8, 0);
      placeProp('fridge', 5.4, 0, 5.8, 0, { colorHex: '#bae6fd' });
      placeProp('fridge', -7.6, 0, 3.8, Math.PI / 2, { colorHex: '#fecdd3' });
      placeProp('long_table', -5.6, 0, 5.8, 0, { colorHex: '#e2e8f0' });
      placeProp('plate_stack', -5.6, 0.78, 5.8, 0, {}, false);
      placeProp('dining_chair', -6.6, 0, 4.3, 0);
      placeProp('dining_chair', -4.6, 0, 4.3, 0);
      placeProp('vending_machine', 3.8, 0, 3.8, 0, { colorHex: '#ec4899' });
      placeProp('stool', -5.6, 0, -4.4, 0, { colorHex: '#f97316' });
      placeProp('stool', 5.6, 0, -4.4, 0, { colorHex: '#10b981' });
      placeProp('trash_bin', -3.6, 0, -4.0, 0);
      placeProp('trash_bin', 3.6, 0, 6.2, 0);
      sprinkleFloorChunky(7);
      break;
    }
    case 'archivio': {
      // Center archive rack & box pile
      placeProp('garage_shelf', 0, 0, -0.7, 0);
      placeProp('cardboard_box', -0.9, 0, 1.1, 0.15);
      placeProp('cardboard_box', 0.9, 0, 1.1, -0.2);
      // Dense library & shelf aisles
      placeProp('bookcase', -6.8, 0, -6.8, 0);
      placeProp('bookcase', -4.2, 0, -6.8, 0);
      placeProp('bookcase', 4.2, 0, -6.8, 0);
      placeProp('bookcase', 6.8, 0, -6.8, 0);
      placeProp('bookcase', -6.8, 0, 6.8, Math.PI);
      placeProp('bookcase', 6.8, 0, 6.8, Math.PI);
      placeProp('garage_shelf', -6.2, 0, -3.8, 0);
      placeProp('garage_shelf', 6.2, 0, 3.8, 0);
      addWorkstation(5.6, -4.0, Math.PI);
      placeProp('printer', -3.8, 0, 4.2, 0);
      placeProp('cardboard_box', -4.0, 0, 6.4, 0.25);
      placeProp('cardboard_box', 4.0, 0, 6.4, -0.2);
      placeProp('cardboard_box', -7.8, 0, 3.8, 0.1);
      placeProp('trash_bin', -3.8, 0, -4.0, 0);
      placeProp('lamp', 8.0, 0, -3.8, 0);
      sprinkleFloorChunky(9);
      break;
    }
    case 'lab_tech': {
      // Center hardware bench
      placeProp('long_table', 0, 0, 0, 0, { colorHex: '#475569' });
      placeProp('monitor', -1.0, 0.78, 0, 0, {}, false);
      placeProp('monitor', 1.0, 0.78, 0, 0, {}, false);
      placeProp('projector', 0, 0.78, 0, 0, {}, false);
      placeProp('stool', -1.1, 0, 1.4, 0, { colorHex: '#6366f1' });
      placeProp('stool', 1.1, 0, 1.4, 0, { colorHex: '#06b6d4' });
      // Server racks & booths
      placeProp('server_rack', -7.2, 0, -6.2, 0);
      placeProp('server_rack', -5.4, 0, -6.2, 0);
      placeProp('server_rack', -3.6, 0, -6.2, 0);
      placeProp('server_rack', 7.2, 0, -6.2, 0);
      placeProp('phone_booth', 5.0, 0, -6.0, 0);
      placeProp('phone_booth', -6.2, 0, 6.0, Math.PI / 2);
      addWorkstation(6.0, 6.0, Math.PI);
      placeProp('safe', -3.8, 0, 4.2, 0);
      placeProp('printer', 3.8, 0, -3.8, 0);
      placeProp('pillar', -3.8, 0, -3.8, 0);
      placeProp('pillar', 3.8, 0, 3.8, 0);
      placeProp('trash_bin', -8.0, 0, 3.8, 0);
      placeProp('lamp', 8.0, 0, 3.8, 0);
      sprinkleFloorChunky(7);
      break;
    }
    case 'palestra': {
      // Center trophy podium & bench
      placeProp('trophy', 0, 0, -0.6, 0);
      placeProp('bench', 0, 0, 1.3, 0);
      // Treadmills, benches, vending & weights
      placeProp('treadmill', -7.0, 0, -5.8, 0);
      placeProp('treadmill', -5.0, 0, -5.8, 0);
      placeProp('treadmill', 5.0, 0, -5.8, 0);
      placeProp('treadmill', 7.0, 0, -5.8, 0);
      placeProp('bench', -6.0, 0, 5.6, 0);
      placeProp('bench', 6.0, 0, 5.6, 0);
      placeProp('vending_machine', -7.4, 0, 3.8, Math.PI / 2, { colorHex: '#10b981' });
      placeProp('fridge', 7.4, 0, 3.8, -Math.PI / 2, { colorHex: '#38bdf8' });
      placeProp('trophy', -3.8, 0, -3.8, 0);
      placeProp('trophy', 3.8, 0, 3.8, 0);
      placeProp('pillar', 3.8, 0, -3.8, 0);
      placeProp('pillar', -3.8, 0, 3.8, 0);
      placeProp('stool', -3.8, 0, 6.2, 0, { colorHex: '#16a34a' });
      placeProp('stool', 3.8, 0, 6.2, 0, { colorHex: '#16a34a' });
      placeProp('trash_bin', -3.6, 0, -6.2, 0);
      placeProp('trash_bin', 3.6, 0, -6.2, 0);
      sprinkleFloorChunky(7);
      break;
    }
    case 'direzione': {
      // Center VIP table & trophy
      placeProp('long_table', 0, 0, 0, 0, { colorHex: '#a47148' });
      placeProp('trophy', 0, 0.78, 0, 0, {}, false);
      placeProp('office_chair', -1.2, 0, 1.5, Math.PI, { colorHex: '#d97706' });
      placeProp('office_chair', 1.2, 0, 1.5, Math.PI, { colorHex: '#d97706' });
      // VIP desks, safes, sofas & pillars
      addWorkstation(-6.2, -6.2, 0);
      addWorkstation(6.2, 6.2, Math.PI);
      placeProp('safe', 6.4, 0, -6.2, 0);
      placeProp('safe', 4.2, 0, -6.2, 0);
      placeProp('sofa', -6.0, 0, 6.0, Math.PI, { colorHex: '#4f46e5' });
      placeProp('sofa', 6.0, 0, -3.6, 0, { colorHex: '#b45309' });
      placeProp('bookcase', -4.0, 0, -8.2, 0);
      placeProp('bookcase', -4.0, 0, 8.2, Math.PI);
      placeProp('phone_booth', -7.4, 0, 3.8, Math.PI / 2);
      placeProp('trophy', -3.8, 0, -3.8, 0);
      placeProp('pillar', 3.8, 0, -3.8, 0);
      placeProp('pillar', -3.8, 0, 3.8, 0);
      placeProp('lamp', 8.0, 0, -3.8, 0);
      placeProp('lamp', -8.0, 0, -3.8, 0);
      sprinkleFloorChunky(7);
      break;
    }
    case 'auditorium': {
      // Center sculpture monument
      placeProp('monument', 0, 0, 0, 0);
      placeProp('bench', -2.2, 0, 0, Math.PI / 2);
      placeProp('bench', 2.2, 0, 0, -Math.PI / 2);
      // Quadrant stage & seating
      placeProp('monument', -6.0, 0, -6.0, 0.4);
      placeProp('phone_booth', 6.2, 0, -6.0, 0);
      placeProp('phone_booth', -6.2, 0, 6.0, Math.PI / 2);
      placeProp('long_table', 5.8, 0, 5.8, 0);
      placeProp('sofa', -3.8, 0, -3.8, 0.3, { colorHex: '#9333ea' });
      placeProp('sofa', 3.8, 0, -3.8, -0.3, { colorHex: '#6366f1' });
      placeProp('trophy', 3.8, 0, 3.8, 0);
      placeProp('pillar', -3.8, 0, 3.8, 0);
      placeProp('pillar', 7.8, 0, 3.6, 0);
      placeProp('dining_chair', 4.8, 0, 7.2, Math.PI);
      placeProp('dining_chair', 6.8, 0, 7.2, Math.PI);
      placeProp('lamp', -8.0, 0, -3.8, 0);
      placeProp('lamp', 8.0, 0, -3.8, 0);
      sprinkleFloorChunky(8);
      break;
    }
    case 'giardino': {
      // Center courtyard monument & benches
      placeProp('monument', 0, 0, 0, 0, { colorHex: '#10b981' });
      placeProp('bench', -2.2, 0, 0, Math.PI / 2);
      placeProp('bench', 2.2, 0, 0, -Math.PI / 2);
      // Patio seating, scooters, hydrants & kiosk
      placeProp('bench', -6.0, 0, -6.0, Math.PI / 4);
      placeProp('bench', 6.0, 0, 6.0, -Math.PI / 4);
      placeProp('bar_counter', -5.8, 0, 5.8, 0, { colorHex: '#15803d' });
      placeProp('coffee_machine', -5.8, 1.05, 5.8, 0, {}, false);
      placeProp('stool', -6.6, 0, 4.2, 0, { colorHex: '#fbbf24' });
      placeProp('stool', -5.0, 0, 4.2, 0, { colorHex: '#fbbf24' });
      placeProp('scooter', 6.2, 0, -5.8, 0.3, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('scooter', 4.2, 0, -6.2, -0.4, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('scooter', -4.2, 0, -3.8, 0.8, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('hydrant', -7.8, 0, -3.8, 0);
      placeProp('hydrant', 7.8, 0, 3.8, 0);
      placeProp('vending_machine', 3.8, 0, 4.0, 0, { colorHex: '#0ea5e9' });
      placeProp('trash_bin', 3.8, 0, -3.8, 0);
      placeProp('trash_bin', -3.8, 0, 3.8, 0);
      placeProp('lamp', -4.0, 0, -7.8, 0);
      placeProp('lamp', 4.0, 0, 7.8, 0);
      sprinkleFloorChunky(9);
      break;
    }
    case 'garage': {
      // Center cargo & pillar island
      placeProp('cardboard_box', -0.9, 0, -0.6, 0.15);
      placeProp('cardboard_box', 0.9, 0, -0.6, -0.1);
      placeProp('hydrant', 0, 0, 1.1, 0);
      placeProp('stool', -1.8, 0, 1.0, 0, { colorHex: '#f59e0b' });
      placeProp('stool', 1.8, 0, 1.0, 0, { colorHex: '#3b82f6' });
      // Fleet of vehicles + heavy racks in 4 quadrants
      placeProp('car', -5.9, 0, -5.9, 0, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp(room.index >= 8 ? 'suv' : 'car', 5.9, 0, -5.9, Math.PI, {
        colorHex: pick(rng, ACCENT_PALETTE),
      });
      placeProp(room.index >= 10 ? 'truck' : 'forklift', 6.1, 0, 5.9, 0, {
        colorHex: pick(rng, ACCENT_PALETTE),
      });
      placeProp('forklift', -6.1, 0, 5.9, 0, { colorHex: '#f59e0b' });
      placeProp('scooter', -3.7, 0, 4.2, 0.3, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('scooter', 3.7, 0, 4.2, -0.3, { colorHex: pick(rng, ACCENT_PALETTE) });
      placeProp('garage_shelf', -8.1, 0, -5.6, Math.PI / 2);
      placeProp('garage_shelf', 8.1, 0, -5.6, -Math.PI / 2);
      placeProp('garage_shelf', -3.7, 0, -4.4, Math.PI / 2);
      placeProp('garage_shelf', 3.7, 0, -4.4, -Math.PI / 2);
      placeProp('bench', -8.2, 0, 5.8, Math.PI / 2);
      placeProp('bench', 8.2, 0, 5.8, -Math.PI / 2);
      placeProp('hydrant', -3.6, 0, -7.8, 0);
      placeProp('hydrant', 3.6, 0, 7.8, 0);
      placeProp('trash_bin', -3.6, 0, 7.8, 0);
      placeProp('trash_bin', 3.6, 0, -7.8, 0);
      sprinkleFloorChunky(7);
      break;
    }
  }

  return props;
}

const NPC_ARCHETYPES: Record<
  NpcDifficulty,
  {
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
> = {
  low: {
    tier: 2,
    maxHp: 75,
    xp: 75,
    label: 'Stagista Sprint',
    speed: 2.7,
    radius: 0.42,
    colorHex: '#0ea5e9',
    accentHex: '#fde047',
    scale: 0.85,
    description: 'Veloce, completo azzurro, cappellino giallo e block-notes.',
    imagePath: './screenshots/npcs/stagista-sprint.png',
  },
  medium: {
    tier: 4,
    maxHp: 175,
    xp: 165,
    label: 'Consulente IT',
    speed: 2.25,
    radius: 0.5,
    colorHex: '#8b5cf6',
    accentHex: '#34d399',
    scale: 1.04,
    description: 'Completo viola con visore tech verde acqua e spalline rinforzate.',
    imagePath: './screenshots/npcs/consulente-it.png',
  },
  high: {
    tier: 7,
    maxHp: 380,
    xp: 380,
    label: 'Dirigente VIP',
    speed: 1.85,
    radius: 0.6,
    colorHex: '#dc2626',
    accentHex: '#fbbf24',
    scale: 1.28,
    description: 'Giacca rossa, corona dorata, spallacci d’oro e alta resistenza.',
    imagePath: './screenshots/npcs/dirigente-vip.png',
  },
  director: {
    tier: 12,
    maxHp: 750,
    xp: 900,
    label: 'Direttore Generale',
    speed: 1.75,
    radius: 0.66,
    colorHex: '#1e3a8a',
    accentHex: '#f59e0b',
    scale: 1.42,
    description: 'Completo blu notte con doppia fascia dorata, medaglione e valigetta blindata.',
    imagePath: './screenshots/npcs/direttore-generale.png',
  },
  cyber: {
    tier: 20,
    maxHp: 1400,
    xp: 1950,
    label: 'Magnate Cyber-Tech',
    speed: 2.0,
    radius: 0.72,
    colorHex: '#312e81',
    accentHex: '#22d3ee',
    scale: 1.54,
    description: 'Armatura indigo neon con visore olografico ciano, reattore sul petto e spallacci tech.',
    imagePath: './screenshots/npcs/magnate-cyber-tech.png',
  },
  galactic: {
    tier: 30,
    maxHp: 2500,
    xp: 4000,
    label: 'Presidente Galattico',
    speed: 1.65,
    radius: 0.8,
    colorHex: '#f8fafc',
    accentHex: '#fbbf24',
    scale: 1.68,
    description: 'Abito imperiale bianco e platino con corona stellare, mantello e anello dorato.',
    imagePath: './screenshots/npcs/presidente-galattico.png',
  },
};

export const NPC_ARCHETYPES_LIST = (
  ['low', 'medium', 'high', 'director', 'cyber', 'galactic'] as const
).map((difficulty) => ({
  difficulty,
  ...NPC_ARCHETYPES[difficulty],
}));

function populateRoomNpcs(room: RoomCell, worldSeed: number): NpcDefinition[] {
  const rng = mulberry32((worldSeed ^ ((room.index + 53) * 83492791)) >>> 0);
  const cx = room.gx * ROOM_SIZE;
  const cz = room.gz * ROOM_SIZE;
  const count = room.index === 0 ? 2 : rng() > 0.4 ? 3 : 2;
  const npcs: NpcDefinition[] = [];

  const solidFloorProps = room.props.filter((p) => p.solid && p.y === 0);

  for (let i = 0; i < count; i++) {
    let difficulty: NpcDifficulty;
    if (room.index === 0) {
      difficulty = i === 0 ? 'low' : 'medium';
    } else if (room.index <= 3) {
      difficulty = pick(rng, ['low', 'low', 'medium']);
    } else if (room.index === 4) {
      difficulty = pick(rng, ['low', 'medium', 'high']);
    } else if (room.index <= 9) {
      difficulty =
        i === 0 && room.index % 2 === 1
          ? 'director'
          : pick(rng, ['low', 'medium', 'high', 'director']);
    } else if (room.index <= 15) {
      difficulty =
        i === 0 && room.index % 2 === 0
          ? 'cyber'
          : pick(rng, ['medium', 'high', 'director', 'cyber']);
    } else {
      difficulty =
        i === 0 && room.index % 2 === 0
          ? 'galactic'
          : pick(rng, ['high', 'director', 'cyber', 'galactic']);
    }

    const spec = NPC_ARCHETYPES[difficulty];
    let spawnLx = i === 0 ? 3.2 : -2.2;
    let spawnLz = i === 0 ? -2.2 : 3.2;

    for (let attempt = 0; attempt < 24; attempt++) {
      const lx = randRange(rng, -7.2, 7.2);
      const lz = randRange(rng, -7.2, 7.2);
      if (room.index === 0 && Math.hypot(lx - -4.5, lz) < 3.0) continue;

      const wx = cx + lx;
      const wz = cz + lz;
      const overlapsProp = solidFloorProps.some(
        (p) =>
          Math.abs(wx - p.x) < p.halfW + spec.radius + 0.45 &&
          Math.abs(wz - p.z) < p.halfD + spec.radius + 0.45,
      );
      const overlapsOtherNpc = npcs.some(
        (n) => Math.hypot(wx - n.startX, wz - n.startZ) < 2.0,
      );
      if (!overlapsProp && !overlapsOtherNpc) {
        spawnLx = lx;
        spawnLz = lz;
        break;
      }
    }

    npcs.push({
      id: `npc_${room.index}_${i}`,
      roomIndex: room.index,
      difficulty,
      tier: spec.tier,
      maxHp: spec.maxHp,
      xp: spec.xp,
      label: spec.label,
      speed: spec.speed * randRange(rng, 0.92, 1.08),
      radius: spec.radius,
      startX: cx + spawnLx,
      startZ: cz + spawnLz,
      colorHex: spec.colorHex,
      accentHex: spec.accentHex,
      scale: spec.scale,
    });
  }

  return npcs;
}

function createRoomCell(index: number, gx: number, gz: number, worldSeed: number): RoomCell {
  const rng = mulberry32((worldSeed ^ ((index + 17) * 1597334677)) >>> 0);
  const theme = pickThemeForRoom(index, rng);
  const spec = THEME_SPECS[theme];
  const tierBand = Math.min(10, 1 + Math.floor(index / 3));

  const cell: RoomCell = {
    index,
    gx,
    gz,
    theme,
    name: index === 0 ? spec.name : `${spec.name} #${index + 1}`,
    subtitle: spec.subtitle,
    floorColor: spec.floorColor,
    floorGrainColor: spec.floorGrainColor,
    floorPattern: spec.floorPattern,
    accentColor: spec.accentColor,
    isOutdoor: spec.isOutdoor,
    tierBand,
    connections: [],
    walls: [],
    props: [],
    npcs: [],
  };
  cell.props = populateRoomProps(cell, worldSeed);
  cell.walls = computeRoomWalls(cell, worldSeed);
  cell.npcs = populateRoomNpcs(cell, worldSeed);
  return cell;
}

function addGateBetween(
  fromRoom: RoomCell,
  toRoom: RoomCell,
  dir: CardinalDir,
  gateTier: number | null,
  worldSeed: number,
): void {
  const opp = DIR_DELTA[dir].opp;
  let gateId: string | null = null;

  if (gateTier !== null) {
    const cx = fromRoom.gx * ROOM_SIZE;
    const cz = fromRoom.gz * ROOM_SIZE;
    const dx = DIR_DELTA[dir].dx;
    const dz = DIR_DELTA[dir].dz;
    const gxPos = cx + dx * ROOM_HALF;
    const gzPos = cz + dz * ROOM_HALF;
    const rotY = dir === 'N' || dir === 'S' ? 0 : Math.PI / 2;

    const gateKind: PropKind =
      gateTier <= 3
        ? 'gate_wood_glass'
        : gateTier <= 5
          ? 'gate_partition'
          : 'reinforced_door';
    gateId = `gate_${fromRoom.index}_${toRoom.index}`;

    fromRoom.props.push(
      makeProp(gateId, gateKind, fromRoom.index, gxPos, 0, gzPos, rotY, {
        tier: gateTier,
        xp: gateTier * 40,
        unlocksRoomIndex: toRoom.index,
      }),
    );
  }

  fromRoom.connections.push({
    dir,
    targetIndex: toRoom.index,
    gateTier,
    gateId,
  });
  toRoom.connections.push({
    dir: opp,
    targetIndex: fromRoom.index,
    gateTier,
    gateId,
  });

  fromRoom.walls = computeRoomWalls(fromRoom, worldSeed);
  toRoom.walls = computeRoomWalls(toRoom, worldSeed);
}

export interface WorldGraph {
  worldSeed: number;
  rooms: RoomCell[];
  coordMap: Map<string, number>; // "gx,gz" -> room index
}

export function createInitialWorldGraph(worldSeed: number, minRooms = 18): WorldGraph {
  const rooms: RoomCell[] = [];
  const coordMap = new Map<string, number>();

  const root = createRoomCell(0, 0, 0, worldSeed);
  rooms.push(root);
  coordMap.set('0,0', 0);

  const graph: WorldGraph = { worldSeed, rooms, coordMap };
  expandWorldGraph(graph, 0, minRooms);
  return graph;
}

/**
 * Deterministically expands the infinite corporate building around anchor rooms
 * until at least `targetTotalRooms` rooms exist AND every room within 2 hops of `anchorRoomIndex`
 * has outgoing frontier rooms. Guarantees zero overlaps and 100% reachability!
 */
export function expandWorldGraph(
  graph: WorldGraph,
  anchorRoomIndex: number,
  targetTotalRooms: number,
): number[] {
  const modifiedRoomIndices = new Set<number>();

  // BFS from anchor to find frontier rooms within depth <= 3
  const distMap = new Map<number, number>();
  const queue: number[] = [anchorRoomIndex];
  distMap.set(anchorRoomIndex, 0);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = distMap.get(cur)!;
    if (d >= 3) continue;
    const room = graph.rooms[cur];
    if (!room) continue;
    for (const c of room.connections) {
      if (!distMap.has(c.targetIndex)) {
        distMap.set(c.targetIndex, d + 1);
        queue.push(c.targetIndex);
      }
    }
  }

  // Expand from leaf/low-degree rooms near anchor, or overall frontier if needed
  let safety = 0;
  while (graph.rooms.length < targetTotalRooms && safety < 400) {
    safety++;

    // Candidate parents: prefer rooms near anchor with < 3 connections, or any room with < 3 connections
    const candidates = graph.rooms.filter((r) => {
      if (r.connections.length >= 3) return false;
      return ALL_DIRS.some((dir) => {
        const nx = r.gx + DIR_DELTA[dir].dx;
        const nz = r.gz + DIR_DELTA[dir].dz;
        return !graph.coordMap.has(`${nx},${nz}`);
      });
    });

    if (candidates.length === 0) break;

    candidates.sort((a, b) => {
      const da = distMap.get(a.index) ?? 99;
      const db = distMap.get(b.index) ?? 99;
      if (da !== db) return da - db;
      return a.connections.length - b.connections.length || a.index - b.index;
    });

    const parent = candidates[0];
    const rng = mulberry32((graph.worldSeed ^ ((parent.index + 31) * 73856093) ^ safety) >>> 0);

    // Available directions sorted to prefer directions that also have free neighbors (avoid boxing in)
    const freeDirs = ALL_DIRS.filter((dir) => {
      const nx = parent.gx + DIR_DELTA[dir].dx;
      const nz = parent.gz + DIR_DELTA[dir].dz;
      return !graph.coordMap.has(`${nx},${nz}`);
    });
    if (freeDirs.length === 0) continue;

    // Room 0 always picks East first for classic open sightline, then another random dir
    let chosenDir: CardinalDir;
    if (parent.index === 0 && freeDirs.includes('E')) {
      chosenDir = 'E';
    } else {
      chosenDir = pick(rng, freeDirs);
    }

    const nx = parent.gx + DIR_DELTA[chosenDir].dx;
    const nz = parent.gz + DIR_DELTA[chosenDir].dz;
    const newIndex = graph.rooms.length;
    const child = createRoomCell(newIndex, nx, nz, graph.worldSeed);

    // Gentle progressive gate tiering: Room 0's East door is always open (null) so player can roam 2 rooms at Lv. 1,
    // and roughly half of subsequent corridors are open archways while others are breakable level gates!
    let gateTier: number | null = null;
    if (parent.index === 0 && chosenDir === 'E') {
      gateTier = null;
    } else if (newIndex % 2 === 0) {
      gateTier = Math.min(7, 2 + Math.floor(newIndex / 3));
    }

    graph.rooms.push(child);
    graph.coordMap.set(`${nx},${nz}`, newIndex);
    addGateBetween(parent, child, chosenDir, gateTier, graph.worldSeed);

    modifiedRoomIndices.add(parent.index);
    modifiedRoomIndices.add(child.index);

    const parentDist = distMap.get(parent.index);
    if (parentDist !== undefined) {
      distMap.set(child.index, parentDist + 1);
    }
  }

  return Array.from(modifiedRoomIndices);
}

export function reconstructWorldGraph(
  worldSeed: number,
  visitedRoomIndices: readonly number[],
  unlockedRoomIndices: readonly number[] = [],
  baseMinRooms = 20,
): WorldGraph {
  const graph = createInitialWorldGraph(worldSeed, baseMinRooms);

  // Replay the exact frontier expansions triggered as each room was visited in order
  for (const vIdx of visitedRoomIndices) {
    if (vIdx === 0) continue;
    if (!graph.rooms[vIdx]) {
      expandWorldGraph(graph, 0, vIdx + 1);
    }
    const targetRooms = Math.max(graph.rooms.length + 4, vIdx + 16);
    expandWorldGraph(graph, vIdx, targetRooms);
  }

  const maxUnlocked = unlockedRoomIndices.reduce((m, idx) => Math.max(m, idx), 0);
  if (maxUnlocked >= graph.rooms.length) {
    expandWorldGraph(graph, 0, maxUnlocked + 4);
  }

  return graph;
}

export function findRoomIndexAtPosition(graph: WorldGraph, x: number, z: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const gx = Math.round(x / ROOM_SIZE);
  const gz = Math.round(z / ROOM_SIZE);
  const idx = graph.coordMap.get(`${gx},${gz}`);
  return idx ?? null;
}

export function isExteriorBoundaryWall(
  graph: WorldGraph,
  room: Pick<RoomCell, 'gx' | 'gz'>,
  edge: CardinalDir,
): boolean {
  const d = DIR_DELTA[edge];
  return !graph.coordMap.has(`${room.gx + d.dx},${room.gz + d.dz}`);
}

export function clampPositionInsideRooms(
  graph: WorldGraph,
  x: number,
  z: number,
  radius: number,
  fallbackX: number,
  fallbackZ: number,
): { x: number; z: number } {
  const margin = Math.max(0.42, radius);

  const clampCellEdges = (gx: number, gz: number, px: number, pz: number): { x: number; z: number } => {
    const cx = gx * ROOM_SIZE;
    const cz = gz * ROOM_SIZE;
    let cxOut = px;
    let czOut = pz;
    if (!graph.coordMap.has(`${gx - 1},${gz}`)) {
      cxOut = Math.max(cx - ROOM_HALF + margin, cxOut);
    }
    if (!graph.coordMap.has(`${gx + 1},${gz}`)) {
      cxOut = Math.min(cx + ROOM_HALF - margin, cxOut);
    }
    if (!graph.coordMap.has(`${gx},${gz - 1}`)) {
      czOut = Math.max(cz - ROOM_HALF + margin, czOut);
    }
    if (!graph.coordMap.has(`${gx},${gz + 1}`)) {
      czOut = Math.min(cz + ROOM_HALF - margin, czOut);
    }
    return { x: cxOut, z: czOut };
  };

  const targetGx = Math.round(x / ROOM_SIZE);
  const targetGz = Math.round(z / ROOM_SIZE);
  if (graph.coordMap.has(`${targetGx},${targetGz}`)) {
    const clamped = clampCellEdges(targetGx, targetGz, x, z);
    if (findRoomIndexAtPosition(graph, clamped.x, clamped.z) !== null) {
      return clamped;
    }
  }

  const fbIdx = findRoomIndexAtPosition(graph, fallbackX, fallbackZ);
  if (fbIdx !== null) {
    const fbRoom = graph.rooms[fbIdx];
    const clamped = clampCellEdges(fbRoom.gx, fbRoom.gz, x, z);
    if (findRoomIndexAtPosition(graph, clamped.x, clamped.z) !== null) {
      return clamped;
    }
    const cx = fbRoom.gx * ROOM_SIZE;
    const cz = fbRoom.gz * ROOM_SIZE;
    return {
      x: Math.max(cx - ROOM_HALF + margin, Math.min(cx + ROOM_HALF - margin, x)),
      z: Math.max(cz - ROOM_HALF + margin, Math.min(cz + ROOM_HALF - margin, z)),
    };
  }

  const r0 = graph.rooms[0];
  if (!r0) return { x: 0, z: 0 };
  const cx = r0.gx * ROOM_SIZE;
  const cz = r0.gz * ROOM_SIZE;
  return {
    x: Math.max(cx - ROOM_HALF + margin, Math.min(cx + ROOM_HALF - margin, x)),
    z: Math.max(cz - ROOM_HALF + margin, Math.min(cz + ROOM_HALF - margin, z)),
  };
}

export function getRoomIndexAtPosition(graph: WorldGraph, x: number, z: number): number {
  return findRoomIndexAtPosition(graph, x, z) ?? 0;
}
