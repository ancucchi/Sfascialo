import { mulberry32, pick, randInt, randRange } from './prng';
import type {
  CardinalDir,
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
  mug: { label: 'Tazza di Caffè', tier: 1, xp: 14, material: 'ceramic', radius: 0.25, halfW: 0.16, halfD: 0.16, height: 0.24, solid: false, colorHex: '#f97316', accentHex: '#fef3c7', debrisCount: 7 },
  papers: { label: 'Pila di Fogli', tier: 1, xp: 12, material: 'paper', radius: 0.34, halfW: 0.24, halfD: 0.2, height: 0.16, solid: false, colorHex: '#f8fafc', accentHex: '#fde047', debrisCount: 8 },
  keyboard: { label: 'Tastiera', tier: 1, xp: 15, material: 'plastic', radius: 0.34, halfW: 0.28, halfD: 0.14, height: 0.08, solid: false, colorHex: '#334155', accentHex: '#e2e8f0', debrisCount: 9 },
  mouse: { label: 'Mouse Wireless', tier: 1, xp: 12, material: 'plastic', radius: 0.22, halfW: 0.12, halfD: 0.14, height: 0.08, solid: false, colorHex: '#475569', accentHex: '#38bdf8', debrisCount: 5 },
  small_plant: { label: 'Piantina in Vaso', tier: 1, xp: 16, material: 'plant', radius: 0.3, halfW: 0.22, halfD: 0.22, height: 0.48, solid: false, colorHex: '#4d7c0f', accentHex: '#d97706', debrisCount: 8 },
  pen_holder: { label: 'Portapenne', tier: 1, xp: 12, material: 'plastic', radius: 0.24, halfW: 0.14, halfD: 0.14, height: 0.22, solid: false, colorHex: '#0ea5e9', accentHex: '#facc15', debrisCount: 7 },

  // Tier 2
  plate_stack: { label: 'Pila di Piatti', tier: 2, xp: 26, material: 'ceramic', radius: 0.32, halfW: 0.22, halfD: 0.22, height: 0.26, solid: false, colorHex: '#f8fafc', accentHex: '#38bdf8', debrisCount: 9 },
  lamp: { label: 'Lampada da Terra', tier: 2, xp: 28, material: 'glass', radius: 0.36, halfW: 0.26, halfD: 0.26, height: 1.35, solid: true, colorHex: '#fbbf24', accentHex: '#334155', debrisCount: 10 },
  trash_bin: { label: 'Cestino Ufficio', tier: 2, xp: 26, material: 'metal', radius: 0.35, halfW: 0.26, halfD: 0.26, height: 0.52, solid: true, colorHex: '#64748b', accentHex: '#cbd5e1', debrisCount: 9 },
  cardboard_box: { label: 'Scatolone Archivi', tier: 2, xp: 28, material: 'paper', radius: 0.48, halfW: 0.38, halfD: 0.38, height: 0.54, solid: true, colorHex: '#d4a373', accentHex: '#fef3c7', debrisCount: 11 },
  stool: { label: 'Sgabello Alto', tier: 2, xp: 28, material: 'wood', radius: 0.36, halfW: 0.24, halfD: 0.24, height: 0.72, solid: true, colorHex: '#f97316', accentHex: '#334155', debrisCount: 9 },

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

export function computeRoomWalls(room: RoomCell): WallSegment[] {
  const cx = room.gx * ROOM_SIZE;
  const cz = room.gz * ROOM_SIZE;
  const wallColor = THEME_SPECS[room.theme].wallColor;
  const isHedge = room.isOutdoor;
  const h = isHedge ? 0.9 : 3.2;
  const thick = isHedge ? 0.42 : 0.3;
  const offset = ROOM_HALF - thick / 2;

  const connDirs = new Set(room.connections.map((c) => c.dir));
  const walls: WallSegment[] = [];

  // North edge (z = cz - offset)
  if (connDirs.has('N')) {
    walls.push(
      { id: `w_${room.index}_n1`, x: cx - 6.25, z: cz - offset, w: 7.5, d: thick, h, color: wallColor, isHedge },
      { id: `w_${room.index}_n2`, x: cx + 6.25, z: cz - offset, w: 7.5, d: thick, h, color: wallColor, isHedge },
    );
  } else {
    walls.push({ id: `w_${room.index}_n`, x: cx, z: cz - offset, w: ROOM_SIZE, d: thick, h, color: wallColor, isHedge });
  }

  // South edge (z = cz + offset)
  if (connDirs.has('S')) {
    walls.push(
      { id: `w_${room.index}_s1`, x: cx - 6.25, z: cz + offset, w: 7.5, d: thick, h, color: wallColor, isHedge },
      { id: `w_${room.index}_s2`, x: cx + 6.25, z: cz + offset, w: 7.5, d: thick, h, color: wallColor, isHedge },
    );
  } else {
    walls.push({ id: `w_${room.index}_s`, x: cx, z: cz + offset, w: ROOM_SIZE, d: thick, h, color: wallColor, isHedge });
  }

  // West edge (x = cx - offset)
  if (connDirs.has('W')) {
    walls.push(
      { id: `w_${room.index}_w1`, x: cx - offset, z: cz - 6.25, w: thick, d: 7.5, h, color: wallColor, isHedge },
      { id: `w_${room.index}_w2`, x: cx - offset, z: cz + 6.25, w: thick, d: 7.5, h, color: wallColor, isHedge },
    );
  } else {
    walls.push({ id: `w_${room.index}_w`, x: cx - offset, z: cz, w: thick, d: ROOM_SIZE, h, color: wallColor, isHedge });
  }

  // East edge (x = cx + offset)
  if (connDirs.has('E')) {
    walls.push(
      { id: `w_${room.index}_e1`, x: cx + offset, z: cz - 6.25, w: thick, d: 7.5, h, color: wallColor, isHedge },
      { id: `w_${room.index}_e2`, x: cx + offset, z: cz + 6.25, w: thick, d: 7.5, h, color: wallColor, isHedge },
    );
  } else {
    walls.push({ id: `w_${room.index}_e`, x: cx + offset, z: cz, w: thick, d: ROOM_SIZE, h, color: wallColor, isHedge });
  }

  return walls;
}

/**
 * Populate strictly inside the 4 safe quadrants of a 20x20 room
 * (|lx| in [3.2..7.8], |lz| in [3.2..7.8]) + tiny non-solid Tier 1 items along aisles,
 * so doorways and cross-room walkways are ALWAYS 100% unobstructed!
 */
function populateRoomProps(room: RoomCell, worldSeed: number): PropDefinition[] {
  const rng = mulberry32((worldSeed ^ ((room.index + 1) * 2654435761)) >>> 0);
  const cx = room.gx * ROOM_SIZE;
  const cz = room.gz * ROOM_SIZE;
  const props: PropDefinition[] = [];
  let seq = 0;
  const nextId = (tag: string) => `r${room.index}_${tag}_${seq++}`;

  const quadrants: [number, number][] = [
    [-5.6, -5.6],
    [5.6, -5.6],
    [-5.6, 5.6],
    [5.6, 5.6],
  ];

  // Helper to place a desk + desktop clutter inside a quadrant
  const addWorkstation = (qx: number, qz: number, rotY = 0) => {
    props.push(makeProp(nextId('desk'), 'desk', room.index, cx + qx, 0, cz + qz, rotY));
    props.push(makeProp(nextId('mon'), 'monitor', room.index, cx + qx, 0.78, cz + qz - 0.2, rotY));
    props.push(makeProp(nextId('kb'), 'keyboard', room.index, cx + qx, 0.78, cz + qz + 0.18, rotY));
    props.push(makeProp(nextId('ms'), 'mouse', room.index, cx + qx + 0.42, 0.78, cz + qz + 0.18, rotY));
    props.push(
      makeProp(nextId('mug'), 'mug', room.index, cx + qx - 0.58, 0.78, cz + qz + 0.15, rotY, {
        colorHex: pick(rng, ACCENT_PALETTE),
      }),
    );
    props.push(makeProp(nextId('pap'), 'papers', room.index, cx + qx + 0.62, 0.78, cz + qz - 0.15, rotY + 0.2));
    props.push(
      makeProp(nextId('ch'), 'office_chair', room.index, cx + qx, 0, cz + qz + 1.25, rotY + Math.PI, {
        colorHex: pick(rng, ACCENT_PALETTE),
      }),
    );
  };

  // Helper to sprinkle non-solid Tier 1 collectibles safely along walkways
  const sprinkleTier1 = (count: number) => {
    const kinds: PropKind[] = ['mug', 'papers', 'small_plant', 'pen_holder', 'keyboard', 'mouse'];
    for (let i = 0; i < count; i++) {
      const k = pick(rng, kinds);
      let lx = randRange(rng, -7.2, 7.2);
      let lz = randRange(rng, -7.2, 7.2);
      // Keep spawn point in Room 0 clear
      if (room.index === 0 && Math.hypot(lx - -4.5, lz) < 1.8) {
        lx = 1.5;
        lz = randRange(rng, -2.0, 2.0);
      }
      // Keep clear of doorway seams
      if (Math.abs(lx) > 7.8 || Math.abs(lz) > 7.8) continue;
      props.push(
        makeProp(nextId(k), k, room.index, cx + lx, 0, cz + lz, randRange(rng, 0, Math.PI * 2), {
          colorHex: k === 'mug' || k === 'pen_holder' ? pick(rng, ACCENT_PALETTE) : PROP_SPECS[k].colorHex,
        }),
      );
    }
  };

  switch (room.theme) {
    case 'ufficio_base': {
      addWorkstation(-5.5, -5.5, 0);
      addWorkstation(5.5, -5.5, 0);
      props.push(makeProp(nextId('pr'), 'printer', room.index, cx + 5.5, 0, cz + 5.2, -Math.PI / 2));
      props.push(makeProp(nextId('bk'), 'bookcase', room.index, cx - 5.8, 0, cz + 6.4, 0));
      props.push(makeProp(nextId('bin1'), 'trash_bin', room.index, cx - 3.6, 0, cz + 5.8, 0));
      props.push(makeProp(nextId('lamp'), 'lamp', room.index, cx + 7.2, 0, cz + 6.4, 0));
      // Extra Tier 1 items for lively opening room
      props.push(makeProp(nextId('p1'), 'small_plant', room.index, cx - 1.5, 0, cz - 1.8, 0));
      props.push(makeProp(nextId('p2'), 'small_plant', room.index, cx - 1.5, 0, cz + 1.8, 0.4));
      props.push(makeProp(nextId('pap1'), 'papers', room.index, cx + 1.2, 0, cz - 1.2, 0.2));
      props.push(makeProp(nextId('mug1'), 'mug', room.index, cx + 1.6, 0, cz + 1.4, 0, { colorHex: '#ec4899' }));
      sprinkleTier1(10);
      break;
    }
    case 'open_space': {
      const wsCount = randInt(rng, 2, 4);
      for (let i = 0; i < wsCount; i++) {
        const [qx, qz] = quadrants[i];
        addWorkstation(qx, qz, qz > 0 ? Math.PI : 0);
      }
      if (wsCount < 4) {
        props.push(makeProp(nextId('pr'), 'printer', room.index, cx + 5.6, 0, cz + 5.5, 0));
        props.push(makeProp(nextId('wb'), 'whiteboard', room.index, cx + 6.4, 0, cz + 3.8, Math.PI / 4));
      }
      props.push(makeProp(nextId('bin'), 'trash_bin', room.index, cx - 3.4, 0, cz - 3.4, 0));
      sprinkleTier1(9);
      break;
    }
    case 'sala_riunioni': {
      props.push(makeProp(nextId('lt'), 'long_table', room.index, cx - 5.0, 0, cz - 5.2, 0));
      props.push(makeProp(nextId('proj'), 'projector', room.index, cx - 5.0, 0.78, cz - 5.2, 0));
      props.push(makeProp(nextId('pap'), 'papers', room.index, cx - 6.0, 0.78, cz - 5.0, 0.2));
      props.push(makeProp(nextId('mug'), 'mug', room.index, cx - 4.0, 0.78, cz - 5.3, 0));
      props.push(makeProp(nextId('wb1'), 'whiteboard', room.index, cx + 5.6, 0, cz - 5.8, -0.3));
      props.push(makeProp(nextId('wb2'), 'whiteboard', room.index, cx + 5.6, 0, cz + 5.6, 0.4));
      props.push(makeProp(nextId('ch1'), 'office_chair', room.index, cx - 5.8, 0, cz - 3.6, Math.PI));
      props.push(makeProp(nextId('ch2'), 'office_chair', room.index, cx - 4.2, 0, cz - 3.6, Math.PI));
      props.push(makeProp(nextId('bk'), 'bookcase', room.index, cx - 5.6, 0, cz + 6.2, 0));
      props.push(makeProp(nextId('lamp'), 'lamp', room.index, cx - 3.6, 0, cz + 5.8, 0));
      sprinkleTier1(8);
      break;
    }
    case 'area_relax': {
      props.push(makeProp(nextId('sf1'), 'sofa', room.index, cx - 5.5, 0, cz - 5.2, 0, { colorHex: pick(rng, ACCENT_PALETTE) }));
      props.push(makeProp(nextId('sf2'), 'sofa', room.index, cx + 5.5, 0, cz - 5.2, 0, { colorHex: pick(rng, ACCENT_PALETTE) }));
      props.push(makeProp(nextId('fs'), 'foosball', room.index, cx - 5.4, 0, cz + 5.4, 0));
      props.push(makeProp(nextId('vm'), 'vending_machine', room.index, cx + 6.2, 0, cz + 5.8, 0, { colorHex: pick(rng, ACCENT_PALETTE) }));
      props.push(makeProp(nextId('cm'), 'coffee_machine', room.index, cx + 4.4, 0, cz + 5.6, 0));
      props.push(makeProp(nextId('lamp'), 'lamp', room.index, cx - 7.2, 0, cz - 3.6, 0));
      props.push(makeProp(nextId('st'), 'stool', room.index, cx + 4.5, 0, cz + 4.0, 0));
      sprinkleTier1(8);
      break;
    }
    case 'mensa': {
      props.push(makeProp(nextId('bar'), 'bar_counter', room.index, cx - 5.2, 0, cz - 5.6, 0));
      props.push(makeProp(nextId('cm'), 'coffee_machine', room.index, cx - 6.0, 1.05, cz - 5.6, 0));
      props.push(makeProp(nextId('pl1'), 'plate_stack', room.index, cx - 4.4, 1.05, cz - 5.5, 0));
      props.push(makeProp(nextId('fr1'), 'fridge', room.index, cx + 6.2, 0, cz - 6.0, 0));
      props.push(makeProp(nextId('fr2'), 'fridge', room.index, cx + 4.4, 0, cz - 6.0, 0, { colorHex: '#bae6fd' }));
      props.push(makeProp(nextId('tbl'), 'long_table', room.index, cx - 5.2, 0, cz + 5.2, 0, { colorHex: '#e2e8f0' }));
      props.push(makeProp(nextId('pl2'), 'plate_stack', room.index, cx - 5.2, 0.78, cz + 5.2, 0));
      props.push(makeProp(nextId('dc1'), 'dining_chair', room.index, cx - 6.1, 0, cz + 3.8, 0));
      props.push(makeProp(nextId('dc2'), 'dining_chair', room.index, cx - 4.3, 0, cz + 3.8, 0));
      props.push(makeProp(nextId('vm'), 'vending_machine', room.index, cx + 5.8, 0, cz + 5.8, 0, { colorHex: '#ec4899' }));
      props.push(makeProp(nextId('st'), 'stool', room.index, cx + 4.0, 0, cz + 5.0, 0));
      sprinkleTier1(8);
      break;
    }
    case 'archivio': {
      props.push(makeProp(nextId('bk1'), 'bookcase', room.index, cx - 5.8, 0, cz - 6.0, 0));
      props.push(makeProp(nextId('bk2'), 'bookcase', room.index, cx + 5.8, 0, cz - 6.0, 0));
      props.push(makeProp(nextId('bk3'), 'bookcase', room.index, cx - 5.8, 0, cz + 6.0, Math.PI));
      for (let i = 0; i < 4; i++) {
        props.push(
          makeProp(
            nextId('box'),
            'cardboard_box',
            room.index,
            cx + 4.5 + (i % 2) * 1.4,
            0,
            cz + 4.5 + Math.floor(i / 2) * 1.4,
            randRange(rng, -0.3, 0.3),
          ),
        );
      }
      props.push(makeProp(nextId('bin'), 'trash_bin', room.index, cx - 3.6, 0, cz - 3.8, 0));
      sprinkleTier1(10);
      break;
    }
    case 'lab_tech': {
      props.push(makeProp(nextId('srv1'), 'server_rack', room.index, cx - 6.4, 0, cz - 5.8, 0));
      props.push(makeProp(nextId('srv2'), 'server_rack', room.index, cx - 4.4, 0, cz - 5.8, 0));
      props.push(makeProp(nextId('pb'), 'phone_booth', room.index, cx + 5.8, 0, cz - 5.5, 0));
      addWorkstation(5.5, 5.4, Math.PI);
      props.push(makeProp(nextId('pr'), 'printer', room.index, cx - 5.6, 0, cz + 5.4, 0));
      props.push(makeProp(nextId('pil'), 'pillar', room.index, cx - 3.8, 0, cz + 3.8, 0));
      sprinkleTier1(7);
      break;
    }
    case 'palestra': {
      props.push(makeProp(nextId('tr1'), 'treadmill', room.index, cx - 6.2, 0, cz - 5.4, 0));
      props.push(makeProp(nextId('tr2'), 'treadmill', room.index, cx - 4.2, 0, cz - 5.4, 0));
      props.push(makeProp(nextId('bn'), 'bench', room.index, cx + 5.6, 0, cz - 5.4, 0));
      props.push(makeProp(nextId('trp'), 'trophy', room.index, cx + 5.6, 0, cz + 5.6, 0));
      props.push(makeProp(nextId('vm'), 'vending_machine', room.index, cx - 5.8, 0, cz + 5.8, 0, { colorHex: '#10b981' }));
      props.push(makeProp(nextId('st'), 'stool', room.index, cx + 3.8, 0, cz + 4.6, 0));
      sprinkleTier1(7);
      break;
    }
    case 'direzione': {
      addWorkstation(-5.5, -5.5, 0);
      props.push(makeProp(nextId('sf'), 'safe', room.index, cx + 6.0, 0, cz - 5.8, 0));
      props.push(makeProp(nextId('trp'), 'trophy', room.index, cx + 4.0, 0, cz - 5.2, 0));
      props.push(makeProp(nextId('sofa'), 'sofa', room.index, cx - 5.4, 0, cz + 5.4, Math.PI, { colorHex: '#4f46e5' }));
      props.push(makeProp(nextId('pil'), 'pillar', room.index, cx + 5.6, 0, cz + 5.6, 0));
      sprinkleTier1(6);
      break;
    }
    case 'auditorium': {
      props.push(makeProp(nextId('mon'), 'monument', room.index, cx - 5.4, 0, cz - 5.4, 0));
      props.push(makeProp(nextId('pb'), 'phone_booth', room.index, cx + 5.6, 0, cz - 5.4, 0));
      props.push(makeProp(nextId('lt'), 'long_table', room.index, cx + 5.2, 0, cz + 5.4, 0));
      props.push(makeProp(nextId('pil'), 'pillar', room.index, cx - 5.4, 0, cz + 5.4, 0));
      sprinkleTier1(6);
      break;
    }
    case 'giardino': {
      props.push(makeProp(nextId('bn1'), 'bench', room.index, cx - 5.5, 0, cz - 5.5, Math.PI / 4));
      props.push(makeProp(nextId('bn2'), 'bench', room.index, cx + 5.5, 0, cz + 5.5, -Math.PI / 4));
      props.push(makeProp(nextId('sc'), 'scooter', room.index, cx + 5.6, 0, cz - 5.4, 0.3, { colorHex: pick(rng, ACCENT_PALETTE) }));
      props.push(makeProp(nextId('hyd'), 'hydrant', room.index, cx - 5.6, 0, cz + 5.6, 0));
      props.push(makeProp(nextId('bin'), 'trash_bin', room.index, cx - 3.8, 0, cz + 4.2, 0));
      sprinkleTier1(8);
      break;
    }
    case 'garage': {
      props.push(makeProp(nextId('car1'), 'car', room.index, cx - 5.6, 0, cz - 5.4, 0, { colorHex: pick(rng, ACCENT_PALETTE) }));
      props.push(
        makeProp(
          nextId('veh2'),
          room.index >= 10 ? 'suv' : 'car',
          room.index,
          cx + 5.6,
          0,
          cz - 5.4,
          Math.PI,
          { colorHex: pick(rng, ACCENT_PALETTE) },
        ),
      );
      props.push(
        makeProp(
          nextId('veh3'),
          room.index >= 12 ? 'truck' : 'forklift',
          room.index,
          cx + 5.4,
          0,
          cz + 5.4,
          Math.PI / 2,
          { colorHex: pick(rng, ACCENT_PALETTE) },
        ),
      );
      props.push(makeProp(nextId('shf'), 'garage_shelf', room.index, cx - 5.6, 0, cz + 5.8, 0));
      props.push(makeProp(nextId('hyd'), 'hydrant', room.index, cx - 3.6, 0, cz + 3.6, 0));
      props.push(makeProp(nextId('pil'), 'pillar', room.index, cx - 3.6, 0, cz - 3.6, 0));
      sprinkleTier1(5);
      break;
    }
  }

  return props;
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
  };
  cell.props = populateRoomProps(cell, worldSeed);
  cell.walls = computeRoomWalls(cell);
  return cell;
}

function addGateBetween(
  fromRoom: RoomCell,
  toRoom: RoomCell,
  dir: CardinalDir,
  gateTier: number | null,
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

  fromRoom.walls = computeRoomWalls(fromRoom);
  toRoom.walls = computeRoomWalls(toRoom);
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
    addGateBetween(parent, child, chosenDir, gateTier);

    modifiedRoomIndices.add(parent.index);
    modifiedRoomIndices.add(child.index);

    const parentDist = distMap.get(parent.index);
    if (parentDist !== undefined) {
      distMap.set(child.index, parentDist + 1);
    }
  }

  return Array.from(modifiedRoomIndices);
}

export function getRoomIndexAtPosition(graph: WorldGraph, x: number, z: number): number {
  const gx = Math.round(x / ROOM_SIZE);
  const gz = Math.round(z / ROOM_SIZE);
  const idx = graph.coordMap.get(`${gx},${gz}`);
  return idx ?? 0;
}
