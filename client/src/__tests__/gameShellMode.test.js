import { modeFor } from '../lobby/GameShell';

test('[ENTRY-2] 有設定服務端時預設大廳帳號模式，#local 才是本機模式', () => {
  expect(modeFor('', true)).toBe('lobby');
  expect(modeFor('#lobby', true)).toBe('lobby');
  expect(modeFor('#local', true)).toBe('local');
});

test('[ENTRY-2] 沒設定服務端時一律本機模式', () => {
  expect(modeFor('', false)).toBe('local');
  expect(modeFor('#lobby', false)).toBe('local');
});
