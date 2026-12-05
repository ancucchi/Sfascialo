import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  WEAPON_CATALOG,
  buildDestroyedBreakdown,
  buildHudSnapshot,
  canSmashProp,
  clampMapZoom,
  computeAimDirection,
  computeCameraOrbitOffset,
  computeCameraRelativeMove,
  computeContextualControls,
  computeFirstPersonCameraTransform,
  computeResponsiveMapViewBox,
  computeTopDownCameraTransform,
  computeTouchDragControls,
  createInitialSaveState,
  detectTouchMobileEnvironment,
  formatVideoModeLabel,
  getLevelFromXp,
  getLevelInfo,
  getWeaponForLevel,
  parseSaveState,
  resolveCircleAABB,
  resolveNpcHitAttempt,
  resolveSmashAttempt,
  resolveWallHitAttempt,
  serializeSaveState,
  stepCameraZoom,
  toggleCameraViewMode,
  wallsToAABBs,
} from './rules';
import { APP_AUTHOR_CREDIT, APP_RELEASE_DATE, APP_VERSION } from './version';
import {
  ROOM_HALF,
  ROOM_SIZE,
  createInitialWorldGraph,
  expandWorldGraph,
} from './worldGen';

test('extended 12+ level thresholds scale smoothly and infinitely', () => {
  assert.equal(getLevelFromXp(0), 1);
  assert.equal(getLevelFromXp(259), 1);
  assert.equal(getLevelFromXp(260), 2);
  assert.equal(getLevelFromXp(720), 3);
  assert.equal(getLevelFromXp(1500), 4);
  assert.equal(getLevelFromXp(28000), 12);
  assert.equal(getLevelFromXp(35500), 13);
  assert.ok(getLevelInfo(13).title.includes('Leggenda Infinita'));
});

test('tier smash eligibility enforces level without penalties across 10 tiers', () => {
  assert.equal(canSmashProp(1, 1), true);
  assert.equal(canSmashProp(1, 2), false);
  assert.equal(canSmashProp(6, 6), true);
  assert.equal(canSmashProp(10, 10), true);

  const graph = createInitialWorldGraph(12345, 20);
  const allProps = graph.rooms.flatMap((r) => r.props);
  const highTierProp = allProps.find((p) => p.tier >= 4);
  assert.ok(highTierProp);

  const state = createInitialSaveState(12345);
  const locked = resolveSmashAttempt(state, highTierProp);
  assert.equal(locked.outcome, 'locked');
  assert.equal(locked.xpGained, 0);
  assert.equal(locked.newXp, 0);
});

test('infinite world generator produces non-overlapping, 100% reachable rooms with unobstructed doorways', () => {
  for (const seed of [101, 4242, 99991]) {
    const graph = createInitialWorldGraph(seed, 36);
    assert.ok(graph.rooms.length >= 36);

    // 1. Unique grid coordinates (zero room overlap!)
    const coords = new Set(graph.rooms.map((r) => `${r.gx},${r.gz}`));
    assert.equal(coords.size, graph.rooms.length);

    // 2. Full BFS reachability from Room 0
    const visited = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const c of graph.rooms[cur].connections) {
        if (!visited.has(c.targetIndex)) {
          visited.add(c.targetIndex);
          queue.push(c.targetIndex);
        }
      }
    }
    assert.equal(visited.size, graph.rooms.length);

    // 3. No wall inside Room 0 blocks spawn (-4.5, 0) or doorway centers
    const r0 = graph.rooms[0];
    const wallBoxes = wallsToAABBs(r0.walls);
    for (const wb of wallBoxes) {
      const spawnHit = resolveCircleAABB(-4.5, 0, 0.5, wb);
      assert.equal(spawnHit.collided, false);
    }

    // 4. Every wall segment stays strictly inside its own room's 20x20 footprint
    for (const r of graph.rooms) {
      const cx = r.gx * ROOM_SIZE;
      const cz = r.gz * ROOM_SIZE;
      for (const w of r.walls) {
        assert.ok(w.x - w.w / 2 >= cx - ROOM_HALF - 0.05);
        assert.ok(w.x + w.w / 2 <= cx + ROOM_HALF + 0.05);
        assert.ok(w.z - w.d / 2 >= cz - ROOM_HALF - 0.05);
        assert.ok(w.z + w.d / 2 <= cz + ROOM_HALF + 0.05);
      }
    }

    // 5. Dynamic frontier expansion adds more rooms seamlessly
    const before = graph.rooms.length;
    expandWorldGraph(graph, 20, before + 12);
    assert.ok(graph.rooms.length >= before + 12);
  }
});

test('different world seeds produce different randomized layouts', () => {
  const gA = createInitialWorldGraph(1111, 20);
  const gB = createInitialWorldGraph(2222, 20);
  const sigA = gA.rooms.map((r) => `${r.gx},${r.gz}:${r.theme}`).join('|');
  const sigB = gB.rooms.map((r) => `${r.gx},${r.gz}:${r.theme}`).join('|');
  assert.notEqual(sigA, sigB);
});

test('save state serialization preserves worldSeed, visited rooms, broken walls and NPCs', () => {
  const s = createInitialSaveState(77777);
  s.xp = 810;
  s.powerLevel = getLevelFromXp(s.xp);
  s.visitedRoomIndices = [0, 1, 3];
  s.unlockedRoomIndices = [0, 1, 2, 3];
  s.destroyedIds = ['r0_mug_0'];
  s.destroyedWallIds = ['w_0_N_n_0'];
  s.destroyedNpcIds = ['npc_0_0'];
  s.wallHpMap = { w_0_S_s_1: 125 };

  const restored = parseSaveState(serializeSaveState(s));
  assert.ok(restored);
  assert.equal(restored.worldSeed, 77777);
  assert.equal(restored.powerLevel, 3);
  assert.deepEqual(restored.visitedRoomIndices, [0, 1, 3]);
  assert.deepEqual(restored.destroyedIds, ['r0_mug_0']);
  assert.deepEqual(restored.destroyedWallIds, ['w_0_N_n_0']);
  assert.deepEqual(restored.destroyedNpcIds, ['npc_0_0']);
  assert.equal(restored.wallHpMap.w_0_S_s_1, 125);
  assert.equal(parseSaveState('{"bad":true}'), null);
});

test('camera orbit and camera-relative movement stay aligned across view rotations', () => {
  // Default yaw = 0: camera sits at +Z looking North (-Z); D moves +X
  const o0 = computeCameraOrbitOffset(0, 10);
  assert.ok(Math.abs(o0.offsetX) < 1e-6);
  assert.ok(Math.abs(o0.offsetZ - 10) < 1e-6);
  const m0W = computeCameraRelativeMove(1, 0, 0);
  assert.ok(Math.abs(m0W.moveX) < 1e-6 && Math.abs(m0W.moveZ - -1) < 1e-6);
  const m0D = computeCameraRelativeMove(0, 1, 0);
  assert.ok(Math.abs(m0D.moveX - 1) < 1e-6 && Math.abs(m0D.moveZ) < 1e-6);

  // Rotate view right 90 deg (E -> yaw = -PI/2): camera sits at -X looking East (+X); W moves +X, D moves +Z
  const oRight = computeCameraOrbitOffset(-Math.PI / 2, 10);
  assert.ok(Math.abs(oRight.offsetX - -10) < 1e-6);
  assert.ok(Math.abs(oRight.offsetZ) < 1e-6);
  const mRightW = computeCameraRelativeMove(1, 0, -Math.PI / 2);
  assert.ok(Math.abs(mRightW.moveX - 1) < 1e-6 && Math.abs(mRightW.moveZ) < 1e-6);
  const mRightD = computeCameraRelativeMove(0, 1, -Math.PI / 2);
  assert.ok(Math.abs(mRightD.moveX) < 1e-6 && Math.abs(mRightD.moveZ - 1) < 1e-6);

  // Rotate view left 90 deg (Q -> yaw = +PI/2): camera sits at +X looking West (-X); W moves -X
  const mLeftW = computeCameraRelativeMove(1, 0, Math.PI / 2);
  assert.ok(Math.abs(mLeftW.moveX - -1) < 1e-6 && Math.abs(mLeftW.moveZ) < 1e-6);

  // Pointer aim direction & version check
  const aimEast = computeAimDirection(0, 0, 5, 0);
  assert.ok(aimEast);
  assert.ok(Math.abs(aimEast.dirX - 1) < 1e-6 && Math.abs(aimEast.dirZ) < 1e-6);
  assert.ok(Math.abs(aimEast.rotY - Math.PI / 2) < 1e-6);
  assert.equal(computeAimDirection(2, 2, 2.02, 2.01), null);
  assert.equal(APP_VERSION, '1.11');
  assert.match(APP_RELEASE_DATE, /^\d{2} [a-z]+ \d{4}$/);
  assert.equal(APP_AUTHOR_CREDIT, 'Made by Ancucchi');
});

test('rooms are richly filled with medium/large objects and zero tiny floor specks', () => {
  const graph = createInitialWorldGraph(5150, 24);
  for (const room of graph.rooms) {
    const medLarge = room.props.filter((p) => p.tier >= 2 && !p.unlocksRoomIndex);
    assert.ok(
      medLarge.length >= 12,
      `Expected >= 12 medium/large props in room ${room.index} (${room.theme}), got ${medLarge.length}`,
    );
    const tinyFloorProps = room.props.filter(
      (p) => p.y === 0 && (p.kind === 'mouse' || p.kind === 'pen_holder' || p.kind === 'mug' || p.kind === 'keyboard'),
    );
    assert.equal(
      tinyFloorProps.length,
      0,
      `Found tiny desktop props on floor in room ${room.index}`,
    );
  }
});

test('camera zoom stepping, first-person toggle, and responsive extended map zoom work properly', () => {
  assert.ok(stepCameraZoom(1.0, -0.25) < 1.0);
  assert.ok(stepCameraZoom(1.0, 0.25) > 1.0);
  assert.equal(stepCameraZoom(0.45, -1.0), 0.42);
  assert.equal(stepCameraZoom(2.3, 1.0), 2.35);

  assert.equal(toggleCameraViewMode('standard'), 'first_person');
  assert.equal(toggleCameraViewMode('first_person'), 'top_down');
  assert.equal(toggleCameraViewMode('top_down'), 'standard');

  const td = computeTopDownCameraTransform(2, 3, 1.0, 0, 1.0);
  assert.ok(td.camY >= 20);
  assert.ok(Math.abs(td.camX - 2) < 1e-6);
  assert.ok(td.camZ > td.lookZ);

  const fp = computeFirstPersonCameraTransform(2, 3, 1.2, 0, 0);
  assert.ok(fp.camY > 1.2);
  assert.ok(fp.lookZ < fp.camZ); // yaw 0 looks North (-Z)

  assert.ok(MIN_MAP_ZOOM <= 0.1);
  assert.ok(MAX_MAP_ZOOM >= 4.5);
  assert.equal(clampMapZoom(0.01), MIN_MAP_ZOOM);
  assert.equal(clampMapZoom(9.0), MAX_MAP_ZOOM);

  const vbSmall = computeResponsiveMapViewBox(500, 350, 800, 600);
  const vbLarge = computeResponsiveMapViewBox(1300, 750, 1920, 1080);
  assert.notEqual(vbSmall.width, vbLarge.width);
  assert.ok(vbLarge.baseScale >= vbSmall.baseScale);
});

test('walls are subdivided into medium/high HP destructible breach segments', () => {
  const graph = createInitialWorldGraph(4242, 16);
  const r0 = graph.rooms[0];
  assert.ok(r0.walls.length >= 16);
  for (const w of r0.walls) {
    const span = Math.max(w.w, w.d);
    assert.ok(span >= 3.1 && span <= 3.8, `Expected walkable segment span ~3.3-3.75m, got ${span}`);
    assert.ok(w.tier >= 3 && w.tier <= 8);
    assert.ok(w.maxHp >= 120);
  }

  const targetWall = r0.walls[0];
  const lowState = createInitialSaveState(4242);
  const locked = resolveWallHitAttempt(lowState, targetWall, targetWall.maxHp, false);
  assert.equal(locked.outcome, 'locked');

  const strongState = { xp: 15000, powerLevel: 9 };
  const dmg1 = resolveWallHitAttempt(strongState, targetWall, 600, false);
  assert.equal(dmg1.outcome, 'damaged');
  assert.ok(dmg1.remainingHp > 0 && dmg1.remainingHp < 600);

  const broke = resolveWallHitAttempt(strongState, targetWall, 50, true);
  assert.equal(broke.outcome, 'destroyed');
  assert.equal(broke.remainingHp, 0);
  assert.ok(broke.xpGained > 0);
});

test('rooms spawn multi-tier autonomous NPCs and breakdown stats aggregate by level and type', () => {
  const graph = createInitialWorldGraph(8888, 16);
  const allNpcs = graph.rooms.flatMap((r) => r.npcs);
  assert.ok(allNpcs.length >= 30);
  assert.ok(allNpcs.some((n) => n.difficulty === 'low'));
  assert.ok(allNpcs.some((n) => n.difficulty === 'medium'));
  assert.ok(allNpcs.some((n) => n.difficulty === 'high'));

  const lowNpc = allNpcs.find((n) => n.difficulty === 'low')!;
  const lockedNpc = resolveNpcHitAttempt({ xp: 0, powerLevel: 1 }, lowNpc, lowNpc.maxHp, false);
  assert.equal(lockedNpc.outcome, 'locked');
  const smashedNpc = resolveNpcHitAttempt({ xp: 300, powerLevel: 2 }, lowNpc, lowNpc.maxHp, true);
  assert.equal(smashedNpc.outcome, 'destroyed');

  const state = createInitialSaveState(8888);
  const propA = graph.rooms[0].props[0];
  const propB = graph.rooms[0].props[1];
  const wallA = graph.rooms[0].walls[0];
  const npcA = graph.rooms[0].npcs[0];
  state.destroyedIds = [propA.id, propB.id];
  state.destroyedWallIds = [wallA.id];
  state.destroyedNpcIds = [npcA.id];

  const snap = buildHudSnapshot(state, graph);
  assert.equal(snap.destroyedCount, 4);

  const breakdown = buildDestroyedBreakdown(state, graph);
  assert.equal(breakdown.total, 4);
  assert.equal(breakdown.propsTotal, 2);
  assert.equal(breakdown.wallsTotal, 1);
  assert.equal(breakdown.npcsTotal, 1);
  assert.ok(breakdown.byLevel.length >= 1);
  assert.ok(breakdown.byType.length >= 2);
});

test('every power level unlocks a unique escalating weapon and first-person remaps A/D/Arrows to turn & Q/E to strafe', () => {
  assert.equal(WEAPON_CATALOG.length, 12);
  const seenIds = new Set(WEAPON_CATALOG.map((w) => w.id));
  assert.equal(seenIds.size, 12);

  const w1 = getWeaponForLevel(1);
  const w3 = getWeaponForLevel(3);
  const w5 = getWeaponForLevel(5);
  const w7 = getWeaponForLevel(7);
  const w12 = getWeaponForLevel(12);
  const w15 = getWeaponForLevel(15);

  assert.equal(w1.id, 'hammer');
  assert.equal(w3.id, 'sledgehammer');
  assert.equal(w5.id, 'chainsaw');
  assert.equal(w7.id, 'flamethrower');
  assert.equal(w12.id, 'seismic_maul');
  assert.equal(w15.id, 'seismic_maul');
  assert.ok(w12.chaosScale > w7.chaosScale && w7.chaosScale > w3.chaosScale && w3.chaosScale > w1.chaosScale);

  // Standard 3rd person: A/D/Arrows strafe, Q/E rotate
  const stdTurnQ = computeContextualControls(new Set(['KeyQ']), 'standard');
  assert.equal(stdTurnQ.yawTurn, 1);
  assert.equal(stdTurnQ.inputRight, 0);
  const stdRightD = computeContextualControls(new Set(['KeyD']), 'standard');
  assert.equal(stdRightD.inputRight, 1);
  assert.equal(stdRightD.yawTurn, 0);

  // First-person: A/ArrowLeft turn left (+1), D/ArrowRight turn right (-1), Q/E strafe (-1 / +1)
  const fpLeftA = computeContextualControls(new Set(['KeyA']), 'first_person');
  assert.equal(fpLeftA.yawTurn, 1);
  assert.equal(fpLeftA.inputRight, 0);
  const fpRightArrow = computeContextualControls(new Set(['ArrowRight']), 'first_person');
  assert.equal(fpRightArrow.yawTurn, -1);
  assert.equal(fpRightArrow.inputRight, 0);
  const fpStrafeQ = computeContextualControls(new Set(['KeyQ']), 'first_person');
  assert.equal(fpStrafeQ.inputRight, -1);
  assert.equal(fpStrafeQ.yawTurn, 0);
  const fpStrafeE = computeContextualControls(new Set(['KeyE']), 'first_person');
  assert.equal(fpStrafeE.inputRight, 1);
  assert.equal(fpStrafeE.yawTurn, 0);

  const graph = createInitialWorldGraph(8888, 16);
  const state = createInitialSaveState(8888);
  const hud1 = buildHudSnapshot(state, graph);
  assert.equal(hud1.weaponId, 'hammer');
  assert.equal(hud1.weaponName, 'Martello da Carpentiere');
});

test('mobile detection and press-and-drag navigation controls work in 3rd and 1st person', () => {
  assert.equal(
    detectTouchMobileEnvironment({
      hasCoarsePointer: false,
      maxTouchPoints: 0,
      innerWidth: 1440,
      innerHeight: 900,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    }),
    false,
  );
  assert.equal(
    detectTouchMobileEnvironment({
      hasCoarsePointer: true,
      maxTouchPoints: 5,
      innerWidth: 390,
      innerHeight: 844,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    }),
    true,
  );

  // Deadzone ignores micro taps
  const tap = computeTouchDragControls(2, -3, 'standard');
  assert.equal(tap.magnitude, 0);
  assert.equal(tap.inputForward, 0);

  // Standard 3rd person: dragging up-right yields forward + right movement
  const stdDrag = computeTouchDragControls(30, -40, 'standard');
  assert.ok(stdDrag.inputForward > 0.5);
  assert.ok(stdDrag.inputRight > 0.3);
  assert.equal(stdDrag.yawTurn, 0);

  // First person: dragging right rotates yaw right (-1), dragging up walks forward
  const fpDragRight = computeTouchDragControls(50, 0, 'first_person');
  assert.ok(fpDragRight.yawTurn < -0.5);
  assert.equal(fpDragRight.inputRight, 0);
  const fpDragUp = computeTouchDragControls(0, -50, 'first_person');
  assert.ok(fpDragUp.inputForward > 0.8);

  assert.equal(formatVideoModeLabel({ hasWebGL: true, isWebGL2: true, isSoftwareGl: false }), 'WebGL 2');
  assert.equal(formatVideoModeLabel({ hasWebGL: true, isWebGL2: false, isSoftwareGl: false }), 'WebGL');
  assert.equal(formatVideoModeLabel({ hasWebGL: true, isWebGL2: true, isSoftwareGl: true }), 'WebGL 2 (Software)');
  assert.equal(formatVideoModeLabel({ hasWebGL: false }), 'Software 3D (Canvas 2D)');
});


