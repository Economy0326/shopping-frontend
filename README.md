# Shopping Frontend

상품 탐색부터 옵션 선택, 장바구니, 회원 및 비회원 주문, 관리자 운영까지 연결하는 React 기반 쇼핑몰 Frontend 프로젝트입니다.

인증 상태, 장바구니 복원, 주문 응답 유실, 가격 변경 등 실제 API 연동 과정에서 발생하는 사용자 상태 관리 문제를 해결하는 데 집중했습니다.

**관련 문서:** [Backend Repository](https://github.com/Economy0326/shopping-backend) | [상세 설계 및 개발 기록](https://app.notion.com/p/2d425931ce3580c98950e512d209cb54)

## 1. 핵심 기능

### 상품 탐색과 옵션 선택

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screens/product-list.png" alt="상품 목록" />
    </td>
    <td width="50%">
      <img src="./docs/screens/product-detail.png" alt="상품 상세 및 옵션 선택" />
    </td>
  </tr>
  <tr>
    <td align="center">상품 목록</td>
    <td align="center">옵션별 가격 및 재고</td>
  </tr>
</table>

실제 판매 가능한 옵션 조합을 기준으로 상품의 가격과 수량을 표시합니다.

### 장바구니와 주문

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screens/cart.png" alt="장바구니 및 선택 주문" />
    </td>
    <td width="50%">
      <img src="./docs/screens/price-change.png" alt="가격 변경 재확인" />
    </td>
  </tr>
  <tr>
    <td align="center">장바구니 및 선택 주문</td>
    <td align="center">변경 가격 재확인</td>
  </tr>
</table>

회원과 비회원 주문을 모두 지원하며, 상품 가격이 변경되면 최신 금액을 확인한 뒤 사용자가 직접 다시 제출하도록 구성했습니다.

### 관리자 운영

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screens/admin-product-form.png" alt="관리자 조합별 재고 관리" />
    </td>
    <td width="50%">
      <img src="./docs/screens/admin-orders.png" alt="관리자 주문 목록" />
    </td>
  </tr>
  <tr>
    <td align="center">상품 및 조합별 재고 관리</td>
    <td align="center">주문 상태 관리</td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/screens/admin-returns.png" alt="관리자 반품 목록" />
    </td>
    <td width="50%">
      <img src="./docs/screens/admin-order-detail.png" alt="관리자 환불 기록" />
    </td>
  </tr>
  <tr>
    <td align="center">반품 상태 및 검색</td>
    <td align="center">주문 상세 및 환불 기록</td>
  </tr>
</table>

상품의 판매 상태, 입금 확인, 배송, 반품 결정 및 환불 기록을 Backend의 상태 모델과 연동합니다.

화면은 2026.12.04 기준 실제 애플리케이션에서 합성 데이터를 사용해 촬영했습니다.

## 2. 사용자 요청 흐름

```mermaid
flowchart LR
    A["상품 탐색"] --> B["옵션 선택"]
    B --> C["장바구니"]
    C --> D["주문서"]

    D --> E{"인증 상태"}

    E -->|회원| F["회원 주문"]
    E -->|비회원| G["비회원 주문"]

    F --> H["주문 상세"]
    G --> H

    H --> I["구매확정 / 취소 / 반품"]
```

회원은 인증된 계정으로 주문에 접근하고, 비회원은 주문번호와 주문 당시 연락처를 사용합니다.

주문 이후의 상태 및 금액은 서버 응답을 기준으로 표시합니다.

## 3. Frontend 설계

### API 요청 구조

```mermaid
flowchart TD
    PAGE["Page / Component"] --> DOMAIN["Domain API"]
    DOMAIN --> HTTP["Request / HTTP Client"]
    HTTP --> BE["NestJS API"]

    AUTH["Auth Context"] --> HTTP
    AUTH --> CART["Cart Context"]
    CART --> PAGE
```

화면 컴포넌트는 렌더링과 사용자 동작에 집중하고, 도메인 API와 공통 HTTP 계층에서 요청 형식 및 인증 처리를 담당합니다.

### 상태 관리 원칙

| 관리 대상 | 저장 및 처리 방식 |
| --- | --- |
| Access Token | 메모리 |
| Refresh Token | HttpOnly Cookie |
| 인증 상태 | Auth Context |
| 장바구니 | Cart Context, 계정별 localStorage |
| 주문 시도 | 계정별 sessionStorage |
| 주문 가격 및 상태 | Backend 응답 |

인증과 장바구니 복원이 끝난 이후 해당 계정의 데이터를 사용합니다. 이전 세션에서 발생한 지연 응답은 현재 계정에 반영하지 않습니다.

### 주문 요청의 안정성

응답을 받지 못한 주문의 재시도에서는 기존 `Idempotency-Key`를 유지합니다.

가격 변경, 재고 부족, 상태 충돌은 사용자가 최신 정보를 확인할 수 있도록 안내하며, 실패한 쓰기 요청을 자동으로 다시 제출하지 않습니다.

인증 만료 시에는 현재 화면을 유지하면서 재로그인을 유도합니다.

## 4. 테스트 및 검증

Jest와 React Testing Library를 사용해 화면 상태, API 요청 계약 및 사용자 동작을 검증했습니다.

| 검증 영역 | 주요 확인 사항 |
| --- | --- |
| 인증 | 초기 세션 복원, 지연 응답, 계정 전환 |
| 장바구니 | 계정별 데이터 분리, 선택 상품 복원 |
| 주문 | 멱등성 키 유지, 가격 재확인, 중복 제출 방지 |
| 관리자 | 상태 충돌 처리, 상품 편집, 반품 검색 |
| Chrome | 실제 회원, 비회원 및 관리자 주문 여정 |

### 최종 결과

| 구분 | 결과 |
| --- | --- |
| Jest / React Testing Library | 69개 통과 |
| CI Production Build | 성공 |
| 실제 FE/BE 및 PostgreSQL 연동 | 통과 |
| Chrome 주문 여정 검증 | 통과 |

검증 기준: 2026.12.03

### 알려진 한계

- 외부 PG, 택배사 API 및 이메일 비밀번호 복구 미지원
- 브라우저 탭 종료 이후 주문 시도 키 복원 제한
- 여러 탭 사이의 인증 응답 순서 동기화 제한
- 주문서의 옵션명 표시 및 색상 선택 UI 개선 필요

## 5. 기술 스택

| 구분 | 기술 |
| --- | --- |
| Framework | React 19.1 |
| Language | JavaScript |
| Routing | React Router DOM |
| API | Axios |
| State | Context API, Web Storage |
| Styling | Tailwind CSS |
| Build | React Scripts 5 |
| Test | Jest, React Testing Library |

## 6. 로컬 실행

### 설치

```bash
npm ci
```

### 환경 변수

Frontend 루트의 `.env.local`을 설정합니다.

```env
PORT=3001
REACT_APP_API_BASE=http://localhost:8081
REACT_APP_API_PREFIX=/api/v1
```

### 개발 서버

```bash
npm start
```

| 구분 | 주소 |
| --- | --- |
| Frontend | http://localhost:3001 |
| Backend API | http://localhost:8081/api/v1 |

### 테스트 및 빌드

```bash
npm test -- --watchAll=false --runInBand
npm run build
```

Backend를 함께 실행해야 실제 주문 및 관리자 기능을 사용할 수 있습니다.