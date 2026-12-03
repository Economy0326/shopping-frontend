import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const emptyCart = [];

function isCartLine(line) {
  const product = line?.product;
  if (!["string", "number"].includes(typeof product?.id) || !Number.isSafeInteger(line.qty) || line.qty < 1) return false;
  if ([product.name, product.title].some(label => label != null && typeof label !== "string")) return false;
  if ([product.price, line.options?.priceDelta].some(value =>
    value != null && (!["number", "string"].includes(typeof value) || !Number.isFinite(Number(value))))) return false;
  const values = line.options?.optionValues;
  if (values != null && (typeof values !== "object" || Array.isArray(values) ||
    Object.values(values).some(value => typeof value !== "string"))) return false;
  return line.key === makeLineKey(product.id, line.options || {});
}

function restoreCart(owner, legacyKey) {
  const snapshot = { owner, cart: emptyCart, dirty: false };
  if (!owner) return snapshot;
  let raw;
  try {
    raw = localStorage.getItem(owner);
    if (raw === null && legacyKey) {
      raw = localStorage.getItem(legacyKey);
      if (raw !== null) snapshot.legacy = { key: legacyKey, raw };
    }
  } catch {
    return { ...snapshot, unreadable: true };
  }
  if (raw === null) return snapshot;
  try {
    const lines = JSON.parse(raw);
    if (!Array.isArray(lines)) return { ...snapshot, legacy: null };
    const cart = lines.filter(isCartLine);
    return { ...snapshot, cart, legacy: cart.length === lines.length ? snapshot.legacy : null };
  } catch {
    return { ...snapshot, legacy: null };
  }
}

/**
 * optionValues 기반 정규화
 * - optionValues: { size: "M", color: "black" } 형태
 * - 빈 값 제거, 키 안정 정렬(라인키 안정성)
 * - priceDelta: 옵션 조합 추가금(있으면)
 */
function normalizeOptions(options = {}) {
  const raw = options?.optionValues && typeof options.optionValues === "object"
    ? options.optionValues
    : {};

  // key 정렬 + 값 trim + 빈값 제거
  const optionValues = Object.keys(raw)
    .sort()
    .reduce((acc, k) => {
      const v = String(raw[k] ?? "").trim();
      if (v.length > 0) acc[k] = v;
      return acc;
    }, {});

  const priceDelta = options.priceDelta != null ? Number(options.priceDelta) : 0;

  return {
    ...(Object.keys(optionValues).length ? { optionValues } : {}),
    ...(priceDelta ? { priceDelta } : {}),
  };
}

/**
 *  라인키 생성 (productId + optionValues)
 * - 예: "12|color=black&size=M"
 * - optionValues 없으면 productId만
 */
function makeLineKey(productId, options = {}) {
  const o = normalizeOptions(options);
  const ov = o.optionValues || {};
  const keys = Object.keys(ov).sort();

  if (!keys.length) return String(productId);

  const qs = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(ov[k])}`).join("&");
  return `${String(productId)}|${qs}`;
}

// 라인 단가 = 상품 가격 + 옵션 조합 추가금(priceDelta)
const getUnitPrice = (it) =>
  (Number(it?.product?.price) || 0) + (Number(it?.options?.priceDelta) || 0);

export function CartProvider({ children, user }) {
  const owner = !user ? "cart_guest" : user.id != null ? `shopping.cart.member.${user.id}` : null;
  const legacyKey = typeof user?.email === "string" && user.email.includes("@") ? `cart_${user.email}` : null;
  const unsaved = useRef(new Map());
  const [snapshot, setSnapshot] = useState(null);
  const cartReady = owner !== null && snapshot?.owner === owner;
  const cart = cartReady ? snapshot.cart : emptyCart;

  useEffect(() => {
    setSnapshot(previous => previous?.owner === owner ? previous :
      unsaved.current.get(owner) || restoreCart(owner, legacyKey));
  }, [owner, legacyKey]);

  useEffect(() => {
    if (!cartReady || (!snapshot.dirty && !snapshot.legacy)) return;
    try {
      // 읽기 실패 시 기존 값을 덮어쓰지 않는다.
      if (snapshot.unreadable) {
        unsaved.current.set(owner, snapshot);
        return;
      }
      localStorage.setItem(owner, JSON.stringify(snapshot.cart));
      unsaved.current.delete(owner);
      if (snapshot.legacy && localStorage.getItem(snapshot.legacy.key) === snapshot.legacy.raw) {
        localStorage.removeItem(snapshot.legacy.key);
      }
    } catch {
      unsaved.current.set(owner, snapshot);
    }
  }, [cartReady, owner, snapshot]);

  const setCart = useCallback(update => {
    setSnapshot(previous => {
      if (!owner || previous?.owner !== owner) return previous;
      const cart = typeof update === "function" ? update(previous.cart) : update;
      return { ...previous, cart, dirty: true };
    });
  }, [owner]);

  /**
   * 상품 담기
   * - product: 상품 객체
   * - qty: 수량
   * - options: { optionValues: {size, color, ...}, priceDelta? }
   */
  const addToCart = useCallback((product, qty = 1, options = {}) => {
    const productId = product?.id;
    if (productId == null) return;

    const safeQty = Math.max(1, Number(qty) || 1);
    const normOpt = normalizeOptions(options);
    const lineKey = makeLineKey(productId, normOpt);

    setCart((prev) => {
      const found = prev.find((it) => it.key === lineKey);
      if (found) {
        return prev.map((it) =>
          it.key === lineKey ? { ...it, product, options: normOpt, qty: it.qty + safeQty } : it
        );
      }
      return [
        ...prev,
        { key: lineKey, product, qty: safeQty, options: normOpt },
      ];
    });
  }, [setCart]);

  // 라인 삭제(단일): lineKey로 해당 라인 제거
  const removeFromCart = useCallback((lineKey) => {
    setCart((prev) => prev.filter((it) => it.key !== lineKey));
  }, [setCart]);

  // 여러 라인 삭제(선택결제 완료 후 선택 항목만 제거)
  const removeItems = useCallback((keys = []) => {
    const set = new Set(keys.map(String));
    setCart((prev) => prev.filter((it) => !set.has(String(it.key))));
  }, [setCart]);

  // 수량 변경(최소 1)
  const changeQty = useCallback((lineKey, qty) => {
    const safe = Math.max(1, Number(qty) || 1);
    // linekey: productId|k=v&k=v
    setCart((prev) =>
      prev.map((it) => (it.key === lineKey ? { ...it, qty: safe } : it))
    );
  }, [setCart]);

  const confirmPrices = useCallback((lines) => {
    const prices = new Map(lines.map(line => [makeLineKey(line.productId, { optionValues: line.optionValues }), line]));
    setCart(items => items.map(item => {
      const latest = prices.get(item.key);
      if (!latest) return item;
      return { ...item, product: { ...item.product, price: latest.basePrice },
        options: { ...item.options, priceDelta: latest.priceDelta } };
    }));
  }, [setCart]);

  // 장바구니 비우기(전체결제 완료 후)
  const clearCart = useCallback(() => setCart([]), [setCart]);

  const total = useMemo(
    // 장바구니 총액: (상품가 + 옵션추가금) × 수량
    () => cart.reduce((sum, it) => sum + (it.qty || 0) * getUnitPrice(it), 0),
    [cart]
  );

  const count = useMemo(
    () => cart.reduce((s, it) => s + (it.qty || 0), 0),
    [cart]
  );

  const value = useMemo(
    () => ({
      cart,
      cartReady,
      addToCart,
      removeFromCart,
      removeItems,
      changeQty,
      confirmPrices,
      clearCart,
      total,
      count,
      makeLineKey,
    }),
    [cart, cartReady, addToCart, removeFromCart, removeItems, changeQty, confirmPrices, clearCart, total, count]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
