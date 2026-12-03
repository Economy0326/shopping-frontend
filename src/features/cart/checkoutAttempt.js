export const attemptSlot = user => user ? `shopping.checkout.member.${user.id}` : "shopping.checkout.guest";

async function fingerprint(payload) {
  const quantities = new Map();
  for (const { productId, optionValues, qty, confirmedUnitPrice } of payload.items) {
    const combination = JSON.stringify([productId, optionValues?.size || "", optionValues?.color || "", confirmedUnitPrice]);
    quantities.set(combination, (quantities.get(combination) || 0) + qty);
  }
  const normalized = {
    ...payload,
    items: [...quantities.keys()].sort().map(key => [key, quantities.get(key)]),
    receiver: { ...payload.receiver, phone: payload.receiver.phone.replace(/[ -]/g, "") },
  };
  const bytes = new TextEncoder().encode(JSON.stringify(normalized));
  const hash = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function beginAttempt(slot, payload) {
  const digest = await fingerprint(payload);
  const previous = JSON.parse(sessionStorage.getItem(slot));
  if (previous) {
    if (previous.digest !== digest) {
      throw Object.assign(new Error(), { code: "UNRESOLVED_CHECKOUT", previousKey: previous.key });
    }
    return previous;
  }
  const attempt = { key: window.crypto.randomUUID(), digest };
  // 요청보다 먼저 저장해야 응답 유실이나 새로고침 후에도 같은 키를 보낼 수 있다.
  sessionStorage.setItem(slot, JSON.stringify(attempt));
  return attempt;
}

export function finishAttempt(slot, key) {
  if (JSON.parse(sessionStorage.getItem(slot))?.key === key) sessionStorage.removeItem(slot);
}
