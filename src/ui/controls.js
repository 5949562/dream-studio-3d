import * as THREE from 'three';
import { camera, renderer, composer, bloomPass, orbitControls, markShadowsDirty } from '../core/engine.js';
import {
  state,
  QUALITY_TIERS,
  RGB_THEMES,
  TIME_PRESETS,
  WORKLOADS,
  CAM_PRESETS,
} from '../core/state.js';
import { interactiveMeshes } from '../core/slots.js';
import { updateAIOLcd } from '../core/textures.js';
import {
  neonMat,
  underglowMat,
  coveMat,
  downlightLensMat,
  lgLedMat,
  lgLedInnerMat,
  customMonitorRgbMats,
  customKeyboardRgbMats,
  applyMaterialQualityTier,
} from '../core/materials.js';
import {
  triggerKick,
  triggerSnare,
  triggerHat,
  trigger808,
  triggerChord,
  updateAudioParams,
  toggleBeat,
  mpc2DPadEls,
} from '../systems/audio.js';
import { showToast } from './toast.js';

export function setupControls({
  lighting,
  centerDeskRefs,
  pcRefs,
  musicRefs,
  audioStageRefs,
  onMarkScreenDirty,
}) {
  const hoverTip = document.getElementById('hover-tip');
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  let camAnim = null;
  let isOrbitDragging = false;
  let drawerVisible = window.innerWidth > 768;
  let activeDrawerTab = 'pc';
  const drawerEl = document.getElementById('control-drawer');

  orbitControls.addEventListener('start', () => {
    camAnim = null;
    isOrbitDragging = true;
    hoverTip.style.opacity = '0';
  });
  orbitControls.addEventListener('end', () => {
    isOrbitDragging = false;
  });

  // Late-bound FPS controls reference
  let fpsCtrl = null;
  function attachFpsControls(ctrl) {
    fpsCtrl = ctrl;
  }

  function setDrawerVisible(vis) {
    drawerVisible = Boolean(vis);
    drawerEl.classList.toggle('drawer-hidden', !drawerVisible);
    document.querySelectorAll('.drawer-toggle-btn').forEach(b => b.classList.toggle('active', drawerVisible));
  }

  function openDrawerTab(tab) {
    activeDrawerTab = tab;
    setDrawerVisible(true);
    document.getElementById('mobile-more-menu')?.classList.add('hidden');
    document.querySelectorAll('.drawer-tab').forEach(b => {
      const act = b.dataset.tab === tab;
      const isGlb = b.dataset.tab === 'glb';
      const isAi = b.dataset.tab === 'ai';
      b.classList.toggle('active', act);
      b.classList.toggle('bg-violet-600/85', act);
      b.classList.toggle('text-white', act);
      b.classList.toggle('text-slate-300', !act && !isGlb && !isAi);
      b.classList.toggle('text-cyan-300', !act && isGlb);
      b.classList.toggle('text-amber-300', !act && isAi);
    });
    document.querySelectorAll('.tab-panel').forEach(p => {
      const isMatch = p.id === `tab-${tab}`;
      p.classList.toggle('hidden', !isMatch);
      if (p.id === 'tab-ai') {
        p.classList.toggle('flex', isMatch);
      }
    });
  }

  function flyTo(key) {
    if (fpsCtrl) fpsCtrl.clearAllKeys();
    if (state.navMode === 'fps' && fpsCtrl) fpsCtrl.setNavMode('orbit');
    const p = CAM_PRESETS[key];
    if (!p) return;
    camAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: orbitControls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      t: 0,
    };
    document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('active', b.dataset.cam === key));
  }

  function setQualityTier(tier, silent = false) {
    if (!QUALITY_TIERS[tier]) return;
    state.quality = tier;
    const q = QUALITY_TIERS[tier];
    const dpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(dpr);
    composer.setSize(window.innerWidth, window.innerHeight);

    if (lighting.sunDirLight.shadow.mapSize.x !== q.sunShadow) {
      lighting.sunDirLight.shadow.mapSize.set(q.sunShadow, q.sunShadow);
      if (lighting.sunDirLight.shadow.map) {
        lighting.sunDirLight.shadow.map.dispose();
        lighting.sunDirLight.shadow.map = null;
      }
    }
    lighting.deskTaskLight.castShadow = q.spotShadow;
    if (!q.spotShadow && lighting.deskTaskLight.shadow.map) {
      lighting.deskTaskLight.shadow.map.dispose();
      lighting.deskTaskLight.shadow.map = null;
    }
    applyMaterialQualityTier(tier);
    if (tier === 'perf') {
      lighting.lgScreenSpillLight.intensity = 0;
    }
    markShadowsDirty();

    document.querySelectorAll('.quality-btn').forEach(b => { b.textContent = q.label; });
    if (!silent) showToast(`已切換效能模式：${q.label}（陰影 ${q.sunShadow}px / Bloom ${q.bloom ? '開' : '關'}）`);
  }

  function setWindowOpen(open, silent = false) {
    state.windowOpen = Boolean(open);
    state.windowOpenTarget = state.windowOpen ? 1 : 0;
    document.querySelectorAll('.win-toggle-btn').forEach(btn => {
      btn.classList.toggle('active', state.windowOpen);
      btn.textContent = state.windowOpen ? '🪟 開窗' : '🪟 關窗';
    });
    if (!silent) {
      showToast(state.windowOpen
        ? `🪟 電動隔音遮板已滑開（${TIME_PRESETS[state.timeOfDay].label}）`
        : '🪟 電動聲學遮板已關閉（切換為全封閉暗房零漏光模式）');
    }
  }

  function toggleWindowOpen() {
    setWindowOpen(!state.windowOpen);
  }

  const TIME_ICONS = { day: '☀️', sunset: '🌅', night: '🌙' };
  function setTimeOfDay(tod, silent = false) {
    if (!TIME_PRESETS[tod]) return;
    state.timeOfDay = tod;
    document.querySelectorAll('.time-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.time === tod);
    });
    const mTimeBtn = document.getElementById('btn-mobile-time');
    if (mTimeBtn) mTimeBtn.textContent = TIME_ICONS[tod] || '☀️';
    lighting.applyWindowAndTimeLighting();
    if (!silent) {
      const suffix = state.windowOpen ? '' : '（目前為關窗暗房，按「🪟 關窗」即可開窗賞景）';
      showToast(`窗外時段：${TIME_PRESETS[tod].label}${suffix}`);
    }
  }

  function applyRgbTheme(theme) {
    state.rgbTheme = theme;
    const t = RGB_THEMES[theme];
    lighting.rgbLightL.color.setHex(t.primary);
    lighting.rgbLightR.color.setHex(t.secondary);
    neonMat.color.setHex(t.primary);
    neonMat.emissive.setHex(t.primary);
    underglowMat.color.setHex(t.secondary);
    underglowMat.emissive.setHex(t.secondary);
    lgLedMat.emissive.setHex(t.primary);
    lgLedMat.color.setHex(t.primary);
    lgLedInnerMat.emissive.setHex(t.secondary);
    centerDeskRefs.lgRearLight.color.setHex(t.primary);
    customMonitorRgbMats.forEach(m => {
      if (m.emissive) m.emissive.setHex(t.primary);
      if (m.color) m.color.setHex(t.primary);
    });
    customKeyboardRgbMats.forEach(m => {
      if (m.emissive) m.emissive.setHex(t.secondary);
      if (m.color) m.color.setHex(t.secondary);
    });
    if (theme !== 'aurora') {
      pcRefs.ramLedMats.forEach(({ mat }) => mat.emissive.setHex(t.primary));
      pcRefs.gpuRgbMats.forEach(m => m.emissive.setHex(t.secondary));
      pcRefs.caseArgbMats.forEach((m, i) => m.emissive.setHex(i % 2 === 0 ? t.primary : t.secondary));
    }
    if (state.roomMode === 'gaming') {
      coveMat.emissive.setHex(t.primary);
      coveMat.emissiveIntensity = 2.2;
    }
    document.querySelectorAll('.rgb-dot').forEach(d => {
      const isAct = d.dataset.rgb === theme;
      d.classList.toggle('ring-2', isAct);
      d.classList.toggle('ring-white/80', isAct);
      d.classList.toggle('opacity-100', isAct);
      d.classList.toggle('opacity-75', !isAct);
    });
  }

  function setRoomMode(mode) {
    state.roomMode = mode;
    document.querySelectorAll('.mode-studio-btn').forEach(b => b.classList.toggle('active', mode === 'studio'));
    document.querySelectorAll('.mode-gaming-btn').forEach(b => b.classList.toggle('active', mode === 'gaming'));
    if (mode === 'studio') {
      lighting.warmMainLight.intensity = 2.8;
      lighting.deskTaskLight.intensity = 2.2;
      lighting.rgbLightL.intensity = 0;
      lighting.rgbLightR.intensity = 0;
      neonMat.emissiveIntensity = 0.1;
      underglowMat.emissiveIntensity = 0.22;
      coveMat.emissive.setHex(0xffb36b);
      coveMat.emissiveIntensity = 1.25;
      downlightLensMat.emissiveIntensity = 1.4;
      bloomPass.strength = 0.24;
      showToast('🎙️ 切換至：暖木錄音室模式');
    } else {
      lighting.warmMainLight.intensity = 0.55;
      lighting.deskTaskLight.intensity = 1.0;
      lighting.rgbLightL.intensity = 3.0;
      lighting.rgbLightR.intensity = 3.0;
      neonMat.emissiveIntensity = 3.4;
      underglowMat.emissiveIntensity = 2.6;
      downlightLensMat.emissiveIntensity = 0.35;
      bloomPass.strength = 0.42;
      applyRgbTheme(state.rgbTheme);
      showToast('🎮 切換至：賽博電競 RGB 氛圍模式');
    }
    lighting.applyWindowAndTimeLighting();
  }

  function setExplode(val) {
    state.explodeTarget = val / 100;
    document.getElementById('explode-slider').value = val;
    document.getElementById('explode-val').textContent = `${val}%`;
  }

  function setScreenMode(mode) {
    state.screenMode = mode;
    onMarkScreenDirty();
    document.querySelectorAll('.scr-btn').forEach(b => {
      const act = b.dataset.scr === mode;
      b.classList.toggle('active', act);
      b.classList.toggle('bg-violet-600/80', act);
      b.classList.toggle('text-white', act);
      b.classList.toggle('bg-white/10', !act);
      b.classList.toggle('text-slate-200', !act);
    });
    const names = { daw: '5K2K 165Hz DAW', game: 'WFHD 330Hz 遊戲', ai: '雙卡 128GB AI 監控', promo: 'UltraGear 45" 宣傳圖' };
    showToast(`LG 45 吋螢幕：${names[mode]}`);
  }

  function setShowWaves(visible, silent = false) {
    state.showWaves = Boolean(visible);
    audioStageRefs.waveGroup.visible = state.showWaves;
    document.querySelectorAll('.waves-btn').forEach(x => x.classList.toggle('active', state.showWaves));
    if (!silent) showToast(state.showWaves ? '🌊 已開啟斜角喇叭聲波傳導' : '🌊 已關閉聲波傳導');
  }

  function setShowLabels(visible, silent = false) {
    state.showLabels = Boolean(visible);
    const btn = document.getElementById('btn-labels-toggle');
    if (btn) {
      btn.textContent = state.showLabels ? '🏷️ 標籤: 開' : '🏷️ 標籤: 關';
      btn.classList.toggle('bg-cyan-500/25', state.showLabels);
      btn.classList.toggle('border', state.showLabels);
      btn.classList.toggle('border-cyan-400/45', state.showLabels);
      btn.classList.toggle('text-cyan-200', state.showLabels);
      btn.classList.toggle('bg-white/10', !state.showLabels);
      btn.classList.toggle('text-slate-300', !state.showLabels);
    }
    if (!silent) showToast(state.showLabels ? '🏷️ 已開啟零件浮動標籤' : '🏷️ 已隱藏零件浮動標籤');
  }

  function setWorkload(loadKey, silent = false) {
    if (!WORKLOADS[loadKey]) return false;
    state.workload = loadKey;
    const w = WORKLOADS[state.workload];
    document.querySelectorAll('.load-btn').forEach(x => {
      const act = x.dataset.load === state.workload;
      x.classList.toggle('active', act);
      x.classList.toggle('bg-emerald-600/80', act && state.workload === 'idle');
      x.classList.toggle('bg-cyan-600/80', act && state.workload === 'game');
      x.classList.toggle('bg-rose-600/80', act && state.workload === 'ai');
      x.classList.toggle('text-white', act);
      x.classList.toggle('bg-white/10', !act);
      x.classList.toggle('hover:bg-white/20', !act);
      x.classList.toggle('text-slate-200', !act);
    });
    const wattEl = document.getElementById('tel-watt');
    if (wattEl) {
      wattEl.textContent = `${w.watt} W`;
      wattEl.className = `${w.wattClass} font-bold text-sm`;
    }
    const tempEl = document.getElementById('tel-temp');
    if (tempEl) tempEl.textContent = `${w.cpuT}°C / ${w.gpuT}°C`;
    const vramEl = document.getElementById('tel-vram');
    if (vramEl) vramEl.textContent = w.vram;
    const perfEl = document.getElementById('tel-perf');
    if (perfEl) perfEl.textContent = w.perf;
    updateAIOLcd();
    if (!silent) showToast(`⚡ 主機負載切換為：${w.perf}（${w.watt}W）`);
    return true;
  }

  function setNasOpen(open, silent = false) {
    state.nasOpen = Boolean(open);
    if (!silent) {
      showToast(state.nasOpen ? '💾 已拉出 6 顆 WD Gold 10TB 金標企業碟（RAID 6）' : '💾 已推入 NAS 硬碟抽屜');
    }
  }

  function toggleNasTrays() {
    setNasOpen(!state.nasOpen);
  }

  function setBeatPlaying(playing) {
    const want = Boolean(playing);
    if (want !== state.beatPlaying) {
      toggleBeat(musicRefs.flash3DMpcPad);
    }
    return state.beatPlaying;
  }

  function inspectPcPartByKeyword(keyword) {
    const q = String(keyword || '').trim().toLowerCase();
    if (!q) {
      return {
        found: false,
        availableParts: pcRefs.pcParts.map(p => p.shortLabel),
      };
    }
    const match = pcRefs.pcParts.find(p =>
      p.name.toLowerCase().includes(q) ||
      p.shortLabel.toLowerCase().includes(q) ||
      p.spec.toLowerCase().includes(q)
    );
    if (!match) {
      return {
        found: false,
        availableParts: pcRefs.pcParts.map(p => p.shortLabel),
      };
    }
    const nameEl = document.getElementById('part-name');
    const specEl = document.getElementById('part-spec');
    const priceEl = document.getElementById('part-price');
    if (nameEl) nameEl.textContent = match.name;
    if (specEl) specEl.textContent = match.spec;
    if (priceEl) priceEl.textContent = match.price;
    return {
      found: true,
      name: match.name,
      shortLabel: match.shortLabel,
      spec: match.spec,
      price: match.price,
    };
  }

  // =========================================================
  // RAYCASTING (VISIBILITY FILTER + PINCH-ZOOM GUARD)
  // =========================================================
  function isObjectVisible(obj) {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  let downX = 0;
  let downY = 0;
  let lastHoverRaycastMs = 0;
  const activeCanvasPointers = new Set();
  let multiTouchInGesture = false;

  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || (fpsCtrl && fpsCtrl.isDraggingLook()) || isOrbitDragging || state.navMode === 'fps') {
      hoverTip.style.opacity = '0';
      return;
    }
    const now = performance.now();
    if (now - lastHoverRaycastMs < 55) return;
    lastHoverRaycastMs = now;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, true).filter(h => isObjectVisible(h.object));
    if (hits.length) {
      let obj = hits[0].object;
      while (obj && !obj.userData?.tip) obj = obj.parent;
      if (obj && obj.userData.tip) {
        hoverTip.textContent = obj.userData.tip;
        hoverTip.style.left = `${e.clientX}px`;
        hoverTip.style.top = `${e.clientY}px`;
        hoverTip.style.opacity = '1';
        renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }
    hoverTip.style.opacity = '0';
    renderer.domElement.style.cursor = 'grab';
  });

  renderer.domElement.addEventListener('pointerdown', e => {
    activeCanvasPointers.add(e.pointerId);
    if (activeCanvasPointers.size > 1) multiTouchInGesture = true;
    if (activeCanvasPointers.size === 1) {
      multiTouchInGesture = false;
      downX = e.clientX;
      downY = e.clientY;
    }
    document.getElementById('mobile-more-menu')?.classList.add('hidden');
  });

  renderer.domElement.addEventListener('pointercancel', e => {
    activeCanvasPointers.delete(e.pointerId);
    if (activeCanvasPointers.size === 0) multiTouchInGesture = false;
  });

  renderer.domElement.addEventListener('pointerup', e => {
    activeCanvasPointers.delete(e.pointerId);
    const wasMulti = multiTouchInGesture;
    if (activeCanvasPointers.size === 0) multiTouchInGesture = false;
    if (wasMulti) return;
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    const tapTol = e.pointerType === 'touch' ? 12 : 6;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > tapTol) return;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, true).filter(h => isObjectVisible(h.object));
    if (!hits.length) return;
    let obj = hits[0].object;
    while (obj && !obj.userData?.action) obj = obj.parent;
    if (!obj) return;

    const { action, name, spec, price } = obj.userData;
    if (action === 'inspectPart') {
      openDrawerTab('pc');
      document.getElementById('part-name').textContent = name;
      document.getElementById('part-spec').textContent = spec;
      document.getElementById('part-price').textContent = price;
      if (state.explodeTarget < 0.1) {
        if (state.navMode === 'orbit') flyTo('pc');
        setExplode(100);
      }
      showToast(`檢視零件：${name}`);
    } else if (action === 'openPcTab') {
      openDrawerTab('pc');
      showToast('已開啟雙卡主機控制台');
    } else if (action === 'cycleScreen') {
      const order = ['daw', 'game', 'ai', 'promo'];
      setScreenMode(order[(order.indexOf(state.screenMode) + 1) % order.length]);
    } else if (action === 'toggleRoomMode') {
      setRoomMode(state.roomMode === 'gaming' ? 'studio' : 'gaming');
    } else if (action === 'toggleWindow') {
      toggleWindowOpen();
    } else if (action === 'toggleNas') {
      toggleNasTrays();
    } else if (action === 'openMixer') {
      openDrawerTab('mixer');
      showToast('已開啟 UA Apollo X4 與 SSL UF8 調音台');
    } else if (action === 'openMpc') {
      openDrawerTab('mpc');
      showToast('已開啟 AKAI MPC LIVE III 與 Nord Stage 4');
    }
  });

  // =========================================================
  // BUTTON, KNOB, FADER, MPC & NORD UI WIRING
  // =========================================================
  document.querySelectorAll('button, input[type="range"]').forEach(el => {
    el.addEventListener('mouseup', () => el.blur());
    el.addEventListener('change', () => el.blur());
  });

  document.querySelectorAll('.mode-studio-btn').forEach(b => (b.onclick = () => setRoomMode('studio')));
  document.querySelectorAll('.mode-gaming-btn').forEach(b => (b.onclick = () => setRoomMode('gaming')));
  document.querySelectorAll('.win-toggle-btn').forEach(b => (b.onclick = () => toggleWindowOpen()));
  document.querySelectorAll('.time-btn').forEach(b => (b.onclick = () => setTimeOfDay(b.dataset.time)));

  const mobileTimeBtn = document.getElementById('btn-mobile-time');
  if (mobileTimeBtn) {
    mobileTimeBtn.onclick = () => {
      const order = ['day', 'sunset', 'night'];
      setTimeOfDay(order[(order.indexOf(state.timeOfDay) + 1) % order.length]);
    };
  }

  document.querySelectorAll('.rgb-dot').forEach(d => {
    d.onclick = () => {
      applyRgbTheme(d.dataset.rgb);
      if (state.roomMode !== 'gaming') setRoomMode('gaming');
    };
  });

  document.querySelectorAll('.quality-btn').forEach(b => {
    b.onclick = () => {
      const order = ['perf', 'balanced', 'ultra'];
      setQualityTier(order[(order.indexOf(state.quality) + 1) % order.length]);
    };
  });

  document.querySelectorAll('.waves-btn').forEach(b => {
    b.onclick = () => setShowWaves(!state.showWaves);
  });

  document.querySelectorAll('.ai-open-btn').forEach(b => {
    b.onclick = () => openDrawerTab('ai');
  });

  document.querySelectorAll('.nav-mode-btn').forEach(b => {
    b.onclick = () => {
      document.getElementById('mobile-more-menu')?.classList.add('hidden');
      if (fpsCtrl) fpsCtrl.setNavMode(state.navMode === 'orbit' ? 'fps' : 'orbit');
    };
  });

  document.getElementById('btn-fps-reset').onclick = () => fpsCtrl && fpsCtrl.resetFpsToEntrance();
  document.getElementById('btn-fps-exit').onclick = () => fpsCtrl && fpsCtrl.setNavMode('orbit');

  document.querySelectorAll('.drawer-toggle-btn').forEach(b => {
    b.onclick = () => {
      document.getElementById('mobile-more-menu')?.classList.add('hidden');
      setDrawerVisible(!drawerVisible);
    };
  });
  document.getElementById('btn-drawer-close').onclick = () => setDrawerVisible(false);

  const moreMenu = document.getElementById('mobile-more-menu');
  const moreBtn = document.getElementById('btn-mobile-more');
  if (moreBtn && moreMenu) {
    moreBtn.onclick = () => {
      const willOpen = moreMenu.classList.contains('hidden');
      moreMenu.classList.toggle('hidden', !willOpen);
      if (willOpen) setDrawerVisible(false);
    };
    document.getElementById('btn-close-more').onclick = () => moreMenu.classList.add('hidden');
  }

  document.querySelectorAll('.clean-ui-btn').forEach(b => {
    b.onclick = () => {
      document.body.classList.add('ui-clean');
      document.getElementById('mobile-more-menu')?.classList.add('hidden');
      showToast('👁️ 純淨滿版模式（點右上角可恢復介面）');
    };
  });
  document.getElementById('btn-exit-clean').onclick = () => {
    document.body.classList.remove('ui-clean');
  };

  document.querySelectorAll('.drawer-tab').forEach(b => (b.onclick = () => openDrawerTab(b.dataset.tab)));
  document.querySelectorAll('.cam-btn').forEach(b => {
    b.onclick = () => {
      flyTo(b.dataset.cam);
      if (b.dataset.cam === 'pc' && window.innerWidth > 768) openDrawerTab('pc');
    };
  });

  document.getElementById('btn-focus-pc').onclick = () => flyTo('pc');
  document.getElementById('explode-slider').oninput = e => setExplode(Number(e.target.value));
  document.getElementById('btn-explode-toggle').onclick = () => setExplode(state.explodeTarget > 0.5 ? 0 : 100);

  document.getElementById('btn-labels-toggle').onclick = () => setShowLabels(!state.showLabels);

  document.querySelectorAll('.load-btn').forEach(b => {
    b.onclick = () => setWorkload(b.dataset.load, true);
  });

  document.querySelectorAll('.scr-btn').forEach(b => (b.onclick = () => setScreenMode(b.dataset.scr)));
  document.getElementById('btn-nas-toggle').onclick = toggleNasTrays;
  document.getElementById('btn-beat-toggle').onclick = () => toggleBeat(musicRefs.flash3DMpcPad);

  document.querySelectorAll('.knob').forEach(knob => {
    const ind = knob.querySelector('.knob-indicator');
    const param = knob.dataset.param;
    let val = parseFloat(knob.dataset.val);
    const renderKnob = () => {
      const deg = -135 + val * 270;
      ind.style.transform = `rotate(${deg}deg)`;
      if (param === 'volume') {
        state.knobVol = val;
        document.getElementById('val-volume').textContent = `${((val - 1) * 36).toFixed(1)} dB`;
        centerDeskRefs.apolloKnob.rotation.y = (deg * Math.PI) / 180;
      } else if (param === 'gain') {
        state.knobGain = val;
        document.getElementById('val-gain').textContent = `${((val - 0.5) * 24).toFixed(1)} dB`;
      } else {
        state.knobFilter = val;
        const hz = Math.round(500 + val * val * 17500);
        document.getElementById('val-filter').textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
      }
      updateAudioParams();
    };
    renderKnob();
    let dragging = false;
    let startY = 0;
    let startVal = val;
    knob.addEventListener('pointerdown', e => {
      dragging = true;
      startY = e.clientY;
      startVal = val;
      knob.setPointerCapture(e.pointerId);
    });
    knob.addEventListener('pointermove', e => {
      if (!dragging) return;
      val = THREE.MathUtils.clamp(startVal + (startY - e.clientY) * 0.006, 0, 1);
      renderKnob();
    });
    knob.addEventListener('pointerup', () => { dragging = false; });
    knob.addEventListener('pointercancel', () => { dragging = false; });
  });

  document.querySelectorAll('.fader-v').forEach(f => {
    f.addEventListener('input', e => {
      const idx = Number(e.target.dataset.fader);
      state.faderLevels[idx] = Number(e.target.value) / 100;
      if (centerDeskRefs.uf8FaderKnobs[idx]) {
        centerDeskRefs.uf8FaderKnobs[idx].position.z = 0.07 - state.faderLevels[idx] * 0.12;
      }
      updateAudioParams();
    });
  });

  const mpcPadDefs = [
    { n: 'KICK', c: '#f43f5e', fn: () => triggerKick() },         { n: 'SNARE', c: '#f97316', fn: () => triggerSnare() },
    { n: 'CL HAT', c: '#eab308', fn: () => triggerHat(false) },   { n: 'OP HAT', c: '#84cc16', fn: () => triggerHat(true) },
    { n: '808 C', c: '#06b6d4', fn: () => trigger808(55) },       { n: '808 D', c: '#0ea5e9', fn: () => trigger808(61.7) },
    { n: '808 F', c: '#3b82f6', fn: () => trigger808(73.4) },     { n: '808 G', c: '#6366f1', fn: () => trigger808(82.4) },
    { n: 'Am7', c: '#a855f7', fn: () => triggerChord([220, 261.6, 329.6, 392]) },
    { n: 'Dm7', c: '#c084fc', fn: () => triggerChord([293.7, 349.2, 440, 523.3]) },
    { n: 'Fmaj7', c: '#d946ef', fn: () => triggerChord([174.6, 220, 261.6, 329.6]) },
    { n: 'Em7', c: '#ec4899', fn: () => triggerChord([164.8, 196, 246.9, 293.7]) },
    { n: 'KICK 2', c: '#fb7185', fn: () => triggerKick(0.8) },    { n: 'RIM', c: '#fbbf24', fn: () => triggerSnare(0.6) },
    { n: 'SHKR', c: '#34d399', fn: () => triggerHat(false) },     { n: 'CHRD+', c: '#38bdf8', fn: () => triggerChord([261.6, 329.6, 392, 493.9]) },
  ];
  const mpcGrid = document.getElementById('mpc-grid');
  mpcPadDefs.forEach((p, idx) => {
    const el = document.createElement('button');
    el.className = 'mpc-pad';
    el.style.setProperty('--pad-color', p.c);
    el.textContent = p.n;
    el.onpointerdown = () => { p.fn(); musicRefs.flash3DMpcPad(idx); };
    mpcGrid.appendChild(el);
    mpc2DPadEls.push(el);
  });

  const nordWrap = document.getElementById('nord-keys');
  [['C4', 261.6], ['D4', 293.7], ['E4', 329.6], ['F4', 349.2], ['G4', 392.0], ['A4', 440.0], ['B4', 493.9], ['C5', 523.3]].forEach(([lbl, freq]) => {
    const k = document.createElement('button');
    k.className = 'piano-key-w';
    k.textContent = lbl;
    k.onpointerdown = () => triggerChord([freq, freq * 1.5]);
    nordWrap.appendChild(k);
  });

  const labelsLayer = document.getElementById('labels-layer');
  const partLabelEls = pcRefs.pcParts.map(p => {
    const div = document.createElement('div');
    div.className = 'part-label';
    div.textContent = p.shortLabel;
    div.style.opacity = '0';
    labelsLayer.appendChild(div);
    return div;
  });

  return {
    attachFpsControls,
    setDrawerVisible,
    openDrawerTab,
    flyTo,
    setQualityTier,
    setWindowOpen,
    toggleWindowOpen,
    setTimeOfDay,
    setRoomMode,
    applyRgbTheme,
    setScreenMode,
    setExplode,
    setWorkload,
    setShowLabels,
    setShowWaves,
    setNasOpen,
    setBeatPlaying,
    inspectPcPartByKeyword,
    partLabelEls,
    getCamAnim: () => camAnim,
    setCamAnim: val => { camAnim = val; },
    isDrawerVisible: () => drawerVisible,
    getActiveDrawerTab: () => activeDrawerTab,
  };
}
