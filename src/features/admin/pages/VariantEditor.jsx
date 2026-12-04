let nextKey = 0;
export const newVariant = () => ({
  key: "new-" + ++nextKey,
  size: "",
  color: "",
  stock: 0,
  isActive: true,
});

export function variantChanges(rows) {
  const variantEdits = rows.flatMap((row) => {
    const stock = Number(row.stock);
    if (!row.original)
      return [{ size: row.size.trim(), color: row.color.trim(), stock }];
    const changes = {};
    if (row.original.stock !== stock)
      Object.assign(changes, { stock, expectedStock: row.original.stock });
    if (row.original.isActive !== row.isActive) changes.isActive = row.isActive;
    return Object.keys(changes).length ? [{ id: row.id, ...changes }] : [];
  });
  return variantEdits.length ? { variantEdits } : {};
}

export default function VariantEditor({ rows, onChange }) {
  const change = (index, patch) =>
    onChange(rows.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  return (
    <fieldset className="border rounded p-3 space-y-3">
      <legend>조합별 재고</legend>
      {rows.map((v, i) => (
        <div key={v.id ?? v.key} className="flex flex-wrap items-center gap-2">
          <input
            aria-label="사이즈"
            placeholder="사이즈 없음"
            className="border p-2 w-28"
            value={v.size}
            readOnly={!!v.id}
            onChange={(e) => change(i, { size: e.target.value })}
          />
          <input
            aria-label="색상"
            placeholder="색상 없음"
            className="border p-2 w-28"
            value={v.color}
            readOnly={!!v.id}
            onChange={(e) => change(i, { color: e.target.value })}
          />
          <input
            aria-label="조합 재고"
            className="border p-2 w-24"
            type="number"
            required
            min="0"
            step="1"
            value={v.stock}
            onChange={(e) => change(i, { stock: e.target.value })}
          />
          {v.id ? (
            <label>
              <input
                type="checkbox"
                checked={v.isActive}
                onChange={(e) => change(i, { isActive: e.target.checked })}
              />{" "}
              판매 중
            </label>
          ) : (
            <button
              type="button"
              onClick={() => onChange(rows.filter((_, index) => index !== i))}
            >
              행 삭제
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className="border rounded px-3 py-1"
        onClick={() => onChange([...rows, newVariant()])}
      >
        조합 추가
      </button>
    </fieldset>
  );
}
