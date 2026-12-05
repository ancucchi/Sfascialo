import * as THREE from 'three';
import type { RoomCell } from '../game/types';
import { ROOM_SIZE } from '../game/worldGen';

export interface SoftwareSceneFrame {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  rooms: ReadonlyArray<{
    cell: RoomCell;
    rootGroup: THREE.Group;
  }>;
  extraRoots: ReadonlyArray<THREE.Object3D>;
  fpWeaponRoot: THREE.Object3D;
  playerShadow?: { x: number; z: number; scale: number } | null;
  debris: ReadonlyArray<{ px: number; py: number; pz: number; scale: number; colorHex: string; alpha: number }>;
  shockwaves: ReadonlyArray<{ x: number; z: number; radius: number; color: string; alpha: number }>;
  flashPops: ReadonlyArray<{ x: number; y: number; z: number; scale: number; color: string; alpha: number }>;
  scorches: ReadonlyArray<{ x: number; z: number; scale: number; alpha: number; color: string }>;
}

interface CachedGeometryTris {
  center: THREE.Vector3;
  radius: number;
  // Packed 12 floats per tri: x0,y0,z0, x1,y1,z1, x2,y2,z2, nx,ny,nz
  tris: Float32Array;
  triCount: number;
}

interface CamTri {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  fill: string;
  alpha: number;
}

interface CamPt {
  cx: number;
  cy: number;
  cz: number;
}

const Z_NEAR = 0.2;
const SUN_X = 0.42;
const SUN_Y = 0.84;
const SUN_Z = 0.34;
const MAX_TRI_EDGE = 2.1;

const geoCache = new WeakMap<THREE.BufferGeometry, CachedGeometryTris>();
const _matWorld = new THREE.Matrix4();
const _vCenter = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();
const _tmpColor = new THREE.Color();

function pushSubdividedTri(
  out: number[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  nx: number,
  ny: number,
  nz: number,
  depth: number,
): void {
  if (depth < 2) {
    const d01 = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const d12 = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const d20 = Math.hypot(x0 - x2, y0 - y2, z0 - z2);
    if (d01 > MAX_TRI_EDGE || d12 > MAX_TRI_EDGE || d20 > MAX_TRI_EDGE) {
      const m01x = (x0 + x1) * 0.5;
      const m01y = (y0 + y1) * 0.5;
      const m01z = (z0 + z1) * 0.5;
      const m12x = (x1 + x2) * 0.5;
      const m12y = (y1 + y2) * 0.5;
      const m12z = (z1 + z2) * 0.5;
      const m20x = (x2 + x0) * 0.5;
      const m20y = (y2 + y0) * 0.5;
      const m20z = (z2 + z0) * 0.5;
      pushSubdividedTri(out, x0, y0, z0, m01x, m01y, m01z, m20x, m20y, m20z, nx, ny, nz, depth + 1);
      pushSubdividedTri(out, m01x, m01y, m01z, x1, y1, z1, m12x, m12y, m12z, nx, ny, nz, depth + 1);
      pushSubdividedTri(out, m20x, m20y, m20z, m12x, m12y, m12z, x2, y2, z2, nx, ny, nz, depth + 1);
      pushSubdividedTri(out, m01x, m01y, m01z, m12x, m12y, m12z, m20x, m20y, m20z, nx, ny, nz, depth + 1);
      return;
    }
  }
  out.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, nx, ny, nz);
}

function getCachedGeometryTris(geo: THREE.BufferGeometry): CachedGeometryTris {
  const existing = geoCache.get(geo);
  if (existing) return existing;

  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const bs = geo.boundingSphere;
  const center = bs ? bs.center.clone() : new THREE.Vector3();
  const radius = bs ? bs.radius : 1;

  const posAttr = geo.attributes.position;
  if (!posAttr) {
    const empty: CachedGeometryTris = { center, radius, tris: new Float32Array(0), triCount: 0 };
    geoCache.set(geo, empty);
    return empty;
  }

  const idxAttr = geo.index;
  const rawCount = idxAttr ? idxAttr.count : posAttr.count;
  const maxTris = Math.floor(rawCount / 3);
  const dynamicOut: number[] = [];

  for (let t = 0; t < maxTris; t++) {
    const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
    const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

    const x0 = posAttr.getX(i0);
    const y0 = posAttr.getY(i0);
    const z0 = posAttr.getZ(i0);
    const x1 = posAttr.getX(i1);
    const y1 = posAttr.getY(i1);
    const z1 = posAttr.getZ(i1);
    const x2 = posAttr.getX(i2);
    const y2 = posAttr.getY(i2);
    const z2 = posAttr.getZ(i2);

    const ax = x1 - x0;
    const ay = y1 - y0;
    const az = z1 - z0;
    const bx = x2 - x0;
    const by = y2 - y0;
    const bz = z2 - z0;

    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen < 1e-7) continue;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    pushSubdividedTri(dynamicOut, x0, y0, z0, x1, y1, z1, x2, y2, z2, nx, ny, nz, 0);
  }

  const packed = new Float32Array(dynamicOut);
  const result: CachedGeometryTris = {
    center,
    radius,
    tris: packed,
    triCount: Math.floor(packed.length / 12),
  };
  geoCache.set(geo, result);
  return result;
}

class SceneProjector {
  private readonly vm: number[];
  readonly halfW: number;
  readonly halfH: number;
  readonly focal: number;
  readonly tanHalfFovX: number;
  readonly camX: number;
  readonly camY: number;
  readonly camZ: number;

  constructor(camera: THREE.PerspectiveCamera, width: number, height: number) {
    this.vm = camera.matrixWorldInverse.elements;
    this.halfW = width * 0.5;
    this.halfH = height * 0.5;
    const tanHalfY = Math.tan((camera.fov * Math.PI) / 360);
    this.focal = this.halfH / Math.max(0.05, tanHalfY);
    this.tanHalfFovX = tanHalfY * (width / Math.max(1, height));
    this.camX = camera.position.x;
    this.camY = camera.position.y;
    this.camZ = camera.position.z;
  }

  worldToCam(wx: number, wy: number, wz: number): CamPt {
    const m = this.vm;
    return {
      cx: m[0] * wx + m[4] * wy + m[8] * wz + m[12],
      cy: m[1] * wx + m[5] * wy + m[9] * wz + m[13],
      cz: m[2] * wx + m[6] * wy + m[10] * wz + m[14],
    };
  }

  projectPolygon(worldPts: ReadonlyArray<readonly [number, number, number]>): { x: number; y: number }[] | null {
    const camPts: CamPt[] = [];
    let anyFront = false;
    for (let i = 0; i < worldPts.length; i++) {
      const wp = worldPts[i];
      const cp = this.worldToCam(wp[0], wp[1], wp[2]);
      if (-cp.cz >= Z_NEAR) anyFront = true;
      camPts.push(cp);
    }
    if (!anyFront) return null;

    const clipped = clipCamPolyNear(camPts);
    if (!clipped) return null;
    return clipped.map((p) => ({
      x: this.halfW + (p.cx * this.focal) / -p.cz,
      y: this.halfH - (p.cy * this.focal) / -p.cz,
    }));
  }

  getHorizonY(camera: THREE.PerspectiveCamera): number {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const hLen = Math.hypot(dir.x, dir.z) || 1;
    const p = this.worldToCam(
      this.camX + (dir.x / hLen) * 500,
      this.camY,
      this.camZ + (dir.z / hLen) * 500,
    );
    const depth = Math.max(Z_NEAR, -p.cz);
    return this.halfH - (p.cy * this.focal) / depth;
  }
}

function clipCamPolyNear(camPts: CamPt[]): CamPt[] | null {
  const maxCz = -Z_NEAR;
  const clipped: CamPt[] = [];
  const len = camPts.length;
  for (let i = 0; i < len; i++) {
    const curr = camPts[i];
    const prev = camPts[(i + len - 1) % len];
    const currIn = curr.cz <= maxCz;
    const prevIn = prev.cz <= maxCz;
    if (currIn !== prevIn) {
      const denom = curr.cz - prev.cz || 1e-6;
      const t = (maxCz - prev.cz) / denom;
      clipped.push({
        cx: prev.cx + (curr.cx - prev.cx) * t,
        cy: prev.cy + (curr.cy - prev.cy) * t,
        cz: maxCz,
      });
    }
    if (currIn) clipped.push(curr);
  }
  return clipped.length >= 3 ? clipped : null;
}

function fillScreenPoly(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[] | null,
  fill: string,
  stroke?: string,
  lineWidth = 1,
): void {
  if (!pts || pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function emitMeshTriangles(
  mesh: THREE.Mesh,
  proj: SceneProjector,
  viewMatrix: THREE.Matrix4,
  out: CamTri[],
  maxDist: number,
  ignoreDepthCull = false,
): void {
  if (!mesh.visible) return;
  const geo = mesh.geometry;
  if (!geo) return;

  const matRaw = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!matRaw) return;
  const matAny = matRaw as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
  const alpha = matAny.transparent ? (matAny.opacity ?? 1) : 1;
  if (alpha <= 0.02) return;

  const cached = getCachedGeometryTris(geo);
  if (cached.triCount === 0) return;

  // Compute modelViewMatrix = viewMatrix * mesh.matrixWorld directly (fast & exact even for camera children!)
  _matWorld.multiplyMatrices(viewMatrix, mesh.matrixWorld);
  const mv = _matWorld.elements;
  const mw = mesh.matrixWorld.elements;

  // Scale bound check for frustum culling
  const sx = Math.hypot(mw[0], mw[1], mw[2]);
  const sy = Math.hypot(mw[4], mw[5], mw[6]);
  const sz = Math.hypot(mw[8], mw[9], mw[10]);
  const maxScale = Math.max(sx, sy, sz);
  const worldR = cached.radius * maxScale;

  _vCenter.copy(cached.center).applyMatrix4(_matWorld);
  const centerDepth = -_vCenter.z;
  if (!ignoreDepthCull) {
    if (centerDepth + worldR < Z_NEAR) return;
    if (centerDepth - worldR > maxDist) return;
    // Horizontal & vertical frustum quick reject
    const checkD = Math.max(1, centerDepth + worldR);
    if (Math.abs(_vCenter.x) - worldR > checkD * proj.tanHalfFovX * 1.15) return;
  }

  // Extract material base color (linear working space -> sRGB to match WebGL output)
  const col = matAny.color;
  let baseR = 220;
  let baseG = 220;
  let baseB = 220;
  if (col) {
    _tmpColor.copy(col).convertLinearToSRGB();
    baseR = Math.round(_tmpColor.r * 255);
    baseG = Math.round(_tmpColor.g * 255);
    baseB = Math.round(_tmpColor.b * 255);
  }

  let emR = 0;
  let emG = 0;
  let emB = 0;
  if (matAny.emissive && matAny.emissiveIntensity) {
    _tmpColor.copy(matAny.emissive).convertLinearToSRGB();
    emR = Math.round(_tmpColor.r * matAny.emissiveIntensity * 255);
    emG = Math.round(_tmpColor.g * matAny.emissiveIntensity * 255);
    emB = Math.round(_tmpColor.b * matAny.emissiveIntensity * 255);
  }

  const isBasic = Boolean((matAny as THREE.MeshBasicMaterial).isMeshBasicMaterial);
  const doubleSided = matAny.side === THREE.DoubleSide;

  _normalMat.getNormalMatrix(mesh.matrixWorld);
  const nm = _normalMat.elements;

  const tris = cached.tris;
  const nTris = cached.triCount;
  const focal = proj.focal;
  const halfW = proj.halfW;
  const halfH = proj.halfH;

  for (let i = 0; i < nTris; i++) {
    const b = i * 12;

    // Transform 3 vertices straight into Camera View Space via modelViewMatrix!
    const lx0 = tris[b], ly0 = tris[b + 1], lz0 = tris[b + 2];
    const cx0 = mv[0] * lx0 + mv[4] * ly0 + mv[8] * lz0 + mv[12];
    const cy0 = mv[1] * lx0 + mv[5] * ly0 + mv[9] * lz0 + mv[13];
    const cz0 = mv[2] * lx0 + mv[6] * ly0 + mv[10] * lz0 + mv[14];

    const lx1 = tris[b + 3], ly1 = tris[b + 4], lz1 = tris[b + 5];
    const cx1 = mv[0] * lx1 + mv[4] * ly1 + mv[8] * lz1 + mv[12];
    const cy1 = mv[1] * lx1 + mv[5] * ly1 + mv[9] * lz1 + mv[13];
    const cz1 = mv[2] * lx1 + mv[6] * ly1 + mv[10] * lz1 + mv[14];

    const lx2 = tris[b + 6], ly2 = tris[b + 7], lz2 = tris[b + 8];
    const cx2 = mv[0] * lx2 + mv[4] * ly2 + mv[8] * lz2 + mv[12];
    const cy2 = mv[1] * lx2 + mv[5] * ly2 + mv[9] * lz2 + mv[13];
    const cz2 = mv[2] * lx2 + mv[6] * ly2 + mv[10] * lz2 + mv[14];

    // Trivial reject if all vertices behind near plane
    if (cz0 > -Z_NEAR && cz1 > -Z_NEAR && cz2 > -Z_NEAR) continue;

    // Backface culling in camera space: view vector from cam (0,0,0) to p0 dot camNormal >= 0 => facing away!
    if (!doubleSided) {
      const e1x = cx1 - cx0, e1y = cy1 - cy0, e1z = cz1 - cz0;
      const e2x = cx2 - cx0, e2y = cy2 - cy0, e2z = cz2 - cz0;
      const cnx = e1y * e2z - e1z * e2y;
      const cny = e1z * e2x - e1x * e2z;
      const cnz = e1x * e2y - e1y * e2x;
      if (cx0 * cnx + cy0 * cny + cz0 * cnz >= 0) continue;
    }

    // World normal for lighting
    let shade = 1.0;
    if (!isBasic) {
      const lnx = tris[b + 9], lny = tris[b + 10], lnz = tris[b + 11];
      let wnx = nm[0] * lnx + nm[3] * lny + nm[6] * lnz;
      let wny = nm[1] * lnx + nm[4] * lny + nm[7] * lnz;
      let wnz = nm[2] * lnx + nm[5] * lny + nm[8] * lnz;
      const nl = Math.hypot(wnx, wny, wnz) || 1;
      wnx /= nl;
      wny /= nl;
      wnz /= nl;
      const ndotl = Math.max(0, wnx * SUN_X + wny * SUN_Y + wnz * SUN_Z);
      const hemi = 0.6 + 0.14 * wny;
      shade = Math.max(0.48, Math.min(1.16, hemi + ndotl * 0.42));
    }

    const r = Math.max(0, Math.min(255, Math.round(baseR * shade + emR)));
    const g = Math.max(0, Math.min(255, Math.round(baseG * shade + emG)));
    const bl = Math.max(0, Math.min(255, Math.round(baseB * shade + emB)));
    const fill = `rgb(${r},${g},${bl})`;

    // Clip against near plane only if straddling
    if (cz0 <= -Z_NEAR && cz1 <= -Z_NEAR && cz2 <= -Z_NEAR) {
      const d0 = -cz0, d1 = -cz1, d2 = -cz2;
      const inv0 = focal / d0, inv1 = focal / d1, inv2 = focal / d2;
      out.push({
        x0: halfW + cx0 * inv0,
        y0: halfH - cy0 * inv0,
        x1: halfW + cx1 * inv1,
        y1: halfH - cy1 * inv1,
        x2: halfW + cx2 * inv2,
        y2: halfH - cy2 * inv2,
        depth: (d0 + d1 + d2) / 3,
        fill,
        alpha,
      });
    } else {
      const clipped = clipCamPolyNear([
        { cx: cx0, cy: cy0, cz: cz0 },
        { cx: cx1, cy: cy1, cz: cz1 },
        { cx: cx2, cy: cy2, cz: cz2 },
      ]);
      if (!clipped) continue;
      // Fan triangulate clipped polygon (3 or 4 verts)
      const pA = clipped[0];
      const invA = focal / -pA.cz;
      const sxA = halfW + pA.cx * invA;
      const syA = halfH - pA.cy * invA;
      for (let k = 1; k < clipped.length - 1; k++) {
        const pB = clipped[k];
        const pC = clipped[k + 1];
        const invB = focal / -pB.cz;
        const invC = focal / -pC.cz;
        out.push({
          x0: sxA,
          y0: syA,
          x1: halfW + pB.cx * invB,
          y1: halfH - pB.cy * invB,
          x2: halfW + pC.cx * invC,
          y2: halfH - pC.cy * invC,
          depth: (-pA.cz + -pB.cz + -pC.cz) / 3,
          fill,
          alpha,
        });
      }
    }
  }
}

function collectObjectMeshes(
  obj: THREE.Object3D,
  proj: SceneProjector,
  viewMatrix: THREE.Matrix4,
  out: CamTri[],
  maxDist: number,
  ignoreDepthCull = false,
): void {
  if (!obj.visible) return;
  if ((obj as THREE.Mesh).isMesh) {
    emitMeshTriangles(obj as THREE.Mesh, proj, viewMatrix, out, maxDist, ignoreDepthCull);
  }
  const kids = obj.children;
  for (let i = 0; i < kids.length; i++) {
    collectObjectMeshes(kids[i], proj, viewMatrix, out, maxDist, ignoreDepthCull);
  }
}

function flushTris(ctx: CanvasRenderingContext2D, tris: CamTri[], width: number, height: number): void {
  tris.sort((a, b) => b.depth - a.depth);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.95;

  const maxW = width + 36;
  const maxH = height + 36;
  let prevAlpha = -1;
  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    // Quick screen-bounds & degenerate area reject
    if (
      (t.x0 < -36 && t.x1 < -36 && t.x2 < -36) ||
      (t.x0 > maxW && t.x1 > maxW && t.x2 > maxW) ||
      (t.y0 < -36 && t.y1 < -36 && t.y2 < -36) ||
      (t.y0 > maxH && t.y1 > maxH && t.y2 > maxH)
    ) {
      continue;
    }
    const area2 = Math.abs((t.x1 - t.x0) * (t.y2 - t.y0) - (t.x2 - t.x0) * (t.y1 - t.y0));
    if (area2 < 0.25) continue;

    if (t.alpha !== prevAlpha) {
      ctx.globalAlpha = t.alpha;
      prevAlpha = t.alpha;
    }
    ctx.beginPath();
    ctx.moveTo(t.x0, t.y0);
    ctx.lineTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);
    ctx.closePath();
    ctx.fillStyle = t.fill;
    ctx.fill();
    // Tiny fill-colored stroke eliminates anti-alias gaps between adjacent shared opaque triangles
    if (t.alpha >= 0.99) {
      ctx.strokeStyle = t.fill;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function renderSoftware3DFrame(frame: SoftwareSceneFrame): void {
  const { ctx, width, height, dpr, camera, scene } = frame;
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const proj = new SceneProjector(camera, width, height);
  const viewMat = camera.matrixWorldInverse;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Sky + Horizon Lawn
  const horizonY = Math.max(-height * 0.25, Math.min(height * 1.1, proj.getHorizonY(camera)));
  const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(40, horizonY));
  skyGrad.addColorStop(0, '#a8d8f6');
  skyGrad.addColorStop(1, '#daf0fd');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  if (horizonY < height) {
    ctx.fillStyle = '#7eb964';
    ctx.fillRect(0, Math.max(0, horizonY), width, height - Math.max(0, horizonY));
  }

  // 2. Project crisp room floors, plank/tile patterns & accent mats
  const halfR = ROOM_SIZE * 0.5;
  for (let rIdx = 0; rIdx < frame.rooms.length; rIdx++) {
    const { cell } = frame.rooms[rIdx];
    const cx = cell.gx * ROOM_SIZE;
    const cz = cell.gz * ROOM_SIZE;
    const dist = Math.hypot(cx - proj.camX, cz - proj.camZ);

    // 2x2 floor slabs
    for (let sx = 0; sx < 2; sx++) {
      for (let sz = 0; sz < 2; sz++) {
        const x0 = cx - halfR + sx * halfR;
        const x1 = x0 + halfR;
        const z0 = cz - halfR + sz * halfR;
        const z1 = z0 + halfR;
        const quad = proj.projectPolygon([
          [x0, 0, z0],
          [x1, 0, z0],
          [x1, 0, z1],
          [x0, 0, z1],
        ]);
        fillScreenPoly(ctx, quad, cell.floorColor);
      }
    }

    // Subtle floor texture cues (tiles / wood planks) on nearby rooms
    if (dist < 28) {
      ctx.save();
      ctx.strokeStyle = cell.floorGrainColor;
      ctx.globalAlpha = cell.floorPattern === 'tile' ? 0.28 : 0.2;
      ctx.lineWidth = 1;
      const step = cell.floorPattern === 'tile' ? 3.33 : 2.5;
      for (let k = -halfR + step; k < halfR; k += step) {
        const pA = proj.projectPolygon([
          [cx + k, 0.002, cz - halfR],
          [cx + k + 0.04, 0.002, cz - halfR],
          [cx + k + 0.04, 0.002, cz + halfR],
          [cx + k, 0.002, cz + halfR],
        ]);
        if (pA) fillScreenPoly(ctx, pA, cell.floorGrainColor);
        if (cell.floorPattern === 'tile') {
          const pB = proj.projectPolygon([
            [cx - halfR, 0.002, cz + k],
            [cx + halfR, 0.002, cz + k],
            [cx + halfR, 0.002, cz + k + 0.04],
            [cx - halfR, 0.002, cz + k + 0.04],
          ]);
          if (pB) fillScreenPoly(ctx, pB, cell.floorGrainColor);
        }
      }
      ctx.restore();
    }

    if (!cell.isOutdoor) {
      const rug = proj.projectPolygon([
        [cx - 2.8, 0.01, cz - 2.8],
        [cx + 2.8, 0.01, cz - 2.8],
        [cx + 2.8, 0.01, cz + 2.8],
        [cx - 2.8, 0.01, cz + 2.8],
      ]);
      if (rug) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        fillScreenPoly(ctx, rug, cell.accentColor);
        ctx.restore();
      }
    }
  }

  // 3. Soft contact shadow under player + floor scorches & shockwave rings
  if (frame.playerShadow) {
    const ps = frame.playerShadow;
    const pts: [number, number, number][] = [];
    const r = 0.56 * ps.scale;
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      pts.push([ps.x + Math.cos(a) * r, 0.018, ps.z + Math.sin(a) * r]);
    }
    const poly = proj.projectPolygon(pts);
    if (poly) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      fillScreenPoly(ctx, poly, '#1e293b');
      ctx.restore();
    }
  }

  for (let i = 0; i < frame.scorches.length; i++) {
    const sc = frame.scorches[i];
    const pts: [number, number, number][] = [];
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      pts.push([sc.x + Math.cos(a) * 0.55 * sc.scale, 0.02, sc.z + Math.sin(a) * 0.55 * sc.scale]);
    }
    const poly = proj.projectPolygon(pts);
    if (poly) {
      ctx.save();
      ctx.globalAlpha = sc.alpha;
      fillScreenPoly(ctx, poly, sc.color);
      ctx.restore();
    }
  }
  for (let i = 0; i < frame.shockwaves.length; i++) {
    const sw = frame.shockwaves[i];
    const pts: [number, number, number][] = [];
    for (let s = 0; s < 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      pts.push([sw.x + Math.cos(a) * sw.radius, 0.04, sw.z + Math.sin(a) * sw.radius]);
    }
    const poly = proj.projectPolygon(pts);
    if (poly) {
      ctx.save();
      ctx.globalAlpha = sw.alpha;
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let p = 1; p < poly.length; p++) ctx.lineTo(poly[p].x, poly[p].y);
      ctx.closePath();
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Traverse ACTUAL Three.js Room Groups (excluding floor planes at index 0/rug so props/walls/NPCs use real 3D models!)
  const sceneTris: CamTri[] = [];
  for (let rIdx = 0; rIdx < frame.rooms.length; rIdx++) {
    const { cell, rootGroup } = frame.rooms[rIdx];
    const rcx = cell.gx * ROOM_SIZE;
    const rcz = cell.gz * ROOM_SIZE;
    if (Math.hypot(rcx - proj.camX, rcz - proj.camZ) > 46) continue;

    // Skip rootGroup.children[0] (the big 20x20 floor PlaneGeometry) and indoor rug at index 1
    const startChild = cell.isOutdoor ? 1 : 2;
    for (let c = startChild; c < rootGroup.children.length; c++) {
      collectObjectMeshes(rootGroup.children[c], proj, viewMat, sceneTris, 38, false);
    }
  }

  // Extra scene roots: playerRig, playerShadow, smashRing, swingArc
  for (let i = 0; i < frame.extraRoots.length; i++) {
    collectObjectMeshes(frame.extraRoots[i], proj, viewMat, sceneTris, 38, false);
  }

  // Flying 3D debris cubes
  for (let i = 0; i < frame.debris.length; i++) {
    const d = frame.debris[i];
    const hs = 0.09 * d.scale;
    const cp = proj.worldToCam(d.px, d.py, d.pz);
    const depth = -cp.cz;
    if (depth < Z_NEAR || depth > 36) continue;
    const size = Math.max(2.5, (hs * 2 * proj.focal) / depth);
    const sx = proj.halfW + (cp.cx * proj.focal) / depth;
    const sy = proj.halfH - (cp.cy * proj.focal) / depth;
    sceneTris.push({
      x0: sx - size * 0.5,
      y0: sy - size * 0.5,
      x1: sx + size * 0.5,
      y1: sy - size * 0.5,
      x2: sx + size * 0.5,
      y2: sy + size * 0.5,
      depth,
      fill: d.colorHex,
      alpha: d.alpha,
    });
    sceneTris.push({
      x0: sx - size * 0.5,
      y0: sy - size * 0.5,
      x1: sx + size * 0.5,
      y1: sy + size * 0.5,
      x2: sx - size * 0.5,
      y2: sy + size * 0.5,
      depth,
      fill: d.colorHex,
      alpha: d.alpha,
    });
  }

  // Cartoon flash starbursts
  for (let i = 0; i < frame.flashPops.length; i++) {
    const fp = frame.flashPops[i];
    const cp = proj.worldToCam(fp.x, fp.y, fp.z);
    const depth = -cp.cz;
    if (depth < Z_NEAR || depth > 36) continue;
    const rad = Math.max(8, (0.45 * fp.scale * proj.focal) / depth);
    const sx = proj.halfW + (cp.cx * proj.focal) / depth;
    const sy = proj.halfH - (cp.cy * proj.focal) / depth;
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      const a1 = ((k + 0.5) / 6) * Math.PI * 2;
      sceneTris.push({
        x0: sx,
        y0: sy,
        x1: sx + Math.cos(a0) * rad,
        y1: sy + Math.sin(a0) * rad,
        x2: sx + Math.cos(a1) * rad * 0.65,
        y2: sy + Math.sin(a1) * rad * 0.65,
        depth: depth - 0.1,
        fill: fp.color,
        alpha: fp.alpha,
      });
    }
  }

  flushTris(ctx, sceneTris, width, height);

  // 5. Foreground pass: First-Person real 3D animated weapon (never clips into nearby walls!)
  if (frame.fpWeaponRoot.visible) {
    const fpTris: CamTri[] = [];
    collectObjectMeshes(frame.fpWeaponRoot, proj, viewMat, fpTris, 10, true);
    flushTris(ctx, fpTris, width, height);
  }

  ctx.restore();
}
