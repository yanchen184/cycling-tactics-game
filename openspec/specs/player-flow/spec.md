# player-flow

## Purpose

玩家從網站入口到選角的流程。程式基準為本分支（基線 `9d6948b`）。基線的缺口 ENTRY-G1、SELECT-G1、MENU-G1 已修正，見 `openspec/baseline-report.md` 的「修正紀錄」。

## Requirements

### Requirement: 網站入口
網站入口 SHALL 是遊戲選單，顯示「風馳電掣」、版本 0.1.0，以及「開始新遊戲」「遊戲設置」「遊戲教學」。

#### Scenario: 開啟網站（ENTRY-1）
- **WHEN** 玩家開啟網站
- **THEN** 顯示遊戲名稱、「版本 0.1.0」與三個可按的選單按鈕

### Requirement: 遊戲設置與教學
「遊戲設置」SHALL 可以選賽道類型並記在瀏覽器；「遊戲教學」SHALL 說明規則並可返回。

#### Scenario: 改賽道類型（MENU-1）
- **WHEN** 玩家在設置選「山地賽道」後返回
- **THEN** 選單顯示「目前賽道：山地賽道」，重新開啟仍記得

#### Scenario: 看教學（MENU-2）
- **WHEN** 玩家按「遊戲教學」
- **THEN** 顯示規則（含「先到終點的車隊獲勝」），按「返回」回到選單

### Requirement: 選角
「開始新遊戲」SHALL 進入 1-2-2-1 選角；電腦依偏好清單挑人，選完才能開賽。

#### Scenario: 輪流選角（SELECT-1）
- **WHEN** 玩家選 1 號，等電腦選兩名，再選 2、3 號
- **THEN** 電腦依序選 4、6、7 號，顯示「選擇完成！」

#### Scenario: 重選與返回（SELECT-2）
- **WHEN** 選完後按「重新選擇」，再按「返回」
- **THEN** 回到第 1 輪，再回到選單

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| ENTRY、MENU、SELECT | `client/src/__tests__/playerFlow.test.js` | 通過 |
| 選角到開賽（實際瀏覽器） | `client/e2e/roundtrip.ui.mjs` 步驟 2、10，截圖 04、05、10、14 | 通過（Chromium） |

- 電腦的偏好清單是推定規則，見 `docs/game-rules.md`。
