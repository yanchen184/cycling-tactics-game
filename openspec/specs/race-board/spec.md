# race-board

## Purpose

比賽畫面與比賽規則。程式基準為 main `b7cc8da`。比賽數值是推定規則，見 `docs/game-rules.md`。

## Requirements

### Requirement: 賽道與車隊
開賽後畫面 SHALL 顯示 20 格賽道、雙方車隊與各車手體力，隊伍標記跟著位置移動。頂部 SHALL 以獨立 chip 顯示「第 N/40 回合」、天氣（圖示＋名稱）、輪到誰，比賽中且外層有給出口時顯示離開按鈕（`client/src/components/GameBoard.js:194-205`）。

#### Scenario: 開賽（RACE-1）
- **WHEN** 選 1、2、3 號後開賽
- **THEN** 顯示 20 格賽道、雙方標記在起點，玩家車隊 1、2、3，對手 4、6、7，顯示「輪到你」

#### Scenario: 標記與結果（BOARD-6）
- **WHEN** 玩家到第 20 格、對手在第 14 格且比賽結束
- **THEN** 標記在對應格子，顯示「你贏了！」，行動區隱藏，「再玩一次」可按

#### Scenario: 結算卡（BOARD-12）
- **WHEN** 比賽結束，對手先過線，第 12 回合，玩家在第 15 格、對手在第 20 格
- **THEN** 結算卡標題「對手獲勝」帶 `loss` 樣式（勝為 `win`），下方三格統計依序為回合 12、玩家車隊第 15 格、對手車隊第 20 格（`client/src/components/GameBoard.js:164-184`）

### Requirement: 行動介面
輪到玩家時 SHALL 可以踩踏 1–3 格、休息、用技能或換位；付不起體力或已用過的選項 SHALL 停用；非玩家回合 SHALL 全部停用。

#### Scenario: 踩踏（BOARD-1）
- **WHEN** 平路賽道上按「前進 2 格」
- **THEN** 按鈕寫出耗 4 點，送出 `{type:'move', spaces:2}`

#### Scenario: 體力不足（BOARD-2）
- **WHEN** 陡坡賽道且領騎只剩 2 點
- **THEN** 前進 1–3 格都停用，休息可用

#### Scenario: 換位（BOARD-3）
- **WHEN** 先後點兩名隊友
- **THEN** 送出 `{type:'swap', a, b}`；本回合換過後換位停用

#### Scenario: 技能（BOARD-4）
- **WHEN** 1 號技能已用過，按 2 號技能
- **THEN** 1 號停用，送出 `{type:'ability', riderId:2}`

#### Scenario: 對手回合（BOARD-5）
- **WHEN** 輪到電腦
- **THEN** 顯示「對手行動中…」，行動全部停用

#### Scenario: 錯誤訊息（BOARD-7）
- **WHEN** 行動被規則拒絕
- **THEN** 原因顯示在畫面上

#### Scenario: 玩家已過線（BOARD-8）
- **WHEN** 玩家到第 20 格、輪到電腦本回合最後一步
- **THEN** 顯示「你已過線，對手最後一步…」（`GameBoard.js:180-185`）

#### Scenario: 出口文字（BOARD-9）
- **WHEN** 比賽結束，外層給 `exitLabel="回遊戲大廳"`
- **THEN** 結果區出口按鈕顯示「回遊戲大廳」；本機模式預設「返回選單」

### Requirement: 行動資訊一眼可讀
技能按鈕 SHALL 直接顯示技能效果文字；車隊面板 SHALL 在每名車手前標示位置（領先／中間／後衛）；頁首回合狀態 SHALL 在輪到玩家與對手回合時都佔滿剩餘寬度，390px 寬時「離開比賽」不換行（`client/src/components/GameBoard.js`、`client/src/styles/App.css`）。

#### Scenario: 技能效果（BOARD-10）
- **WHEN** 比賽畫面渲染
- **THEN** 每顆技能按鈕內含該車手技能的效果說明（`characters.js` 的 `ability.description`）

#### Scenario: 位置徽章（BOARD-11）
- **WHEN** 比賽畫面渲染
- **THEN** 兩隊車手依序標示「領先」「中間」「後衛」

#### Scenario: 對手回合頁首不跳行（UIUX 走查）
- **WHEN** 390×844 進入對手回合
- **THEN** 回合、天氣、狀態、離開比賽四個 chip 在同一列（`docs/screenshots/uiux/mobile-390-06-opponent-turn.png`）

### Requirement: 觸控與手機版面
可點元素 SHALL 至少 44×44px；390px 寬時頁面 SHALL 沒有水平捲動。

#### Scenario: 走查（UIUX 走查腳本）
- **WHEN** 執行 `client/e2e/uiux.walkthrough.mjs`，1440 與 390 各從選單打完一場
- **THEN** 每步 `report.json` 的小於 44px 清單為空、`overflowX` 為 false（截圖 `docs/screenshots/uiux/`）

#### Scenario: 手機比賽畫面對齊目標稿（pixel-match）
- **WHEN** 390×844 開局，執行 `client/e2e/pixelmatch.mobile-race.mjs` 對照 `docs/pixel-match/targets/mobile-390-race.png`
- **THEN** 字級（格號 13.6、車隊標題 16、車手名 12.8、行動標題 19.2、前進按鈕 16）與目標差 0；賽道卡、賽道格、車隊卡、前進按鈕的寬與間距差 ≤4px；其餘高度與位移差來自 44px 觸控目標與技能效果說明，差異表見 `docs/acceptance.md`
#### Scenario: 桌機比賽畫面與手機結算畫面對齊目標稿（pixel-match）
- **WHEN** 帶 `REACT_APP_CYCLING_TACTICS_API` 建置，執行 `client/e2e/pixelmatch.screens.mjs`，對照 `docs/pixel-match/targets/desktop-1440-race.png`（1440×900 開局）與 `targets/mobile-390-result.png`（390×844 結算）
- **THEN** 桌機版面寬 952、賽道卡、賽道格、車隊卡（含間距 18）、技能按鈕高 68、比賽紀錄位置差 ≤4px；手機結算標題字級 30、統計格與按鈕寬差 ≤4px；其餘差來自 44px 觸控目標與上方區塊連帶位移，差異表見 `docs/acceptance.md`

- 起點格「起點」獨佔一行，隊伍標記在下一行（`client/src/components/GameBoard.js:15`）

### Requirement: 比賽規則
規則 SHALL 計算破風（領騎全額、跟騎減半）、地形、天氣、技能、換位與勝負，且同一個種子產生同一條賽道。勝負 SHALL 在電腦走完該回合後判定：只有一隊過線該隊勝，兩隊同回合過線比全隊剩餘體力，再同平手（`client/src/game/rules.js:227-246`）。電腦 SHALL 以「估計還要幾回合到終點」比較雙方來挑行動（`rules.js:284`、`client/src/game/bots.js`）。

#### Scenario: 規則逐條（程式測試）
- **WHEN** 執行 `server/test/rules.test.js`
- **THEN** 20 項通過，包含同回合衝線比剩餘體力、40 回合後位置領先者勝

#### Scenario: 規則矩陣（程式測試）
- **WHEN** 執行 `server/test/rulesMatrix.test.js`
- **THEN** 地形 × 天氣 × 領騎的體力、7 名車手技能、休息、換位、回合上限、決定性與不變式全部通過

#### Scenario: 自對打指標（程式測試）
- **WHEN** 執行 `server/test/balance.test.js`
- **THEN** 電腦對隨機勝率 > 70%、先手勝率 50±15%、比賽長度中位數 8–12 回合、行動熵 ≥ 2.5 bits；報告 `docs/selfplay-report.json` 由 `scripts/selfplay.mjs` 產生

#### Scenario: 本機打完整場（RACE-2）
- **WHEN** 玩家一路點按鈕
- **THEN** 每次行動後輪到電腦、行動停用，最後顯示結果，「再玩一次」回到選角

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| BOARD-1～12 | `client/src/__tests__/raceBoard.test.js`（12 項） | 通過 |
| 44px、無水平捲動 | `client/e2e/uiux.walkthrough.mjs`，`docs/screenshots/uiux/report.json` | 通過（Chromium 1440／390） |
| 桌機比賽、手機結算 pixel-match | `client/e2e/pixelmatch.screens.mjs`，`docs/pixel-match/measure-desktop-1440-race.json`、`measure-mobile-390-result.json` 與 compare 圖 | 通過（Chromium，刻意偏離見 `docs/acceptance.md`） |
| 手機比賽畫面 pixel-match | `client/e2e/pixelmatch.mobile-race.mjs`，`docs/pixel-match/measure-mobile-390-race.json`、`compare-mobile-390-race.png` | 通過（Chromium 390，刻意偏離見 `docs/acceptance.md`） |
| RACE-1、RACE-2 | `client/src/__tests__/playerFlow.test.js` | 通過 |
| 規則 | `server/test/rules.test.js`、`rulesMatrix.test.js`、`balance.test.js` | 通過 |
| 大廳模式整場 | `client/e2e/roundtrip.ui.mjs` 步驟 6，截圖 08、09 | 通過（Chromium） |

- 數值平衡只有自對打指標，沒有經過真人試玩。
- 本機模式的整場只在 jsdom 測試；實際瀏覽器跑的是大廳模式。
