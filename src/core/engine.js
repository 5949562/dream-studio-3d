import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { isMobileInit, QUALITY_TIERS, state } from './state.js';

export const container = document.getElementById('canvas-container');

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07090f);
scene.fog = new THREE.FogExp2(0x07090f, 0.014);

export const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.05, 95);
camera.rotation.order = 'YXZ';
camera.position.set(0, 4.1, 5.8);

export const renderer = new THREE.WebGLRenderer({
  antialias: !isMobileInit,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_TIERS[state.quality].maxDpr));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Non-negotiable performance guard: shadow map updates on demand only
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

export function markShadowsDirty() {
  renderer.shadowMap.needsUpdate = true;
}

export function captureViewportJpeg(maxWidth = 960, quality = 0.82) {
  if (QUALITY_TIERS[state.quality].bloom) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
  const src = renderer.domElement;
  const srcW = src.width || 1;
  const srcH = src.height || 1;
  const scale = srcW > maxWidth ? maxWidth / srcW : 1;
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');
  ctx.drawImage(src, 0, 0, width, height);
  const dataUrl = offscreen.toDataURL('image/jpeg', quality);
  return {
    dataUrl,
    base64: dataUrl.split(',')[1],
    mimeType: 'image/jpeg',
    width,
    height,
  };
}

export const maxAniso = renderer.capabilities.getMaxAnisotropy();

// Pre-baked PMREM Environment Maps (Closed Studio + Day / Sunset / Night)
// Baked ONCE at startup so switching time of day / window state runs at 60 FPS with zero runtime PMREM cost
function bakeStudioEnvVariant(pmrem, variant) {
  const envScene = new THREE.Scene();
  const bgMap = {
    studioClosed: '#0b0e16',
    day:          '#1e2e44',
    sunset:       '#1f1522',
    night:        '#070b17',
  };
  envScene.background = new THREE.Color(bgMap[variant] || '#0b0e16');

  const addPanel = (w, h, col, mult, pos, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(mult),
        side: THREE.DoubleSide,
      })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    envScene.add(m);
  };

  const baseScale = variant === 'day' ? 0.95 : variant === 'sunset' ? 0.85 : 1.0;
  addPanel(14, 2.6, '#fffaf0', 2.8 * baseScale, [0, 9, -2], [Math.PI / 2, 0, 0]);
  addPanel(14, 2.2, '#eef6ff', 2.2 * baseScale, [0, 9, 3.5], [Math.PI / 2, 0, 0]);
  addPanel(6, 10, '#fff4e0', 1.7 * baseScale, [10, 2, 4], [0, -Math.PI / 2.6, 0]);
  addPanel(6, 10, '#dbeafe', 1.5 * baseScale, [-10, 2, 4], [0, Math.PI / 2.6, 0]);
  addPanel(4, 8, '#f3d49b', 1.8 * baseScale, [8, 2, -8], [0, -Math.PI * 0.7, 0]);
  addPanel(4, 8, '#7dd3fc', 1.4 * baseScale, [-8, 2, -8], [0, Math.PI * 0.7, 0]);

  // Slim warm/cool rim-highlight strips for metallic knobs & curved glass edges
  addPanel(0.48, 9.5, '#ffe6b8', 3.4 * baseScale, [6.5, 3.2, 1.5], [0, -Math.PI / 2.2, 0]);
  addPanel(0.48, 9.5, '#bae6fd', 2.8 * baseScale, [-6.5, 3.2, -1.5], [0, Math.PI / 2.2, 0]);

  if (variant === 'day') {
    addPanel(14, 10, '#bde3ff', 3.4, [11, 4, -1], [0, -Math.PI / 2, 0]);
    addPanel(4.2, 4.2, '#fff9e6', 6.5, [10.5, 6.2, -2.0], [0, -Math.PI / 2, 0]);
    addPanel(12, 8, '#a8d0f5', 1.6, [-11, 3, -1], [0, Math.PI / 2, 0]);
  } else if (variant === 'sunset') {
    addPanel(14, 9, '#ff8e4a', 3.6, [11, 2.8, -1.2], [0, -Math.PI / 2, 0]);
    addPanel(4.5, 3.8, '#ffd485', 6.8, [10.6, 2.2, -2.5], [0, -Math.PI / 2, 0]);
    addPanel(14, 6, '#394680', 1.6, [0, 8.5, 0], [Math.PI / 2, 0, 0]);
    addPanel(10, 8, '#4a5588', 1.2, [-11, 2.5, 0], [0, Math.PI / 2, 0]);
  } else if (variant === 'night') {
    addPanel(14, 10, '#1e356b', 2.2, [11, 3.5, -1], [0, -Math.PI / 2, 0]);
    addPanel(3.0, 3.0, '#b5d2ff', 3.4, [10.6, 5.5, -1.6], [0, -Math.PI / 2, 0]);
    addPanel(10, 2.4, '#f5c26b', 1.5, [10.8, 0.8, -0.8], [0, -Math.PI / 2, 0]);
  }

  const envTex = pmrem.fromScene(envScene, 0.032).texture;
  envScene.traverse(c => {
    if (c.isMesh) {
      c.geometry.dispose();
      c.material.dispose();
    }
  });
  return envTex;
}

const _pmrem = new THREE.PMREMGenerator(renderer);
_pmrem.compileEquirectangularShader();

export const envMaps = {
  studioClosed: bakeStudioEnvVariant(_pmrem, 'studioClosed'),
  day:          bakeStudioEnvVariant(_pmrem, 'day'),
  sunset:       bakeStudioEnvVariant(_pmrem, 'sunset'),
  night:        bakeStudioEnvVariant(_pmrem, 'night'),
};
_pmrem.dispose();

RectAreaLightUniformsLib.init();
scene.environment = envMaps.day;
scene.environmentIntensity = 0.96;

export const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
export const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.35,
  0.88
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

export const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.06;
orbitControls.maxPolarAngle = Math.PI * 0.495;
orbitControls.minDistance = 0.42;
orbitControls.maxDistance = 12;
orbitControls.target.set(0, 1.0, -0.5);
