/**
 * 自對打用的電腦玩家。三種強度共用同一個規則引擎（rules.js），不另寫一份規則。
 * - random：在合法行動裡隨機挑（含換位）。
 * - greedy：遊戲內建電腦 chooseAiAction（只看自己這一回合）。
 * - lookahead：每個「換位（可不換）＋行動」組合往下看對手一步，取最差情況最好的。
 */
import { applyAction, chooseAiAction, legalActions, turnsToFinish } from './rules.js';

const staminaOf = (team) => team.riders.reduce((sum, rider) => sum + rider.stamina, 0);

/** 局面分數（從 team 的角度）：終局 ±10000；否則比預估到終點的回合數，再比剩餘體力與剩餘技能。 */
export function evaluate(race, team) {
  if (race.status === 'finished') {
    if (race.winner === null) return 0;
    return race.winner === team ? 10000 : -10000;
  }
  const me = race.teams[team];
  const opp = race.teams[1 - team];
  const abilitiesLeft = (t) => t.riders.length - t.abilitiesUsed.length;
  return (turnsToFinish(race, 1 - team) - turnsToFinish(race, team)) * 10
    + (staminaOf(me) - staminaOf(opp)) * 0.05
    + (abilitiesLeft(me) - abilitiesLeft(opp)) * 0.5;
}

/** 一個回合內可走的完整選擇：不換位直接行動，或先換一次位再行動。 */
export function turnOptions(race) {
  const options = [];
  const first = legalActions(race);
  for (const action of first) {
    if (action.type !== 'swap') {
      options.push({ steps: [action], result: applyAction(race, race.turn, action) });
      continue;
    }
    const swapped = applyAction(race, race.turn, action);
    for (const follow of legalActions(swapped)) {
      if (follow.type === 'swap') continue;
      options.push({ steps: [action, follow], result: applyAction(swapped, race.turn, follow) });
    }
  }
  return options;
}

function lookaheadPlan(race) {
  const team = race.turn;
  let best = null;
  for (const option of turnOptions(race)) {
    let score;
    if (option.result.status !== 'playing') {
      score = evaluate(option.result, team);
    } else {
      score = Infinity;
      for (const reply of turnOptions(option.result)) {
        score = Math.min(score, evaluate(reply.result, team));
      }
    }
    if (!best || score > best.score) best = { score, steps: option.steps };
  }
  return best.steps;
}

export function createBot(kind, random = Math.random) {
  if (kind === 'random') {
    return (race) => {
      const actions = legalActions(race);
      return actions[Math.floor(random() * actions.length)];
    };
  }
  if (kind === 'greedy') return (race) => chooseAiAction(race);
  if (kind === 'lookahead') {
    let plan = [];
    return (race) => {
      if (plan.length === 0) plan = lookaheadPlan(race);
      return plan.shift();
    };
  }
  throw new Error(`unknown bot ${kind}`);
}

export const BOT_KINDS = Object.freeze(['random', 'greedy', 'lookahead']);
