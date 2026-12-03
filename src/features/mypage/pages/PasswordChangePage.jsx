import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthAPI } from "features/auth/api/auth.api";
import { useAuth } from "features/auth/context/AuthContext";
import LoginRequired from "./LoginRequired";
import { getApiErrorMessage } from "shared/api/request";
import { notify } from "shared/ui/notify";

export default function PasswordChangePage() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <LoginRequired />;
  return <PasswordChangeForm key={user.id} />;
}

function PasswordChangeForm() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const disabled = !(form.current && form.next && form.next === form.confirm);

  const onSubmit = async (e) => {
    e.preventDefault();
    // saving -> 저장 중 중복 제출 방지
    if (disabled || saving) return;

    try {
      setSaving(true);
      setDone(false);
      await AuthAPI.changePassword({
        currentPassword: form.current,
        newPassword: form.next,
      });
      setDone(true);
      setForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      notify.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">
          비밀번호 변경
        </h1>
        <Link
          to="/mypage"
          className="text-sm text-gray-600 hover:underline"
        >
          ← 나의 정보로 돌아가기
        </Link>
      </header>

      <main>
        <form
          onSubmit={onSubmit}
          className="rounded-2xl bg-white p-4 md:p-5 shadow-sm space-y-4"
        >
          <label className="block">
            <span className="text-sm font-semibold">현재 비밀번호</span>
            <input
              type="password"
              name="current"
              value={form.current}
              onChange={onChange}
              className="w-full rounded p-3 mt-1 border-2 border-gray-300"
              autoComplete="current-password"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">새 비밀번호</span>
            <input
              type="password"
              name="next"
              minLength={8}
              placeholder="8자 이상"
              value={form.next}
              onChange={onChange}
              className="w-full rounded p-3 mt-1 border-2 border-gray-300"
              autoComplete="new-password"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">새 비밀번호 확인</span>
            <input
              type="password"
              name="confirm"
              value={form.confirm}
              onChange={onChange}
              className="w-full rounded p-3 mt-1 border-2 border-gray-300"
              autoComplete="new-password"
            />
          </label>

          {form.next && form.confirm && form.next !== form.confirm && (
            <p className="text-sm text-rose-600">새 비밀번호가 일치하지 않습니다.</p>
          )}

          <div className="pt-2 flex gap-2">
            <button
              type="submit"
              disabled={disabled || saving}
              className={`rounded-xl px-4 py-2 text-sm text-white ${
                disabled || saving
                  ? "bg-gray-300 cursor-not-allowed"
                  : "bg-black hover:opacity-90"
              }`}
            >
              {saving ? "변경 중…" : "변경하기"}
            </button>

            <Link
              to="/mypage"
              className="rounded-xl px-4 py-2 text-sm border hover:bg-gray-50"
            >
              취소
            </Link>
          </div>

          {done && (
            <p className="text-sm text-emerald-600">
              비밀번호가 변경되었습니다. 다음 로그인 시 새 비밀번호를 입력해주세요.
            </p>
          )}
        </form>
      </main>
    </div>
  );
}
