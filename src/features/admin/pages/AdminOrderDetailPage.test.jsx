import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminOrderDetailPage from "./AdminOrderDetailPage";
import { api } from "shared/api/httpClient";
import { notify } from "shared/ui/notify";

jest.mock("react-router-dom", () => ({
  useParams: () => ({ id: "fixture" }),
  Link: ({ children }) => children,
}), { virtual: true });
jest.mock("shared/api/httpClient", () => ({ api: { request: jest.fn() } }));
jest.mock("shared/ui/notify", () => ({ notify: { success: jest.fn(), error: jest.fn() } }));

const detail = (total, status) => ({ data: { data: {
  id: "fixture", status: "DELIVERED", return: { id: 1, status }, amounts: { grandTotal: total },
} } });

async function submitRefund() {
  fireEvent.change(await screen.findByPlaceholderText(/환불 메모/), { target: { value: "fixture memo" } });
  fireEvent.click(screen.getByRole("button", { name: "환불기록" }));
  fireEvent.click(await screen.findByRole("button", { name: "기록", exact: true }));
}

beforeEach(() => jest.clearAllMocks());

it("submits the exact snapshot for an approved zero-total order", async () => {
  api.request.mockResolvedValueOnce(detail(0, "APPROVED"))
    .mockResolvedValueOnce({ data: { data: true } }).mockResolvedValueOnce(detail(0, "REFUNDED"));
  render(<AdminOrderDetailPage />);
  await submitRefund();
  await screen.findByText("반품:REFUNDED");
  expect(api.request).toHaveBeenNthCalledWith(2, expect.objectContaining({
    method: "POST", data: { amount: 0, memo: "fixture memo" },
  }));
  expect(notify.success).toHaveBeenCalledTimes(1);
});

it.each([400, 409])("shows the server error for %i and reads the order without retrying", async status => {
  api.request.mockResolvedValueOnce(detail(100, "APPROVED"))
    .mockRejectedValueOnce({ response: { status, data: { error: { message: "처리 상태를 확인하세요" } } } })
    .mockResolvedValueOnce(detail(100, "REFUNDED"));
  render(<AdminOrderDetailPage />);
  await submitRefund();
  await screen.findByText("반품:REFUNDED");
  expect(notify.error).toHaveBeenCalledWith("처리 상태를 확인하세요");
  expect(notify.success).not.toHaveBeenCalled();
  expect(api.request.mock.calls.map(([config]) => config.method)).toEqual(["GET","POST","GET"]);
  await waitFor(() => expect(screen.getByRole("button", { name: "환불기록" }).disabled).toBe(true));
});
