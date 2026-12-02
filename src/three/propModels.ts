import * as THREE from 'three';
import type { PropDefinition } from '../game/types';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  auraRing: THREE.Mesh;
  crownGem: THREE.Mesh;
  jacketMat: THREE.MeshStandardMaterial;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function getStdMat(
  color: string | number,
  roughness = 0.65,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
): THREE.MeshStandardMaterial {
  const key = `${color}_${roughness.toFixed(2)}_${metalness.toFixed(2)}_${extra?.emissive ?? ''}_${extra?.transparent ?? false}_${extra?.opacity ?? 1}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...extra,
    });
    matCache.set(key, mat);
  }
  return mat;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createPlayerCharacter(): PlayerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: '#ff6b4a',
    roughness: 0.45,
    metalness: 0.08,
  });
  const creamMat = getStdMat('#fff7ed', 0.6, 0.05);
  const darkMat = getStdMat('#1e293b', 0.35, 0.2);
  const chromeMat = getStdMat('#e2e8f0', 0.2, 0.85);
  const bootMat = getStdMat('#334155', 0.72, 0.1);
  const goldMat = getStdMat('#fbbf24', 0.2, 0.8, {
    emissive: '#f59e0b',
    emissiveIntensity: 0.25,
  });

  // Boots (bottom at y = 0)
  const bootGeo = new THREE.BoxGeometry(0.22, 0.16, 0.3);
  const leftFoot = addPart(bodyGroup, bootGeo, bootMat, -0.17, 0.08, 0.02);
  const rightFoot = addPart(bodyGroup, bootGeo, bootMat, 0.17, 0.08, 0.02);

  // Rounded Torso
  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.56, 12);
  addPart(bodyGroup, torsoGeo, jacketMat, 0, 0.44, 0);

  // Collar / Belt trim
  const beltGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.09, 12);
  addPart(bodyGroup, beltGeo, darkMat, 0, 0.26, 0);

  // Head
  const headGeo = new THREE.SphereGeometry(0.3, 14, 12);
  addPart(bodyGroup, headGeo, creamMat, 0, 0.94, 0);

  // Cozy Visor & Eyes (facing +Z locally)
  const visorGeo = new THREE.BoxGeometry(0.42, 0.14, 0.16);
  addPart(bodyGroup, visorGeo, darkMat, 0, 0.96, 0.22);
  const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const eyeMat = getStdMat('#38bdf8', 0.1, 0.1, {
    emissive: '#38bdf8',
    emissiveIntensity: 0.7,
  });
  addPart(bodyGroup, eyeGeo, eyeMat, -0.1, 0.96, 0.29, 0, 0, 0, false);
  addPart(bodyGroup, eyeGeo, eyeMat, 0.1, 0.96, 0.29, 0, 0, 0, false);

  // Headband + Power Antenna Gem
  const bandGeo = new THREE.TorusGeometry(0.29, 0.035, 8, 16);
  addPart(bodyGroup, bandGeo, chromeMat, 0, 1.07, 0, Math.PI / 2, 0, 0);
  const stemGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8);
  addPart(bodyGroup, stemGeo, chromeMat, 0, 1.28, 0);
  const gemGeo = new THREE.OctahedronGeometry(0.09, 0);
  const crownGem = addPart(bodyGroup, gemGeo, goldMat, 0, 1.4, 0);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.28, 4, 8);
  const leftArm = addPart(bodyGroup, armGeo, jacketMat, -0.42, 0.52, 0, 0, 0, 0.25);
  const rightArm = addPart(bodyGroup, armGeo, jacketMat, 0.42, 0.52, 0, 0, 0, -0.25);

  // Power Aura Ring on floor
  const auraGeo = new THREE.RingGeometry(0.54, 0.64, 28);
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#fb923c',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftFoot,
    rightFoot,
    auraRing,
    crownGem,
    jacketMat,
  };
}

export function createPropMesh(prop: PropDefinition): THREE.Group {
  const g = new THREE.Group();
  const mainMat = getStdMat(prop.colorHex, 0.55, 0.08);
  const accentMat = getStdMat(prop.accentHex ?? '#cbd5e1', 0.35, 0.25);
  const darkMetal = getStdMat('#334155', 0.28, 0.78);
  const woodMat = getStdMat('#c99463', 0.78, 0.04);
  const glassMat = getStdMat('#93c5fd', 0.12, 0.1, {
    transparent: true,
    opacity: 0.55,
  });

  switch (prop.kind) {
    case 'mug': {
      addPart(g, new THREE.CylinderGeometry(0.19, 0.17, 0.38, 12), getStdMat(prop.colorHex, 0.18, 0.05), 0, 0.19, 0);
      addPart(g, new THREE.TorusGeometry(0.11, 0.032, 6, 12, Math.PI), getStdMat(prop.colorHex, 0.18, 0.05), 0.18, 0.19, 0, 0, 0, -Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10), getStdMat('#451a03', 0.2, 0.05), 0, 0.36, 0);
      break;
    }
    case 'papers': {
      const sheetGeo = new THREE.BoxGeometry(0.56, 0.07, 0.44);
      const paperMat = getStdMat('#f8fafc', 0.85, 0.0);
      addPart(g, sheetGeo, paperMat, 0, 0.035, 0, 0, 0.08, 0);
      addPart(g, sheetGeo, paperMat, 0.02, 0.105, -0.01, 0, -0.1, 0);
      addPart(g, sheetGeo, paperMat, -0.02, 0.175, 0.02, 0, 0.18, 0);
      // Colorful ring binder / folder sitting on top for height & readability
      addPart(g, new THREE.BoxGeometry(0.46, 0.14, 0.34), accentMat, 0.02, 0.28, 0.0, 0, -0.06, 0);
      addPart(g, new THREE.BoxGeometry(0.18, 0.04, 0.18), getStdMat('#fde047', 0.8, 0), -0.08, 0.37, 0.06, 0, 0.28, 0);
      break;
    }
    case 'keyboard': {
      addPart(g, new THREE.BoxGeometry(0.72, 0.055, 0.28), darkMetal, 0, 0.028, 0, 0.08, 0, 0);
      const keyMat = getStdMat('#e2e8f0', 0.5, 0.05);
      addPart(g, new THREE.BoxGeometry(0.64, 0.032, 0.09), keyMat, 0, 0.06, -0.05, 0.08, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.64, 0.032, 0.08), keyMat, 0, 0.054, 0.035, 0.08, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 0.03, 0.045), getStdMat('#38bdf8', 0.35, 0.1), 0, 0.05, 0.1, 0.08, 0, 0);
      break;
    }
    case 'mouse': {
      addPart(g, new THREE.BoxGeometry(0.24, 0.09, 0.36), mainMat, 0, 0.045, 0);
      addPart(g, new THREE.SphereGeometry(0.12, 10, 8), mainMat, 0, 0.058, 0.03);
      addPart(g, new THREE.CylinderGeometry(0.028, 0.028, 0.055, 8), accentMat, 0, 0.1, -0.08, 0, 0, Math.PI / 2);
      break;
    }
    case 'small_plant': {
      const potMat = getStdMat('#d97706', 0.78, 0.02);
      addPart(g, new THREE.CylinderGeometry(0.28, 0.2, 0.36, 10), potMat, 0, 0.18, 0);
      addPart(g, new THREE.CylinderGeometry(0.31, 0.3, 0.07, 10), potMat, 0, 0.36, 0);
      addPart(g, new THREE.CylinderGeometry(0.25, 0.25, 0.04, 10), getStdMat('#5c4033', 0.9, 0), 0, 0.38, 0);
      const leafMat = getStdMat(prop.colorHex, 0.5, 0.02);
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        addPart(
          g,
          new THREE.ConeGeometry(0.13, 0.48, 6),
          leafMat,
          Math.cos(angle) * 0.11,
          0.56,
          Math.sin(angle) * 0.11,
          Math.sin(angle) * 0.48,
          0,
          -Math.cos(angle) * 0.48,
        );
      }
      addPart(g, new THREE.ConeGeometry(0.12, 0.52, 6), leafMat, 0, 0.64, 0);
      break;
    }
    case 'pen_holder': {
      addPart(g, new THREE.CylinderGeometry(0.15, 0.13, 0.28, 10), mainMat, 0, 0.14, 0);
      addPart(g, new THREE.CylinderGeometry(0.025, 0.025, 0.38, 6), getStdMat('#facc15', 0.5, 0.05), -0.05, 0.28, 0.02, 0.18, 0, 0.15);
      addPart(g, new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), getStdMat('#ef4444', 0.4, 0.05), 0.05, 0.3, -0.02, -0.15, 0, -0.2);
      addPart(g, new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6), getStdMat('#10b981', 0.4, 0.05), 0.0, 0.26, 0.05, 0.22, 0, 0);
      break;
    }
    case 'plate_stack': {
      const pMat = getStdMat('#f8fafc', 0.16, 0.05);
      const rimMat = getStdMat(prop.accentHex ?? '#38bdf8', 0.2, 0.1);
      for (let i = 0; i < 4; i++) {
        addPart(g, new THREE.CylinderGeometry(0.28, 0.2, 0.05, 12), i === 3 ? rimMat : pMat, (i % 2) * 0.02, 0.03 + i * 0.062, 0);
      }
      break;
    }
    case 'office_chair': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addPart(g, new THREE.BoxGeometry(0.05, 0.04, 0.34), darkMetal, Math.sin(a) * 0.16, 0.04, Math.cos(a) * 0.16, 0, a, 0);
      }
      addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), darkMetal, 0, 0.24, 0);
      addPart(g, new THREE.BoxGeometry(0.52, 0.1, 0.5), mainMat, 0, 0.44, 0);
      addPart(g, new THREE.BoxGeometry(0.48, 0.5, 0.09), mainMat, 0, 0.74, -0.21, -0.08, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.06, 0.2, 0.34), darkMetal, -0.27, 0.56, 0);
      addPart(g, new THREE.BoxGeometry(0.06, 0.2, 0.34), darkMetal, 0.27, 0.56, 0);
      break;
    }
    case 'monitor': {
      addPart(g, new THREE.BoxGeometry(0.24, 0.025, 0.18), darkMetal, 0, 0.012, 0);
      addPart(g, new THREE.BoxGeometry(0.06, 0.18, 0.05), darkMetal, 0, 0.1, -0.02);
      addPart(g, new THREE.BoxGeometry(0.76, 0.44, 0.05), darkMetal, 0, 0.36, 0);
      const screenMat = getStdMat('#38bdf8', 0.15, 0.1, { emissive: '#0284c7', emissiveIntensity: 0.45 });
      addPart(g, new THREE.BoxGeometry(0.68, 0.36, 0.015), screenMat, 0, 0.36, 0.026);
      break;
    }
    case 'printer': {
      addPart(g, new THREE.BoxGeometry(0.76, 0.34, 0.62), getStdMat('#e2e8f0', 0.45, 0.05), 0, 0.17, 0);
      addPart(g, new THREE.BoxGeometry(0.56, 0.08, 0.46), darkMetal, 0, 0.37, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 0.02, 0.24), getStdMat('#f8fafc', 0.8, 0), 0, 0.12, 0.34);
      addPart(g, new THREE.BoxGeometry(0.2, 0.04, 0.1), getStdMat('#38bdf8', 0.2, 0.1, { emissive: '#0ea5e9', emissiveIntensity: 0.3 }), 0.2, 0.35, 0.22);
      break;
    }
    case 'trash_bin': {
      addPart(g, new THREE.CylinderGeometry(0.24, 0.19, 0.5, 10), darkMetal, 0, 0.25, 0);
      addPart(g, new THREE.TorusGeometry(0.24, 0.022, 6, 14), getStdMat('#cbd5e1', 0.25, 0.7), 0, 0.5, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.DodecahedronGeometry(0.08, 0), getStdMat('#f8fafc', 0.85, 0), -0.05, 0.46, 0.03);
      addPart(g, new THREE.DodecahedronGeometry(0.07, 0), getStdMat('#fef08a', 0.85, 0), 0.07, 0.45, -0.04);
      break;
    }
    case 'lamp': {
      addPart(g, new THREE.CylinderGeometry(0.22, 0.24, 0.05, 12), darkMetal, 0, 0.025, 0);
      addPart(g, new THREE.CylinderGeometry(0.03, 0.035, 1.05, 8), darkMetal, 0, 0.55, 0);
      const shadeMat = getStdMat('#fbbf24', 0.35, 0.05, { emissive: '#f59e0b', emissiveIntensity: 0.35 });
      addPart(g, new THREE.CylinderGeometry(0.14, 0.26, 0.28, 12), shadeMat, 0, 1.15, 0);
      break;
    }
    case 'whiteboard': {
      addPart(g, new THREE.BoxGeometry(0.08, 1.6, 0.08), darkMetal, -0.82, 0.8, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 1.6, 0.08), darkMetal, 0.82, 0.8, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 0.08, 0.52), darkMetal, -0.82, 0.04, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 0.08, 0.52), darkMetal, 0.82, 0.04, 0);
      addPart(g, new THREE.BoxGeometry(1.56, 0.96, 0.05), getStdMat('#f8fafc', 0.2, 0.02), 0, 1.15, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 0.16, 0.06), getStdMat('#38bdf8', 0.5, 0), -0.35, 1.25, 0.01);
      addPart(g, new THREE.BoxGeometry(0.36, 0.16, 0.06), getStdMat('#f97316', 0.5, 0), 0.25, 1.1, 0.01);
      break;
    }
    case 'projector': {
      addPart(g, new THREE.BoxGeometry(0.5, 0.16, 0.42), getStdMat('#cbd5e1', 0.35, 0.2), 0, 0.08, 0);
      addPart(g, new THREE.CylinderGeometry(0.07, 0.08, 0.08, 12), darkMetal, 0.12, 0.08, 0.23, Math.PI / 2, 0, 0);
      addPart(g, new THREE.SphereGeometry(0.05, 10, 8), getStdMat('#38bdf8', 0.1, 0.2, { emissive: '#38bdf8', emissiveIntensity: 0.7 }), 0.12, 0.08, 0.26);
      break;
    }
    case 'dining_chair': {
      const legGeo = new THREE.BoxGeometry(0.06, 0.44, 0.06);
      addPart(g, legGeo, darkMetal, -0.22, 0.22, -0.22);
      addPart(g, legGeo, darkMetal, 0.22, 0.22, -0.22);
      addPart(g, legGeo, darkMetal, -0.22, 0.22, 0.22);
      addPart(g, legGeo, darkMetal, 0.22, 0.22, 0.22);
      addPart(g, new THREE.BoxGeometry(0.52, 0.07, 0.52), mainMat, 0, 0.46, 0);
      addPart(g, new THREE.BoxGeometry(0.5, 0.42, 0.06), mainMat, 0, 0.7, -0.23);
      break;
    }
    case 'hydrant': {
      addPart(g, new THREE.CylinderGeometry(0.24, 0.27, 0.1, 10), darkMetal, 0, 0.05, 0);
      addPart(g, new THREE.CylinderGeometry(0.17, 0.19, 0.62, 10), mainMat, 0, 0.4, 0);
      addPart(g, new THREE.SphereGeometry(0.18, 10, 8), mainMat, 0, 0.72, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.46, 8), accentMat, 0, 0.54, 0, 0, 0, Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), accentMat, 0, 0.92, 0);
      break;
    }
    case 'gate_wood_glass': {
      // Frame jambs + double glass door leaves + bronze handles (spanning X-axis)
      addPart(g, new THREE.BoxGeometry(0.28, 3.1, 0.32), woodMat, -2.28, 1.55, 0);
      addPart(g, new THREE.BoxGeometry(0.28, 3.1, 0.32), woodMat, 2.28, 1.55, 0);
      addPart(g, new THREE.BoxGeometry(4.84, 0.32, 0.32), woodMat, 0, 2.95, 0);
      addPart(g, new THREE.BoxGeometry(2.05, 2.75, 0.1), glassMat, -1.06, 1.38, 0);
      addPart(g, new THREE.BoxGeometry(2.05, 2.75, 0.1), glassMat, 1.06, 1.38, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 0.65, 0.22), getStdMat('#fbbf24', 0.25, 0.8), -0.25, 1.35, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 0.65, 0.22), getStdMat('#fbbf24', 0.25, 0.8), 0.25, 1.35, 0);
      addPart(g, new THREE.BoxGeometry(1.4, 0.14, 0.36), getStdMat('#0ea5e9', 0.3, 0.2, { emissive: '#0284c7', emissiveIntensity: 0.25 }), 0, 2.95, 0);
      break;
    }
    case 'desk': {
      const legGeo = new THREE.BoxGeometry(0.08, 0.72, 0.08);
      addPart(g, legGeo, darkMetal, -0.88, 0.36, -0.42);
      addPart(g, legGeo, darkMetal, -0.88, 0.36, 0.42);
      addPart(g, legGeo, darkMetal, 0.88, 0.36, -0.42);
      addPart(g, legGeo, darkMetal, 0.88, 0.36, 0.42);
      addPart(g, new THREE.BoxGeometry(1.92, 0.07, 1.02), getStdMat(prop.colorHex, 0.72, 0.05), 0, 0.745, 0);
      addPart(g, new THREE.BoxGeometry(0.46, 0.56, 0.84), accentMat, 0.62, 0.38, 0);
      break;
    }
    case 'long_table': {
      addPart(g, new THREE.BoxGeometry(4.1, 0.09, 1.44), getStdMat(prop.colorHex, 0.68, 0.05), 0, 0.74, 0);
      addPart(g, new THREE.BoxGeometry(0.14, 0.7, 1.1), darkMetal, -1.5, 0.35, 0);
      addPart(g, new THREE.BoxGeometry(0.14, 0.7, 1.1), darkMetal, 1.5, 0.35, 0);
      addPart(g, new THREE.BoxGeometry(3.0, 0.1, 0.14), darkMetal, 0, 0.3, 0);
      break;
    }
    case 'bookcase': {
      addPart(g, new THREE.BoxGeometry(1.64, 1.85, 0.54), getStdMat(prop.colorHex, 0.78, 0.04), 0, 0.925, 0);
      const bookColors = ['#ef4444', '#3b82f6', '#10b981', '#eab308', '#a855f7'];
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = 0.35 + shelf * 0.52;
        addPart(g, new THREE.BoxGeometry(1.5, 0.06, 0.58), darkMetal, 0, sy, 0.03);
        for (let b = 0; b < 5; b++) {
          addPart(
            g,
            new THREE.BoxGeometry(0.14, 0.28 + ((b + shelf) % 2) * 0.06, 0.34),
            getStdMat(bookColors[(b + shelf) % bookColors.length], 0.6, 0.05),
            -0.55 + b * 0.27,
            sy + 0.17,
            0.12,
          );
        }
      }
      break;
    }
    case 'vending_machine': {
      addPart(g, new THREE.BoxGeometry(1.22, 2.02, 0.98), mainMat, 0, 1.01, 0);
      addPart(g, new THREE.BoxGeometry(0.84, 1.24, 0.06), glassMat, -0.08, 1.25, 0.48);
      const snackColors = ['#f97316', '#ef4444', '#22c55e', '#eab308'];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          addPart(
            g,
            new THREE.BoxGeometry(0.16, 0.22, 0.12),
            getStdMat(snackColors[(r + c) % snackColors.length], 0.3, 0.2),
            -0.32 + c * 0.24,
            0.88 + r * 0.34,
            0.41,
          );
        }
      }
      addPart(g, new THREE.BoxGeometry(0.76, 0.24, 0.08), darkMetal, -0.08, 0.32, 0.48);
      addPart(g, new THREE.BoxGeometry(0.16, 0.42, 0.06), accentMat, 0.44, 1.15, 0.48);
      break;
    }
    case 'sofa': {
      const fabricMat = getStdMat(prop.colorHex, 0.88, 0.0);
      addPart(g, new THREE.BoxGeometry(2.38, 0.3, 1.08), fabricMat, 0, 0.24, 0);
      addPart(g, new THREE.BoxGeometry(2.38, 0.56, 0.26), fabricMat, 0, 0.62, -0.41);
      addPart(g, new THREE.BoxGeometry(0.24, 0.46, 1.08), fabricMat, -1.07, 0.48, 0);
      addPart(g, new THREE.BoxGeometry(0.24, 0.46, 1.08), fabricMat, 1.07, 0.48, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 0.3, 0.16), accentMat, -0.65, 0.52, -0.16, -0.2, 0.3, 0.1);
      addPart(g, new THREE.BoxGeometry(0.32, 0.3, 0.16), accentMat, 0.65, 0.52, -0.16, -0.2, -0.3, -0.1);
      break;
    }
    case 'foosball': {
      const legGeo = new THREE.BoxGeometry(0.12, 0.66, 0.12);
      addPart(g, legGeo, darkMetal, -0.78, 0.33, -0.44);
      addPart(g, legGeo, darkMetal, 0.78, 0.33, -0.44);
      addPart(g, legGeo, darkMetal, -0.78, 0.33, 0.44);
      addPart(g, legGeo, darkMetal, 0.78, 0.33, 0.44);
      addPart(g, new THREE.BoxGeometry(1.82, 0.28, 1.08), woodMat, 0, 0.76, 0);
      addPart(g, new THREE.BoxGeometry(1.66, 0.04, 0.92), getStdMat('#16a34a', 0.65, 0), 0, 0.9, 0);
      for (let i = 0; i < 4; i++) {
        addPart(g, new THREE.CylinderGeometry(0.02, 0.02, 1.38, 8), getStdMat('#e2e8f0', 0.2, 0.85), -0.52 + i * 0.35, 0.96, 0, Math.PI / 2, 0, 0);
      }
      break;
    }
    case 'coffee_machine': {
      addPart(g, new THREE.BoxGeometry(0.72, 0.66, 0.62), getStdMat('#991b1b', 0.25, 0.45), 0, 0.33, 0);
      addPart(g, new THREE.BoxGeometry(0.74, 0.14, 0.24), getStdMat('#cbd5e1', 0.2, 0.85), 0, 0.07, 0.3);
      addPart(g, new THREE.BoxGeometry(0.68, 0.12, 0.52), getStdMat('#cbd5e1', 0.2, 0.85), 0, 0.72, 0);
      addPart(g, new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10), getStdMat('#f8fafc', 0.18, 0.05), -0.14, 0.84, 0);
      addPart(g, new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10), getStdMat('#f8fafc', 0.18, 0.05), 0.14, 0.84, 0);
      break;
    }
    case 'bar_counter': {
      addPart(g, new THREE.BoxGeometry(4.2, 0.96, 1.05), mainMat, 0, 0.48, 0);
      addPart(g, new THREE.BoxGeometry(4.36, 0.1, 1.24), getStdMat('#f8fafc', 0.22, 0.05), 0, 1.0, 0);
      addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 4.1, 8), getStdMat('#fbbf24', 0.2, 0.8), 0, 0.16, 0.6, 0, 0, Math.PI / 2);
      break;
    }
    case 'fridge': {
      addPart(g, new THREE.BoxGeometry(1.12, 1.98, 0.98), getStdMat(prop.colorHex, 0.3, 0.55), 0, 0.99, 0);
      addPart(g, new THREE.BoxGeometry(0.92, 1.48, 0.06), glassMat, 0, 1.12, 0.48);
      addPart(g, new THREE.BoxGeometry(0.06, 0.56, 0.08), darkMetal, 0.44, 1.12, 0.54);
      const drinkColors = ['#38bdf8', '#22c55e', '#f97316'];
      for (let r = 0; r < 3; r++) {
        addPart(g, new THREE.BoxGeometry(0.76, 0.18, 0.2), getStdMat(drinkColors[r], 0.25, 0.1), 0, 0.72 + r * 0.38, 0.35);
      }
      break;
    }
    case 'bench': {
      addPart(g, new THREE.BoxGeometry(0.14, 0.46, 0.78), darkMetal, -0.92, 0.23, 0);
      addPart(g, new THREE.BoxGeometry(0.14, 0.46, 0.78), darkMetal, 0.92, 0.23, 0);
      addPart(g, new THREE.BoxGeometry(2.2, 0.08, 0.68), woodMat, 0, 0.46, 0.04);
      addPart(g, new THREE.BoxGeometry(2.2, 0.36, 0.08), woodMat, 0, 0.74, -0.3);
      break;
    }
    case 'garage_shelf': {
      const postGeo = new THREE.BoxGeometry(0.08, 1.82, 0.08);
      addPart(g, postGeo, darkMetal, -1.0, 0.91, -0.38);
      addPart(g, postGeo, darkMetal, 1.0, 0.91, -0.38);
      addPart(g, postGeo, darkMetal, -1.0, 0.91, 0.38);
      addPart(g, postGeo, darkMetal, 1.0, 0.91, 0.38);
      for (let s = 0; s < 3; s++) {
        const sy = 0.28 + s * 0.65;
        addPart(g, new THREE.BoxGeometry(2.08, 0.06, 0.84), getStdMat('#94a3b8', 0.4, 0.6), 0, sy, 0);
        addPart(g, new THREE.BoxGeometry(0.55, 0.28, 0.42), getStdMat(s % 2 === 0 ? '#f97316' : '#3b82f6', 0.45, 0.1), -0.45 + s * 0.38, sy + 0.17, 0);
      }
      break;
    }
    case 'gate_partition': {
      addPart(g, new THREE.BoxGeometry(0.32, 3.1, 0.32), darkMetal, -2.28, 1.55, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 3.1, 0.32), darkMetal, 2.28, 1.55, 0);
      addPart(g, new THREE.BoxGeometry(4.4, 2.7, 0.18), getStdMat('#fbbf24', 0.55, 0.15), 0, 1.38, 0);
      addPart(g, new THREE.BoxGeometry(4.4, 0.26, 0.22), darkMetal, 0, 1.38, 0);
      addPart(g, new THREE.BoxGeometry(4.84, 0.3, 0.32), darkMetal, 0, 2.95, 0);
      addPart(g, new THREE.BoxGeometry(1.5, 0.14, 0.36), getStdMat('#8b5cf6', 0.3, 0.2, { emissive: '#7c3aed', emissiveIntensity: 0.25 }), 0, 2.95, 0);
      break;
    }
    case 'pillar': {
      addPart(g, new THREE.BoxGeometry(1.06, 0.28, 1.06), darkMetal, 0, 0.14, 0);
      addPart(g, new THREE.CylinderGeometry(0.42, 0.46, 2.8, 8), getStdMat('#cbd5e1', 0.72, 0.05), 0, 1.65, 0);
      addPart(g, new THREE.BoxGeometry(1.06, 0.26, 1.06), darkMetal, 0, 3.15, 0);
      break;
    }
    case 'reinforced_door': {
      addPart(g, new THREE.BoxGeometry(0.36, 3.15, 0.36), darkMetal, -2.28, 1.57, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 3.15, 0.36), darkMetal, 2.28, 1.57, 0);
      addPart(g, new THREE.BoxGeometry(4.36, 2.8, 0.26), getStdMat('#475569', 0.32, 0.72), 0, 1.42, 0);
      addPart(g, new THREE.BoxGeometry(4.2, 0.28, 0.32), getStdMat('#f59e0b', 0.35, 0.25), 0, 1.45, 0);
      addPart(g, new THREE.CylinderGeometry(0.32, 0.32, 0.34, 12), getStdMat('#fbbf24', 0.25, 0.8), 0, 1.45, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.BoxGeometry(1.6, 0.16, 0.38), getStdMat('#eab308', 0.25, 0.3, { emissive: '#ca8a04', emissiveIntensity: 0.3 }), 0, 2.95, 0);
      break;
    }
    case 'car': {
      const paintMat = getStdMat(prop.colorHex, 0.18, 0.45);
      const cabinGlass = getStdMat('#bae6fd', 0.1, 0.15);
      const tireMat = getStdMat('#1e293b', 0.85, 0.05);
      const hubMat = getStdMat('#e2e8f0', 0.2, 0.85);
      // Lower chassis
      addPart(g, new THREE.BoxGeometry(1.96, 0.62, 4.1), paintMat, 0, 0.56, 0);
      // Cabin upper
      addPart(g, new THREE.BoxGeometry(1.68, 0.54, 2.15), paintMat, 0, 1.12, -0.18);
      // Windshield + side windows
      addPart(g, new THREE.BoxGeometry(1.56, 0.38, 2.22), cabinGlass, 0, 1.12, -0.18);
      // 4 Wheels + Hubcaps
      const wheelPositions: [number, number][] = [
        [-0.96, 1.25],
        [0.96, 1.25],
        [-0.96, -1.25],
        [0.96, -1.25],
      ];
      const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14);
      const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
      for (const [wx, wz] of wheelPositions) {
        addPart(g, wheelGeo, tireMat, wx, 0.36, wz, 0, 0, Math.PI / 2);
        addPart(g, hubGeo, hubMat, wx, 0.36, wz, 0, 0, Math.PI / 2);
      }
      // Headlights
      const lightMat = getStdMat('#fef08a', 0.15, 0.1, { emissive: '#fde047', emissiveIntensity: 0.45 });
      addPart(g, new THREE.BoxGeometry(0.32, 0.16, 0.08), lightMat, -0.64, 0.62, 2.06);
      addPart(g, new THREE.BoxGeometry(0.32, 0.16, 0.08), lightMat, 0.64, 0.62, 2.06);
      break;
    }
    case 'cardboard_box': {
      addPart(g, new THREE.BoxGeometry(0.86, 0.64, 0.86), getStdMat('#d4a373', 0.86, 0.02), 0, 0.32, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.07, 0.16), getStdMat('#e7d3b5', 0.7, 0.02), 0, 0.64, 0);
      addPart(g, new THREE.BoxGeometry(0.28, 0.18, 0.025), getStdMat('#f8fafc', 0.8, 0), 0.16, 0.36, 0.44);
      break;
    }
    case 'stool': {
      const legGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8);
      addPart(g, legGeo, darkMetal, -0.15, 0.33, -0.15, 0.08, 0, -0.08);
      addPart(g, legGeo, darkMetal, 0.15, 0.33, -0.15, 0.08, 0, 0.08);
      addPart(g, legGeo, darkMetal, -0.15, 0.33, 0.15, -0.08, 0, -0.08);
      addPart(g, legGeo, darkMetal, 0.15, 0.33, 0.15, -0.08, 0, 0.08);
      addPart(g, new THREE.TorusGeometry(0.16, 0.02, 6, 12), darkMetal, 0, 0.24, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.22, 0.21, 0.09, 12), mainMat, 0, 0.68, 0);
      break;
    }
    case 'treadmill': {
      addPart(g, new THREE.BoxGeometry(0.86, 0.14, 1.95), darkMetal, 0, 0.07, 0);
      addPart(g, new THREE.BoxGeometry(0.68, 0.04, 1.72), getStdMat('#1e293b', 0.85, 0.05), 0, 0.15, 0.05);
      addPart(g, new THREE.BoxGeometry(0.08, 1.15, 0.1), darkMetal, -0.36, 0.68, -0.78, 0.15, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 1.15, 0.1), darkMetal, 0.36, 0.68, -0.78, 0.15, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.82, 0.18, 0.36), getStdMat('#475569', 0.35, 0.3), 0, 1.24, -0.68, 0.4, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.46, 0.14, 0.04), getStdMat('#10b981', 0.2, 0.1, { emissive: '#10b981', emissiveIntensity: 0.4 }), 0, 1.28, -0.58, -0.4, 0, 0);
      break;
    }
    case 'server_rack': {
      addPart(g, new THREE.BoxGeometry(0.98, 2.1, 0.96), getStdMat('#1e293b', 0.35, 0.65), 0, 1.05, 0);
      const bladeMat = getStdMat('#334155', 0.4, 0.5);
      const ledGreen = getStdMat('#22c55e', 0.15, 0.1, { emissive: '#22c55e', emissiveIntensity: 0.8 });
      const ledCyan = getStdMat('#38bdf8', 0.15, 0.1, { emissive: '#38bdf8', emissiveIntensity: 0.8 });
      for (let i = 0; i < 5; i++) {
        const y = 0.36 + i * 0.36;
        addPart(g, new THREE.BoxGeometry(0.82, 0.24, 0.06), bladeMat, 0, y, 0.47);
        addPart(g, new THREE.BoxGeometry(0.08, 0.05, 0.03), i % 2 === 0 ? ledGreen : ledCyan, -0.28, y, 0.5, 0, 0, 0, false);
      }
      break;
    }
    case 'trophy': {
      addPart(g, new THREE.BoxGeometry(0.76, 0.72, 0.76), getStdMat('#334155', 0.5, 0.2), 0, 0.36, 0);
      const goldMat = getStdMat('#fbbf24', 0.18, 0.85, { emissive: '#f59e0b', emissiveIntensity: 0.15 });
      addPart(g, new THREE.CylinderGeometry(0.14, 0.24, 0.24, 10), goldMat, 0, 0.84, 0);
      addPart(g, new THREE.CylinderGeometry(0.3, 0.12, 0.52, 12), goldMat, 0, 1.22, 0);
      addPart(g, new THREE.OctahedronGeometry(0.18, 0), goldMat, 0, 1.58, 0);
      break;
    }
    case 'safe': {
      const steel = getStdMat('#334155', 0.32, 0.78);
      const gold = getStdMat('#fbbf24', 0.2, 0.85);
      addPart(g, new THREE.BoxGeometry(1.06, 1.32, 0.98), steel, 0, 0.66, 0);
      addPart(g, new THREE.BoxGeometry(0.86, 1.12, 0.08), getStdMat('#475569', 0.28, 0.75), 0, 0.66, 0.49);
      addPart(g, new THREE.TorusGeometry(0.18, 0.035, 8, 14), gold, 0.08, 0.68, 0.55);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), gold, 0.08, 0.68, 0.55, Math.PI / 2, 0, 0);
      break;
    }
    case 'phone_booth': {
      addPart(g, new THREE.BoxGeometry(1.3, 2.24, 1.3), mainMat, 0, 1.12, 0);
      addPart(g, new THREE.BoxGeometry(0.94, 1.85, 0.08), glassMat, 0, 1.1, 0.63);
      addPart(g, new THREE.BoxGeometry(0.75, 0.06, 0.42), woodMat, 0, 0.95, 0);
      addPart(g, new THREE.BoxGeometry(0.1, 0.35, 0.06), getStdMat('#fbbf24', 0.25, 0.75), 0.36, 1.05, 0.68);
      break;
    }
    case 'scooter': {
      const paint = getStdMat(prop.colorHex, 0.2, 0.5);
      const tire = getStdMat('#1e293b', 0.85, 0.05);
      addPart(g, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), tire, 0, 0.22, 0.58, 0, 0, Math.PI / 2);
      addPart(g, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), tire, 0, 0.22, -0.58, 0, 0, Math.PI / 2);
      addPart(g, new THREE.BoxGeometry(0.32, 0.22, 1.05), paint, 0, 0.36, 0);
      addPart(g, new THREE.BoxGeometry(0.34, 0.12, 0.52), getStdMat('#334155', 0.7, 0.1), 0, 0.56, -0.18);
      addPart(g, new THREE.CylinderGeometry(0.04, 0.05, 0.68, 8), paint, 0, 0.68, 0.45, -0.2, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.54, 0.06, 0.08), darkMetal, 0, 1.02, 0.38);
      break;
    }
    case 'suv': {
      const paintMat = getStdMat(prop.colorHex, 0.2, 0.42);
      const cabinGlass = getStdMat('#bae6fd', 0.1, 0.15);
      const tireMat = getStdMat('#1e293b', 0.85, 0.05);
      const hubMat = getStdMat('#e2e8f0', 0.2, 0.85);
      addPart(g, new THREE.BoxGeometry(2.16, 0.76, 4.45), paintMat, 0, 0.68, 0);
      addPart(g, new THREE.BoxGeometry(1.94, 0.64, 2.75), paintMat, 0, 1.36, -0.28);
      addPart(g, new THREE.BoxGeometry(1.82, 0.44, 2.82), cabinGlass, 0, 1.36, -0.28);
      const wheelPositions: [number, number][] = [[-1.04, 1.38], [1.04, 1.38], [-1.04, -1.38], [1.04, -1.38]];
      const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
      const hGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
      for (const [wx, wz] of wheelPositions) {
        addPart(g, wGeo, tireMat, wx, 0.42, wz, 0, 0, Math.PI / 2);
        addPart(g, hGeo, hubMat, wx, 0.42, wz, 0, 0, Math.PI / 2);
      }
      break;
    }
    case 'monument': {
      addPart(g, new THREE.BoxGeometry(1.4, 0.45, 1.4), getStdMat('#475569', 0.65, 0.15), 0, 0.225, 0);
      addPart(g, new THREE.CylinderGeometry(0.42, 0.56, 0.8, 8), getStdMat('#64748b', 0.55, 0.25), 0, 0.85, 0);
      addPart(g, new THREE.TorusKnotGeometry(0.42, 0.13, 36, 8), getStdMat(prop.colorHex, 0.22, 0.72), 0, 1.85, 0);
      break;
    }
    case 'forklift': {
      const bodyMat = getStdMat(prop.colorHex, 0.32, 0.35);
      const tireMat = getStdMat('#1e293b', 0.85, 0.05);
      addPart(g, new THREE.BoxGeometry(1.36, 0.85, 1.95), bodyMat, 0, 0.66, -0.2);
      addPart(g, new THREE.BoxGeometry(1.12, 0.85, 1.15), darkMetal, 0, 1.48, -0.25);
      addPart(g, new THREE.BoxGeometry(0.12, 1.85, 0.14), darkMetal, -0.42, 1.05, 0.92);
      addPart(g, new THREE.BoxGeometry(0.12, 1.85, 0.14), darkMetal, 0.42, 1.05, 0.92);
      addPart(g, new THREE.BoxGeometry(0.12, 0.08, 1.05), getStdMat('#cbd5e1', 0.25, 0.8), -0.35, 0.16, 1.42);
      addPart(g, new THREE.BoxGeometry(0.12, 0.08, 1.05), getStdMat('#cbd5e1', 0.25, 0.8), 0.35, 0.16, 1.42);
      const wPos: [number, number][] = [[-0.68, 0.55], [0.68, 0.55], [-0.68, -0.82], [0.68, -0.82]];
      for (const [wx, wz] of wPos) {
        addPart(g, new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12), tireMat, wx, 0.28, wz, 0, 0, Math.PI / 2);
      }
      break;
    }
    case 'truck': {
      const cabMat = getStdMat(prop.colorHex, 0.24, 0.4);
      const boxMat = getStdMat('#f8fafc', 0.55, 0.1);
      const tireMat = getStdMat('#1e293b', 0.85, 0.05);
      // Cargo box
      addPart(g, new THREE.BoxGeometry(2.34, 1.75, 3.25), boxMat, 0, 1.38, -0.78);
      // Cab
      addPart(g, new THREE.BoxGeometry(2.14, 1.45, 1.55), cabMat, 0, 1.18, 1.65);
      addPart(g, new THREE.BoxGeometry(1.94, 0.62, 0.2), glassMat, 0, 1.42, 2.35);
      const wPos: [number, number][] = [[-1.08, 1.65], [1.08, 1.65], [-1.08, -1.35], [1.08, -1.35]];
      for (const [wx, wz] of wPos) {
        addPart(g, new THREE.CylinderGeometry(0.45, 0.45, 0.28, 14), tireMat, wx, 0.45, wz, 0, 0, Math.PI / 2);
      }
      break;
    }
  }

  return g;
}

export function createTreeGroup(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = getStdMat('#92623a', 0.85, 0.02);
  const foliageA = getStdMat('#4d9b56', 0.72, 0.02);
  const foliageB = getStdMat('#65b36d', 0.72, 0.02);

  addPart(g, new THREE.CylinderGeometry(0.22, 0.34, 1.7, 7), trunkMat, 0, 0.85, 0);
  addPart(g, new THREE.DodecahedronGeometry(1.15, 0), foliageA, 0, 2.35, 0);
  addPart(g, new THREE.DodecahedronGeometry(0.85, 0), foliageB, 0.45, 2.8, 0.2);
  addPart(g, new THREE.DodecahedronGeometry(0.75, 0), foliageB, -0.4, 2.65, -0.25);

  g.scale.setScalar(scale);
  return g;
}
