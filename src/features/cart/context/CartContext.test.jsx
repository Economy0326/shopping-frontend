import { StrictMode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { CartProvider, useCart } from "./CartContext";

const member = { id: 42, email: "member@example.invalid" };
const second = { id: 43, email: "second@example.invalid" };
const memberKey = "shopping.cart.member.42";
const legacyKey = "cart_" + member.email;
const line = id => ({ key: String(id), product: { id, price: 10 }, qty: 1, options: {} });
const seed = (key, id) => localStorage.setItem(key, JSON.stringify([line(id)]));
const visibleKeys = () => screen.getByRole("status").textContent;

function Probe() {
  const { cart, addToCart } = useCart();
  return <>
    <output>{cart.map(item => item.key).join(",")}</output>
    <button onClick={() => addToCart(line(99).product)}>add</button>
  </>;
}

const provider = user => <StrictMode><CartProvider user={user}><Probe /></CartProvider></StrictMode>;

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

it("restores each owner without writing empty or foreign carts and migrates only the matching email", () => {
  seed("cart_guest", 11);
  seed(legacyKey, 22);
  seed("cart_" + second.email, 33);
  const writes = jest.spyOn(Storage.prototype, "setItem");
  const view = render(provider(null));
  expect(visibleKeys()).toBe("11");
  view.rerender(provider(member));
  expect(visibleKeys()).toBe("22");
  expect(localStorage.getItem(legacyKey)).toBeNull();
  view.rerender(provider(second));
  expect(visibleKeys()).toBe("33");
  view.rerender(provider(null));
  expect(visibleKeys()).toBe("11");
  view.rerender(provider({ ...member, email: "changed@example.invalid" }));
  expect(visibleKeys()).toBe("22");
  expect(writes.mock.calls).toEqual([
    [memberKey, JSON.stringify([line(22)])],
    ["shopping.cart.member.43", JSON.stringify([line(33)])],
  ]);
});

it("prefers the ID cart, including a deliberately emptied cart", () => {
  localStorage.setItem(memberKey, "[]");
  seed(legacyKey, 22);
  render(provider(member));
  expect(visibleKeys()).toBe("");
  expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify([line(22)]));
});

it("uses the latest product and option price when adding an existing cart line again", () => {
  localStorage.setItem("cart_guest", JSON.stringify([{
    ...line(99), product: { id: 99, price: 300 }, options: { priceDelta: 25 }
  }]));
  render(provider(null));
  fireEvent.click(screen.getByText("add"));
  expect(JSON.parse(localStorage.getItem("cart_guest"))).toEqual([{ ...line(99), qty: 2 }]);
});

it("keeps the legacy source if migration cannot write and keeps edits with their owner in memory", () => {
  seed(legacyKey, 22);
  const original = Storage.prototype.setItem;
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(function (key, value) {
    if (key === memberKey) throw new Error("quota");
    return original.call(this, key, value);
  });
  const view = render(provider(member));
  fireEvent.click(screen.getByText("add"));
  expect(visibleKeys()).toBe("22,99");
  view.rerender(provider(null));
  expect(visibleKeys()).toBe("");
  view.rerender(provider(member));
  expect(visibleKeys()).toBe("22,99");
  expect(localStorage.getItem(legacyKey)).toBe(JSON.stringify([line(22)]));
});

it.each(["{", "null", "{}", '[null,{"key":"x"}]'])("recovers safely when stored lines are malformed (%s)", raw => {
  localStorage.setItem("cart_guest", raw);
  render(provider(null));
  expect(visibleKeys()).toBe("");
  expect(localStorage.getItem("cart_guest")).toBe(raw);
  fireEvent.click(screen.getByText("add"));
  expect(visibleKeys()).toBe("99");
  expect(localStorage.getItem("cart_guest")).toBe(JSON.stringify([line(99)]));
});

it("keeps an unreadable persisted cart intact and never falls back to guest for a member without an ID", () => {
  seed("cart_guest", 11);
  seed(memberKey, 22);
  const read = Storage.prototype.getItem;
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(function (key) {
    if (key === memberKey) throw new Error("denied");
    return read.call(this, key);
  });
  const view = render(provider(member));
  fireEvent.click(screen.getByText("add"));
  expect(visibleKeys()).toBe("99");
  expect(read.call(localStorage, memberKey)).toBe(JSON.stringify([line(22)]));
  view.rerender(provider({ email: member.email }));
  expect(visibleKeys()).toBe("");
  view.rerender(provider(null));
  expect(visibleKeys()).toBe("11");
  view.rerender(provider(member));
  expect(visibleKeys()).toBe("99");
});

it("keeps valid lines while dropping unsafe labels, mismatched keys and malformed options", () => {
  const badOptions = { ...line(2), options: { optionValues: { size: {} } } };
  const badName = { ...line(3), product: { id: 3, name: {} } };
  const badTitle = { ...line(4), product: { id: 4, title: [] } };
  localStorage.setItem("cart_guest", JSON.stringify([line(1), badOptions, badName, badTitle, { ...line(5), key: "6" }]));
  render(provider(null));
  expect(visibleKeys()).toBe("1");
});
