import { Link } from "react-router-dom";

export default function PasswordResetRequestPage() {
  return (
    <main className="max-w-md mx-auto p-6">
      <h1 className="text-xl font-bold mb-3">비밀번호 재설정</h1>
      <p>현재 이메일을 통한 비밀번호 재설정은 제공하지 않습니다.</p>
      <Link to="/" className="inline-block mt-4 underline">홈으로 돌아가기</Link>
    </main>
  );
}
