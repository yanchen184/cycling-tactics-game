# 驗收清單

本輪打磨（分支 `yanchen184/polish-uiux-game-logic`）的驗收條件與結果。每條寫成「條件 → 結果 → 證據」。

## 1. 規則矩陣（L1 不變量、L3 規則）

| 條件 | 結果 | 證據 |
|---|---|---|
| 地形 6 × 天氣 3 × 領騎 4 種的體力消耗，1–3 格逐一比對公式 | ✅ | `server/test/rulesMatrix.test.js`「L3 體力矩陣」72 項 |
| 十個技能各自的效果、每場一次 | ✅ | 同檔「L3 十個技能」10 項 |
| 休息上限、換位不結束回合、第 40 回合同格比體力 | ✅ | 同檔「L3 休息、換位、回合上限」 |
| 同回合衝線：玩家先過線電腦仍有最後一步；同回合都過線比體力；平手 | ✅ | `server/test/rules.test.js`「終點與回合上限」 |
| L1：同種子決定性、不改動傳入狀態、體力 0..上限、位置不倒退不超過 20、回合 ≤ 40、電腦行動必合法 | ✅ | `rulesMatrix.test.js`「L1 不變量」，跑 60 場 |

執行：`npm run test:server`。

### 與規則書的差異

原版只有名稱與類型，沒有數值（見 `docs/game-rules.md`）。本輪改動的規則與依據：

| 改動 | 原本 | 現在 | 依據 |
|---|---|---|---|
| 衝線判定 | 先到終點立即獲勝 | 每回合結束才判定；同回合都過線比剩餘體力 | 玩家永遠先手，立即獲勝讓先手多一步；改後鏡像對打先手勝率 51% |
| 電腦行動 | 換位條件 + 單步加權分 | 列出所有「可先換位一次＋行動」走法，用預估到終點回合數打分 | 舊版只看單步分數，不估剩餘體力夠不夠到終點；新版鏡像對打回合上限比例 0%、中位數 9 回合 |
| 車手體力 | 12、11、11、13、11、15、11、12、11、11 | 8、6、11、5、14、7、10、14、13、15 | 見第 2 節 |

## 2. 無頭自對打（L4）

指令：`npm run selfplay`（200 個種子 × 換邊 = 每組 400 場，約 65 秒）。
換邊：同一個種子跑兩次，兩隊車手對調，座位勝率只反映先後手，不混入陣容強弱。

| 指標 | 合格區間 | 結果 | |
|---|---|---|---|
| 座位公平（鏡像內建電腦，先手勝率） | 50±5% | 51.0% | ✅ |
| 強對弱（內建電腦 vs 隨機） | > 70% | 98.8% | ✅ |
| 打到 40 回合上限 | < 5% | 0% | ✅ |
| 比賽長度中位數 | 8–12 回合 | 9（p10 8、p90 12） | ✅ |
| 行動熵 | ≥ 2.5 bits | 2.97 | ✅ |
| 單一行動佔比 | ≤ 45% | 踩 3 格 33% | ✅ |
| 每名車手勝率（鏡像） | 35–65% | 38.8–57.8% | ✅ |
| 前瞻一步 vs 內建電腦 | 記錄，不設門檻 | 55% | — |

完整數字：`docs/selfplay-report.json`。小樣本版（80 場）在 `server/test/balance.test.js`，隨 `npm run test:server` 執行。

### 調過的數字與原因

- **車手體力**：舊數值下鏡像對打每名車手勝率 2%–90%。有領騎減免、不受逆風的車手（風之守護、山岳之王）在前面幾乎不耗體力；只有支援技能的車手（戰術大師、補給專家、混亂製造者）拖累全隊。調法：有領騎減免的降體力，純支援的升體力，每次調整後重跑 300 個種子，直到每人 40–55%。
- **合格區間**：座位 50±5% 與強對弱 >70% 是任務指定；長度 8–12 回合以 20 格賽道、每回合最多 3 格推算，最快 7 回合；熵 2.5 bits 約等於 6 種行動平均出現。
- **弱點**：前瞻一步對內建電腦只贏 55%，技巧梯度偏小，代表多想一步的收益不大。

## 3. UIUX 走查（1440 桌機、390 手機）

見本檔末「UIUX 結果」一節。

## 4. 正式環境

見本檔末「正式環境結果」一節。

## UIUX 結果

走查腳本：`client/e2e/uiux.walkthrough.mjs`（本機模式，選單 → 教學 → 選角 → 比賽 → 結果 → 再玩一次），輸出 `docs/screenshots/uiux/report.json`。
大廳登入流程（登入 → 開賽 → 結果 → 再玩一次／回遊戲大廳）由 `npm run test:lobby` 驗，截圖在 `docs/screenshots/lobby-sso/`。

| 條件 | 1440 | 390 |
|---|---|---|
| 小於 44px 的可點元素（8 個步驟） | 0 | 0 |
| 水平溢出 | 無 | 無 |
| 打完一場並出現結果 | ✅（8 回合） | ✅（10 回合） |
| 再玩一次回到選角 | ✅ | ✅ |
| 大廳 e2e（`npm run test:lobby`） | 1/1 通過 | 同一支含 390 截圖 |

### 本輪修正

| 問題 | 修法 |
|---|---|
| 手機狀態列字擠在一起 | 回合、天氣、輪到誰、離開改成獨立 chip，天氣加圖示 |
| 手機行動區要捲 1290px | 移動與休息合併成一個 2 欄 grid，技能與換位各一列三格 |
| 按鈕文字斷三行 | 「前進 N 格・耗 X」單行，技能／換位按鈕上下兩行（車手名＋技能或位置） |
| 桌機比賽區寬度隨內容跳動 | 外層 `.app-mode` 置中，`.game-board` 最寬 960px |
| 結果按鈕靠左 | 置中 |
| 選角卡頭像沒對齊 | 卡片改直向 flex、內容靠上 |
| 觸控目標不足 | 按鈕與 chip 最小 44px |

### pixel-match（手機比賽畫面）

目標稿 `docs/pixel-match/targets/mobile-390-race.png`（977px 寬，÷2.505 換算成 390 viewport 的 CSS px）。
重跑：`cd client && npm run build && npx serve -l 3191 build`，另開終端 `node e2e/pixelmatch.mobile-race.mjs http://localhost:3191/ ../docs/pixel-match`。
輸出 `docs/pixel-match/compare-mobile-390-race.png`（左目標、右實作）與 `measure-mobile-390-race.json`。

容差：字級 ≤2px、尺寸與間距 ≤4px。單位 CSS px。

| 區塊 | 項目 | 目標 | 實作 | 差 | 判定 |
|---|---|---|---|---|---|
| 狀態 chip | top | 8.8 | 8 | -0.8 | ✅ |
| 狀態 chip | 高 | 26.3 | 44 | +17.7 | 刻意偏離：44px 觸控目標 |
| 賽道卡 | left／寬 | 6／378.4 | 6／378 | 0／-0.4 | ✅ |
| 賽道卡 | top | 51.1 | 68 | +16.9 | chip 加高的連帶位移 |
| 賽道卡 | 高 | 146.9 | 144 | -2.9 | ✅ |
| 賽道格 | 寬／高／間距 | 47.5／40.3／3.6 | 48.3／40／4 | +0.8／-0.3／+0.4 | ✅ |
| 車隊卡 | top | 207.6 | 222 | +14.4 | chip 加高的連帶位移 |
| 車隊卡 | 寬／高／間距 | 184／94.6／9.6 | 185／97.8／8 | +1／+3.2／-1.6 | ✅ |
| 行動區 | top | 313 | 329.8 | +16.8 | chip 加高的連帶位移 |
| 行動區 | 高 | 280.6 | 337.9 | +57.3 | 刻意偏離：四列按鈕各維持 44px |
| 前進按鈕 | 寬／間距 | 176.4／7.6 | 175／8 | -1.4／+0.4 | ✅ |
| 前進按鈕 | 高 | 30.3 | 44 | +13.7 | 刻意偏離：44px 觸控目標 |
| 技能按鈕 | 高 | 39.1 | 45 | +5.9 | 刻意偏離：44px 觸控目標 |
| 換位按鈕 | 高 | 29.1 | 45 | +15.9 | 刻意偏離：44px 觸控目標，且保留車手名 |
| 比賽紀錄 | top | 603.2 | 677.7 | +74.5 | 上方 44px 觸控目標累積 |
| 比賽紀錄 | 高 | 31.5 | 44 | +12.5 | 刻意偏離：44px 觸控目標 |
| 字級 | 格號／車隊標題／車手名／行動標題／前進按鈕 | 13.6／16／12.8／19.2／16 | 13.6／16／12.8／19.2／16 | 0 | ✅ |
| 版面 | 橫向捲動 | 無 | 無 | — | ✅ |

其他刻意偏離：地形照實際隨機賽道（目標稿沒有下坡）；天氣用 emoji；行動說明維持 12px（目標約 10px）；終點格只寫「終點」不加格號；帶隊車手名加粗。

### 截圖

| 步驟 | 1440 | 390 |
|---|---|---|
| 選單 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\desktop-1440-01-menu.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\mobile-390-01-menu.png` |
| 教學 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\desktop-1440-02-tutorial.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\mobile-390-02-tutorial.png` |
| 選角 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\desktop-1440-04-draft-done.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\mobile-390-04-draft-done.png` |
| 開賽 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\desktop-1440-05-race-start.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\mobile-390-05-race-start.png` |
| 結果 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\desktop-1440-07-result.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\uiux\mobile-390-07-result.png` |
| 大廳結果 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\lobby-sso\09-race-result.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\lobby-sso\20-mobile-race.png` |

大廳 e2e 會在 `LOBBY_DIR`（預設 `C:/Users/user/workspace/game-lobby`）起 wrangler dev，結果取決於那個 checkout 的狀態；本輪用 game-lobby main（71aa9d3）的獨立 worktree 跑。

## 正式環境結果

2026-12-08，PR #5 合併為 main `b7cc8da`，部署 run 48013009936 成功。

| 檢查 | 結果 |
|---|---|
| `curl https://cycling.yanchen.app/version.txt` | 200，`b7cc8daf6e3d5a48d484fa78b596d45b6d207359`（等於 origin/main） |
| `curl https://cycling.yanchen.app/api/me`（不帶票證） | 401 `{"error":"缺少大廳票證"}` |
| `curl https://game.yanchen.app` | 200 |
| `curl https://cycling.yanchen.app/` | 200 |

`client/e2e/production.acceptance.mjs --entry=direct --account=login`，用一個既有大廳帳號：

| 視窗 | 登入後回到 | 回合 | 結果 | 場數 | 登出後 session |
|---|---|---|---|---|---|
| 1440 | https://cycling.yanchen.app/ | 9 | 對手獲勝 | 2 → 3 | 無使用者 |
| 390 | https://cycling.yanchen.app/ | 12 | 對手獲勝 | 3 → 4 | 無使用者 |

截圖中的 email、名稱欄位與大廳玩家名以灰色色塊遮蓋；JSON 只記錄名稱有顯示、與帳號一致，不記錄名稱與 email。

| 步驟 | 1440 | 390 |
|---|---|---|
| 未登入 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-01-game-signed-out.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-01-game-signed-out.png` |
| 大廳登入 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-02-lobby-login.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-02-lobby-login.png` |
| 已登入 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-03-signed-in.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-03-signed-in.png` |
| 選角完成 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-04-draft-done.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-04-draft-done.png` |
| 比賽中 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-06-race-in-progress.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-06-race-in-progress.png` |
| 結果 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-07-race-result.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-07-race-result.png` |
| 登出 | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-desktop-08-logged-out.png` | `C:\Users\user\orca\workspaces\cycling-tactics-game\crayfish\docs\screenshots\prod-polish\direct-mobile-08-logged-out.png` |

## VDD 影片

2026-12-08 在正式環境錄製。Playwright 錄真實畫面，1280×720，帳號、email 與玩家名以灰色色塊遮蓋。

| 影片 | 網址 | 長度 | 內容 |
|---|---|---|---|
| 驗收 | <https://cycling.yanchen.app/media/cycling-acceptance.mp4> | 61.0s | 大廳登入 → 卡片開風馳電掣 → 選賽道、蛇形選角 → 11 回合比到結果（對手獲勝），出賽 5 → 6 |
| 宣傳 | <https://cycling.yanchen.app/media/cycling-promo.mp4> | 49.4s | 標題卡 → 一場 11 回合真實比賽（你贏了！）→ 結尾卡 |

觀看頁：<https://html.yanchen.app/cycling-tactics-videos/>

風馳電掣是玩家對電腦，對手是服務端 AI，沒有第二位真人玩家，所以影片沒有雙人視角。

每支影片各錄兩次，逐格檢查後採用第二次。已知問題（未在剪輯中隱藏）：

- 1280×720 視窗下，行動面板的「換位」列落在可視範圍外，要捲動才看得到。
- 從大廳卡片直接進比賽時，遊戲頁沒有「風馳電掣」標題。
