/**
 * 十名車手。名稱與類型沿用原本選角畫面；體力、領騎減免與技能是本版補上的數值（推定規則，見 docs/game-rules.md）。
 * leadBonus：擔任領騎時，每進入一格該地形少付的體力。
 * ability：每場比賽限用一次，使用後結束回合。
 */
export const CHARACTERS = Object.freeze([
  {
    id: 1, name: '飆風劍客', type: '全能型車手', stamina: 8, leadBonus: { uphill: 1, cobble: 1 },
    ability: { name: '穩定輸出', description: '車隊前進 2 格，不耗體力', spaces: 2, noCost: true },
  },
  {
    id: 2, name: '山岳之王', type: '爬坡專家', stamina: 6, leadBonus: { uphill: 1, steep: 2 },
    ability: { name: '登峰', description: '車隊前進 3 格，上坡與陡坡不耗體力', spaces: 3, freeTerrains: ['uphill', 'steep'] },
  },
  {
    id: 3, name: '閃電追擊', type: '衝刺手', stamina: 11, leadBonus: {},
    ability: { name: '衝刺', description: '車隊前進 4 格，照常耗體力', spaces: 4 },
  },
  {
    id: 4, name: '風之守護', type: '破風手', stamina: 5, leadBonus: { flat: 1 }, windproof: true,
    ability: { name: '破風牽引', description: '車隊前進 3 格，領騎不耗體力', spaces: 3, leaderFree: true },
  },
  {
    id: 5, name: '戰術大師', type: '策略型車手', stamina: 14, leadBonus: {},
    ability: { name: '戰術調度', description: '車隊前進 1 格不耗體力，全隊恢復 2 點', spaces: 1, noCost: true, recoverTeam: 2 },
  },
  {
    id: 6, name: '耐力機器', type: '長距離選手', stamina: 7, leadBonus: {},
    ability: { name: '穩定巡航', description: '全隊恢復 4 點體力', recoverTeam: 4 },
  },
  {
    id: 7, name: '技巧達人', type: '技術型車手', stamina: 10, leadBonus: { turn: 1, cobble: 1 },
    ability: { name: '過彎技巧', description: '車隊前進 3 格，急轉彎與鵝卵石不耗體力', spaces: 3, freeTerrains: ['turn', 'cobble'] },
  },
  {
    id: 8, name: '補給專家', type: '支援型車手', stamina: 14, leadBonus: {},
    ability: { name: '補給', description: '體力最低的隊友恢復 6 點', recoverLowest: 6 },
  },
  {
    id: 9, name: '下坡狂人', type: '速降專家', stamina: 13, leadBonus: {},
    ability: { name: '俯衝', description: '車隊前進 3 格，下坡與急轉彎不耗體力', spaces: 3, freeTerrains: ['downhill', 'turn'] },
  },
  {
    id: 10, name: '混亂製造者', type: '干擾型車手', stamina: 15, leadBonus: {},
    ability: { name: '干擾', description: '對手領騎失去 3 點體力', drainOpponentLeader: 3 },
  },
]);

export const characterById = (id) => CHARACTERS.find((character) => character.id === id) ?? null;
