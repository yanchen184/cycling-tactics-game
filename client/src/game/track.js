/**
 * 賽道、地形與天氣。地形與賽道類型取自 README；每格體力消耗與天氣效果是本版補上的數值（推定規則）。
 */
export const TERRAINS = Object.freeze({
  flat: { name: '平路', cost: 1 },
  uphill: { name: '上坡', cost: 2 },
  steep: { name: '陡坡', cost: 3 },
  downhill: { name: '下坡', cost: 0 },
  turn: { name: '急轉彎', cost: 1 },
  cobble: { name: '鵝卵石', cost: 2 },
});

export const TRACK_LENGTH = 20;

export const TRACK_TYPES = Object.freeze({
  random: { name: '隨機賽道', weights: { flat: 3, uphill: 2, steep: 1, downhill: 2, turn: 1, cobble: 1 } },
  mountain: { name: '山地賽道', weights: { flat: 1, uphill: 4, steep: 3, downhill: 3, turn: 1, cobble: 0 } },
  classic: { name: '經典賽道', weights: { flat: 5, uphill: 1, steep: 0, downhill: 1, turn: 1, cobble: 4 } },
  circuit: { name: '繞圈賽道', weights: { flat: 5, uphill: 1, steep: 0, downhill: 1, turn: 4, cobble: 0 } },
});

export const WEATHERS = Object.freeze({
  sunny: { name: '晴朗', description: '沒有額外影響' },
  headwind: { name: '逆風', description: '領騎每進入一格非下坡地形多耗 1 點' },
  rain: { name: '雨天', description: '急轉彎與鵝卵石每格全隊多耗 1 點' },
});

/** mulberry32：同一個種子產生同一串數字，服務端與測試才能重現同一條賽道。 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(weights, random) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** 第一格固定平路；其餘依賽道類型的權重抽地形。 */
export function generateTrack(trackType, random) {
  const { weights } = TRACK_TYPES[trackType];
  return Array.from({ length: TRACK_LENGTH }, (_, index) => (index === 0 ? 'flat' : pickWeighted(weights, random)));
}

export function pickWeather(random) {
  const keys = Object.keys(WEATHERS);
  return keys[Math.floor(random() * keys.length)];
}
