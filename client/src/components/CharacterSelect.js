import React, { useEffect, useState } from 'react';
import { CHARACTERS } from '../game/characters.js';
import { DRAFT_ORDER, HUMAN, aiDraftPick } from '../game/rules.js';

export const AI_DRAFT_DELAY = 600;

/**
 * 1-2-2-1 選角。電腦的選擇用與服務端相同的偏好清單（aiDraftPick），
 * 因此畫面顯示的對手車隊就是開賽後的對手車隊。完成後回傳玩家依序選的三名車手。
 */
function CharacterSelect({ onConfirm, onBack, busy = false, children }) {
  const [order, setOrder] = useState([]);
  const done = order.length >= DRAFT_ORDER.length;
  const turn = done ? null : DRAFT_ORDER[order.length];

  useEffect(() => {
    if (done || turn === HUMAN) return undefined;
    const timer = setTimeout(() => setOrder((current) => [...current, aiDraftPick(current)]), AI_DRAFT_DELAY);
    return () => clearTimeout(timer);
  }, [done, turn, order.length]);

  const pickedBy = (id) => {
    const index = order.indexOf(id);
    return index < 0 ? null : DRAFT_ORDER[index];
  };
  const humanPicks = order.filter((_, index) => DRAFT_ORDER[index] === HUMAN);

  const choose = (id) => {
    if (turn !== HUMAN || order.includes(id)) return;
    setOrder((current) => [...current, id]);
  };

  const info = done
    ? '選擇完成！'
    : `第 ${order.length + 1} 輪選擇: ${turn === HUMAN ? '您的選擇' : '對手選擇'}`;

  return (
    <div className="character-select-screen">
      <h2>選擇角色</h2>
      <p className="selection-info" data-testid="draft-status" aria-live="polite">{info}</p>
      {children}
      <div className="character-grid">
        {CHARACTERS.map((character) => {
          const owner = pickedBy(character.id);
          const selectable = turn === HUMAN && owner === null;
          return (
            <button
              type="button"
              key={character.id}
              className={`character-card ${owner === null ? '' : `selected picked-${owner === HUMAN ? 'me' : 'ai'}`}`}
              data-testid={`draft-card-${character.id}`}
              disabled={!selectable}
              onClick={() => choose(character.id)}
            >
              <div className="character-image">{character.name.charAt(0)}</div>
              <div className="character-name">{character.name}</div>
              <div className="character-type">{character.type}・體力 {character.stamina}</div>
              <div className="character-ability">
                <strong>{character.ability.name}</strong>：{character.ability.description}
              </div>
              <div className="selection-status">{owner === null ? '' : `${owner === HUMAN ? '您' : '對手'}的選擇`}</div>
            </button>
          );
        })}
      </div>

      <div className="selection-controls">
        {onBack && <button type="button" className="menu-button" data-testid="draft-back" onClick={onBack}>返回</button>}
        {done && (
          <>
            <button type="button" className="menu-button" data-testid="draft-reset" onClick={() => setOrder([])}>重新選擇</button>
            <button
              type="button"
              className="menu-button primary"
              data-testid="draft-confirm"
              disabled={busy}
              onClick={() => onConfirm(humanPicks)}
            >
              開始遊戲
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default CharacterSelect;
