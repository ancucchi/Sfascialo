import * as THREE from 'three';
import type { NpcDefinition, PropDefinition, WeaponId } from '../game/types';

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
  weaponSocket: THREE.Group;
}

export interface WeaponRig {
  root: THREE.Group;
  rotor?: THREE.Object3D;
  piston?: THREE.Object3D;
  flameCone?: THREE.Object3D;
  glowBlade?: THREE.Object3D;
  sparkleGroup?: THREE.Group;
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

  // Arms & Weapon Socket
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.28, 4, 8);
  const leftArm = addPart(bodyGroup, armGeo, jacketMat, -0.42, 0.52, 0, 0, 0, 0.25);
  const rightArm = addPart(bodyGroup, armGeo, jacketMat, 0.42, 0.52, 0, 0, 0, -0.25);
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0.47, 0.46, 0.26);
  bodyGroup.add(weaponSocket);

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
    weaponSocket,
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

export interface NpcRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
}

export function createNpcCharacter(npc: NpcDefinition): NpcRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const suitMat = getStdMat(npc.colorHex, 0.45, 0.1);
  const accentMat = getStdMat(npc.accentHex, 0.35, 0.25);
  const skinMat = getStdMat('#fde6c4', 0.6, 0.02);
  const darkMat = getStdMat('#1e293b', 0.4, 0.2);

  const bootGeo = new THREE.BoxGeometry(0.18, 0.14, 0.26);
  const leftFoot = addPart(bodyGroup, bootGeo, darkMat, -0.14, 0.07, 0.02);
  const rightFoot = addPart(bodyGroup, bootGeo, darkMat, 0.14, 0.07, 0.02);

  // Torso
  addPart(bodyGroup, new THREE.CylinderGeometry(0.28, 0.34, 0.56, 10), suitMat, 0, 0.42, 0);
  // Tie / Collar badge
  addPart(bodyGroup, new THREE.BoxGeometry(0.1, 0.32, 0.06), accentMat, 0, 0.44, 0.31);

  // Head
  addPart(bodyGroup, new THREE.SphereGeometry(0.25, 12, 10), skinMat, 0, 0.9, 0);
  // Eyes facing +Z
  addPart(bodyGroup, new THREE.SphereGeometry(0.035, 6, 6), darkMat, -0.09, 0.92, 0.22, 0, 0, 0, false);
  addPart(bodyGroup, new THREE.SphereGeometry(0.035, 6, 6), darkMat, 0.09, 0.92, 0.22, 0, 0, 0, false);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.24, 4, 6);
  const leftArm = addPart(bodyGroup, armGeo, suitMat, -0.36, 0.48, 0, 0, 0, 0.2);
  const rightArm = addPart(bodyGroup, armGeo, suitMat, 0.36, 0.48, 0, 0, 0, -0.2);

  // Difficulty-distinct visual accessories & floor ring
  if (npc.difficulty === 'low') {
    // Cap + clipboard
    addPart(bodyGroup, new THREE.CylinderGeometry(0.24, 0.26, 0.1, 10), accentMat, 0, 1.11, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.24, 0.04, 0.16), accentMat, 0, 1.09, 0.22);
    addPart(bodyGroup, new THREE.BoxGeometry(0.22, 0.28, 0.04), accentMat, 0.42, 0.45, 0.2);
  } else if (npc.difficulty === 'medium') {
    // Tech visor + shoulder pads
    addPart(bodyGroup, new THREE.BoxGeometry(0.38, 0.11, 0.12), accentMat, 0, 0.92, 0.19);
    addPart(bodyGroup, new THREE.BoxGeometry(0.76, 0.1, 0.26), suitMat, 0, 0.66, 0);
  } else if (npc.difficulty === 'high') {
    // Executive gold crown + shoulder armor
    addPart(bodyGroup, new THREE.CylinderGeometry(0.22, 0.18, 0.18, 6), accentMat, 0, 1.18, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.84, 0.14, 0.32), accentMat, 0, 0.67, 0);
  } else if (npc.difficulty === 'director') {
    // Lv.12 Direttore Generale: gold medallion, twin shoulder stripes, armored briefcase & top hat
    const steelCase = getStdMat('#94a3b8', 0.25, 0.85);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12), accentMat, 0, 1.11, 0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.19, 0.2, 0.24, 12), suitMat, 0, 1.24, 0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12), accentMat, 0, 1.15, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.86, 0.12, 0.3), accentMat, 0, 0.67, 0);
    addPart(bodyGroup, new THREE.OctahedronGeometry(0.09, 0), accentMat, 0, 0.56, 0.34);
    addPart(bodyGroup, new THREE.BoxGeometry(0.12, 0.28, 0.36), steelCase, 0.48, 0.28, 0.12);
    addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.06, 0.14), accentMat, 0.48, 0.44, 0.12);
  } else if (npc.difficulty === 'cyber') {
    // Lv.20 Magnate Cyber-Tech: glowing cyan holographic visor, chest arc core, shoulder wings & antenna
    const neonMat = getStdMat('#22d3ee', 0.1, 0.2, { emissive: '#06b6d4', emissiveIntensity: 1.45 });
    addPart(bodyGroup, new THREE.BoxGeometry(0.46, 0.13, 0.16), neonMat, 0, 0.93, 0.19, 0, 0, 0, false);
    addPart(bodyGroup, new THREE.OctahedronGeometry(0.12, 0), neonMat, 0, 0.48, 0.34, 0, 0, 0, false);
    addPart(bodyGroup, new THREE.BoxGeometry(0.94, 0.14, 0.34), suitMat, 0, 0.68, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.98, 0.05, 0.36), neonMat, 0, 0.74, 0, 0, 0, 0, false);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.025, 0.03, 0.34, 6), neonMat, -0.22, 1.18, -0.08, 0, 0, 0.15, false);
  } else {
    // Lv.30 Presidente Galattico: imperial white/gold cape, star crown & orbiting golden halo
    const capeMat = getStdMat('#dc2626', 0.5, 0.1);
    const starGold = getStdMat('#fde047', 0.12, 0.6, { emissive: '#f59e0b', emissiveIntensity: 0.95 });
    addPart(bodyGroup, new THREE.BoxGeometry(0.68, 0.64, 0.08), capeMat, 0, 0.44, -0.34, 0.14, 0, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.96, 0.16, 0.36), accentMat, 0, 0.68, 0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.25, 0.2, 0.22, 8), starGold, 0, 1.2, 0, 0, 0, 0, false);
    addPart(bodyGroup, new THREE.OctahedronGeometry(0.13, 0), starGold, 0, 1.38, 0, 0, 0, 0, false);
    addPart(bodyGroup, new THREE.TorusGeometry(0.42, 0.03, 8, 20), starGold, 0, 1.26, 0, Math.PI / 2 - 0.18, 0, 0, false);
  }

  const ringMat = new THREE.MeshBasicMaterial({
    color: npc.accentHex,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  root.add(ring);

  root.scale.setScalar(npc.scale);
  return { root, bodyGroup, leftArm, rightArm, leftFoot, rightFoot };
}

const sparkleMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getSparklingMaterial(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const key = src.uuid;
  let cached = sparkleMatCache.get(key);
  if (!cached) {
    cached = src.clone();
    // Infuse warm golden-prismatic sheen so Lv.21-40 weapons visibly gleam
    const goldTint = new THREE.Color('#fde047');
    cached.color.lerp(goldTint, 0.24);
    if (cached.emissive.getHex() === 0) {
      cached.emissive.set('#f59e0b');
      cached.emissiveIntensity = 0.38;
    } else {
      cached.emissiveIntensity = Math.max(0.75, cached.emissiveIntensity * 1.35);
    }
    cached.metalness = Math.max(0.42, cached.metalness);
    cached.roughness = Math.min(0.28, cached.roughness);
    sparkleMatCache.set(key, cached);
  }
  return cached;
}

function applySparkleEnhancement(rig: WeaponRig): WeaponRig {
  rig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.material instanceof THREE.MeshStandardMaterial) {
      mesh.material = getSparklingMaterial(mesh.material);
    }
  });

  const box = new THREE.Box3().setFromObject(rig.root);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const radius = Math.max(0.32, Math.min(0.85, size.length() * 0.42));

  const sparkleGroup = new THREE.Group();
  sparkleGroup.position.copy(center);

  const haloMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.022, 8, 20), haloMat);
  halo.rotation.x = Math.PI * 0.34;
  halo.rotation.y = Math.PI * 0.18;
  sparkleGroup.add(halo);

  const starColors = ['#fde047', '#ffffff', '#38bdf8', '#fb7185', '#fde047', '#ffffff', '#fbbf24'];
  const starGeo = new THREE.OctahedronGeometry(0.068, 0);
  for (let i = 0; i < starColors.length; i++) {
    const angle = (i / starColors.length) * Math.PI * 2;
    const elev = ((i % 3) - 1) * 0.36;
    const rDist = radius * (0.76 + (i % 2) * 0.2);
    const starMat = new THREE.MeshBasicMaterial({
      color: starColors[i],
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(
      Math.cos(angle) * rDist,
      elev * radius,
      Math.sin(angle) * rDist,
    );
    star.userData.phase = i * 0.95;
    sparkleGroup.add(star);
  }

  rig.root.add(sparkleGroup);
  rig.sparkleGroup = sparkleGroup;
  return rig;
}

export function createWeaponMesh(weaponId: WeaponId, isSparkling = false): WeaponRig {
  const rig = buildBaseWeaponMesh(weaponId);
  return isSparkling ? applySparkleEnhancement(rig) : rig;
}

function buildBaseWeaponMesh(weaponId: WeaponId): WeaponRig {
  const root = new THREE.Group();
  const handleWood = getStdMat('#a16227', 0.78, 0.04);
  const darkGrip = getStdMat('#1e293b', 0.82, 0.12);
  const steelMat = getStdMat('#cbd5e1', 0.22, 0.85);
  const darkIron = getStdMat('#334155', 0.36, 0.72);
  const brassMat = getStdMat('#f59e0b', 0.28, 0.78);
  const warningOrange = getStdMat('#f97316', 0.42, 0.18);
  const crimsonMat = getStdMat('#dc2626', 0.38, 0.22);
  const tealIndustrial = getStdMat('#0d9488', 0.38, 0.28);

  switch (weaponId) {
    case 'hammer': {
      // Lv. 1: Classic chunky carpenter hammer (points +Z / +Y)
      addPart(root, new THREE.CylinderGeometry(0.038, 0.045, 0.64, 8), handleWood, 0, 0.24, 0.06, 0.22, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.052, 0.052, 0.22, 8), darkGrip, 0, 0.02, 0.01, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.14, 0.13, 0.36), steelMat, 0, 0.56, 0.14, 0.22, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.068, 0.068, 0.08, 10), steelMat, 0, 0.54, 0.32, Math.PI / 2 + 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.12, 0.05, 0.14), darkIron, 0, 0.58, -0.04, -0.25, 0, 0);
      return { root };
    }

    case 'crowbar': {
      // Lv. 2: Heavy red forged crowbar with hooked steel tip
      addPart(root, new THREE.CylinderGeometry(0.042, 0.044, 0.82, 8), crimsonMat, 0, 0.32, 0.08, 0.25, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.052, 0.052, 0.24, 8), darkGrip, 0, 0.02, 0.0, 0.25, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.09, 0.12, 0.26), steelMat, 0, 0.72, 0.24, 0.55, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.1, 0.045, 0.16), steelMat, 0, 0.66, 0.36, 1.05, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.08, 0.07, 0.12), darkIron, 0, -0.08, -0.03, -0.35, 0, 0);
      return { root };
    }

    case 'sledgehammer': {
      // Lv. 3: Oversized two-handed demolition sledgehammer
      addPart(root, new THREE.CylinderGeometry(0.048, 0.054, 1.02, 10), handleWood, 0, 0.4, 0.08, 0.22, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.062, 0.062, 0.3, 10), darkGrip, 0, 0.04, 0.0, 0.22, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), brassMat, 0, 0.82, 0.17, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.28, 0.24, 0.52), darkIron, 0, 0.92, 0.22, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.3, 0.26, 0.1), warningOrange, 0, 0.92, 0.22, 0.22, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.14, 0.13, 0.08, 8), steelMat, 0, 0.88, 0.49, Math.PI / 2 + 0.22, 0, 0);
      return { root };
    }

    case 'double_axe': {
      // Lv. 4: Heavy double-bladed fire axe
      addPart(root, new THREE.CylinderGeometry(0.046, 0.052, 1.04, 10), darkGrip, 0, 0.42, 0.08, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.14, 0.22, 0.16), crimsonMat, 0, 0.88, 0.18, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.05, 0.34, 0.32), steelMat, 0, 0.9, 0.34, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.05, 0.34, 0.32), steelMat, 0, 0.86, 0.02, 0.22, 0, 0);
      // Bright bevel edge highlights
      addPart(root, new THREE.BoxGeometry(0.025, 0.38, 0.07), getStdMat('#f8fafc', 0.12, 0.9), 0, 0.92, 0.49, 0.22, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.025, 0.38, 0.07), getStdMat('#f8fafc', 0.12, 0.9), 0, 0.84, -0.13, 0.22, 0, 0);
      return { root };
    }

    case 'chainsaw': {
      // Lv. 5: Giant industrial orange chainsaw with vibrating toothed chain bar
      addPart(root, new THREE.BoxGeometry(0.28, 0.26, 0.46), warningOrange, 0, 0.18, 0.12);
      addPart(root, new THREE.BoxGeometry(0.22, 0.16, 0.18), darkGrip, 0, 0.2, -0.14);
      addPart(root, new THREE.TorusGeometry(0.14, 0.025, 6, 12, Math.PI), darkGrip, 0, 0.31, 0.18);
      addPart(root, new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), darkIron, 0.16, 0.22, 0.06, 0, 0, Math.PI / 2);
      // Long bar + rotating chain rotor
      addPart(root, new THREE.BoxGeometry(0.04, 0.16, 0.82), steelMat, 0, 0.16, 0.72);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.16, 0.72);
      for (let i = -3; i <= 3; i++) {
        addPart(rotor, new THREE.BoxGeometry(0.07, 0.21, 0.06), darkIron, 0, 0, i * 0.11);
      }
      addPart(rotor, new THREE.CylinderGeometry(0.095, 0.095, 0.065, 10), crimsonMat, 0, 0, 0.4, 0, 0, Math.PI / 2);
      root.add(rotor);
      return { root, rotor };
    }

    case 'jackhammer': {
      // Lv. 6: Heavy yellow/black pneumatic jackhammer with reciprocating chisel piston
      addPart(root, new THREE.BoxGeometry(0.32, 0.44, 0.28), brassMat, 0, 0.32, 0.12, 0.25, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.54, 0.07, 0.07), darkGrip, 0, 0.55, 0.08, 0.25, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.09, 0.11, 0.32, 10), darkIron, 0, 0.14, 0.24, 0.25, 0, 0);
      const piston = new THREE.Group();
      piston.position.set(0, 0.02, 0.34);
      addPart(piston, new THREE.CylinderGeometry(0.055, 0.045, 0.56, 8), steelMat, 0, -0.18, 0.05, 0.25, 0, 0);
      addPart(piston, new THREE.ConeGeometry(0.065, 0.18, 6), warningOrange, 0, -0.48, 0.12, Math.PI + 0.25, 0, 0);
      root.add(piston);
      return { root, piston };
    }

    case 'flamethrower': {
      // Lv. 7: Twin-tank industrial flamethrower with animated volumetric flame cone
      addPart(root, new THREE.CylinderGeometry(0.11, 0.11, 0.48, 10), crimsonMat, -0.12, 0.22, -0.05, Math.PI / 2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.11, 0.11, 0.48, 10), crimsonMat, 0.12, 0.22, -0.05, Math.PI / 2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.28, 0.16, 0.52), darkIron, 0, 0.22, 0.24);
      addPart(root, new THREE.CylinderGeometry(0.055, 0.065, 0.56, 10), steelMat, 0, 0.24, 0.62, Math.PI / 2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.085, 0.065, 0.14, 10), brassMat, 0, 0.24, 0.92, Math.PI / 2, 0, 0);
      // Pilot spark tip
      const pilotMat = getStdMat('#fbbf24', 0.1, 0.0, { emissive: '#f97316', emissiveIntensity: 1.4 });
      addPart(root, new THREE.SphereGeometry(0.075, 8, 8), pilotMat, 0, 0.24, 1.0, 0, 0, 0, false);

      const flameCone = new THREE.Group();
      flameCone.position.set(0, 0.24, 1.02);
      const outerFlameMat = new THREE.MeshBasicMaterial({
        color: '#ff5500',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const innerFlameMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.55, 10), outerFlameMat);
      outerCone.rotation.x = Math.PI / 2;
      outerCone.position.z = 0.75;
      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 8), innerFlameMat);
      innerCone.rotation.x = Math.PI / 2;
      innerCone.position.z = 0.52;
      flameCone.add(outerCone);
      flameCone.add(innerCone);
      flameCone.scale.setScalar(0.35);
      root.add(flameCone);
      return { root, flameCone };
    }

    case 'circular_saw': {
      // Lv. 8: High-RPM cyan/steel turbo circular buzzsaw
      addPart(root, new THREE.BoxGeometry(0.24, 0.26, 0.56), getStdMat('#0284c7', 0.32, 0.35), 0, 0.22, 0.15);
      addPart(root, new THREE.BoxGeometry(0.16, 0.18, 0.2), darkGrip, 0, 0.2, -0.14);
      addPart(root, new THREE.CylinderGeometry(0.08, 0.08, 0.22, 10), darkIron, 0, 0.22, 0.45, 0, 0, Math.PI / 2);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.22, 0.68);
      addPart(rotor, new THREE.CylinderGeometry(0.38, 0.38, 0.035, 18), steelMat, 0, 0, 0, 0, 0, Math.PI / 2);
      const cyanGlow = getStdMat('#38bdf8', 0.15, 0.2, { emissive: '#06b6d4', emissiveIntensity: 0.9 });
      addPart(rotor, new THREE.CylinderGeometry(0.14, 0.14, 0.055, 12), cyanGlow, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(rotor, new THREE.BoxGeometry(0.05, 0.1, 0.08), darkIron, 0, Math.sin(a) * 0.39, Math.cos(a) * 0.39, a, 0, 0);
      }
      root.add(rotor);
      return { root, rotor };
    }

    case 'drill': {
      // Lv. 9: Heavy wall-breaker helical mining drill
      addPart(root, new THREE.BoxGeometry(0.32, 0.3, 0.5), tealIndustrial, 0, 0.24, 0.1);
      addPart(root, new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10), darkIron, 0, 0.24, 0.42, Math.PI / 2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.46, 0.08, 0.08), darkGrip, 0, 0.4, 0.1);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.24, 0.55);
      addPart(rotor, new THREE.ConeGeometry(0.22, 0.92, 10), steelMat, 0, 0, 0.45, Math.PI / 2, 0, 0);
      // Spiraled auger collars
      for (let i = 0; i < 4; i++) {
        addPart(
          rotor,
          new THREE.TorusGeometry(0.18 - i * 0.032, 0.028, 6, 12),
          brassMat,
          0,
          0,
          0.14 + i * 0.2,
          0.25,
          0.18,
          i * 0.8,
        );
      }
      root.add(rotor);
      return { root, rotor };
    }

    case 'rocket_launcher': {
      // Lv. 10: Heavy corporate quad-striped rocket launcher with blast flare
      addPart(root, new THREE.CylinderGeometry(0.18, 0.18, 1.15, 12), getStdMat('#3f6212', 0.48, 0.22), 0, 0.26, 0.3, Math.PI / 2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.21, 0.21, 0.16, 12), brassMat, 0, 0.26, 0.85, Math.PI / 2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12), darkIron, 0, 0.26, -0.25, Math.PI / 2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.1, 0.16, 0.22), darkGrip, 0.18, 0.36, 0.35);
      addPart(root, new THREE.ConeGeometry(0.13, 0.28, 8), crimsonMat, 0, 0.26, 0.94, Math.PI / 2, 0, 0);

      const flameCone = new THREE.Group();
      flameCone.position.set(0, 0.26, 1.05);
      const blastMat = new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const blastMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), blastMat);
      flameCone.add(blastMesh);
      flameCone.scale.setScalar(0.01);
      root.add(flameCone);
      return { root, flameCone };
    }

    case 'laser_sword': {
      // Lv. 11: Overcharged hyper-plasma laser sword
      addPart(root, new THREE.CylinderGeometry(0.055, 0.065, 0.34, 10), darkIron, 0, 0.16, 0.04, 0.18, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.26, 0.07, 0.12), steelMat, 0, 0.34, 0.08, 0.18, 0, 0);
      const glowBlade = new THREE.Group();
      glowBlade.position.set(0, 0.38, 0.1);
      glowBlade.rotation.x = 0.18;
      const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const auraMat = new THREE.MeshBasicMaterial({
        color: '#c026d3',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      });
      addPart(glowBlade, new THREE.CylinderGeometry(0.036, 0.042, 1.15, 8), coreMat, 0, 0.58, 0, 0, 0, 0, false);
      addPart(glowBlade, new THREE.CylinderGeometry(0.085, 0.095, 1.18, 10), auraMat, 0, 0.58, 0, 0, 0, 0, false);
      root.add(glowBlade);
      return { root, glowBlade };
    }

    case 'seismic_maul': {
      // Lv. 12+: Colossal cosmic seismic maul with spinning plasma core
      addPart(root, new THREE.CylinderGeometry(0.055, 0.065, 1.18, 10), darkGrip, 0, 0.45, 0.08, 0.2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.36, 0.32, 0.64), darkIron, 0, 1.05, 0.24, 0.2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.39, 0.34, 0.18), crimsonMat, 0, 1.05, 0.24, 0.2, 0, 0);
      const plasmaMat = getStdMat('#38bdf8', 0.1, 0.1, { emissive: '#38bdf8', emissiveIntensity: 1.5 });
      addPart(root, new THREE.CylinderGeometry(0.18, 0.16, 0.1, 8), plasmaMat, 0, 1.0, 0.58, Math.PI / 2 + 0.2, 0, 0, false);
      addPart(root, new THREE.CylinderGeometry(0.18, 0.16, 0.1, 8), plasmaMat, 0, 1.1, -0.1, Math.PI / 2 + 0.2, 0, 0, false);

      const rotor = new THREE.Group();
      rotor.position.set(0, 1.05, 0.24);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85 });
      addPart(rotor, new THREE.TorusGeometry(0.34, 0.035, 8, 16), ringMat, 0, 0, 0, 0, 0, 0, false);
      addPart(rotor, new THREE.OctahedronGeometry(0.16, 0), plasmaMat, 0, 0.26, 0, 0, 0, 0, false);
      root.add(rotor);
      return { root, rotor, glowBlade: rotor };
    }

    case 'sonic_hammer': {
      // Lv. 13: Acoustic resonant sonic hammer with cyan speaker dishes & sound ring
      addPart(root, new THREE.CylinderGeometry(0.052, 0.06, 1.06, 10), darkIron, 0, 0.42, 0.08, 0.2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.066, 0.066, 0.26, 10), darkGrip, 0, 0.04, 0.0, 0.2, 0, 0);
      const sonicBlue = getStdMat('#0284c7', 0.26, 0.6);
      const sonicEmit = getStdMat('#38bdf8', 0.12, 0.2, { emissive: '#0ea5e9', emissiveIntensity: 1.35 });
      addPart(root, new THREE.BoxGeometry(0.32, 0.28, 0.56), sonicBlue, 0, 0.96, 0.22, 0.2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.22, 0.15, 0.12, 14), sonicEmit, 0, 0.9, 0.52, Math.PI / 2 + 0.2, 0, 0, false);
      addPart(root, new THREE.CylinderGeometry(0.22, 0.15, 0.12, 14), sonicEmit, 0, 1.02, -0.08, -Math.PI / 2 + 0.2, 0, 0, false);
      const glowBlade = new THREE.Group();
      glowBlade.position.set(0, 0.96, 0.22);
      const waveMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.85, depthWrite: false });
      addPart(glowBlade, new THREE.TorusGeometry(0.28, 0.028, 8, 18), waveMat, 0, 0, 0.36, 0.2, 0, 0, false);
      addPart(glowBlade, new THREE.TorusGeometry(0.36, 0.022, 8, 18), waveMat, 0, 0, 0.46, 0.2, 0, 0, false);
      root.add(glowBlade);
      return { root, glowBlade };
    }

    case 'hydraulic_ram': {
      // Lv. 14: Heavy industrial yellow/steel hydraulic battering ram with dual cylinders
      addPart(root, new THREE.BoxGeometry(0.32, 0.26, 0.62), brassMat, 0, 0.26, 0.18);
      addPart(root, new THREE.BoxGeometry(0.46, 0.07, 0.08), darkGrip, 0, 0.42, 0.05);
      addPart(root, new THREE.CylinderGeometry(0.065, 0.065, 0.54, 10), warningOrange, -0.1, 0.26, 0.48, Math.PI / 2, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.065, 0.065, 0.54, 10), warningOrange, 0.1, 0.26, 0.48, Math.PI / 2, 0, 0);
      const piston = new THREE.Group();
      piston.position.set(0, 0.26, 0.72);
      addPart(piston, new THREE.CylinderGeometry(0.055, 0.055, 0.46, 10), steelMat, 0, 0, 0.16, Math.PI / 2, 0, 0);
      addPart(piston, new THREE.BoxGeometry(0.36, 0.3, 0.16), darkIron, 0, 0, 0.42);
      addPart(piston, new THREE.BoxGeometry(0.28, 0.22, 0.06), crimsonMat, 0, 0, 0.51);
      root.add(piston);
      return { root, piston };
    }

    case 'vibro_katana': {
      // Lv. 15: Sleek neon-emerald vibrating high-frequency katana
      addPart(root, new THREE.CylinderGeometry(0.042, 0.048, 0.38, 10), darkGrip, 0, 0.18, 0.04, 0.16, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12), brassMat, 0, 0.37, 0.07, 0.16, 0, 0);
      const glowBlade = new THREE.Group();
      glowBlade.position.set(0, 0.39, 0.08);
      glowBlade.rotation.x = 0.16;
      const bladeSteel = getStdMat('#ecfdf5', 0.14, 0.88);
      const neonEdge = new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.92, depthWrite: false });
      addPart(glowBlade, new THREE.BoxGeometry(0.036, 1.24, 0.11), bladeSteel, 0, 0.62, 0, 0, 0, 0, true);
      addPart(glowBlade, new THREE.BoxGeometry(0.018, 1.28, 0.05), neonEdge, 0, 0.64, 0.065, 0, 0, 0, false);
      addPart(glowBlade, new THREE.ConeGeometry(0.055, 0.18, 4), neonEdge, 0, 1.32, 0.02, 0, Math.PI / 4, 0, false);
      root.add(glowBlade);
      return { root, glowBlade };
    }

    case 'plasma_cannon': {
      // Lv. 16: Twin-coil futuristic violet plasma cannon with glowing energy blast
      const violetMetal = getStdMat('#5b21b6', 0.28, 0.55);
      const plasmaCore = getStdMat('#c084fc', 0.1, 0.1, { emissive: '#8b5cf6', emissiveIntensity: 1.5 });
      addPart(root, new THREE.BoxGeometry(0.32, 0.28, 0.72), darkIron, 0, 0.24, 0.2);
      addPart(root, new THREE.CylinderGeometry(0.14, 0.16, 0.68, 12), violetMetal, 0, 0.28, 0.64, Math.PI / 2, 0, 0);
      for (let i = 0; i < 3; i++) {
        addPart(root, new THREE.TorusGeometry(0.17, 0.028, 8, 16), plasmaCore, 0, 0.28, 0.44 + i * 0.2, 0, 0, 0, false);
      }
      const flameCone = new THREE.Group();
      flameCone.position.set(0, 0.28, 1.02);
      const plasmaOuter = new THREE.MeshBasicMaterial({ color: '#8b5cf6', transparent: true, opacity: 0.72, depthWrite: false });
      const plasmaInner = new THREE.MeshBasicMaterial({ color: '#e9d5ff', transparent: true, opacity: 0.92, depthWrite: false });
      const pOuter = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.35, 10), plasmaOuter);
      pOuter.rotation.x = Math.PI / 2;
      pOuter.position.z = 0.65;
      const pInner = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), plasmaInner);
      flameCone.add(pOuter);
      flameCone.add(pInner);
      flameCone.scale.setScalar(0.32);
      root.add(flameCone);
      return { root, flameCone };
    }

    case 'cryo_disruptor': {
      // Lv. 17: Cryogenic frost-blue disruptor with ice tank & crystalline jet
      const cryoTank = getStdMat('#0891b2', 0.22, 0.45);
      const frostCrystal = getStdMat('#cffafe', 0.12, 0.15, { emissive: '#22d3ee', emissiveIntensity: 1.25 });
      addPart(root, new THREE.CylinderGeometry(0.14, 0.14, 0.56, 12), cryoTank, 0, 0.24, 0.05, Math.PI / 2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.28, 0.22, 0.46), steelMat, 0, 0.26, 0.46);
      addPart(root, new THREE.CylinderGeometry(0.12, 0.09, 0.26, 8), frostCrystal, 0, 0.26, 0.8, Math.PI / 2, 0, 0, false);
      addPart(root, new THREE.OctahedronGeometry(0.13, 0), frostCrystal, -0.14, 0.36, 0.52, 0.3, 0.4, 0, false);
      addPart(root, new THREE.OctahedronGeometry(0.13, 0), frostCrystal, 0.14, 0.36, 0.52, -0.3, -0.4, 0, false);

      const flameCone = new THREE.Group();
      flameCone.position.set(0, 0.26, 0.96);
      const iceMist = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.72, depthWrite: false });
      const iceCore = new THREE.MeshBasicMaterial({ color: '#ecfeff', transparent: true, opacity: 0.9, depthWrite: false });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.45, 6), iceMist);
      cone.rotation.x = Math.PI / 2;
      cone.position.z = 0.7;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), iceCore);
      flameCone.add(cone);
      flameCone.add(shard);
      flameCone.scale.setScalar(0.32);
      root.add(flameCone);
      return { root, flameCone };
    }

    case 'gravity_maul': {
      // Lv. 18: Obsidian & indigo gravity maul with orbiting anti-gravity ring
      const obsidianMat = getStdMat('#1e1b4b', 0.25, 0.78);
      const gravCore = getStdMat('#818cf8', 0.1, 0.2, { emissive: '#6366f1', emissiveIntensity: 1.55 });
      addPart(root, new THREE.CylinderGeometry(0.056, 0.064, 1.18, 10), darkGrip, 0, 0.46, 0.08, 0.2, 0, 0);
      addPart(root, new THREE.BoxGeometry(0.38, 0.34, 0.62), obsidianMat, 0, 1.04, 0.24, 0.2, 0, 0);
      addPart(root, new THREE.OctahedronGeometry(0.24, 0), gravCore, 0, 1.04, 0.24, 0.2, 0, 0, false);

      const rotor = new THREE.Group();
      rotor.position.set(0, 1.04, 0.24);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#a5b4fc', transparent: true, opacity: 0.88, depthWrite: false });
      addPart(rotor, new THREE.TorusGeometry(0.42, 0.032, 8, 20), ringMat, 0, 0, 0, Math.PI * 0.25, 0.3, 0, false);
      addPart(rotor, new THREE.TorusGeometry(0.34, 0.024, 8, 18), ringMat, 0, 0, 0, -Math.PI * 0.3, 0, 0.4, false);
      root.add(rotor);
      return { root, rotor, glowBlade: rotor };
    }

    case 'emp_pulverizer': {
      // Lv. 19: High-voltage copper/gold Tesla coil rotor mace
      const copperMat = getStdMat('#d97706', 0.22, 0.88);
      const voltMat = getStdMat('#38bdf8', 0.1, 0.1, { emissive: '#38bdf8', emissiveIntensity: 1.6 });
      addPart(root, new THREE.CylinderGeometry(0.05, 0.06, 0.96, 10), darkGrip, 0, 0.38, 0.06, 0.18, 0, 0);
      addPart(root, new THREE.CylinderGeometry(0.16, 0.14, 0.46, 12), copperMat, 0, 0.84, 0.16, 0.18, 0, 0);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.92, 0.18);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addPart(rotor, new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), brassMat, Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24, 0, 0, 0);
        addPart(rotor, new THREE.SphereGeometry(0.075, 8, 8), voltMat, Math.cos(a) * 0.24, 0.22, Math.sin(a) * 0.24, 0, 0, 0, false);
      }
      addPart(rotor, new THREE.TorusGeometry(0.28, 0.025, 8, 18), voltMat, 0, 0.16, 0, Math.PI / 2, 0, 0, false);
      root.add(rotor);
      return { root, rotor };
    }

    case 'orbital_laser': {
      // Lv. 20: Gold/ruby pocket orbital beam projector with rotating focusing prism & crimson-gold beam
      const goldArmor = getStdMat('#f59e0b', 0.18, 0.88);
      const rubyLens = getStdMat('#f43f5e', 0.1, 0.2, { emissive: '#e11d48', emissiveIntensity: 1.6 });
      addPart(root, new THREE.BoxGeometry(0.36, 0.3, 0.68), darkIron, 0, 0.26, 0.18);
      addPart(root, new THREE.BoxGeometry(0.4, 0.18, 0.46), goldArmor, 0, 0.3, 0.44);
      addPart(root, new THREE.CylinderGeometry(0.16, 0.2, 0.42, 12), rubyLens, 0, 0.28, 0.78, Math.PI / 2, 0, 0, false);

      const rotor = new THREE.Group();
      rotor.position.set(0, 0.28, 0.96);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        addPart(rotor, new THREE.BoxGeometry(0.06, 0.16, 0.18), goldArmor, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0, 0, 0, a);
      }
      root.add(rotor);

      const flameCone = new THREE.Group();
      flameCone.position.set(0, 0.28, 1.06);
      const beamOuter = new THREE.MeshBasicMaterial({ color: '#f43f5e', transparent: true, opacity: 0.76, depthWrite: false });
      const beamCore = new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.95, depthWrite: false });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.08, 1.65, 10), beamOuter);
      outer.rotation.x = Math.PI / 2;
      outer.position.z = 0.8;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.04, 1.7, 8), beamCore);
      core.rotation.x = Math.PI / 2;
      core.position.z = 0.82;
      flameCone.add(outer);
      flameCone.add(core);
      flameCone.scale.setScalar(0.34);
      root.add(flameCone);
      return { root, rotor, flameCone };
    }
  }
}

