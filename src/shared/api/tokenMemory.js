let accessToken = null;
let authVersion = 0;

export const getAccessToken = () => accessToken;
export const getAuthVersion = () => authVersion;

// 이전 로그인 시도의 응답이 현재 세션을 변경하지 못하게 한다.
export const beginAuthChange = () => ++authVersion;

export function setAccessToken(token) {
  accessToken = token || null;
  return beginAuthChange();
}

export const clearToken = () => setAccessToken(null);
