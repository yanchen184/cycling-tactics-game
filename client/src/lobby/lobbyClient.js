export const LOBBY_GAME_ID = 'cycling-tactics';
export const LOBBY_ORIGIN = (process.env.REACT_APP_LOBBY_ORIGIN || 'https://game.yanchen.app').replace(/\/+$/, '');
export const CYCLING_TACTICS_API = (process.env.REACT_APP_CYCLING_TACTICS_API || '').replace(/\/+$/, '');

export class LobbyApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'LobbyApiError';
    this.status = status;
  }
}

let sdkPromise = null;

/** 大廳 SDK 由大廳網站提供，不打包進遊戲；載入失敗時下次再試。 */
function loadSdk() {
  if (!sdkPromise) {
    sdkPromise = import(/* webpackIgnore: true */ `${LOBBY_ORIGIN}/sdk/yc-game-auth.js`).catch((error) => {
      sdkPromise = null;
      throw error;
    });
  }
  return sdkPromise;
}

export async function lobbySession() {
  const sdk = await loadSdk();
  const { user } = await sdk.session();
  return user ?? null;
}

export async function goToLobbyLogin() {
  const sdk = await loadSdk();
  window.location.assign(sdk.loginUrl(window.location.href));
}

export async function lobbyLogout() {
  const sdk = await loadSdk();
  await sdk.logout();
}

async function call(path, { method = 'GET', body } = {}) {
  const sdk = await loadSdk();
  const { ticket } = await sdk.ticket(LOBBY_GAME_ID);
  const headers = { authorization: `Bearer ${ticket}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${CYCLING_TACTICS_API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new LobbyApiError(response.status, data.error || `伺服器回應 ${response.status}`);
  return data;
}

export const fetchMe = () => call('/api/me');
export const newRace = (setup) => call('/api/races', { method: 'POST', body: setup });
export const sendAction = (raceId, action) => call('/api/races/current/actions', { method: 'POST', body: { raceId, action } });

export function describeError(error) {
  if (error instanceof LobbyApiError) return error.message;
  if (error?.status === 401) return '請先登入遊戲王大廳';
  return '無法連線到大廳或風馳電掣伺服器，請稍後再試';
}
