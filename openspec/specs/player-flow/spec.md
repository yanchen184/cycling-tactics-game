# player-flow

## Purpose

玩家從網站入口到選角的流程。程式基準為 `69e7e12`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 網站入口
網站入口 SHALL 顯示「風馳電掣」與版本 0.1.0。

#### Scenario: 開啟網站（ENTRY-1）
- **WHEN** 玩家開啟網站
- **THEN** 顯示遊戲名稱與「版本 0.1.0」

### Requirement: 缺口：入口沒有接上遊戲
目前網站入口 SHALL 只有介紹文字；選單、選角與對戰元件沒有任何入口載入。

#### Scenario: 尋找開始遊戲的方式（ENTRY-G1）
- **WHEN** 玩家開啟網站
- **THEN** 畫面上沒有按鈕、連結或輸入欄

### Requirement: 選角畫面
直接載入 `components/App.js` 時，「開始新遊戲」SHALL 進入選角畫面。

#### Scenario: 開始選角（SELECT-1）
- **WHEN** 玩家按「開始新遊戲」
- **THEN** 列出 10 名車手，並由玩家先選

#### Scenario: 返回選單（SELECT-2）
- **WHEN** 玩家在選角畫面按「返回」
- **THEN** 回到選單

### Requirement: 缺口：選角無法完成
目前輪到電腦選角時 SHALL 停在第 2 輪，無法進入對戰。

#### Scenario: 玩家選完第一名車手（SELECT-G1）
- **WHEN** 玩家選了一名車手，再等待 60 秒並點選其他車手
- **THEN** 仍顯示「第 2 輪選擇: 對手選擇」，只有一名車手被選，也沒有「開始遊戲」

### Requirement: 缺口：設置與教學沒有作用
目前「遊戲設置」與「遊戲教學」SHALL 沒有任何反應。

#### Scenario: 按下設置或教學（MENU-G1）
- **WHEN** 玩家按「遊戲設置」或「遊戲教學」
- **THEN** 畫面沒有改變

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| ENTRY、SELECT、MENU | `client/src/__tests__/playerFlow.test.js` | 通過 |
| ENTRY-1、ENTRY-G1、SELECT-G1 | 本機建置後以 Chromium 操作；選角等待 8 秒 | 結果相同 |

- 選角與選單只能在測試或改過入口的副本中操作，玩家目前看不到。
- 1-2-2-1 的選角順序寫在程式裡，但流程停在第 2 輪，無法驗證。
