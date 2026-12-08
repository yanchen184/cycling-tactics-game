import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AI, HUMAN, MAX_ROUNDS, RuleError, TRACK_TYPES, aiStep, applyAction, chooseAiAction, createRace, legalActions, moveCost, runDraft,
} from '../../client/src/game/rules.js';
import { CHARACTERS } from '../../client/src/game/characters.js';

/** 依需要改寫賽道與天氣，方便算體力。 */
function raceWith({ picks = [1, 2, 3], track, weather = 'sunny', ...rest } = {}) {
  const race = createRace({ picks, trackType: 'random', seed: 1 });
  return { ...race, track: track ?? race.track, weather, ...rest };
}

const flatTrack = Array(20).fill('flat');

describe('選角', () => {
  it('1-2-2-1 順序：電腦依偏好挑剩下的車手', () => {
    assert.deepEqual(runDraft([1, 2, 3]), [[1, 2, 3], [4, 6, 7]]);
    assert.deepEqual(runDraft([4, 1, 3]), [[4, 1, 3], [6, 2, 7]]);
  });

  it('重複、不存在或數量不對的選擇被拒', () => {
    assert.throws(() => runDraft([1, 1, 2]), RuleError);
    assert.throws(() => runDraft([1, 2, 99]), RuleError);
    assert.throws(() => runDraft([1, 2]), RuleError);
    assert.throws(() => runDraft([4, 1, 2]), /已經被選走/);
  });

  it('十名車手都有體力與技能', () => {
    assert.equal(CHARACTERS.length, 10);
    for (const c of CHARACTERS) assert.ok(c.stamina > 0 && c.ability.name);
  });
});

describe('體力消耗', () => {
  it('領騎付全額，跟騎付一半（捨去）', () => {
    const race = raceWith({ picks: [3, 5, 8], track: ['flat', 'uphill', 'steep', ...flatTrack.slice(3)] });
    assert.deepEqual(moveCost(race, HUMAN, 3), [6, 3, 3]);
  });

  it('領騎的地形減免：山岳之王在陡坡少 2 點', () => {
    const race = raceWith({ picks: [2, 5, 8], track: ['steep', 'steep', ...flatTrack.slice(2)] });
    assert.deepEqual(moveCost(race, HUMAN, 2), [2, 3, 3]);
  });

  it('逆風領騎每格多 1；破風手不受影響', () => {
    const windy = raceWith({ picks: [3, 5, 8], track: flatTrack, weather: 'headwind' });
    assert.deepEqual(moveCost(windy, HUMAN, 2), [4, 1, 1]);
    const shielded = raceWith({ picks: [4, 5, 8], track: flatTrack, weather: 'headwind' });
    assert.deepEqual(moveCost(shielded, HUMAN, 2), [0, 1, 1]);
  });

  it('雨天急轉彎與鵝卵石全隊多 1', () => {
    const race = raceWith({ picks: [3, 5, 8], track: ['turn', 'cobble', ...flatTrack.slice(2)], weather: 'rain' });
    assert.deepEqual(moveCost(race, HUMAN, 2), [5, 2, 2]);
  });

  it('體力不夠時不能前進，休息永遠可用', () => {
    const race = raceWith({ picks: [3, 5, 8], track: Array(20).fill('steep') });
    race.teams[HUMAN].riders[0].stamina = 2;
    const moves = legalActions(race).filter((a) => a.type === 'move').map((a) => a.spaces);
    assert.deepEqual(moves, []);
    assert.ok(legalActions(race).some((a) => a.type === 'rest'));
    assert.throws(() => applyAction(race, HUMAN, { type: 'move', spaces: 1 }), /體力不足/);
  });
});

describe('行動', () => {
  it('踩踏後輪到對手；對手行動完回合加一', () => {
    const race = raceWith({ track: flatTrack });
    const moved = applyAction(race, HUMAN, { type: 'move', spaces: 2 });
    assert.equal(moved.teams[HUMAN].position, 2);
    assert.equal(moved.turn, AI);
    assert.equal(race.teams[HUMAN].position, 0, '原狀態不被改動');
    const back = aiStep(moved);
    assert.equal(back.turn === HUMAN || back.turn === AI, true);
    let next = moved;
    while (next.turn === AI) next = aiStep(next);
    assert.equal(next.round, 2);
  });

  it('休息恢復 3 點但不超過上限', () => {
    const race = raceWith();
    race.teams[HUMAN].riders[0].stamina -= 5;
    race.teams[HUMAN].riders[1].stamina -= 1;
    const rested = applyAction(race, HUMAN, { type: 'rest' }).teams[HUMAN].riders;
    assert.deepEqual(rested.map((r) => r.max - r.stamina), [2, 0, 0]);
  });

  it('換位不結束回合，每回合一次', () => {
    const race = raceWith();
    const swapped = applyAction(race, HUMAN, { type: 'swap', a: 1, b: 3 });
    assert.deepEqual(swapped.teams[HUMAN].riders.map((r) => r.id), [3, 2, 1]);
    assert.equal(swapped.turn, HUMAN);
    assert.throws(() => applyAction(swapped, HUMAN, { type: 'swap', a: 2, b: 3 }), /已經換過位/);
  });

  it('技能每場一次：飆風劍客前進 2 格不耗體力', () => {
    const race = raceWith({ track: flatTrack });
    const used = applyAction(race, HUMAN, { type: 'ability', riderId: 1 });
    assert.equal(used.teams[HUMAN].position, 2);
    assert.deepEqual(used.teams[HUMAN].riders.map((r) => r.stamina), [1, 2, 3].map((id) => CHARACTERS[id - 1].stamina));
    let back = used;
    while (back.turn === AI) back = aiStep(back);
    assert.throws(() => applyAction(back, HUMAN, { type: 'ability', riderId: 1 }), /用過了/);
  });

  it('混亂製造者讓對手領騎失去 3 點', () => {
    const race = raceWith({ picks: [10, 2, 3] });
    const before = race.teams[AI].riders[0].stamina;
    const after = applyAction(race, HUMAN, { type: 'ability', riderId: 10 });
    assert.equal(after.teams[AI].riders[0].stamina, before - 3);
  });

  it('不是自己的回合或比賽結束時拒絕', () => {
    const race = raceWith();
    assert.throws(() => applyAction(race, AI, { type: 'rest' }), /還沒輪到你/);
    assert.throws(() => applyAction({ ...race, status: 'finished' }, HUMAN, { type: 'rest' }), /比賽已經結束/);
  });
});

describe('終點與回合上限', () => {
  it('玩家先衝線時不立即結束：電腦還有本回合最後一步', () => {
    const race = raceWith({ track: flatTrack });
    race.teams[HUMAN].position = 18;
    const crossed = applyAction(race, HUMAN, { type: 'move', spaces: 3 });
    assert.equal(crossed.status, 'playing');
    assert.equal(crossed.turn, AI);
    assert.equal(crossed.teams[HUMAN].position, 20);
    assert.match(crossed.log.at(-1), /還有本回合最後一步/);
    const done = applyAction(crossed, AI, { type: 'rest' });
    assert.equal(done.status, 'finished');
    assert.equal(done.winner, HUMAN);
  });

  it('兩隊同回合衝線：剩餘體力多者勝，相同則平手', () => {
    const race = raceWith({ track: flatTrack, picks: [1, 2, 3] });
    race.teams[HUMAN].position = 19;
    race.teams[AI].position = 19;
    const crossed = applyAction(race, HUMAN, { type: 'move', spaces: 1 });
    const done = applyAction(crossed, AI, { type: 'move', spaces: 1 });
    const stamina = (t) => done.teams[t].riders.reduce((sum, r) => sum + r.stamina, 0);
    const expected = stamina(HUMAN) === stamina(AI) ? null : (stamina(HUMAN) > stamina(AI) ? HUMAN : AI);
    assert.equal(done.status, 'finished');
    assert.equal(done.winner, expected);

    const even = raceWith({ track: flatTrack });
    even.teams[HUMAN].position = 19;
    even.teams[AI].position = 19;
    even.teams[AI].riders = even.teams[HUMAN].riders.map((r) => ({ ...r }));
    const tie = applyAction(applyAction(even, HUMAN, { type: 'move', spaces: 1 }), AI, { type: 'move', spaces: 1 });
    assert.equal(tie.winner, null);
    assert.match(tie.log.at(-1), /平手/);
  });

  it('只有電腦衝線：電腦勝', () => {
    const race = raceWith({ track: flatTrack, turn: AI });
    race.teams[AI].position = 18;
    const done = applyAction(race, AI, { type: 'move', spaces: 3 });
    assert.equal(done.status, 'finished');
    assert.equal(done.winner, AI);
  });

  it(`${MAX_ROUNDS} 回合後位置領先者獲勝`, () => {
    const race = raceWith({ track: flatTrack, round: MAX_ROUNDS, turn: AI });
    race.teams[HUMAN].position = 5;
    race.teams[AI].position = 3;
    const done = applyAction(race, AI, { type: 'rest' });
    assert.equal(done.status, 'finished');
    assert.equal(done.winner, HUMAN);
  });

  it('每種賽道、多個種子都能分出結果', () => {
    for (const trackType of Object.keys(TRACK_TYPES)) {
      for (let seed = 1; seed <= 25; seed += 1) {
        let race = createRace({ picks: [1, 2, 3], trackType, seed });
        for (let i = 0; i < 500 && race.status === 'playing'; i += 1) race = applyAction(race, race.turn, chooseAiAction(race));
        assert.equal(race.status, 'finished', `${trackType} ${seed}`);
      }
    }
  });

  it('同一個種子產生同一條賽道與天氣', () => {
    const a = createRace({ picks: [1, 2, 3], trackType: 'mountain', seed: 99 });
    const b = createRace({ picks: [1, 2, 3], trackType: 'mountain', seed: 99 });
    assert.deepEqual([a.track, a.weather], [b.track, b.weather]);
  });
});
