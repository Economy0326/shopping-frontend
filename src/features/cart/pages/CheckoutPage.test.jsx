import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CheckoutPage from "./CheckoutPage";
import { OrdersAPI } from "features/orders/api/orders.api";
import { setAccessToken, clearToken } from "shared/api/tokenMemory";

const mockNavigate = jest.fn();
let mockUser;
const mockItem = {
  key: "2|size=M",
  product: { id: 2, name: "상품", price: 100 },
  qty: 2,
  options: { optionValues: { size: " M " }, priceDelta: 20 },
};
let mockCart;
const mockClear = jest.fn();
const mockSend = jest.fn();

jest.mock(
  "axios",
  () => ({
    create: () => {
      let before;
      let failure;
      return {
        interceptors: {
          request: {
            use: (fn) => {
              before = fn;
            },
          },
          response: {
            use: (_, reject) => {
              failure = reject;
            },
          },
        },
        request: (config) =>
          Promise.resolve(config).then(before).then(mockSend).catch(failure),
      };
    },
  }),
  { virtual: true },
);
jest.mock(
  "react-router-dom",
  () => ({ useLocation: () => ({}), useNavigate: () => mockNavigate }),
  { virtual: true },
);
jest.mock("features/auth/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, ready: true }),
}));
jest.mock("features/cart/context/CartContext", () => ({
  useCart: () => ({
    cart: mockCart, clearCart: mockClear,
    makeLineKey: (id, options) => id + "|size=" + options.optionValues.size,
    confirmPrices: ([line]) => {
      mockCart = mockCart.map(item => ({ ...item, product: { ...item.product, price: line.basePrice },
        options: { ...item.options, priceDelta: line.priceDelta } }));
    },
  }),
}));
jest.mock("shared/api/system.api", () => ({
  SystemAPI: { bankAccount: async () => null },
}));
jest.mock("features/users/api/users.api", () => ({
  UsersAPI: { saveDefaultAddress: async () => {} },
}));
jest.mock("ui/components/LoginModal", () => () => <div>로그인 창</div>);

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  Object.defineProperty(window, "crypto", { configurable: true, value: require("crypto").webcrypto });
  global.TextEncoder = require("util").TextEncoder;
  clearToken();
  mockUser = null;
  mockCart = [mockItem];
  mockSend.mockReset();
  window.daum = {
    Postcode: function ({ oncomplete }) {
      this.open = () =>
        oncomplete({
          userSelectedType: "R",
          roadAddress: "test",
          zonecode: "0",
        });
    },
  };
  Element.prototype.scrollIntoView = jest.fn();
});
afterEach(() => {
  clearToken();
  delete window.daum;
});

async function fillCheckout() {
  const rendered = render(<CheckoutPage />);
  for (const [label, value] of [
    ["이름", "수령인"],
    ["휴대폰 번호", "010-0000-0000"],
    ["상세주소", "상세"],
    ["입금자명", "입금자"],
  ]) {
    fireEvent.change(screen.getByPlaceholderText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "주소검색" }));
  await screen.findByDisplayValue("test");
  fireEvent.click(screen.getByLabelText(/결제 진행에 동의/));
  return rendered;
}
const submit = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "주문 생성", exact: true }),
  );

it.each([true, false])(
  "submits only options and quantity, with membership %s",
  async (member) => {
    if (member) {
      mockUser = { id: 7 };
      setAccessToken("fixture-token");
    }
    mockSend.mockResolvedValue({ data: { data: { id: "fixture" } } });
    await fillCheckout();
    submit();
    await waitFor(() => expect(mockClear).toHaveBeenCalledTimes(1));
    expect(mockSend).toHaveBeenCalledTimes(1);
    const config = mockSend.mock.calls[0][0];
    expect(config.url).toBe("/orders");
    expect(config.headers.Authorization).toBe(
      member ? "Bearer fixture-token" : undefined,
    );
    expect(config.headers["Idempotency-Key"]).toBeTruthy();
    expect(config.data.items).toEqual([
      { productId: 2, qty: 2, optionValues: { size: "M" }, confirmedUnitPrice: 120 },
    ]);
    expect(config.data.payment).toEqual({
      method: "BANK_TRANSFER",
      depositor: "입금자",
    });
    expect(config.data.receiver.phone).toBe("010-0000-0000");
    expect(mockNavigate.mock.calls[0][0]).toBe(
      member ? "/order/fixture" : "/guest-orders/fixture",
    );
  },
);

it("reuses the key after a lost reply, remount and duplicate click", async () => {
  mockSend.mockRejectedValueOnce(new Error("disconnected"))
    .mockResolvedValueOnce({ data: { data: { id: "retrieved" } } });
  const page = await fillCheckout();
  submit();
  await waitFor(() => expect(screen.getByRole("button", { name: "주문 생성" }).disabled).toBe(false));
  page.unmount();
  await fillCheckout();
  const button = screen.getByRole("button", { name: "주문 생성" });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(mockClear).toHaveBeenCalledTimes(1));
  expect(mockSend).toHaveBeenCalledTimes(2);
  const keys = mockSend.mock.calls.map(([config]) => config.headers["Idempotency-Key"]);
  expect(new Set(keys).size).toBe(1);
  expect(mockNavigate).toHaveBeenCalledTimes(1);
});

it("requires an explicit new attempt for changed details after an unknown outcome or conflict", async () => {
  mockSend.mockRejectedValueOnce(new Error("disconnected"))
    .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "IDEMPOTENCY_CONFLICT" } } } });
  await fillCheckout();
  submit();
  await screen.findByText("주문 결과를 확인하지 못했습니다");
  fireEvent.change(screen.getByPlaceholderText("상세주소"), { target: { value: "다른 주소" } });
  submit();
  await screen.findByText("이전 주문 확인 필요");
  expect(mockSend).toHaveBeenCalledTimes(1);
  const restart = "이전 주문을 확인했습니다. 새 주문 시작";
  fireEvent.click(screen.getByRole("button", { name: restart }));
  expect(mockSend).toHaveBeenCalledTimes(1);
  submit();
  await screen.findByText("이전 주문 확인 필요");
  expect(mockSend).toHaveBeenCalledTimes(2);
  expect(new Set(mockSend.mock.calls.map(([c]) => c.headers["Idempotency-Key"])).size).toBe(2);
  expect(mockClear).not.toHaveBeenCalled();
});

it("keeps incomplete attempts separate for guests and two accounts", async () => {
  mockSend.mockRejectedValue(new Error("disconnected"));
  for (const id of [null, 1, 2, 1]) {
    mockUser = id ? { id } : null;
    if (id) setAccessToken("fixture-token");
    const page = await fillCheckout();
    submit();
    await screen.findByText("주문 결과를 확인하지 못했습니다");
    page.unmount();
  }
  const keys = mockSend.mock.calls.map(([c]) => c.headers["Idempotency-Key"]);
  expect(new Set(keys).size).toBe(3);
  expect(keys[1]).toBe(keys[3]);
  const saved = JSON.stringify(sessionStorage);
  for (const raw of ["수령인", "010-0000", "fixture-token", "상세"]) expect(saved).not.toContain(raw);
});

it("shows revised prices and waits for acceptance and a separate submission", async () => {
  mockSend.mockRejectedValueOnce({ response: { status: 409, data: { error: {
    code: "ORDER_PRICE_CHANGED", details: { total: 260, lines: [
      { productId: 2, optionValues: { size: "M" }, basePrice: 140, priceDelta: -10 },
    ] },
  } } } }).mockRejectedValueOnce(new Error("disconnected"))
    .mockResolvedValueOnce({ data: { data: { id: "repriced" } } });
  const page = await fillCheckout();
  submit();
  await screen.findByText("변경된 주문 금액을 확인해주세요");
  expect(screen.getByRole("button", { name: "주문 생성" }).disabled).toBe(true);
  expect(screen.getByText(/주문 합계 260원/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "변경된 가격 확인" }));
  expect(screen.getByText("합계: 260원")).toBeTruthy();
  expect(mockSend).toHaveBeenCalledTimes(1);
  submit();
  await screen.findByText("주문 결과를 확인하지 못했습니다");
  page.unmount();
  await fillCheckout();
  submit();
  await waitFor(() => expect(mockClear).toHaveBeenCalledTimes(1));
  const requests = mockSend.mock.calls.map(([config]) => config);
  expect(requests.map(c => c.data.items[0].confirmedUnitPrice)).toEqual([120, 130, 130]);
  expect(requests[0].headers["Idempotency-Key"]).not.toBe(requests[1].headers["Idempotency-Key"]);
  expect(requests[1].headers["Idempotency-Key"]).toBe(requests[2].headers["Idempotency-Key"]);
});

it("preserves fields after a 401 and cannot resubmit the member cart anonymously", async () => {
  mockUser = { id: 7 };
  setAccessToken("fixture-token");
  mockSend.mockImplementation(async (config) => {
    throw {
      config,
      response: { status: 401, data: { error: { code: "AUTH_REQUIRED" } } },
    };
  });
  const { rerender } = await fillCheckout();
  submit();
  await screen.findByText("로그인이 필요합니다");
  mockUser = null;
  mockCart = [];
  rerender(<CheckoutPage />);
  expect(screen.getByDisplayValue("수령인")).toBeTruthy();
  expect(screen.getByRole("button", { name: "주문 생성" }).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "로그인", exact: true }));
  await screen.findByText("로그인 창");
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockClear).not.toHaveBeenCalled();
  expect(mockSend).toHaveBeenCalledTimes(1);
  await expect(
    OrdersAPI.checkout({}, { key: window.crypto.randomUUID(), requireAccessToken: true }),
  ).rejects.toMatchObject({ code: "AUTH_REQUIRED" });
  expect(mockSend).toHaveBeenCalledTimes(1);
});

it.each([
  ["VARIANT_NOT_FOUND", "옵션을 다시 확인해주세요"],
  ["OUT_OF_STOCK", "재고가 부족합니다"],
  ["VALIDATION_ERROR", "입력값이 올바르지 않습니다"],
])(
  "displays checkout error %s and preserves the submitted form",
  async (code, title) => {
    mockSend.mockImplementation(async (config) => {
      throw {
        config,
        response: {
          status: 400,
          data: { error: { code, message: "확인 필요" } },
        },
      };
    });
    await fillCheckout();
    submit();
    await screen.findByText(title);
    expect(screen.getByDisplayValue("상세")).toBeTruthy();
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockClear).not.toHaveBeenCalled();
    if (code === "VARIANT_NOT_FOUND") {
      fireEvent.click(screen.getByRole("button", { name: "장바구니로" }));
      expect(mockNavigate).toHaveBeenCalledWith("/cart");
    }
  },
);

it("rejects frontend checkout without an attempt key before sending the order", async () => {
  await expect(OrdersAPI.checkout({})).rejects.toMatchObject({ code: "MISSING_CHECKOUT_KEY" });
  expect(mockSend).not.toHaveBeenCalled();
});

it("sends guest contact only in the bodies of lookup, confirmation, cancellation and return", async () => {
  mockSend.mockResolvedValue({ data: { data: true } });
  const phone = "01000000000";
  await OrdersAPI.guestLookup({ orderId: "o", phone });
  await OrdersAPI.confirm("o", { phone });
  await OrdersAPI.cancelRequest({ orderId: "o", phone, reason: "test" });
  await OrdersAPI.returnRequest({
    orderId: "o",
    phone,
    reason: "test",
    memo: "memo",
  });
  expect(
    mockSend.mock.calls.map(([c]) => [c.method, c.url, c.params, c.data]),
  ).toEqual([
    ["POST", "/orders/guest/lookup", undefined, { orderId: "o", phone }],
    ["POST", "/orders/o/confirm", undefined, { phone }],
    [
      "POST",
      "/orders/o/cancel-request",
      undefined,
      { phone, reason: "test", memo: "" },
    ],
    [
      "POST",
      "/orders/o/return-request",
      undefined,
      { phone, reason: "test", memo: "memo" },
    ],
  ]);
});
