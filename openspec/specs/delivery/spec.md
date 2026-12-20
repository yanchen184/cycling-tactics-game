# delivery

## Purpose

能否安裝、建置、檢查與部署。程式基準為 main。前端與服務端由同一支 Cloudflare Worker `cycling-tactics` 提供，網址 `https://cycling.yanchen.app/`。

## Requirements

### Requirement: 部署條件
`.github/workflows/deploy.yml` SHALL 在 push 到 main 或手動執行時，用 Node 22 執行前端與服務端測試、以 `REACT_APP_CYCLING_TACTICS_API=https://cycling.yanchen.app` 建置、寫入 `version.txt`，再以 `wrangler deploy` 部署 `server/`（`server/wrangler.toml`：靜態檔 `../client/build`、`run_worker_first = ["/api/*"]`、自訂網域 `cycling.yanchen.app`）。

#### Scenario: 推送功能分支（設定檔檢查）
- **WHEN** 只推送 main 以外的分支
- **THEN** 不觸發部署

#### Scenario: 部署後確認（CI 檢查）
- **WHEN** `wrangler deploy` 完成
- **THEN** 每 5 秒重試、最多 24 次，直到 `/version.txt` 等於該 commit 且 `/api/me` 無票證回 401，否則失敗

### Requirement: 全新安裝可以建置
`client/package-lock.json` SHALL 與 `package.json` 同步，並把 TypeScript 鎖在 4.9.5。

#### Scenario: npm ci（指令檢查）
- **WHEN** 在只有 `package.json` 與鎖檔的乾淨目錄執行 `npm ci`
- **THEN** 安裝成功，TypeScript 為 4.9.5

#### Scenario: 建置（指令檢查）
- **WHEN** 在 `client/` 以 `CI=true` 執行 `npm run build`
- **THEN** 編譯成功，沒有警告

### Requirement: 可放在子路徑
建置結果 SHALL 以相對路徑載入程式（`homepage: "."`），可放在 `/cycling-tactics-game/`。

#### Scenario: 從子路徑開啟（瀏覽器檢查）
- **WHEN** 把建置結果放在本機的 `/cycling-tactics-game/` 並開啟，按「開始新遊戲」
- **THEN** 沒有 404，進入「選擇角色」（截圖 `docs/screenshots/lobby-sso/15-subpath-build.png`）

### Requirement: PR 檢查
`.github/workflows/ci.yml` SHALL 在 pull request 時執行 `npm ci`、前端測試、服務端測試與建置，只有讀取權限、不部署。

#### Scenario: 開 PR（CI 檢查）
- **WHEN** 開 pull request
- **THEN** 執行上述四步

### Requirement: 正式網址可玩
`https://cycling.yanchen.app/` SHALL 預設大廳帳號模式；從正式大廳 `https://game.yanchen.app` 登入或點卡片「開始遊戲」進入後，可用大廳帳號打完一場並登出。

#### Scenario: 從遊戲頁登入（正式環境瀏覽器檢查）
- **WHEN** 在遊戲頁按登入，到大廳登入頁註冊或登入
- **THEN** 導回 `https://cycling.yanchen.app/`，名稱為大廳帳號且唯讀；打完一場後戰績更新，重新整理仍在；登出後大廳 session 無使用者（截圖 `docs/screenshots/prod/direct-*.png`）

#### Scenario: 從大廳卡片進入（正式環境瀏覽器檢查）
- **WHEN** 在大廳登入後，按 cycling-tactics 卡片的「開始遊戲」
- **THEN** 新分頁開啟 `https://cycling.yanchen.app/` 並已登入，可打完一場並登出（截圖 `docs/screenshots/prod/card-*.png`）

#### Scenario: 三種瀏覽器引擎（正式環境瀏覽器檢查）
- **WHEN** 以 `BROWSER=chromium|firefox|webkit` 執行 `client/e2e/production.acceptance.mjs`，從大廳卡片進入，1440 與 390 各一次
- **THEN** 每次各打完一局大廳帳號模式與一局 `#local` 本機模式到結算，沒有白屏；console 錯誤、失敗請求、HTTP≥400 記在 JSON 的 `consoleErrors`（截圖 `docs/screenshots/prod-engines/`）

### Requirement: 不存在的靜態檔回 404
Worker SHALL 對 `/api/`、`/media/` 以外且 assets 找不到的路徑回 404，不進 API 處理器（`server/src/worker.js`）。

#### Scenario: 缺檔（程式測試）
- **WHEN** 請求 `/logo192.png` 且 assets 沒有這個檔
- **THEN** 回 404；`/api/me` 沒帶票證仍回 401（`server/test/worker.test.js`）

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 部署條件 | `.github/workflows/deploy.yml`；main `d929be7` 的部署 run 成功 | 通過 |
| npm ci、建置 | 2026-12-07，Node 24.11.1；CI 用 Node 22 | 通過 |
| 子路徑 | 本機靜態伺服器與 Chromium | 通過 |
| PR 檢查 | `.github/workflows/ci.yml` | 見 PR 的 checks |
| 三種瀏覽器引擎 | 2026-12-21 對 main `9781958` 跑 chromium／firefox／webkit × 1440／390，共 12 局到結算；結算截圖與 JSON 在 `docs/screenshots/prod-engines/`。console 錯誤：Chromium 0、Firefox 1（Noto Sans TC 字型下載）、WebKit 0；Firefox 另有 `/logo192.png` 401，已由下一列修正 | 通過 |
| 不存在的靜態檔回 404 | `server/test/worker.test.js`（2 項） | 通過 |
| 正式網址可玩 | `client/e2e/production.acceptance.mjs`，2026-12-08 四次（direct／card × 1440／390），JSON 在 `docs/screenshots/prod/`；合併 main `b7cc8da`（部署 run 48013009936）後再跑 direct × 1440／390，用既有帳號，截圖遮蓋帳號欄位，在 `docs/screenshots/prod-polish/` | 通過（Chromium） |

- 正式環境只跑正常流程；錯票與跨帳號存取見 lobby-account 規格。
- 測試帳號「風馳驗收」留在正式大廳（大廳沒有刪除帳號的 API）。
- 實體手機未測；Safari 以 Playwright WebKit 代替。
