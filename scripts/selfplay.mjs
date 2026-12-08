/**
 * 無頭自對打：量化可玩性代理指標，輸出 JSON。
 * 用法：node scripts/selfplay.mjs [--games=400] [--out=path.json] [--only=mirrorGreedy,greedyVsRandom] [--staminaDelta=0]
 * --staminaDelta 是調參實驗用：每名車手起始體力加減，只影響這次自對打。
 */
import { writeFileSync } from 'node:fs';
import { MATCHUPS, match } from './selfplay-lib.mjs';

const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const games = Number(arg('games', 400));
const staminaDelta = Number(arg('staminaDelta', 0));
const out = arg('out', null);
const only = arg('only', null);

const report = { games, staminaDelta };
for (const [name, [a, b]] of Object.entries(MATCHUPS)) {
  if (!only || only.split(',').includes(name)) report[name] = match(a, b, { games, staminaDelta });
}
const text = JSON.stringify(report, null, 2);
if (out) writeFileSync(out, `${text}
`);
process.stdout.write(`${text}
`);
