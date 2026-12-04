import { render, screen } from "@testing-library/react";
import BankInstructions from "./BankInstructions";
import { SystemAPI } from "shared/api/system.api";

jest.mock("shared/api/system.api", () => ({ SystemAPI: { bankAccount: jest.fn() } }));

it.each([
  [null, "입금 안내가 아직 등록되지 않았습니다."],
  [{ value: "", updatedAt: "2026-12-03" }, "등록된 입금 안내 내용이 비어 있습니다."],
])("distinguishes an absent row from an empty saved policy", async (row, message) => {
  SystemAPI.bankAccount.mockResolvedValueOnce(row);
  render(<BankInstructions />);
  expect(await screen.findByText(message)).toBeTruthy();
});

it("reports a failed policy request", async () => {
  SystemAPI.bankAccount.mockRejectedValueOnce(new Error("offline"));
  render(<BankInstructions />);
  expect(await screen.findByText(/불러올 수 없습니다/)).toBeTruthy();
});
