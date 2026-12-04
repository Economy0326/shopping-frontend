export default function CancellationDetails({ order }) {
  if (order?.status !== "CANCELED") return null;
  return (
    <section className="border rounded p-4 space-y-1 text-sm">
      <h2 className="font-bold">취소 내역</h2>
      {order.canceledAt && <p>취소 일시 {new Date(order.canceledAt).toLocaleString()}</p>}
      {order.cancelSource === "DEPOSIT_EXPIRED" && <p>입금 기한 만료로 자동 취소</p>}
      {order.cancelSource === "CUSTOMER" && <p>고객 취소</p>}
      {order.cancelReason && <p>취소 사유 {order.cancelReason}</p>}
      {order.cancelMemo && <p className="whitespace-pre-line">취소 메모 {order.cancelMemo}</p>}
    </section>
  );
}
