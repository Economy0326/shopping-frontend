import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { toast } from "react-toastify";
import { AuthProvider, useAuth } from "./AuthContext";
import { AuthAPI } from "features/auth/api/auth.api";
import { api } from "shared/api/httpClient";
import { request } from "shared/api/request";
import { clearToken, getAccessToken, setAccessToken } from "shared/api/tokenMemory";
import HeaderUnified from "ui/components/HeaderUnified";
import AdminGuard from "features/admin/routes/AdminGuard";
import PasswordResetRequestPage from "features/auth/pages/PasswordResetRequestPage";
import PasswordChangePage from "features/mypage/pages/PasswordChangePage";

jest.mock("axios", () => require("../../../../node_modules/axios/dist/browser/axios.cjs"), { virtual: true });
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/admin" }),
  Navigate: () => <span>redirected</span>,
  Link: ({ to, children }) => <a href={to}>{children}</a>,
}), { virtual: true });
jest.mock("react-toastify", () => ({ toast: { info: jest.fn(), error: jest.fn(), success: jest.fn() } }));

let auth;
const userA = { id: 1, role: "admin", displayName: "First" };
const userB = { id: 2, role: "user", displayName: "Second" };
const credentials = { email: "fixture@example.test", password: "fixture" };
const transport = jest.fn();

function Probe() {
  auth = useAuth();
  return <>
    <output>{auth.ready ? auth.user?.displayName ?? "guest" : "booting"}</output>
    <HeaderUnified />
    <AdminGuard><h1>admin area</h1></AdminGuard>
  </>;
}

const mount = () => render(<StrictMode><AuthProvider><Probe /></AuthProvider></StrictMode>);
const reply = data => ({ status: 200, data: { data } });
function rejectRequest(config, status = 401, code = "AUTH_REQUIRED") {
  return Promise.reject({ config, response: { status, data: { error: { code } } } });
}
function pending() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
const calls = path => transport.mock.calls.filter(([config]) => config.url === path);
function defaultResponse(config) {
  switch (config.url) {
    case "/users/me": return reply(config.headers.Authorization === "Bearer token-b" ? userB : userA);
    case "/auth/login":
    case "/auth/register": return reply({ accessToken: "token-b" });
    case "/auth/logout": return reply(true);
    case "/auth/refresh": return rejectRequest(config, 401, "AUTH_REFRESH_MISSING");
    default: throw new Error(`Unexpected fixture route ${config.url}`);
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  clearToken();
  api.defaults.adapter = async config => ({ config, ...await transport(config) });
  transport.mockImplementation(defaultResponse);
});

it("shares a pending refresh only within one auth version and releases it after success or failure", async () => {
  const first = pending();
  const second = pending();
  transport.mockImplementationOnce(() => first.promise)
    .mockImplementationOnce(config => second.promise.then(() => rejectRequest(config)))
    .mockImplementationOnce(() => reply({ accessToken: "fresh" }));
  const old = AuthAPI.refresh();
  expect(AuthAPI.refresh()).toBe(old);
  await waitFor(() => expect(calls("/auth/refresh")).toHaveLength(1));

  clearToken();
  const next = AuthAPI.refresh();
  expect(next).not.toBe(old);
  expect(AuthAPI.refresh()).toBe(next);
  first.resolve(reply({ accessToken: "previous" }));
  await old;
  await waitFor(() => expect(calls("/auth/refresh")).toHaveLength(2));
  expect(AuthAPI.refresh()).toBe(next);
  second.resolve();
  await expect(next).rejects.toMatchObject({ response: { status: 401 } });

  await expect(AuthAPI.refresh()).resolves.toEqual({ data: { accessToken: "fresh" } });
  transport.mockImplementationOnce(() => reply({ accessToken: "after-success" }));
  await expect(AuthAPI.refresh()).resolves.toEqual({ data: { accessToken: "after-success" } });
  expect(calls("/auth/refresh")).toHaveLength(4);
});

it("coalesces StrictMode rotation and verifies the candidate before exposing the admin UI", async () => {
  const refresh = pending();
  const me = pending();
  transport.mockImplementation(config => config.url === "/auth/refresh" ? refresh.promise : me.promise);
  mount();
  await waitFor(() => expect(calls("/auth/refresh")).toHaveLength(1));
  expect(screen.queryByText("admin area")).toBeNull();
  await act(async () => refresh.resolve(reply({ accessToken: "token-a" })));
  expect(calls("/users/me")).toHaveLength(1);
  expect(getAccessToken()).toBeNull();
  await act(async () => me.resolve(reply(userA)));
  expect(await screen.findByText("admin area")).toBeTruthy();
  expect(getAccessToken()).toBe("token-a");
  expect(calls("/auth/refresh")).toHaveLength(1);
});

it("finishes a missing-cookie bootstrap as guest silently, without an anonymous profile call", async () => {
  mount();
  await screen.findByText("guest");
  expect(calls("/auth/refresh")).toHaveLength(1);
  expect(calls("/users/me")).toHaveLength(0);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(toast.info).not.toHaveBeenCalled();
});

it.each(["login", "register"])("serializes %s and logout cookie responses and discards the superseded session", async method => {
  mount();
  await screen.findByText("guest");
  const issue = pending();
  transport.mockImplementation(config => config.url === "/auth/" + method ? issue.promise : defaultResponse(config));
  let signing;
  let signingOut;
  act(() => { signing = auth[method](credentials); });
  await waitFor(() => expect(calls("/auth/" + method)).toHaveLength(1));
  act(() => { signingOut = auth.logout(); });
  expect(calls("/auth/logout")).toHaveLength(0);
  await act(async () => {
    issue.resolve(reply({ accessToken: "token-b" }));
    await Promise.all([signing, signingOut]);
  });
  expect(calls("/auth/logout")).toHaveLength(1);
  expect(calls("/users/me")).toHaveLength(0);
  expect(getAccessToken()).toBeNull();
  expect(screen.getByText("guest")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("ignores a bootstrap rotation received after logout", async () => {
  const refresh = pending();
  transport.mockImplementation(config => config.url === "/auth/refresh" ? refresh.promise : defaultResponse(config));
  mount();
  await waitFor(() => expect(calls("/auth/refresh")).toHaveLength(1));
  let logout;
  act(() => { logout = auth.logout(); });
  await act(async () => {
    refresh.resolve(reply({ accessToken: "token-a" }));
    await logout;
  });
  expect(calls("/users/me")).toHaveLength(0);
  expect(getAccessToken()).toBeNull();
  expect(screen.getByText("guest")).toBeTruthy();
});

it.each([
  ["successful replacement login", true, null, "token-b"],
  ["failed replacement login", false, null, "token-a"],
  ["successful login then failed registration", true, "failure", "token-b"],
  ["successful login then successful registration", true, "success", "token-c"],
])("logs out the last cookie issued by this tab after %s and reloads signed out", async (_, loginSucceeds, registration, target) => {
  let cookie = "token-a";
  setAccessToken(cookie);
  const login = pending();
  const logoutHeaders = [];
  transport.mockImplementation(async config => {
    switch (config.url) {
      case "/auth/login":
        await login.promise;
        if (!loginSucceeds) return rejectRequest(config, 401, "AUTH_INVALID_CREDENTIALS");
        cookie = "token-b";
        return reply({ accessToken: cookie });
      case "/auth/register":
        if (registration === "failure") return rejectRequest(config, 409, "AUTH_EMAIL_EXISTS");
        cookie = "token-c";
        return reply({ accessToken: cookie });
      case "/auth/logout":
        logoutHeaders.push(config.headers.Authorization);
        if (config.headers.Authorization === `Bearer ${cookie}`) cookie = null;
        return reply(true);
      case "/auth/refresh":
        return cookie ? reply({ accessToken: cookie }) : rejectRequest(config, 401, "AUTH_REFRESH_MISSING");
      default:
        return defaultResponse(config);
    }
  });
  const page = mount();
  await screen.findByText("First");
  let signIn;
  let register;
  let signOut;
  act(() => { signIn = auth.login(credentials); });
  await waitFor(() => expect(calls("/auth/login")).toHaveLength(1));
  act(() => {
    if (registration) register = auth.register(credentials);
    signOut = auth.logout();
  });
  expect(calls("/auth/logout")).toHaveLength(0);
  await act(async () => {
    login.resolve();
    await Promise.all([signIn, register, signOut]);
  });
  expect(logoutHeaders).toEqual([`Bearer ${target}`]);
  expect(getAccessToken()).toBeNull();
  page.unmount();
  mount();
  await screen.findByText("guest");
  expect(calls("/auth/refresh")).toHaveLength(1);
  expect(calls("/users/me")).toHaveLength(1);
});

it("ignores login profile verification that completes after logout", async () => {
  mount();
  await screen.findByText("guest");
  const me = pending();
  transport.mockImplementation(config => config.url === "/users/me" ? me.promise : defaultResponse(config));
  let signing;
  act(() => { signing = auth.login(credentials); });
  await waitFor(() => expect(calls("/users/me")).toHaveLength(1));
  await act(async () => { await auth.logout(); });
  await act(async () => {
    me.resolve(reply(userA));
    expect(await signing).toEqual({ ok: false });
  });
  expect(getAccessToken()).toBeNull();
  expect(screen.queryByText("admin area")).toBeNull();
});

it("ignores an old protected 401 and profile save after signing into another account", async () => {
  setAccessToken("token-a");
  mount();
  await screen.findByText("admin area");
  const save = pending();
  const read = pending();
  const order = pending();
  transport.mockImplementation(config => {
    if (config.url === "/users/me/profile") return save.promise;
    if (config.url === "/admin/orders") return read.promise.then(() => rejectRequest(config));
    if (config.url === "/orders") return order.promise;
    return defaultResponse(config);
  });
  const saved = auth.updateProfile({ name: "Changed" });
  const readResult = request("/admin/orders").catch(error => error);
  const orderResult = request("/orders").catch(error => error);
  await waitFor(() => expect(calls("/admin/orders")).toHaveLength(1));
  await act(async () => { expect((await auth.register(credentials)).ok).toBe(true); });
  await act(async () => {
    save.resolve(reply({ ...userA, displayName: "Changed" }));
    read.resolve();
    order.resolve(reply([{ id: "old-order" }]));
    expect(await readResult).toMatchObject({ code: "SESSION_CHANGED" });
    expect(await orderResult).toMatchObject({ code: "SESSION_CHANGED" });
    expect(await saved).toBe(false);
  });
  expect(screen.getByText("Second")).toBeTruthy();
  expect(screen.queryByText("admin area")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(getAccessToken()).toBe("token-b");
});

it("expires only once for simultaneous protected 401s, including the fallback guard code, without replaying a mutation", async () => {
  setAccessToken("token-a");
  mount();
  await screen.findByText("admin area");
  const gate = pending();
  transport.mockImplementation(config => gate.promise.then(() => rejectRequest(config, 401, "INTERNAL_ERROR")));
  const attempts = Promise.allSettled([
    request("/orders", { method: "POST", body: {} }),
    request("/users/me"),
  ]);
  await waitFor(() => expect(calls("/orders")).toHaveLength(1));
  await act(async () => { gate.resolve(); await attempts; });
  expect(screen.getByRole("dialog", { name: "로그인" })).toBeTruthy();
  expect(screen.queryByText("admin area")).toBeNull();
  expect(getAccessToken()).toBeNull();
  expect(toast.info).toHaveBeenCalledTimes(1);
  expect(calls("/orders")).toHaveLength(1);
  expect(calls("/auth/refresh")).toHaveLength(0);
});

it("reopens the login dialog after expiry and reauthenticates once without saving the token to browser storage", async () => {
  setAccessToken("token-a");
  mount();
  await screen.findByText("admin area");
  transport.mockImplementationOnce(config => rejectRequest(config));
  await act(async () => { await expect(request("/orders")).rejects.toBeDefined(); });
  const dialog = screen.getByRole("dialog", { name: "로그인" });
  expect(within(dialog).queryByText("FORGOT PASSWORD")).toBeNull();
  fireEvent.change(within(dialog).getByPlaceholderText("EMAIL"), { target: { value: credentials.email } });
  fireEvent.change(within(dialog).getByPlaceholderText("PW"), { target: { value: credentials.password } });
  fireEvent.click(within(dialog).getByRole("button", { name: "LOGIN" }));
  await screen.findByText("Second");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(calls("/auth/login")).toHaveLength(1);
  expect(getAccessToken()).toBe("token-b");
  expect(JSON.stringify([localStorage, sessionStorage])).not.toContain("token-b");
});

it("retains the bearer on guest lookup and expires it when the order guard rejects it", async () => {
  setAccessToken("token-a");
  mount();
  await screen.findByText("admin area");
  transport.mockImplementation(config => rejectRequest(config, 401, "AUTH_REQUIRED"));
  await act(async () => { await expect(request("/orders/guest/lookup", { method: "POST" })).rejects.toBeDefined(); });
  expect(calls("/orders/guest/lookup")[0][0].headers.Authorization).toBe("Bearer token-a");
  expect(screen.getByRole("dialog", { name: "로그인" })).toBeTruthy();
  expect(getAccessToken()).toBeNull();
});

it("displays disabled recovery without an email submission, while signed-in password change requires the current password", async () => {
  setAccessToken("token-a");
  render(<AuthProvider><Probe /><PasswordChangePage /><PasswordResetRequestPage /></AuthProvider>);
  await screen.findByText("admin area");
  expect(screen.getByText("현재 이메일을 통한 비밀번호 재설정은 제공하지 않습니다.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "메일 받기" })).toBeNull();
  const change = screen.getByRole("button", { name: "변경하기" });
  fireEvent.change(screen.getByLabelText("새 비밀번호"), { target: { value: "next-fixture" } });
  fireEvent.change(screen.getByLabelText("새 비밀번호 확인"), { target: { value: "next-fixture" } });
  expect(change.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("현재 비밀번호"), { target: { value: "prior-fixture" } });
  transport.mockImplementationOnce(() => reply(true));
  fireEvent.click(change);
  await screen.findByText(/비밀번호가 변경되었습니다/);
  expect(calls("/auth/change-password")).toHaveLength(1);
  expect(getAccessToken()).toBe("token-a");
});

it("preserves session for wrong password, public errors and ordinary 403, and only removes admin access for ADMIN_ONLY", async () => {
  setAccessToken("token-a");
  mount();
  await screen.findByText("admin area");
  for (const [path, status, code] of [
    ["/auth/change-password", 401, "AUTH_INVALID_CREDENTIALS"],
    ["/auth/login", 401, "AUTH_INVALID_CREDENTIALS"],
    ["/products", 401, "AUTH_REQUIRED"],
    ["/admin/orders", 403, "FORBIDDEN"],
  ]) {
    transport.mockImplementation(config => rejectRequest(config, status, code));
    await act(async () => { await expect(request(path)).rejects.toBeDefined(); });
    expect(screen.getByText("admin area")).toBeTruthy();
    expect(getAccessToken()).toBe("token-a");
  }
  transport.mockImplementation(config => rejectRequest(config, 403, "ADMIN_ONLY"));
  await act(async () => { await expect(request("/admin/orders")).rejects.toBeDefined(); });
  expect(screen.queryByText("admin area")).toBeNull();
  expect(screen.getByText("First")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(getAccessToken()).toBe("token-a");
});
