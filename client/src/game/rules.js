/**
 * 比賽規則。純函式、不改動傳入的狀態；本機模式與大廳服務端共用同一份。
 * README 只寫了概念，本檔的數值與流程是本版補上的推定規則，完整說明見 docs/game-rules.md。
 */
import { CHARACTERS, characterById } from './characters.js';
import { TERRAINS, TRACK_LENGTH, TRACK_TYPES, WEATHERS, createRandom, generateTrack, pickWeather } from './track.js';

export const HUMAN = 0;
export const AI = 1;
export const MAX_ROUNDS = 40;
export const TEAM_SIZE = 3;
export const MAX_MOVE = 3;
export const REST_GAIN = 3;
export const DRAFT_ORDER = Object.freeze([HUMAN, AI, AI, HUMAN, HUMAN, AI]);
export const FORMATION = Object.freeze(['領先', '中間', '後衛']);
const AI_PREFERENCE = Object.freeze([4, 6, 2, 1, 3, 7, 8, 9, 5, 10]);
const TEAM_NAMES = Object.freeze(['您的車隊', '對手車隊']);

export class RuleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RuleError';
  }
}

const clone = (value) => JSON.parse(JSON.stringify(value));

/** 依 1-2-2-1 順序選角：玩家的三個選擇依序填入玩家的回合，電腦照偏好清單挑還沒被選走的車手。 */
export function runDraft(humanPicks) {
  if (!Array.isArray(humanPicks) || humanPicks.length !== TEAM_SIZE) {
    throw new RuleError(`請選擇 ${TEAM_SIZE} 名車手`);
  }
  const teams = [[], []];
  const taken = new Set();
  let humanIndex = 0;
  for (const team of DRAFT_ORDER) {
    let pick;
    if (team === HUMAN) {
      pick = humanPicks[humanIndex];
      humanIndex += 1;
      if (!Number.isInteger(pick) || !characterById(pick)) throw new RuleError('選了不存在的車手');
      if (taken.has(pick)) throw new RuleError('這名車手已經被選走了');
    } else {
      pick = AI_PREFERENCE.find((id) => !taken.has(id));
    }
    taken.add(pick);
    teams[team].push(pick);
  }
  return teams;
}

/** 輪到電腦選角時它會選誰；選角畫面用來顯示電腦的選擇。 */
export function aiDraftPick(takenIds) {
  return AI_PREFERENCE.find((id) => !takenIds.includes(id)) ?? null;
}

function makeTeam(name, ids) {
  return {
    name,
    position: 0,
    swapUsed: false,
    abilitiesUsed: [],
    riders: ids.map((id) => {
      const { stamina } = characterById(id);
      return { id, stamina, max: stamina };
    }),
  };
}

export function createRace({ picks, trackType = 'random', seed }) {
  if (!TRACK_TYPES[trackType]) throw new RuleError('沒有這種賽道');
  if (!Number.isInteger(seed)) throw new RuleError('缺少賽道種子');
  const [humanIds, aiIds] = runDraft(picks);
  const random = createRandom(seed);
  const track = generateTrack(trackType, random);
  const weather = pickWeather(random);
  return {
    seed,
    trackType,
    track,
    weather,
    round: 1,
    turn: HUMAN,
    status: 'playing',
    winner: null,
    teams: [makeTeam(TEAM_NAMES[HUMAN], humanIds), makeTeam(TEAM_NAMES[AI], aiIds)],
    log: [`比賽開始：${TRACK_TYPES[trackType].name}，天氣${WEATHERS[weather].name}`],
  };
}

/** 車隊從目前位置前進 spaces 格時會進入的地形；超過終點的格子不計。 */
export function terrainsAhead(race, team, spaces) {
  const { position } = race.teams[team];
  return race.track.slice(position, Math.min(position + spaces, TRACK_LENGTH));
}

/**
 * 每名車手的體力消耗（依隊形順序）。
 * 領騎付每格地形的全額（扣掉自己的地形減免，加上天氣）；跟騎者躲在風後，只付全額總和的一半（無條件捨去）。
 */
export function moveCost(race, team, spaces, ability = null) {
  const leader = characterById(race.teams[team].riders[0].id);
  const free = new Set(ability?.freeTerrains ?? []);
  let leaderCost = 0;
  let followerTotal = 0;
  for (const terrain of terrainsAhead(race, team, spaces)) {
    if (free.has(terrain)) continue;
    const rain = race.weather === 'rain' && (terrain === 'turn' || terrain === 'cobble') ? 1 : 0;
    const wind = race.weather === 'headwind' && terrain !== 'downhill' && !leader.windproof ? 1 : 0;
    const base = TERRAINS[terrain].cost + rain;
    leaderCost += Math.max(0, base + wind - (leader.leadBonus[terrain] ?? 0));
    followerTotal += base;
  }
  if (ability?.noCost) return race.teams[team].riders.map(() => 0);
  const followerCost = Math.floor(followerTotal / 2);
  return race.teams[team].riders.map((_, index) => {
    if (index > 0) return followerCost;
    return ability?.leaderFree ? 0 : leaderCost;
  });
}

const canPay = (riders, costs) => riders.every((rider, index) => rider.stamina >= costs[index]);

function abilityOf(race, team, riderId) {
  const current = race.teams[team];
  if (!current.riders.some((rider) => rider.id === riderId)) throw new RuleError('這名車手不在你的車隊');
  if (current.abilitiesUsed.includes(riderId)) throw new RuleError('這個技能本場已經用過了');
  return characterById(riderId).ability;
}

/** 目前輪到的車隊可以做的行動，給畫面停用按鈕與電腦挑選用。 */
export function legalActions(race) {
  if (race.status !== 'playing') return [];
  const team = race.turn;
  const current = race.teams[team];
  const actions = [];
  for (let spaces = 1; spaces <= MAX_MOVE; spaces += 1) {
    if (canPay(current.riders, moveCost(race, team, spaces))) actions.push({ type: 'move', spaces });
  }
  actions.push({ type: 'rest' });
  for (const rider of current.riders) {
    if (current.abilitiesUsed.includes(rider.id)) continue;
    const { ability } = characterById(rider.id);
    if (ability.spaces && !canPay(current.riders, moveCost(race, team, ability.spaces, ability))) continue;
    actions.push({ type: 'ability', riderId: rider.id });
  }
  if (!current.swapUsed) {
    for (let a = 0; a < TEAM_SIZE; a += 1) {
      for (let b = a + 1; b < TEAM_SIZE; b += 1) {
        actions.push({ type: 'swap', a: current.riders[a].id, b: current.riders[b].id });
      }
    }
  }
  return actions;
}

function advance(next, team, spaces, costs) {
  const current = next.teams[team];
  current.riders.forEach((rider, index) => {
    rider.stamina -= costs[index];
  });
  current.position = Math.min(TRACK_LENGTH, current.position + spaces);
  const spent = costs.reduce((sum, cost) => sum + cost, 0);
  return `前進 ${spaces} 格，共消耗 ${spent} 點體力`;
}

function recover(rider, amount) {
  const gained = Math.min(amount, rider.max - rider.stamina);
  rider.stamina += gained;
  return gained;
}

function applyMove(next, team, spaces) {
  if (!Number.isInteger(spaces) || spaces < 1 || spaces > MAX_MOVE) throw new RuleError(`踩踏只能前進 1 到 ${MAX_MOVE} 格`);
  const costs = moveCost(next, team, spaces);
  if (!canPay(next.teams[team].riders, costs)) throw new RuleError('體力不足，無法前進這麼多格');
  return `踩踏：${advance(next, team, spaces, costs)}`;
}

function applyRest(next, team) {
  const gained = next.teams[team].riders.reduce((sum, rider) => sum + recover(rider, REST_GAIN), 0);
  return `休息：全隊恢復 ${gained} 點體力`;
}

function applySwap(next, team, a, b) {
  const current = next.teams[team];
  if (current.swapUsed) throw new RuleError('這回合已經換過位了');
  const indexA = current.riders.findIndex((rider) => rider.id === a);
  const indexB = current.riders.findIndex((rider) => rider.id === b);
  if (indexA < 0 || indexB < 0 || indexA === indexB) throw new RuleError('換位要選兩名不同的隊友');
  [current.riders[indexA], current.riders[indexB]] = [current.riders[indexB], current.riders[indexA]];
  current.swapUsed = true;
  return `換位：${characterById(a).name}到${FORMATION[indexB]}，${characterById(b).name}到${FORMATION[indexA]}`;
}

function applyAbility(next, team, riderId) {
  const ability = abilityOf(next, team, riderId);
  const current = next.teams[team];
  const parts = [];
  if (ability.spaces) {
    const costs = moveCost(next, team, ability.spaces, ability);
    if (!canPay(current.riders, costs)) throw new RuleError('體力不足，無法使用這個技能');
    parts.push(advance(next, team, ability.spaces, costs));
  }
  if (ability.recoverTeam) {
    const gained = current.riders.reduce((sum, rider) => sum + recover(rider, ability.recoverTeam), 0);
    parts.push(`全隊恢復 ${gained} 點體力`);
  }
  if (ability.recoverLowest) {
    const lowest = current.riders.reduce((low, rider) => (rider.stamina < low.stamina ? rider : low));
    parts.push(`${characterById(lowest.id).name}恢復 ${recover(lowest, ability.recoverLowest)} 點體力`);
  }
  if (ability.drainOpponentLeader) {
    const target = next.teams[1 - team].riders[0];
    const lost = Math.min(target.stamina, ability.drainOpponentLeader);
    target.stamina -= lost;
    parts.push(`${characterById(target.id).name}失去 ${lost} 點體力`);
  }
  current.abilitiesUsed.push(riderId);
  return `${characterById(riderId).name}使用「${ability.name}」：${parts.join('，')}`;
}

const totalStamina = (team) => team.riders.reduce((sum, rider) => sum + rider.stamina, 0);

/**
 * 每回合玩家先走、電腦後走，比賽只在回合結束（電腦走完）時判定，雙方步數相同：
 * 只有一隊過終點 → 該隊勝；兩隊同回合過終點 → 剩餘體力多者勝，再同則平手。
 * 第 40 回合結束仍無人過終點 → 位置領先者勝，同格比剩餘體力，再同則平手。
 */
function finishIfDone(next) {
  if (next.turn === HUMAN) {
    if (next.teams[HUMAN].position >= TRACK_LENGTH) next.log.push(`${next.teams[HUMAN].name}衝過終點！${next.teams[AI].name}還有本回合最後一步`);
    return false;
  }
  const [human, ai] = next.teams;
  const humanDone = human.position >= TRACK_LENGTH;
  const aiDone = ai.position >= TRACK_LENGTH;
  if (!humanDone && !aiDone && next.round < MAX_ROUNDS) return false;
  next.status = 'finished';
  const byStamina = () => {
    if (totalStamina(human) === totalStamina(ai)) return null;
    return totalStamina(human) > totalStamina(ai) ? HUMAN : AI;
  };
  if (humanDone || aiDone) {
    next.winner = humanDone && aiDone ? byStamina() : (humanDone ? HUMAN : AI);
    const reason = humanDone && aiDone ? '兩隊同回合衝線，比剩餘體力' : '率先衝過終點';
    next.log.push(next.winner === null ? `${reason}：雙方平手` : `${reason}：${next.teams[next.winner].name}獲勝`);
    return true;
  }
  if (human.position !== ai.position) next.winner = human.position > ai.position ? HUMAN : AI;
  else next.winner = byStamina();
  next.log.push(`${MAX_ROUNDS} 回合結束，${next.winner === null ? '雙方平手' : `${next.teams[next.winner].name}領先`}`);
  return true;
}

function endTurn(next) {
  const ending = next.turn;
  if (finishIfDone(next)) return;
  next.teams[ending].swapUsed = false;
  next.turn = 1 - ending;
  if (next.turn === HUMAN) next.round += 1;
}

/** 套用一個行動並回傳新的比賽狀態。換位不結束回合；踩踏、休息與技能會結束回合。 */
export function applyAction(race, team, action) {
  if (race.status !== 'playing') throw new RuleError('比賽已經結束');
  if (race.turn !== team) throw new RuleError('還沒輪到你');
  if (!action || typeof action !== 'object') throw new RuleError('不認得這個行動');
  const next = clone(race);
  let message;
  switch (action.type) {
    case 'move': message = applyMove(next, team, action.spaces); break;
    case 'rest': message = applyRest(next, team); break;
    case 'swap': message = applySwap(next, team, action.a, action.b); break;
    case 'ability': message = applyAbility(next, team, action.riderId); break;
    default: throw new RuleError('不認得這個行動');
  }
  next.log.push(`第 ${next.round} 回合 ${next.teams[team].name}｜${message}`);
  if (action.type !== 'swap') endTurn(next);
  return next;
}

/**
 * 估計車隊還要幾個回合才能到終點（可為小數）：每回合最多前進 MAX_MOVE 格，
 * 體力不夠的部分要靠休息補（全隊每回合最多補 REST_GAIN × 人數，單人每回合最多補 REST_GAIN）。
 * 領騎用目前的領騎計算地形減免與逆風；跟騎每格付地形全額的一半。
 */
export function turnsToFinish(race, team) {
  const current = race.teams[team];
  const remaining = TRACK_LENGTH - current.position;
  if (remaining <= 0) return 0;
  const leader = characterById(current.riders[0].id);
  let leaderNeed = 0;
  let followerNeed = 0;
  for (const terrain of race.track.slice(current.position)) {
    const rain = race.weather === 'rain' && (terrain === 'turn' || terrain === 'cobble') ? 1 : 0;
    const wind = race.weather === 'headwind' && terrain !== 'downhill' && !leader.windproof ? 1 : 0;
    const base = TERRAINS[terrain].cost + rain;
    leaderNeed += Math.max(0, base + wind - (leader.leadBonus[terrain] ?? 0));
    followerNeed += base / 2;
  }
  const needs = current.riders.map((_, index) => (index === 0 ? leaderNeed : followerNeed));
  const shortBy = current.riders.map((rider, index) => Math.max(0, needs[index] - rider.stamina));
  const teamShort = Math.max(0, needs.reduce((sum, need) => sum + need, 0) - current.riders.reduce((sum, rider) => sum + rider.stamina, 0));
  const restTurns = Math.max(teamShort / (REST_GAIN * TEAM_SIZE), Math.max(...shortBy) / REST_GAIN);
  return remaining / MAX_MOVE + restTurns;
}

/** 行動後的局面分數（從 team 的角度）：先比誰離終點近（回合數），再比剩餘體力。 */
function scoreState(state, team) {
  if (state.status === 'finished') {
    if (state.winner === null) return 0;
    return state.winner === team ? 1000 : -1000;
  }
  const lead = turnsToFinish(state, 1 - team) - turnsToFinish(state, team);
  const reserve = (totalStamina(state.teams[team]) - totalStamina(state.teams[1 - team])) * 0.01;
  return lead * 10 + reserve;
}

/**
 * 電腦的決定（固定、可重現）：列出本回合所有走法（可先換位一次，再踩踏、休息或用技能），
 * 每個走法用 scoreState 打分，取最高；同分取先列出的。回傳該走法的第一步。
 */
export function chooseAiAction(race) {
  const team = race.turn;
  let best = null;
  const consider = (steps, result) => {
    const score = scoreState(result, team);
    if (!best || score > best.score) best = { score, steps };
  };
  for (const action of legalActions(race)) {
    if (action.type !== 'swap') {
      consider([action], applyAction(race, team, action));
      continue;
    }
    const swapped = applyAction(race, team, action);
    for (const follow of legalActions(swapped)) {
      if (follow.type !== 'swap') consider([action, follow], applyAction(swapped, team, follow));
    }
  }
  return best.steps[0];
}

/** 電腦走一步；本機模式用它逐步播放，服務端用 runAiTurns 一次走完。 */
export function aiStep(race) {
  if (race.status !== 'playing' || race.turn !== AI) return race;
  return applyAction(race, AI, chooseAiAction(race));
}

export function runAiTurns(race) {
  let next = race;
  while (next.status === 'playing' && next.turn === AI) next = aiStep(next);
  return next;
}

export { CHARACTERS, TRACK_LENGTH, TRACK_TYPES, TERRAINS, WEATHERS };
