# Dream Studio 3D Pro v3.0.1

線上即時預覽（手機／電腦）：https://5949562.github.io/dream-studio-3d/

## 專案架構（Vite + Three.js ESM）
- `index.html`：主畫面 HUD、控制台抽屜與手機響應式 UI
- `src/main.js`：主場景組裝與 60 FPS 動畫迴圈
- `src/core/`：`engine.js`（Renderer/PMREM/EffectComposer/Bloom）、`state.js`、`slots.js`（17 槽定義）、`materials.js`、`textures.js`
- `src/scene/`：`room.js`、`lighting.js`、`centerDesk.js`、`pcWorkstation.js`、`musicZone.js`、`audioStage.js`、`rearZone.js`
- `src/systems/`：`glbManager.js`（17 槽靜態／IndexedDB／離線內嵌 GLB 與 Draco 載入）、`glbStorage.js`、`fpsControls.js`、`audio.js`、`geminiStudio.js`
- `src/ui/`：`controls.js`、`toast.js`
- `public/models/manifest.json`：目前啟用 4 顆 GLB（`slots.monitor` LG 45" 螢幕、`slots.chair` MarsRhino 電競椅、`props.keyboard` G915 X 鍵盤、`props.mouse` G PRO X3 滑鼠）

## 本地開發與打包
```bash
npm install
npm run dev           # 本機預覽 (http://localhost:5173/)
npm run build         # 網頁版打包 (dist/)
npm run build:single  # 輕量單檔 HTML (dist/dream-studio-3d-v3.0.1-standalone.html)
npm run build:offline # 內嵌 4 顆 GLB 的離線單檔 HTML (release/)
npm run deploy:pages  # 部署 dist/ 至 GitHub Pages (gh-pages 分支)
```

## 修改時請遵守的架構守則
- 保留 17 槽 GLB / IndexedDB（`DreamStudio3D_GLB_DB`）/ `.json` / `.ds3dpack` 相容性。
- 維持 `renderer.shadowMap.autoUpdate = false`（需更新陰影時呼叫 `markShadowsDirty()`）。
- 勿設定 `PointLight.castShadow = true`、勿於執行期將 `material.normalMap = null`、保持即時螢幕貼圖 `generateMipmaps = false`。
