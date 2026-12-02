import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CozyAudioEngine } from '../audio/cozyAudio';
import {
  computeAimDirection,
  computeCameraOrbitOffset,
  computeCameraRelativeMove,
  getLevelInfo,
  propToAABB,
  resolveCircleAABB,
  resolveSmashAttempt,
  wallsToAABBs,
  type AABBBox,
} from '../game/rules';
import type {
  MapRoomSummary,
  PropDefinition,
  RoomCell,
  SaveState,
} from '../game/types';
import {
  ROOM_SIZE,
  createInitialWorldGraph,
  expandWorldGraph,
  getRoomIndexAtPosition,
  type WorldGraph,
} from '../game/worldGen';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createTileFloorTexture,
  createWoodFloorTexture,
} from './proceduralTextures';
import {
  createPlayerCharacter,
  createPropMesh,
  createTreeGroup,
  getStdMat,
  type PlayerRig,
} from './propModels';

export type GameMode = 'title' | 'playing' | 'paused';

export interface FloatingCue {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'xp' | 'locked' | 'level' | 'zone';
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
}

interface PropRuntime {
  def: PropDefinition;
  group: THREE.Group;
  aabb: AABBBox;
  destroyed: boolean;
  wobbleTimer: number;
  lockedCooldown: number;
}

interface RoomMount {
  cell: RoomCell;
  rootGroup: THREE.Group;
  wallGroup: THREE.Group;
  wallBoxes: AABBBox[];
  propRuntimes: PropRuntime[];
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

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private keyLight!: THREE.DirectionalLight;
  private groundMesh!: THREE.Mesh;
  private worldContainer!: THREE.Group;
  private isSoftwareGl = false;

  private playerRig!: PlayerRig;
  private playerShadow!: THREE.Mesh;
  private smashRing!: THREE.Mesh;
  private smashRingTimer = 0;

  private graph!: WorldGraph;
  private roomMounts = new Map<number, RoomMount>();
  private floorMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
  private maxAniso = 1;

  private debrisMesh!: THREE.InstancedMesh;
  private debrisPool: DebrisSlot[] = [];
  private debrisCursor = 0;
  private readonly MAX_DEBRIS = 300;

  private mode: GameMode = 'title';
  private saveState: SaveState;
  private keys = new Set<string>();
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirZ = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private walkDistance = 0;
  private squashX = 1;
  private squashY = 1;
  private cueCounter = 1;
  private saveThrottleTimer = 0;
  private tourTime = 0;
  private cameraYaw = 0;
  private targetCameraYaw = 0;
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

    this.initRendererAndScene();
    this.buildPlayer();
    this.buildDebrisPool();
    this.rebuildWorldFromSeed(this.saveState);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color('#c7e4f6');
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog('#c7e4f6', 64, 155);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.3, 190);
    this.camera.position.set(8, 16, 18);
    this.camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#dff2fe', '#a89078', 0.62);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#fff0d4', 1.42);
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

    const rim = new THREE.DirectionalLight('#bae6fd', 0.45);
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

  private buildRoomWallsGroup(cell: RoomCell): THREE.Group {
    const wallGroup = new THREE.Group();
    const trimMat = getStdMat('#64748b', 0.5, 0.2);

    for (const w of cell.walls) {
      const mat = getStdMat(w.isHedge ? '#4f854f' : w.color, w.isHedge ? 0.85 : 0.72, 0.02);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), mat);
      mesh.position.set(w.x, w.h / 2, w.z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      wallGroup.add(mesh);

      if (!w.isHedge) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w.w + 0.02, 0.14, w.d + 0.02), trimMat);
        trim.position.set(w.x, 0.07, w.z);
        wallGroup.add(trim);
      }
    }
    return wallGroup;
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
      const newWallGroup = this.buildRoomWallsGroup(cell);
      existing.rootGroup.add(newWallGroup);
      existing.wallGroup = newWallGroup;
      existing.wallBoxes = wallsToAABBs(cell.walls);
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

    const wallGroup = this.buildRoomWallsGroup(cell);
    rootGroup.add(wallGroup);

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

    this.worldContainer.add(rootGroup);
    this.roomMounts.set(cell.index, {
      cell,
      rootGroup,
      wallGroup,
      wallBoxes: wallsToAABBs(cell.walls),
      propRuntimes,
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

    const minNeededRooms = Math.max(
      20,
      ...state.visitedRoomIndices.map((idx) => idx + 12),
      ...state.unlockedRoomIndices.map((idx) => idx + 12),
    );
    this.graph = createInitialWorldGraph(state.worldSeed, minNeededRooms);

    // Ensure all visited rooms have frontier lookahead expanded
    for (const vIdx of state.visitedRoomIndices) {
      if (this.graph.rooms[vIdx]) {
        expandWorldGraph(this.graph, vIdx, this.graph.rooms.length);
      }
    }

    for (const cell of this.graph.rooms) {
      this.mountRoomCell(cell);
    }

    this.playerRig.root.position.set(state.playerPos.x, 0, state.playerPos.z);
    this.playerRig.root.rotation.y = state.playerRotY;
    this.playerShadow.position.set(state.playerPos.x, 0.022, state.playerPos.z);
    this.applyLevelScaleVisuals();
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
  }

  private buildDebrisPool(): void {
    const geo = new THREE.BoxGeometry(0.18, 0.14, 0.16);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.debrisMesh = new THREE.InstancedMesh(geo, mat, this.MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.castShadow = !this.isSoftwareGl;
    this.debrisMesh.receiveShadow = true;

    _scale.set(0, 0, 0);
    _mat4.makeScale(0, 0, 0);
    _color.set('#ffffff');
    for (let i = 0; i < this.MAX_DEBRIS; i++) {
      this.debrisPool.push({
        active: false,
        age: 0,
        maxAge: 2.2,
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
      });
      this.debrisMesh.setMatrixAt(i, _mat4);
      this.debrisMesh.setColorAt(i, _color);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.debrisMesh);
  }

  private spawnDebrisBurst(prop: PropDefinition, impactDirX: number, impactDirZ: number): void {
    const count = prop.debrisCount ?? 10;
    const baseY = Math.max(0.25, prop.y + prop.height * 0.4);
    for (let i = 0; i < count; i++) {
      const idx = this.debrisCursor;
      const slot = this.debrisPool[idx];
      this.debrisCursor = (this.debrisCursor + 1) % this.MAX_DEBRIS;

      const angle = Math.random() * Math.PI * 2;
      const spread = 2.2 + Math.random() * 4.4 + prop.tier * 0.45;
      slot.active = true;
      slot.age = 0;
      slot.maxAge = 1.7 + Math.random() * 0.85;
      slot.px = prop.x + (Math.random() - 0.5) * prop.halfW;
      slot.py = baseY + (Math.random() - 0.3) * prop.height * 0.4;
      slot.pz = prop.z + (Math.random() - 0.5) * prop.halfD;
      slot.vx = Math.cos(angle) * spread + impactDirX * 2.5;
      slot.vy = 3.2 + Math.random() * 4.6 + prop.tier * 0.35;
      slot.vz = Math.sin(angle) * spread + impactDirZ * 2.5;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.vrx = (Math.random() - 0.5) * 14;
      slot.vry = (Math.random() - 0.5) * 14;
      slot.vrz = (Math.random() - 0.5) * 14;
      slot.scale = 0.65 + Math.random() * 0.85 + (prop.tier >= 4 ? 0.3 : 0);

      const useAccent = i % 3 === 0 && prop.accentHex;
      _color.set(useAccent ? prop.accentHex! : prop.colorHex);
      this.debrisMesh.setColorAt(idx, _color);
    }
    if (this.debrisMesh.instanceColor) {
      this.debrisMesh.instanceColor.needsUpdate = true;
    }
  }

  private applyLevelScaleVisuals(): void {
    const info = getLevelInfo(this.saveState.powerLevel);
    this.playerRig.root.scale.setScalar(info.characterScale);

    const tierColors = [
      '#ff6b4a',
      '#0ea5e9',
      '#10b981',
      '#8b5cf6',
      '#eab308',
      '#ec4899',
      '#6366f1',
      '#ef4444',
      '#14b8a6',
      '#f59e0b',
      '#a855f7',
      '#f43f5e',
    ];
    const c = tierColors[Math.min(tierColors.length - 1, this.saveState.powerLevel - 1)];
    this.playerRig.jacketMat.color.set(c);
    (this.playerRig.auraRing.material as THREE.MeshBasicMaterial).color.set(c);
  }

  private bindEvents(): void {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (this.mode !== 'playing') return;
      const code = e.code;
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
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (code === 'Space' && !e.repeat) {
        this.triggerDashSmash();
      }
      this.keys.add(code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const handleClearKeys = () => {
      this.keys.clear();
    };

    const handleCanvasPointerDown = (e: PointerEvent) => {
      if (this.mode !== 'playing') return;
      if (e.button !== 0) return;
      this.audio.initOnGesture();
      this.renderer.domElement.focus();
      const aim = this.aimAtScreenPoint(e.clientX, e.clientY);
      this.triggerDashSmash(aim?.dirX, aim?.dirZ);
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

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleClearKeys);
    document.addEventListener('visibilitychange', handleClearKeys);
    this.renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleClearKeys);
      document.removeEventListener('visibilitychange', handleClearKeys);
      this.renderer.domElement.removeEventListener('pointerdown', handleCanvasPointerDown);
      this.renderer.domElement.removeEventListener('wheel', handleWheel);
      this.resizeObserver?.disconnect();
    };
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.canvasBounds = { left: rect.left, top: rect.top, width: w, height: h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public setMode(nextMode: GameMode): void {
    this.mode = nextMode;
    this.keys.clear();
    if (nextMode === 'playing') {
      this.audio.initOnGesture();
      this.audio.setPaused(false);
      this.renderer.domElement.focus();
    } else if (nextMode === 'paused') {
      this.audio.setPaused(true);
    }
  }

  public loadState(newState: SaveState): void {
    const seedChanged = newState.worldSeed !== this.graph.worldSeed;
    this.saveState = structuredClone(newState);
    if (seedChanged) {
      this.cameraYaw = 0;
      this.targetCameraYaw = 0;
      this.rebuildWorldFromSeed(this.saveState);
    } else {
      const destroyedSet = new Set(this.saveState.destroyedIds);
      for (const mount of this.roomMounts.values()) {
        for (const pr of mount.propRuntimes) {
          const isGone = destroyedSet.has(pr.def.id);
          pr.destroyed = isGone;
          pr.group.visible = !isGone;
        }
      }
      this.playerRig.root.position.set(this.saveState.playerPos.x, 0, this.saveState.playerPos.z);
      this.playerRig.root.rotation.y = this.saveState.playerRotY;
      this.playerShadow.position.set(this.saveState.playerPos.x, 0.022, this.saveState.playerPos.z);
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
    const rect = this.renderer.domElement.getBoundingClientRect();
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
    this.squashX = 1.24;
    this.squashY = 0.78;
    this.audio.playDashSwoosh();

    if (overrideDirX !== undefined && overrideDirZ !== undefined) {
      const len = Math.hypot(overrideDirX, overrideDirZ) || 1;
      this.dashDirX = overrideDirX / len;
      this.dashDirZ = overrideDirZ / len;
      const aimAngle = Math.atan2(this.dashDirX, this.dashDirZ);
      this.saveState.playerRotY = aimAngle;
      this.playerRig.root.rotation.y = aimAngle;
    } else {
      let inputForward = 0;
      let inputRight = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;

      if (inputForward !== 0 || inputRight !== 0) {
        const rel = computeCameraRelativeMove(inputForward, inputRight, this.cameraYaw);
        this.dashDirX = rel.moveX;
        this.dashDirZ = rel.moveZ;
        const aimAngle = Math.atan2(this.dashDirX, this.dashDirZ);
        this.saveState.playerRotY = aimAngle;
        this.playerRig.root.rotation.y = aimAngle;
      } else {
        const angle = this.playerRig.root.rotation.y;
        this.dashDirX = Math.sin(angle);
        this.dashDirZ = Math.cos(angle);
      }
    }

    this.smashRing.visible = true;
    this.smashRing.position.set(this.saveState.playerPos.x, 0.04, this.saveState.playerPos.z);
    this.smashRing.scale.setScalar(0.7);
    this.smashRingTimer = 0.32;
  }

  private emitProjectedCue(
    worldX: number,
    worldY: number,
    worldZ: number,
    text: string,
    kind: FloatingCue['kind'],
  ): void {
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
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 0);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

    this.updateDebris(dt);
    this.updateSmashRing(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      return;
    }

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    // Camera yaw rotation via Q (left) and E (right)
    const yawSpeed = 2.25;
    if (this.keys.has('KeyQ')) this.targetCameraYaw += yawSpeed * dt;
    if (this.keys.has('KeyE')) this.targetCameraYaw -= yawSpeed * dt;
    this.cameraYaw = THREE.MathUtils.damp(this.cameraYaw, this.targetCameraYaw, 12, dt);
    this.renderer.domElement.dataset.yaw = this.cameraYaw.toFixed(2);

    let inputForward = 0;
    let inputRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;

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
      const targetAngle = Math.atan2(moveX, moveZ);
      let diff = targetAngle - this.saveState.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.saveState.playerRotY += diff * (1 - Math.exp(-16 * dt));
    }

    let nextX = this.saveState.playerPos.x + moveX * speed * dt;
    let nextZ = this.saveState.playerPos.z + moveZ * speed * dt;

    const playerColRadius = 0.44 * levelInfo.characterScale;

    // Only check nearby rooms within ~30m for ultra-fast collision & smash checks
    const nearbyMounts: RoomMount[] = [];
    for (const mount of this.roomMounts.values()) {
      const rcx = mount.cell.gx * ROOM_SIZE;
      const rcz = mount.cell.gz * ROOM_SIZE;
      if (Math.abs(nextX - rcx) <= 22 && Math.abs(nextZ - rcz) <= 22) {
        nearbyMounts.push(mount);
      }
    }

    for (const mount of nearbyMounts) {
      for (const wall of mount.wallBoxes) {
        const res = resolveCircleAABB(nextX, nextZ, playerColRadius, wall);
        nextX = res.x;
        nextZ = res.z;
      }
    }

    const activeSmashRadius =
      levelInfo.smashRadius * (this.dashTimer > 0 ? 1.45 : 1.0);
    let stateMutated = false;
    let importantReason: 'smash' | 'levelup' | 'unlock' | 'explore' = 'smash';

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

            if (result.leveledUp) {
              importantReason = 'levelup';
              this.applyLevelScaleVisuals();
              this.audio.playLevelUp();
              const newInfo = getLevelInfo(result.newLevel);
              this.callbacks.onBannerEvent({
                kind: 'levelup',
                title: `Livello ${result.newLevel} — ${newInfo.title}!`,
                subtitle: `Ora puoi distruggere oggetti fino al Tier ${Math.min(10, result.newLevel)}!`,
              });
            }

            const dirLen = Math.hypot(pr.def.x - nextX, pr.def.z - nextZ) || 1;
            this.spawnDebrisBurst(
              pr.def,
              (pr.def.x - nextX) / dirLen,
              (pr.def.z - nextZ) / dirLen,
            );
            this.audio.playSmash(pr.def.material, pr.def.tier);

            this.squashX = 1.16;
            this.squashY = 0.86;
            if (pr.def.tier >= 3) {
              this.hitstopTimer = pr.def.tier >= 6 ? 0.042 : 0.025;
              this.trauma = Math.min(1, this.trauma + (pr.def.tier >= 6 ? 0.42 : 0.22));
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

    this.playerRig.root.position.set(nextX, 0, nextZ);
    this.playerRig.root.rotation.y = this.saveState.playerRotY;
    this.playerShadow.position.set(nextX, 0.022, nextZ);
    this.playerShadow.scale.setScalar(levelInfo.characterScale);

    const stride = movedDist > 0.002 ? Math.sin(this.walkDistance * 5.2) : 0;
    const bob = movedDist > 0.002 ? Math.abs(Math.sin(this.walkDistance * 5.2)) * 0.07 : 0;
    this.playerRig.bodyGroup.position.y = bob;
    this.playerRig.bodyGroup.scale.set(this.squashX, this.squashY, this.squashX);
    this.playerRig.leftArm.rotation.x = stride * 0.65;
    this.playerRig.rightArm.rotation.x = -stride * 0.65;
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
    const camHeight = 11.4 + (levelInfo.characterScale - 1) * 2.8;
    const camDist = 10.6 + (levelInfo.characterScale - 1) * 2.4;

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

    const shake = this.trauma * this.trauma * 0.32;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    _v1.set(px + orbit.forwardX * 0.6 + sx, 0.7 + sy, pz + orbit.forwardZ * 0.6);
    this.camera.lookAt(_v1);

    this.keyLight.position.set(px + 14, 26, pz + 16);
    this.keyLight.target.position.set(px, 0, pz);
  }

  private updateDebris(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < this.MAX_DEBRIS; i++) {
      const s = this.debrisPool[i];
      if (!s.active) continue;
      anyUpdated = true;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        _scale.set(0, 0, 0);
        _mat4.makeScale(0, 0, 0);
        this.debrisMesh.setMatrixAt(i, _mat4);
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

    if (anyUpdated) {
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

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
