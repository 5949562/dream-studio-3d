import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { scene, camera, orbitControls, maxAniso, markShadowsDirty } from '../core/engine.js';
import { state, RGB_THEMES, TIME_PRESETS } from '../core/state.js';
import { screenTextureGltf } from '../core/textures.js';
import { customMonitorRgbMats, customKeyboardRgbMats } from '../core/materials.js';
import {
  customSlots,
  interactiveMeshes,
  SLOT_INTERACTIONS,
  defaultSlotParams,
  disposeObject3D,
  removeCustomInteractive,
} from '../core/slots.js';
import {
  GLB_DB_NAME,
  idbPutSlotRecord,
  idbUpdateSlotParams,
  idbDeleteSlot,
  idbClearAll,
  idbGetAllSlots,
  scheduleSaveSlotParams,
} from './glbStorage.js';
import { showToast } from '../ui/toast.js';

// Non-negotiable backup container magic header
const PACK_MAGIC = 'DS3DPACK';

export function createGlbManager({
  onStartCamAnim,
  onClearKeys,
  onExitFps,
  onApplyRgbTheme,
  onSetRoomMode,
  onSetWindowOpen,
  onSetTimeOfDay,
  onSetScreenMode,
  centerDeskRefs,
}) {
  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  const embeddedAssets = typeof window !== 'undefined' ? window.__DS3D_EMBEDDED_ASSETS__ : null;

  function decodeBase64ToArrayBuffer(b64) {
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes.buffer;
  }

  // Use embedded Draco WASM when running offline-full HTML; otherwise local ./draco/ on HTTP or CDN fallback on file://
  const isFileProto = window.location.protocol === 'file:';
  dracoLoader.setDecoderPath(
    isFileProto ? 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/' : './draco/'
  );
  if (embeddedAssets && embeddedAssets.dracoWasmWrapperJs && embeddedAssets.dracoDecoderWasmB64) {
    const origLoadLib = dracoLoader._loadLibrary.bind(dracoLoader);
    dracoLoader._loadLibrary = (url, responseType) => {
      if (url === 'draco_wasm_wrapper.js') {
        return Promise.resolve(embeddedAssets.dracoWasmWrapperJs);
      }
      if (url === 'draco_decoder.wasm') {
        return Promise.resolve(decodeBase64ToArrayBuffer(embeddedAssets.dracoDecoderWasmB64));
      }
      if (url === 'draco_decoder.js' && embeddedAssets.dracoDecoderJs) {
        return Promise.resolve(embeddedAssets.dracoDecoderJs);
      }
      return origLoadLib(url, responseType);
    };
  }
  gltfLoader.setDRACOLoader(dracoLoader);

  const glbSelectEl = document.getElementById('glb-slot-select');
  Array.from(glbSelectEl.options).forEach(opt => {
    opt.dataset.baseLabel = opt.textContent;
  });

  // Staged params from imported pure-JSON or public/models/presets.json
  const stagedSlotParams = {};
  // In-memory fallback when IndexedDB write fails
  const fallbackSlotBuffers = {};
  // Cache of static manifest definitions (Stage 4)
  let staticManifestCache = null;
  let keyboardPropMounted = false;
  let mousePropMounted = false;

  function getSelectedSlot() {
    return customSlots[glbSelectEl.value];
  }

  function getSlotParamsObj(slot) {
    return {
      scale: slot.scale,
      rotY: slot.rotY,
      posX: slot.posX,
      posY: slot.posY,
      posZ: slot.posZ,
      brightness: slot.brightness,
      roughnessOffset: slot.roughnessOffset,
    };
  }

  function sanitizeSlotParams(raw) {
    const d = defaultSlotParams();
    if (!raw || typeof raw !== 'object') return d;
    const num = (v, fallback, min, max) => {
      const n = Number(v);
      return Number.isFinite(n) ? THREE.MathUtils.clamp(n, min, max) : fallback;
    };
    return {
      scale:           num(raw.scale,           d.scale,           0.3,  2.5),
      rotY:            num(raw.rotY,            d.rotY,           -180,  180),
      posX:            num(raw.posX,            d.posX,           -0.8,  0.8),
      posY:            num(raw.posY,            d.posY,           -0.6,  0.6),
      posZ:            num(raw.posZ,            d.posZ,           -0.8,  0.8),
      brightness:      num(raw.brightness,      d.brightness,      0.4,  2.2),
      roughnessOffset: num(raw.roughnessOffset, d.roughnessOffset, -0.5, 0.5),
    };
  }

  function refreshGlbSummaryAndBadges() {
    const allSlots = Object.values(customSlots);
    let loadedCount = 0;
    let staticCount = 0;
    let totalBytes = 0;
    allSlots.forEach(s => {
      if (s.customGroups.length > 0) {
        loadedCount++;
        totalBytes += (s.byteSize || 0);
        if (s.source === 'static') staticCount++;
      }
    });
    document.getElementById('glb-db-count').textContent = `${loadedCount} / ${allSlots.length}`;
    document.getElementById('glb-db-size').textContent = `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
    const staticSumEl = document.getElementById('glb-static-summary');
    if (staticSumEl) {
      staticSumEl.textContent = `📁 public/models/: ${staticCount} 槽已自動掛載`;
    }

    Array.from(glbSelectEl.options).forEach(opt => {
      const s = customSlots[opt.value];
      if (s && s.customGroups.length > 0) {
        opt.textContent = `${s.source === 'static' ? '📁' : '✅'} ${opt.dataset.baseLabel}`;
      } else {
        opt.textContent = opt.dataset.baseLabel;
      }
    });
  }

  function applySlotTransform(slot) {
    if (!slot || slot.customGroups.length === 0) return;
    const rotRad = THREE.MathUtils.degToRad(slot.rotY);
    slot.entries.forEach((entry, idx) => {
      const wrapper = slot.customGroups[idx];
      if (!wrapper) return;
      wrapper.scale.setScalar(slot.scale);
      if (slot.isPair) {
        // Symmetric mirroring preserved for genelecPair, amphionPair, avaaPair
        const sign = entry.side;
        wrapper.position.set(
          entry.basePos.x + sign * slot.posX,
          entry.basePos.y + slot.posY,
          entry.basePos.z + slot.posZ
        );
        wrapper.rotation.set(
          entry.baseRot.x,
          entry.baseRot.y - sign * rotRad,
          entry.baseRot.z
        );
      } else {
        wrapper.position.set(
          entry.basePos.x + slot.posX,
          entry.basePos.y + slot.posY,
          entry.basePos.z + slot.posZ
        );
        wrapper.rotation.set(
          entry.baseRot.x,
          entry.baseRot.y + rotRad,
          entry.baseRot.z
        );
      }
    });
  }

  function prepareGlbPbrMaterials(rootObj) {
    rootObj.traverse(c => {
      if (!c.isMesh) return;
      c.castShadow = true;
      c.receiveShadow = true;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      mats.forEach(mat => {
        if (!mat) return;
        if (mat.map) { mat.map.colorSpace = THREE.SRGBColorSpace; mat.map.anisotropy = maxAniso; }
        if (mat.emissiveMap) { mat.emissiveMap.colorSpace = THREE.SRGBColorSpace; mat.emissiveMap.anisotropy = maxAniso; }
        ['roughnessMap', 'metalnessMap', 'normalMap', 'aoMap', 'bumpMap'].forEach(k => {
          if (mat[k]) { mat[k].colorSpace = THREE.NoColorSpace; mat[k].anisotropy = maxAniso; }
        });
        // Prevent Three.js IBL anisotropy NaN pixels from blowing up HalfFloat UnrealBloomPass
        if (typeof mat.anisotropy === 'number' && mat.anisotropy > 0) {
          mat.anisotropy = 0;
          if (mat.anisotropyMap) {
            mat.anisotropyMap.dispose();
            mat.anisotropyMap = null;
          }
          mat.needsUpdate = true;
        }
        if (!mat.userData._origPbr) {
          mat.userData._origPbr = {
            color: mat.color ? mat.color.clone() : null,
            roughness: typeof mat.roughness === 'number' ? mat.roughness : 0.5,
            envMapIntensity: typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 1.0,
          };
        }
      });
    });
  }

  function applySlotMaterialAdjust(slot) {
    if (!slot || slot.customGroups.length === 0) return;
    const visited = new Set();
    slot.customGroups.forEach(wrapper => {
      wrapper.traverse(c => {
        if (!c.isMesh) return;
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach(mat => {
          if (!mat || visited.has(mat)) return;
          visited.add(mat);
          const orig = mat.userData._origPbr;
          if (!orig || mat.userData._skipPbrGain) return;
          if (mat.color && orig.color) {
            mat.color.copy(orig.color).multiplyScalar(slot.brightness);
          }
          if (typeof mat.envMapIntensity === 'number') {
            mat.envMapIntensity = orig.envMapIntensity * (0.45 + 0.55 * slot.brightness);
          }
          if (typeof mat.roughness === 'number') {
            mat.roughness = THREE.MathUtils.clamp(orig.roughness + slot.roughnessOffset, 0.04, 1.0);
          }
        });
      });
    });
  }

  function clearSlotCustomGroups(slot) {
    if (!slot || slot.customGroups.length === 0) return;
    slot.customGroups.forEach((wrapper, idx) => {
      removeCustomInteractive(wrapper);
      const entry = slot.entries[idx];
      if (entry && entry.parent) entry.parent.remove(wrapper);
    });
    disposeObject3D(slot.customGroups);
    slot.customGroups = [];
    if (slot.id === 'monitor') {
      customMonitorRgbMats.length = 0;
    }
    slot.entries.forEach(e => { e.defaultGroup.visible = true; });
    slot.fileName = '';
    slot.byteSize = 0;
    slot.source = 'builtin';
    markShadowsDirty();
  }

  function parseGLBArrayBuffer(arrayBuffer) {
    return new Promise((resolve, reject) => {
      const copyBuf = arrayBuffer.slice(0);
      gltfLoader.parse(copyBuf, '', resolve, reject);
    });
  }

  function bindCustomMonitorHooks(wrapper) {
    customMonitorRgbMats.length = 0;
    const theme = RGB_THEMES[state.rgbTheme] || RGB_THEMES.purple;
    wrapper.traverse(c => {
      if (!c.isMesh) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      const nextMats = mats.map(mat => {
        if (!mat) return mat;
        const meshName = c.name || '';
        const matName = mat.name || '';
        if (meshName.includes('OLED_HD_Front_Screen') || matName.includes('AGLR_OLED_Screen')) {
          const liveMat = new THREE.MeshStandardMaterial({
            name: matName || 'LG_Live_OLED_Screen',
            map: screenTextureGltf,
            emissive: 0xffffff,
            emissiveMap: screenTextureGltf,
            emissiveIntensity: 0.78,
            roughness: 0.14,
            metalness: 0.06,
          });
          liveMat.userData._skipPbrGain = true;
          return liveMat;
        }
        if (meshName.includes('Rear_Hex_RGB_Light') || matName.includes('Hex_RGB_LED')) {
          if (mat.emissive) mat.emissive.setHex(theme.primary);
          if (mat.color) mat.color.setHex(theme.primary);
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 2.0);
          mat.userData._skipPbrGain = true;
          if (!customMonitorRgbMats.includes(mat)) customMonitorRgbMats.push(mat);
        }
        return mat;
      });
      c.material = Array.isArray(c.material) ? nextMats : nextMats[0];
    });
  }

  async function mountStaticKeyboardProp(manifest) {
    if (keyboardPropMounted) return;
    const kbEntry = manifest?.props?.keyboard;
    if (!kbEntry || !kbEntry.enabled || !kbEntry.file) return;
    const cleanFile = kbEntry.file.replace(/^\.?\//, '');
    try {
      const buf = await loadStaticModelBuffer(cleanFile);
      if (!buf || buf.byteLength < 12) return;
      const gltf = await parseGLBArrayBuffer(buf);
      const model = gltf.scene;
      prepareGlbPbrMaterials(model);

      // Position flush on the slightly angled Marsrhino V30 front deck
      model.position.set(-0.10, 0.766, -0.62);
      model.rotation.x = 0.04;

      const theme = RGB_THEMES[state.rgbTheme] || RGB_THEMES.purple;
      customKeyboardRgbMats.length = 0;
      const kbMeta = { tip: 'Logitech G915 X 無線機械鍵盤（白／茶軸 RGB）' };
      model.userData = kbMeta;
      model.traverse(c => {
        if (!c.isMesh) return;
        c.userData = kbMeta;
        const mName = c.name || '';
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach(mat => {
          if (!mat) return;
          const matName = mat.name || '';
          if (mName.includes('G915X_GL_Switch_RGB_Glow') || matName.includes('G915X_GL_Switch_RGB_Lens')) {
            if (mat.emissive) mat.emissive.setHex(theme.secondary);
            if (mat.color) mat.color.setHex(theme.secondary);
            mat.emissiveIntensity = 1.8;
            if (!customKeyboardRgbMats.includes(mat)) customKeyboardRgbMats.push(mat);
          }
        });
      });

      if (centerDeskRefs) {
        if (centerDeskRefs.kbWhite) centerDeskRefs.kbWhite.visible = false;
        if (centerDeskRefs.kbGlow) centerDeskRefs.kbGlow.visible = false;
      }

      scene.add(model);
      interactiveMeshes.push(model);
      keyboardPropMounted = true;
      if (embeddedAssets?.modelsB64) delete embeddedAssets.modelsB64[cleanFile];
      markShadowsDirty();
    } catch (err) {
      console.warn('Static keyboard prop auto-mount skipped:', err);
    }
  }

  async function mountStaticMouseProp(manifest) {
    if (mousePropMounted) return;
    const mouseEntry = manifest?.props?.mouse;
    if (!mouseEntry || !mouseEntry.enabled || !mouseEntry.file) return;
    const cleanFile = mouseEntry.file.replace(/^\.?\//, '');
    try {
      const buf = await loadStaticModelBuffer(cleanFile);
      if (!buf || buf.byteLength < 12) return;
      const gltf = await parseGLBArrayBuffer(buf);
      const model = gltf.scene;
      prepareGlbPbrMaterials(model);

      // Position flush on the slightly angled Marsrhino V30 front deck
      model.position.set(0.28, 0.765, -0.62);
      model.rotation.x = 0.04;

      const mouseMeta = { tip: 'Logitech G PRO X3 SUPERSTRIKE 無線電競滑鼠' };
      model.userData = mouseMeta;
      model.traverse(c => {
        if (c.isMesh) c.userData = mouseMeta;
      });

      if (centerDeskRefs && centerDeskRefs.mouseBlk) {
        centerDeskRefs.mouseBlk.visible = false;
      }

      scene.add(model);
      interactiveMeshes.push(model);
      mousePropMounted = true;
      if (embeddedAssets?.modelsB64) delete embeddedAssets.modelsB64[cleanFile];
      markShadowsDirty();
    } catch (err) {
      console.warn('Static mouse prop auto-mount skipped:', err);
    }
  }

  function mountGltfToSlot(slot, gltf, meta = {}) {
    clearSlotCustomGroups(slot);

    const baseModel = gltf.scene;
    prepareGlbPbrMaterials(baseModel);

    baseModel.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(baseModel);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const normScale = slot.targetSize / (Math.max(size.x, size.y, size.z) || 1);
    baseModel.scale.setScalar(normScale);
    baseModel.position.set(-center.x * normScale, -box.min.y * normScale, -center.z * normScale);

    const slotInteract = SLOT_INTERACTIONS[slot.id] || null;

    slot.entries.forEach((entry, idx) => {
      const wrapper = new THREE.Group();
      const instanceModel = idx === 0 ? baseModel : baseModel.clone(true);
      if (slotInteract) {
        wrapper.userData = { ...slotInteract };
        instanceModel.traverse(c => {
          if (c.isMesh) c.userData = { ...slotInteract };
        });
        interactiveMeshes.push(wrapper);
      }
      wrapper.add(instanceModel);
      if (slot.id === 'monitor') {
        bindCustomMonitorHooks(wrapper);
      }
      entry.parent.add(wrapper);
      entry.defaultGroup.visible = false;
      slot.customGroups.push(wrapper);
    });

    const p = sanitizeSlotParams(meta.params);
    slot.scale = p.scale;
    slot.rotY = p.rotY;
    slot.posX = p.posX;
    slot.posY = p.posY;
    slot.posZ = p.posZ;
    slot.brightness = p.brightness;
    slot.roughnessOffset = p.roughnessOffset;
    slot.fileName = meta.fileName || 'custom.glb';
    slot.byteSize = meta.byteSize || 0;
    slot.source = meta.source || 'idb';

    applySlotTransform(slot);
    applySlotMaterialAdjust(slot);
    markShadowsDirty();
    refreshGlbSummaryAndBadges();
    updateSlotUI();
  }

  function updateSlotUI() {
    const slot = getSelectedSlot();
    if (!slot) return;
    document.getElementById('glb-scale').value = slot.scale;
    document.getElementById('glb-scale-val').textContent = `${slot.scale.toFixed(2)}×`;
    document.getElementById('glb-rot').value = slot.rotY;
    document.getElementById('glb-rot-val').textContent = `${slot.rotY}°`;
    document.getElementById('glb-posx').value = slot.posX;
    document.getElementById('glb-posx-val').textContent = `${slot.posX.toFixed(2)}m`;
    document.getElementById('glb-posy').value = slot.posY;
    document.getElementById('glb-posy-val').textContent = `${slot.posY.toFixed(2)}m`;
    document.getElementById('glb-posz').value = slot.posZ;
    document.getElementById('glb-posz-val').textContent = `${slot.posZ.toFixed(2)}m`;
    document.getElementById('glb-bright').value = slot.brightness;
    document.getElementById('glb-bright-val').textContent = `${slot.brightness.toFixed(2)}×`;
    document.getElementById('glb-rough').value = slot.roughnessOffset;
    document.getElementById('glb-rough-val').textContent = `${slot.roughnessOffset >= 0 ? '+' : ''}${slot.roughnessOffset.toFixed(2)}`;

    const pairHint = document.getElementById('glb-pair-hint');
    if (pairHint) pairHint.classList.toggle('hidden', !slot.isPair);

    const loaded = slot.customGroups.length > 0;
    const statusEl = document.getElementById('glb-status');
    if (loaded) {
      const icon = slot.source === 'static' ? '📁' : '✅';
      statusEl.textContent = `${icon} ${slot.fileName}`;
      statusEl.title = `${slot.fileName} (${(slot.byteSize / (1024 * 1024)).toFixed(2)} MB | ${slot.source === 'static' ? 'public/models 靜態資產' : 'IndexedDB 本機記憶'})`;
      statusEl.className = slot.source === 'static'
        ? 'text-[10px] text-amber-300 font-bold truncate max-w-[145px]'
        : 'text-[10px] text-emerald-400 font-bold truncate max-w-[145px]';
    } else {
      statusEl.textContent = '目前使用內建模型';
      statusEl.title = '';
      statusEl.className = 'text-[10px] text-slate-400';
    }
  }

  async function loadCustomGLB(file) {
    const slot = getSelectedSlot();
    if (!slot) return;
    showToast(`正在載入並記憶 3D 模型：${file.name}...`);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const gltf = await parseGLBArrayBuffer(arrayBuffer);
      const hasStaged = Boolean(stagedSlotParams[slot.id]);
      const initialParams = hasStaged ? sanitizeSlotParams(stagedSlotParams[slot.id]) : defaultSlotParams();
      delete stagedSlotParams[slot.id];

      mountGltfToSlot(slot, gltf, {
        fileName: file.name,
        byteSize: arrayBuffer.byteLength,
        params: initialParams,
        source: 'idb',
      });

      let savedToDb = true;
      try {
        await idbPutSlotRecord({
          slotId: slot.id,
          fileName: file.name,
          byteSize: arrayBuffer.byteLength,
          buffer: arrayBuffer,
          params: getSlotParamsObj(slot),
          updatedAt: Date.now(),
        });
        delete fallbackSlotBuffers[slot.id];
      } catch (dbErr) {
        savedToDb = false;
        fallbackSlotBuffers[slot.id] = { fileName: file.name, byteSize: arrayBuffer.byteLength, buffer: arrayBuffer };
        console.warn('IndexedDB save failed:', dbErr);
      }

      const pairTxt = slot.isPair ? '（已自動左右成對同步）' : '';
      const stagedTxt = hasStaged ? '｜已套用預存 JSON 參數' : '';
      const dbTxt = savedToDb ? '｜已寫入本機永久記憶' : '｜本機儲存空間不足，僅本次生效';
      showToast(`✅ 成功替換：${file.name}${pairTxt}${stagedTxt}${dbTxt}`);
    } catch (err) {
      console.error('GLB load error:', err);
      showToast('❌ 模型載入失敗，請確認為有效 .glb / 內嵌貼圖 .gltf 檔案');
    }
  }

  // =========================================================
  // STAGE 4: STATIC ASSET AUTO-MOUNTING FROM public/models/
  // =========================================================
  async function fetchJsonSafe(url) {
    if (embeddedAssets) {
      if (url.endsWith('manifest.json') && embeddedAssets.manifest) {
        return embeddedAssets.manifest;
      }
      if (url.endsWith('presets.json')) {
        return embeddedAssets.presets || null;
      }
    }
    if (window.location.protocol === 'file:') return null;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async function loadStaticModelBuffer(fileRel) {
    const cleanFile = fileRel.replace(/^\.?\//, '');
    if (embeddedAssets && embeddedAssets.modelsB64 && embeddedAssets.modelsB64[cleanFile]) {
      return decodeBase64ToArrayBuffer(embeddedAssets.modelsB64[cleanFile]);
    }
    if (window.location.protocol === 'file:') return null;
    const url = `./models/${cleanFile}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength >= 12 ? buf : null;
  }

  async function mountSingleStaticSlot(slotId, entry, presetEntry) {
    const slot = customSlots[slotId];
    if (!slot) return false;
    const fileRel = (entry && entry.file) || (presetEntry && presetEntry.fileName) || `${slotId}.glb`;
    if (!fileRel) return false;
    const cleanFile = fileRel.replace(/^\.?\//, '');
    try {
      const buf = await loadStaticModelBuffer(cleanFile);
      if (!buf || buf.byteLength < 12) return false;
      const gltf = await parseGLBArrayBuffer(buf);
      const mergedParams = sanitizeSlotParams(
        (presetEntry && (presetEntry.params || presetEntry)) || (entry && entry.params) || defaultSlotParams()
      );
      mountGltfToSlot(slot, gltf, {
        fileName: cleanFile,
        byteSize: buf.byteLength,
        params: mergedParams,
        source: 'static',
      });
      return true;
    } catch (err) {
      console.warn(`Static model auto-mount skipped for ${slotId} (${cleanFile}):`, err);
      return false;
    }
  }

  async function autoMountStaticModels({ overrideIdb = false, silent = true } = {}) {
    const manifest = await fetchJsonSafe('./models/manifest.json');
    const presets = await fetchJsonSafe('./models/presets.json');
    staticManifestCache = { manifest, presets };

    if (!manifest && !presets) {
      refreshGlbSummaryAndBadges();
      if (!silent) showToast('📁 public/models/ 尚未設定 manifest.json 或 presets.json');
      return 0;
    }

    if (presets && presets.room && !overrideIdb) {
      // Optionally apply room defaults only when presets explicitly opt in
      if (presets.applyRoomOnLoad) applyRoomSnapshot(presets.room);
    }

    const manifestSlots = (manifest && manifest.slots) || {};
    const presetSlots = (presets && presets.slots) || {};
    let mounted = 0;

    for (const slotId of Object.keys(customSlots)) {
      const slot = customSlots[slotId];
      // Preserve user IndexedDB overrides unless explicitly forced
      if (!overrideIdb && slot.source === 'idb' && slot.customGroups.length > 0) continue;

      const mEntry = manifestSlots[slotId];
      const pEntry = presetSlots[slotId];
      const enabledByManifest = Boolean(mEntry && mEntry.enabled);
      const enabledByPreset = Boolean(pEntry && pEntry.hasCustomModel && pEntry.fileName);

      if (enabledByManifest || enabledByPreset) {
        const ok = await mountSingleStaticSlot(slotId, mEntry, pEntry);
        if (ok) mounted++;
      } else if (pEntry && (pEntry.params || pEntry)) {
        // Pre-stage preset parameters so future drag-and-drop uses them
        const clean = sanitizeSlotParams(pEntry.params || pEntry);
        const def = defaultSlotParams();
        if (Object.keys(def).some(k => Math.abs(clean[k] - def[k]) > 1e-4)) {
          stagedSlotParams[slotId] = clean;
        }
      }
    }

    await mountStaticKeyboardProp(manifest);
    await mountStaticMouseProp(manifest);

    refreshGlbSummaryAndBadges();
    updateSlotUI();
    if (mounted > 0) {
      showToast(`📁 已自動掛載 ${mounted} 組 public/models/ 靜態 .glb 資產`);
    } else if (!silent) {
      showToast('📁 掃描完成：public/models/ 目前尚無啟用的靜態 .glb 檔案');
    }
    return mounted;
  }

  async function restoreAllSavedGLBs() {
    const records = await idbGetAllSlots();
    let restored = 0;
    let totalBytes = 0;

    for (const rec of records) {
      const slot = customSlots[rec.slotId];
      if (!slot || !rec.buffer) continue;
      try {
        const gltf = await parseGLBArrayBuffer(rec.buffer);
        mountGltfToSlot(slot, gltf, {
          fileName: rec.fileName || `${rec.slotId}.glb`,
          byteSize: rec.byteSize || rec.buffer.byteLength,
          params: rec.params || defaultSlotParams(),
          source: 'idb',
        });
        restored++;
        totalBytes += (rec.byteSize || rec.buffer.byteLength || 0);
      } catch (err) {
        console.warn(`Failed to restore slot ${rec.slotId}:`, err);
      }
    }

    // After restoring user IndexedDB overrides, mount any remaining static public/models/ assets
    await autoMountStaticModels({ overrideIdb: false, silent: true });

    refreshGlbSummaryAndBadges();
    updateSlotUI();
    if (restored > 0) {
      showToast(`💾 已自動還原 ${restored} 組本機記憶 3D 模型（${(totalBytes / (1024 * 1024)).toFixed(2)} MB）`);
    }
  }

  function focusCameraOnSlot(slot) {
    if (!slot) return;
    onClearKeys();
    if (state.navMode === 'fps') onExitFps();
    const target = new THREE.Vector3();
    if (slot.isPair) {
      slot.entries.forEach(e => {
        const wp = e.basePos.clone();
        if (e.parent !== scene) e.parent.localToWorld(wp);
        target.add(wp);
      });
      target.multiplyScalar(1 / slot.entries.length);
      target.y += slot.targetSize * 0.45;
      onStartCamAnim({
        startPos: camera.position.clone(),
        endPos: new THREE.Vector3(target.x, Math.max(1.35, target.y + 0.35), target.z + 3.4),
        startTarget: orbitControls.target.clone(),
        endTarget: target,
        t: 0,
      });
    } else {
      const e = slot.entries[0];
      const wp = e.basePos.clone();
      if (e.parent !== scene) e.parent.localToWorld(wp);
      target.copy(wp);
      target.y += slot.targetSize * 0.35;
      const dist = Math.max(1.05, slot.targetSize * 1.65);
      const dirToCenter = new THREE.Vector3(-wp.x * 0.45, 0.35, wp.z > 1.2 ? -1.0 : 1.0).normalize();
      onStartCamAnim({
        startPos: camera.position.clone(),
        endPos: target.clone().addScaledVector(dirToCenter, dist),
        startTarget: orbitControls.target.clone(),
        endTarget: target,
        t: 0,
      });
    }
  }

  // --- UI Event Wiring ---
  glbSelectEl.onchange = updateSlotUI;
  document.getElementById('glb-focus-slot-btn').onclick = () => focusCameraOnSlot(getSelectedSlot());
  document.getElementById('glb-reload-static-btn')?.addEventListener('click', () => {
    autoMountStaticModels({ overrideIdb: false, silent: false });
  });

  const dropzone = document.getElementById('glb-dropzone');
  const fileInput = document.getElementById('glb-file-input');
  dropzone.onclick = () => fileInput.click();
  fileInput.onchange = e => {
    if (e.target.files[0]) loadCustomGLB(e.target.files[0]);
    fileInput.value = '';
  };
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files[0]) loadCustomGLB(e.dataTransfer.files[0]);
  });

  function bindSlotSlider(elId, prop, fmtFn, mode) {
    document.getElementById(elId).oninput = e => {
      const slot = getSelectedSlot();
      if (!slot) return;
      slot[prop] = parseFloat(e.target.value);
      document.getElementById(`${elId}-val`).textContent = fmtFn(slot[prop]);
      if (mode === 'transform') { applySlotTransform(slot); markShadowsDirty(); }
      else applySlotMaterialAdjust(slot);
      scheduleSaveSlotParams(slot);
    };
  }

  bindSlotSlider('glb-scale',  'scale',           v => `${v.toFixed(2)}×`, 'transform');
  bindSlotSlider('glb-rot',    'rotY',            v => `${v}°`, 'transform');
  bindSlotSlider('glb-posx',   'posX',            v => `${v.toFixed(2)}m`, 'transform');
  bindSlotSlider('glb-posy',   'posY',            v => `${v.toFixed(2)}m`, 'transform');
  bindSlotSlider('glb-posz',   'posZ',            v => `${v.toFixed(2)}m`, 'transform');
  bindSlotSlider('glb-bright', 'brightness',      v => `${v.toFixed(2)}×`, 'material');
  bindSlotSlider('glb-rough',  'roughnessOffset', v => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`, 'material');

  document.getElementById('glb-reset-params-btn').onclick = () => {
    const slot = getSelectedSlot();
    if (!slot) return;
    delete stagedSlotParams[slot.id];
    Object.assign(slot, defaultSlotParams());
    applySlotTransform(slot);
    applySlotMaterialAdjust(slot);
    markShadowsDirty();
    updateSlotUI();
    scheduleSaveSlotParams(slot);
    showToast('↺ 已重設此槽位之位移、旋轉與材質參數');
  };

  document.getElementById('glb-reset-btn').onclick = async () => {
    const slot = getSelectedSlot();
    if (!slot) return;
    delete stagedSlotParams[slot.id];
    delete fallbackSlotBuffers[slot.id];
    const wasIdb = slot.source === 'idb';
    clearSlotCustomGroups(slot);
    Object.assign(slot, defaultSlotParams());
    await idbDeleteSlot(slot.id);

    // If user reset an IndexedDB override and a static manifest asset is enabled for this slot, restore static fallback
    if (wasIdb && staticManifestCache) {
      const mEntry = staticManifestCache.manifest?.slots?.[slot.id];
      const pEntry = staticManifestCache.presets?.slots?.[slot.id];
      if ((mEntry && mEntry.enabled) || (pEntry && pEntry.hasCustomModel && pEntry.fileName)) {
        const ok = await mountSingleStaticSlot(slot.id, mEntry, pEntry);
        if (ok) {
          refreshGlbSummaryAndBadges();
          updateSlotUI();
          showToast('↺ 已移除本機覆寫並還原為 public/models/ 靜態模型');
          return;
        }
      }
    }

    refreshGlbSummaryAndBadges();
    updateSlotUI();
    showToast('↺ 已還原此槽位為內建 3D 模型，並移除本機記憶');
  };

  let _clearConfirmTimer = null;
  let _clearArmed = false;
  const clearAllBtn = document.getElementById('glb-clear-all-btn');
  clearAllBtn.onclick = async () => {
    if (!_clearArmed) {
      _clearArmed = true;
      clearAllBtn.textContent = '⚠️ 再點確認清除';
      clearAllBtn.classList.add('bg-rose-600/80', 'text-white');
      clearTimeout(_clearConfirmTimer);
      _clearConfirmTimer = setTimeout(() => {
        _clearArmed = false;
        clearAllBtn.textContent = '🗑️ 清除全部記憶';
        clearAllBtn.classList.remove('bg-rose-600/80', 'text-white');
      }, 3200);
      return;
    }
    _clearArmed = false;
    clearTimeout(_clearConfirmTimer);
    clearAllBtn.textContent = '🗑️ 清除全部記憶';
    clearAllBtn.classList.remove('bg-rose-600/80', 'text-white');

    Object.keys(stagedSlotParams).forEach(k => delete stagedSlotParams[k]);
    Object.keys(fallbackSlotBuffers).forEach(k => delete fallbackSlotBuffers[k]);
    Object.values(customSlots).forEach(slot => {
      clearSlotCustomGroups(slot);
      Object.assign(slot, defaultSlotParams());
    });
    await idbClearAll();
    await autoMountStaticModels({ overrideIdb: false, silent: true });
    refreshGlbSummaryAndBadges();
    updateSlotUI();
    showToast('🗑️ 已清除全部本機 IndexedDB 記憶並還原預設模型');
  };

  // =========================================================
  // CROSS-DEVICE BACKUP & MIGRATION (.json + .ds3dpack)
  // =========================================================
  const backupStatusEl = document.getElementById('glb-backup-status');
  function setBackupStatus(msg) {
    if (!backupStatusEl) return;
    if (msg) {
      backupStatusEl.textContent = msg;
      backupStatusEl.classList.remove('hidden');
    } else {
      backupStatusEl.classList.add('hidden');
    }
  }

  function formatDateStamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function getRoomSnapshot() {
    return {
      roomMode: state.roomMode,
      rgbTheme: state.rgbTheme,
      windowOpen: state.windowOpen,
      timeOfDay: state.timeOfDay,
      screenMode: state.screenMode,
    };
  }

  function applyRoomSnapshot(room) {
    if (!room || typeof room !== 'object') return;
    if (room.rgbTheme && RGB_THEMES[room.rgbTheme]) onApplyRgbTheme(room.rgbTheme);
    if (room.roomMode === 'studio' || room.roomMode === 'gaming') onSetRoomMode(room.roomMode);
    if (typeof room.windowOpen === 'boolean') onSetWindowOpen(room.windowOpen, true);
    if (room.timeOfDay && TIME_PRESETS[room.timeOfDay]) onSetTimeOfDay(room.timeOfDay, true);
    if (room.screenMode && ['daw', 'game', 'ai', 'promo'].includes(room.screenMode)) onSetScreenMode(room.screenMode);
  }

  // 1) Export Pure Parameters JSON (.json)
  document.getElementById('glb-export-json-btn').onclick = () => {
    const slotsPayload = {};
    Object.values(customSlots).forEach(slot => {
      slotsPayload[slot.id] = {
        hasCustomModel: slot.customGroups.length > 0,
        fileName: slot.fileName || '',
        params: getSlotParamsObj(slot),
      };
    });
    const payload = {
      format: 'DreamStudio3D_Params',
      version: '2.9',
      dbName: GLB_DB_NAME,
      exportedAt: new Date().toISOString(),
      room: getRoomSnapshot(),
      slots: slotsPayload,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const fname = `dream-studio-params-${formatDateStamp()}.json`;
    triggerBlobDownload(blob, fname);
    showToast(`📤 已匯出純參數設定檔：${fname}`);
  };

  // 2) Import Pure Parameters JSON (.json)
  const importJsonInput = document.getElementById('glb-import-json-input');
  document.getElementById('glb-import-json-btn').onclick = () => importJsonInput.click();
  importJsonInput.onchange = async e => {
    const file = e.target.files[0];
    importJsonInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data.slots !== 'object') {
        showToast('❌ 參數檔格式不符，請選擇本模擬器匯出的 JSON 檔');
        return;
      }
      let appliedLive = 0;
      let stagedCount = 0;
      for (const [slotId, entry] of Object.entries(data.slots)) {
        const slot = customSlots[slotId];
        if (!slot || !entry) continue;
        const clean = sanitizeSlotParams(entry.params || entry);
        Object.assign(slot, clean);
        if (slot.customGroups.length > 0) {
          applySlotTransform(slot);
          applySlotMaterialAdjust(slot);
          await idbUpdateSlotParams(slot);
          appliedLive++;
        } else {
          const def = defaultSlotParams();
          const isModified = Object.keys(def).some(k => Math.abs(clean[k] - def[k]) > 1e-4);
          if (isModified) {
            stagedSlotParams[slotId] = clean;
            stagedCount++;
          } else {
            delete stagedSlotParams[slotId];
          }
        }
      }
      if (data.room) applyRoomSnapshot(data.room);
      markShadowsDirty();
      updateSlotUI();
      showToast(`📥 已套用參數 JSON：即時更新 ${appliedLive} 槽模型，另預存 ${stagedCount} 槽待匯入參數`);
    } catch (err) {
      console.error('JSON import error:', err);
      showToast('❌ JSON 解析失敗，請確認檔案完整無損');
    }
  };

  // 3) Export Full Backup Pack (.ds3dpack)
  let backupBusy = false;

  document.getElementById('glb-export-pack-btn').onclick = async () => {
    if (backupBusy) return;
    backupBusy = true;
    try {
      setBackupStatus('正在讀取本機永久記憶並打包...');
      const dbRecords = await idbGetAllSlots();
      const recMap = new Map();
      dbRecords.forEach(r => { if (r && r.slotId && r.buffer) recMap.set(r.slotId, r); });
      Object.entries(fallbackSlotBuffers).forEach(([slotId, fb]) => {
        if (!recMap.has(slotId) && fb && fb.buffer) {
          recMap.set(slotId, { slotId, fileName: fb.fileName, byteSize: fb.byteSize, buffer: fb.buffer });
        }
      });

      const slotManifest = [];
      const binaryParts = [];
      let offset = 0;

      for (const slot of Object.values(customSlots)) {
        const rec = recMap.get(slot.id);
        if (!rec || !rec.buffer) continue;
        const byteLen = rec.buffer.byteLength;
        slotManifest.push({
          slotId: slot.id,
          fileName: slot.fileName || rec.fileName || `${slot.id}.glb`,
          byteSize: byteLen,
          offset,
          params: getSlotParamsObj(slot),
        });
        binaryParts.push(rec.buffer);
        offset += byteLen;
      }

      if (slotManifest.length === 0) {
        setBackupStatus('');
        showToast('目前尚無已匯入的 .glb 模型；若僅需備份設定請點「匯出純參數 JSON」');
        return;
      }

      const headerObj = {
        app: 'DreamStudio3D',
        version: '2.9',
        dbName: GLB_DB_NAME,
        exportedAt: new Date().toISOString(),
        room: getRoomSnapshot(),
        slots: slotManifest,
      };
      const headerBytes = new TextEncoder().encode(JSON.stringify(headerObj));
      const prefixBuf = new ArrayBuffer(16);
      const prefixU8 = new Uint8Array(prefixBuf);
      for (let i = 0; i < 8; i++) prefixU8[i] = PACK_MAGIC.charCodeAt(i);
      const dv = new DataView(prefixBuf);
      dv.setUint32(8, 1, true);
      dv.setUint32(12, headerBytes.byteLength, true);

      const bundleBlob = new Blob([prefixBuf, headerBytes, ...binaryParts], { type: 'application/octet-stream' });
      const fname = `dream-studio-3d-backup-${formatDateStamp()}.ds3dpack`;
      triggerBlobDownload(bundleBlob, fname);

      const totalMB = (bundleBlob.size / (1024 * 1024)).toFixed(2);
      setBackupStatus(`✅ 已匯出 ${slotManifest.length} 組模型（${totalMB} MB）`);
      showToast(`📦 已匯出完整備份包：${slotManifest.length} 組 .glb＋參數（${totalMB} MB）`);
      setTimeout(() => setBackupStatus(''), 4000);
    } catch (err) {
      console.error('Full pack export error:', err);
      setBackupStatus('');
      showToast('❌ 完整備份包匯出失敗，請重試');
    } finally {
      backupBusy = false;
    }
  };

  // 4) Import Full Backup Pack (.ds3dpack)
  const importPackInput = document.getElementById('glb-import-pack-input');
  document.getElementById('glb-import-pack-btn').onclick = () => {
    if (backupBusy) return;
    importPackInput.click();
  };
  importPackInput.onchange = async e => {
    const file = e.target.files[0];
    importPackInput.value = '';
    if (!file || backupBusy) return;
    backupBusy = true;
    try {
      setBackupStatus(`讀取備份包：${file.name}...`);
      const fullBuf = await file.arrayBuffer();
      if (fullBuf.byteLength < 16) throw new Error('File too small');

      const magic = new TextDecoder().decode(new Uint8Array(fullBuf, 0, 8));
      if (magic !== PACK_MAGIC) {
        setBackupStatus('');
        showToast('❌ 檔案格式不符，請選擇 .ds3dpack 完整備份包');
        return;
      }
      const dv = new DataView(fullBuf);
      const packVer = dv.getUint32(8, true);
      const headerLen = dv.getUint32(12, true);
      if (packVer !== 1 || 16 + headerLen > fullBuf.byteLength) {
        throw new Error('Corrupted header');
      }

      const headerStr = new TextDecoder().decode(new Uint8Array(fullBuf, 16, headerLen));
      const header = JSON.parse(headerStr);
      if (!header || !Array.isArray(header.slots)) throw new Error('Invalid manifest');

      const payloadStart = 16 + headerLen;
      let restored = 0;
      let failed = 0;
      let totalBytes = 0;
      let dbSavedAll = true;
      const totalItems = header.slots.length;

      for (let i = 0; i < totalItems; i++) {
        const entry = header.slots[i];
        const slot = customSlots[entry.slotId];
        if (!slot) continue;

        const sStart = payloadStart + entry.offset;
        const sEnd = sStart + entry.byteSize;
        if (sStart < payloadStart || sEnd > fullBuf.byteLength) {
          failed++;
          continue;
        }

        setBackupStatus(`正在還原 (${i + 1}/${totalItems})：${entry.fileName || entry.slotId}`);
        const slotBuf = fullBuf.slice(sStart, sEnd);
        const cleanParams = sanitizeSlotParams(entry.params);
        try {
          const gltf = await parseGLBArrayBuffer(slotBuf);
          mountGltfToSlot(slot, gltf, {
            fileName: entry.fileName || `${slot.id}.glb`,
            byteSize: slotBuf.byteLength,
            params: cleanParams,
            source: 'idb',
          });
          delete stagedSlotParams[slot.id];

          try {
            await idbPutSlotRecord({
              slotId: slot.id,
              fileName: slot.fileName,
              byteSize: slotBuf.byteLength,
              buffer: slotBuf,
              params: getSlotParamsObj(slot),
              updatedAt: Date.now(),
            });
            delete fallbackSlotBuffers[slot.id];
          } catch (dbErr) {
            dbSavedAll = false;
            fallbackSlotBuffers[slot.id] = { fileName: slot.fileName, byteSize: slotBuf.byteLength, buffer: slotBuf };
            console.warn(`IndexedDB write failed for ${slot.id}:`, dbErr);
          }
          restored++;
          totalBytes += slotBuf.byteLength;
        } catch (mErr) {
          failed++;
          console.warn(`Failed to mount ${entry.slotId} from pack:`, mErr);
        }
        await new Promise(r => setTimeout(r, 0));
      }

      if (header.room) applyRoomSnapshot(header.room);
      refreshGlbSummaryAndBadges();
      updateSlotUI();
      markShadowsDirty();

      const mb = (totalBytes / (1024 * 1024)).toFixed(2);
      const failTxt = failed > 0 ? `（${failed} 組略過）` : '';
      const dbTxt = dbSavedAll ? '並寫入本機永久記憶' : '（部分未寫入本機記憶，空間可能不足）';
      setBackupStatus(`✅ 還原完成：${restored} 組模型（${mb} MB）`);
      showToast(`📂 已還原 ${restored} 組 3D 模型（${mb} MB）${failTxt}${dbTxt}`);
      setTimeout(() => setBackupStatus(''), 4500);
    } catch (err) {
      console.error('Full pack import error:', err);
      setBackupStatus('');
      showToast('❌ 完整備份包讀取失敗，請確認檔案未損毀');
    } finally {
      backupBusy = false;
    }
  };

  return {
    refreshGlbSummaryAndBadges,
    updateSlotUI,
    restoreAllSavedGLBs,
    autoMountStaticModels,
  };
}
