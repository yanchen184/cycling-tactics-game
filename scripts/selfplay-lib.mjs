/**
 * 無頭自對打的核心：選角、開局、對打與指標統計。CLI 在 scripts/selfplay.mjs，平衡測試在 server/test/balance.test.js。
 */
import { AI, DRAFT_ORDER, HUMAN, MAX_ROUNDS, TRACK_LENGTH, aiDraftPick, TRACK_TYPES, applyAction, createRace } from '../client/src/game/rules.js';
import { CHARACTERS } from '../client/src/game/characters.js';
import { createRandom } from '../client/src/game/track.js';
import { createBot } from '../client/src/game/bots.js';

/** 照 1-2-2-1 順序逐步選角：玩家側從剩下的車手隨機挑，電腦側照偏好挑。 */
export function randomPicks(random) {
  const taken = [];
  const picks = [];
  for (const team of DRAFT_ORDER) {
    if (team === HUMAN) {
      const left = CHARACTERS.map((c) => c.id).filter((id) => !taken.includes(id));
      const pick = left[Math.floor(random() * left.length)];
      picks.push(pick);
      taken.push(pick);
    } else {
      taken.push(aiDraftPick(taken));
    }
  }
  return picks;
}

/** 依種子建一局；swapTeams 時兩隊車手對調，用來把「先手」和「陣容」分開量。 */
export function setup(index, swapTeams, staminaDelta = 0) {
  const random = createRandom(1000 + index);
  const types = Object.keys(TRACK_TYPES);
  const created = createRace({ picks: randomPicks(random), trackType: types[index % types.length], seed: 5000 + index });
  const shift = (team) => ({ ...team, riders: team.riders.map((r) => ({ ...r, stamina: r.stamina + staminaDelta, max: r.max + staminaDelta })) });
  const race = staminaDelta ? { ...created, teams: created.teams.map(shift) } : created;
  if (!swapTeams) return race;
  const [a, b] = race.teams;
  return { ...race, teams: [{ ...a, riders: b.riders }, { ...b, riders: a.riders }] };
}

export function play(race, bots) {
  let state = race;
  const actions = [[], []];
  let steps = 0;
  while (state.status === 'playing') {
    const team = state.turn;
    const action = bots[team](state);
    actions[team].push(action.type === 'ability' ? `ability:${action.riderId}` : action.type === 'move' ? `move:${action.spaces}` : action.type);
    state = applyAction(state, team, action);
    steps += 1;
    if (steps > 1000) throw new Error('game did not end');
  }
  return { state, actions };
}

function entropy(counts) {
  const total = Object.values(counts).reduce((s, v) => s + v, 0);
  return Object.values(counts).reduce((h, v) => (v ? h - (v / total) * Math.log2(v / total) : h), 0);
}

/** kindA 對 kindB 打 games×2 局（每個種子兩隊陣容對調各一局，A 的座位輪流換）。 */
export function match(kindA, kindB, { games = 400, staminaDelta = 0 } = {}) {
  const result = { games: 0, winsA: 0, winsB: 0, draws: 0, seat0Wins: 0, rounds: [], roundCap: 0, actionCounts: {}, finishMargins: [], rider: {} };
  for (let i = 0; i < games; i += 1) {
    for (const swapTeams of [false, true]) {
      // A 坐哪一側輪流換，消除先手對強弱比較的影響。
      const aSeat = (i + (swapTeams ? 1 : 0)) % 2;
      const rng = createRandom(77 + i * 2 + (swapTeams ? 1 : 0));
      const bots = [];
      bots[aSeat] = createBot(kindA, rng);
      bots[1 - aSeat] = createBot(kindB, rng);
      const { state, actions } = play(setup(i, swapTeams, staminaDelta), bots);
      result.games += 1;
      result.rounds.push(state.round);
      if (state.round >= MAX_ROUNDS && state.teams.every((t) => t.position < TRACK_LENGTH)) result.roundCap += 1;
      if (state.winner === null) result.draws += 1;
      else if (state.winner === aSeat) result.winsA += 1;
      else result.winsB += 1;
      if (state.winner === HUMAN) result.seat0Wins += 1;
      state.teams.forEach((team, side) => team.riders.forEach(({ id }) => {
        const entry = result.rider[id] ?? { games: 0, wins: 0 };
        entry.games += 1;
        if (state.winner === side) entry.wins += 1;
        result.rider[id] = entry;
      }));
      result.finishMargins.push(Math.abs(state.teams[HUMAN].position - state.teams[AI].position));
      for (const list of actions) for (const a of list) result.actionCounts[a] = (result.actionCounts[a] ?? 0) + 1;
    }
  }
  const sorted = [...result.rounds].sort((x, y) => x - y);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return {
    matchup: `${kindA} vs ${kindB}`,
    games: result.games,
    winRateA: +(result.winsA / result.games).toFixed(3),
    drawRate: +(result.draws / result.games).toFixed(3),
    seat0WinRate: +(result.seat0Wins / (result.games - result.draws || 1)).toFixed(3),
    roundCapRate: +(result.roundCap / result.games).toFixed(3),
    rounds: { p10: pct(0.1), p50: pct(0.5), p90: pct(0.9), min: sorted[0], max: sorted.at(-1) },
    meanMargin: +(result.finishMargins.reduce((s, v) => s + v, 0) / result.games).toFixed(2),
    riderWinRate: Object.fromEntries(Object.entries(result.rider).map(([id, e]) => [id, +(e.wins / e.games).toFixed(3)])),
    actionEntropyBits: +entropy(result.actionCounts).toFixed(2),
    actionShare: Object.fromEntries(Object.entries(result.actionCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / Object.values(result.actionCounts).reduce((s, x) => s + x, 0)).toFixed(3)])),
  };
}

export const MATCHUPS = Object.freeze({
  mirrorGreedy: ['greedy', 'greedy'],
  mirrorLookahead: ['lookahead', 'lookahead'],
  greedyVsRandom: ['greedy', 'random'],
  lookaheadVsGreedy: ['lookahead', 'greedy'],
});
