import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminProductsAPI } from "features/admin/api/adminProducts.api";
import { getApiErrorMessage } from "shared/api/request";
import { notify } from "shared/ui/notify";
import VariantEditor, { variantChanges, newVariant } from "./VariantEditor";

function toNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}


export default function AdminProductNew() {
  const nav = useNavigate();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // 상품 등록 폼 상태
  const [form, setForm] = useState({
    name: "",
    category: "outer",
    price: "",
    images: [],
    description: "",

    /**
     *  상품별 MD/텍스트는 URL 방식으로 운영 가능
     * - 운영자가 URL을 붙여넣으면 프론트가 fetch해서 렌더
     */
    sizeGuideMdUrl: "",
    productInfoMdUrl: "",

    /**
     *  룩북(look) 상품 전용 md
     * - category=look이면 프론트는 가격/구매 미노출
     * - lookMdUrl 있으면 fetch 후 렌더, 없으면 description fallback
     */
    lookMdUrl: "",

    variants: [newVariant()],
  });

  // 텍스트 입력 바인딩 헬퍼
  const on = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  /**
   * 이미지 업로드
   * POST /admin/uploads -> { data: { url: "..." } }
   */
  const onUpload = async (files) => {
    if (!files?.length) return;

    try {
      setUploading(true);

      const urls = [];
      for (const f of files) {
        const res = await AdminProductsAPI.uploadImage(f);
        const url = res?.data?.url;
        if (!url) throw new Error("업로드 응답에 url이 없습니다.");
        urls.push(url);
      }

      // 업로드된 이미지 URL을 form.images에 누적
      setForm((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
    } catch (e) {
      notify.error(getApiErrorMessage(e, "이미지 업로드 실패"));
    } finally {
      setUploading(false);
    }
  };

  // 이미지 삭제
  const removeImage = (url) =>
    setForm((f) => ({ ...f, images: f.images.filter((u) => u !== url) }));

  const isLook = form.category === "look";
  const priceDisabled = isLook;

  const submit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);

      const payload = {
        name: form.name.trim(),
        categorySlug: form.category,
        price: isLook ? 0 : toNumber(form.price, 0),
        images: form.images,
        description: form.description,

        sizeGuideMdUrl: form.sizeGuideMdUrl?.trim() || undefined,
        productInfoMdUrl: form.productInfoMdUrl?.trim() || undefined,
        lookMdUrl: isLook ? form.lookMdUrl?.trim() || undefined : undefined,

        ...(isLook ? {} : variantChanges(form.variants.length ? form.variants : [newVariant()])),
      };

      const res = await AdminProductsAPI.create(payload);
      const created = res?.data ?? null;
      const id = created?.id ?? created?.productId ?? null;

      notify.success("상품이 등록되었습니다.");

      if (id) {
        nav(isLook ? `/look/${id}` : `/product/${id}`);
      } else {
        nav(isLook ? `/look` : `/products`);
      }
    } catch (e) {
      notify.error(getApiErrorMessage(e, "상품 등록 실패"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">관리자 · 상품 등록</h1>

      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-semibold">상품명</span>
            <input
              className="border p-2 rounded w-full"
              value={form.name}
              onChange={on("name")}
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">카테고리</span>
            <select
              className="border p-2 rounded w-full"
              value={form.category}
              onChange={on("category")}
            >
              <option value="outer">outer</option>
              <option value="top">top</option>
              <option value="bottom">bottom</option>
              <option value="acc">acc</option>
              <option value="for-artist">for-artist</option>
              <option value="look">look</option>
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-semibold">가격</span>
            <input
              className="border p-2 rounded w-full"
              type="number"
              min="0"
              value={form.price}
              onChange={on("price")}
              disabled={priceDisabled}
            />
            {priceDisabled && (
              <p className="text-xs text-gray-500 mt-1">
                룩북은 가격/구매 미노출 (저장해도 프론트에 표시 안 함)
              </p>
            )}
          </label>
        </div>

        <label className="block">
          <span className="text-sm font-semibold">한 줄 설명</span>
          <input
            className="border p-2 rounded w-full"
            value={form.description}
            onChange={on("description")}
          />
        </label>

        {/* 상품별 URL 운영(사이즈/상품정보) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-semibold">사이즈 가이드 URL(sizeGuideMdUrl)</span>
            <input
              className="border p-2 rounded w-full"
              value={form.sizeGuideMdUrl}
              onChange={on("sizeGuideMdUrl")}
              placeholder="https://.../size.md"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">상품 정보 URL(productInfoMdUrl)</span>
            <input
              className="border p-2 rounded w-full"
              value={form.productInfoMdUrl}
              onChange={on("productInfoMdUrl")}
              placeholder="https://.../info.md"
            />
          </label>
        </div>

        {/* 룩북 md URL */}
        {isLook && (
          <label className="block">
            <span className="text-sm font-semibold">룩북 md URL(lookMdUrl)</span>
            <input
              className="border p-2 rounded w-full"
              value={form.lookMdUrl}
              onChange={on("lookMdUrl")}
              placeholder="https://.../look.md"
            />
            <p className="text-xs text-gray-500 mt-1">
              lookMdUrl이 있으면 프론트가 fetch해서 렌더, 없으면 description을 보여줌
            </p>
          </label>
        )}

        {!isLook && <VariantEditor rows={form.variants} onChange={variants => setForm(f => ({...f, variants}))} />}

        {/* 이미지 업로드 영역 */}
        <div className="border rounded p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">이미지</span>

            {/* multiple 업로드 */}
            <label className="cursor-pointer text-sm bg-black text-white px-3 py-1 rounded">
              파일 선택
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => onUpload(Array.from(e.target.files || []))}
              />
            </label>
          </div>

          <p className="text-xs text-gray-500 mt-2">
            {isLook
              ? "LOOK 권장 규격: 세로형 2:3 비율, 900x1350 이상"
              : "상품 권장 규격: 정사각형 1:1 비율, 1200x1200 이상"}
          </p>

          {uploading && <p className="text-xs mt-2">업로드 중…</p>}

          {/* 업로드된 이미지 썸네일 표시 */}
          <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mt-2">
            {form.images.map((u) => (
              <div key={u} className="relative aspect-square overflow-hidden rounded bg-gray-50">
                <img src={u} alt="" className="absolute inset-0 w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(u)}
                  className="absolute top-1 right-1 bg-white/80 rounded px-2 text-xs"
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className={`rounded-xl px-4 py-2 text-sm text-white ${
              saving ? "bg-gray-300 cursor-not-allowed" : "bg-black hover:opacity-90"
            }`}
          >
            {saving ? "저장 중…" : "상품 등록"}
          </button>
        </div>
      </form>
    </main>
  );
}
