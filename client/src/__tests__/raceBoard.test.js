import { fireEvent, render, screen } from '@testing-library/react';
import GameBoard from '../components/GameBoard';
import { AI, HUMAN, createRace } from '../game/rules.js';

const flatRace = (overrides = {}) => {
  const race = createRace({ picks: [1, 2, 3], trackType: 'random', seed: 7 });
  return { ...race, track: Array(20).fill('flat'), weather: 'sunny', ...overrides };
};

const renderBoard = (race, props = {}) => {
  const onAction = jest.fn();
  render(<GameBoard race={race} onAction={onAction} {...props} />);
  return onAction;
};

describe('比賽畫面', () => {
  test('[BOARD-1] 踩踏按鈕顯示體力並送出前進格數', () => {
    const onAction = renderBoard(flatRace());
    expect(screen.getByTestId('action-move-2')).toHaveTextContent('前進 2 格（耗 4）');
    fireEvent.click(screen.getByTestId('action-move-2'));
    expect(onAction).toHaveBeenCalledWith({ type: 'move', spaces: 2 });
  });

  test('[BOARD-2] 體力不夠的格數停用，休息仍可用', () => {
    const race = flatRace({ track: Array(20).fill('steep') });
    race.teams[HUMAN].riders[0].stamina = 2;
    renderBoard(race);
    for (const n of [1, 2, 3]) expect(screen.getByTestId(`action-move-${n}`)).toBeDisabled();
    expect(screen.getByTestId('action-rest')).toBeEnabled();
  });

  test('[BOARD-3] 換位要點兩名隊友；換過後本回合停用', () => {
    const onAction = renderBoard(flatRace());
    fireEvent.click(screen.getByTestId('action-swap-1'));
    expect(screen.getByTestId('action-swap-1')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('action-swap-3'));
    expect(onAction).toHaveBeenCalledWith({ type: 'swap', a: 1, b: 3 });

    const used = flatRace();
    used.teams[HUMAN].swapUsed = true;
    render(<GameBoard race={used} onAction={jest.fn()} />);
    expect(screen.getAllByTestId('action-swap-1')[1]).toBeDisabled();
  });

  test('[BOARD-4] 用過的技能停用', () => {
    const race = flatRace();
    race.teams[HUMAN].abilitiesUsed = [1];
    const onAction = renderBoard(race);
    expect(screen.getByTestId('action-ability-1')).toBeDisabled();
    fireEvent.click(screen.getByTestId('action-ability-2'));
    expect(onAction).toHaveBeenCalledWith({ type: 'ability', riderId: 2 });
  });

  test('[BOARD-5] 對手回合或等待服務端時所有行動停用', () => {
    renderBoard(flatRace({ turn: AI }));
    expect(screen.getByTestId('turn-indicator')).toHaveTextContent('對手行動中');
    expect(screen.getByTestId('action-rest')).toBeDisabled();
  });

  test('[BOARD-6] 隊伍標記跟著位置；比賽結束顯示結果', () => {
    const race = flatRace({ status: 'finished', winner: HUMAN, round: 9 });
    race.teams[HUMAN].position = 20;
    race.teams[AI].position = 14;
    const onPlayAgain = jest.fn();
    renderBoard(race, { onPlayAgain });
    expect(screen.getAllByTestId('track-square')[19]).toContainElement(screen.getByTestId('team-marker-0'));
    expect(screen.getAllByTestId('track-square')[13]).toContainElement(screen.getByTestId('team-marker-1'));
    expect(screen.getByTestId('race-result')).toHaveTextContent('你贏了！');
    expect(screen.queryByTestId('action-panel')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('play-again'));
    expect(onPlayAgain).toHaveBeenCalled();
  });

  test('[BOARD-7] 錯誤訊息顯示在畫面上', () => {
    renderBoard(flatRace(), { error: '體力不足，無法前進這麼多格' });
    expect(screen.getByRole('alert')).toHaveTextContent('體力不足');
  });

  test('[BOARD-8] 玩家已過線、電腦還有最後一步時，提示同回合判定', () => {
    const race = flatRace({ turn: AI });
    race.teams[HUMAN].position = 20;
    renderBoard(race);
    expect(screen.getByTestId('turn-indicator')).toHaveTextContent('你已過線，對手最後一步…');
  });

  test('[BOARD-9] 出口文字可由外層指定', () => {
    renderBoard(flatRace({ status: 'finished', winner: HUMAN }), { onExit: jest.fn(), exitLabel: '回遊戲大廳' });
    expect(screen.getByTestId('exit-to-menu')).toHaveTextContent('回遊戲大廳');
  });
});
