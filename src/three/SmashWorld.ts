import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CozyAudioEngine } from '../audio/cozyAudio';
import {
  DEFAULT_CAMERA_ZOOM,
  computeAimDirection,
  computeCameraOrbitOffset,
  computeCameraRelativeMove,
  computeChaosEffectBudget,
  computeContextualControls,
  computeFirstPersonCameraTransform,
  computeTopDownCameraTransform,
  computeTouchDragControls,
  detectTouchMobileEnvironment,
  ensureSafePlayerPosition,
  formatVideoModeLabel,
  getLevelInfo,
  getWeaponForLevel,
  propToAABB,
  resolveCircleAABB,
  resolveNpcHitAttempt,
  resolveSmashAttempt,
  resolveWallHitAttempt,
  stepCameraZoom,
  toggleCameraViewMode,
  wallToAABB,
  type AABBBox,
} from '../game/rules';
import type {
  CameraViewMode,
  MapRoomSummary,
  NpcDefinition,
  PropDefinition,
  RoomCell,
  SaveState,
  WallSegment,
  WeaponDefinition,
} from '../game/types';
import {
  ROOM_SIZE,
  clampPositionInsideRooms,
  expandWorldGraph,
  getRoomIndexAtPosition,
  isExteriorBoundaryWall,
  reconstructWorldGraph,
  type WorldGraph,
} from '../game/worldGen';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createTileFloorTexture,
  createWoodFloorTexture,
} from './proceduralTextures';
import {
  createNpcCharacter,
  createPlayerCharacter,
  createPropMesh,
  createTreeGroup,
  createWeaponMesh,
  getStdMat,
  type NpcRig,
  type PlayerRig,
  type WeaponRig,
} from './propModels';
import { renderSoftware3DFrame } from './software3dRenderer';

export type GameMode = 'title' | 'playing' | 'paused';

export interface FloatingCue {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'xp' | 'locked' | 'level' | 'zone';
}

export interface TouchStickOverlay {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

export interface WorldCallbacks {
  onStateChange: (
    state: SaveState,
    graph: WorldGraph,
    reason: 'tick' | 'smash' | 'levelup' | 'unlock' | 'explore',
  ) => void;
  onFloatingCue: (cue: FloatingCue) => void;
  onBannerEvent: (event: {
    kind: 'levelup' | 'unlock';
    title: string;
    subtitle: string;
  }) => void;
  onCameraChange?: (viewMode: CameraViewMode, zoom: number) => void;
  onTouchStickChange?: (stick: TouchStickOverlay | null) => void;
  onTouchModeChange?: (isTouch: boolean) => void;
}

interface PropRuntime {
  def: PropDefinition;
  group: THREE.Group;
  aabb: AABBBox;
  destroyed: boolean;
  wobbleTimer: number;
  lockedCooldown: number;
}

interface WallRuntime {
  def: WallSegment;
  group: THREE.Group;
  crackLow: THREE.Mesh | null;
  crackHigh: THREE.Mesh | null;
  aabb: AABBBox;
  hp: number;
  destroyed: boolean;
  wobbleTimer: number;
  hitCooldown: number;
  lockedCooldown: number;
}

interface NpcRuntime {
  def: NpcDefinition;
  rig: NpcRig;
  x: number;
  z: number;
  rotY: number;
  targetX: number;
  targetZ: number;
  waypointTimer: number;
  walkDistance: number;
  hp: number;
  destroyed: boolean;
  wobbleTimer: number;
  hitCooldown: number;
  lockedCooldown: number;
}

interface RoomMount {
  cell: RoomCell;
  rootGroup: THREE.Group;
  wallGroup: THREE.Group;
  wallRuntimes: WallRuntime[];
  wallBoxes: AABBBox[];
  propRuntimes: PropRuntime[];
  npcRuntimes: NpcRuntime[];
}

interface DebrisSlot {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  colorHex: string;
}

interface ShockwaveSlot {
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
  mesh: THREE.Mesh;
}

interface FlashPopSlot {
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
  mesh: THREE.Mesh;
}

interface ScorchSlot {
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  mesh: THREE.Mesh;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class SmashWorld {
  private container: HTMLElement;
  private audio: CozyAudioEngine;
  private callbacks: WorldCallbacks;

  private renderer: THREE.WebGLRenderer | null = null;
  private domElement!: HTMLCanvasElement;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private isFallback2d = false;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private keyLight!: THREE.DirectionalLight;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastCullGx = Number.NaN;
  private lastCullGz = Number.NaN;
  private groundMesh!: THREE.Mesh;
  private worldContainer!: THREE.Group;
  private isSoftwareGl = false;
  private videoModeLabel = 'WebGL';

  private playerRig!: PlayerRig;
  private playerShadow!: THREE.Mesh;
  private smashRing!: THREE.Mesh;
  private smashRingTimer = 0;

  private equippedWeapon: WeaponDefinition = getWeaponForLevel(1);
  private thirdPersonWeapon: WeaponRig | null = null;
  private fpWeaponRoot!: THREE.Group;
  private fpWeaponRig: WeaponRig | null = null;
  private swingArc!: THREE.Mesh;
  private swingTimer = 0;
  private weaponTime = 0;
  private shockwaves: ShockwaveSlot[] = [];
  private shockwaveCursor = 0;
  private flashPops: FlashPopSlot[] = [];
  private flashPopCursor = 0;
  private scorches: ScorchSlot[] = [];
  private scorchCursor = 0;

  private graph!: WorldGraph;
  private roomMounts = new Map<number, RoomMount>();
  private floorMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
  private maxAniso = 1;

  private debrisMesh: THREE.InstancedMesh | null = null;
  private debrisPool: DebrisSlot[] = [];
  private debrisCursor = 0;
  private activeDebrisCount = 0;
  private maxDebris = 180;

  private mode: GameMode = 'title';
  private saveState: SaveState;
  private keys = new Set<string>();
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirZ = 0;
  private hitstopTimer = 0;
  private hitstopCooldown = 0;
  private chaosBurstCooldown = 0;
  private chaosBurstsThisFrame = 0;
  private cueWindowTimer = 0;
  private cuesInWindow = 0;
  private lastDatasetCache = { yaw: '', zoom: '', view: '', weapon: '', x: '', z: '' };
  private trauma = 0;
  private walkDistance = 0;
  private squashX = 1;
  private squashY = 1;
  private cueCounter = 1;
  private saveThrottleTimer = 0;
  private tourTime = 0;
  private cameraYaw = 0;
  private targetCameraYaw = 0;
  private cameraPitch = -0.05;
  private targetCameraPitch = -0.05;
  private cameraZoom = DEFAULT_CAMERA_ZOOM;
  private targetCameraZoom = DEFAULT_CAMERA_ZOOM;
  private viewMode: CameraViewMode = 'standard';
  private dragLook = {
    active: false,
    moved: 0,
    startX: 0,
    startY: 0,
    startYaw: 0,
    startPitch: -0.05,
  };
  private isTouchMode = false;
  private touchMove = {
    active: false,
    pointerId: -1,
    originX: 0,
    originY: 0,
    dx: 0,
    dy: 0,
    movedMax: 0,
  };
  private touchLook = {
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startYaw: 0,
    startPitch: -0.05,
  };
  private mobileYawHold = 0;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private ndcVec = new THREE.Vector2();
  private rayHitVec = new THREE.Vector3();

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private canvasBounds = { left: 0, top: 0, width: 1440, height: 900 };
  private cleanupListeners: () => void = () => {};

  constructor(
    container: HTMLElement,
    initialState: SaveState,
    audio: CozyAudioEngine,
    callbacks: WorldCallbacks,
  ) {
    this.container = container;
    this.saveState = structuredClone(initialState);
    this.audio = audio;
    this.callbacks = callbacks;
    this.isTouchMode = detectTouchMobileEnvironment({
      hasCoarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)')?.matches),
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      userAgent: navigator.userAgent ?? '',
    });

    this.initRendererAndScene();
    this.buildPlayer();
    this.buildDebrisPool();
    this.buildChaosPools();
    this.rebuildWorldFromSeed(this.saveState);
    this.bindEvents();

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.startLoop();
  }

  private createStyledCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.tabIndex = 0;
    return canvas;
  }

  private tryCreateWebGLRenderer(): {
    renderer: THREE.WebGLRenderer;
    isSoftware: boolean;
    isWebGL2: boolean;
    canvas: HTMLCanvasElement;
  } | null {
    const attempts: Array<{
      kind: 'webgl2' | 'webgl' | 'experimental-webgl';
      attrs: WebGLContextAttributes;
    }> = [
      {
        kind: 'webgl2',
        attrs: {
          alpha: false,
          antialias: true,
          depth: true,
          stencil: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        kind: 'webgl2',
        attrs: {
          alpha: false,
          antialias: false,
          depth: true,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        kind: 'webgl',
        attrs: {
          alpha: false,
          antialias: false,
          depth: true,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
      {
        kind: 'experimental-webgl',
        attrs: {
          alpha: false,
          antialias: false,
          depth: true,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
      },
    ];

    for (const attempt of attempts) {
      // Fresh canvas per attempt so a partial/failed context never poisons subsequent attempts or 2D fallback
      const candidateCanvas = this.createStyledCanvas();
      let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
      try {
        gl = candidateCanvas.getContext(attempt.kind, attempt.attrs) as
          | WebGLRenderingContext
          | WebGL2RenderingContext
          | null;
      } catch {
        gl = null;
      }
      if (!gl) continue;

      let isSoftware = attempt.kind === 'webgl';
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)) {
          isSoftware = true;
        }
      } catch {
        // Ignore debug extension errors
      }

      try {
        const renderer = new THREE.WebGLRenderer({
          canvas: candidateCanvas,
          context: gl,
          antialias: !isSoftware && Boolean(attempt.attrs.antialias),
          preserveDrawingBuffer: true,
          powerPreference: 'default',
        });
        return {
          renderer,
          isSoftware,
          isWebGL2: attempt.kind === 'webgl2',
          canvas: candidateCanvas,
        };
      } catch {
        // Continue to next fallback attempt with a fresh canvas
      }
    }

    return null;
  }

  private initRendererAndScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    const webgl = this.tryCreateWebGLRenderer();
    if (webgl) {
      this.domElement = webgl.canvas;
      this.container.appendChild(this.domElement);
      this.renderer = webgl.renderer;
      this.isSoftwareGl = webgl.isSoftware;
      this.isFallback2d = false;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.02;
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(width, height);
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.domElement.dataset.renderer = 'webgl';
      this.videoModeLabel = formatVideoModeLabel({
        hasWebGL: true,
        isWebGL2: webgl.isWebGL2,
        isSoftwareGl: webgl.isSoftware,
      });
      this.domElement.dataset.videoMode = this.videoModeLabel;
    } else {
      const canvas = this.createStyledCanvas();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      this.domElement = canvas;
      this.container.appendChild(this.domElement);
      this.renderer = null;
      this.isSoftwareGl = false;
      this.isFallback2d = true;
      this.ctx2d = canvas.getContext('2d');
      this.domElement.dataset.renderer = 'canvas2d';
      this.videoModeLabel = formatVideoModeLabel({ hasWebGL: false });
      this.domElement.dataset.videoMode = this.videoModeLabel;
    }

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color('#c7e4f6');
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog('#c7e4f6', 64, 155);

    this.rebuildEnvironment();

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.08, 190);
    this.camera.position.set(8, 16, 18);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(this.camera);

    // Keep direct lighting rich enough that the scene stays bright even if a mobile GPU purges PMREM textures
    const ambient = new THREE.AmbientLight('#fffaf0', 0.45);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#e6f4ff', '#d4c3af', 0.92);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#fff2da', 1.48);
    this.keyLight.position.set(16, 28, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rim = new THREE.DirectionalLight('#cbeafe', 0.62);
    rim.position.set(-18, 14, -20);
    this.scene.add(rim);

    // Infinite lawn plane centered under player
    const groundGeo = new THREE.PlaneGeometry(240, 240);
    const groundMat = getStdMat('#7eb964', 0.92, 0.0);
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(0, -0.04, 0);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    this.worldContainer = new THREE.Group();
    this.scene.add(this.worldContainer);
  }

  private rebuildEnvironment(): void {
    if (!this.renderer || this.disposed) return;
    let roomEnv: RoomEnvironment | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    try {
      roomEnv = new RoomEnvironment();
      pmrem = new THREE.PMREMGenerator(this.renderer);
      const nextTarget = pmrem.fromScene(roomEnv, 0.04);
      this.envRenderTarget?.dispose();
      this.envRenderTarget = nextTarget;
      this.scene.environment = nextTarget.texture;
      // Blend IBL softly so metals glint without making the scene depend solely on offscreen half-float targets
      this.scene.environmentIntensity = 0.55;
    } catch {
      this.scene.environment = null;
    } finally {
      roomEnv?.dispose();
      pmrem?.dispose();
    }
  }

  private updateRoomVisibility(px: number, pz: number, force = false): void {
    const pgx = Math.round(px / ROOM_SIZE);
    const pgz = Math.round(pz / ROOM_SIZE);
    if (!force && pgx === this.lastCullGx && pgz === this.lastCullGz) return;
    this.lastCullGx = pgx;
    this.lastCullGz = pgz;
    // Keep only rooms within 3 cells (~60-70m, well inside fog end) visible to lower mobile GPU draw pressure
    for (const mount of this.roomMounts.values()) {
      const distCells = Math.max(
        Math.abs(mount.cell.gx - pgx),
        Math.abs(mount.cell.gz - pgz),
      );
      mount.rootGroup.visible = distCells <= 3;
    }
  }

  private getFloorMaterial(cell: RoomCell): THREE.MeshStandardMaterial {
    const key = `${cell.floorPattern}_${cell.floorColor}_${cell.floorGrainColor}`;
    let mat = this.floorMaterialCache.get(key);
    if (mat) return mat;

    if (cell.floorPattern === 'wood') {
      const tex = createWoodFloorTexture(cell.floorColor, cell.floorGrainColor, this.maxAniso, 5, 5);
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.72, metalness: 0.02 });
    } else if (cell.floorPattern === 'tile') {
      const tex = createTileFloorTexture(cell.floorColor, cell.floorGrainColor, '#b5c1c9', this.maxAniso, 6, 6);
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.65, metalness: 0.02 });
    } else if (cell.floorPattern === 'asphalt') {
      const tex = createAsphaltTexture(this.maxAniso);
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.85, metalness: 0.02 });
    } else {
      mat = new THREE.MeshStandardMaterial({ color: cell.floorColor, roughness: 0.9, metalness: 0.0 });
    }
    this.floorMaterialCache.set(key, mat);
    return mat;
  }

  private isWallBreachedByTwin(w: WallSegment): boolean {
    const destroyedSet = new Set(this.saveState.destroyedWallIds);
    if (destroyedSet.has(w.id)) return true;
    for (const mount of this.roomMounts.values()) {
      for (const wr of mount.wallRuntimes) {
        if (!wr.destroyed && !destroyedSet.has(wr.def.id)) continue;
        if (Math.hypot(wr.def.x - w.x, wr.def.z - w.z) < 0.78) {
          return true;
        }
      }
    }
    return false;
  }

  private buildRoomWallRuntimes(cell: RoomCell): {
    wallGroup: THREE.Group;
    wallRuntimes: WallRuntime[];
    wallBoxes: AABBBox[];
  } {
    const wallGroup = new THREE.Group();
    const trimMat = getStdMat('#64748b', 0.5, 0.2);
    const crackMat = getStdMat('#334155', 0.9, 0.05);
    const wallRuntimes: WallRuntime[] = [];

    for (const w of cell.walls) {
      const segGroup = new THREE.Group();
      const mat = getStdMat(w.isHedge ? '#4f854f' : w.color, w.isHedge ? 0.85 : 0.72, 0.02);
      const baseH = w.isHedge ? 0 : Math.min(0.14, w.h * 0.2);
      const wallH = Math.max(0.1, w.h - baseH);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, wallH, w.d), mat);
      mesh.position.set(w.x, baseH + wallH / 2, w.z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      segGroup.add(mesh);

      if (!w.isHedge) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w.w + 0.02, baseH, w.d + 0.02), trimMat);
        trim.position.set(w.x, baseH / 2, w.z);
        segGroup.add(trim);
      }

      // Crack indicators revealed as wall HP drops
      const isHoriz = w.w >= w.d;
      const crackLow = new THREE.Mesh(
        new THREE.BoxGeometry(isHoriz ? w.w * 0.48 : w.w + 0.04, 0.1, isHoriz ? w.d + 0.04 : w.d * 0.48),
        crackMat,
      );
      crackLow.position.set(w.x, w.h * 0.42, w.z);
      crackLow.rotation.z = isHoriz ? 0.32 : 0;
      crackLow.rotation.x = isHoriz ? 0 : 0.32;

      const crackHigh = new THREE.Mesh(
        new THREE.BoxGeometry(isHoriz ? w.w * 0.62 : w.w + 0.05, 0.12, isHoriz ? w.d + 0.05 : w.d * 0.62),
        crackMat,
      );
      crackHigh.position.set(w.x, w.h * 0.62, w.z);
      crackHigh.rotation.z = isHoriz ? -0.38 : 0;
      crackHigh.rotation.x = isHoriz ? 0 : -0.38;

      const isExterior = this.graph ? isExteriorBoundaryWall(this.graph, cell, w.edge) : false;
      const savedHp = this.saveState.wallHpMap[w.id];
      const hp = isExterior
        ? w.maxHp
        : typeof savedHp === 'number'
          ? Math.min(w.maxHp, savedHp)
          : w.maxHp;
      const broken = !isExterior && (this.isWallBreachedByTwin(w) || hp <= 0);

      crackLow.visible = !broken && hp < w.maxHp * 0.72;
      crackHigh.visible = !broken && hp < w.maxHp * 0.38;
      segGroup.add(crackLow);
      segGroup.add(crackHigh);
      segGroup.visible = !broken;
      wallGroup.add(segGroup);

      wallRuntimes.push({
        def: w,
        group: segGroup,
        crackLow,
        crackHigh,
        aabb: wallToAABB(w),
        hp: broken ? 0 : hp,
        destroyed: broken,
        wobbleTimer: 0,
        hitCooldown: 0,
        lockedCooldown: 0,
      });
    }

    const wallBoxes = wallRuntimes.filter((wr) => !wr.destroyed).map((wr) => wr.aabb);
    return { wallGroup, wallRuntimes, wallBoxes };
  }

  private refreshMountWallBoxes(mount: RoomMount): void {
    mount.wallBoxes = mount.wallRuntimes.filter((wr) => !wr.destroyed).map((wr) => wr.aabb);
  }

  private mountRoomCell(cell: RoomCell): void {
    const existing = this.roomMounts.get(cell.index);
    if (existing) {
      // Rebuild wall group cleanly if connections expanded
      existing.rootGroup.remove(existing.wallGroup);
      existing.wallGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      const built = this.buildRoomWallRuntimes(cell);
      existing.rootGroup.add(built.wallGroup);
      existing.wallGroup = built.wallGroup;
      existing.wallRuntimes = built.wallRuntimes;
      existing.wallBoxes = built.wallBoxes;
      return;
    }

    const rootGroup = new THREE.Group();
    const cx = cell.gx * ROOM_SIZE;
    const cz = cell.gz * ROOM_SIZE;

    // Floor slab strictly inside this 20x20 cell
    const floorMat = this.getFloorMaterial(cell);
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_SIZE, ROOM_SIZE), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, 0.004, cz);
    floorMesh.receiveShadow = true;
    rootGroup.add(floorMesh);

    // Subtle accent center mat for cozy visual identity
    if (!cell.isOutdoor) {
      const matOverlay = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.016, 5.6),
        getStdMat(cell.accentColor, 0.88, 0.0, { transparent: true, opacity: 0.22 }),
      );
      matOverlay.position.set(cx, 0.012, cz);
      matOverlay.receiveShadow = true;
      rootGroup.add(matOverlay);
    } else {
      // Decorative corner trees strictly in outdoor corners
      const tree = createTreeGroup(1.0);
      tree.position.set(cx - 7.8, 0, cz + 7.8);
      rootGroup.add(tree);
    }

    const builtWalls = this.buildRoomWallRuntimes(cell);
    rootGroup.add(builtWalls.wallGroup);

    const destroyedSet = new Set(this.saveState.destroyedIds);
    const propRuntimes: PropRuntime[] = cell.props.map((def) => {
      const group = createPropMesh(def);
      group.position.set(def.x, def.y, def.z);
      group.rotation.y = def.rotY;
      const isGone = destroyedSet.has(def.id);
      group.visible = !isGone;
      rootGroup.add(group);
      return {
        def,
        group,
        aabb: propToAABB(def),
        destroyed: isGone,
        wobbleTimer: 0,
        lockedCooldown: 0,
      };
    });

    const destroyedNpcSet = new Set(this.saveState.destroyedNpcIds);
    const npcRuntimes: NpcRuntime[] = cell.npcs.map((def, idx) => {
      const rig = createNpcCharacter(def);
      const isGone = destroyedNpcSet.has(def.id);
      rig.root.position.set(def.startX, 0, def.startZ);
      rig.root.visible = !isGone;
      rootGroup.add(rig.root);
      const angle = ((cell.index + 1) * 1.7 + idx * 2.1) % (Math.PI * 2);
      return {
        def,
        rig,
        x: def.startX,
        z: def.startZ,
        rotY: angle,
        targetX: cx + Math.cos(angle) * 5.2,
        targetZ: cz + Math.sin(angle) * 5.2,
        waypointTimer: 1.5 + idx * 0.9,
        walkDistance: 0,
        hp: def.maxHp,
        destroyed: isGone,
        wobbleTimer: 0,
        hitCooldown: 0,
        lockedCooldown: 0,
      };
    });

    this.worldContainer.add(rootGroup);
    this.roomMounts.set(cell.index, {
      cell,
      rootGroup,
      wallGroup: builtWalls.wallGroup,
      wallRuntimes: builtWalls.wallRuntimes,
      wallBoxes: builtWalls.wallBoxes,
      propRuntimes,
      npcRuntimes,
    });
  }

  private rebuildWorldFromSeed(state: SaveState): void {
    // Clear existing room mounts
    for (const mount of this.roomMounts.values()) {
      this.worldContainer.remove(mount.rootGroup);
      mount.rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
    }
    this.roomMounts.clear();

    this.graph = reconstructWorldGraph(
      state.worldSeed,
      state.visitedRoomIndices,
      state.unlockedRoomIndices,
      20,
    );

    for (const cell of this.graph.rooms) {
      this.mountRoomCell(cell);
    }

    const safePos = ensureSafePlayerPosition(this.graph, this.saveState);
    this.saveState.playerPos = safePos;
    this.playerRig.root.position.set(safePos.x, 0, safePos.z);
    this.playerRig.root.rotation.y = state.playerRotY;
    this.playerShadow.position.set(safePos.x, 0.022, safePos.z);
    this.applyLevelScaleVisuals();
    this.updateRoomVisibility(safePos.x, safePos.z, true);
  }

  private ensureFrontierAroundRoom(roomIndex: number): void {
    const targetRooms = Math.max(this.graph.rooms.length + 4, roomIndex + 16);
    const modified = expandWorldGraph(this.graph, roomIndex, targetRooms);
    for (const idx of modified) {
      const cell = this.graph.rooms[idx];
      if (cell) this.mountRoomCell(cell);
    }
    for (const cell of this.graph.rooms) {
      if (!this.roomMounts.has(cell.index)) {
        this.mountRoomCell(cell);
      }
    }
    this.updateRoomVisibility(this.saveState.playerPos.x, this.saveState.playerPos.z, true);
  }

  private buildPlayer(): void {
    this.playerRig = createPlayerCharacter();
    this.scene.add(this.playerRig.root);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
    this.playerShadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 20), shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerShadow);

    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.smashRing = new THREE.Mesh(ringGeo, ringMat);
    this.smashRing.rotation.x = -Math.PI / 2;
    this.smashRing.position.y = 0.04;
    this.smashRing.visible = false;
    this.scene.add(this.smashRing);

    // First-person view-model anchor attached to camera
    this.fpWeaponRoot = new THREE.Group();
    this.fpWeaponRoot.position.set(0.44, -0.27, -0.66);
    this.fpWeaponRoot.visible = false;
    this.camera.add(this.fpWeaponRoot);

    // Sweeping cartoon slash arc
    const arcGeo = new THREE.RingGeometry(0.68, 1.48, 16, 1, -0.95, 1.9);
    const arcMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.swingArc = new THREE.Mesh(arcGeo, arcMat);
    this.swingArc.rotation.x = -Math.PI / 2;
    this.swingArc.position.y = 0.65;
    this.swingArc.visible = false;
    this.scene.add(this.swingArc);
  }

  private buildChaosPools(): void {
    const swCount = this.isTouchMode ? 8 : 12;
    const swGeo = new THREE.RingGeometry(0.36, 0.72, 18);
    for (let i = 0; i < swCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ active: false, age: 0, maxAge: 0.32, maxScale: 3, mesh });
    }

    const fpCount = this.isTouchMode ? 6 : 10;
    const flashGeo = new THREE.IcosahedronGeometry(0.46, 0);
    for (let i = 0; i < fpCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(flashGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.flashPops.push({ active: false, age: 0, maxAge: 0.2, maxScale: 1.5, mesh });
    }

    const scCount = this.isTouchMode ? 10 : 14;
    const scorchGeo = new THREE.CircleGeometry(0.56, 10);
    for (let i = 0; i < scCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#1e293b',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(scorchGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.scorches.push({ active: false, age: 0, maxAge: 4.2, baseScale: 1, mesh });
    }
  }

  private disposeWeaponRig(parent: THREE.Group, rig: WeaponRig | null): void {
    if (!rig) return;
    parent.remove(rig.root);
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
  }

  private syncEquippedWeapon(powerLevel: number): void {
    const next = getWeaponForLevel(powerLevel);
    const levelChanged = !this.thirdPersonWeapon || this.equippedWeapon.level !== next.level;
    this.equippedWeapon = next;
    if (!levelChanged) return;

    this.disposeWeaponRig(this.playerRig.weaponSocket, this.thirdPersonWeapon);
    this.thirdPersonWeapon = createWeaponMesh(next.id, next.isSparkling);
    this.thirdPersonWeapon.root.scale.setScalar(next.scale);
    this.playerRig.weaponSocket.add(this.thirdPersonWeapon.root);

    this.disposeWeaponRig(this.fpWeaponRoot, this.fpWeaponRig);
    this.fpWeaponRig = createWeaponMesh(next.id, next.isSparkling);
    // Angle FPS weapon prominently in lower-right foreground; Lv.21-40 sparkling variants appear noticeably larger
    const baseFpScale = Math.min(0.46, 0.35 + next.scale * 0.07);
    const fpScale = next.isSparkling ? Math.min(0.68, baseFpScale * 1.28) : baseFpScale;
    this.fpWeaponRig.root.scale.setScalar(fpScale);
    this.fpWeaponRig.root.rotation.set(0.18, -Math.PI * 0.82, 0.18);
    this.fpWeaponRoot.add(this.fpWeaponRig.root);
    this.domElement.dataset.weapon = next.id;
    this.domElement.dataset.weaponLevel = String(next.level);
    this.domElement.dataset.weaponSparkling = String(next.isSparkling);
  }

  private emitChaosImpact(
    x: number,
    y: number,
    z: number,
    intensity: number,
    leaveScorch = false,
    force = false,
  ): void {
    const maxPerFrame = this.isTouchMode ? 1 : 2;
    if (!force && (this.chaosBurstsThisFrame >= maxPerFrame || this.chaosBurstCooldown > 0)) {
      return;
    }
    this.chaosBurstsThisFrame += 1;
    if (!force) {
      this.chaosBurstCooldown = this.isTouchMode ? 0.08 : 0.05;
    }

    const w = this.equippedWeapon;
    const budget = computeChaosEffectBudget({
      chaosScale: w.chaosScale,
      intensity,
      shockwaveRings: w.shockwaveRings,
      isTouchMode: this.isTouchMode,
    });

    // 1. Cartoon Impact Flash Pop (clamped so Lv.20-40 stays crisp without filling the viewport)
    const fpSlot = this.flashPops[this.flashPopCursor];
    this.flashPopCursor = (this.flashPopCursor + 1) % this.flashPops.length;
    fpSlot.active = true;
    fpSlot.age = 0;
    fpSlot.maxAge = 0.16 + Math.min(0.1, budget.flashMaxScale * 0.04);
    fpSlot.maxScale = budget.flashMaxScale;
    fpSlot.mesh.position.set(x, Math.max(0.45, y), z);
    fpSlot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    (fpSlot.mesh.material as THREE.MeshBasicMaterial).color.set(w.flashColor);
    fpSlot.mesh.scale.setScalar(0.2);
    fpSlot.mesh.visible = true;

    // 2. Expanding Shockwave Rings (capped to prevent stacked full-screen alpha overdraw)
    for (let r = 0; r < budget.ringCount; r++) {
      const sw = this.shockwaves[this.shockwaveCursor];
      this.shockwaveCursor = (this.shockwaveCursor + 1) % this.shockwaves.length;
      sw.active = true;
      sw.age = -r * 0.04;
      sw.maxAge = 0.25 + r * 0.055;
      sw.maxScale = Math.min(
        this.isTouchMode ? 4.8 : 6.0,
        budget.ringMaxScale * (0.82 + r * 0.18),
      );
      sw.mesh.position.set(x, 0.038 + r * 0.005, z);
      (sw.mesh.material as THREE.MeshBasicMaterial).color.set(
        r % 2 === 0 ? w.shockwaveColor : w.flashColor,
      );
      sw.mesh.scale.setScalar(0.25);
      sw.mesh.visible = true;
    }

    // 3. Soot & Glowing Sparks Burst
    this.spawnCustomDebrisBurst(
      x,
      Math.max(0.35, y),
      z,
      0.55,
      0.4,
      0.55,
      budget.sparkCount,
      Math.min(10, w.level),
      w.flashColor,
      '#1e293b',
      (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.5) * 1.4,
    );

    // 4. Fading scorch / impact mark on floor for heavy hits
    if (leaveScorch || (force && w.level >= 3)) {
      const sc = this.scorches[this.scorchCursor];
      this.scorchCursor = (this.scorchCursor + 1) % this.scorches.length;
      sc.active = true;
      sc.age = 0;
      sc.maxAge = 4.2;
      sc.baseScale = budget.scorchScale;
      sc.mesh.position.set(x, 0.024, z);
      sc.mesh.rotation.z = Math.random() * Math.PI * 2;
      (sc.mesh.material as THREE.MeshBasicMaterial).color.set(
        w.id === 'laser_sword' || w.id === 'seismic_maul' ? '#312e81' : '#1e293b',
      );
      (sc.mesh.material as THREE.MeshBasicMaterial).opacity = 0.4;
      sc.mesh.scale.setScalar(sc.baseScale);
      sc.mesh.visible = true;
    }
  }

  private buildDebrisPool(): void {
    this.maxDebris = this.isTouchMode ? 120 : 180;
    const hasGl = this.renderer !== null;
    if (hasGl) {
      const geo = new THREE.BoxGeometry(0.18, 0.14, 0.16);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.08,
      });
      this.debrisMesh = new THREE.InstancedMesh(geo, mat, this.maxDebris);
      this.debrisMesh.frustumCulled = false;
      // Debris cubes are small fast-fading chips; skipping shadow-pass rendering drastically boosts FPS on iPad
      this.debrisMesh.castShadow = false;
      this.debrisMesh.receiveShadow = false;
    }

    _scale.set(0, 0, 0);
    _mat4.makeScale(0, 0, 0);
    _color.set('#ffffff');
    for (let i = 0; i < this.maxDebris; i++) {
      this.debrisPool.push({
        active: false,
        age: 0,
        maxAge: 1.8,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 1,
        colorHex: '#ffffff',
      });
      if (this.debrisMesh) {
        this.debrisMesh.setMatrixAt(i, _mat4);
        this.debrisMesh.setColorAt(i, _color);
      }
    }
    if (this.debrisMesh) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
      this.scene.add(this.debrisMesh);
    }
  }

  private spawnDebrisBurst(prop: PropDefinition, impactDirX: number, impactDirZ: number): void {
    const rawCount = prop.debrisCount ?? 8;
    const capped = Math.min(this.isTouchMode ? 7 : 11, rawCount);
    this.spawnCustomDebrisBurst(
      prop.x,
      Math.max(0.25, prop.y + prop.height * 0.4),
      prop.z,
      prop.halfW,
      prop.height * 0.4,
      prop.halfD,
      capped,
      prop.tier,
      prop.colorHex,
      prop.accentHex,
      impactDirX,
      impactDirZ,
    );
  }

  private spawnCustomDebrisBurst(
    x: number,
    y: number,
    z: number,
    spreadX: number,
    spreadY: number,
    spreadZ: number,
    count: number,
    tier: number,
    colorHex: string,
    accentHex: string | undefined,
    impactDirX: number,
    impactDirZ: number,
  ): void {
    const safeCount = Math.min(this.isTouchMode ? 10 : 14, count);
    if (safeCount <= 0) return;
    let colorChanged = false;
    for (let i = 0; i < safeCount; i++) {
      const idx = this.debrisCursor;
      const slot = this.debrisPool[idx];
      this.debrisCursor = (this.debrisCursor + 1) % this.maxDebris;

      if (!slot.active) {
        this.activeDebrisCount += 1;
      }
      const angle = Math.random() * Math.PI * 2;
      const spread = 2.2 + Math.random() * 4.2 + Math.min(8, tier) * 0.35;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 1.25 + Math.random() * 0.65;
      slot.px = x + (Math.random() - 0.5) * spreadX;
      slot.py = y + (Math.random() - 0.3) * spreadY;
      slot.pz = z + (Math.random() - 0.5) * spreadZ;
      slot.vx = Math.cos(angle) * spread + impactDirX * 2.5;
      slot.vy = 3.2 + Math.random() * 4.2 + Math.min(8, tier) * 0.25;
      slot.vz = Math.sin(angle) * spread + impactDirZ * 2.5;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.vrx = (Math.random() - 0.5) * 14;
      slot.vry = (Math.random() - 0.5) * 14;
      slot.vrz = (Math.random() - 0.5) * 14;
      slot.scale = 0.65 + Math.random() * 0.8 + (tier >= 4 ? 0.25 : 0);

      const useAccent = i % 3 === 0 && accentHex;
      const chosenHex = useAccent ? accentHex! : colorHex;
      if (slot.colorHex !== chosenHex) {
        slot.colorHex = chosenHex;
        if (this.debrisMesh) {
          _color.set(chosenHex);
          this.debrisMesh.setColorAt(idx, _color);
          colorChanged = true;
        }
      }
    }
    if (colorChanged && this.debrisMesh?.instanceColor) {
      this.debrisMesh.instanceColor.needsUpdate = true;
    }
  }

  private applyLevelScaleVisuals(): void {
    const info = getLevelInfo(this.saveState.powerLevel);
    this.playerRig.root.scale.setScalar(info.characterScale);

    const weapon = getWeaponForLevel(this.saveState.powerLevel);
    this.playerRig.jacketMat.color.set(weapon.accentColor);
    (this.playerRig.auraRing.material as THREE.MeshBasicMaterial).color.set(
      weapon.isSparkling ? '#fbbf24' : weapon.accentColor,
    );
    this.syncEquippedWeapon(this.saveState.powerLevel);
  }

  private bindEvents(): void {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (this.mode !== 'playing') return;
      this.audio.initOnGesture();
      const code = e.code;
      const key = e.key;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyQ' ||
        code === 'KeyE' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space' ||
        code === 'Period' ||
        code === 'Comma' ||
        code === 'Minus' ||
        key === '.' ||
        key === ',' ||
        key === '-'
      ) {
        e.preventDefault();
      }
      if (code === 'Space' && !e.repeat) {
        this.triggerDashSmash();
      }
      if ((code === 'Period' || key === '.') && !e.repeat) {
        this.targetCameraZoom = stepCameraZoom(this.targetCameraZoom, -0.18);
      }
      if ((code === 'Comma' || key === ',') && !e.repeat) {
        this.targetCameraZoom = stepCameraZoom(this.targetCameraZoom, 0.18);
      }
      if ((code === 'Minus' || code === 'NumpadSubtract' || key === '-') && !e.repeat) {
        this.toggleViewMode();
      }
      this.keys.add(code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const clearTouchMove = () => {
      this.touchMove.active = false;
      this.touchMove.pointerId = -1;
      this.touchMove.dx = 0;
      this.touchMove.dy = 0;
      this.touchMove.movedMax = 0;
      this.callbacks.onTouchStickChange?.(null);
    };

    const handleClearKeys = () => {
      this.keys.clear();
      this.dragLook.active = false;
      this.touchLook.active = false;
      this.touchLook.pointerId = -1;
      this.mobileYawHold = 0;
      clearTouchMove();
    };

    const MAX_STICK_RADIUS = 52;

    const emitStickOverlay = () => {
      if (!this.touchMove.active) {
        this.callbacks.onTouchStickChange?.(null);
        return;
      }
      const dist = Math.hypot(this.touchMove.dx, this.touchMove.dy);
      const clamped = Math.min(dist, MAX_STICK_RADIUS);
      const scale = dist > 0 ? clamped / dist : 0;
      this.callbacks.onTouchStickChange?.({
        active: true,
        originX: this.touchMove.originX,
        originY: this.touchMove.originY,
        knobX: this.touchMove.originX + this.touchMove.dx * scale,
        knobY: this.touchMove.originY + this.touchMove.dy * scale,
      });
    };

    const handleCanvasPointerDown = (e: PointerEvent) => {
      if (this.mode !== 'playing') return;
      if (e.pointerType !== 'touch' && e.button !== 0) return;
      this.audio.initOnGesture();
      this.domElement.focus();

      if (e.pointerType === 'touch' && !this.isTouchMode) {
        this.setTouchMode(true);
      }

      const useTouchDrag = this.isTouchMode || e.pointerType === 'touch';
      if (useTouchDrag) {
        if (!this.touchMove.active) {
          this.touchMove = {
            active: true,
            pointerId: e.pointerId,
            originX: e.clientX,
            originY: e.clientY,
            dx: 0,
            dy: 0,
            movedMax: 0,
          };
          emitStickOverlay();
        } else if (!this.touchLook.active) {
          this.touchLook = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startYaw: this.targetCameraYaw,
            startPitch: this.targetCameraPitch,
          };
        }
      } else {
        this.dragLook = {
          active: true,
          moved: 0,
          startX: e.clientX,
          startY: e.clientY,
          startYaw: this.targetCameraYaw,
          startPitch: this.targetCameraPitch,
        };
      }

      try {
        this.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback if pointer capture is unavailable
      }
    };

    const handleCanvasPointerMove = (e: PointerEvent) => {
      if (this.mode !== 'playing') return;

      if (this.touchMove.active && e.pointerId === this.touchMove.pointerId) {
        const dx = e.clientX - this.touchMove.originX;
        const dy = e.clientY - this.touchMove.originY;
        this.touchMove.dx = dx;
        this.touchMove.dy = dy;
        this.touchMove.movedMax = Math.max(this.touchMove.movedMax, Math.hypot(dx, dy));
        emitStickOverlay();
        return;
      }

      if (this.touchLook.active && e.pointerId === this.touchLook.pointerId) {
        const dx = e.clientX - this.touchLook.startX;
        const dy = e.clientY - this.touchLook.startY;
        this.targetCameraYaw = this.touchLook.startYaw - dx * 0.0058;
        if (this.viewMode === 'first_person') {
          this.targetCameraPitch = Math.max(
            -0.55,
            Math.min(0.45, this.touchLook.startPitch - dy * 0.0045),
          );
        }
        return;
      }

      if (!this.dragLook.active) return;
      const dx = e.clientX - this.dragLook.startX;
      const dy = e.clientY - this.dragLook.startY;
      this.dragLook.moved = Math.max(this.dragLook.moved, Math.hypot(dx, dy));
      if (this.dragLook.moved >= 5) {
        this.targetCameraYaw = this.dragLook.startYaw - dx * 0.0055;
        if (this.viewMode === 'first_person') {
          this.targetCameraPitch = Math.max(
            -0.55,
            Math.min(0.45, this.dragLook.startPitch - dy * 0.0045),
          );
        }
      }
    };

    const handleCanvasPointerUp = (e: PointerEvent) => {
      try {
        this.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Safe ignore
      }

      if (this.touchMove.active && e.pointerId === this.touchMove.pointerId) {
        const wasTap = this.touchMove.movedMax < 10;
        clearTouchMove();
        if (wasTap && this.mode === 'playing') {
          if (this.viewMode === 'first_person') {
            this.triggerDashSmash(-Math.sin(this.cameraYaw), -Math.cos(this.cameraYaw));
          } else {
            const aim = this.aimAtScreenPoint(e.clientX, e.clientY);
            this.triggerDashSmash(aim?.dirX, aim?.dirZ);
          }
        }
        return;
      }

      if (this.touchLook.active && e.pointerId === this.touchLook.pointerId) {
        this.touchLook.active = false;
        this.touchLook.pointerId = -1;
        return;
      }

      if (!this.dragLook.active) return;
      const wasClick = this.dragLook.moved < 6;
      this.dragLook.active = false;
      if (wasClick && this.mode === 'playing') {
        if (this.viewMode === 'first_person') {
          const forwardX = -Math.sin(this.cameraYaw);
          const forwardZ = -Math.cos(this.cameraYaw);
          this.triggerDashSmash(forwardX, forwardZ);
        } else {
          const aim = this.aimAtScreenPoint(e.clientX, e.clientY);
          this.triggerDashSmash(aim?.dirX, aim?.dirZ);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (this.mode !== 'playing') return;
      e.preventDefault();
      const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (rawDelta === 0) return;
      const clampedDelta = Math.max(-180, Math.min(180, rawDelta));
      // Scroll down/right rotates view right (clockwise from above); scroll up/left rotates view left
      this.targetCameraYaw -= clampedDelta * 0.0024;
    };

    const handleVisibilityChange = () => {
      handleClearKeys();
      // iPad Safari can evict offscreen half-float PMREM textures and suspend/interrupt audio when backgrounded
      if (document.visibilityState === 'visible') {
        this.audio.resumeIfNeeded();
        if (this.renderer) {
          this.rebuildEnvironment();
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
    };

    const handleWebGLContextLost = (e: Event) => {
      e.preventDefault();
      handleClearKeys();
    };

    const handleWebGLContextRestored = () => {
      if (!this.renderer || this.disposed) return;
      this.rebuildEnvironment();
      this.renderer.shadowMap.needsUpdate = true;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleClearKeys);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    this.domElement.addEventListener('webglcontextlost', handleWebGLContextLost, false);
    this.domElement.addEventListener('webglcontextrestored', handleWebGLContextRestored, false);
    this.domElement.addEventListener('pointerdown', handleCanvasPointerDown);
    this.domElement.addEventListener('pointermove', handleCanvasPointerMove);
    this.domElement.addEventListener('pointerup', handleCanvasPointerUp);
    this.domElement.addEventListener('pointercancel', handleClearKeys);
    this.domElement.addEventListener('wheel', handleWheel, { passive: false });

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleClearKeys);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      this.domElement.removeEventListener('webglcontextlost', handleWebGLContextLost, false);
      this.domElement.removeEventListener('webglcontextrestored', handleWebGLContextRestored, false);
      this.domElement.removeEventListener('pointerdown', handleCanvasPointerDown);
      this.domElement.removeEventListener('pointermove', handleCanvasPointerMove);
      this.domElement.removeEventListener('pointerup', handleCanvasPointerUp);
      this.domElement.removeEventListener('pointercancel', handleClearKeys);
      this.domElement.removeEventListener('wheel', handleWheel);
      this.resizeObserver?.disconnect();
    };
  }

  public setTouchMode(enabled: boolean): void {
    if (this.isTouchMode === enabled) return;
    this.isTouchMode = enabled;
    this.callbacks.onTouchModeChange?.(enabled);
  }

  public isTouchModeActive(): boolean {
    return this.isTouchMode;
  }

  public getVideoModeLabel(): string {
    return this.videoModeLabel;
  }

  public setMobileYawHold(dir: -1 | 0 | 1): void {
    this.mobileYawHold = dir;
  }

  public adjustZoom(delta: number): void {
    this.targetCameraZoom = stepCameraZoom(this.targetCameraZoom, delta);
  }

  public toggleViewMode(): void {
    this.viewMode = toggleCameraViewMode(this.viewMode);
    this.playerRig.root.visible = this.viewMode !== 'first_person';
    this.fpWeaponRoot.visible = this.viewMode === 'first_person' && this.mode !== 'title';
    if (this.viewMode === 'first_person') {
      // Align FP look direction smoothly to current camera orientation
      this.targetCameraPitch = -0.04;
    }
    this.domElement.dataset.view = this.viewMode;
    this.callbacks.onCameraChange?.(this.viewMode, this.cameraZoom);
  }

  public getViewMode(): CameraViewMode {
    return this.viewMode;
  }

  public getCameraZoom(): number {
    return this.cameraZoom;
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.canvasBounds = { left: rect.left, top: rect.top, width: w, height: h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setSize(w, h);
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.domElement.width = Math.max(1, Math.round(w * dpr));
      this.domElement.height = Math.max(1, Math.round(h * dpr));
    }
    const detected = detectTouchMobileEnvironment({
      hasCoarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)')?.matches),
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      userAgent: navigator.userAgent ?? '',
    });
    if (detected && !this.isTouchMode) {
      this.setTouchMode(true);
    }
  }

  public setMode(nextMode: GameMode): void {
    this.mode = nextMode;
    this.keys.clear();
    this.dragLook.active = false;
    this.touchLook.active = false;
    this.mobileYawHold = 0;
    this.touchMove.active = false;
    this.touchMove.dx = 0;
    this.touchMove.dy = 0;
    this.callbacks.onTouchStickChange?.(null);
    this.fpWeaponRoot.visible = this.viewMode === 'first_person' && nextMode !== 'title';
    if (nextMode === 'playing') {
      this.audio.initOnGesture();
      this.audio.setPaused(false);
      this.domElement.focus();
      this.domElement.dataset.view = this.viewMode;
      this.domElement.dataset.zoom = this.cameraZoom.toFixed(2);
      this.domElement.dataset.weapon = this.equippedWeapon.id;
    } else if (nextMode === 'paused') {
      this.audio.setPaused(true);
    }
  }

  public loadState(newState: SaveState): void {
    const seedChanged = newState.worldSeed !== this.graph.worldSeed;
    const missingRooms =
      newState.visitedRoomIndices.some((idx) => !this.graph.rooms[idx]) ||
      newState.unlockedRoomIndices.some((idx) => !this.graph.rooms[idx]);
    this.saveState = structuredClone(newState);
    if (seedChanged || missingRooms) {
      if (seedChanged) {
        this.cameraYaw = 0;
        this.targetCameraYaw = 0;
        this.cameraPitch = -0.05;
        this.targetCameraPitch = -0.05;
        this.cameraZoom = DEFAULT_CAMERA_ZOOM;
        this.targetCameraZoom = DEFAULT_CAMERA_ZOOM;
        this.viewMode = 'standard';
        this.playerRig.root.visible = true;
        this.fpWeaponRoot.visible = false;
      }
      this.rebuildWorldFromSeed(this.saveState);
      if (seedChanged) {
        this.callbacks.onCameraChange?.(this.viewMode, this.cameraZoom);
      }
    } else {
      const destroyedSet = new Set(this.saveState.destroyedIds);
      const destroyedNpcSet = new Set(this.saveState.destroyedNpcIds);
      for (const mount of this.roomMounts.values()) {
        for (const pr of mount.propRuntimes) {
          const isGone = destroyedSet.has(pr.def.id);
          pr.destroyed = isGone;
          pr.group.visible = !isGone;
        }
        for (const wr of mount.wallRuntimes) {
          const isExterior = isExteriorBoundaryWall(this.graph, mount.cell, wr.def.edge);
          const isGone = !isExterior && this.isWallBreachedByTwin(wr.def);
          wr.destroyed = isGone;
          wr.hp = isGone
            ? 0
            : isExterior
              ? wr.def.maxHp
              : (this.saveState.wallHpMap[wr.def.id] ?? wr.def.maxHp);
          wr.group.visible = !isGone;
          if (wr.crackLow) wr.crackLow.visible = !isGone && wr.hp < wr.def.maxHp * 0.72;
          if (wr.crackHigh) wr.crackHigh.visible = !isGone && wr.hp < wr.def.maxHp * 0.38;
        }
        this.refreshMountWallBoxes(mount);
        for (const nr of mount.npcRuntimes) {
          const isGone = destroyedNpcSet.has(nr.def.id);
          nr.destroyed = isGone;
          nr.rig.root.visible = !isGone;
        }
      }
      const safePos = ensureSafePlayerPosition(this.graph, this.saveState);
      this.saveState.playerPos = safePos;
      this.playerRig.root.position.set(safePos.x, 0, safePos.z);
      this.playerRig.root.rotation.y = this.saveState.playerRotY;
      this.playerShadow.position.set(safePos.x, 0.022, safePos.z);
      this.applyLevelScaleVisuals();
    }
  }

  public getSaveState(): SaveState {
    return structuredClone(this.saveState);
  }

  public getWorldGraph(): WorldGraph {
    return this.graph;
  }

  public getMapRooms(): MapRoomSummary[] {
    const visitedSet = new Set(this.saveState.visitedRoomIndices);
    const unlockedSet = new Set(this.saveState.unlockedRoomIndices);
    const destroyedSet = new Set(this.saveState.destroyedIds);
    const destroyedWallSet = new Set(this.saveState.destroyedWallIds);
    const destroyedNpcSet = new Set(this.saveState.destroyedNpcIds);

    // Show all visited rooms + any immediate neighbor room connected to a visited room
    const visibleIndices = new Set<number>(visitedSet);
    for (const vIdx of visitedSet) {
      const r = this.graph.rooms[vIdx];
      if (!r) continue;
      for (const c of r.connections) {
        visibleIndices.add(c.targetIndex);
      }
    }

    return Array.from(visibleIndices)
      .sort((a, b) => a - b)
      .map((idx) => {
        const cell = this.graph.rooms[idx];
        const smashedProps = cell.props.filter((p) => destroyedSet.has(p.id)).length;
        const brokenWallsCount = cell.walls.filter((w) => destroyedWallSet.has(w.id)).length;
        const aliveNpcsCount = cell.npcs.filter((n) => !destroyedNpcSet.has(n.id)).length;
        return {
          index: cell.index,
          gx: cell.gx,
          gz: cell.gz,
          theme: cell.theme,
          name: cell.name,
          accentColor: cell.accentColor,
          isOutdoor: cell.isOutdoor,
          visited: visitedSet.has(cell.index),
          unlocked: unlockedSet.has(cell.index),
          smashedProps,
          totalProps: cell.props.length,
          brokenWallsCount,
          aliveNpcsCount,
          connections: cell.connections.map((c) => ({
            dir: c.dir,
            targetIndex: c.targetIndex,
            targetVisited: visitedSet.has(c.targetIndex),
            gateTier: c.gateTier,
            gateBroken: c.gateId ? destroyedSet.has(c.gateId) : true,
          })),
        };
      });
  }

  private aimAtScreenPoint(
    clientX: number,
    clientY: number,
  ): { dirX: number; dirZ: number; rotY: number } | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndcVec.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.ndcVec, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHitVec);
    if (!hit) return null;
    return computeAimDirection(
      this.saveState.playerPos.x,
      this.saveState.playerPos.z,
      hit.x,
      hit.z,
    );
  }

  public triggerDashSmash(overrideDirX?: number, overrideDirZ?: number): void {
    if (this.mode !== 'playing') return;
    if (this.dashCooldown > 0) return;

    this.dashCooldown = 0.36;
    this.dashTimer = 0.24;
    this.swingTimer = 0.34;
    this.squashX = 1.24;
    this.squashY = 0.78;
    this.audio.playDashSwoosh();
    this.audio.playWeaponAttack(this.equippedWeapon.id);

    if (overrideDirX !== undefined && overrideDirZ !== undefined) {
      const len = Math.hypot(overrideDirX, overrideDirZ) || 1;
      this.dashDirX = overrideDirX / len;
      this.dashDirZ = overrideDirZ / len;
      const aimAngle = Math.atan2(this.dashDirX, this.dashDirZ);
      this.saveState.playerRotY = aimAngle;
      this.playerRig.root.rotation.y = aimAngle;
    } else {
      const ctrl = computeContextualControls(this.keys, this.viewMode);

      if (ctrl.inputForward !== 0 || ctrl.inputRight !== 0) {
        const rel = computeCameraRelativeMove(ctrl.inputForward, ctrl.inputRight, this.cameraYaw);
        this.dashDirX = rel.moveX;
        this.dashDirZ = rel.moveZ;
        const aimAngle = Math.atan2(this.dashDirX, this.dashDirZ);
        this.saveState.playerRotY = aimAngle;
        this.playerRig.root.rotation.y = aimAngle;
      } else {
        const angle = this.viewMode === 'first_person'
          ? Math.atan2(-Math.sin(this.cameraYaw), -Math.cos(this.cameraYaw))
          : this.playerRig.root.rotation.y;
        this.dashDirX = Math.sin(angle);
        this.dashDirZ = Math.cos(angle);
        this.saveState.playerRotY = angle;
      }
    }

    const levelInfo = getLevelInfo(this.saveState.powerLevel);
    this.smashRing.visible = true;
    this.smashRing.position.set(this.saveState.playerPos.x, 0.04, this.saveState.playerPos.z);
    this.smashRing.scale.setScalar(0.7);
    (this.smashRing.material as THREE.MeshBasicMaterial).color.set(this.equippedWeapon.shockwaveColor);
    this.smashRingTimer = 0.32;

    this.swingArc.visible = true;
    this.swingArc.position.set(
      this.saveState.playerPos.x + this.dashDirX * 0.75 * levelInfo.characterScale,
      0.72 * levelInfo.characterScale,
      this.saveState.playerPos.z + this.dashDirZ * 0.75 * levelInfo.characterScale,
    );
    this.swingArc.rotation.z = -this.saveState.playerRotY + Math.PI / 2;
    (this.swingArc.material as THREE.MeshBasicMaterial).color.set(this.equippedWeapon.flashColor);
    (this.swingArc.material as THREE.MeshBasicMaterial).opacity = 0.85;

    if (this.equippedWeapon.style === 'flame' || this.equippedWeapon.level >= 8) {
      this.emitChaosImpact(
        this.saveState.playerPos.x + this.dashDirX * 1.45 * levelInfo.characterScale,
        0.65 * levelInfo.characterScale,
        this.saveState.playerPos.z + this.dashDirZ * 1.45 * levelInfo.characterScale,
        0.75,
        this.equippedWeapon.id === 'flamethrower' || this.equippedWeapon.id === 'rocket_launcher',
        true,
      );
    }
  }

  private emitProjectedCue(
    worldX: number,
    worldY: number,
    worldZ: number,
    text: string,
    kind: FloatingCue['kind'],
  ): void {
    // Throttle rapid minor XP cues during big multi-smash bursts to avoid React re-render storms
    if (kind === 'xp') {
      if (this.cuesInWindow >= (this.isTouchMode ? 2 : 3)) return;
      this.cuesInWindow += 1;
    }
    this.camera.updateMatrixWorld();
    _proj.set(worldX, worldY, worldZ).project(this.camera);
    if (_proj.z < -1 || _proj.z > 1) return;
    const sx = ((_proj.x + 1) * 0.5) * this.canvasBounds.width;
    const sy = ((-_proj.y + 1) * 0.5) * this.canvasBounds.height;
    this.callbacks.onFloatingCue({
      id: this.cueCounter++,
      x: sx,
      y: sy,
      text,
      kind,
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      if (this.renderer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.render2DFallback();
      }

      if (this.renderer && this.isSoftwareGl) {
        this.afterDraw(tick);
      } else if (this.isFallback2d) {
        this.frameId = window.setTimeout(tick, 48);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.renderer && this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 0);
    } else if (this.isFallback2d) {
      this.frameId = window.setTimeout(tick, 0);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed || !this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    if (this.mode === 'title') {
      this.tourTime += dt;
      const cx = Math.cos(this.tourTime * 0.16) * 20;
      const cz = Math.sin(this.tourTime * 0.16) * 18;
      this.camera.position.set(cx + 12, 18.5, cz + 16);
      this.camera.lookAt(cx - 2, 0.5, cz - 2);
      this.playerRig.crownGem.rotation.y += dt * 1.8;
      this.keyLight.position.set(cx + 16, 28, cz + 18);
      this.keyLight.target.position.set(cx, 0, cz);
      return;
    }

    if (this.mode === 'paused') {
      return;
    }

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    }

    this.chaosBurstsThisFrame = 0;
    this.chaosBurstCooldown = Math.max(0, this.chaosBurstCooldown - dt);
    this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
    this.cueWindowTimer += dt;
    if (this.cueWindowTimer >= 0.16) {
      this.cueWindowTimer = 0;
      this.cuesInWindow = 0;
    }

    this.updateDebris(dt);
    this.updateSmashRing(dt);
    this.updateChaosPools(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      return;
    }

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.weaponTime += dt;
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    // Contextual controls: keyboard + touch press-and-drag ("Premi e Sposta") + mobile rotate hold
    const ctrl = computeContextualControls(this.keys, this.viewMode);
    const touchCtrl = this.touchMove.active
      ? computeTouchDragControls(this.touchMove.dx, this.touchMove.dy, this.viewMode)
      : { inputForward: 0, inputRight: 0, yawTurn: 0, magnitude: 0 };
    const totalYawTurn = ctrl.yawTurn + touchCtrl.yawTurn + this.mobileYawHold;
    const yawSpeed = this.viewMode === 'first_person' ? 2.45 : 2.25;
    if (totalYawTurn !== 0) {
      this.targetCameraYaw += totalYawTurn * yawSpeed * dt;
    }
    if (this.keys.has('Period')) {
      this.targetCameraZoom = stepCameraZoom(this.targetCameraZoom, -0.75 * dt);
    }
    if (this.keys.has('Comma')) {
      this.targetCameraZoom = stepCameraZoom(this.targetCameraZoom, 0.75 * dt);
    }
    this.cameraYaw = THREE.MathUtils.damp(this.cameraYaw, this.targetCameraYaw, 12, dt);
    this.cameraPitch = THREE.MathUtils.damp(this.cameraPitch, this.targetCameraPitch, 14, dt);
    const prevZoom = this.cameraZoom;
    this.cameraZoom = THREE.MathUtils.damp(this.cameraZoom, this.targetCameraZoom, 12, dt);

    // Update DOM dataset only when formatted values actually change to avoid 60Hz style dirtying on Safari/iPad
    const dsYaw = this.cameraYaw.toFixed(2);
    const dsZoom = this.cameraZoom.toFixed(2);
    const dsX = this.saveState.playerPos.x.toFixed(2);
    const dsZ = this.saveState.playerPos.z.toFixed(2);
    if (this.lastDatasetCache.yaw !== dsYaw) {
      this.lastDatasetCache.yaw = dsYaw;
      this.domElement.dataset.yaw = dsYaw;
    }
    if (this.lastDatasetCache.zoom !== dsZoom) {
      this.lastDatasetCache.zoom = dsZoom;
      this.domElement.dataset.zoom = dsZoom;
    }
    if (this.lastDatasetCache.view !== this.viewMode) {
      this.lastDatasetCache.view = this.viewMode;
      this.domElement.dataset.view = this.viewMode;
    }
    if (this.lastDatasetCache.weapon !== this.equippedWeapon.id) {
      this.lastDatasetCache.weapon = this.equippedWeapon.id;
      this.domElement.dataset.weapon = this.equippedWeapon.id;
    }
    if (this.lastDatasetCache.x !== dsX) {
      this.lastDatasetCache.x = dsX;
      this.domElement.dataset.x = dsX;
    }
    if (this.lastDatasetCache.z !== dsZ) {
      this.lastDatasetCache.z = dsZ;
      this.domElement.dataset.z = dsZ;
    }
    if (Math.abs(prevZoom - this.cameraZoom) > 0.01) {
      this.callbacks.onCameraChange?.(this.viewMode, this.cameraZoom);
    }

    const inputForward = Math.max(-1, Math.min(1, ctrl.inputForward + touchCtrl.inputForward));
    const inputRight = Math.max(-1, Math.min(1, ctrl.inputRight + touchCtrl.inputRight));

    const levelInfo = getLevelInfo(this.saveState.powerLevel);
    let speed = 0;
    let moveX = 0;
    let moveZ = 0;

    if (this.dashTimer > 0) {
      moveX = this.dashDirX;
      moveZ = this.dashDirZ;
      speed = levelInfo.moveSpeed * 2.05;
    } else if (inputForward !== 0 || inputRight !== 0) {
      const rel = computeCameraRelativeMove(inputForward, inputRight, this.cameraYaw);
      moveX = rel.moveX;
      moveZ = rel.moveZ;
      speed = levelInfo.moveSpeed;
      if (this.viewMode === 'first_person') {
        this.saveState.playerRotY = Math.atan2(-Math.sin(this.cameraYaw), -Math.cos(this.cameraYaw));
      } else {
        const targetAngle = Math.atan2(moveX, moveZ);
        let diff = targetAngle - this.saveState.playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.saveState.playerRotY += diff * (1 - Math.exp(-16 * dt));
      }
    } else if (this.viewMode === 'first_person') {
      this.saveState.playerRotY = Math.atan2(-Math.sin(this.cameraYaw), -Math.cos(this.cameraYaw));
    }

    let nextX = this.saveState.playerPos.x + moveX * speed * dt;
    let nextZ = this.saveState.playerPos.z + moveZ * speed * dt;

    const playerColRadius = 0.44 * levelInfo.characterScale;

    // Only check nearby rooms within ~26m for ultra-fast collision, wall breach, NPC, & smash checks
    const nearbyMounts: RoomMount[] = [];
    for (const mount of this.roomMounts.values()) {
      const rcx = mount.cell.gx * ROOM_SIZE;
      const rcz = mount.cell.gz * ROOM_SIZE;
      if (Math.abs(nextX - rcx) <= 24 && Math.abs(nextZ - rcz) <= 24) {
        nearbyMounts.push(mount);
      }
    }

    const activeSmashRadius =
      levelInfo.smashRadius * (this.dashTimer > 0 ? 1.45 : 1.0);
    let stateMutated = false;
    let importantReason: 'smash' | 'levelup' | 'unlock' | 'explore' = 'smash';

    const handlePossibleLevelUp = (newLevel: number, leveledUp: boolean) => {
      if (!leveledUp) return;
      importantReason = 'levelup';
      this.applyLevelScaleVisuals();
      this.audio.playLevelUp();
      const newInfo = getLevelInfo(newLevel);
      const newWeapon = getWeaponForLevel(newLevel);
      this.emitChaosImpact(nextX, 1.0, nextZ, 1.6, true, true);
      this.callbacks.onBannerEvent({
        kind: 'levelup',
        title: `Livello ${newLevel} — ${newInfo.title}!`,
        subtitle: newWeapon.isSparkling
          ? `Arma Sfavillante (+50%): ${newWeapon.name}!`
          : `Nuova arma sbloccata: ${newWeapon.name} · Distruggi fino al Tier ${Math.min(10, newLevel)}!`,
      });
    };

    // Partially destructible wall segments: collision + HP damage + breach opening
    for (const mount of nearbyMounts) {
      let wallBoxesDirty = false;
      for (const wr of mount.wallRuntimes) {
        if (wr.destroyed) continue;
        if (wr.hitCooldown > 0) wr.hitCooldown = Math.max(0, wr.hitCooldown - dt);
        if (wr.lockedCooldown > 0) wr.lockedCooldown = Math.max(0, wr.lockedCooldown - dt);

        if (wr.wobbleTimer > 0) {
          wr.wobbleTimer = Math.max(0, wr.wobbleTimer - dt);
          const shake = Math.sin(wr.wobbleTimer * 42) * wr.wobbleTimer * 0.14;
          wr.group.position.set(shake, 0, shake * 0.6);
          if (wr.wobbleTimer === 0) wr.group.position.set(0, 0, 0);
        }

        const closestX = Math.max(wr.aabb.minX, Math.min(nextX, wr.aabb.maxX));
        const closestZ = Math.max(wr.aabb.minZ, Math.min(nextZ, wr.aabb.maxZ));
        const distToWall = Math.hypot(nextX - closestX, nextZ - closestZ);

        // Collision first against unbroken wall
        const col = resolveCircleAABB(nextX, nextZ, playerColRadius, wr.aabb);
        nextX = col.x;
        nextZ = col.z;

        const strikingWall =
          col.collided || (this.dashTimer > 0 && distToWall <= activeSmashRadius + 0.12);
        if (strikingWall && wr.hitCooldown <= 0) {
          if (isExteriorBoundaryWall(this.graph, mount.cell, wr.def.edge)) {
            if (wr.lockedCooldown <= 0 && (col.collided || this.dashTimer > 0)) {
              wr.wobbleTimer = 0.22;
              wr.lockedCooldown = 0.75;
              this.audio.playLockedThud();
              this.emitProjectedCue(
                wr.def.x,
                wr.def.h * 0.72,
                wr.def.z,
                'Muro Perimetrale',
                'locked',
              );
            }
            continue;
          }
          const hit = resolveWallHitAttempt(
            this.saveState,
            wr.def,
            wr.hp,
            this.dashTimer > 0,
          );
          if (hit.outcome === 'locked') {
            if (wr.lockedCooldown <= 0) {
              wr.wobbleTimer = 0.35;
              wr.lockedCooldown = 0.7;
              this.audio.playLockedThud();
              this.emitProjectedCue(
                wr.def.x,
                wr.def.h * 0.72,
                wr.def.z,
                `Muro Lv. ${wr.def.tier}`,
                'locked',
              );
            }
          } else if (hit.outcome === 'damaged') {
            wr.hp = hit.remainingHp;
            wr.hitCooldown = 0.28;
            wr.wobbleTimer = 0.25;
            this.saveState.wallHpMap[wr.def.id] = wr.hp;
            if (wr.crackLow) wr.crackLow.visible = wr.hp < wr.def.maxHp * 0.72;
            if (wr.crackHigh) wr.crackHigh.visible = wr.hp < wr.def.maxHp * 0.38;
            const dirLen = Math.hypot(wr.def.x - nextX, wr.def.z - nextZ) || 1;
            this.spawnCustomDebrisBurst(
              closestX,
              Math.min(1.4, wr.def.h * 0.55),
              closestZ,
              0.5,
              0.4,
              0.5,
              7,
              wr.def.tier,
              wr.def.isHedge ? '#4f854f' : wr.def.color,
              '#64748b',
              (wr.def.x - nextX) / dirLen,
              (wr.def.z - nextZ) / dirLen,
            );
            this.audio.playWallHit(wr.def.isHedge);
            this.swingTimer = Math.max(this.swingTimer, 0.25);
            this.emitChaosImpact(closestX, Math.min(1.5, wr.def.h * 0.55), closestZ, 1.05, false);
            this.trauma = Math.min(1, this.trauma + 0.16);
            this.emitProjectedCue(
              closestX,
              Math.min(2.1, wr.def.h * 0.85),
              closestZ,
              `-${hit.damage} (${wr.hp} HP)`,
              'xp',
            );
            stateMutated = true;
          } else if (hit.outcome === 'destroyed') {
            wr.destroyed = true;
            wr.hp = 0;
            wr.group.visible = false;
            delete this.saveState.wallHpMap[wr.def.id];
            this.saveState.destroyedWallIds.push(wr.def.id);
            this.saveState.xp = hit.newXp;
            this.saveState.powerLevel = hit.newLevel;
            this.saveState.score += hit.scoreGained;
            wallBoxesDirty = true;

            // Open any overlapping twin wall panel on the shared seam in neighboring rooms
            for (const otherMount of nearbyMounts) {
              if (otherMount === mount) continue;
              let otherDirty = false;
              for (const owr of otherMount.wallRuntimes) {
                if (owr.destroyed) continue;
                if (Math.hypot(owr.def.x - wr.def.x, owr.def.z - wr.def.z) < 0.78) {
                  owr.destroyed = true;
                  owr.hp = 0;
                  owr.group.visible = false;
                  otherDirty = true;
                }
              }
              if (otherDirty) this.refreshMountWallBoxes(otherMount);
            }

            handlePossibleLevelUp(hit.newLevel, hit.leveledUp);

            const dirLen = Math.hypot(wr.def.x - nextX, wr.def.z - nextZ) || 1;
            this.spawnCustomDebrisBurst(
              wr.def.x,
              wr.def.h * 0.48,
              wr.def.z,
              wr.def.w * 0.7,
              wr.def.h * 0.4,
              wr.def.d * 0.7,
              22,
              wr.def.tier,
              wr.def.isHedge ? '#4f854f' : wr.def.color,
              '#94a3b8',
              (wr.def.x - nextX) / dirLen,
              (wr.def.z - nextZ) / dirLen,
            );
            this.audio.playWallBreak(wr.def.isHedge);
            this.swingTimer = Math.max(this.swingTimer, 0.34);
            this.emitChaosImpact(wr.def.x, wr.def.h * 0.45, wr.def.z, 1.8, true, true);
            if (this.hitstopCooldown <= 0) {
              this.hitstopTimer = 0.04;
              this.hitstopCooldown = 0.24;
            }
            this.trauma = Math.min(1, this.trauma + 0.52);
            this.emitProjectedCue(
              wr.def.x,
              Math.min(2.4, wr.def.h * 0.9),
              wr.def.z,
              `Varco aperto! +${hit.xpGained} XP`,
              'xp',
            );
            stateMutated = true;
          }
        }
      }
      if (wallBoxesDirty) {
        this.refreshMountWallBoxes(mount);
      }
    }

    for (const mount of nearbyMounts) {
      for (const pr of mount.propRuntimes) {
        if (pr.destroyed) continue;
        if (pr.lockedCooldown > 0) pr.lockedCooldown = Math.max(0, pr.lockedCooldown - dt);

        if (pr.wobbleTimer > 0) {
          pr.wobbleTimer = Math.max(0, pr.wobbleTimer - dt);
          const amp = pr.wobbleTimer * 0.22;
          pr.group.rotation.z = Math.sin(pr.wobbleTimer * 34) * amp;
          if (pr.wobbleTimer === 0) pr.group.rotation.z = 0;
        }

        const closestX = Math.max(pr.aabb.minX, Math.min(nextX, pr.aabb.maxX));
        const closestZ = Math.max(pr.aabb.minZ, Math.min(nextZ, pr.aabb.maxZ));
        const dx = nextX - closestX;
        const dz = nextZ - closestZ;
        const dist = Math.hypot(dx, dz);

        const hitReach = activeSmashRadius + (pr.def.solid ? 0.12 : 0.05);
        if (dist <= hitReach) {
          const result = resolveSmashAttempt(this.saveState, pr.def);
          if (result.outcome === 'smashed') {
            pr.destroyed = true;
            pr.group.visible = false;
            this.saveState.xp = result.newXp;
            this.saveState.powerLevel = result.newLevel;
            this.saveState.score += result.scoreGained;
            this.saveState.destroyedIds.push(pr.def.id);

            if (
              result.unlockedRoomIndex !== undefined &&
              !this.saveState.unlockedRoomIndices.includes(result.unlockedRoomIndex)
            ) {
              this.saveState.unlockedRoomIndices.push(result.unlockedRoomIndex);
              importantReason = 'unlock';
              this.audio.playZoneUnlock();
              const unlockedCell = this.graph.rooms[result.unlockedRoomIndex];
              if (unlockedCell) {
                this.callbacks.onBannerEvent({
                  kind: 'unlock',
                  title: `Nuova Area Sbloccata: ${unlockedCell.name}`,
                  subtitle: unlockedCell.subtitle,
                });
              }
            }

            handlePossibleLevelUp(result.newLevel, result.leveledUp);

            const dirLen = Math.hypot(pr.def.x - nextX, pr.def.z - nextZ) || 1;
            this.spawnDebrisBurst(
              pr.def,
              (pr.def.x - nextX) / dirLen,
              (pr.def.z - nextZ) / dirLen,
            );
            this.audio.playSmash(pr.def.material, pr.def.tier);
            this.swingTimer = Math.max(this.swingTimer, 0.28);
            this.emitChaosImpact(
              pr.def.x,
              Math.max(0.35, pr.def.y + pr.def.height * 0.45),
              pr.def.z,
              0.72 + pr.def.tier * 0.12,
              pr.def.tier >= 5,
              false,
            );

            this.squashX = 1.18;
            this.squashY = 0.84;
            // Gate hitstop by prop tier and cooldown so high-level weapons never chain-freeze every prop break
            if (pr.def.tier >= 6 && this.hitstopCooldown <= 0) {
              this.hitstopTimer = 0.036;
              this.hitstopCooldown = 0.26;
              this.trauma = Math.min(1, this.trauma + 0.36);
            } else if (pr.def.tier >= 3) {
              this.trauma = Math.min(1, this.trauma + 0.14);
            }

            this.emitProjectedCue(
              pr.def.x,
              pr.def.y + pr.def.height + 0.35,
              pr.def.z,
              `+${result.xpGained} XP`,
              'xp',
            );
            stateMutated = true;
          } else if (result.outcome === 'locked') {
            if (pr.def.solid) {
              const col = resolveCircleAABB(nextX, nextZ, playerColRadius, pr.aabb);
              nextX = col.x;
              nextZ = col.z;
            }
            if (pr.lockedCooldown <= 0 && (dist < playerColRadius + 0.5 || this.dashTimer > 0)) {
              pr.wobbleTimer = 0.4;
              pr.lockedCooldown = 0.65;
              this.audio.playLockedThud();
              this.emitProjectedCue(
                pr.def.x,
                pr.def.y + pr.def.height + 0.45,
                pr.def.z,
                `Richiede Lv. ${pr.def.tier}`,
                'locked',
              );
            }
          }
        } else if (pr.def.solid) {
          const col = resolveCircleAABB(nextX, nextZ, playerColRadius, pr.aabb);
          nextX = col.x;
          nextZ = col.z;
        }
      }
    }

    // Autonomous Moving NPCs: obstacle-avoiding patrol + multi-tier smash + fanfare SFX
    for (const mount of nearbyMounts) {
      const homeCx = mount.cell.gx * ROOM_SIZE;
      const homeCz = mount.cell.gz * ROOM_SIZE;
      for (const nr of mount.npcRuntimes) {
        if (nr.destroyed) continue;
        if (nr.hitCooldown > 0) nr.hitCooldown = Math.max(0, nr.hitCooldown - dt);
        if (nr.lockedCooldown > 0) nr.lockedCooldown = Math.max(0, nr.lockedCooldown - dt);

        if (nr.wobbleTimer > 0) {
          nr.wobbleTimer = Math.max(0, nr.wobbleTimer - dt);
          nr.rig.bodyGroup.rotation.z = Math.sin(nr.wobbleTimer * 36) * nr.wobbleTimer * 0.28;
          if (nr.wobbleTimer === 0) nr.rig.bodyGroup.rotation.z = 0;
        }

        // Autonomous movement toward waypoint, avoiding walls and solid props
        nr.waypointTimer -= dt;
        const toTargetX = nr.targetX - nr.x;
        const toTargetZ = nr.targetZ - nr.z;
        const targetDist = Math.hypot(toTargetX, toTargetZ);

        if (targetDist < 0.6 || nr.waypointTimer <= 0) {
          nr.waypointTimer = 2.4 + Math.random() * 2.4;
          // Occasionally roam through an open doorway or breached wall
          const roamRange = 8.4;
          nr.targetX = homeCx + (Math.random() * 2 - 1) * roamRange;
          nr.targetZ = homeCz + (Math.random() * 2 - 1) * roamRange;
        } else {
          const stepX = (toTargetX / targetDist) * nr.def.speed * dt;
          const stepZ = (toTargetZ / targetDist) * nr.def.speed * dt;
          let nx = nr.x + stepX;
          let nz = nr.z + stepZ;
          let blocked = false;

          for (const checkMount of nearbyMounts) {
            for (const wb of checkMount.wallBoxes) {
              const col = resolveCircleAABB(nx, nz, nr.def.radius, wb);
              if (col.collided) {
                nx = col.x;
                nz = col.z;
                blocked = true;
              }
            }
            for (const pr of checkMount.propRuntimes) {
              if (pr.destroyed || !pr.def.solid) continue;
              const col = resolveCircleAABB(nx, nz, nr.def.radius, pr.aabb);
              if (col.collided) {
                nx = col.x;
                nz = col.z;
                blocked = true;
              }
            }
          }

          if (blocked) {
            // Steer smoothly around obstacle by picking an alternate offset waypoint
            const angle = Math.atan2(toTargetZ, toTargetX) + (Math.random() > 0.5 ? 1.25 : -1.25);
            nr.targetX = Math.max(homeCx - 8.5, Math.min(homeCx + 8.5, nr.x + Math.cos(angle) * 4.5));
            nr.targetZ = Math.max(homeCz - 8.5, Math.min(homeCz + 8.5, nr.z + Math.sin(angle) * 4.5));
            nr.waypointTimer = 1.4;
          }

          const movedNpc = Math.hypot(nx - nr.x, nz - nr.z);
          nr.walkDistance += movedNpc;
          if (movedNpc > 0.001) {
            const desiredAngle = Math.atan2(nx - nr.x, nz - nr.z);
            let adiff = desiredAngle - nr.rotY;
            while (adiff > Math.PI) adiff -= Math.PI * 2;
            while (adiff < -Math.PI) adiff += Math.PI * 2;
            nr.rotY += adiff * (1 - Math.exp(-10 * dt));
          }
          nr.x = nx;
          nr.z = nz;
        }

        nr.rig.root.position.set(nr.x, 0, nr.z);
        nr.rig.root.rotation.y = nr.rotY;
        const npcStride = Math.sin(nr.walkDistance * 5.8);
        nr.rig.bodyGroup.position.y = Math.abs(npcStride) * 0.06;
        nr.rig.leftArm.rotation.x = npcStride * 0.55;
        nr.rig.rightArm.rotation.x = -npcStride * 0.55;
        nr.rig.leftFoot.position.z = 0.02 + npcStride * 0.12;
        nr.rig.rightFoot.position.z = 0.02 - npcStride * 0.12;

        // Player vs NPC collision / smash check
        const npcDist = Math.hypot(nextX - nr.x, nextZ - nr.z);
        if (npcDist <= activeSmashRadius + nr.def.radius) {
          if (nr.hitCooldown <= 0) {
            const hit = resolveNpcHitAttempt(
              this.saveState,
              nr.def,
              nr.hp,
              this.dashTimer > 0,
            );
            if (hit.outcome === 'locked') {
              if (nr.lockedCooldown <= 0) {
                nr.wobbleTimer = 0.35;
                nr.lockedCooldown = 0.7;
                this.audio.playLockedThud();
                this.emitProjectedCue(
                  nr.x,
                  1.45 * nr.def.scale,
                  nr.z,
                  `${nr.def.label} · Lv. ${nr.def.tier}`,
                  'locked',
                );
              }
            } else if (hit.outcome === 'damaged') {
              nr.hp = hit.remainingHp;
              nr.hitCooldown = 0.28;
              nr.wobbleTimer = 0.35;
              const awayLen = npcDist || 1;
              const pushX = (nr.x - nextX) / awayLen;
              const pushZ = (nr.z - nextZ) / awayLen;
              nr.x += pushX * 0.55;
              nr.z += pushZ * 0.55;
              this.spawnCustomDebrisBurst(
                nr.x,
                0.85 * nr.def.scale,
                nr.z,
                0.45,
                0.4,
                0.45,
                8,
                nr.def.tier,
                nr.def.colorHex,
                nr.def.accentHex,
                pushX,
                pushZ,
              );
              this.audio.playWallHit(false);
              this.swingTimer = Math.max(this.swingTimer, 0.26);
              this.emitChaosImpact(nr.x, 0.85 * nr.def.scale, nr.z, 1.0, false);
              this.emitProjectedCue(
                nr.x,
                1.5 * nr.def.scale,
                nr.z,
                `-${hit.damage} (${nr.hp} HP)`,
                'xp',
              );
            } else if (hit.outcome === 'destroyed') {
              nr.destroyed = true;
              nr.hp = 0;
              nr.rig.root.visible = false;
              this.saveState.destroyedNpcIds.push(nr.def.id);
              this.saveState.xp = hit.newXp;
              this.saveState.powerLevel = hit.newLevel;
              this.saveState.score += hit.scoreGained;

              handlePossibleLevelUp(hit.newLevel, hit.leveledUp);

              const dirLen = npcDist || 1;
              this.spawnCustomDebrisBurst(
                nr.x,
                0.8 * nr.def.scale,
                nr.z,
                0.65,
                0.6,
                0.65,
                22,
                nr.def.tier + 2,
                nr.def.accentHex,
                nr.def.colorHex,
                (nr.x - nextX) / dirLen,
                (nr.z - nextZ) / dirLen,
              );
              this.swingTimer = Math.max(this.swingTimer, 0.34);
              this.emitChaosImpact(nr.x, 0.9 * nr.def.scale, nr.z, 1.65, true, true);
              // Joyful synthesized fanfare ("tarattatataaaa")!
              this.audio.playNpcFanfare(nr.def.tier);
              this.squashX = 1.22;
              this.squashY = 0.8;
              if (this.hitstopCooldown <= 0) {
                this.hitstopTimer = 0.04;
                this.hitstopCooldown = 0.24;
              }
              this.trauma = Math.min(1, this.trauma + 0.4);
              this.emitProjectedCue(
                nr.x,
                1.65 * nr.def.scale,
                nr.z,
                `${nr.def.label}! +${hit.xpGained} XP`,
                'xp',
              );
              stateMutated = true;
            }
          }
        }
      }
    }

    const clampedPos = clampPositionInsideRooms(
      this.graph,
      nextX,
      nextZ,
      playerColRadius,
      this.saveState.playerPos.x,
      this.saveState.playerPos.z,
    );
    nextX = clampedPos.x;
    nextZ = clampedPos.z;

    const movedDist = Math.hypot(
      nextX - this.saveState.playerPos.x,
      nextZ - this.saveState.playerPos.z,
    );
    this.walkDistance += movedDist;

    this.saveState.playerPos.x = nextX;
    this.saveState.playerPos.z = nextZ;

    // Check current room & dynamically stream infinite new rooms ahead!
    const curRoomIdx = getRoomIndexAtPosition(this.graph, nextX, nextZ);
    if (!this.saveState.visitedRoomIndices.includes(curRoomIdx)) {
      this.saveState.visitedRoomIndices.push(curRoomIdx);
      if (!this.saveState.unlockedRoomIndices.includes(curRoomIdx)) {
        this.saveState.unlockedRoomIndices.push(curRoomIdx);
      }
      this.ensureFrontierAroundRoom(curRoomIdx);
      importantReason = 'explore';
      stateMutated = true;
    }

    // Keep infinite ground centered near player grid cell
    this.groundMesh.position.set(
      Math.round(nextX / ROOM_SIZE) * ROOM_SIZE,
      -0.04,
      Math.round(nextZ / ROOM_SIZE) * ROOM_SIZE,
    );
    this.updateRoomVisibility(nextX, nextZ);

    this.playerRig.root.position.set(nextX, 0, nextZ);
    this.playerRig.root.rotation.y = this.saveState.playerRotY;
    this.playerShadow.position.set(nextX, 0.022, nextZ);
    this.playerShadow.scale.setScalar(levelInfo.characterScale);

    const stride = movedDist > 0.002 ? Math.sin(this.walkDistance * 5.2) : 0;
    const bob = movedDist > 0.002 ? Math.abs(Math.sin(this.walkDistance * 5.2)) * 0.07 : 0;
    this.playerRig.bodyGroup.position.y = bob;
    this.playerRig.bodyGroup.scale.set(this.squashX, this.squashY, this.squashX);
    this.playerRig.leftArm.rotation.x = stride * 0.65;
    this.animateWeapons(dt, movedDist, stride);
    this.playerRig.leftFoot.position.z = 0.02 + stride * 0.14;
    this.playerRig.rightFoot.position.z = 0.02 - stride * 0.14;
    this.playerRig.crownGem.rotation.y += dt * 2.2;

    this.updateCamera(dt);

    this.saveThrottleTimer += dt;
    if (stateMutated) {
      this.saveThrottleTimer = 0;
      this.callbacks.onStateChange(this.getSaveState(), this.graph, importantReason);
    } else if (this.saveThrottleTimer >= 0.4) {
      this.saveThrottleTimer = 0;
      this.callbacks.onStateChange(this.getSaveState(), this.graph, 'tick');
    }
  }

  private updateCamera(dt: number): void {
    const px = this.saveState.playerPos.x;
    const pz = this.saveState.playerPos.z;
    const levelInfo = getLevelInfo(this.saveState.powerLevel);

    const shake = this.trauma * this.trauma * 0.32;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    if (this.viewMode === 'first_person') {
      const fp = computeFirstPersonCameraTransform(
        px,
        pz,
        levelInfo.characterScale,
        this.cameraYaw,
        this.cameraPitch,
      );
      const fpFov = Math.max(30, Math.min(84, 58 * this.cameraZoom)) + (this.dashTimer > 0 ? 4.5 : 0);
      if (Math.abs(this.camera.fov - fpFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fpFov, 12, dt);
        this.camera.updateProjectionMatrix();
      }
      const fpDamp = 1 - Math.exp(-18 * dt);
      this.camera.position.x += (fp.camX + sx * 0.4 - this.camera.position.x) * fpDamp;
      this.camera.position.y += (fp.camY + sy * 0.4 - this.camera.position.y) * fpDamp;
      this.camera.position.z += (fp.camZ - this.camera.position.z) * fpDamp;

      _v1.set(fp.lookX, fp.lookY, fp.lookZ);
      this.camera.lookAt(_v1);
    } else if (this.viewMode === 'top_down') {
      const td = computeTopDownCameraTransform(
        px,
        pz,
        levelInfo.characterScale,
        this.cameraYaw,
        this.cameraZoom,
      );
      const targetFov = this.dashTimer > 0 ? 50 : 46;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }
      const dampFactor = 1 - Math.exp(-9.5 * dt);
      this.camera.position.x += (td.camX - this.camera.position.x) * dampFactor;
      this.camera.position.y += (td.camY - this.camera.position.y) * dampFactor;
      this.camera.position.z += (td.camZ - this.camera.position.z) * dampFactor;

      _v1.set(td.lookX + sx, td.lookY + sy, td.lookZ);
      this.camera.lookAt(_v1);
    } else {
      // Lower 3rd-person chase perspective so depth, room walls, character & weapon are clearly 3D
      const camHeight = (7.1 + (levelInfo.characterScale - 1) * 2.1) * this.cameraZoom;
      const camDist = (11.2 + (levelInfo.characterScale - 1) * 2.5) * this.cameraZoom;

      const targetFov = this.dashTimer > 0 ? 52.5 : 48;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }

      const orbit = computeCameraOrbitOffset(this.cameraYaw, camDist);
      const desiredX = px + orbit.offsetX;
      const desiredY = camHeight;
      const desiredZ = pz + orbit.offsetZ;

      const dampFactor = 1 - Math.exp(-8.5 * dt);
      this.camera.position.x += (desiredX - this.camera.position.x) * dampFactor;
      this.camera.position.y += (desiredY - this.camera.position.y) * dampFactor;
      this.camera.position.z += (desiredZ - this.camera.position.z) * dampFactor;

      _v1.set(
        px + orbit.forwardX * 1.15 + sx,
        0.95 * levelInfo.characterScale + sy,
        pz + orbit.forwardZ * 1.15,
      );
      this.camera.lookAt(_v1);
    }

    this.keyLight.position.set(px + 14, 26, pz + 16);
    this.keyLight.target.position.set(px, 0, pz);
    this.keyLight.target.updateMatrixWorld();
  }

  private updateDebris(dt: number): void {
    if (this.activeDebrisCount <= 0) return;
    let anyUpdated = false;
    for (let i = 0; i < this.maxDebris; i++) {
      const s = this.debrisPool[i];
      if (!s.active) continue;
      anyUpdated = true;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        this.activeDebrisCount = Math.max(0, this.activeDebrisCount - 1);
        if (this.debrisMesh) {
          _scale.set(0, 0, 0);
          _mat4.makeScale(0, 0, 0);
          this.debrisMesh.setMatrixAt(i, _mat4);
        }
        continue;
      }

      s.vy -= 18.5 * dt;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;

      if (s.py < 0.08) {
        s.py = 0.08;
        if (s.vy < -0.8) {
          s.vy = -s.vy * 0.44;
          s.vx *= 0.78;
          s.vz *= 0.78;
        } else {
          s.vy = 0;
          s.vx *= 0.85;
          s.vz *= 0.85;
        }
      }

      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      if (this.debrisMesh) {
        const fadeStart = s.maxAge * 0.68;
        const lifeScale =
          s.age > fadeStart
            ? Math.max(0, 1 - (s.age - fadeStart) / (s.maxAge - fadeStart))
            : 1;

        _v2.set(s.px, s.py, s.pz);
        _euler.set(s.rx, s.ry, s.rz);
        _quat.setFromEuler(_euler);
        _scale.setScalar(s.scale * lifeScale);
        _mat4.compose(_v2, _quat, _scale);
        this.debrisMesh.setMatrixAt(i, _mat4);
      }
    }

    if (anyUpdated && this.debrisMesh) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateSmashRing(dt: number): void {
    if (this.smashRingTimer <= 0) {
      if (this.smashRing.visible) this.smashRing.visible = false;
      return;
    }
    this.smashRingTimer = Math.max(0, this.smashRingTimer - dt);
    const t = 1 - this.smashRingTimer / 0.32;
    const levelInfo = getLevelInfo(this.saveState.powerLevel);
    this.smashRing.scale.setScalar((0.7 + t * 2.1) * levelInfo.characterScale);
    (this.smashRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
  }

  private animateWeapons(dt: number, movedDist: number, stride: number): void {
    const swingP = this.swingTimer > 0 ? 1 - this.swingTimer / 0.34 : 0;
    const attackCurve = swingP > 0 ? Math.sin(swingP * Math.PI) : 0;
    const style = this.equippedWeapon.style;

    // 1. Third-person weapon & right arm pose
    let pitch = 0;
    let yaw = 0;
    let roll = 0;
    let thrustZ = 0;
    if (style === 'swing' || style === 'slam') {
      const windup = swingP > 0 && swingP < 0.28 ? -Math.sin((swingP / 0.28) * Math.PI * 0.5) * 0.6 : 0;
      const slam = swingP >= 0.28 ? Math.sin(((swingP - 0.28) / 0.72) * Math.PI) * (style === 'slam' ? 1.45 : 1.15) : 0;
      pitch = windup + slam;
      yaw = -attackCurve * 0.55;
      roll = attackCurve * 0.35;
    } else if (style === 'thrust') {
      thrustZ = attackCurve * 0.42 + Math.sin(this.weaponTime * 42) * (swingP > 0 ? 0.08 : 0.015);
      pitch = 0.25 + attackCurve * 0.35;
    } else if (style === 'spin') {
      thrustZ = attackCurve * 0.32;
      pitch = attackCurve * 0.32;
      yaw = Math.sin(this.weaponTime * 18) * (swingP > 0 ? 0.16 : 0.03);
    } else if (style === 'flame') {
      thrustZ = -attackCurve * 0.14;
      pitch = -attackCurve * 0.18;
    }

    this.playerRig.rightArm.rotation.x = -stride * 0.45 - 0.35 + pitch * 0.75;
    this.playerRig.weaponSocket.position.set(0.47, 0.46 + Math.abs(stride) * 0.04, 0.26 + thrustZ);
    this.playerRig.weaponSocket.rotation.set(pitch, yaw, roll);

    // 2. First-person FPS view-model motion
    const fpWalkBobY = movedDist > 0.002 ? Math.abs(Math.sin(this.walkDistance * 5.2)) * 0.025 : Math.sin(this.weaponTime * 2.4) * 0.006;
    const fpWalkBobX = movedDist > 0.002 ? Math.cos(this.walkDistance * 5.2) * 0.018 : 0;
    this.fpWeaponRoot.position.set(
      0.44 + fpWalkBobX - attackCurve * 0.12,
      -0.27 + fpWalkBobY - (style === 'slam' ? attackCurve * 0.08 : 0),
      -0.66 - thrustZ * 0.35 - attackCurve * 0.14,
    );
    this.fpWeaponRoot.rotation.set(-pitch * 0.65, yaw * 0.75, roll * 0.8);

    // 3. Animate mechanical sub-parts (rotors, pistons, flame cones, plasma glow)
    const rigs = [this.thirdPersonWeapon, this.fpWeaponRig];
    for (const rig of rigs) {
      if (!rig) continue;
      if (rig.rotor) {
        const rpm = swingP > 0 ? 28 : 10;
        if (this.equippedWeapon.id === 'circular_saw') {
          rig.rotor.rotation.x += dt * rpm;
        } else if (this.equippedWeapon.id === 'drill' || this.equippedWeapon.id === 'orbital_laser') {
          rig.rotor.rotation.z += dt * rpm;
        } else if (this.equippedWeapon.id === 'chainsaw') {
          rig.rotor.position.x = Math.sin(this.weaponTime * 65) * (swingP > 0 ? 0.024 : 0.008);
        } else {
          rig.rotor.rotation.y += dt * (swingP > 0 ? 14 : 4);
        }
      }
      if (rig.piston) {
        const freq = swingP > 0 ? 55 : 14;
        const amp = swingP > 0 ? 0.14 : 0.025;
        if (this.equippedWeapon.id === 'hydraulic_ram') {
          rig.piston.position.z = 0.72 + Math.sin(this.weaponTime * freq) * amp;
        } else {
          rig.piston.position.y = 0.02 + Math.sin(this.weaponTime * freq) * amp;
        }
      }
      if (rig.flameCone) {
        const isContinuous =
          this.equippedWeapon.id === 'flamethrower' ||
          this.equippedWeapon.id === 'cryo_disruptor' ||
          this.equippedWeapon.id === 'plasma_cannon' ||
          this.equippedWeapon.id === 'orbital_laser';
        const baseScale = isContinuous
          ? (swingP > 0 ? 1.15 + Math.sin(this.weaponTime * 48) * 0.22 : 0.26 + Math.sin(this.weaponTime * 20) * 0.05)
          : (swingP > 0 ? 1.45 * attackCurve : 0.01);
        rig.flameCone.scale.setScalar(Math.max(0.01, baseScale));
        rig.flameCone.rotation.z += dt * 16;
      }
      if (rig.glowBlade) {
        const pulse = 0.92 + Math.sin(this.weaponTime * 18) * 0.12 + attackCurve * 0.25;
        rig.glowBlade.scale.set(pulse, 1, pulse);
      }
      if (rig.sparkleGroup) {
        rig.sparkleGroup.rotation.y += dt * 2.8;
        rig.sparkleGroup.rotation.z = Math.sin(this.weaponTime * 2.2) * 0.22;
        for (let k = 1; k < rig.sparkleGroup.children.length; k++) {
          const star = rig.sparkleGroup.children[k];
          const phase = typeof star.userData.phase === 'number' ? star.userData.phase : k;
          const twinkle = 0.65 + Math.sin(this.weaponTime * 7.5 + phase) * 0.45;
          star.scale.setScalar(Math.max(0.25, twinkle));
          star.rotation.y += dt * 4.5;
        }
      }
    }

    // 4. Sweeping swing arc fade
    if (this.swingArc.visible) {
      if (swingP <= 0) {
        this.swingArc.visible = false;
      } else {
        const mat = this.swingArc.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - swingP) * 0.72);
        this.swingArc.scale.setScalar(0.8 + swingP * 0.75 * this.equippedWeapon.scale);
      }
    }
  }

  private updateChaosPools(dt: number): void {
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      if (sw.age < 0) {
        sw.mesh.visible = false;
        continue;
      }
      if (sw.age >= sw.maxAge) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      sw.mesh.visible = true;
      const t = sw.age / sw.maxAge;
      const eased = 1 - Math.pow(1 - t, 2);
      sw.mesh.scale.setScalar(0.35 + eased * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.78;
    }

    for (const fp of this.flashPops) {
      if (!fp.active) continue;
      fp.age += dt;
      if (fp.age >= fp.maxAge) {
        fp.active = false;
        fp.mesh.visible = false;
        continue;
      }
      const t = fp.age / fp.maxAge;
      const popScale = t < 0.35
        ? 0.25 + (t / 0.35) * fp.maxScale
        : fp.maxScale * (1 - (t - 0.35) / 0.65);
      fp.mesh.scale.setScalar(Math.max(0.05, popScale));
      fp.mesh.rotation.y += dt * 12;
      (fp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.9);
    }

    for (const sc of this.scorches) {
      if (!sc.active) continue;
      sc.age += dt;
      if (sc.age >= sc.maxAge) {
        sc.active = false;
        sc.mesh.visible = false;
        continue;
      }
      const fade = sc.age > sc.maxAge * 0.55
        ? Math.max(0, 1 - (sc.age - sc.maxAge * 0.55) / (sc.maxAge * 0.45))
        : 1;
      (sc.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42 * fade;
    }
  }

  private render2DFallback(): void {
    const ctx = this.ctx2d;
    if (!ctx) return;

    const w = this.canvasBounds.width;
    const h = this.canvasBounds.height;
    const dpr = Math.max(1, this.domElement.width / Math.max(1, w));
    const focusX = this.camera.position.x;
    const focusZ = this.camera.position.z;

    const nearbyRooms: Array<{ cell: RoomCell; rootGroup: THREE.Group }> = [];
    for (const mount of this.roomMounts.values()) {
      const cell = mount.cell;
      const rcx = cell.gx * ROOM_SIZE;
      const rcz = cell.gz * ROOM_SIZE;
      if (Math.hypot(rcx - focusX, rcz - focusZ) > 66) continue;
      nearbyRooms.push({
        cell,
        rootGroup: mount.rootGroup,
      });
    }

    const levelInfo = getLevelInfo(this.saveState.powerLevel);

    renderSoftware3DFrame({
      ctx,
      width: w,
      height: h,
      dpr,
      camera: this.camera,
      scene: this.scene,
      rooms: nearbyRooms,
      extraRoots: [this.playerRig.root, this.smashRing, this.swingArc],
      fpWeaponRoot: this.fpWeaponRoot,
      playerShadow:
        this.viewMode !== 'first_person' && this.mode !== 'title'
          ? {
              x: this.saveState.playerPos.x,
              z: this.saveState.playerPos.z,
              scale: levelInfo.characterScale,
            }
          : null,
      scorches: this.scorches
        .filter((sc) => sc.active)
        .map((sc) => ({
          x: sc.mesh.position.x,
          z: sc.mesh.position.z,
          scale: sc.baseScale,
          alpha: (sc.mesh.material as THREE.MeshBasicMaterial).opacity,
          color: `#${(sc.mesh.material as THREE.MeshBasicMaterial).color.getHexString()}`,
        })),
      shockwaves: this.shockwaves
        .filter((sw) => sw.active && sw.age >= 0)
        .map((sw) => {
          const t = sw.age / sw.maxAge;
          return {
            x: sw.mesh.position.x,
            z: sw.mesh.position.z,
            radius: 0.35 + (1 - Math.pow(1 - t, 2)) * sw.maxScale,
            color: `#${(sw.mesh.material as THREE.MeshBasicMaterial).color.getHexString()}`,
            alpha: Math.max(0, (1 - t) * 0.8),
          };
        }),
      flashPops: this.flashPops
        .filter((fp) => fp.active)
        .map((fp) => ({
          x: fp.mesh.position.x,
          y: fp.mesh.position.y,
          z: fp.mesh.position.z,
          scale: fp.maxScale,
          color: `#${(fp.mesh.material as THREE.MeshBasicMaterial).color.getHexString()}`,
          alpha: Math.max(0, (1 - fp.age / fp.maxAge) * 0.9),
        })),
      debris: this.debrisPool
        .filter((d) => d.active)
        .map((d) => ({
          px: d.px,
          py: d.py,
          pz: d.pz,
          scale: d.scale,
          colorHex: d.colorHex,
          alpha: Math.max(0.2, 1 - d.age / d.maxAge),
        })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.scene.environment = null;
    this.renderer?.dispose();
    if (this.domElement.parentNode === this.container) {
      this.container.removeChild(this.domElement);
    }
  }
}
