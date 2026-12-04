import { notify } from "shared/ui/notify";

export async function printCancellation(orderId, getOrder) {
  const win = window.open("", "_blank");
  if (!win) {
    notify.error("인쇄 창을 열 수 없습니다. 팝업 허용 설정을 확인해주세요.");
    return;
  }
  win.opener = null;
  try {
    const { data: order } = await getOrder(orderId);
    if (win.closed) return;
    if (order?.id !== orderId || order.status !== "CANCELED") throw new Error();

    const doc = win.document;
    doc.title = "주문 취소 내역";
    function append(parent, tag, text) {
      const node = doc.createElement(tag);
      node.textContent = text;
      parent.appendChild(node);
      return node;
    }
    const won = value => Number.isInteger(value) ? value.toLocaleString("ko-KR") + "원" : "미기록";
    append(doc.body, "h1", doc.title);
    append(doc.body, "p", "주문번호 " + order.id);
    if (order.canceledAt) append(doc.body, "p", "취소 일시 " + new Date(order.canceledAt).toLocaleString());
    if (order.cancelSource === "DEPOSIT_EXPIRED") append(doc.body, "p", "입금 기한 만료로 자동 취소");
    if (order.cancelReason) append(doc.body, "p", "취소 사유 " + order.cancelReason);
    const table = doc.createElement("table");
    doc.body.appendChild(table);
    const header = table.createTHead().insertRow();
    for (const label of ["주문 상품", "옵션", "단가", "수량", "금액"]) append(header, "th", label);
    const body = table.createTBody();
    for (const item of order.items) {
      const row = body.insertRow();
      for (const value of [item.name, item.optionSummary || "", won(item.unitPrice), item.qty, won(item.lineTotal)]) {
        append(row, "td", value);
      }
    }
    append(doc.body, "p", "주문 당시 총액 " + won(order.amounts.grandTotal));
    if (order.refundLogs.length) {
      append(doc.body, "h2", "관리자 환불 기록");
      for (const log of order.refundLogs) {
        append(doc.body, "p", new Date(log.createdAt).toLocaleString() + " " + won(log.amount));
      }
    } else {
      append(doc.body, "p", "등록된 환불 기록이 없습니다.");
    }
    win.focus();
    win.print();
  } catch {
    notify.error("취소 상세를 불러오지 못해 인쇄할 수 없습니다.");
  } finally {
    win.close();
  }
}
