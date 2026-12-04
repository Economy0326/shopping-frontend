import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { AuthAPI } from "features/auth/api/auth.api";
import UsersAPI from "features/users/api/users.api";
import { beginAuthChange, clearToken, getAccessToken, getAuthVersion, setAccessToken } from "shared/api/tokenMemory";
import { authEvents } from "shared/api/authEvents";
import { pickData } from "shared/api/pickers";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

async function verifiedSession(token, version) {
  if (!token || version !== getAuthVersion()) return null;
  const user = await UsersAPI.me({
    silentAuth: true,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (user?.id == null) throw new Error("사용자 정보를 확인할 수 없습니다.");
  return { user, token };
}

async function restoreSession(version) {
  const token = getAccessToken() || pickData(await AuthAPI.refresh())?.accessToken;
  return verifiedSession(token, version);
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const bootstrap = useRef(null);
  const mounted = useRef(false);
  const isCurrent = useCallback(version => mounted.current && getAuthVersion() === version, []);

  useEffect(() => {
    mounted.current = true;
    const off = authEvents.on("AUTH_REQUIRED", () => {
      setUser(null);
      setReady(true);
      setLoading(false);
      setAuthRequired(true);
      toast.info("세션이 만료되었습니다. 다시 로그인해주세요.");
    });
    const offAdmin = authEvents.on("ADMIN_DENIED", () => {
      setUser(current => current?.role?.toLowerCase() === "admin" ? { ...current, role: "user" } : current);
    });
    // StrictMode에서 효과가 다시 실행되어도 같은 갱신 요청을 기다린다.
    if (!bootstrap.current) {
      const version = getAuthVersion();
      bootstrap.current = { version, pending: restoreSession(version).catch(() => null) };
    }
    const { version, pending } = bootstrap.current;
    let active = true;
    pending.then(session => {
      if (!active) return;
      bootstrap.current = null;
      if (!isCurrent(version)) return;
      setAccessToken(session?.token);
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      active = false;
      mounted.current = false;
      off();
      offAdmin();
    };
  }, [isCurrent]);

  const authenticate = useCallback(async (method, credentials) => {
    const { email, password } = credentials;
    if (!email || !password) return { ok: false };
    let version = beginAuthChange();
    setLoading(true);
    try {
      const payload = pickData(await method({ email, password }));
      if (!isCurrent(version)) return { ok: false };
      // 쿠키가 교체된 뒤 확인한 프로필과 액세스 토큰을 함께 적용한다.
      version = clearToken();
      setUser(null);
      const session = await verifiedSession(payload?.accessToken, version);
      if (!session) throw new Error("로그인 정보를 확인할 수 없습니다.");
      if (!isCurrent(version)) return { ok: false };
      setAuthRequired(false);
      version = setAccessToken(session.token);
      setUser(session.user);
      return { ok: true };
    } catch (error) {
      if (!isCurrent(version)) return { ok: false };
      return { ok: false, error };
    } finally {
      if (isCurrent(version)) {
        setLoading(false);
        setReady(true);
      }
    }
  }, [isCurrent]);

  const login = useCallback(credentials => authenticate(AuthAPI.login, credentials), [authenticate]);
  const register = useCallback(credentials => authenticate(AuthAPI.register, credentials), [authenticate]);

  const logout = useCallback(async () => {
    const token = getAccessToken();
    const version = clearToken();
    setUser(null);
    setAuthRequired(false);
    setLoading(false);
    setReady(true);
    navigate("/");
    try {
      await AuthAPI.logout(token);
    } catch {
      if (isCurrent(version)) toast.error("서버 로그아웃을 확인할 수 없습니다. 연결 상태를 확인해주세요.");
    }
  }, [isCurrent, navigate]);

  const updateProfile = useCallback(async payload => {
    const version = getAuthVersion();
    let updated;
    try {
      updated = await UsersAPI.updateProfile(payload);
    } catch (error) {
      if (!isCurrent(version)) return false;
      throw error;
    }
    if (!isCurrent(version) || !user || updated?.id !== user.id) return false;
    setUser(current => current?.id === updated.id ? { ...updated, role: current.role } : current);
    return true;
  }, [isCurrent, user]);

  const value = useMemo(() => ({
    user, ready, loading, authRequired, setAuthRequired, login, register, logout, updateProfile,
  }), [user, ready, loading, authRequired, login, register, logout, updateProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
