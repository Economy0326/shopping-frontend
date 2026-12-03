// 탭 저장소를 사용할 수 없어도 직전 조회·주문의 상세 화면으로 이동한다.
let latest = null;

export function rememberGuestPhone(orderId, phone) {
  const id = String(orderId);
  latest = { id, phone };
  try {
    sessionStorage.setItem(`guestOrderPhone:${id}`, phone);
  } catch {
    // 현재 탭에서는 메모리에 남아 있다.
  }
}

export function getGuestPhone(orderId) {
  const id = String(orderId);
  if (latest?.id === id) return latest.phone;
  try {
    return sessionStorage.getItem(`guestOrderPhone:${id}`);
  } catch {
    return null;
  }
}
