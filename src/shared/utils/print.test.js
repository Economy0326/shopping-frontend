import { printCancellation } from "./print";
import { notify } from "shared/ui/notify";

jest.mock("shared/ui/notify", () => ({ notify: { error: jest.fn() } }));
afterEach(() => jest.restoreAllMocks());

it.each([false,true])("prints authorized order snapshots and only recorded refunds (refund %s)", async refunded => {
  const doc = document.implementation.createHTMLDocument();
  const win = { document: doc, print: jest.fn(), focus: jest.fn(), close: jest.fn() };
  jest.spyOn(window, "open").mockReturnValue(win);
  const get = jest.fn().mockResolvedValue({ data: { id: "O-test", status: "CANCELED",
    cancelReason: "  <상품>  ", cancelMemo: "개인 메모", receiver: {address:"개인 주소"},
    amounts:{grandTotal:240}, items:[{name:"주문 당시 이름", qty:2,unitPrice:120,lineTotal:240}],
    refundLogs: refunded ? [{createdAt:"2026-12-03",amount:190}] : [],
  } });
  await printCancellation("O-test",get);
  expect(get).toHaveBeenCalledWith("O-test");
  expect(win.print).toHaveBeenCalledTimes(1);
  expect(doc.querySelector("tbody").textContent).toContain("주문 당시 이름");
  expect(doc.body.textContent).toContain("주문 당시 총액 240원");
  expect(doc.body.textContent).toContain("<상품>");
  expect(doc.body.textContent).not.toMatch(/개인|취소번호|영수증/);
  expect(doc.body.textContent).toContain(refunded ? "190원" : "등록된 환불 기록이 없습니다.");
});

it("closes without printing when the detail request fails", async () => {
  const win = { close:jest.fn(), print:jest.fn() };
  jest.spyOn(window,"open").mockReturnValue(win);
  await printCancellation("O-test",async () => { throw new Error(); });
  expect(win.print).not.toHaveBeenCalled();
  expect(win.close).toHaveBeenCalled();
  expect(notify.error).toHaveBeenCalled();
});
