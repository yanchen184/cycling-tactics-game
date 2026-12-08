# lobby-account

## Purpose

以遊戲大廳帳號遊玩：登入、身分、服務端判定的對局與戰績、錯票與登出。程式基準為本分支（基線 `9d6948b`）。

## Requirements

### Requirement: 只在設定服務端時提供大廳模式
沒有設定 `REACT_APP_CYCLING_TACTICS_API` 時，網站 SHALL 只有本機模式；設定後 SHALL 顯示「本機遊玩」與「大廳帳號」分頁，預設大廳模式，`#local` 進入本機模式。

#### Scenario: 未設定服務端（ENTRY-1）
- **WHEN** 開啟沒有設定服務端的建置
- **THEN** 沒有模式分頁，直接是遊戲選單

#### Scenario: 預設大廳模式（ENTRY-2、E2E 步驟 1）
- **WHEN** 開啟有設定服務端的建置的網站根目錄（大廳卡片的網址）
- **THEN** 停在大廳帳號模式；網址帶 `#local` 時是本機模式

`client/src/lobby/GameShell.js` 的 `modeFor`。

### Requirement: 登入與身分
大廳模式 SHALL 用大廳 SDK 取得工作階段；沒登入時只顯示登入按鈕，登入後玩家名稱 SHALL 唯讀、取自服務端驗過的票證。

#### Scenario: 未登入（LOBBY-1）
- **WHEN** 沒有大廳工作階段
- **THEN** 只顯示「登入遊戲王大廳」，按下後轉到大廳登入頁，不呼叫遊戲服務端

#### Scenario: 登入後的導回（E2E 步驟 2）
- **WHEN** 從本機 http 遊戲頁轉到大廳登入
- **THEN** 大廳不導回該網址，停在大廳首頁；回到遊戲頁後為已登入

#### Scenario: 登入後名稱唯讀（LOBBY-2、E2E 步驟 1–2）
- **WHEN** 在大廳註冊「阿明」後回到遊戲
- **THEN** 名稱欄顯示「阿明」且唯讀，戰績為 0

#### Scenario: 冒用名稱（API：名稱只取票證）
- **WHEN** 請求本文帶入其他名稱或帳號 id
- **THEN** 服務端忽略，只用票證內的帳號與暱稱

### Requirement: 服務端判定對局
大廳模式 SHALL 由服務端建立比賽、完成電腦選角、執行電腦回合並更新戰績；用戶端只送選角、賽道類型與行動。

#### Scenario: 開賽（LOBBY-2、E2E 步驟 2）
- **WHEN** 玩家選經典賽道並選 1、2、3 號車手
- **THEN** 送出 `{picks:[1,2,3], trackType:'classic'}`，服務端回傳玩家 [1,2,3]、電腦 [4,6,7] 與 20 格賽道

#### Scenario: 行動（LOBBY-3、E2E 步驟 3）
- **WHEN** 玩家按「休息」
- **THEN** 只送 `{raceId, action:{type:'rest'}}`，電腦回合由服務端執行，畫面以回應為準；重新整理後仍是同一場

#### Scenario: 打完整場（E2E 步驟 6、API：一路行動到終點）
- **WHEN** 玩家一路點按鈕到比賽結束
- **THEN** 顯示結果、出賽與完賽各加一；結束後再行動回 400「比賽已經結束」；「再玩一次」回到選角

### Requirement: 拒絕作弊與錯誤輸入
服務端 SHALL 拒絕不合規則的行動與選角，且比賽與戰績不變。

#### Scenario: 不合規則的請求（E2E 步驟 4）
- **WHEN** 送出未知行動、前進 4 格、對手車手的技能、舊比賽 id、未知賽道、已被選走的車手、非陣列的選角
- **THEN** 依序回「不認得這個行動」「踩踏只能前進 1 到 3 格」「這名車手不在你的車隊」409「這場比賽已不存在或已被取代」「賽道類型不存在」「這名車手已經被選走了」「請選擇 3 名車手」，比賽與戰績不變

#### Scenario: 他人帳號（LOBBY-4、E2E 步驟 5）
- **WHEN** 另一帳號「小美」拿阿明的比賽 id 行動
- **THEN** 回 409，阿明的比賽不變；畫面顯示原因並重新讀取

### Requirement: 錯票
服務端 SHALL 驗證 ES256 票證的簽章、簽發者、對象 `cycling-tactics`、期限、帳號與編號 `jti`，不符時回 401 與原因；每個 `jti` SHALL 只接受一次。

#### Scenario: 錯票（API：缺票錯票、E2E 步驟 7）
- **WHEN** 缺票、格式錯誤、簽章被改、給別款遊戲、未知公鑰
- **THEN** 分別回「缺少大廳票證」「票證格式錯誤」「票證簽章無效」「票證不是給這款遊戲的」「找不到對應的大廳公鑰」

#### Scenario: 重放票證（API：票證一次性、E2E 步驟 7）
- **WHEN** 同一張票證（同一個 `jti`）送第二次，或票證沒有 `jti`
- **THEN** 回 401「票證已經用過，請重新取得」或「票證缺少編號」；第一次的請求即使被拒也算用過

#### Scenario: 畫面收到錯票（LOBBY-5、E2E 步驟 7）
- **WHEN** 遊戲頁送出的票證被竄改
- **THEN** 帳號列狀態為 unavailable，顯示「票證簽章無效」與重試；重試後恢復

### Requirement: 登出與重新登入
登出 SHALL 清除大廳工作階段並回到未登入畫面；重新登入 SHALL 讀回同一帳號的戰績。

#### Scenario: 登出（LOBBY-6、E2E 步驟 8）
- **WHEN** 按「登出」
- **THEN** 大廳工作階段為空，取票回 401，畫面只剩登入按鈕

#### Scenario: 回遊戲大廳（LOBBY-7）
- **WHEN** 大廳模式比賽進行中或結束
- **THEN** 頂部離開按鈕與結果區出口都寫「回遊戲大廳」，按下導向大廳網址（`client/src/lobby/LobbyGame.js:32-40`）

#### Scenario: 重新登入（E2E 步驟 9）
- **WHEN** 以同一帳號再登入
- **THEN** 戰績與上一場結果仍在

#### Scenario: 手機寬度（E2E 步驟 11）
- **WHEN** 在 390×844 的手機視窗登入並開新的一場
- **THEN** 戰績與桌機相同，可行動，頁面沒有橫向捲動

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| LOBBY-1～7 | `client/src/__tests__/lobbyMode.test.js` | 通過 |
| ENTRY-2 | `client/src/__tests__/gameShellMode.test.js` | 通過 |
| API 與票證 | `server/test/api.test.js`、`server/test/lobbyTicket.test.js` | 通過 |
| E2E 步驟 1–11 | `client/e2e/roundtrip.ui.mjs`，截圖與 `roundtrip.json` 在 `docs/screenshots/lobby-sso/` | 通過（Chromium） |

- E2E 的大廳是 game-lobby `ad2d1fa`（與正式站同版）以 `wrangler dev` 跑在本機、本機儲存；正式環境另跑 `client/e2e/production.acceptance.mjs`（只跑正常流程，見 delivery 規格）。
- 賽道每場隨機，勝負每次不同。2026-12-07 用本機大廳跑兩次：一次電腦第 9 回合獲勝；一次玩家第 10 回合獲勝，勝場與最快獲勝回合在瀏覽器驗過。目前的截圖與 `roundtrip.json` 是第三次（改成預設大廳模式後），對手獲勝。平手沒有測試。
- 正式環境：<https://cycling.yanchen.app/>，正式大廳已信任該網址，見 `docs/lobby-sso.md`。
