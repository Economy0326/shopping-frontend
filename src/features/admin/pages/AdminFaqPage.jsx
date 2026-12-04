import { useCallback, useEffect, useState } from "react";
import { SystemAPI } from "shared/api/system.api";
import { getApiErrorMessage } from "shared/api/request";
import { notify } from "shared/ui/notify";

const btnBase =
  "uppercase font-extrabold tracking-tight text-sm md:text-base outline-none ring-0 [appearance:none] select-none";
const tapNone = { WebkitTapHighlightColor: "transparent" };

export default function AdminFaqPage({ policyKey = "faq" }) {
  const isBank = policyKey === "bankAccount";
  const title = isBank ? "무통장 입금 안내" : "FAQ";
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const policy = await SystemAPI.policy(policyKey);
      const text = typeof policy?.value === "string" ? policy.value : "";
      setValue(text);
      setLoaded(true);
    } catch (e) {
      notify.error(getApiErrorMessage(e, title + " 불러오기 실패"));
      setLoaded(false);
    } finally {
      setLoading(false);
    }
  }, [policyKey, title]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    try {
      setSaving(true);
      await SystemAPI.updatePolicy(policyKey, value);
      notify.success(title + " 저장 완료");
      await load();
    } catch (e) {
      notify.error(getApiErrorMessage(e, title + " 저장 실패"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-4">
      <header className="flex items-center justify-between">
        <h2 className="uppercase font-extrabold tracking-tight text-xl md:text-2xl">{title}</h2>
        <button
          type="button"
          className={`${btnBase} px-3 py-2 rounded-xl border`}
          onClick={load}
          style={tapNone}
          disabled={loading || saving}
        >
          refresh
        </button>
      </header>

      {loading ? (
        <div className="border rounded-2xl p-4 text-sm text-gray-500">로딩중…</div>
      ) : (
        <section className="border rounded-2xl p-4 space-y-3">
          <div className="text-sm text-gray-600">
            {isBank ? "회원과 비회원의 주문서 및 입금 대기 주문 상세에 표시됩니다." : "유저 Q&A 페이지의 FAQ 탭에 그대로 노출됩니다."}
          </div>

          <textarea
            className="w-full border rounded-xl p-3 text-sm min-h-[320px]"
            placeholder={title + " 내용을 입력하세요 (줄바꿈 유지)"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={saving}
          />

          <div className="flex justify-end gap-2">
            <button
              className="px-4 py-2 rounded-xl border"
              onClick={load}
              disabled={saving}
            >
              되돌리기
            </button>
            <button
              className={`px-4 py-2 rounded-xl text-white ${
                saving ? "bg-gray-300 cursor-not-allowed" : "bg-black hover:opacity-90"
              }`}
              onClick={save}
              disabled={saving || !loaded}
            >
              {saving ? "저장중…" : "저장"}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}