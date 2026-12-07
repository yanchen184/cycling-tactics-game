import { defineConfig } from '@playwright/test';
import {
  API_ORIGIN,
  API_PORT,
  GAME_BASE,
  GAME_ORIGIN,
  GAME_PORT,
  LOBBY_DIR,
  LOBBY_ORIGIN,
  LOBBY_PORT,
  LOBBY_STATE,
} from '../../tests/lobby/lobbyTarget.mjs';

export default defineConfig({
  testDir: '.',
  testMatch: '*.ui.mjs',
  timeout: 600_000,
  workers: 1,
  reporter: 'list',
  outputDir: '../node_modules/.cache/lobby-ui/results',
  use: {
    baseURL: GAME_BASE,
    actionTimeout: 30_000,
    viewport: { width: 1280, height: 900 },
    locale: 'zh-TW',
  },
  webServer: [
    {
      command: `node -e "require('fs').rmSync(process.argv[1], { recursive: true, force: true })" "${LOBBY_STATE}" && npx wrangler dev --port ${LOBBY_PORT} --local-upstream localhost:${LOBBY_PORT} --inspector-port 9231 --persist-to "${LOBBY_STATE}"`,
      cwd: LOBBY_DIR,
      url: `${LOBBY_ORIGIN}/api/session`,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `node server/dev/localServer.mjs ${API_PORT} ${LOBBY_ORIGIN} ${GAME_ORIGIN}`,
      cwd: '../..',
      url: `${API_ORIGIN}/api/me`,
      reuseExistingServer: false,
    },
    {
      command: 'npx react-scripts start',
      cwd: '..',
      url: GAME_BASE,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        BROWSER: 'none',
        PORT: String(GAME_PORT),
        REACT_APP_LOBBY_ORIGIN: LOBBY_ORIGIN,
        REACT_APP_CYCLING_TACTICS_API: API_ORIGIN,
      },
    },
  ],
});
