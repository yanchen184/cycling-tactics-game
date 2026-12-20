import React, { useMemo, useState } from 'react';
import { characterById } from '../game/characters.js';
import {
  AI, FORMATION, HUMAN, MAX_MOVE, MAX_ROUNDS, TERRAINS, TRACK_LENGTH, WEATHERS, legalActions, moveCost,
} from '../game/rules.js';

const WEATHER_ICONS = { sunny: '☀️', headwind: '💨', rain: '🌧️' };
const sum = (values) => values.reduce((total, value) => total + value, 0);

function TrackView({ race }) {
  const squares = race.track.map((terrain, index) => ({ terrain, square: index + 1 }));
  return (
    <div className="track-display" data-testid="track">
      <div className="track-square start" data-testid="track-start">
        <span className="square-number">起點</span>
        {race.teams.map((team, index) => (team.position === 0 ? <TeamMarker key={index} team={index} /> : null))}
      </div>
      {squares.map(({ terrain, square }) => (
        <div key={square} className={`track-square terrain-${terrain}`} data-testid="track-square" title={TERRAINS[terrain].name}>
          <span className="square-number">{square === TRACK_LENGTH ? '終點' : square}</span>
          <span className="square-terrain">{TERRAINS[terrain].name}</span>
          {race.teams.map((team, index) => (team.position === square ? <TeamMarker key={index} team={index} /> : null))}
        </div>
      ))}
    </div>
  );
}

function TeamMarker({ team }) {
  return (
    <span className={`team-marker team-${team}`} data-testid={`team-marker-${team}`}>
      {team === HUMAN ? '我' : '敵'}
    </span>
  );
}

function TeamPanel({ race, index }) {
  const team = race.teams[index];
  const isTurn = race.status === 'playing' && race.turn === index;
  return (
    <section className={`player-formation team-${index} ${isTurn ? 'active' : ''}`} data-testid={`team-${index}`} aria-label={team.name}>
      <h3>
        {team.name}
        <span className="team-position">第 {team.position} 格</span>
      </h3>
      {team.riders.map((rider, slot) => {
        const character = characterById(rider.id);
        const used = team.abilitiesUsed.includes(rider.id);
        return (
          <div
            key={rider.id}
            className={`cyclist-card ${slot === 0 ? 'active' : ''}`}
            data-testid={`rider-${rider.id}`}
            title={`${FORMATION[slot]}・技能${used ? '已用' : '可用'}`}
          >
            <span className="cyclist-name">
              <span className={`formation-badge slot-${slot}`} data-testid={`formation-${rider.id}`}>{FORMATION[slot]}</span>
              {character.name}
            </span>
            <div className="stamina-bar" aria-label={`體力 ${rider.stamina}/${rider.max}`}>
              <div className="stamina-fill" style={{ width: `${(rider.stamina / rider.max) * 100}%` }} />
            </div>
            <span className="cyclist-stamina">{rider.stamina}/{rider.max}</span>
          </div>
        );
      })}
    </section>
  );
}

function ActionPanel({ race, onAction, busy }) {
  const [swapFirst, setSwapFirst] = useState(null);
  const legal = useMemo(() => legalActions(race), [race]);
  const myTurn = race.status === 'playing' && race.turn === HUMAN;
  const team = race.teams[HUMAN];
  const disabled = busy || !myTurn;
  const canMove = (spaces) => legal.some((a) => a.type === 'move' && a.spaces === spaces);
  const canAbility = (riderId) => legal.some((a) => a.type === 'ability' && a.riderId === riderId);

  const send = (action) => {
    setSwapFirst(null);
    onAction(action);
  };
  const pickSwap = (riderId) => {
    if (swapFirst === null) setSwapFirst(riderId);
    else if (swapFirst === riderId) setSwapFirst(null);
    else send({ type: 'swap', a: swapFirst, b: riderId });
  };

  return (
    <div className="action-panel" data-testid="action-panel">
      <h3>你的行動</h3>
      <div className="action-group">
        <span className="action-label">踩踏</span>
        <div className="action-buttons move-grid">
          {Array.from({ length: MAX_MOVE }, (_, i) => i + 1).map((spaces) => (
            <button
              type="button"
              key={spaces}
              className="action-button primary"
              data-testid={`action-move-${spaces}`}
              disabled={disabled || !canMove(spaces)}
              onClick={() => send({ type: 'move', spaces })}
            >
              前進 {spaces} 格・耗 {sum(moveCost(race, HUMAN, spaces))}
            </button>
          ))}
          <button type="button" className="action-button" data-testid="action-rest" disabled={disabled} onClick={() => send({ type: 'rest' })}>
            休息・全隊 +3
          </button>
        </div>
      </div>

      <div className="action-group">
        <span className="action-label">技能（每人每場一次）</span>
        <div className="action-buttons triple skill-grid">
          {team.riders.map((rider) => {
            const { ability, name } = characterById(rider.id);
            return (
              <button
                type="button"
                key={rider.id}
                className="action-button"
                data-testid={`action-ability-${rider.id}`}
                disabled={disabled || !canAbility(rider.id)}
                title={ability.description}
                onClick={() => send({ type: 'ability', riderId: rider.id })}
              >
                <small>{name}</small>
                <strong>{ability.name}</strong>
                <span className="ability-effect" data-testid={`ability-effect-${rider.id}`}>{ability.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="action-group">
        <span className="action-label">
          換位（不結束回合）{swapFirst !== null && `：已選 ${characterById(swapFirst).name}，再選一名隊友`}
        </span>
        <div className="action-buttons triple">
          {team.riders.map((rider, slot) => (
            <button
              type="button"
              key={rider.id}
              className={`action-button ${swapFirst === rider.id ? 'selected' : ''}`}
              data-testid={`action-swap-${rider.id}`}
              aria-pressed={swapFirst === rider.id}
              disabled={disabled || team.swapUsed}
              onClick={() => pickSwap(rider.id)}
            >
              <small>{characterById(rider.id).name}</small>
              <strong>{FORMATION[slot]}</strong>
            </button>
          ))}
        </div>
      </div>
      <p className="action-note">用完技能結束回合・換位每回合一次</p>
    </div>
  );
}

function RaceResult({ race, onPlayAgain, onExit, exitLabel }) {
  const text = race.winner === null ? '雙方平手' : race.winner === HUMAN ? '你贏了！' : '對手獲勝';
  const outcome = race.winner === null ? 'draw' : race.winner === HUMAN ? 'win' : 'loss';
  return (
    <div className="race-result" data-testid="race-result" role="status">
      <h3 className={`result-title ${outcome}`}>{text}</h3>
      <dl className="result-stats">
        <div className="result-stat"><dt>回合</dt><dd>{race.round}</dd></div>
        <div className="result-stat"><dt>{race.teams[HUMAN].name}</dt><dd>第 {race.teams[HUMAN].position} 格</dd></div>
        <div className="result-stat"><dt>{race.teams[AI].name}</dt><dd>第 {race.teams[AI].position} 格</dd></div>
      </dl>
      <div className="action-buttons result-actions">
        {onPlayAgain && (
          <button type="button" className="action-button primary" data-testid="play-again" onClick={onPlayAgain}>再玩一次</button>
        )}
        {onExit && (
          <button type="button" className="action-button" data-testid="exit-to-menu" onClick={onExit}>{exitLabel}</button>
        )}
      </div>
    </div>
  );
}

function turnTextFor(race) {
  if (race.status === 'finished') return '比賽結束';
  if (race.turn === HUMAN) return '輪到你';
  if (race.teams[HUMAN].position >= TRACK_LENGTH) return '你已過線，對手最後一步…';
  return '對手行動中…';
}

/** 比賽畫面只負責顯示與送出行動；狀態由本機或服務端決定。 */
function GameBoard({
  race, onAction, busy = false, error = '', onExit, onPlayAgain, exitLabel = '返回選單', leaveLabel = '離開比賽',
}) {
  const turnText = turnTextFor(race);
  return (
    <div className="game-board" data-testid="game-board">
      <header className="game-header">
        <span className="header-chip" data-testid="round">第 {Math.min(race.round, MAX_ROUNDS)}/{MAX_ROUNDS} 回合</span>
        <span className={`header-chip weather-${race.weather}`} data-testid="weather" title={WEATHERS[race.weather].description}>
          <span aria-hidden="true">{WEATHER_ICONS[race.weather]}</span> {WEATHERS[race.weather].name}
        </span>
        <span className={`header-chip turn ${race.status === 'playing' && race.turn === HUMAN ? 'mine' : ''}`} data-testid="turn-indicator" aria-live="polite">
          {turnText}
        </span>
        {onExit && race.status === 'playing' && (
          <button type="button" className="header-chip leave" data-testid="leave-race" onClick={onExit}>{leaveLabel}</button>
        )}
      </header>

      <TrackView race={race} />
      {error && <p className="game-error" role="alert" data-testid="game-error">{error}</p>}

      <div className="formations">
        <TeamPanel race={race} index={HUMAN} />
        <TeamPanel race={race} index={AI} />
      </div>

      {race.status === 'finished'
        ? <RaceResult race={race} onPlayAgain={onPlayAgain} onExit={onExit} exitLabel={exitLabel} />
        : <ActionPanel race={race} onAction={onAction} busy={busy} />}

      <details className="game-log" aria-label="比賽紀錄">
        <summary>比賽紀錄</summary>
        {race.log.slice(-8).reverse().map((line, index) => (
          <div key={`${race.log.length - index}`} className="log-entry">{line}</div>
        ))}
      </details>
    </div>
  );
}

export default GameBoard;
