import { request } from "shared/api/request";
import { AUTH } from "shared/api/endpoints";
import { getAuthVersion, noteIssuedCookieBearer, takeIssuedCookieBearer } from "shared/api/tokenMemory";
import { pickData } from "shared/api/pickers";

// 화면이 바뀌어도 브라우저는 Set-Cookie를 적용하므로 응답 순서를 보장한다.
let cookieWrite = Promise.resolve();
let pendingRefresh = null;
function enqueueCookieWrite(operation) {
  const pending = cookieWrite.then(operation);
  cookieWrite = pending.then(() => {}, () => {});
  return pending;
}

function postWithCookie(path, options = {}) {
  return enqueueCookieWrite(async () => {
    const response = await request(path, { ...options, method: "POST" });
    noteIssuedCookieBearer(pickData(response)?.accessToken);
    return response;
  });
}

export const AuthAPI = {
  login(credentials) {
    return postWithCookie(AUTH.LOGIN, { body: credentials });
  },
  register(credentials) {
    return postWithCookie(AUTH.REGISTER, { body: credentials });
  },
  refresh() {
    const version = getAuthVersion();
    if (pendingRefresh?.version === version) return pendingRefresh.promise;
    const promise = postWithCookie(AUTH.REFRESH, { silentAuth: true }).finally(() => {
      if (pendingRefresh?.version === version) pendingRefresh = null;
    });
    pendingRefresh = { version, promise };
    return promise;
  },
  logout(token) {
    return enqueueCookieWrite(() => {
      const cookieBearer = takeIssuedCookieBearer() || token;
      return request(AUTH.LOGOUT, {
        method: "POST",
        headers: cookieBearer ? { Authorization: `Bearer ${cookieBearer}` } : {},
      });
    });
  },
  changePassword(payload) {
    return request(AUTH.PW_CHANGE, { method: "POST", body: payload, requireAccessToken: true });
  },
};
