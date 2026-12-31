# 夢想環境 3D 旗艦模擬器 — 專案規格書 (PROJECT_SPEC)

> 本文件供 **Google Antigravity** 開發代理作為專案基準規範，對應最新工作檔 `dream-studio-3d-v2.9.html`（Three.js `0.164.1`）。

---

## 1. 專案概覽與空間規格

* **空間定位**：20 坪頂級音樂／影音製作工作室 ＋ 本地大型 AI 算力工作站 ＋ 10G 個人小型機房
* **預估總預算**：約 **NT$1,018 萬 ～ 1,022 萬**（未含線材、19 吋機櫃、聲學裝修與獨立水電專線）
* **3D 空間尺寸**：寬 `7.2m` × 深 `9.2m` × 高 `3.0m`（`roomW = 7.2`, `roomD = 9.2`, `roomH = 3.0`）
* **平面配置（「ㄇ 字型」三桌格局）**：
  * **中央桌**（Marsrhino V30 電動升降桌 #1）：LG 45GX950A-B 曲面 OLED、SSL UF8、UA Apollo X4 Gen 2、鍵鼠與手把、Marsrhino Spyder Rs 電競椅
  * **右側桌**（Marsrhino V30 電動升降桌 #2）：MSI MEG MAESTRO 900R 雙卡工作站主機
  * **左側桌**（Vicoustic 聲學桌 ＋ 19 吋機櫃）：Nord Stage 4、AKAI MPC LIVE III、HeadAmp BHSE、Audeze CRBN2 ×2
  * **前方聲場**：斜角 Genelec 8361A + W371A（一對）、Amphion Krypton3X（一對）、PSI Audio AVAA C214（一對）、Hi-End 機架（Gryphon Diablo 333、Master Fidelity NADAC C/D、PS Audio P20、Furman IT-Reference 20i）
  * **後方區域**：皇帝位皮沙發、右側矮櫃（Synology DS1823xs+ NAS、WD_BLACK D10、ROG GT-BN98 路由）、左後獨立隔音人聲錄音間（SONY C-800G、Neumann M 49 V）
  * **右側牆（`x = +3.6`）**：大型雙層隔音景觀窗（避開 `z = 1.6` 燈光開關）＋ 3 片電動伸縮木格柵遮光板 ＋ 窗外陽台、遠山與 28 棟都市天際線

---

## 2. 最新定案硬體清單

### A. 雙卡工作站主機（128GB GDDR7 VRAM）
* **CPU**：AMD Ryzen 9 9950X3D2（16C32T，雙 3D V-Cache）
* **MB**：MSI MEG X870E GODLIKE MAX（E-ATX，雙 10G/5G，Wi-Fi 7，PCI_E1/E2 雙卡跑 Gen5 x8/x8）
* **RAM**：G.SKILL Trident Z5 Neo RGB 256GB（`64GB × 4`, DDR5-6000 CL36, `F5-6000J3644D64GX4-TZ5NR`）
* **GPU**：MSI RTX 5090 32G GAMING TRIO OC ＋ NVIDIA RTX PRO 6000 Blackwell Max-Q 96GB ECC（雙卡共 128GB VRAM）
* **SSD**：Samsung 9100 PRO 8TB（Gen5，系統／主工作碟）＋ Crucial T710 4TB（Gen5，快取／AI 模型碟）
* **散熱／機殼／電供**：MSI MEG CoreLiquid E15 360（6.67 吋曲面螢幕）、利民 Silver King 液態金屬、MSI MEG MAESTRO 900R、MSI MPG Ai1600TS 1600W 鈦金（ATX 3.1，雙原生 12V-2x6）
* **擴充卡**：圓剛 Live Gamer 4K 2.1（GC575）— **已移除** Creative Sound Blaster AE-X 以騰出 PCI_E3

### B. 10G 網路、儲存與周邊
* **NAS**：Synology DS1823xs+（8-Bay）＋ 6 × WD Gold 10TB 金標企業碟（RAID 6，可用 40TB / ~36.4 TiB）
* **路由**：ASUS ROG Rapture GT-BN98（Wi-Fi 8，雙 10GbE）
* **螢幕／周邊**：LG UltraGear 45GX950A-B（45 吋 5K2K 800R 曲面 OLED，165Hz ↔ 330Hz，DP 2.1）、SteelSeries Arctis Nova Elite、Logitech G915 X（白／茶軸）、Logitech G Pro X 3 Superstrike、Xbox 控制器（狙擊紅）、伽利略 U13HLR / H1010G

### C. 電力分流與音響專線（4 組獨立迴路）
1. **110V / 15A（原房間）**：UPS #2 飛瑞 5SC1500（螢幕＋NAS＋路由＋USB 周邊）
2. **110V / 20A（專線）**：UPS #1（2000VA / 1800W 在線式純正弦波，專顧雙卡主機）
3. **220V / 20A（專線）**：Gryphon Diablo 333 旗艦綜擴
4. **110V / 20A（專線 ×2）**：PS Audio P20（Hi-End 前端）與 Furman IT-Reference 20i（Genelec＋錄音室機架）

### D. 待補入 3D 場景的定案設備／細節
* 兩顆 UPS 實體（2000VA 在線式 ＋ 飛瑞 5SC1500）、Furman IT-Reference 20i
* 145L 以上電子防潮箱（收納管麥與靜電耳機）、Nord Triple Pedal 2 三踏板、SteelSeries 耳麥架
* 建築收邊：牆角踢腳板、天花板嵌燈、雙層隔音大門與錄音間門框門把、側牆第一反射點吸音板、喇叭黑金石墊材、後方收整線材

---

## 3. v2.9 既有技術架構與「不可破壞規範」

在進行任何重構（如轉 Vite + ES Modules）或畫質升級時，**必須嚴格遵守以下條件**：

1. **IndexedDB 與備份相容性**：
   * 保留資料庫名稱 `DreamStudio3D_GLB_DB`（version `1`，object store `slots`）
   * 保留全部 **17 個槽位 ID** 不得改名：`chair`, `pc`, `monitor`, `genelecPair`, `amphionPair`, `avaaPair`, `mpc`, `nord`, `bhse`, `crbn2`, `diablo`, `nadac`, `p20`, `sofa`, `nas`, `micC800G`, `micM49V`
   * 其中 `genelecPair`, `amphionPair`, `avaaPair` 須維持**單檔自動左右對稱鏡像同步**
   * 保留 `.json` 純參數匯出匯入與 `.ds3dpack` 二進位備份包格式（Magic: `DS3DPACK`）
2. **高效能渲染防護**：
   * `renderer.shadowMap.autoUpdate = false`（按需呼叫 `markShadowsDirty()` 重算陰影）
   * **禁止**開啟 `PointLight` 六面立方體陰影
   * 關窗時僅將室外光強度歸零，**禁止**中途切換 `sunDirLight.castShadow` 以免觸發 Shader 重編譯卡頓
   * 牆面 QRD 與木格柵維持 `InstancedMesh`；LG 螢幕動態貼圖維持節流更新且關閉 mipmap 重建
   * 保留三段畫質分級 `QUALITY_TIERS`（`perf` 流暢 / `balanced` 均衡 / `ultra` 極致）與手機自動進入 `perf` 模式
3. **手機版 RWD 與互動防護**：
   * 維持 `100dvh` ＋ `env(safe-area-inset-*)`、單列超薄頂部條 ＋ `⚙️ 更多` 選單
   * 窄螢幕（`≤ 768px`）控制台預設收合，展開後為底部抽屜（Bottom Sheet）
   * 保留 `👁️` 純淨全螢幕模式、手機 FPS 虛擬方向鍵、雙指縮放（Pinch-Zoom）防誤觸與 `touch-action: none`
4. **核心特色功能**：
   * 雙卡主機 **11 層正向分層拆解** 與三段功耗風道模擬（待機 `158W` / 遊戲 `870W` / 雙卡 AI `1321W`）
   * 右側電動景觀窗（開關窗快捷鍵 `G`）與 `白天 / 黃昏 / 夜晚` 獨立光影系統（4 組預烘焙 PMREM）
   * 零卡點第一人稱 WASD 漫遊（Circle-vs-AABB 碰撞推離，快捷鍵 `F`）
   * Web Audio 驅動的 Apollo X4、SSL UF8、MPC LIVE III 16 鼓墊與 Nord Stage 4

---

## 4. Antigravity 建議開發階段

1. **階段 1（重構基準）**：`git init` 保留原始 `v2.9` commit；拆分為 Vite + ES Modules（`src/core`, `src/scene`, `src/systems`, `src/ui`, `public/models`, `public/textures`），驗證零錯誤。
2. **階段 2（寫實光影）**：補齊地板／桌面／皮革／吸音牆 PBR 法線與粗糙度貼圖、家具與喇叭接地接觸陰影（Contact AO）、LG 螢幕桌面即時反光（Screen Spill Light）。
3. **階段 3（建築與器材補齊）**：補上踢腳板、嵌燈、隔音門、黑金石墊材、線材與第 2D 節待補設備。
4. **階段 4（`.glb` 靜態資產自動掛載）**：將 Tripo3D 轉好的主角 `.glb`（建議單檔 `1～5 MB`、`1K～2K` 貼圖、Draco 壓縮）放入 `public/models/` 並套用 JSON 預設參數。