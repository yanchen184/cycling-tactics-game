# delivery

## Purpose

能否安裝、建置、檢查與部署。程式基準為本分支（基線 `9d6948b`）。基線的安裝與子路徑缺口已修正；線上網址與服務端部署仍是缺口。

## Requirements

### Requirement: 部署條件
`deploy.yml` SHALL 在 push 到 main 或手動執行時，建置並發佈到 GitHub Pages。本分支沒有修改它。

#### Scenario: 推送功能分支（設定檔檢查）
- **WHEN** 只推送 main 以外的分支
- **THEN** 不觸發部署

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

### Requirement: 缺口：線上網址無法使用
目前 README 的線上網址 SHALL 回傳 404，本分支沒有部署。

#### Scenario: 開啟線上網址（HTTP 檢查）
- **WHEN** 2026-12-05 開啟 `https://yanchen184.github.io/cycling-tactics-game/`
- **THEN** 回傳 404

### Requirement: 缺口：大廳模式需要的服務尚未上線
大廳模式 SHALL 需要已部署的 `cycling-tactics-api` Worker 與正式大廳的信任設定；目前兩者都沒有。

#### Scenario: 部署前檢查（wrangler dry-run）
- **WHEN** 在 `server/` 執行 `wrangler deploy --dry-run`
- **THEN** 打包成功，綁定 `PLAYERS` Durable Object；沒有實際部署

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |
| npm ci、建置 | 2026-12-07，Node 24.11.1 | 通過 |
| 子路徑 | 本機靜態伺服器與 Chromium | 通過 |
| PR 檢查 | `.github/workflows/ci.yml` | 見 PR 的 checks |
| 線上網址 | HTTP 狀態碼（2026-12-05） | 缺口仍在 |
| 服務端部署 | `wrangler deploy --dry-run` | 只打包，未部署 |

- 部署流程使用 Node 16，未用該版本測試。
- 部署缺口與上線步驟見 `docs/lobby-sso.md`。
