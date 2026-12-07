# race-board

## Purpose

比賽畫面與比賽規則。程式基準為本分支（基線 `9d6948b`）。基線的缺口 BOARD-G1～G3 與「沒有比賽規則」已修正。比賽數值是推定規則，見 `docs/game-rules.md`。

## Requirements

### Requirement: 賽道與車隊
開賽後畫面 SHALL 顯示 20 格賽道、天氣、回合、雙方車隊與各車手體力，隊伍標記跟著位置移動。

#### Scenario: 開賽（RACE-1）
- **WHEN** 選 1、2、3 號後開賽
- **THEN** 顯示 20 格賽道、雙方標記在起點，玩家車隊 1、2、3，對手 4、6、7，顯示「輪到你」

#### Scenario: 標記與結果（BOARD-6）
- **WHEN** 玩家到第 20 格、對手在第 14 格且比賽結束
- **THEN** 標記在對應格子，顯示「你贏了！」，行動區隱藏，「再玩一次」可按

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

### Requirement: 比賽規則
規則 SHALL 計算破風（領騎全額、跟騎減半）、地形、天氣、技能、換位與勝負，且同一個種子產生同一條賽道。

#### Scenario: 規則逐條（程式測試）
- **WHEN** 執行 `server/test/rules.test.js`
- **THEN** 18 項通過，包含先到終點立即獲勝、40 回合後位置領先者勝

#### Scenario: 本機打完整場（RACE-2）
- **WHEN** 玩家一路點按鈕
- **THEN** 每次行動後輪到電腦、行動停用，最後顯示結果，「再玩一次」回到選角

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| BOARD-1～7 | `client/src/__tests__/raceBoard.test.js` | 通過 |
| RACE-1、RACE-2 | `client/src/__tests__/playerFlow.test.js` | 通過 |
| 規則 | `server/test/rules.test.js` | 通過 |
| 大廳模式整場 | `client/e2e/roundtrip.ui.mjs` 步驟 6，截圖 08、09 | 通過（Chromium） |

- 數值平衡沒有經過真人試玩。
- 本機模式的整場只在 jsdom 測試；實際瀏覽器跑的是大廳模式。
