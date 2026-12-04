import { fireEvent, render, screen } from '@testing-library/react';
import GameApp from '../components/App';
import GameBoard from '../components/GameBoard';

const mockSelectedCyclists = [{ id: 1, name: '飆風劍客', type: '全能型車手' }];

jest.mock('../components/CharacterSelect', () => ({
  __esModule: true,
  default: ({ onConfirmSelection }) => (
    <button onClick={() => onConfirmSelection(mockSelectedCyclists)}>略過選角</button>
  ),
}));

const cyclists = [
  { id: 1, name: '飆風劍客', position: 0, currentStamina: 8, stats: { stamina: 10 } },
  { id: 2, name: '山岳之王', position: 1, currentStamina: 10, stats: { stamina: 10 } },
];

const createGame = (team) => ({
  getGameState: () => ({ currentTurn: 0, turnNumber: 1, selectedCharacters: [team, []] }),
  executeAction: jest.fn(() => ({ success: true, message: '動作執行成功' })),
});

const renderBoard = (game) =>
  render(
    <GameBoard game={game} track={{ length: 30 }} playerData={{ opponentType: 'ai' }} onExitGame={jest.fn()} />,
  );

describe('對戰畫面的操作介面（測試提供完整車手資料）', () => {
  test.each([
    ['1 格', 1],
    ['2 格', 2],
    ['3 格', 3],
  ])('[BOARD-1] 踩踏 %s 會送出車手與格數', (label, spaces) => {
    const game = createGame(cyclists);
    renderBoard(game);
    fireEvent.click(screen.getByText('飆風劍客'));
    fireEvent.click(screen.getByRole('button', { name: '踩踏' }));
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(game.executeAction).toHaveBeenCalledWith(0, 'move', { characterId: 1, spaces });
  });

  test('[BOARD-2] 換位只列出其他隊友', () => {
    const game = createGame(cyclists);
    renderBoard(game);
    fireEvent.click(screen.getByText('飆風劍客'));
    fireEvent.click(screen.getByRole('button', { name: '換位' }));
    expect(screen.queryByRole('button', { name: '飆風劍客' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '山岳之王' }));
    expect(game.executeAction).toHaveBeenCalledWith(0, 'swap', { characterId: 1, targetCharacterId: 2 });
  });

  test('[BOARD-3] 確認休息後送出休息行動', () => {
    const game = createGame(cyclists);
    renderBoard(game);
    fireEvent.click(screen.getByText('飆風劍客'));
    fireEvent.click(screen.getByRole('button', { name: '休息' }));
    fireEvent.click(screen.getByRole('button', { name: '確定' }));
    expect(game.executeAction).toHaveBeenCalledWith(0, 'rest', { characterId: 1 });
  });
});

describe('對戰畫面的缺口', () => {
  test('[BOARD-G1] 缺口：選好的車手沒有進入對戰，玩家無法行動', () => {
    const { container } = render(<GameApp />);
    fireEvent.click(screen.getByRole('button', { name: '開始新遊戲' }));
    fireEvent.click(screen.getByRole('button', { name: '略過選角' }));

    expect(screen.getByText('您的回合')).toBeInTheDocument();
    expect(container.querySelectorAll('.cyclist-card')).toHaveLength(0);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['退出']);
  });

  test('[BOARD-G2] 缺口：選角用的車手資料沒有體力，放進對戰畫面會當掉', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderBoard(createGame(mockSelectedCyclists))).toThrow(/stamina/);
    consoleError.mockRestore();
  });

  test('[BOARD-G3] 缺口：賽道只有佔位文字', () => {
    const { container } = renderBoard(createGame(cyclists));
    expect(container.querySelector('.track-display')).toHaveTextContent(/^賽道可視化區域$/);
  });
});
