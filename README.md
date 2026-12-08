# 風馳電掣 (Cycling Tactics)

版本: 0.1.0

[![Deploy to cycling.yanchen.app](https://github.com/yanchen184/cycling-tactics-game/actions/workflows/deploy.yml/badge.svg)](https://github.com/yanchen184/cycling-tactics-game/actions/workflows/deploy.yml)

| 桌機 1440 | 手機 390 |
|---|---|
| ![比賽畫面（桌機）](docs/screenshots/uiux/desktop-1440-05-race-start.png) | ![比賽畫面（手機）](docs/screenshots/uiux/mobile-390-05-race-start.png) |

## 專案概述

「風馳電掣」是一款回合制的腳踏車戰略遊戲，基於破風戰術和團隊配合。玩家需要組建三人單車隊伍，並透過巧妙的破風策略和角色輪換來擊敗對手。

## 核心玩法

- **回合制對戰**: 2位玩家輪流操作自己的隊伍
- **蛇形選角**: 平衡先後手優勢的角色選擇機制 (1-2-2-1)
- **破風戰術**: 策略性安排隊伍陣型，決定誰在前方破風
- **角色輪換**: 不同角色具有獨特的破風特性和能力

## 開發進度

- [x] 專案初始化
- [x] 基本遊戲架構
- [x] 角色系統實現
- [x] 賽道系統實現
- [x] 基本 UI 框架
- [ ] 破風機制完善
- [ ] 遊戲 UI 美化
- [ ] 網絡對戰功能
- [ ] AI 對手智能化
- [ ] 遊戲平衡調整

## 特色角色

遊戲目前包含10個不同特性的角色：

1. **飆風劍客** - 全能型車手，擅長應對各種情況
2. **山岳之王** - 爬坡專家，在上坡路段效率極高
3. **閃電追擊** - 短距離衝刺手，擅長最後衝刺
4. **風之守護** - 頂級破風手，為團隊提供最佳氣流
5. **戰術大師** - 策略型車手，擅長陣型調整
6. **耐力機器** - 長距離選手，體力消耗低
7. **技巧達人** - 技術型車手，擅長處理複雜地形
8. **補給專家** - 支援型車手，可為隊友恢復體力
9. **下坡狂人** - 速降專家，下坡速度無人能敵
10. **混亂製造者** - 干擾型車手，擅長破壞對手節奏

## 賽道系統

遊戲提供多種不同類型的賽道：

- **隨機賽道** - 每次遊戲生成不同地形組合
- **山地賽道** - 包含大量上坡和下坡路段
- **經典賽道** - 包含鵝卵石路面的經典賽段
- **繞圈賽道** - 技術性強的城市賽道

每個賽道包含不同地形元素：平路、上坡、陡坡、下坡、急轉彎、鵝卵石等，需要玩家根據不同地形特點調整策略。

## 技術堆疊

- **前端**: React, CSS3, HTML5
- **遊戲邏輯**: JavaScript ES6+
- **後端** (計劃中): Node.js, Express
- **資料庫** (計劃中): Firebase Realtime Database
- **通訊** (計劃中): Socket.io

## 目錄結構

```
cycling-tactics-game/
├── client/             # 前端代碼
│   ├── public/         # 靜態資源
│   └── src/            # 源代碼
│       ├── components/ # React 組件
│       ├── models/     # 遊戲模型
│       ├── styles/     # CSS 樣式
│       └── utils/      # 工具函數
├── server/             # 後端代碼 (計劃中)
└── docs/               # 設計文檔
```

## 啟動專案

1. 克隆倉庫：
   ```
   git clone https://github.com/yanchen184/cycling-tactics-game.git
   ```

2. 安裝依賴：
   ```
   npm install
   ```
   或者
   ```
   cd client && npm install
   ```

3. 啟動開發服務器：
   ```
   npm start
   ```
   或者
   ```
   cd client && npm start
   ```

4. 構建生產版本：
   ```
   npm run build
   ```

## 自動部署

push 到 `main` 時，`.github/workflows/deploy.yml` 執行測試、建置前端，並部署到 Cloudflare Worker（<https://cycling.yanchen.app/>），見下方「在線演示」。

## 未來計劃

1. **多人對戰模式** - 實現在線對戰功能
2. **自定義賽道編輯器** - 讓玩家創建自己的賽道
3. **更多角色和技能** - 豐富遊戲內容
4. **排名系統** - 實現玩家排名和競技場模式
5. **動態天氣系統** - 天氣變化影響賽道條件

## 更新日誌

### v0.1.0 (2025-04-17)
- 初始化專案架構
- 實現基本遊戲模型 (角色系統、賽道系統)
- 創建基本 UI 框架
- 實現角色選擇和遊戲畫面

## 在線演示

push 到 main 時，`.github/workflows/deploy.yml` 建置前端並以 `wrangler deploy` 部署 `server/` 的 Worker（前端靜態檔與 `/api/*` 同一支），網址：

<https://cycling.yanchen.app/>（遊戲王大廳 <https://game.yanchen.app> 的卡片開這個網址，預設大廳帳號模式；`#local` 是本機遊玩）

需要 repo secrets `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。

當前版本：v0.1.0
