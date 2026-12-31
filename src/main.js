import './style.css';
import * as THREE from 'three';
import {
  scene,
  camera,
  renderer,
  composer,
  orbitControls,
  markShadowsDirty,
} from './core/engine.js';
import { state, QUALITY_TIERS, WORKLOADS } from './core/state.js';
import { customSlots } from './core/slots.js';
import { updateLGScreen, updateAIOLcd } from './core/textures.js';
import {
  neonMat,
  underglowMat,
  coveMat,
  lgLedMat,
  customMonitorRgbMats,
  customKeyboardRgbMats,
} from './core/materials.js';
import { buildRoom } from './scene/room.js';
import { createLighting } from './scene/lighting.js';
import { buildCenterDesk } from './scene/centerDesk.js';
import { buildPcWorkstation } from './scene/pcWorkstation.js';
import { buildMusicZone } from './scene/musicZone.js';
import { buildAudioStage } from './scene/audioStage.js';
import { buildRearZone } from './scene/rearZone.js';
import { createFpsControls } from './systems/fpsControls.js';
import { createGlbManager } from './systems/glbManager.js';
import { createGeminiStudio } from './systems/geminiStudio.js';
import { setupControls } from './ui/controls.js';

// =========================================================
// 1. ASSEMBLE 3D STUDIO ARCHITECTURE, LIGHTING & EQUIPMENT
// =========================================================
const roomRefs = buildRoom();
const lighting = createLighting(roomRefs);
const centerDeskRefs = buildCenterDesk();
const pcRefs = buildPcWorkstation();
const musicRefs = buildMusicZone();
const audioStageRefs = buildAudioStage();
const rearRefs = buildRearZone();

let lastScreenUpdateMs = -9999;
let screenForceDirty = true;

// =========================================================
// 2. WIRE UI, FPS ROAMING & GLB ASSET MANAGER
// =========================================================
const ui = setupControls({
  lighting,
  centerDeskRefs,
  pcRefs,
  musicRefs,
  audioStageRefs,
  onMarkScreenDirty: () => { screenForceDirty = true; },
});

const fpsControls = createFpsControls({
  onCancelCamAnim: () => ui.setCamAnim(null),
  onSetDrawerVisible: vis => ui.setDrawerVisible(vis),
  onToggleWindow: () => ui.toggleWindowOpen(),
});
ui.attachFpsControls(fpsControls);

const glbManager = createGlbManager({
  onStartCamAnim: anim => ui.setCamAnim(anim),
  onClearKeys: () => fpsControls.clearAllKeys(),
  onExitFps: () => fpsControls.setNavMode('orbit'),
  onApplyRgbTheme: t => ui.applyRgbTheme(t),
  onSetRoomMode: m => ui.setRoomMode(m),
  onSetWindowOpen: (open, silent) => ui.setWindowOpen(open, silent),
  onSetTimeOfDay: (tod, silent) => ui.setTimeOfDay(tod, silent),
  onSetScreenMode: m => ui.setScreenMode(m),
  centerDeskRefs,
});

createGeminiStudio({ ui, pcRefs, customSlots });

// =========================================================
// 3. MAIN ANIMATION LOOP (60 FPS OPTIMIZED)
// =========================================================
const clock = new THREE.Clock();
const tmpVec = new THREE.Vector3();
const vuLEl = document.getElementById('vu-l');
const vuREl = document.getElementById('vu-r');
const fpsBadgeDesk = document.getElementById('fps-badge');
const fpsBadgeMob = document.getElementById('fps-badge-m');

let labelsWereVisible = false;
let fpsFrames = 0;
let fpsLastSampleMs = performance.now();

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) {
    clock.getDelta();
    return;
  }

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  const nowMs = performance.now();

  // Lightweight FPS telemetry
  fpsFrames++;
  if (nowMs - fpsLastSampleMs >= 600) {
    const fps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastSampleMs));
    if (fpsBadgeDesk) fpsBadgeDesk.textContent = `${fps} FPS`;
    if (fpsBadgeMob) fpsBadgeMob.textContent = `${fps}fps`;
    fpsFrames = 0;
    fpsLastSampleMs = nowMs;
  }

  // Camera Orbit / FPS Navigation
  if (state.navMode === 'orbit') {
    const camAnim = ui.getCamAnim();
    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 1.7);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      orbitControls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) ui.setCamAnim(null);
    }
    orbitControls.update();
  } else {
    fpsControls.updateFpsMovement(dt, elapsed);
  }

  // PC Forward Layered Explode (11 Layers) + On-Demand Shadow Update
  const prevExp = state.explodeCurrent;
  if (Math.abs(state.explodeTarget - state.explodeCurrent) > 0.0005) {
    state.explodeCurrent += (state.explodeTarget - state.explodeCurrent) * Math.min(1, dt * 7.5);
    if (Math.abs(state.explodeTarget - state.explodeCurrent) < 0.001) {
      state.explodeCurrent = state.explodeTarget;
    }
    lighting.pcShowcaseLight.intensity = 1.25 + state.explodeCurrent * 1.45;
    pcRefs.glassMat.opacity = 0.22 * (1 - state.explodeCurrent * 0.65);
    for (let i = 0; i < pcRefs.pcParts.length; i++) {
      const p = pcRefs.pcParts[i];
      p.mesh.position.copy(p.basePos).addScaledVector(p.explodeOffset, state.explodeCurrent);
    }
    if (Math.abs(state.explodeCurrent - prevExp) > 0.002) markShadowsDirty();
  }

  // Zero-Thrash Floating 3D Part Labels
  const pcReplacedByGlb = Boolean(customSlots.pc && customSlots.pc.customGroups.length > 0);
  const shouldShowLabels =
    !pcReplacedByGlb &&
    state.explodeCurrent > 0.25 &&
    state.showLabels &&
    !document.body.classList.contains('ui-clean');
  if (shouldShowLabels) {
    labelsWereVisible = true;
    const lblOp = String(Math.min(1, (state.explodeCurrent - 0.25) * 2));
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (let idx = 0; idx < pcRefs.pcParts.length; idx++) {
      const lbl = ui.partLabelEls[idx];
      pcRefs.pcParts[idx].mesh.getWorldPosition(tmpVec);
      tmpVec.project(camera);
      if (tmpVec.z < 1) {
        lbl.style.left = `${(tmpVec.x * 0.5 + 0.5) * vw}px`;
        lbl.style.top = `${(-tmpVec.y * 0.5 + 0.5) * vh - 10}px`;
        lbl.style.opacity = lblOp;
      } else {
        lbl.style.opacity = '0';
      }
    }
  } else if (labelsWereVisible) {
    labelsWereVisible = false;
    for (let idx = 0; idx < ui.partLabelEls.length; idx++) {
      ui.partLabelEls[idx].style.opacity = '0';
    }
  }

  // Fans & Airflow Simulation
  const wl = WORKLOADS[state.workload];
  for (let i = 0; i < pcRefs.spinningFans.length; i++) {
    const f = pcRefs.spinningFans[i];
    f.mesh.rotation[f.axis] += dt * wl.fanSpeed * f.dir;
  }
  const posArr = pcRefs.flowGeo.attributes.position.array;
  const colArr = pcRefs.flowGeo.attributes.color.array;
  for (let i = 0; i < pcRefs.flowCount; i++) {
    posArr[i * 3 + 1] += dt * 0.18 * wl.flowSpeed;
    posArr[i * 3 + 2] -= dt * 0.12 * wl.flowSpeed;
    if (posArr[i * 3 + 1] > 0.50 || posArr[i * 3 + 2] < -0.24) {
      posArr[i * 3] = (Math.random() - 0.5) * 0.16;
      posArr[i * 3 + 1] = 0.07;
      posArr[i * 3 + 2] = 0.22;
    }
    const heat = THREE.MathUtils.clamp((posArr[i * 3 + 1] - 0.08) / 0.40, 0, 1);
    colArr[i * 3] = 0.15 + heat * 0.85;
    colArr[i * 3 + 1] = 0.75 - heat * 0.45;
    colArr[i * 3 + 2] = 1.0 - heat * 0.9;
  }
  pcRefs.flowGeo.attributes.position.needsUpdate = true;
  pcRefs.flowGeo.attributes.color.needsUpdate = true;

  // NAS Trays
  const targetZ = state.nasOpen ? -0.17 : -0.04;
  if (rearRefs.nasTrays.length && Math.abs(targetZ - rearRefs.nasTrays[0].position.z) > 0.0005) {
    const k = Math.min(1, dt * 8);
    for (let i = 0; i < rearRefs.nasTrays.length; i++) {
      rearRefs.nasTrays[i].position.z += (targetZ - rearRefs.nasTrays[i].position.z) * k;
    }
  }

  // Motorized 3-Leaf Acoustic Window Shutter Smooth Glide + Window Lighting Sync
  const prevWin = state.windowOpenCurrent;
  if (Math.abs(state.windowOpenTarget - state.windowOpenCurrent) > 0.0005) {
    state.windowOpenCurrent += (state.windowOpenTarget - state.windowOpenCurrent) * Math.min(1, dt * 4.5);
    if (Math.abs(state.windowOpenTarget - state.windowOpenCurrent) < 0.001) {
      state.windowOpenCurrent = state.windowOpenTarget;
    }
    for (let i = 0; i < roomRefs.shutterLeaves.length; i++) {
      const leaf = roomRefs.shutterLeaves[i];
      leaf.group.position.z = THREE.MathUtils.lerp(leaf.closedZ, leaf.openZ, state.windowOpenCurrent);
    }
    if (Math.abs(state.windowOpenCurrent - prevWin) > 0.0001) {
      lighting.applyWindowAndTimeLighting();
    }
  }
  if (state.windowOpenCurrent > 0.02 && state.timeOfDay !== 'day') {
    const pulse = 0.45 + 0.55 * (Math.sin(elapsed * 2.6) * 0.5 + 0.5);
    roomRefs.beaconMat.color.setRGB(1.0 * pulse, 0.18 * pulse, 0.28 * pulse);
  }

  // Dynamic Aurora & Trident Z5 Neo RGB Wave
  if (state.rgbTheme === 'aurora') {
    const hue = (elapsed * 0.14) % 1;
    if (state.roomMode === 'gaming') {
      lighting.rgbLightL.color.setHSL(hue, 0.9, 0.55);
      lighting.rgbLightR.color.setHSL((hue + 0.35) % 1, 0.9, 0.55);
      neonMat.emissive.setHSL(hue, 0.9, 0.55);
      underglowMat.emissive.setHSL((hue + 0.35) % 1, 0.9, 0.55);
      coveMat.emissive.setHSL(hue, 0.85, 0.55);
    }
    lgLedMat.emissive.setHSL(hue, 0.9, 0.56);
    centerDeskRefs.lgRearLight.color.setHSL(hue, 0.9, 0.56);
    customMonitorRgbMats.forEach(m => { if (m.emissive) m.emissive.setHSL(hue, 0.9, 0.56); });
    customKeyboardRgbMats.forEach(m => { if (m.emissive) m.emissive.setHSL((hue + 0.35) % 1, 0.9, 0.56); });
    pcRefs.ramLedMats.forEach(({ mat, offset }) => mat.emissive.setHSL((elapsed * 0.22 + offset) % 1, 0.95, 0.55));
    pcRefs.gpuRgbMats.forEach((m, i) => m.emissive.setHSL((elapsed * 0.2 + i * 0.12) % 1, 0.92, 0.58));
    pcRefs.caseArgbMats.forEach((m, i) => m.emissive.setHSL((elapsed * 0.18 + i * 0.1) % 1, 0.9, 0.55));
  } else {
    for (let i = 0; i < pcRefs.ramLedMats.length; i++) {
      pcRefs.ramLedMats[i].mat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.5 + pcRefs.ramLedMats[i].offset * 6) * 0.45;
    }
  }

  // Acoustic Waves
  if (state.showWaves) {
    for (let i = 0; i < audioStageRefs.waveArcs.length; i++) {
      const w = audioStageRefs.waveArcs[i];
      const p = (elapsed * 0.55 + w.phase) % 1;
      w.ring.position.copy(w.origin).addScaledVector(w.dir, p * 3.1);
      const s = 0.6 + p * 2.2;
      w.ring.scale.set(s, s, s);
      w.ring.material.opacity = (1 - p) * (0.55 + state.audioLevel * 0.45);
    }
  }

  // VU Meter (only mutate DOM when mixer tab is open)
  state.audioLevel = Math.max(0, state.audioLevel - dt * 2.2);
  if (ui.isDrawerVisible() && ui.getActiveDrawerTab() === 'mixer' && vuLEl && vuREl) {
    const base = state.beatPlaying ? 18 : 6;
    vuLEl.style.height = `${Math.min(100, base + state.audioLevel * 80 + Math.random() * 6)}%`;
    vuREl.style.height = `${Math.min(100, base + state.audioLevel * 76 + Math.random() * 8)}%`;
  }

  // Throttled LG 45" OLED Canvas Update + Stage 2 Real-Time Desk Screen Spill Light
  const screenInt = QUALITY_TIERS[state.quality].screenInterval;
  if (screenForceDirty || (state.screenMode !== 'promo' && (nowMs - lastScreenUpdateMs >= screenInt))) {
    updateLGScreen(elapsed);
    lastScreenUpdateMs = nowMs;
    screenForceDirty = false;
  }
  lighting.updateScreenSpillLight(dt);

  // Bypass EffectComposer/Bloom in 'perf' mode
  if (QUALITY_TIERS[state.quality].bloom) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY_TIERS[state.quality].maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Safe immediate ES Module startup
let animationStarted = false;
function startEngine() {
  if (animationStarted) return;
  animationStarted = true;
  ui.setDrawerVisible(ui.isDrawerVisible());
  ui.setQualityTier(state.quality, true);
  ui.setWindowOpen(state.windowOpen, true);
  ui.setTimeOfDay(state.timeOfDay, true);
  lighting.applyWindowAndTimeLighting();
  updateAIOLcd();
  glbManager.refreshGlbSummaryAndBadges();
  glbManager.updateSlotUI();
  markShadowsDirty();
  animate();
  glbManager.restoreAllSavedGLBs();
}
startEngine();
