/**
 * pixel-match：手機 390 比賽開局畫面 vs 目標稿 docs/pixel-match/targets/mobile-390-race.png。
 * 用法：先 `npm run build`，在 client/build 起靜態伺服器（例：`npx serve -l 3191 build`），再
 *   node e2e/pixelmatch.mobile-race.mjs http://localhost:3191/ ../docs/pixel-match
 * 輸出：<outDir>/actual-mobile-390-race.png、compare-mobile-390-race.png（左目標、右實作）、
 *       measure-mobile-390-race.json（各區塊 CSS px 與目標差值）。
 * 目標數值 = 目標稿像素 ÷ 2.505（目標稿寬 977px 對應 viewport 390px）。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base = 'http://localhost:3178/', outDir = '../docs/pixel-match'] = process.argv.slice(2);
const TARGET_FILE = `${outDir}/targets/mobile-390-race.png`;

const TARGET = {
  chipRow: { top: 8.8, height: 26.3 },
  trackCard: { left: 6.0, top: 51.1, width: 378.4, height: 146.9 },
  trackSquare: { width: 47.5, height: 40.3, gap: 3.6 },
  teamCard: { top: 207.6, width: 184.0, height: 94.6, gap: 9.6 },
  actionPanel: { top: 313.0, height: 280.6 },
  moveButton: { width: 176.4, height: 30.3, gap: 7.6 },
  skillButton: { height: 39.1 },
  swapButton: { height: 29.1 },
  gameLog: { top: 603.2, height: 31.5 },
  font: { squareNumber: 13.6, teamTitle: 16.0, cyclistName: 12.8, actionTitle: 19.2, moveButton: 16.0 },
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}#local`);
  await page.getByText('開始新遊戲').click();
  for (let pick = 0; pick < 3; pick += 1) {
    await page.getByTestId('draft-status').filter({ hasText: '您的選擇' }).waitFor();
    await page.locator('.character-card:not([disabled])').first().click();
  }
  await page.getByTestId('draft-confirm').click();
  await page.getByTestId('game-board').waitFor();
  await page.waitForTimeout(300);
  mkdirSync(outDir, { recursive: true });
  const actualPath = `${outDir}/actual-mobile-390-race.png`;
  await page.screenshot({ path: actualPath, fullPage: false });

  const actual = await page.evaluate(() => {
    const box = (sel, i = 0) => {
      const el = document.querySelectorAll(sel)[i];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, bottom: r.bottom, right: r.right };
    };
    const font = (sel) => {
      const el = document.querySelector(sel);
      return el ? parseFloat(getComputedStyle(el).fontSize) : null;
    };
    const chips = [...document.querySelectorAll('.header-chip')].map((el) => el.getBoundingClientRect());
    const sq0 = box('.track-square', 0);
    const sq1 = box('.track-square', 1);
    const team0 = box('.player-formation', 0);
    const team1 = box('.player-formation', 1);
    const mv0 = box('[data-testid=action-move-1]');
    const mv1 = box('[data-testid=action-move-2]');
    return {
      chipRow: { top: Math.min(...chips.map((c) => c.top)), height: Math.max(...chips.map((c) => c.height)) },
      trackCard: box('.track-display'),
      trackSquare: { width: sq0.width, height: sq0.height, gap: sq1.left - sq0.right },
      teamCard: { top: team0.top, width: team0.width, height: team0.height, gap: team1.left - team0.right },
      actionPanel: box('.action-panel'),
      moveButton: { width: mv0.width, height: mv0.height, gap: mv1.left - mv0.right },
      skillButton: box('.action-buttons.triple .action-button', 0),
      swapButton: box('.action-buttons.triple .action-button', 3),
      gameLog: box('.game-log'),
      font: {
        squareNumber: font('.square-number'),
        teamTitle: font('.player-formation h3'),
        cyclistName: font('.cyclist-name'),
        actionTitle: font('.action-panel h3'),
        moveButton: font('[data-testid=action-move-1]'),
      },
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

  const rows = [];
  for (const [block, fields] of Object.entries(TARGET)) {
    for (const [field, target] of Object.entries(fields)) {
      const value = actual[block]?.[field];
      rows.push({ block, field, target, actual: value == null ? null : Math.round(value * 10) / 10, diff: value == null ? null : Math.round((value - target) * 10) / 10 });
    }
  }
  writeFileSync(`${outDir}/measure-mobile-390-race.json`, `${JSON.stringify({ rows, overflowX: actual.overflowX }, null, 2)}\n`);
  console.table(rows);
  console.log('overflowX', actual.overflowX);

  const b64 = (p) => readFileSync(p).toString('base64');
  const compare = await browser.newPage({ viewport: { width: 800, height: 844 } });
  await compare.setContent(`<body style="margin:0;display:flex;gap:20px;background:#333">
    <img src="data:image/png;base64,${b64(TARGET_FILE)}" style="width:390px;height:auto;display:block">
    <img src="data:image/png;base64,${b64(actualPath)}" style="width:390px;height:844px;display:block">
  </body>`);
  await compare.screenshot({ path: `${outDir}/compare-mobile-390-race.png` });
} finally {
  await browser.close();
}
