import { fileURLToPath } from 'node:url';

/**
 * 大廳帳號實測的位置：game-lobby Worker（wrangler dev）、本機服務端（server/dev/localServer.mjs）、遊戲頁。
 * 大廳跑在 localhost 時 cookie 不帶 Domain，遊戲頁與大廳都在 localhost 才帶得到。
 * LOBBY_DIR 是 game-lobby 的 checkout（需先 npm ci）；大廳資料寫在 LOBBY_STATE，每次實測前清空。
 */
export const LOBBY_PORT = 8801;
export const LOBBY_ORIGIN = `http://localhost:${LOBBY_PORT}`;
export const LOBBY_DIR = process.env.LOBBY_DIR || 'C:/Users/user/workspace/game-lobby';
export const LOBBY_STATE = fileURLToPath(new URL('../../client/node_modules/.cache/lobby-ui/lobby-state', import.meta.url));
export const API_PORT = 8798;
export const API_ORIGIN = `http://localhost:${API_PORT}`;
export const GAME_PORT = 3177;
export const GAME_ORIGIN = `http://localhost:${GAME_PORT}`;
export const GAME_BASE = `${GAME_ORIGIN}/`;
export const SCREENSHOT_DIR = fileURLToPath(new URL('../../docs/screenshots/lobby-sso', import.meta.url));
