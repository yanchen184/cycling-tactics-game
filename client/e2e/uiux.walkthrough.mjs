/**
 * UIUX 走查：本機模式從選單打完一場，1440 與 390 各截一輪，量每個可點元素的尺寸。
 * 用法：先 `npm run build`，在 client/build 起靜態伺服器（例：`npx serve -l 3178 build`），再
 *   node e2e/uiux.walkthrough.mjs http://localhost:3178/ ../docs/screenshots/uiux
 * 輸出：每步截圖 <寬>-<步驟>.png 與 report.json（各步驟小於 44px 的可點元素、水平溢出）。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base = 'http://localhost:3178/', outDir = '../docs/screenshots/uiux'] = process.argv.slice(2);
const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'mobile-390', width: 390, height: 844 },
];
const MIN_TAP = 44;
const MAX_ACTIONS = 120;

mkdirSync(outDir, { recursive: true });

async function audit(page) {
  return page.evaluate((min) => {
    const clickable = [...document.querySelectorAll('button, a[href], input, label, [role=button]')];
    const small = clickable
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: (el.innerText || el.value || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height), tag: el.tagName };
      })
      .filter((box) => box.tag !== 'INPUT' && (box.w < min || box.h < min));
    const overflowX = document.documentElement.scrollWidth > window.innerWidth;
    return { small, overflowX, scrollWidth: document.documentElement.scrollWidth };
  }, MIN_TAP);
}

async function step(page, vp, name, report) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${vp.name}-${name}.png`, fullPage: false });
  report[vp.name].push({ step: name, ...(await audit(page)) });
}

/** 能走就走最多格，不能就休息；等對手回合結束。 */
async function playOut(page) {
  for (let i = 0; i < MAX_ACTIONS; i += 1) {
    if (await page.getByTestId('race-result').count()) return i;
    const rest = page.getByTestId('action-rest');
    if (!(await rest.count()) || !(await rest.isEnabled())) {
      await page.waitForTimeout(200);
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
    await page.waitForTimeout(150);
  }
  throw new Error('比賽沒有在上限內結束');
}

const report = {};
const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    report[vp.name] = [];
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto(base);
    await step(page, vp, '01-menu', report);
    await page.getByText('遊戲教學').click();
    await step(page, vp, '02-tutorial', report);
    await page.getByTestId('tutorial-back').click();
    await page.getByText('開始新遊戲').click();
    await step(page, vp, '03-draft', report);
    for (let pick = 0; pick < 3; pick += 1) {
      await page.getByTestId('draft-status').filter({ hasText: '您的選擇' }).waitFor();
      await page.locator('.character-card:not([disabled])').first().click();
    }
    await page.getByTestId('draft-confirm').waitFor();
    await step(page, vp, '04-draft-done', report);
    await page.getByTestId('draft-confirm').click();
    await page.getByTestId('game-board').waitFor();
    await step(page, vp, '05-race-start', report);
    await page.getByTestId('action-move-2').click();
    await page.waitForTimeout(100);
    await step(page, vp, '06-opponent-turn', report);
    const actions = await playOut(page);
    await step(page, vp, '07-result', report);
    report[vp.name].push({ step: 'actions-to-finish', actions, result: await page.getByTestId('race-result').innerText() });
    await page.getByTestId('play-again').click();
    await step(page, vp, '08-play-again', report);
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
