let accessToken = null;
let authVersion = 0;
let unconfirmedCookieBearer = null;

export const getAccessToken = () => accessToken;
export const getAuthVersion = () => authVersion;

// 쿠키는 프로필 확인보다 먼저 바뀐다. 이 bearer는 해당 쿠키의 로그아웃에만 사용한다.
export function noteIssuedCookieBearer(token) {
  unconfirmedCookieBearer = token || null;
}

export function takeIssuedCookieBearer() {
  const token = unconfirmedCookieBearer;
  unconfirmedCookieBearer = null;
  return token;
}

// 이전 로그인 시도의 응답이 현재 세션을 변경하지 못하게 한다.
export const beginAuthChange = () => ++authVersion;

export function setAccessToken(token) {
  accessToken = token || null;
  if (accessToken) unconfirmedCookieBearer = null;
  return beginAuthChange();
}

export const clearToken = () => setAccessToken(null);
