import { request } from "shared/api/request";
import { AUTH } from "shared/api/endpoints";
import { getAuthVersion } from "shared/api/tokenMemory";

// 화면이 바뀌어도 브라우저는 Set-Cookie를 적용하므로 응답 순서를 보장한다.
let cookieWrite = Promise.resolve();
let pendingRefresh = null;
function postWithCookie(path, options = {}) {
  const pending = cookieWrite.then(() => request(path, { ...options, method: "POST" }));
  cookieWrite = pending.catch(() => {});
  return pending;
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
    return postWithCookie(AUTH.LOGOUT, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
  changePassword(payload) {
    return request(AUTH.PW_CHANGE, { method: "POST", body: payload, requireAccessToken: true });
  },
};
