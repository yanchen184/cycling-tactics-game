import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AI, HUMAN, MAX_MOVE, aiDraftPick, MAX_ROUNDS, REST_GAIN, TERRAINS, TRACK_LENGTH, TRACK_TYPES, applyAction, chooseAiAction, createRace,
  legalActions, moveCost, turnsToFinish,
} from '../../client/src/game/rules.js';
import { CHARACTERS, characterById } from '../../client/src/game/characters.js';

const raceWith = ({ picks = [1, 2, 3], track, weather = 'sunny', ...rest } = {}) => {
  const race = createRace({ picks, trackType: 'random', seed: 1 });
  return { ...race, track: track ?? race.track, weather, ...rest };
};
const trackOf = (terrain) => Array(TRACK_LENGTH).fill(terrain);
const staminaOf = (race, team) => race.teams[team].riders.map((r) => r.stamina);
/** 第一個選 id，後兩個從電腦挑完兩人後剩下的車手裡取，選角才不會撞到電腦的選擇。 */
const picksStarting = (id) => {
  const aiTakes = [aiDraftPick([id]), aiDraftPick([id, aiDraftPick([id])])];
  return [id, ...CHARACTERS.map((c) => c.id).filter((other) => other !== id && !aiTakes.includes(other)).slice(0, 2)];
};

describe('L3 體力矩陣：地形 × 天氣 × 領騎減免', () => {
  for (const terrain of Object.keys(TERRAINS)) {
    for (const weather of ['sunny', 'headwind', 'rain']) {
      for (const leaderId of [3, 2, 4, 7]) {
        it(`${terrain}/${weather}/領騎 ${leaderId}`, () => {
          const picks = [leaderId, ...[1, 5, 6, 8].filter((id) => id !== leaderId).slice(0, 2)];
          const race = raceWith({ picks, track: trackOf(terrain), weather });
          const leader = characterById(leaderId);
          const rain = weather === 'rain' && (terrain === 'turn' || terrain === 'cobble') ? 1 : 0;
          const wind = weather === 'headwind' && terrain !== 'downhill' && !leader.windproof ? 1 : 0;
          const base = TERRAINS[terrain].cost + rain;
          for (let spaces = 1; spaces <= MAX_MOVE; spaces += 1) {
            const leaderCost = spaces * Math.max(0, base + wind - (leader.leadBonus[terrain] ?? 0));
            const follower = Math.floor((spaces * base) / 2);
            assert.deepEqual(moveCost(race, HUMAN, spaces), [leaderCost, follower, follower]);
          }
        });
      }
    }
  }
});

describe('L3 十個技能', () => {
  const flat = trackOf('flat');
  for (const character of CHARACTERS) {
    it(`${character.id} ${character.name}「${character.ability.name}」`, () => {
      const picks = picksStarting(character.id);
      const race = raceWith({ picks, track: flat });
      // 先扣一些體力，恢復類技能才看得出效果。
      race.teams[HUMAN].riders = race.teams[HUMAN].riders.map((r) => ({ ...r, stamina: r.stamina - 3 }));
      const before = race;
      const after = applyAction(race, HUMAN, { type: 'ability', riderId: character.id });
      const { ability } = character;
      assert.equal(after.teams[HUMAN].position, ability.spaces ?? 0);
      assert.deepEqual(after.teams[HUMAN].abilitiesUsed, [character.id]);
      assert.equal(after.turn, AI);
      const mine = staminaOf(after, HUMAN);
      const was = staminaOf(before, HUMAN);
      if (ability.noCost && !ability.recoverTeam) assert.deepEqual(mine, was);
      if (ability.recoverTeam) assert.deepEqual(mine, was.map((s, i) => Math.min(s + ability.recoverTeam, before.teams[HUMAN].riders[i].max)));
      if (ability.recoverLowest) assert.equal(mine.reduce((a, b) => a + b), was.reduce((a, b) => a + b) + Math.min(ability.recoverLowest, 3));
      if (ability.drainOpponentLeader) assert.equal(staminaOf(after, AI)[0], staminaOf(before, AI)[0] - ability.drainOpponentLeader);
      if (ability.leaderFree) assert.equal(mine[0], was[0]);
      if (ability.spaces && !ability.noCost && !ability.leaderFree && !ability.freeTerrains) {
        assert.deepEqual(mine, was.map((s, i) => s - moveCost(before, HUMAN, ability.spaces)[i]));
      }
      if (ability.freeTerrains) {
        for (const terrain of ability.freeTerrains) {
          const onFree = raceWith({ picks, track: trackOf(terrain) });
          assert.deepEqual(moveCost(onFree, HUMAN, ability.spaces, ability), [0, 0, 0]);
        }
      }
      assert.throws(() => applyAction({ ...after, turn: HUMAN }, HUMAN, { type: 'ability', riderId: character.id }), /用過了/);
    });
  }
});

describe('L3 休息、換位、回合上限', () => {
  it(`休息每人恢復 ${REST_GAIN}，不超過上限`, () => {
    const race = raceWith();
    race.teams[HUMAN].riders = race.teams[HUMAN].riders.map((r, i) => ({ ...r, stamina: r.max - i * 2 }));
    const after = applyAction(race, HUMAN, { type: 'rest' });
    assert.deepEqual(staminaOf(after, HUMAN), race.teams[HUMAN].riders.map((r) => Math.min(r.max, r.stamina + REST_GAIN)));
  });

  it('換位只換順序、不改體力，也不結束回合', () => {
    const race = raceWith({ picks: [1, 2, 3] });
    const after = applyAction(race, HUMAN, { type: 'swap', a: 1, b: 3 });
    assert.deepEqual(after.teams[HUMAN].riders.map((r) => r.id), [3, 2, 1]);
    assert.equal(after.turn, HUMAN);
    assert.ok(!legalActions(after).some((a) => a.type === 'swap'));
  });

  it(`第 ${MAX_ROUNDS} 回合結束同格：比剩餘體力`, () => {
    const race = raceWith({ track: trackOf('flat'), round: MAX_ROUNDS, turn: AI });
    race.teams[HUMAN].position = 5;
    race.teams[AI].position = 5;
    race.teams[AI].riders = race.teams[AI].riders.map((r) => ({ ...r, stamina: 0 }));
    const done = applyAction(race, AI, { type: 'rest' });
    assert.equal(done.status, 'finished');
    assert.equal(done.winner, HUMAN);
  });
});

describe('L1 不變量', () => {
  const games = [];
  for (const trackType of Object.keys(TRACK_TYPES)) {
    for (let seed = 1; seed <= 10; seed += 1) games.push({ trackType, seed });
  }

  it('同種子同選角重跑：每一步狀態完全相同（決定性）', () => {
    const run = ({ trackType, seed }) => {
      let race = createRace({ picks: [5, 8, 10], trackType, seed });
      const states = [];
      while (race.status === 'playing') {
        race = applyAction(race, race.turn, chooseAiAction(race));
        states.push(JSON.stringify(race));
      }
      return states;
    };
    for (const game of games.slice(0, 8)) assert.deepEqual(run(game), run(game));
  });

  it('套用行動不改動傳入的狀態；體力 0 到上限、位置不倒退也不超過終點；回合數不超過上限', () => {
    for (const { trackType, seed } of games) {
      let race = createRace({ picks: picksStarting(9), trackType, seed });
      while (race.status === 'playing') {
        const frozen = JSON.stringify(race);
        const next = applyAction(race, race.turn, chooseAiAction(race));
        assert.equal(JSON.stringify(race), frozen);
        for (const side of [HUMAN, AI]) {
          assert.ok(next.teams[side].position >= race.teams[side].position);
          assert.ok(next.teams[side].position <= TRACK_LENGTH);
          for (const rider of next.teams[side].riders) assert.ok(rider.stamina >= 0 && rider.stamina <= rider.max);
        }
        assert.ok(next.round <= MAX_ROUNDS);
        race = next;
      }
      assert.ok(turnsToFinish(race, race.winner ?? HUMAN) >= 0);
    }
  });

  it('電腦挑的行動一定在合法行動裡', () => {
    for (const { trackType, seed } of games) {
      let race = createRace({ picks: picksStarting(7), trackType, seed });
      while (race.status === 'playing') {
        const action = chooseAiAction(race);
        assert.ok(legalActions(race).some((a) => JSON.stringify(a) === JSON.stringify(action)), JSON.stringify(action));
        race = applyAction(race, race.turn, action);
      }
    }
  });
});
