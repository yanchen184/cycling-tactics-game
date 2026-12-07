# lobby-account

## Purpose

以遊戲大廳帳號遊玩：登入、身分、服務端判定的對局與戰績、錯票與登出。程式基準為本分支（基線 `9d6948b`）。

## Requirements

### Requirement: 只在設定服務端時提供大廳模式
沒有設定 `REACT_APP_CYCLING_TACTICS_API` 時，網站 SHALL 只有本機模式；設定後 SHALL 顯示「本機遊玩」與「大廳帳號」分頁，`#lobby` 進入大廳模式。

#### Scenario: 未設定服務端（ENTRY-1）
- **WHEN** 開啟沒有設定服務端的建置
- **THEN** 沒有模式分頁，直接是遊戲選單

#### Scenario: 預設本機模式（E2E 步驟 1）
- **WHEN** 開啟有設定服務端的建置
- **THEN** 預設停在本機模式，切到「大廳帳號」才需要登入

### Requirement: 登入與身分
大廳模式 SHALL 用大廳 SDK 取得工作階段；沒登入時只顯示登入按鈕，登入後玩家名稱 SHALL 唯讀、取自服務端驗過的票證。

#### Scenario: 未登入（LOBBY-1）
- **WHEN** 沒有大廳工作階段
- **THEN** 只顯示「登入遊戲王大廳」，按下後轉到大廳登入頁，不呼叫遊戲服務端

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
服務端 SHALL 驗證 ES256 票證的簽章、簽發者、對象 `cycling-tactics`、期限與帳號，不符時回 401 與原因。

#### Scenario: 錯票（API：缺票錯票、E2E 步驟 7）
- **WHEN** 缺票、格式錯誤、簽章被改、給別款遊戲、未知公鑰
- **THEN** 分別回「缺少大廳票證」「票證格式錯誤」「票證簽章無效」「票證不是給這款遊戲的」「找不到對應的大廳公鑰」

#### Scenario: 畫面收到錯票（LOBBY-5、E2E 步驟 7）
- **WHEN** 遊戲頁送出的票證被竄改
- **THEN** 帳號列狀態為 unavailable，顯示「票證簽章無效」與重試；重試後恢復

### Requirement: 登出與重新登入
登出 SHALL 清除大廳工作階段並回到未登入畫面；重新登入 SHALL 讀回同一帳號的戰績。

#### Scenario: 登出（LOBBY-6、E2E 步驟 8）
- **WHEN** 按「登出」
- **THEN** 大廳工作階段為空，取票回 401，畫面只剩登入按鈕

#### Scenario: 重新登入（E2E 步驟 9）
- **WHEN** 以同一帳號再登入
- **THEN** 戰績與上一場結果仍在

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| LOBBY-1～6 | `client/src/__tests__/lobbyMode.test.js` | 通過 |
| API 與票證 | `server/test/api.test.js`、`server/test/lobbyTicket.test.js` | 通過 |
| E2E 步驟 1–10 | `client/e2e/roundtrip.ui.mjs`，截圖與 `roundtrip.json` 在 `docs/screenshots/lobby-sso/` | 通過（Chromium） |

- E2E 用 `tests/lobby/fakeLobby.mjs` 測試大廳，登入頁與 SDK 取自 game-lobby 的 `public/`；沒有對正式大廳或正式資料測試。
- 賽道每場隨機，勝負每次不同。2026-12-07 這次由玩家在第 18 回合獲勝，勝場與最快獲勝回合在瀏覽器驗過（截圖 09、13）；電腦獲勝時的戰績在同日先前一次 E2E 驗過。平手沒有測試。
- 服務端尚未部署，正式大廳也尚未信任遊戲網址，見 `docs/lobby-sso.md`。
