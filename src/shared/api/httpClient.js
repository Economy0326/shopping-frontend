import axiosLib from "axios";
import { API_ROOT } from "shared/config/env";
import { getAccessToken, getAuthVersion, clearToken } from "shared/api/tokenMemory";
import { authEvents } from "shared/api/authEvents";
import { AUTH } from "shared/api/endpoints";

export const api = axiosLib.create({
  baseURL: API_ROOT,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

const cookiePaths = new Set([AUTH.LOGIN, AUTH.REGISTER, AUTH.REFRESH, AUTH.LOGOUT]);

function isPublicRequest(config) {
  if (cookiePaths.has(config.url)) return true;
  return config.method?.toLowerCase() === "get" &&
    /^\/(products|categories|notices|system\/policies)(\/|$)/.test(config.url);
}

function sessionChanged() {
  return Object.assign(new Error("로그인 상태가 변경되었습니다."), { code: "SESSION_CHANGED" });
}

function belongsToPreviousSession(config) {
  return config && config.authVersion !== getAuthVersion() && !isPublicRequest(config);
}

api.interceptors.request.use((config) => {
  if (belongsToPreviousSession(config)) {
    throw sessionChanged();
  }
  const token = config.authVersion === getAuthVersion() ? getAccessToken() : null;
  if (config.requireAccessToken && !token) {
    throw Object.assign(new Error("다시 로그인해주세요."), { code: "AUTH_REQUIRED" });
  }

  config.headers = config.headers ?? {};
  if (token && !cookiePaths.has(config.url) && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData) delete config.headers["Content-Type"];

  return config;
});

api.interceptors.response.use(
  response => {
    if (belongsToPreviousSession(response.config)) throw sessionChanged();
    return response;
  },
  error => {
    const config = error.config;
    if (belongsToPreviousSession(config)) return Promise.reject(sessionChanged());
    const currentRequest = config?.headers?.Authorization &&
      config.authVersion === getAuthVersion() && !config.silentAuth && !isPublicRequest(config);
    const code = error.response?.data?.error?.code;
    const wrongPassword = config?.url === AUTH.PW_CHANGE && code === "AUTH_INVALID_CREDENTIALS";
    if (currentRequest && error.response?.status === 401 && !wrongPassword) {
      // 같은 자격으로 보낸 다른 요청의 401은 이전 세션의 응답으로 처리한다.
      clearToken();
      authEvents.emit("AUTH_REQUIRED");
    } else if (currentRequest && error.response?.status === 403 && code === "ADMIN_ONLY") {
      authEvents.emit("ADMIN_DENIED");
    }
    return Promise.reject(error);
  }
);
