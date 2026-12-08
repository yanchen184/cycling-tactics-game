import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LobbyProvider } from '../lobby/LobbyProvider';
import LobbyAccountBar from '../lobby/LobbyAccountBar';
import LobbyGame from '../lobby/LobbyGame';
import { AI_DRAFT_DELAY } from '../components/CharacterSelect';
import * as client from '../lobby/lobbyClient';
import { createRace } from '../game/rules.js';

jest.mock('../lobby/lobbyClient', () => {
  class LobbyApiError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  return {
    LobbyApiError,
    LOBBY_ORIGIN: 'https://game.yanchen.app',
    lobbySession: jest.fn(),
    fetchMe: jest.fn(),
    newRace: jest.fn(),
    sendAction: jest.fn(),
    goToLobbyLogin: jest.fn(() => Promise.resolve()),
    lobbyLogout: jest.fn(() => Promise.resolve()),
    describeError: (error) => (error instanceof LobbyApiError ? error.message : '無法連線到大廳或風馳電掣伺服器，請稍後再試'),
  };
});

const player = { id: 'user-a', name: '阿明' };
const EMPTY = { races: 0, finished: 0, wins: 0, bestTurns: null };
const race = { ...createRace({ picks: [1, 2, 3], trackType: 'random', seed: 3 }), id: 'race-1' };

const renderLobby = () =>
  render(
    <LobbyProvider>
      <LobbyAccountBar />
      <LobbyGame />
    </LobbyProvider>,
  );

beforeEach(() => {
  client.goToLobbyLogin.mockResolvedValue(undefined);
  client.lobbyLogout.mockResolvedValue(undefined);
});

test('[LOBBY-1] 沒登入時只顯示登入按鈕，點了轉到大廳登入頁', async () => {
  client.lobbySession.mockResolvedValue(null);
  renderLobby();
  fireEvent.click(await screen.findByTestId('lobby-login-button'));
  expect(client.goToLobbyLogin).toHaveBeenCalled();
  expect(client.fetchMe).not.toHaveBeenCalled();
  expect(screen.queryByTestId('game-board')).not.toBeInTheDocument();
});

test('[LOBBY-2] 登入後名稱唯讀來自服務端；選角後把選擇與賽道送服務端開賽', async () => {
  jest.useFakeTimers();
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockResolvedValue({ player, stats: EMPTY, race: null });
  client.newRace.mockResolvedValue({ player, stats: { ...EMPTY, races: 1 }, race });
  renderLobby();

  const name = await screen.findByTestId('lobby-player-name');
  expect(name).toHaveValue('阿明');
  expect(name).toHaveAttribute('readonly');

  fireEvent.click(screen.getByLabelText('經典賽道'));
  fireEvent.click(screen.getByTestId('draft-card-1'));
  for (let i = 0; i < 2; i += 1) act(() => { jest.advanceTimersByTime(AI_DRAFT_DELAY); });
  fireEvent.click(screen.getByTestId('draft-card-2'));
  fireEvent.click(screen.getByTestId('draft-card-3'));
  act(() => { jest.advanceTimersByTime(AI_DRAFT_DELAY); });
  jest.useRealTimers();
  fireEvent.click(screen.getByTestId('draft-confirm'));

  await screen.findByTestId('game-board');
  expect(client.newRace).toHaveBeenCalledWith({ picks: [1, 2, 3], trackType: 'classic' });
  expect(screen.getByTestId('lobby-stats')).toHaveTextContent('1');
});

test('[LOBBY-3] 行動只送 raceId 與行動，畫面以服務端回應為準', async () => {
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockResolvedValue({ player, stats: EMPTY, race });
  const moved = { ...race, teams: race.teams.map((t, i) => (i === 0 ? { ...t, position: 2 } : t)), log: ['第 1 回合 你的車隊｜踩踏'] };
  client.sendAction.mockResolvedValue({ player, stats: EMPTY, race: moved });
  renderLobby();

  fireEvent.click(await screen.findByTestId('action-move-2'));
  await waitFor(() => expect(client.sendAction).toHaveBeenCalledWith('race-1', { type: 'move', spaces: 2 }));
  expect(await screen.findByText('第 1 回合 你的車隊｜踩踏')).toBeInTheDocument();
});

test('[LOBBY-4] 服務端回 409 時顯示原因並重新讀取比賽', async () => {
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockResolvedValue({ player, stats: EMPTY, race });
  client.sendAction.mockRejectedValue(new client.LobbyApiError(409, '這場比賽已不存在或已被取代'));
  renderLobby();

  fireEvent.click(await screen.findByTestId('action-rest'));
  expect(await screen.findByTestId('lobby-error')).toHaveTextContent('這場比賽已不存在或已被取代');
  await waitFor(() => expect(client.fetchMe).toHaveBeenCalledTimes(2));
});

test('[LOBBY-5] 票證被服務端拒絕時顯示原因與重試', async () => {
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockRejectedValue(new client.LobbyApiError(401, '票證簽章不正確'));
  renderLobby();
  expect(await screen.findByTestId('lobby-error')).toHaveTextContent('票證簽章不正確');
  expect(screen.getByTestId('lobby-account')).toHaveAttribute('data-status', 'unavailable');
  expect(screen.getByTestId('lobby-retry')).toBeInTheDocument();
});

test('[LOBBY-6] 登出後回到未登入畫面', async () => {
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockResolvedValue({ player, stats: EMPTY, race });
  renderLobby();
  fireEvent.click(await screen.findByTestId('lobby-logout-button'));
  expect(await screen.findByTestId('lobby-login-button')).toBeInTheDocument();
  expect(client.lobbyLogout).toHaveBeenCalled();
  expect(screen.queryByTestId('game-board')).not.toBeInTheDocument();
});

test('[LOBBY-7] 比賽中有「回遊戲大廳」出口', async () => {
  client.lobbySession.mockResolvedValue(player);
  client.fetchMe.mockResolvedValue({ player, stats: EMPTY, race });
  renderLobby();
  expect(await screen.findByTestId('leave-race')).toHaveTextContent('回遊戲大廳');
});
