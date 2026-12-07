# 遊戲王大廳帳號

用遊戲王大廳帳號玩風馳電掣：登入、唯讀身分、服務端判定的對局與戰績。

```
大廳 SDK（yc-game-auth.js）→ 票證（ES256，aud=cycling-tactics）→ Worker 驗票 → PlayerStore Durable Object（每個帳號一份）
```

## 東西放哪

| 項目 | 位置 |
|---|---|
| 前端大廳模式 | `client/src/lobby/` |
| 共用規則（本機與服務端） | `client/src/game/`，規則說明 `docs/game-rules.md` |
| Worker 與驗票 | `server/src/worker.js`、`server/src/lobbyTicket.js` |
| API 與對局 | `server/src/api.js`、`server/src/race.js` |
| 本機服務端 | `server/dev/localServer.mjs` |
| 測試大廳 | `tests/lobby/fakeLobby.mjs` |
| E2E | `client/e2e/roundtrip.ui.mjs` |
| 規格 | `openspec/specs/lobby-account/spec.md` |

## 設定對照

| 變數 | 用在 | 說明 |
|---|---|---|
| `REACT_APP_CYCLING_TACTICS_API` | 前端建置 | 沒設定時只有本機模式 |
| `REACT_APP_LOBBY_ORIGIN` | 前端建置 | 預設 `https://game.yanchen.app` |
| `LOBBY_ORIGIN` | `server/wrangler.toml` | 取公鑰驗票的大廳 |
| `ALLOWED_ORIGINS` | `server/wrangler.toml` | 允許呼叫 API 的遊戲網址，逗號分隔 |
| `LOBBY_PUBLIC` | E2E | game-lobby 的 `public/`，提供登入頁與 SDK |

## API

| 方法 | 路徑 | 本文 |
|---|---|---|
| GET | `/api/me` | — |
| POST | `/api/races` | `{picks, trackType}` |
| POST | `/api/races/current/actions` | `{raceId, action}` |

回應都是 `{player, stats, race}`。名稱與帳號只取票證，本文帶的一律忽略。

## 本機執行（PowerShell）

1. 安裝與前端測試（`client/`）：

   ```powershell
   npm ci
   $env:CI='true'; npm test
   ```

2. 服務端測試（根目錄；CI 用 Node 22，本機用 Node 24.11.1 驗過）：

   ```powershell
   npm run test:server
   ```

3. 大廳帳號 E2E（根目錄；啟動測試大廳 8801、API 8798、遊戲 3177）：

   ```powershell
   $env:LOBBY_PUBLIC='<game-lobby>/public'; npm run test:lobby
   ```

截圖與 `roundtrip.json` 寫到 `docs/screenshots/lobby-sso/`。

## 驗證結果（2026-12-07，Chromium，測試大廳）

| 步驟 | 驗什麼 | 截圖 | 結果 |
|---|---|---|---|
| 1 | 預設本機模式；切到大廳未登入只有登入按鈕 | 01、02 | ✅ |
| 2 | 註冊「阿明」，名稱唯讀，選角開賽 | 03、04、05、06 | ✅ |
| 3 | 休息一次，重新整理仍是同一場 | — | ✅ |
| 4 | 不合規則的行動與選角被拒，比賽與戰績不變 | — | ✅ |
| 5 | 另一帳號「小美」拿阿明的比賽 id 行動回 409；本文帶的名稱被忽略 | 07 | ✅ |
| 6 | 一路行動到比賽結束，出賽與完賽各加一；結束後再行動被拒；再玩一次回到選角 | 08、09、10 | ✅ |
| 7 | 錯票：缺票、亂碼、改簽章、改帳號、別款遊戲、未知公鑰都回 401；畫面顯示原因並可重試 | 11 | ✅ |
| 8 | 登出後取票回 401，只剩登入按鈕 | 12 | ✅ |
| 9 | 同一帳號再登入，戰績與上一場仍在 | 13 | ✅ |
| 10 | 回本機模式仍可玩，不連服務端 | 14 | ✅ |
| — | 建置放在 `/cycling-tactics-game/` 可開啟 | 15 | ✅ |

## 部署缺口

本分支沒有部署，也沒有改正式大廳或正式資料。上線前要處理：

| 缺口 | 誰處理 |
|---|---|
| Worker `cycling-tactics-api` 尚未部署，前端建置也還沒有 API 網址 | 遊戲 |
| `ALLOWED_ORIGINS` 目前填 `https://yanchen184.github.io`，要改成實際遊戲網址 | 遊戲 |
| 大廳只讓 `yanchen.app` 與其子網域共用登入；GitHub Pages 網址不在信任範圍，遊戲需放在 `*.yanchen.app` 或由大廳加入信任 | 大廳 |
| 大廳 `src/games.json` 的 cycling-tactics 仍是「準備中」，人數寫 2–4 人、簡介寫各選一種車手，與實際 1 對 1、三人車隊不符 | 大廳 |
| `.github/workflows/deploy.yml` 在 push 到 main 時部署 Pages，合併即上線；它用 Node 16，沒有測過 | 遊戲 |
| 線上網址目前是 404 | 遊戲 |

## 未驗

- 正式大廳與真實帳號：只用測試大廳。
- 平手的戰績：沒有測試。賽道每場隨機，E2E 的勝負每次不同；2026-12-07 這次玩家第 18 回合獲勝。
- Firefox、Safari、實體手機。
- Node 16 的部署流程。
- 已部署 Worker 的實際行為：只做 `wrangler deploy --dry-run`。
