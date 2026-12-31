import * as THREE from 'three';
import { scene, envMaps, markShadowsDirty } from '../core/engine.js';
import { ROOM_DIMS, QUALITY_TIERS, TIME_PRESETS, state } from '../core/state.js';
import { createLabelTex, screenSpillState } from '../core/textures.js';
import { winW, winH, winCenterY, winCenterZ } from './room.js';

const { roomW } = ROOM_DIMS;

export function createLighting(roomRefs) {
  const hemiLight = new THREE.HemisphereLight(0xf3e8d8, 0x151822, 0.55);
  scene.add(hemiLight);

  // Non-negotiable: NEVER enable PointLight 6-face cube shadows
  const warmMainLight = new THREE.PointLight(0xffd7aa, 2.8, 16, 1.25);
  warmMainLight.position.set(0, 2.7, -0.3);
  warmMainLight.castShadow = false;
  scene.add(warmMainLight);

  // Single-pass SpotLight shadow (used only in Ultra quality mode)
  const deskTaskLight = new THREE.SpotLight(0xfff4e4, 2.2, 8, Math.PI / 2.8, 0.55);
  deskTaskLight.position.set(0, 2.6, -0.55);
  deskTaskLight.target.position.set(0, 0.78, -0.82);
  deskTaskLight.castShadow = QUALITY_TIERS[state.quality].spotShadow;
  deskTaskLight.shadow.mapSize.set(1024, 1024);
  deskTaskLight.shadow.normalBias = 0.025;
  scene.add(deskTaskLight, deskTaskLight.target);

  const pcShowcaseLight = new THREE.PointLight(0xfffaf2, 1.3, 3.2, 1.4);
  pcShowcaseLight.position.set(0.95, 1.42, 0.35);
  pcShowcaseLight.castShadow = false;
  scene.add(pcShowcaseLight);

  const rgbLightL = new THREE.PointLight(0xa855f7, 0.0, 12, 1.4);
  rgbLightL.position.set(-2.3, 2.2, -1.6);
  rgbLightL.castShadow = false;
  const rgbLightR = new THREE.PointLight(0x06b6d4, 0.0, 12, 1.4);
  rgbLightR.position.set(2.3, 2.2, -1.6);
  rgbLightR.castShadow = false;
  scene.add(rgbLightL, rgbLightR);

  // Stage 2: LG 45" OLED Real-Time Desk Reflection (Screen Spill Light via RectAreaLight — zero shadow cost!)
  const lgScreenSpillLight = new THREE.RectAreaLight(0x5b8ef5, 1.6, 0.84, 0.40);
  lgScreenSpillLight.position.set(0, 1.06, -0.82);
  lgScreenSpillLight.lookAt(0, 0.74, -0.58);
  scene.add(lgScreenSpillLight);

  // Exterior Window Natural Lighting:
  // 1) Oblique DirectionalLight (casts real architectural window frame & mullion shadows)
  // Non-negotiable: NEVER toggle sunDirLight.castShadow at runtime
  const sunDirLight = new THREE.DirectionalLight(0xfff6e5, 2.65);
  sunDirLight.position.set(10.8, 6.4, -1.6);
  sunDirLight.target.position.set(0.35, 0.72, -0.65);
  sunDirLight.castShadow = true;
  const initShadowRes = QUALITY_TIERS[state.quality].sunShadow;
  sunDirLight.shadow.mapSize.set(initShadowRes, initShadowRes);
  sunDirLight.shadow.camera.left = -5.5;
  sunDirLight.shadow.camera.right = 5.5;
  sunDirLight.shadow.camera.top = 4.5;
  sunDirLight.shadow.camera.bottom = -4.5;
  sunDirLight.shadow.camera.near = 1.0;
  sunDirLight.shadow.camera.far = 24.0;
  sunDirLight.shadow.bias = -0.0005;
  sunDirLight.shadow.normalBias = 0.025;
  scene.add(sunDirLight, sunDirLight.target);

  // 2) Window Soft Sky-Bounce Area Light
  const windowAreaLight = new THREE.RectAreaLight(0xcce8ff, 3.1, winW - 0.1, winH - 0.1);
  windowAreaLight.position.set(roomW / 2 - 0.06, winCenterY, winCenterZ);
  windowAreaLight.lookAt(0, winCenterY - 0.25, winCenterZ);
  scene.add(windowAreaLight);

  // 3) Subtle Volumetric Window Light Shafts (soft feathered horizontal & vertical falloff)
  const sunShaftTex = createLabelTex(256, 256, null, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0.0, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    vg.addColorStop(0.22, 'rgba(255,255,255,1.0)');
    vg.addColorStop(0.78, 'rgba(255,255,255,1.0)');
    vg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
  const sunShaftMat = new THREE.MeshBasicMaterial({
    map: sunShaftTex,
    color: 0xfff4d6,
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sunShaftGroup = new THREE.Group();
  [-1.98, -0.75, 0.48].forEach(sz => {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.45), sunShaftMat);
    beam.position.set(roomW / 2 - 1.20, winCenterY - 0.42, sz);
    beam.rotation.z = 0.36;
    beam.rotation.x = -0.18;
    sunShaftGroup.add(beam);
  });
  scene.add(sunShaftGroup);

  const _baseHemiSky = new THREE.Color(0xf3e8d8);
  const _baseHemiGround = new THREE.Color(0x151822);
  const _tmpSkyCol = new THREE.Color();
  const _tmpGndCol = new THREE.Color();

  function applyWindowAndTimeLighting() {
    const tp = TIME_PRESETS[state.timeOfDay];
    const openF = Math.pow(THREE.MathUtils.clamp(state.windowOpenCurrent, 0, 1), 1.25);
    const isClosed = state.windowOpenCurrent <= 0.008;

    if (roomRefs.skyCycloramaMat.map !== roomRefs.skyTextures[state.timeOfDay]) {
      roomRefs.skyCycloramaMat.map = roomRefs.skyTextures[state.timeOfDay];
      roomRefs.skyCycloramaMat.needsUpdate = true;
    }
    roomRefs.mountainMat.color.setHex(tp.mountainColor);
    roomRefs.skylineMats.forEach(m => {
      m.color.setHex(tp.skylineTint);
      m.emissiveIntensity = tp.skylineEmissive;
    });
    roomRefs.beaconMeshes.forEach(b => { b.visible = state.timeOfDay !== 'day'; });

    const targetEnv = isClosed ? envMaps.studioClosed : envMaps[state.timeOfDay];
    if (scene.environment !== targetEnv) {
      scene.environment = targetEnv;
    }
    scene.environmentIntensity = THREE.MathUtils.lerp(0.78, tp.envIntensity, openF);

    // Cut outdoor intensities to 0 without toggling sunDirLight.castShadow
    if (isClosed) {
      sunDirLight.intensity = 0;
      windowAreaLight.intensity = 0;
      sunShaftGroup.visible = false;
    } else {
      sunDirLight.position.set(...tp.sunPos);
      sunDirLight.color.setHex(tp.sunColor);
      sunDirLight.intensity = tp.sunIntensity * openF;

      windowAreaLight.color.setHex(tp.areaColor);
      windowAreaLight.intensity = tp.areaIntensity * openF;

      sunShaftMat.color.setHex(tp.shaftColor);
      sunShaftMat.opacity = tp.shaftOpacity * openF;
      sunShaftGroup.visible = sunShaftMat.opacity > 0.003;
    }

    const indoorBaseHemi = state.roomMode === 'studio' ? 0.55 : 0.26;
    const gamingDamp = state.roomMode === 'gaming' ? 0.55 : 1.0;
    hemiLight.intensity = indoorBaseHemi + tp.hemiBoost * openF * gamingDamp;
    _tmpSkyCol.setHex(tp.hemiSky);
    _tmpGndCol.setHex(tp.hemiGround);
    hemiLight.color.copy(_baseHemiSky).lerp(_tmpSkyCol, openF * 0.72);
    hemiLight.groundColor.copy(_baseHemiGround).lerp(_tmpGndCol, openF * 0.65);

    markShadowsDirty();
  }

  function updateScreenSpillLight(dt) {
    // In 'perf' tier, zero intensity without toggling .visible (prevents shader recompilation!)
    if (state.quality === 'perf') {
      if (lgScreenSpillLight.intensity !== 0) lgScreenSpillLight.intensity = 0;
      return;
    }
    const k = Math.min(1, dt * 8);
    lgScreenSpillLight.color.lerp(screenSpillState.color, k);
    const tierBoost = QUALITY_TIERS[state.quality].spillBoost || 1.0;
    const roomBoost = state.roomMode === 'gaming' ? 1.38 : (state.timeOfDay === 'night' || !state.windowOpen ? 1.18 : 0.88);
    const targetInt = screenSpillState.intensity * tierBoost * roomBoost;
    lgScreenSpillLight.intensity += (targetInt - lgScreenSpillLight.intensity) * k;
  }

  return {
    hemiLight,
    warmMainLight,
    deskTaskLight,
    pcShowcaseLight,
    rgbLightL,
    rgbLightR,
    sunDirLight,
    windowAreaLight,
    sunShaftGroup,
    sunShaftMat,
    lgScreenSpillLight,
    applyWindowAndTimeLighting,
    updateScreenSpillLight,
  };
}
