import { useEffect, useState } from "react";
import { SystemAPI } from "shared/api/system.api";

export default function BankInstructions() {
  const [message, setMessage] = useState("입금 안내를 불러오는 중입니다.");
  useEffect(() => {
    let active = true;
    SystemAPI.bankAccount().then(policy => {
      if (!active) return;
      if (!policy?.updatedAt && !policy?.value) setMessage("입금 안내가 아직 등록되지 않았습니다.");
      else setMessage(policy.value?.trim() || "등록된 입금 안내 내용이 비어 있습니다.");
    }).catch(() => {
      if (active) setMessage("입금 안내를 불러올 수 없습니다. 다시 확인해주세요.");
    });
    return () => { active = false; };
  }, []);
  return <p className="text-sm whitespace-pre-line" aria-live="polite">{message}</p>;
}
