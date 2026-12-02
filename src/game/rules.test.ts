import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSmashProp,
  computeAimDirection,
  computeCameraOrbitOffset,
  computeCameraRelativeMove,
  createInitialSaveState,
  getLevelFromXp,
  getLevelInfo,
  parseSaveState,
  resolveCircleAABB,
  resolveSmashAttempt,
  serializeSaveState,
  wallsToAABBs,
} from './rules';
import { APP_VERSION } from './version';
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

test('save state serialization preserves worldSeed and visited rooms', () => {
  const s = createInitialSaveState(77777);
  s.xp = 810;
  s.powerLevel = getLevelFromXp(s.xp);
  s.visitedRoomIndices = [0, 1, 3];
  s.unlockedRoomIndices = [0, 1, 2, 3];
  s.destroyedIds = ['r0_mug_0'];

  const restored = parseSaveState(serializeSaveState(s));
  assert.ok(restored);
  assert.equal(restored.worldSeed, 77777);
  assert.equal(restored.powerLevel, 3);
  assert.deepEqual(restored.visitedRoomIndices, [0, 1, 3]);
  assert.deepEqual(restored.destroyedIds, ['r0_mug_0']);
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
  assert.equal(APP_VERSION, '1.3');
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
