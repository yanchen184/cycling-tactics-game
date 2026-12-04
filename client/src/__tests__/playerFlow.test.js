import { act, fireEvent, render, screen } from '@testing-library/react';
import GameApp from '../components/App';

const SELECTION_WAIT_MS = 60000;

const openCharacterSelect = () => {
  const view = render(<GameApp />);
  fireEvent.click(screen.getByRole('button', { name: '開始新遊戲' }));
  return view;
};

describe('玩家入口', () => {
  beforeAll(() => {
    document.body.innerHTML = '<div id="root"></div>';
    act(() => {
      require('../index');
    });
  });

  afterAll(() => {
    document.body.innerHTML = '';
  });

  test('[ENTRY-1] 網站入口顯示遊戲名稱與版本', () => {
    expect(screen.getByRole('heading', { name: '風馳電掣' })).toBeInTheDocument();
    expect(screen.getByText('版本 0.1.0')).toBeInTheDocument();
  });

  test('[ENTRY-G1] 缺口：網站入口沒有任何可以操作的項目', () => {
    expect(screen.getByRole('heading', { name: '風馳電掣' })).toBeInTheDocument();
    expect(document.querySelectorAll('button, a, input, select, [role="button"]')).toHaveLength(0);
  });
});

describe('未接上入口的遊戲流程', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('[SELECT-1] 開始新遊戲後列出 10 名車手，由玩家先選', () => {
    const { container } = openCharacterSelect();
    expect(container.querySelectorAll('.character-card')).toHaveLength(10);
    expect(screen.getByText('第 1 輪選擇: 您的選擇')).toBeInTheDocument();
  });

  test('[SELECT-2] 選角畫面可以返回選單', () => {
    openCharacterSelect();
    fireEvent.click(screen.getByRole('button', { name: '返回' }));
    expect(screen.getByRole('button', { name: '開始新遊戲' })).toBeInTheDocument();
  });

  test('[SELECT-G1] 缺口：輪到電腦選角後不再前進', () => {
    const { container } = openCharacterSelect();
    fireEvent.click(screen.getByText('飆風劍客'));
    expect(screen.getByText('第 2 輪選擇: 對手選擇')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(SELECTION_WAIT_MS);
    });
    fireEvent.click(screen.getByText('山岳之王'));

    expect(screen.getByText('第 2 輪選擇: 對手選擇')).toBeInTheDocument();
    expect(container.querySelectorAll('.character-card.selected')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '開始遊戲' })).not.toBeInTheDocument();
  });

  test.each(['遊戲設置', '遊戲教學'])('[MENU-G1] 缺口：「%s」按了沒有反應', (name) => {
    const { container } = render(<GameApp />);
    const before = container.innerHTML;
    fireEvent.click(screen.getByRole('button', { name }));
    expect(container.innerHTML).toBe(before);
  });
});
