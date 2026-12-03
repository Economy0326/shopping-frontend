import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { request } from "shared/api/request";
import AdminNoticesPage from "./AdminNoticesPage";
import AdminReturnsPage from "./AdminReturnsPage";

jest.mock("shared/api/request", () => ({ request: jest.fn(), getApiErrorMessage: () => "오류" }));
jest.mock("react-router-dom", () => ({ Link: ({ children }) => children }), { virtual: true });

it("edits the selected notice using its list body and the admin PATCH route", async () => {
  const rows = [{ id: "n1", title: "합성 공지", body: "기존 내용" }];
  request.mockImplementation(async (_, config) => {
    if (config.method === "PATCH") rows[0] = { ...rows[0], ...config.body };
    return { data: [...rows], meta: { page: 1, size: 20, total: 1 } };
  });
  render(<AdminNoticesPage />);
  await screen.findByText("#n1", { exact: false });
  fireEvent.click(screen.getByText("edit"));
  fireEvent.change(screen.getByPlaceholderText("내용"), { target: { value: "변경 내용" } });
  fireEvent.click(screen.getByText("저장"));
  await waitFor(() => expect(request).toHaveBeenCalledWith("/admin/notices/n1", {
    method: "PATCH", body: { title: "합성 공지", body: "변경 내용" },
  }));
  await waitFor(() => expect(screen.getAllByText("변경 내용").length).toBeGreaterThan(0));
});

it("retains applied order and status filters on the next page and renders an empty result", async () => {
  request.mockImplementation(async (_, { params }) => ({
    data: params.page === 1 ? [{ id: 1, orderId: "O-filter", status: "APPROVED" }] : [],
    meta: { page: params.page, size: 20, total: 21 },
  }));
  render(<AdminReturnsPage />);
  fireEvent.change(screen.getByPlaceholderText("orderId 검색"), { target: {value:"  O-filter  "} });
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  fireEvent.change(screen.getByRole("combobox"), {target:{value:"APPROVED"}});
  await waitFor(() => expect(request).toHaveBeenCalledWith("/admin/returns", {
    params:{ page:1, size:20, status:"APPROVED", q:"O-filter" },
  }));
  fireEvent.change(screen.getByPlaceholderText("orderId 검색"), { target:{value:"unsent"} });
  fireEvent.click(await screen.findByText("다음 페이지"));
  await screen.findByText("반품이 없습니다.");
  expect(request).toHaveBeenLastCalledWith("/admin/returns", {
    params:{ page:2, size:20, status:"APPROVED", q:"O-filter" },
  });
});

it("distinguishes a failed list request from an empty search", async () => {
  request.mockRejectedValueOnce(new Error("offline"));
  render(<AdminReturnsPage />);
  expect((await screen.findByRole("alert")).textContent).toBe("오류");
  expect(screen.queryByText("반품이 없습니다.")).toBeNull();
});
