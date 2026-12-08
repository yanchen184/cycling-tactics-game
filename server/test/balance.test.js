import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { match } from '../../scripts/selfplay-lib.mjs';

// 小樣本版的自對打指標；完整樣本與合格區間見 docs/acceptance.md（node scripts/selfplay.mjs --games=200）。
// 小樣本雜訊大，座位勝率的區間放寬到 50±15%。
describe('L4 自對打指標（小樣本）', () => {
  const mirror = match('greedy', 'greedy', { games: 40 });
  const skill = match('greedy', 'random', { games: 40 });

  it('強對弱：內建電腦對隨機行動勝率 > 70%', () => {
    assert.ok(skill.winRateA > 0.7, JSON.stringify(skill.winRateA));
  });

  it('座位公平：同強度對打先手勝率 50±15%', () => {
    assert.ok(Math.abs(mirror.seat0WinRate - 0.5) <= 0.15, JSON.stringify(mirror.seat0WinRate));
  });

  it('比賽長度：沒有打到回合上限，中位數 8–12 回合', () => {
    assert.equal(mirror.roundCapRate, 0);
    assert.ok(mirror.rounds.p50 >= 8 && mirror.rounds.p50 <= 12, JSON.stringify(mirror.rounds));
  });

  it('決策多樣性：行動熵 ≥ 2.5 bits，單一行動佔比 ≤ 45%', () => {
    assert.ok(mirror.actionEntropyBits >= 2.5, JSON.stringify(mirror.actionEntropyBits));
    const top = Math.max(...Object.values(mirror.actionShare));
    assert.ok(top <= 0.45, JSON.stringify(mirror.actionShare));
  });
});
