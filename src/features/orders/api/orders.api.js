import { request } from "shared/api/request";
import { ORDERS } from "shared/api/endpoints";
import { idemHeaders } from "shared/utils/idempotency";

export const OrdersAPI = {
  async checkout(payload, { key, requireAccessToken = false } = {}) {
    if (!key) {
      throw Object.assign(new Error("주문 시도 키가 필요합니다."), { code: "MISSING_CHECKOUT_KEY" });
    }
    return request(ORDERS.ROOT, {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: payload,
      requireAccessToken,
    });
  },

  list(params = {}) {
    return request(ORDERS.ROOT, { params });
  },

  get(id) {
    return request(ORDERS.ID(id));
  },

  guestLookup({ orderId, phone }) {
    return request(ORDERS.GUEST_LOOKUP, {
      method: "POST",
      body: { orderId, phone },
    });
  },

  confirm(id, payload = {}) {
    return request(ORDERS.CONFIRM(id), {
      method: "POST",
      headers: idemHeaders(),
      body: payload,
    });
  },

  cancelRequest({ orderId, reason, memo, phone }) {
    return request(ORDERS.CANCEL(orderId), {
      method: "POST",
      headers: idemHeaders(),
      body: {
        reason,
        memo: memo ?? "",
        ...(phone ? { phone } : {}),
      },
    });
  },

  returnRequest({ orderId, reason, memo, phone }) {
    return request(ORDERS.RETURN(orderId), {
      method: "POST",
      headers: idemHeaders(),
      body: {
        reason,
        memo: memo ?? "",
        ...(phone ? { phone } : {}),
      },
    });
  },

  track(id) {
    return request(ORDERS.TRACK(id));
  },
};
