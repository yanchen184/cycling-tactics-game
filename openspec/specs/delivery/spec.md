# delivery

## Purpose

能否安裝、建置與部署。程式基準為 `69e7e12`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 部署條件
`deploy.yml` SHALL 在 push 到 main 或手動執行時，建置並發佈到 GitHub Pages。

#### Scenario: 推送功能分支（設定檔檢查）
- **WHEN** 只推送 main 以外的分支
- **THEN** 不觸發部署

### Requirement: 缺口：全新安裝後無法建置
目前鎖檔沒有鎖定依賴，全新安裝 SHALL 取得不相容的套件。

#### Scenario: npm install 後建置（指令檢查）
- **WHEN** 2026-12-05 在 `client/` 執行 `npm install`，取得 TypeScript 7.0.2 後建置
- **THEN** ESLint 報 `Environment key "jest/globals" is unknown` 而失敗；改用 4.9.5 可以建置

#### Scenario: npm ci（指令檢查）
- **WHEN** 在 `client/` 執行 `npm ci`
- **THEN** 因鎖檔與 `package.json` 不同步而失敗

#### Scenario: 照 README 在根目錄安裝（指令檢查）
- **WHEN** 在根目錄執行 `npm install` 後執行 `npm run build`
- **THEN** 因 `client/` 沒有安裝依賴、找不到 `react-scripts` 而失敗

### Requirement: 缺口：部署到子路徑會是白畫面
目前建置結果 SHALL 從網域根目錄載入程式，不能放在 `/cycling-tactics-game/`。

#### Scenario: 從子路徑開啟（瀏覽器檢查）
- **WHEN** 把建置結果放在本機的 `/cycling-tactics-game/` 並開啟
- **THEN** JS 與 CSS 都是 404，畫面空白

### Requirement: 缺口：線上網址無法使用
目前 README 的線上網址 SHALL 回傳 404。

#### Scenario: 開啟線上網址（HTTP 檢查）
- **WHEN** 2026-12-05 開啟 `https://yanchen184.github.io/cycling-tactics-game/`
- **THEN** 回傳 404

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |
| 安裝與建置 | 在乾淨副本執行，Node 24 | 缺口已重現 |
| 子路徑 | 本機靜態伺服器與 Chromium | 缺口已重現 |
| 線上網址 | HTTP 狀態碼 | 缺口已重現 |

- 部署流程使用 Node 16，未用該版本測試。
