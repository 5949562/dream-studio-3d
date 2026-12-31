# PBR 貼圖資產目錄 (`public/textures/`)

目前專案已在 `src/core/textures.js` 內建全套高解析度程序化 PBR 貼圖（胡桃木地板、碳纖桌面、顆粒皮革、吸音棉、木格柵、微顆粒牆面、黑金石與接地 Contact AO），確保零外部依賴且 100% 離線載入。

如需替換為外部 2K/4K 寫實掃描貼圖（如 Poly Haven / AmbientCG），可將圖片放入本目錄並於 `src/core/materials.js` 掛載。
