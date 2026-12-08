import React, { useState } from 'react';
import CharacterSelect from '../components/CharacterSelect';
import GameBoard from '../components/GameBoard';
import { TrackTypePicker } from '../components/App';
import { useLobby } from './LobbyProvider';
import { LOBBY_ORIGIN } from './lobbyClient';

/** 大廳模式：選角與賽道送服務端開賽，之後每個行動都由服務端判定並回傳最新比賽。錯誤訊息由帳號列顯示。 */
export default function LobbyGame() {
  const { status, race, busy, startRace, act } = useLobby();
  const [choosing, setChoosing] = useState(false);
  const [trackType, setTrackType] = useState('random');

  if (status !== 'signed-in') return null;

  if (choosing || !race) {
    return (
      <CharacterSelect
        busy={busy}
        onBack={race ? () => setChoosing(false) : null}
        onConfirm={async (picks) => {
          await startRace({ picks, trackType });
          setChoosing(false);
        }}
      >
        <TrackTypePicker value={trackType} onChange={setTrackType} />
      </CharacterSelect>
    );
  }

  return (
    <GameBoard
      race={race}
      busy={busy}
      onAction={act}
      onPlayAgain={() => setChoosing(true)}
      onExit={() => window.location.assign(LOBBY_ORIGIN)}
      exitLabel="回遊戲大廳"
      leaveLabel="回遊戲大廳"
    />
  );
}
