/**
 * pixel-match：桌機 1440 比賽開局、手機 390 結算畫面 vs docs/pixel-match/targets/ 的目標稿。
 * 用法：先 `REACT_APP_CYCLING_TACTICS_API=https://cycling.yanchen.app npm run build`（與部署相同，畫面才有模式分頁），在 client/build 起靜態伺服器（例：`npx serve -l 3191 build`），再
 *   node e2e/pixelmatch.screens.mjs http://localhost:3191/ ../docs/pixel-match
 * 每個畫面輸出 actual-<name>.png、compare-<name>.png（左目標、右實作）、measure-<name>.json。
 * 目標數值 = 目標稿像素 ÷ scale（desktop-1440-race 為 1；mobile-390-result 為 2.505，稿寬 977px）。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base = 'http://localhost:3191/', outDir = '../docs/pixel-match'] = process.argv.slice(2);

const SCREENS = [
  {
    name: 'desktop-1440-race',
    viewport: { width: 1440, height: 900 },
    displayWidth: 720,
    finish: false,
    target: {
      board: { left: 244.5, width: 952 },
      header: { top: 93, height: 43 },
      trackCard: { top: 148, height: 134 },
      trackSquare: { width: 67, height: 56, gap: 5 },
      teamCard: { top: 295, width: 467, height: 125, gap: 18 },
      actionPanel: { top: 436, height: 322 },
      moveButton: { width: 225, height: 41, gap: 7 },
      skillButton: { height: 68 },
      swapButton: { height: 47 },
      gameLog: { top: 774, height: 42 },
    },
  },
  {
    name: 'mobile-390-result',
    viewport: { width: 390, height: 844 },
    displayWidth: 390,
    finish: true,
    target: {
      resultCard: { top: 356.1, height: 219.1 },
      // 稿上字墨高 25.5px，中文字墨約 0.85em
      resultTitle: { fontSize: 30 },
      resultStat: { top: 416, width: 110.6, height: 54.7, gap: 6.4 },
      playAgain: { width: 344.9, height: 36 },
      gameLog: { top: 588.4, height: 37.9 },
    },
  },
];

async function startLocalRace(page) {
  await page.goto(`${base}#local`);
  await page.getByText('開始新遊戲').click();
  for (let pick = 0; pick < 3; pick += 1) {
    await page.getByTestId('draft-status').filter({ hasText: '您的選擇' }).waitFor();
    await page.locator('.character-card:not([disabled])').first().click();
  }
  await page.getByTestId('draft-confirm').click();
  await page.getByTestId('game-board').waitFor();
}

async function playToResult(page) {
  for (let i = 0; i < 2000 && !(await page.getByTestId('race-result').count()); i += 1) {
    const rest = page.getByTestId('action-rest');
    if (!(await rest.count()) || !(await rest.isEnabled())) {
      await page.waitForTimeout(150);
      continue;
    }
    let moved = false;
    for (const n of [3, 2, 1]) {
      const button = page.getByTestId(`action-move-${n}`);
      if (await button.isEnabled()) {
        await button.click();
        moved = true;
        break;
      }
    }
    if (!moved) await rest.click();
    await page.waitForTimeout(100);
  }
  await page.getByTestId('race-result').waitFor();
}

function measure() {
  const box = (sel, i = 0) => {
    const el = document.querySelectorAll(sel)[i];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
  };
  const pair = (sel) => {
    const a = box(sel, 0);
    const b = box(sel, 1);
    return a && { ...a, gap: b ? b.left - a.right : null };
  };
  const board = box('.game-board');
  const pad = board ? parseFloat(getComputedStyle(document.querySelector('.game-board')).paddingLeft) : 0;
  const title = document.querySelector('.result-title');
  return {
    board: board && { left: board.left + pad, width: board.width - pad * 2 },
    header: box('.game-header'),
    trackCard: box('.track-display'),
    trackSquare: pair('.track-square'),
    teamCard: pair('.player-formation'),
    actionPanel: box('.action-panel'),
    moveButton: { ...box('[data-testid=action-move-1]'), gap: box('[data-testid=action-move-2]') && box('[data-testid=action-move-2]').left - box('[data-testid=action-move-1]').right },
    skillButton: box('.action-buttons.triple .action-button', 0),
    swapButton: box('.action-buttons.triple .action-button', 3),
    gameLog: box('.game-log'),
    resultCard: box('.race-result'),
    resultTitle: { fontSize: title ? parseFloat(getComputedStyle(title).fontSize) : null },
    resultStat: pair('.result-stat'),
    playAgain: box('[data-testid=play-again]'),
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  };
}

const round = (v) => (v == null ? null : Math.round(v * 10) / 10);

const browser = await chromium.launch();
try {
  mkdirSync(outDir, { recursive: true });
  const summary = {};
  for (const screen of SCREENS) {
    const page = await browser.newPage({ viewport: screen.viewport });
    await startLocalRace(page);
    if (screen.finish) await playToResult(page);
    await page.waitForTimeout(300);
    const actualPath = `${outDir}/actual-${screen.name}.png`;
    await page.screenshot({ path: actualPath, fullPage: false });
    const actual = await page.evaluate(measure);
    const rows = [];
    for (const [block, fields] of Object.entries(screen.target)) {
      for (const [field, target] of Object.entries(fields)) {
        const value = actual[block]?.[field];
        rows.push({ block, field, target, actual: round(value), diff: value == null ? null : round(value - target) });
      }
    }
    writeFileSync(`${outDir}/measure-${screen.name}.json`, `${JSON.stringify({ rows, overflowX: actual.overflowX }, null, 2)}\n`);
    summary[screen.name] = rows.map((r) => `${r.block}.${r.field} ${r.target}→${r.actual} (${r.diff})`);

    const b64 = (p) => readFileSync(p).toString('base64');
    const w = screen.displayWidth;
    const h = Math.round((screen.viewport.height * w) / screen.viewport.width);
    const compare = await browser.newPage({ viewport: { width: w * 2 + 20, height: h } });
    await compare.setContent(`<body style="margin:0;display:flex;gap:20px;background:#333;align-items:flex-start">
      <img src="data:image/png;base64,${b64(`${outDir}/targets/${screen.name}.png`)}" style="width:${w}px;height:auto;display:block">
      <img src="data:image/png;base64,${b64(actualPath)}" style="width:${w}px;height:${h}px;display:block">
    </body>`);
    await compare.screenshot({ path: `${outDir}/compare-${screen.name}.png` });
    await page.close();
    await compare.close();
  }
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
