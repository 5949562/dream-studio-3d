import { GoogleGenAI } from '@google/genai';
import { captureViewportJpeg } from '../core/engine.js';
import { state, WORKLOADS, CAM_PRESETS, TIME_PRESETS } from '../core/state.js';
import { customSlots } from '../core/slots.js';
import { showToast } from '../ui/toast.js';

const MODEL_ID = 'gemini-helium';
const API_KEY_STORAGE_KEY = 'dreamStudio3d_geminiApiKey';
const MAX_TOOL_ROUNDS = 6;

const STUDIO_SYSTEM_INSTRUCTION = `你是「夢想環境 3D 旗艦模擬器」內建的 AI 工作室導演與硬體顧問（AI Studio Director & Gear Advisor）。
預設使用繁體中文回覆；若使用者以英文提問則以英文回覆。回覆保持精煉、專業、可執行。

【空間規格與預算】
- 20 坪頂級音樂／影音製作工作室 ＋ 本地大型 AI 算力工作站 ＋ 10G 個人小型機房
- 3D 尺寸：寬 7.2m × 深 9.2m × 高 3.0m，ㄇ字型三桌格局；預估總預算約 NT$1,018 萬 ～ 1,022 萬（未含線材、19吋機櫃、聲學裝修與獨立水電專線）
- 右側牆為大型雙層隔音景觀窗＋3片電動伸縮木格柵遮光板（開關窗快捷鍵 G），窗外含陽台、遠山與 28 棟都市天際線

【定案核心硬體】
- 雙卡 AI 工作站主機（128GB GDDR7 VRAM，MSI MEG MAESTRO 900R，支援 11 層正向分層拆解）：
  - CPU：AMD Ryzen 9 9950X3D2（16C32T，雙 3D V-Cache）
  - MB：MSI MEG X870E GODLIKE MAX（雙 10G/5G，Wi-Fi 7，PCI_E1/E2 Gen5 x8/x8）
  - RAM：G.SKILL Trident Z5 Neo RGB 256GB（64GB×4 DDR5-6000 CL36）
  - GPU：MSI RTX 5090 32G GAMING TRIO OC ＋ NVIDIA RTX PRO 6000 Blackwell Max-Q 96GB ECC（共 128GB VRAM）
  - SSD：Samsung 9100 PRO 8TB（Gen5）＋ Crucial T710 4TB（Gen5）
  - 散熱/電供：MSI MEG CoreLiquid E15 360（6.67吋曲面螢幕）、Silver King 液金、MSI MPG Ai1600TS 1600W 鈦金（雙原生 12V-2x6）
  - 擴充：圓剛 GC575 Live Gamer 4K 2.1（已移除 AE-X 騰出 PCI_E3）
- 螢幕與周邊：LG UltraGear 45GX950A-B（45吋 5K2K 800R 曲面 OLED，165Hz ↔ 330Hz，DP 2.1）、SSL UF8、UA Apollo X4 Gen 2、SteelSeries Arctis Nova Elite、Logitech G915 X / G Pro X 3
- 10G 網路與儲存：Synology DS1823xs+（6×WD Gold 10TB RAID 6，可用 40TB / ~36.4 TiB）、ASUS ROG Rapture GT-BN98（Wi-Fi 8，雙 10GbE）
- 聲場與音樂設備：Genelec 8361A+W371A（一對）、Amphion Krypton3X（一對）、PSI Audio AVAA C214（一對）、Gryphon Diablo 333、Master Fidelity NADAC C/D、PS Audio P20、Furman IT-Reference 20i、Nord Stage 4、AKAI MPC LIVE III、HeadAmp BHSE、Audeze CRBN2×2、人聲錄音間（SONY C-800G、Neumann M 49 V）

【4 組獨立電力迴路】
1. 110V / 15A（原房間）：UPS #2 飛瑞 5SC1500（螢幕＋NAS＋路由＋USB 周邊）
2. 110V / 20A（專線）：UPS #1（2000VA / 1800W 在線式純正弦波，專顧雙卡主機；注意 1321W AI 負載餘裕）
3. 220V / 20A（專線）：Gryphon Diablo 333 旗艦綜擴
4. 110V / 20A（專線×2）：PS Audio P20（Hi-End 前端）與 Furman IT-Reference 20i（Genelec＋錄音室機架）

【操作原則】
- 當使用者要求切換燈光氛圍、開關窗、調整主機拆解/負載、移動鏡頭、切換螢幕/NAS/節拍/畫質、查詢狀態或檢視當前 3D 畫面時，請主動呼叫對應工具（可一次呼叫多個工具）。
- 需要確認視覺構圖、燈光氣氛或物件位置時，可呼叫 capture_viewport_snapshot 取得即時 3D 截圖。`;

const STUDIO_TOOLS = [
  {
    type: 'function',
    name: 'set_studio_atmosphere',
    description: '調整工作室室內外燈光模式、窗外時段、電動景觀窗開合、RGB 主題或聲波傳導視覺化。',
    parameters: {
      type: 'object',
      properties: {
        room_mode: {
          type: 'string',
          enum: ['studio', 'gaming'],
          description: 'studio=暖木錄音室模式，gaming=賽博電競 RGB 模式。',
        },
        time_of_day: {
          type: 'string',
          enum: ['day', 'sunset', 'night'],
          description: '窗外時段與自然光影。',
        },
        window_open: {
          type: 'boolean',
          description: 'true=開窗賞景，false=關窗進入全封閉暗房。',
        },
        rgb_theme: {
          type: 'string',
          enum: ['gold', 'purple', 'cyan', 'crimson', 'aurora'],
          description: '電競 RGB 燈效主題色。',
        },
        show_waves: {
          type: 'boolean',
          description: '是否顯示斜角喇叭聲波傳導弧線。',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'control_pc_workstation',
    description: '控制雙卡工作站主機的 11 層分層拆解比例、三段負載模擬、浮動零件標籤與單一零件檢視。',
    parameters: {
      type: 'object',
      properties: {
        explode_percent: {
          type: 'number',
          description: '正向分層展開比例，範圍 0 到 100。',
        },
        workload: {
          type: 'string',
          enum: ['idle', 'game', 'ai'],
          description: 'idle=待機 158W，game=5K2K 遊戲 870W，ai=雙卡 AI 1321W。',
        },
        show_labels: {
          type: 'boolean',
          description: '是否顯示拆解時的 3D 零件浮動標籤。',
        },
        inspect_part_keyword: {
          type: 'string',
          description: '要檢視的零件關鍵字（如 5090、PRO 6000、9950X3D2、GODLIKE、SSD、Ai1600TS、GC575）。',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'move_camera_preset',
    description: '將 3D 鏡頭平滑飛往指定預設機位。',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: ['overview', 'center', 'monitor', 'pc', 'music', 'speakers', 'nas', 'window'],
          description: '目標鏡頭預設位置。',
        },
      },
      required: ['preset'],
    },
  },
  {
    type: 'function',
    name: 'control_studio_devices',
    description: '控制 LG 45 吋螢幕內容、Synology NAS 硬碟抽屜、MPC 示範節拍與渲染畫質分級。',
    parameters: {
      type: 'object',
      properties: {
        screen_mode: {
          type: 'string',
          enum: ['daw', 'game', 'ai', 'promo'],
          description: 'LG 45GX950A-B 曲面螢幕顯示模式。',
        },
        nas_open: {
          type: 'boolean',
          description: 'true=拉出 Synology NAS 6 顆金標硬碟抽屜，false=推入。',
        },
        beat_playing: {
          type: 'boolean',
          description: 'true=開始播放 AKAI MPC 示範節拍，false=停止。',
        },
        quality_tier: {
          type: 'string',
          enum: ['perf', 'balanced', 'ultra'],
          description: '渲染畫質分級：perf 流暢、balanced 均衡、ultra 極致。',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'get_studio_status',
    description: '取得目前 3D 工作室的即時狀態、主機功耗遙測與已載入的 GLB 模型槽位。',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'capture_viewport_snapshot',
    description: '擷取目前 Three.js 3D 視角的即時 JPEG 畫面，用於視覺檢查光影、構圖、拆解或設備位置。',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: '擷取畫面的目的說明。',
        },
      },
    },
  },
];

function extractReplyText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const collected = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i];
    if (s?.type === 'model_output' && Array.isArray(s.content)) {
      const partTexts = [];
      for (const item of s.content) {
        if (item?.type === 'text' && typeof item.text === 'string') {
          partTexts.push(item.text);
        }
      }
      if (partTexts.length) {
        collected.unshift(partTexts.join(''));
      }
    } else if (collected.length > 0) {
      break;
    }
  }
  return collected.join('\n').trim();
}

function appendFormattedText(container, text) {
  const lines = String(text || '').split('\n');
  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) {
      container.appendChild(document.createElement('br'));
    }
    const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match;
    while ((match = tokenRe.exec(line)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
      }
      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.className = 'font-semibold text-white';
        strong.textContent = token.slice(2, -2);
        container.appendChild(strong);
      } else if (token.startsWith('`') && token.endsWith('`')) {
        const code = document.createElement('code');
        code.className = 'px-1 py-0.5 rounded bg-black/40 text-cyan-200 font-mono text-[10px]';
        code.textContent = token.slice(1, -1);
        container.appendChild(code);
      }
      lastIndex = match.index + token.length;
    }
    if (lastIndex < line.length) {
      container.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
  });
}

async function callInteractionsCreate(payload, clientKey, useServerProxy) {
  if (useServerProxy && !clientKey) {
    const res = await fetch('/api/gemini/interact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await res.json() : { error: await res.text() };
    if (!res.ok) {
      throw new Error(data?.error || `Server proxy error (${res.status})`);
    }
    return data;
  }

  if (!clientKey) {
    throw new Error('尚未設定 Gemini API Key。請展開上方「API Key 設定」填入金鑰，或於本機 .env.local 設定 GEMINI_API_KEY。');
  }
  const ai = new GoogleGenAI({ apiKey: clientKey });
  return await ai.interactions.create(payload);
}

export function createGeminiStudio({ ui, pcRefs, customSlots: slotsOverride }) {
  const slotsMap = slotsOverride || customSlots;

  const badgeEl = document.getElementById('ai-conn-badge');
  const keyToggleBtn = document.getElementById('ai-key-toggle');
  const keyPanelEl = document.getElementById('ai-key-panel');
  const keyInputEl = document.getElementById('ai-api-key-input');
  const keySaveBtn = document.getElementById('ai-key-save');
  const keyClearBtn = document.getElementById('ai-key-clear');
  const messagesEl = document.getElementById('ai-messages');
  const snapToggleBtn = document.getElementById('ai-snap-toggle');
  const resetBtn = document.getElementById('ai-reset-btn');
  const inputEl = document.getElementById('ai-chat-input');
  const sendBtn = document.getElementById('ai-send-btn');

  if (!messagesEl || !inputEl || !sendBtn) return null;

  let serverKeyConfigured = false;
  let browserApiKey = '';
  try {
    browserApiKey = localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    browserApiKey = '';
  }
  if (keyInputEl && browserApiKey) {
    keyInputEl.value = browserApiKey;
  }

  let previousInteractionId = null;
  let attachNextSnapshot = false;
  let isBusy = false;

  const welcomeHtmlTemplate = messagesEl.innerHTML;

  function updateConnectionBadge() {
    if (!badgeEl) return;
    if (browserApiKey) {
      badgeEl.textContent = '🔑 BYOK 已就緒';
      badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 whitespace-nowrap';
    } else if (serverKeyConfigured) {
      badgeEl.textContent = '● Dev Proxy 就緒';
      badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 whitespace-nowrap';
    } else {
      badgeEl.textContent = '未連線 (需 Key)';
      badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 whitespace-nowrap';
    }
  }

  function updateSnapToggleUI() {
    if (!snapToggleBtn) return;
    snapToggleBtn.classList.toggle('active', attachNextSnapshot);
    snapToggleBtn.classList.toggle('border-cyan-400/60', attachNextSnapshot);
    snapToggleBtn.classList.toggle('text-cyan-100', attachNextSnapshot);
    snapToggleBtn.textContent = attachNextSnapshot ? '📸 附帶畫面: 開' : '📸 附帶畫面';
  }

  function setBusy(busy) {
    isBusy = busy;
    sendBtn.disabled = busy;
    inputEl.disabled = busy;
    document.querySelectorAll('.ai-quick-btn').forEach(b => { b.disabled = busy; });
    sendBtn.textContent = busy ? '思考中…' : '送出';
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendUserBubble(text, snapDataUrl = null) {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col items-end gap-1';

    if (snapDataUrl) {
      const img = document.createElement('img');
      img.src = snapDataUrl;
      img.alt = '3D 視角截圖';
      img.className = 'max-w-[190px] rounded-lg border border-cyan-400/40 shadow';
      wrap.appendChild(img);
    }

    const bubble = document.createElement('div');
    bubble.className = 'ai-msg-user ai-selectable';
    bubble.textContent = text;
    wrap.appendChild(bubble);

    messagesEl.appendChild(wrap);
    scrollToBottom();
  }

  function appendAssistantBubble(text, actionChips = [], isError = false) {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col items-start gap-1.5';

    if (actionChips.length > 0) {
      const chipRow = document.createElement('div');
      chipRow.className = 'flex flex-wrap gap-1';
      actionChips.forEach(label => {
        const chip = document.createElement('span');
        chip.className = 'ai-tool-chip';
        chip.textContent = label;
        chipRow.appendChild(chip);
      });
      wrap.appendChild(chipRow);
    }

    const bubble = document.createElement('div');
    bubble.className = isError ? 'ai-msg-error ai-selectable' : 'ai-msg-model ai-selectable';
    appendFormattedText(bubble, text);
    wrap.appendChild(bubble);

    messagesEl.appendChild(wrap);
    scrollToBottom();
  }

  function appendLoadingBubble() {
    const el = document.createElement('div');
    el.className = 'ai-msg-model ai-loading flex items-center gap-2 text-slate-300';
    const dot = document.createElement('span');
    dot.className = 'inline-block w-2 h-2 rounded-full bg-amber-300 animate-pulse';
    const txt = document.createElement('span');
    txt.textContent = 'Gemini Helium 正在規劃與操作 3D 場景…';
    el.append(dot, txt);
    messagesEl.appendChild(el);
    scrollToBottom();
    return el;
  }

  function getLoadedGlbSlotIds() {
    return Object.entries(slotsMap || {})
      .filter(([, s]) => s && Array.isArray(s.customGroups) && s.customGroups.length > 0)
      .map(([id]) => id);
  }

  function executeTool(name, rawArgs) {
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

    if (name === 'set_studio_atmosphere') {
      const changes = [];
      if (args.room_mode === 'studio' || args.room_mode === 'gaming') {
        ui.setRoomMode(args.room_mode);
        changes.push(args.room_mode === 'studio' ? '暖木錄音室' : '賽博電競 RGB');
      }
      if (args.time_of_day && TIME_PRESETS[args.time_of_day]) {
        ui.setTimeOfDay(args.time_of_day, true);
        changes.push(TIME_PRESETS[args.time_of_day].label);
      }
      if (typeof args.window_open === 'boolean') {
        ui.setWindowOpen(args.window_open, true);
        changes.push(args.window_open ? '開窗' : '關窗');
      }
      if (args.rgb_theme && ['gold', 'purple', 'cyan', 'crimson', 'aurora'].includes(args.rgb_theme)) {
        ui.applyRgbTheme(args.rgb_theme);
        changes.push(`RGB:${args.rgb_theme}`);
      }
      if (typeof args.show_waves === 'boolean') {
        ui.setShowWaves(args.show_waves, true);
        changes.push(args.show_waves ? '聲波:開' : '聲波:關');
      }
      return {
        label: `🎨 ${changes.join(' · ') || '已更新氛圍'}`,
        result: {
          ok: true,
          room_mode: state.roomMode,
          time_of_day: state.timeOfDay,
          window_open: state.windowOpen,
          rgb_theme: state.rgbTheme,
          show_waves: state.showWaves,
        },
      };
    }

    if (name === 'control_pc_workstation') {
      const changes = [];
      let partInfo = null;
      if (typeof args.explode_percent === 'number' && Number.isFinite(args.explode_percent)) {
        const pct = Math.max(0, Math.min(100, Math.round(args.explode_percent)));
        ui.setExplode(pct);
        changes.push(`拆解 ${pct}%`);
      }
      if (args.workload && WORKLOADS[args.workload]) {
        ui.setWorkload(args.workload, true);
        changes.push(`負載 ${WORKLOADS[args.workload].watt}W`);
      }
      if (typeof args.show_labels === 'boolean') {
        ui.setShowLabels(args.show_labels, true);
        changes.push(args.show_labels ? '標籤:開' : '標籤:關');
      }
      if (typeof args.inspect_part_keyword === 'string' && args.inspect_part_keyword.trim()) {
        partInfo = ui.inspectPcPartByKeyword(args.inspect_part_keyword);
        changes.push(partInfo.found ? `檢視 ${partInfo.shortLabel}` : '查無零件');
      }
      return {
        label: `🖥️ ${changes.join(' · ') || '主機控制'}`,
        result: {
          ok: true,
          explode_percent: Math.round(state.explodeTarget * 100),
          workload: state.workload,
          telemetry: WORKLOADS[state.workload],
          show_labels: state.showLabels,
          part: partInfo,
        },
      };
    }

    if (name === 'move_camera_preset') {
      const preset = args.preset;
      if (!preset || !CAM_PRESETS[preset]) {
        return {
          label: '📷 未知機位',
          result: { ok: false, error: `Unknown camera preset: ${preset}`, available: Object.keys(CAM_PRESETS) },
        };
      }
      ui.flyTo(preset);
      return {
        label: `📷 機位: ${preset}`,
        result: { ok: true, preset },
      };
    }

    if (name === 'control_studio_devices') {
      const changes = [];
      if (args.screen_mode && ['daw', 'game', 'ai', 'promo'].includes(args.screen_mode)) {
        ui.setScreenMode(args.screen_mode);
        changes.push(`螢幕:${args.screen_mode}`);
      }
      if (typeof args.nas_open === 'boolean') {
        ui.setNasOpen(args.nas_open, true);
        changes.push(args.nas_open ? 'NAS 拉出' : 'NAS 推入');
      }
      if (typeof args.beat_playing === 'boolean') {
        const playing = ui.setBeatPlaying(args.beat_playing);
        changes.push(playing ? 'MPC 播放' : 'MPC 停止');
      }
      if (args.quality_tier && ['perf', 'balanced', 'ultra'].includes(args.quality_tier)) {
        ui.setQualityTier(args.quality_tier, true);
        changes.push(`畫質:${args.quality_tier}`);
      }
      return {
        label: `🎛️ ${changes.join(' · ') || '設備控制'}`,
        result: {
          ok: true,
          screen_mode: state.screenMode,
          nas_open: state.nasOpen,
          beat_playing: state.beatPlaying,
          quality_tier: state.quality,
        },
      };
    }

    if (name === 'get_studio_status') {
      const wl = WORKLOADS[state.workload];
      return {
        label: '📊 讀取狀態',
        result: {
          room_mode: state.roomMode,
          time_of_day: state.timeOfDay,
          window_open: state.windowOpen,
          rgb_theme: state.rgbTheme,
          quality: state.quality,
          nav_mode: state.navMode,
          screen_mode: state.screenMode,
          explode_percent: Math.round(state.explodeTarget * 100),
          show_labels: state.showLabels,
          show_waves: state.showWaves,
          nas_open: state.nasOpen,
          beat_playing: state.beatPlaying,
          workload: state.workload,
          telemetry: wl,
          pc_parts_count: pcRefs?.pcParts?.length || 0,
          loaded_glb_slots: getLoadedGlbSlotIds(),
        },
      };
    }

    if (name === 'capture_viewport_snapshot') {
      const snap = captureViewportJpeg(960, 0.82);
      return {
        label: '📸 擷取 3D 畫面',
        isMultimodal: true,
        multimodalResult: [
          {
            type: 'text',
            text: JSON.stringify({
              ok: true,
              reason: args.reason || 'Inspect current 3D studio viewport',
              width: snap.width,
              height: snap.height,
              room_mode: state.roomMode,
              time_of_day: state.timeOfDay,
              window_open: state.windowOpen,
              explode_percent: Math.round(state.explodeTarget * 100),
            }),
          },
          {
            type: 'image',
            mime_type: snap.mimeType,
            data: snap.base64,
          },
        ],
      };
    }

    return {
      label: `⚠️ 未知工具: ${name}`,
      result: { ok: false, error: `Unknown tool: ${name}` },
    };
  }

  async function sendUserMessage(rawText, { includeSnapshot = false } = {}) {
    const text = String(rawText || '').trim();
    if (!text || isBusy) return;

    if (!browserApiKey && !serverKeyConfigured) {
      if (keyPanelEl) keyPanelEl.classList.remove('hidden');
      appendAssistantBubble(
        '尚未偵測到 Gemini API Key。請在上方展開的設定欄貼上您的金鑰（BYOK 存於本機瀏覽器），或在使用 `npm run dev` 時於專案根目錄 `.env.local` 設定 `GEMINI_API_KEY`。',
        [],
        true
      );
      return;
    }

    const useSnap = Boolean(includeSnapshot || attachNextSnapshot);
    attachNextSnapshot = false;
    updateSnapToggleUI();

    let snap = null;
    if (useSnap) {
      try {
        snap = captureViewportJpeg(960, 0.82);
      } catch (err) {
        showToast(`⚠️ 無法擷取 3D 畫面：${err.message}`);
      }
    }

    appendUserBubble(text, snap?.dataUrl || null);
    inputEl.value = '';
    setBusy(true);
    const loadingEl = appendLoadingBubble();
    const actionChips = [];

    try {
      const initialInput = snap
        ? [
            { type: 'text', text },
            { type: 'image', mime_type: snap.mimeType, data: snap.base64 },
          ]
        : text;

      const makeRequest = (inputPayload, prevId) => {
        const req = {
          model: MODEL_ID,
          system_instruction: STUDIO_SYSTEM_INSTRUCTION,
          tools: STUDIO_TOOLS,
          input: inputPayload,
        };
        if (prevId) req.previous_interaction_id = prevId;
        return callInteractionsCreate(req, browserApiKey, serverKeyConfigured);
      };

      let interaction = await makeRequest(initialInput, previousInteractionId);
      if (interaction?.id) previousInteractionId = interaction.id;

      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
        const fnCalls = steps.filter(s => s?.type === 'function_call');
        if (!fnCalls.length) break;

        const resultSteps = [];
        for (const fc of fnCalls) {
          const exec = executeTool(fc.name, fc.arguments || {});
          actionChips.push(exec.label);
          resultSteps.push({
            type: 'function_result',
            name: fc.name,
            call_id: fc.id,
            result: exec.isMultimodal
              ? exec.multimodalResult
              : [{ type: 'text', text: JSON.stringify(exec.result) }],
          });
        }

        interaction = await makeRequest(resultSteps, interaction.id);
        if (interaction?.id) previousInteractionId = interaction.id;
      }

      const replyText = extractReplyText(interaction) || '已完成您的 3D 工作室操作。';
      loadingEl.remove();
      appendAssistantBubble(replyText, actionChips, false);
    } catch (err) {
      loadingEl.remove();
      appendAssistantBubble(`呼叫 Gemini API 失敗：${err?.message || String(err)}`, actionChips, true);
    } finally {
      setBusy(false);
    }
  }

  // Probe dev server proxy status (only over http/https to avoid file:// errors)
  async function checkServerProxy() {
    if (!['http:', 'https:'].includes(window.location.protocol)) {
      updateConnectionBadge();
      return;
    }
    try {
      const res = await fetch('/api/gemini/status');
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = await res.json();
        serverKeyConfigured = Boolean(data?.serverKeyConfigured);
      }
    } catch {
      serverKeyConfigured = false;
    }
    updateConnectionBadge();
  }

  // Event wiring
  if (keyToggleBtn && keyPanelEl) {
    keyToggleBtn.onclick = () => {
      keyPanelEl.classList.toggle('hidden');
    };
  }

  if (keySaveBtn && keyInputEl) {
    keySaveBtn.onclick = () => {
      const val = keyInputEl.value.trim();
      browserApiKey = val;
      try {
        if (val) localStorage.setItem(API_KEY_STORAGE_KEY, val);
        else localStorage.removeItem(API_KEY_STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted contexts
      }
      updateConnectionBadge();
      keyPanelEl?.classList.add('hidden');
      showToast(val ? '🔑 已儲存 Gemini API Key（BYOK 模式）' : '已清除瀏覽器 API Key');
    };
  }

  if (keyClearBtn && keyInputEl) {
    keyClearBtn.onclick = () => {
      browserApiKey = '';
      keyInputEl.value = '';
      try {
        localStorage.removeItem(API_KEY_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      updateConnectionBadge();
      showToast('已清除本機儲存的 API Key');
    };
  }

  if (snapToggleBtn) {
    snapToggleBtn.onclick = () => {
      attachNextSnapshot = !attachNextSnapshot;
      updateSnapToggleUI();
      showToast(attachNextSnapshot ? '📸 下一則訊息將附帶目前 3D 畫面截圖' : '已取消附帶畫面截圖');
    };
  }

  if (resetBtn) {
    resetBtn.onclick = () => {
      previousInteractionId = null;
      attachNextSnapshot = false;
      updateSnapToggleUI();
      messagesEl.innerHTML = welcomeHtmlTemplate;
      showToast('↺ 已開啟新的 AI 對話串');
    };
  }

  document.querySelectorAll('.ai-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.prompt || btn.textContent.trim();
      const wantSnap = btn.dataset.snap === '1';
      sendUserMessage(prompt, { includeSnapshot: wantSnap });
    });
  });

  sendBtn.onclick = () => sendUserMessage(inputEl.value);
  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendUserMessage(inputEl.value);
    }
  });

  updateSnapToggleUI();
  updateConnectionBadge();
  checkServerProxy();

  return {
    sendUserMessage,
    resetConversation: () => resetBtn?.click(),
  };
}
