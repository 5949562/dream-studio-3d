import * as THREE from 'three';
import {
  createWalnutFloorPBR,
  createCarbonDeskPBR,
  createLeatherPBR,
  createAcousticFoamPBR,
  createWalnutWoodPBR,
  createWallPlasterPBR,
  createCeilingTilePBR,
  createAcousticRugPBR,
  createBlackGranitePBR,
  aoRectTex,
  aoRoundTex,
} from './textures.js';

// Stage 2: PBR Texture Sets with Normal + Roughness Maps
const walnutFloorPbr = createWalnutFloorPBR();
const carbonDeskPbr  = createCarbonDeskPBR();
const leatherPbr     = createLeatherPBR();
const foamPbr        = createAcousticFoamPBR();
const woodPbr        = createWalnutWoodPBR();
const wallPbr        = createWallPlasterPBR();
const ceilingPbr     = createCeilingTilePBR();
const acousticRugPbr = createAcousticRugPBR();
const granitePbr     = createBlackGranitePBR();

const normalMappedMaterials = [];
function registerNormalMat(mat) {
  if (mat && mat.normalMap && mat.normalScale) {
    mat.userData.baseNormalScale = mat.normalScale.clone();
    normalMappedMaterials.push(mat);
  }
  return mat;
}

export const floorMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: walnutFloorPbr.map,
  normalMap: walnutFloorPbr.normalMap,
  normalScale: new THREE.Vector2(0.55, 0.55),
  roughnessMap: walnutFloorPbr.roughnessMap,
  roughness: 1.0, // true physical roughness via roughnessMap (~0.26..0.37 planks, ~0.85 grooves)
  metalness: 0.08,
}));

export const carbonDeskMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: carbonDeskPbr.map,
  normalMap: carbonDeskPbr.normalMap,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughnessMap: carbonDeskPbr.roughnessMap,
  roughness: 1.0, // modulated by roughnessMap (~0.36..0.57 for crisp LG OLED spill reflection)
  metalness: 0.24,
}));

export const leatherMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: leatherPbr.map,
  normalMap: leatherPbr.normalMap,
  normalScale: new THREE.Vector2(0.65, 0.65),
  roughnessMap: leatherPbr.roughnessMap,
  roughness: 1.0,
  metalness: 0.06,
}));

export const foamMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: foamPbr.map,
  normalMap: foamPbr.normalMap,
  normalScale: new THREE.Vector2(1.1, 1.1),
  roughnessMap: foamPbr.roughnessMap,
  roughness: 1.0,
  metalness: 0.02,
}));

export const woodMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: woodPbr.map,
  normalMap: woodPbr.normalMap,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughnessMap: woodPbr.roughnessMap,
  roughness: 1.0,
  metalness: 0.06,
}));

export const wallMat = registerNormalMat(new THREE.MeshStandardMaterial({
  color: 0x20242e,
  normalMap: wallPbr.normalMap,
  normalScale: new THREE.Vector2(0.28, 0.28),
  roughnessMap: wallPbr.roughnessMap,
  roughness: 0.96,
  metalness: 0.04,
}));

export const ceilMat = registerNormalMat(new THREE.MeshStandardMaterial({
  color: 0x181c26,
  normalMap: ceilingPbr.normalMap,
  normalScale: new THREE.Vector2(0.22, 0.22),
  roughnessMap: ceilingPbr.roughnessMap,
  roughness: 1.0,
  metalness: 0.02,
}));

export const acousticRugMat = registerNormalMat(new THREE.MeshStandardMaterial({
  map: acousticRugPbr.map,
  normalMap: acousticRugPbr.normalMap,
  normalScale: new THREE.Vector2(0.35, 0.35),
  roughnessMap: acousticRugPbr.roughnessMap,
  roughness: 1.0,
  metalness: 0.02,
}));

export const matteBlack = new THREE.MeshStandardMaterial({
  color: 0x161922,
  roughness: 0.45,
  metalness: 0.38,
});

export const brushedAlum = new THREE.MeshStandardMaterial({
  color: 0x38404f,
  roughness: 0.26,
  metalness: 0.85,
});

export const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.14,
  metalness: 0.96,
});

export const champagneGoldMat = new THREE.MeshStandardMaterial({
  color: 0xd5be91,
  roughness: 0.22,
  metalness: 0.92,
});

export const baseboardMat = new THREE.MeshStandardMaterial({
  color: 0x1c1715,
  roughness: 0.42,
  metalness: 0.16,
});

export const blackGraniteMat = new THREE.MeshPhysicalMaterial({
  map: granitePbr.map,
  roughnessMap: granitePbr.roughnessMap,
  roughness: 0.55, // polished dark black granite via roughnessMap
  metalness: 0.18,
  clearcoat: 0.85,
  clearcoatRoughness: 0.12,
});

export const cableMat = new THREE.MeshStandardMaterial({
  color: 0x111319,
  roughness: 0.62,
  metalness: 0.15,
});

export const audiophileCableMat = new THREE.MeshStandardMaterial({
  color: 0x1b202e,
  roughness: 0.46,
  metalness: 0.32,
});

// Neon / Underglow / Cove shared animated materials
export const neonMat = new THREE.MeshStandardMaterial({
  color: 0xa855f7,
  emissive: 0xa855f7,
  emissiveIntensity: 0.1,
  roughness: 0.15,
});

export const underglowMat = new THREE.MeshStandardMaterial({
  color: 0x06b6d4,
  emissive: 0x06b6d4,
  emissiveIntensity: 0.25,
  roughness: 0.2,
});

export const coveMat = new THREE.MeshStandardMaterial({
  color: 0xffd2a6,
  emissive: 0xffb36b,
  emissiveIntensity: 1.25,
});

export const downlightLensMat = new THREE.MeshStandardMaterial({
  color: 0xfff3de,
  emissive: 0xffdca8,
  emissiveIntensity: 1.4,
  roughness: 0.22,
});

export const lgLedMat = new THREE.MeshStandardMaterial({
  color: 0xc084fc,
  emissive: 0xa855f7,
  emissiveIntensity: 2.2,
  roughness: 0.2,
});

export const lgLedInnerMat = new THREE.MeshStandardMaterial({
  color: 0x9b72cf,
  emissive: 0x7c3aed,
  emissiveIntensity: 0.65,
  roughness: 0.35,
});

// Dynamic RGB material hook lists for mounted custom GLB assets (monitor rear hex & G915 X keys)
export const customMonitorRgbMats = [];
export const customKeyboardRgbMats = [];

// Stage 2: Dual Contact AO Grounding Helper (Zero Z-fighting via polygonOffset)
const contactAoGeo = new THREE.PlaneGeometry(1, 1);
const detailAoMeshes = [];

export function addContactAO(parent, width, depth, x = 0, z = 0, y = 0.0022, opacity = 0.72, rotY = 0, opts = {}) {
  const {
    shape = 'rect',
    isDetail = false,
    polyOffset = -2,
    renderOrder = 1,
  } = opts;

  const mat = new THREE.MeshBasicMaterial({
    map: shape === 'round' ? aoRoundTex : aoRectTex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: polyOffset,
    polygonOffsetUnits: polyOffset,
  });
  const mesh = new THREE.Mesh(contactAoGeo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = -rotY;
  mesh.scale.set(width, depth, 1);
  mesh.position.set(x, y, z);
  mesh.renderOrder = renderOrder;
  parent.add(mesh);

  if (isDetail) detailAoMeshes.push(mesh);
  return mesh;
}

// Runtime quality-tier downgrade without toggling material.normalMap = null (zero shader recompile!)
export function applyMaterialQualityTier(tier) {
  const isPerf = tier === 'perf';
  for (let i = 0; i < normalMappedMaterials.length; i++) {
    const mat = normalMappedMaterials[i];
    if (isPerf) {
      mat.normalScale.set(0, 0);
    } else if (mat.userData.baseNormalScale) {
      mat.normalScale.copy(mat.userData.baseNormalScale);
    }
  }
  for (let i = 0; i < detailAoMeshes.length; i++) {
    detailAoMeshes[i].visible = !isPerf;
  }
}

// Helper for smooth routed cables (Stage 3)
export function addCable(parent, points, radius = 0.0085, mat = cableMat, segments = 18) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  const mesh = new THREE.Mesh(geo, mat);
  parent.add(mesh);
  return mesh;
}
