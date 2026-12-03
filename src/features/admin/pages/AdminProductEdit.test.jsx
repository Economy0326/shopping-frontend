import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminProductEdit from "./AdminProductEdit";
import AdminProductNew from "./AdminProductNew";
import { AdminProductsAPI } from "features/admin/api/adminProducts.api";

const mockNavigate = jest.fn();
jest.mock(
  "react-router-dom",
  () => ({ useParams: () => ({ id: "1" }), useNavigate: () => mockNavigate }),
  { virtual: true },
);
jest.mock("features/admin/api/adminProducts.api", () => ({
  AdminProductsAPI: {
    get: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
  },
}));
jest.mock("shared/ui/notify", () => ({
  notify: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("shared/api/httpClient", () => ({ api: {} }));
beforeEach(() => {
  jest.clearAllMocks();
  AdminProductsAPI.get.mockResolvedValue({
    data: {
      id: 1,
      name: "fixture",
      categorySlug: "outer",
      price: 50,
      updatedAt: "version",
      variants: [
        { id: 7, size: "M", color: "blue", stock: 3, isActive: true },
        { id: 8, size: "L", color: "blue", stock: 9, isActive: false },
      ],
    },
  });
  AdminProductsAPI.update.mockResolvedValue({ data: { id: 1 } });
});
const save = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "상품 수정", exact: true }),
  );

it("sends metadata without options or inventory and returns to the refreshed list", async () => {
  render(<AdminProductEdit />);
  await screen.findByDisplayValue("fixture");
  expect(screen.getByLabelText("파일 선택").accept).toBe("image/jpeg,image/png,image/webp,image/gif");
  expect(screen.getAllByLabelText("조합 재고").map((el) => el.value)).toEqual([
    "3",
    "9",
  ]);
  fireEvent.change(screen.getByLabelText("한 줄 설명"), {
    target: { value: "new" },
  });
  save();
  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith("/admin/products"),
  );
  const payload = AdminProductsAPI.update.mock.calls[0][1];
  expect(payload.description).toBe("new");
  expect(payload.variantEdits).toBeUndefined();
  expect(payload.optionGroups).toBeUndefined();
});

it("sends only explicit changes and shows conflicts without retrying", async () => {
  AdminProductsAPI.update.mockRejectedValueOnce({ response: { status: 409 } });
  render(<AdminProductEdit />);
  await screen.findByDisplayValue("fixture");
  fireEvent.change(screen.getAllByLabelText("조합 재고")[0], {
    target: { value: "5" },
  });
  fireEvent.click(screen.getAllByRole("checkbox")[1]);
  save();
  await screen.findByText(/새로고침 후 다시 확인/);
  expect(AdminProductsAPI.update).toHaveBeenCalledTimes(1);
  expect(AdminProductsAPI.update.mock.calls[0][1].variantEdits).toEqual([
    { id: 7, stock: 5, expectedStock: 3 },
    { id: 8, isActive: true },
  ]);
  expect(mockNavigate).not.toHaveBeenCalled();
});

it("registers a new combination with its own starting stock", async () => {
  AdminProductsAPI.create.mockResolvedValue({ data: { id: 12 } });
  render(<AdminProductNew />);
  expect(screen.getByLabelText("파일 선택").accept).toBe("image/jpeg,image/png,image/webp,image/gif");
  fireEvent.change(screen.getByLabelText("상품명"), {
    target: { value: "fixture" },
  });
  fireEvent.change(screen.getByLabelText("사이즈"), { target: { value: "L" } });
  fireEvent.change(screen.getByLabelText("조합 재고"), {
    target: { value: "4" },
  });
  fireEvent.submit(screen.getByLabelText("상품명").closest("form"));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/product/12"));
  expect(AdminProductsAPI.create.mock.calls[0][0].variantEdits).toEqual([
    { size: "L", color: "", stock: 4 },
  ]);
});
