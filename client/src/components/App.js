import React, { useEffect, useState } from 'react';
import CharacterSelect from './CharacterSelect';
import GameBoard from './GameBoard';
import { AI, HUMAN, RuleError, TRACK_LENGTH, TRACK_TYPES, aiStep, applyAction, createRace } from '../game/rules.js';
import '../styles/App.css';

export const AI_TURN_DELAY = 700;
export const VERSION = '0.3.0';
const TRACK_KEY = 'cycling-tactics.trackType';

function loadTrackType() {
  try {
    const saved = window.localStorage.getItem(TRACK_KEY);
    return Object.prototype.hasOwnProperty.call(TRACK_TYPES, saved) ? saved : 'random';
  } catch {
    return 'random';
  }
}

function saveTrackType(trackType) {
  try {
    window.localStorage.setItem(TRACK_KEY, trackType);
  } catch {
    // 無法寫入時只在這次遊玩生效。
  }
}

export function TrackTypePicker({ value, onChange }) {
  return (
    <fieldset className="track-type-picker" data-testid="track-type-picker">
      <legend>賽道類型</legend>
      {Object.entries(TRACK_TYPES).map(([key, type]) => (
        <label key={key}>
          <input type="radio" name="trackType" value={key} checked={value === key} onChange={() => onChange(key)} />
          {type.name}
        </label>
      ))}
    </fieldset>
  );
}

export function Tutorial({ onBack }) {
  return (
    <div className="tutorial-screen" data-testid="tutorial">
      <h2>遊戲教學</h2>
      <ol>
        <li>選角：雙方依「你 1 名、對手 2 名、你 2 名、對手 1 名」各選 3 名車手。</li>
        <li>賽道共 {TRACK_LENGTH} 格，地形決定每格耗多少體力；天氣會再加成。每回合雙方都行動完才判定衝線：只有一方過線就獲勝；同回合都過線比全隊剩餘體力。</li>
        <li>領先位置的車手（領騎）付全額體力，中間與後衛只付一半（捨去）。</li>
        <li>每回合選一個行動：踩踏前進 1–3 格、休息（全隊恢復 3 點）或使用車手技能（每人每場一次）。</li>
        <li>換位不結束回合，每回合可用一次，用來讓體力多的車手去領騎。</li>
        <li>40 回合仍未分出勝負時，位置領先者獲勝；同格比剩餘體力。</li>
      </ol>
      <p className="tutorial-note">數值是本版補上的推定規則，詳見專案 docs/game-rules.md。</p>
      <button type="button" className="menu-button" data-testid="tutorial-back" onClick={onBack}>返回</button>
    </div>
  );
}

/** 本機模式：比賽狀態只在這個瀏覽器分頁，電腦每 0.7 秒走一步。 */
function App() {
  const [screen, setScreen] = useState('menu');
  const [trackType, setTrackType] = useState(loadTrackType);
  const [race, setRace] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!race || race.status !== 'playing' || race.turn !== AI) return undefined;
    const timer = setTimeout(() => setRace((current) => aiStep(current)), AI_TURN_DELAY);
    return () => clearTimeout(timer);
  }, [race]);

  const changeTrackType = (next) => {
    setTrackType(next);
    saveTrackType(next);
  };

  const start = (picks) => {
    setError('');
    setRace(createRace({ picks, trackType, seed: Date.now() }));
    setScreen('game');
  };

  const act = (action) => {
    try {
      setRace(applyAction(race, HUMAN, action));
      setError('');
    } catch (err) {
      if (!(err instanceof RuleError)) throw err;
      setError(err.message);
    }
  };

  const exit = () => {
    setRace(null);
    setError('');
    setScreen('menu');
  };

  if (screen === 'select') {
    return <CharacterSelect onConfirm={start} onBack={() => setScreen('menu')} />;
  }
  if (screen === 'game' && race) {
    return (
      <GameBoard
        race={race}
        onAction={act}
        error={error}
        onExit={exit}
        onPlayAgain={() => setScreen('select')}
      />
    );
  }
  if (screen === 'settings') {
    return (
      <div className="settings-screen" data-testid="settings">
        <h2>遊戲設置</h2>
        <TrackTypePicker value={trackType} onChange={changeTrackType} />
        <button type="button" className="menu-button" data-testid="settings-back" onClick={() => setScreen('menu')}>返回</button>
      </div>
    );
  }
  if (screen === 'tutorial') return <Tutorial onBack={() => setScreen('menu')} />;

  return (
    <div className="menu-screen">
      <h1 className="game-title">風馳電掣</h1>
      <p className="version-number">版本 {VERSION}</p>
      <p className="menu-track">目前賽道：{TRACK_TYPES[trackType].name}</p>
      <div className="menu-options">
        <button type="button" className="menu-button primary" onClick={() => setScreen('select')}>開始新遊戲</button>
        <button type="button" className="menu-button" onClick={() => setScreen('settings')}>遊戲設置</button>
        <button type="button" className="menu-button" onClick={() => setScreen('tutorial')}>遊戲教學</button>
      </div>
    </div>
  );
}

export default App;
