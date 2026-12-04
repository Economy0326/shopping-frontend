import { render, screen, fireEvent } from "@testing-library/react";
import ProductPage from "./ProductPage";
import { ProductsAPI } from "../api/products.api";
const mockAdd = jest.fn();
jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => mockAdd,
    useParams: () => ({ id: "1" }),
    NavLink: () => null,
  }),
  { virtual: true },
);
jest.mock("features/cart/context/CartContext", () => ({
  useCart: () => ({ addToCart: mockAdd }),
}));
jest.mock("shared/api/httpClient", () => ({ api: {} }));
jest.mock("shared/api/system.api", () => ({
  SystemAPI: { policy: async () => ({ value: "" }) },
}));
jest.mock("../api/products.api", () => ({ ProductsAPI: { get: jest.fn() } }));

it.each([[-15, 85], [20, 120], [undefined, 100]])("excludes retired pairs and uses the selected combination adjustment %s", async (priceDelta, expectedPrice) => {
  ProductsAPI.get.mockResolvedValue({
    data: {
      id: 1,
      name: "fixture",
      categorySlug: "outer",
      price: 100,
      images: [],
      optionGroups: ["size", "color"].map((key, i) => ({
        key,
        options: (i ? ["blue", "red"] : ["M", "L"]).map((value) => ({
          value,
          stock: 3,
        })),
      })),
      combinations: [
        { size: "M", color: "red", stock: 2, priceDelta },
        { size: "L", color: "blue", stock: 1 },
      ],
    },
  });
  render(<ProductPage />);
  fireEvent.click(await screen.findByRole("radio", { name: "사이즈 M" }));
  expect(screen.getByRole("radio", { name: "색상 blue" }).disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "색상 red" }));
  expect(screen.getByText(`PRICE ${expectedPrice} WON`)).toBeTruthy();
  fireEvent.click(
    screen.getAllByRole("button", { name: "장바구니에 담기" })[0],
  );
  expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 1, {
    optionValues: { size: "M", color: "red" },
    priceDelta: priceDelta ?? 0,
  });
});
