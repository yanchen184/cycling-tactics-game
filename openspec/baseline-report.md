# 自行車策略遊戲「風馳電掣」現況基線

程式基準 `69e7e12`，驗證日期 2026-12-05。產品程式碼沒有修改。分支 `yanchen184/cycling-tactics-lobby-sso` 的修正見文末「修正紀錄」。

**基線時不能玩：網站入口只有介紹文字，沒有接上遊戲。即使接上，選角也會卡在第 2 輪。線上網址是 404，全新安裝後也無法建置。**

## 來源與部署

| 項目 | 結果 |
|---|---|
| 歸屬 | `yanchen184/cycling-tactics-game`（private），main 為 `69e7e12`（2025-04-17） |
| 線上網址 | README 的 `https://yanchen184.github.io/cycling-tactics-game/` 回傳 404 |
| 部署紀錄 | 只有一筆：2025-04-17 的 `cd64be4`，狀態為成功，網址就是上面的 404 |
| `gh-pages` 分支 | 停在 `cd64be4`，內容是原始碼，不是建置結果 |
| 後端與資料庫 | 程式中沒有 |

其他查過的位置：`html.yanchen.app/cycling-tactics-game/`、同名的 Vercel 與 Netlify 網址都是 404；同名的 Cloudflare Pages 網址連不上。

## 容易混淆的遊戲

| repo | 是什麼 | 線上狀態 |
|---|---|---|
| `cycling-tactics-game`（本專案） | 「風馳電掣」v0.1.0：2 人對戰、三人車隊、破風與換位 | 404 |
| `cycling-strategy-game` `5962e09` | 同名「風馳電掣」，README 為 v0.2.0：2–4 人，各選一種車手，先到終點獲勝 | 404 |
| `board-game-bike` `d8eaa82` | 「一日北高挑戰」：380 公里，先設定策略再自動模擬 | 404 |
| `taipei-bike` `332b96b` | **「台北狂騎」**：3D 台北城市騎車遊戲，不是本專案 | `https://bike.yanchen.app/` 正常 |

前兩款同名，但規則與程式不同。表中其他遊戲的規則取自各自的 README 或簡介，沒有實際執行。

無法確認：
- 兩個「風馳電掣」哪一個要保留，以及彼此是否為前後版本。
- 是否還有其他部署位置。

## README 與現況不符

- 角色系統與賽道系統標為完成；實際上角色只有名稱與類型，賽道只有佔位文字。
- 目錄列出的 `models/`、`utils/`、`docs/` 不存在。
- 在根目錄執行 `npm install` 不會安裝遊戲的依賴。

## 驗證結果

| 驗證 | 結果 |
|---|---|
| 自動測試 | ✅ 15／15 通過，其中 7 項是缺口測試 |
| 瀏覽器：網站入口 | ❌ 沒有任何可以操作的項目 |
| 瀏覽器：在副本接上遊戲後選角 | ❌ 停在「第 2 輪選擇: 對手選擇」 |
| 瀏覽器：放在 `/cycling-tactics-game/` | ❌ 白畫面，JS 與 CSS 都是 404 |
| `npm ci` | ❌ 鎖檔與 `package.json` 不同步 |
| `npm install` 後 `npm run build` | ❌ TypeScript 7.0.2 不相容；改用 4.9.5 可以建置 |
| `npm audit --omit=dev`（在副本產生完整鎖檔後） | ❌ 30 個：1 嚴重、17 高、3 中、9 低 |
| OpenSpec strict validation | ✅ 3／3 通過 |

名稱含「缺口」的測試斷言目前的錯誤行為；通過代表錯誤仍在，修正後要改寫。完整缺口在各份 spec。

## 重跑

在 Git Bash 執行：

```sh
cd client
npm install --no-save --no-package-lock --no-audit --no-fund typescript@4.9.5
CI=true npm test -- --verbose
CI=true npm run build
cd ..
npx -y @fission-ai/openspec@2.3.0 validate --specs --strict --no-interactive
```

## 安全操作

- 推送或合併到 main、手動執行 `deploy.yml` 都會部署。
- 本專案不連資料庫，本機測試不會寫入正式資料。
- 本次沒有部署，也沒有寫入正式資料。未附資料庫截圖，原因：本專案沒有資料庫。

## 跨遊戲教訓

| 原則 | 本專案證據 | 其他遊戲 |
|---|---|---|
| 從玩家入口測到終局 | 遊戲元件存在，但入口沒有載入 | 記憶翻牌、西洋棋、黑白棋、自走棋 |
| 部署成功不等於網站可用 | 部署紀錄是成功，網址是 404 | 永恆山谷、情書、記憶翻牌、詐賭巫師、西洋棋、黑白棋、自走棋 |
| 提交完整鎖檔 | 全新安裝取得不相容的 TypeScript | 黑白棋、自走棋、殺戮尖塔 |
| 畫面或文件寫了不代表有作用 | 「遊戲教學」沒有反應，賽道系統標為完成 | 情書、永恆山谷、詐賭巫師、殺戮尖塔 |
| 先確認是哪一款遊戲 | 兩個 repo 都叫「風馳電掣」 | 未比對 |
| 用實際的網址路徑測試建置結果 | 放在子路徑就是白畫面 | 未比對 |

## 未驗

- 完整對局與勝負：沒有實作。
- 技能與電腦行動。
- Node 16 的部署流程。
- Firefox、Safari 與實體手機。

## 待決

1. 兩個「風馳電掣」要保留哪一個。
2. 保留本專案的話，是否繼續開發並重新上線。

## 修正紀錄

分支 `yanchen184/cycling-tactics-lobby-sso`，基線 `9d6948b`（本報告的文件提交，建在 origin/main `69e7e12` 之上），驗證日期 2026-12-07。

| 基線缺口 | 現況 | 證據 |
|---|---|---|
| 網站入口沒有接上遊戲 | ✅ 入口是遊戲選單 | `playerFlow.test.js` ENTRY-1 |
| 選角卡在第 2 輪 | ✅ 1-2-2-1 選完可開賽 | SELECT-1、E2E 步驟 2 |
| 「遊戲設置」「遊戲教學」沒有反應 | ✅ 可選賽道類型、看規則 | MENU-1、MENU-2 |
| 沒有賽道與比賽規則 | ✅ 20 格賽道、破風、地形、天氣、技能、勝負；數值為推定 | `docs/game-rules.md`、`rules.test.js` 18 項 |
| 放在子路徑白畫面 | ✅ 相對路徑，可開啟 | 截圖 `docs/screenshots/lobby-sso/15-subpath-build.png` |
| `npm ci` 失敗、TypeScript 不相容 | ✅ 鎖檔同步，TypeScript 4.9.5 | 乾淨目錄 `npm ci` 與 `npm run build` |
| 沒有 PR 檢查 | ✅ 新增 `.github/workflows/ci.yml`（只讀、不部署） | PR checks |
| 沒有帳號 | ✅ 大廳帳號登入、身分、服務端判定、錯票、登出 | `openspec/specs/lobby-account/spec.md`、`docs/lobby-sso.md` |

| 驗證 | 結果 |
|---|---|
| 前端測試 | ✅ 20／20 |
| 服務端測試 | ✅ 41／41 |
| 大廳帳號 E2E（Chromium、測試大廳） | ✅ 步驟 1–10 |
| 建置 | ✅ |
| OpenSpec strict validation | ✅ 4／4 |

仍未解決：
- 線上網址仍是 404；本分支沒有部署。
- 服務端 Worker 尚未部署，正式大廳尚未信任遊戲網址，大廳清單仍標「準備中」且簡介不符（見 `docs/lobby-sso.md`）。
- `npm audit` 的弱點沒有處理（來自 react-scripts）。
- 兩個「風馳電掣」要保留哪一個仍待決。
- 數值平衡沒有真人試玩；Node 16 部署流程、Firefox、Safari 與實體手機沒有測。
