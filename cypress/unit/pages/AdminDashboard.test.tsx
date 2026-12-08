import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import productReducer from "@/store/slices/productSlice";
import orderReducer from "@/store/slices/orderSlice";
import AdminDashboard from "@/views/AdminDashboard";
import { productService } from "@/services/product.service";
import { orderService } from "@/services/order.service";

vi.mock("@/services/product.service");
vi.mock("@/services/order.service");
const mockedProducts = vi.mocked(productService, true);
const mockedOrders = vi.mocked(orderService, true);

const activeVariant = {
  id: 11,
  productId: 1,
  name: "Blue",
  sku: "PHONE-BLUE",
  price: 999,
  stock: 10,
  img: "/blue.jpg",
  active: true,
};

const product = {
  id: 1,
  name: "Phone",
  description: "A phone",
  img: "/phone.jpg",
  price: 999,
  category: "smartphone",
  stock: 19,
  variants: [activeVariant],
  defaultVariantId: 11,
  variantCount: 2,
};

const createStore = () =>
  configureStore({
    reducer: { products: productReducer, orders: orderReducer },
    preloadedState: {
      products: {
        products: [product],
        loading: false,
        error: null,
        pagination: null,
        selectedProduct: null,
        filters: { searchTerm: "", page: 1 },
      },
      orders: {
        orders: [],
        currentOrder: null,
        isLoading: false,
        error: null,
        isCancelling: false,
        actionError: null,
        pagination: null,
        filters: {
          page: 1,
          limit: 10,
          sortBy: "createdAt" as const,
          sortOrder: "desc" as const,
        },
      },
    },
  });

const renderDashboard = () =>
  render(
    <Provider store={createStore()}>
      <AdminDashboard />
    </Provider>,
  );

const openEditAndSubmit = async () => {
  fireEvent.click(await screen.findByTestId("edit-product"));
  const form = screen.getByTestId("update-product-btn").closest("form")!;
  fireEvent.change(screen.getByTestId("product-description"), {
    target: { value: "Updated description" },
  });
  fireEvent.submit(form);
};

describe("AdminDashboard variant edit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedProducts.getAll.mockResolvedValue({
      products: [product],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockedOrders.getAll.mockResolvedValue({
      orders: [],
      pagination: { total: 0, totalPages: 0, page: 1, limit: 10 },
    });
    mockedProducts.update.mockResolvedValue({ ...product, description: "Updated description" });
  });

  it("uses the total variant count when only one option is active", async () => {
    renderDashboard();
    expect(await screen.findByTestId("edit-product")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("edit-product"));

    expect(await screen.findByTestId("multi-variant-stock")).toHaveTextContent(
      "Total stock across 2 options:",
    );
    expect(screen.getByTestId("manage-variants-link")).toHaveAttribute(
      "href",
      "/admin/products/1/variants",
    );
    expect(screen.queryByTestId("product-price")).not.toBeInTheDocument();
    expect(screen.queryByTestId("product-stock")).not.toBeInTheDocument();
  });

  it("submits only descriptive fields for one active plus one retired variant", async () => {
    renderDashboard();
    await screen.findByTestId("edit-product");
    await openEditAndSubmit();

    await waitFor(() => expect(mockedProducts.update).toHaveBeenCalled());
    const payload = mockedProducts.update.mock.calls[0][1];
    expect(payload).toMatchObject({
      name: "Phone",
      description: "Updated description",
      category: "smartphone",
      img: "/phone.jpg",
    });
    expect(payload).not.toHaveProperty("price");
    expect(payload).not.toHaveProperty("stock");
  });

  it("keeps the form open and shows the 409 from a product save", async () => {
    const message =
      "Product has multiple variants; update price or stock through the variant endpoints";
    mockedProducts.update.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message } },
    });
    renderDashboard();
    await screen.findByTestId("edit-product");
    await openEditAndSubmit();

    const error = await screen.findByTestId("dashboard-product-error");
    expect(error).toHaveTextContent(message);
    expect(error).toHaveAttribute("role", "alert");
    expect(screen.getByTestId("update-product-btn")).toBeInTheDocument();
    expect(screen.getByTestId("product-description")).toHaveValue("Updated description");
    expect(screen.getByTestId("dashboard-error-variants-link")).toHaveAttribute(
      "href",
      "/admin/products/1/variants",
    );
  });

  it("gives the filter and category selects accessible names", async () => {
    renderDashboard();

    expect(await screen.findByTestId("status-filter")).toHaveAccessibleName(
      "Filter orders by status",
    );
    expect(screen.getByTestId("product-category")).toHaveAccessibleName("Product category");
  });
});
