# race-board

## Purpose

對戰畫面目前能做與不能做的事。程式基準為 `69e7e12`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 行動介面
有完整車手資料時，對戰畫面 SHALL 把玩家選的車手與行動交給遊戲物件處理。

#### Scenario: 踩踏（BOARD-1）
- **WHEN** 玩家選車手、按「踩踏」，再選 1、2 或 3 格
- **THEN** 送出該車手與對應格數

#### Scenario: 換位（BOARD-2）
- **WHEN** 玩家選車手並按「換位」
- **THEN** 只列出其他隊友，選定後送出兩名車手

#### Scenario: 休息（BOARD-3）
- **WHEN** 玩家選車手、按「休息」並確定
- **THEN** 送出該車手的休息行動

### Requirement: 缺口：選好的車手沒有進入對戰
目前遊戲狀態 SHALL 永遠回傳空的車隊，玩家無法行動。

#### Scenario: 選角後進入對戰（BOARD-G1）
- **WHEN** 測試略過選角，直接以一名車手進入對戰
- **THEN** 顯示「您的回合」，但沒有車手可選，唯一的按鈕是「退出」

### Requirement: 缺口：車手資料不足會讓畫面當掉
目前選角用的車手資料 SHALL 缺少對戰畫面需要的體力。

#### Scenario: 用選角資料顯示對戰畫面（BOARD-G2）
- **WHEN** 把選角用的車手資料放進對戰畫面
- **THEN** 因讀不到 `stamina` 而出錯

### Requirement: 缺口：沒有賽道
目前賽道區域 SHALL 只有佔位文字。

#### Scenario: 查看賽道（BOARD-G3）
- **WHEN** 進入對戰畫面
- **THEN** 賽道區域只顯示「賽道可視化區域」

### Requirement: 缺口：沒有比賽規則
目前程式 SHALL 沒有破風、體力消耗、地形、終點與勝負的計算。

#### Scenario: 執行行動（程式檢查）
- **WHEN** 檢查 `client/src/components/App.js` 的 `executeAction`
- **THEN** 它固定回傳「動作執行成功」，不改變任何狀態

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| BOARD | `client/src/__tests__/raceBoard.test.js` | 通過 |
| 沒有比賽規則 | `client/src/` 全部原始碼 | 只讀程式 |

- BOARD-1～3 使用測試提供的車手資料與遊戲物件，不代表玩家能玩。
- 技能與電腦行動沒有測試。
