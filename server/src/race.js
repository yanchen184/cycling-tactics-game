/**
 * 大廳帳號的一場比賽：選角、賽道、天氣與電腦行動都由服務端決定，玩家只送選角與行動。
 * 規則直接用前端同一份 client/src/game/rules.js，本機模式與大廳模式一致。
 */
import { AI, HUMAN, RuleError, TRACK_TYPES, applyAction, createRace, runAiTurns, runDraft } from '../../client/src/game/rules.js';

export const RACE_LOG_LIMIT = 40;
export const EMPTY_STATS = Object.freeze({ races: 0, finished: 0, wins: 0, bestTurns: null });

export class RaceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'RaceError';
    this.status = status;
  }
}

const has = (object, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key);

function rulesCall(fn) {
  try {
    return fn();
  } catch (error) {
    if (error instanceof RuleError) throw new RaceError(400, error.message);
    throw error;
  }
}

/** 檢查開賽設定，只回傳白名單內的欄位；其他欄位（例如名稱）一律忽略。 */
export function parseRaceSetup(body) {
  const { picks, trackType } = body ?? {};
  if (!has(TRACK_TYPES, trackType)) throw new RaceError(400, '賽道類型不存在');
  if (!Array.isArray(picks)) throw new RaceError(400, '請選擇 3 名車手');
  rulesCall(() => runDraft(picks));
  return { picks: [...picks], trackType };
}

/** 只保留行動需要的欄位。 */
export function parseAction(action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) throw new RaceError(400, '不認得這個行動');
  switch (action.type) {
    case 'move': return { type: 'move', spaces: action.spaces };
    case 'rest': return { type: 'rest' };
    case 'swap': return { type: 'swap', a: action.a, b: action.b };
    case 'ability': return { type: 'ability', riderId: action.riderId };
    default: throw new RaceError(400, '不認得這個行動');
  }
}

const trimLog = (race) => ({ ...race, log: race.log.slice(-RACE_LOG_LIMIT) });

export function newRace({ id, now, setup, seed }) {
  const race = rulesCall(() => createRace({ ...setup, seed }));
  return trimLog({ ...race, id, startedAt: now });
}

/** 套用玩家行動，接著讓電腦走完它的回合；比賽結束時更新戰績。 */
export function applyRaceAction(race, stats, action) {
  const parsed = parseAction(action);
  let next = rulesCall(() => applyAction(race, HUMAN, parsed));
  if (next.turn === AI) next = runAiTurns(next);
  next = trimLog(next);
  if (next.status !== 'finished') return { race: next, stats };
  const won = next.winner === HUMAN;
  return {
    race: next,
    stats: {
      ...stats,
      finished: stats.finished + 1,
      wins: stats.wins + (won ? 1 : 0),
      bestTurns: won && (stats.bestTurns === null || next.round < stats.bestTurns) ? next.round : stats.bestTurns,
    },
  };
}
