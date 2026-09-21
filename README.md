# 🛒 Shopping Frontend

상품 탐색부터 옵션 선택, 장바구니, 회원·비회원 주문, 취소·반품까지 이어지는 쇼핑몰 Frontend 프로젝트입니다.

React 기반 사용자 화면과 관리자 운영 화면을 구현했으며, NestJS Backend와 연동해 주문 이후의 상태 흐름까지 하나의 서비스로 연결했습니다.

외부 PG와 택배사 API는 범위에서 제외하고, 무통장 입금과 관리자 배송 처리 방식으로 주문 흐름 자체에 집중했습니다.

## 주요 화면

### 상품 탐색

<img src="./docs/screens/product-list.png" width="900" alt="상품 목록" />

상품을 탐색하고 상세 페이지에서 옵션을 선택해 장바구니와 주문으로 이어집니다.

### 장바구니

<img src="./docs/screens/cart.png" width="900" alt="장바구니" />

같은 상품이라도 선택한 옵션 조합이 다르면 별도 항목으로 관리합니다.

### 회원 주문

<img src="./docs/screens/checkout.png" width="900" alt="회원 주문" />

로그인 사용자는 계정 정보를 기준으로 주문하며, Frontend는 사용자가 선택한 상품·옵션·수량을 주문 요청으로 정리합니다.

### 비회원 주문

<img src="./docs/screens/guest-checkout.png" width="900" alt="비회원 주문" />

로그인하지 않아도 주문할 수 있으며, 주문 이후에는 주문번호와 주문 당시 휴대폰 번호를 기준으로 조회·취소·반품을 진행합니다.

### 관리자 주문·반품

<img src="./docs/screens/admin-orders.png" width="900" alt="관리자 주문 관리" />

<img src="./docs/screens/admin-returns.png" width="900" alt="관리자 반품 관리" />

관리자는 입금 확인, 배송 처리, 반품 승인·거절 등 주문 이후의 운영 상태를 관리합니다.

---

## 핵심 사용자 흐름

```text
상품 탐색
→ 옵션 선택
→ 장바구니
→ 체크아웃
→ 회원 / 비회원 주문
→ 입금 확인
→ 배송
→ 취소 또는 반품
```

## 핵심 구현 경험

### 옵션을 기준으로 이어지는 주문 흐름

Frontend는 서버 내부 `variantId`를 직접 결정하지 않고 사용자가 선택한 `optionValues`를 전달합니다.

실제 옵션 조합과 재고 가능 여부는 Backend가 다시 확인하도록 책임을 나눴습니다.

### 회원·비회원 모두 이어지는 주문 경험

회원은 인증된 계정을 기준으로 주문에 접근하고, 비회원은 주문번호와 주문 당시 휴대폰 번호를 함께 사용합니다.

로그인 여부와 관계없이 주문 이후 조회·취소·반품까지 이어질 수 있도록 흐름을 구성했습니다.

### 인증이 끊겨도 현재 화면을 유지

Access Token은 메모리에서 관리하고 Refresh Token은 HttpOnly Cookie를 사용합니다.

앱 최초 진입에서는 refresh를 한 번 시도하지만, 일반 API에서 401이 발생하면 자동 refresh/retry를 반복하지 않고 현재 화면을 유지한 채 로그인 모달을 표시합니다.

---

## Tech Stack

| 구분 | 기술 |
| --- | --- |
| Framework | React |
| Language | JavaScript |
| Routing | React Router |
| API | Axios |
| Styling | Tailwind CSS |
| Auth | JWT Access Token + HttpOnly Refresh Token Cookie |
| State | Context API, localStorage |
| Build | React Scripts |

## 프로젝트 구조

```text
src
├─ app
├─ shared
│  └─ api
├─ features
│  ├─ auth
│  ├─ catalog
│  ├─ cart
│  ├─ checkout
│  ├─ mypage
│  ├─ qna
│  └─ admin
└─ ui
   └─ components
```

## 실행

```bash
npm install
npm start
```

Production build:

```bash
npm run build
```

## 환경 변수

```env
REACT_APP_API_BASE=http://localhost:8080
REACT_APP_API_PREFIX=/api/v1
```

## Related

- Backend: `shopping-backend`
- 상세 설계 및 Troubleshooting: [Notion](https://app.notion.com/p/2d425931ce3580c98950e512d209cb54)