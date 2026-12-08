import { act, fireEvent, render, screen, within } from '@testing-library/react';
import GameApp, { AI_TURN_DELAY, VERSION } from '../components/App';
import { AI_DRAFT_DELAY } from '../components/CharacterSelect';
import GameShell from '../lobby/GameShell';

const click = (element) => fireEvent.click(element);
const advance = (ms) => act(() => { jest.advanceTimersByTime(ms); });
/** 電腦每選一人才排下一個計時器，所以逐次推進。 */
const aiPicks = (n) => { for (let i = 0; i < n; i += 1) advance(AI_DRAFT_DELAY); };

/** 依 1-2-2-1 選角：玩家選 picks，電腦的兩段等待用假計時器跳過。 */
function draft(picks) {
  click(screen.getByTestId(`draft-card-${picks[0]}`));
  aiPicks(2);
  click(screen.getByTestId(`draft-card-${picks[1]}`));
  click(screen.getByTestId(`draft-card-${picks[2]}`));
  aiPicks(1);
}

beforeEach(() => {
  window.localStorage.clear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('入口與選單', () => {
  test('[ENTRY-1] 入口是遊戲選單；沒設定大廳 API 時沒有模式分頁', () => {
    render(<GameShell />);
    expect(screen.getByRole('heading', { name: '風馳電掣' })).toBeInTheDocument();
    expect(screen.getByText(`版本 ${VERSION}`)).toBeInTheDocument();
    expect(screen.queryByTestId('mode-lobby')).not.toBeInTheDocument();
    for (const name of ['開始新遊戲', '遊戲設置', '遊戲教學']) expect(screen.getByRole('button', { name })).toBeEnabled();
  });

  test('[MENU-1] 遊戲設置可以改賽道類型，回到選單後記住', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '遊戲設置' }));
    click(screen.getByLabelText('山地賽道'));
    click(screen.getByTestId('settings-back'));
    expect(screen.getByText('目前賽道：山地賽道')).toBeInTheDocument();
    expect(window.localStorage.getItem('cycling-tactics.trackType')).toBe('mountain');
  });

  test('[MENU-2] 遊戲教學說明規則並可返回', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '遊戲教學' }));
    expect(screen.getByTestId('tutorial')).toHaveTextContent('同回合都過線比全隊剩餘體力');
    click(screen.getByTestId('tutorial-back'));
    expect(screen.getByRole('heading', { name: '風馳電掣' })).toBeInTheDocument();
  });
});

describe('選角', () => {
  test('[SELECT-1] 1-2-2-1 輪流選角，電腦依偏好挑人', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '開始新遊戲' }));
    expect(screen.getAllByTestId(/^draft-card-/)).toHaveLength(10);
    expect(screen.getByTestId('draft-status')).toHaveTextContent('第 1 輪選擇: 您的選擇');

    click(screen.getByTestId('draft-card-1'));
    expect(screen.getByTestId('draft-status')).toHaveTextContent('對手選擇');
    expect(screen.getByTestId('draft-card-2')).toBeDisabled();
    aiPicks(2);
    expect(screen.getByTestId('draft-card-4')).toHaveTextContent('對手的選擇');
    expect(screen.getByTestId('draft-card-6')).toHaveTextContent('對手的選擇');
    expect(screen.getByTestId('draft-card-4')).toBeDisabled();

    click(screen.getByTestId('draft-card-2'));
    click(screen.getByTestId('draft-card-3'));
    aiPicks(1);
    expect(screen.getByTestId('draft-status')).toHaveTextContent('選擇完成！');
    expect(screen.getByTestId('draft-card-7')).toHaveTextContent('對手的選擇');
  });

  test('[SELECT-2] 重新選擇會清空；返回回到選單', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '開始新遊戲' }));
    draft([1, 2, 3]);
    click(screen.getByTestId('draft-reset'));
    expect(screen.getByTestId('draft-status')).toHaveTextContent('第 1 輪選擇: 您的選擇');
    click(screen.getByTestId('draft-back'));
    expect(screen.getByRole('button', { name: '開始新遊戲' })).toBeInTheDocument();
  });
});

describe('本機比賽', () => {
  test('[RACE-1] 開賽後顯示 20 格賽道、雙方車隊，玩家先行動', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '開始新遊戲' }));
    draft([1, 2, 3]);
    click(screen.getByTestId('draft-confirm'));

    expect(screen.getAllByTestId('track-square')).toHaveLength(20);
    expect(within(screen.getByTestId('track-start')).getByTestId('team-marker-0')).toBeInTheDocument();
    expect(screen.getByTestId('turn-indicator')).toHaveTextContent('輪到你');
    for (const id of [1, 2, 3]) expect(within(screen.getByTestId('team-0')).getByTestId(`rider-${id}`)).toBeInTheDocument();
    for (const id of [4, 6, 7]) expect(within(screen.getByTestId('team-1')).getByTestId(`rider-${id}`)).toBeInTheDocument();
  });

  test('[RACE-2] 一路點按鈕打完整場，看到結果並可再玩一次', () => {
    render(<GameApp />);
    click(screen.getByRole('button', { name: '開始新遊戲' }));
    draft([1, 2, 3]);
    click(screen.getByTestId('draft-confirm'));

    let turns = 0;
    while (!screen.queryByTestId('race-result') && turns < 200) {
      const moves = [3, 2, 1].map((n) => screen.getByTestId(`action-move-${n}`)).filter((b) => !b.disabled);
      click(moves[0] ?? screen.getByTestId('action-rest'));
      if (screen.queryByTestId('race-result')) break;
      expect(screen.getByTestId('turn-indicator')).not.toHaveTextContent('輪到你');
      expect(screen.getByTestId('action-rest')).toBeDisabled();
      advance(AI_TURN_DELAY * 2);
      turns += 1;
    }
    expect(screen.getByTestId('race-result')).toHaveTextContent(/你贏了！|對手獲勝|雙方平手/);
    expect(screen.getByTestId('turn-indicator')).toHaveTextContent('比賽結束');

    click(screen.getByTestId('play-again'));
    expect(screen.getByRole('heading', { name: '選擇角色' })).toBeInTheDocument();
  });
});
