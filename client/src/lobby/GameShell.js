import React, { useEffect, useState } from 'react';
import App from '../components/App';
import { LobbyProvider } from './LobbyProvider';
import LobbyAccountBar from './LobbyAccountBar';
import LobbyGame from './LobbyGame';
import { CYCLING_TACTICS_API } from './lobbyClient';

/** 有設定服務端時預設大廳帳號模式（大廳卡片直接開網站根目錄），`#local` 是本機模式。 */
export const modeFor = (hash, apiConfigured) => (apiConfigured && hash !== '#local' ? 'lobby' : 'local');

const currentMode = () => modeFor(window.location.hash, Boolean(CYCLING_TACTICS_API));

function ModeTabs({ mode }) {
  return (
    <nav className="mode-tabs" aria-label="遊玩模式">
      <a href="#local" data-testid="mode-local" aria-current={mode === 'local' ? 'page' : undefined}>本機遊玩</a>
      <a href="#lobby" data-testid="mode-lobby" aria-current={mode === 'lobby' ? 'page' : undefined}>大廳帳號</a>
    </nav>
  );
}

/** 沒設定 REACT_APP_CYCLING_TACTICS_API 時只有本機模式。 */
export default function GameShell() {
  const [mode, setMode] = useState(currentMode);

  useEffect(() => {
    const onHashChange = () => setMode(currentMode());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const tabs = CYCLING_TACTICS_API ? <ModeTabs mode={mode} /> : null;

  return (
    <div className="App">
      {mode === 'lobby' ? (
        <LobbyProvider key="lobby">
          <div className="app-toolbar">{tabs}<LobbyAccountBar /></div>
          <LobbyGame />
        </LobbyProvider>
      ) : (
        <div key="local">
          {tabs && <div className="app-toolbar">{tabs}</div>}
          <App />
        </div>
      )}
    </div>
  );
}
