# 靜態 `.glb` 模型自動掛載指南（階段 4）

本資料夾供放置由 **Tripo3D** 或 Blender 最佳化後的 `.glb` 主角資產（建議單檔 `1 ~ 5 MB`、`1K ~ 2K` 貼圖、Draco 壓縮，專案已內建離線 `public/draco/` 解碼器）。

## 兩種快速自動掛載方式

### 方式 A：使用 `manifest.json`
1. 將 `.glb` 模型放入 `public/models/`（例如 `public/models/chair.glb`、`public/models/genelecPair.glb`）。
2. 開啟 `public/models/manifest.json`，將對應槽位的 `"enabled"` 改為 `true`，並視需要調整 `file` 與 `params`。
3. 重新整理頁面，或點選右側「📦 匯入 3D → 🔄 掃描靜態資產」即可掛載。

### 方式 B：直接沿用 UI 匯出的 `presets.json`
1. 先在網頁中拖曳 `.glb` 並調好縮放、旋轉、XYZ 位移與 PBR 亮度／粗糙度補償。
2. 點選「📤 匯出純參數 JSON」，將下載的 JSON 重新命名為 `presets.json` 並連同對應的 `.glb` 檔案一起放入 `public/models/`。
3. 下次啟動網頁時會自動讀取 `public/models/presets.json` 並依檔名掛載所有槽位！

## 優先順序
`IndexedDB 本機記憶（使用者即時拖曳）` > `public/models/ 靜態資產` > `內建程序化 3D 模型`
