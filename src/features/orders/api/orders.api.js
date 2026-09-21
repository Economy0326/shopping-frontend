import { request } from "shared/api/request";
import { ORDERS } from "shared/api/endpoints";
import { idemHeaders } from "shared/utils/idempotency";

export const OrdersAPI = {
  checkout(payload) {
    return request(ORDERS.ROOT, {
      method: "POST",
      headers: idemHeaders(),
      body: payload,
    });
  },

  list(params = {}) {
    return request(ORDERS.ROOT, { params });
  },

  get(id, params = {}) {
    return request(ORDERS.ID(id), { params });
  },

  guestLookup({ orderId, phone }) {
    return request(ORDERS.GUEST_LOOKUP, {
      method: "POST",
      body: { orderId, phone },
    });
  },

  confirm(id, payload = {}) {
    const phone = payload?.phone;

    return request(ORDERS.CONFIRM(id), {
      method: "POST",
      headers: idemHeaders(),
      params: phone ? { phone } : undefined,
      body: payload,
    });
  },

  cancelRequest({ orderId, reason, memo, phone }) {
    return request(ORDERS.CANCEL(orderId), {
      method: "POST",
      headers: idemHeaders(),
      params: phone ? { phone } : undefined,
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
      params: phone ? { phone } : undefined,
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
