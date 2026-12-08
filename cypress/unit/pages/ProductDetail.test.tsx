import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import productReducer from "@/store/slices/productSlice";
import cartReducer from "@/store/slices/cartSlice";
import wishlistReducer from "@/store/slices/wishlistSlice";
import compareReducer from "@/store/slices/compareSlice";
import authReducer from "@/store/slices/authSlice";
import reviewReducer from "@/store/slices/reviewSlice";
import ProductDetail from "@/views/ProductDetail";
import { Product } from "@/interfaces/product";
import { productService } from "@/services/product.service";

vi.mock("@/services/product.service");
const mockedService = vi.mocked(productService, true);

const baseProduct: Product = {
  id: 1,
  name: "Phone X",
  description: "A premium phone",
  img: "/phone.jpg",
  price: 999,
  category: "smartphone",
  stock: 15,
};

const createStore = (
  overrides: Partial<{
    loading: boolean;
    error: string | null;
    selectedProduct: Product | null;
  }> = {},
) =>
  configureStore({
    reducer: {
      products: productReducer,
      cart: cartReducer,
      wishlist: wishlistReducer,
      compare: compareReducer,
      auth: authReducer,
      reviews: reviewReducer,
    },
    preloadedState: {
      products: {
        products: [],
        loading: false,
        error: null,
        pagination: null,
        selectedProduct: baseProduct,
        filters: { searchTerm: "", page: 1 },
        ...overrides,
      },
      cart: { items: [], totalItems: 0, totalPrice: 0 },
      auth: { user: null, isAuthenticated: false, isLoading: false, error: null },
      reviews: {
        reviews: [],
        summary: { avg: 0, count: 0, breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } },
        loading: false,
        error: null,
      },
    },
  });

describe("ProductDetail", () => {
  it("shows spinner when loading", () => {
    mockedService.getById.mockReturnValue(new Promise(() => {}));
    render(
      <Provider store={createStore({ loading: true, selectedProduct: null })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows error message", async () => {
    mockedService.getById.mockRejectedValue(new Error("Not found"));
    render(
      <Provider store={createStore({ error: null, selectedProduct: null })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Not found")).toBeInTheDocument();
  });

  it("shows product not found when no product and not loading", async () => {
    mockedService.getById.mockResolvedValue(null as unknown as Product);
    render(
      <Provider store={createStore({ selectedProduct: null })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Product not found.")).toBeInTheDocument();
  });

  it("shows 'in stock' for stock > 10", async () => {
    const product = { ...baseProduct, stock: 15 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("15 in stock")).toBeInTheDocument();
  });

  it("shows 'Only X left' for stock between 1 and 10", async () => {
    const product = { ...baseProduct, stock: 5 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Only 5 left")).toBeInTheDocument();
  });

  it("shows 'Out of stock' and disables button when stock is 0", async () => {
    const product = { ...baseProduct, stock: 0 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Out of stock")).toBeInTheDocument();
    expect(screen.getByTestId("add-to-cart")).toBeDisabled();
  });

  it("renders product details", async () => {
    mockedService.getById.mockResolvedValue(baseProduct);
    render(
      <Provider store={createStore()}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Phone X")).toBeInTheDocument();
    expect(screen.getByText("$999.00")).toBeInTheDocument();
    expect(screen.getByText("smartphone")).toBeInTheDocument();
  });

  it("increments and decrements quantity", async () => {
    const product = { ...baseProduct, stock: 10 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");
    fireEvent.click(screen.getByTestId("qty-increment"));
    expect(input).toHaveValue(2);
    fireEvent.click(screen.getByTestId("qty-decrement"));
    expect(input).toHaveValue(1);
  });

  it("does not decrement below 1", async () => {
    const product = { ...baseProduct, stock: 10 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");
    fireEvent.click(screen.getByTestId("qty-decrement"));
    expect(input).toHaveValue(1);
  });

  it("handles manual quantity input", async () => {
    const product = { ...baseProduct, stock: 10 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");
    fireEvent.change(input, { target: { value: "3" } });
    expect(input).toHaveValue(3);
  });

  it("clamps invalid manual input to 1", async () => {
    const product = { ...baseProduct, stock: 10 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");
    fireEvent.change(input, { target: { value: "" } });
    expect(input).toHaveValue(1);
  });

  it("hides quantity controls when out of stock", async () => {
    const product = { ...baseProduct, stock: 0 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    await screen.findByText("Out of stock");
    expect(screen.queryByTestId("qty-increment")).not.toBeInTheDocument();
    expect(screen.queryByTestId("qty-decrement")).not.toBeInTheDocument();
  });

  it("dispatches addToCart on click", async () => {
    mockedService.getById.mockResolvedValue(baseProduct);
    const store = createStore();
    render(
      <Provider store={store}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    fireEvent.click(await screen.findByText("Add to Cart"));
    expect(store.getState().cart.items).toHaveLength(1);
  });

  it("clamps manual input above stock to the available stock", async () => {
    const product = { ...baseProduct, stock: 3 };
    mockedService.getById.mockResolvedValue(product);
    render(
      <Provider store={createStore({ selectedProduct: product })}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");

    fireEvent.change(input, { target: { value: "10" } });

    expect(input).toHaveValue(3);
  });

  it("caps the cart line at stock when adding more than available", async () => {
    const product = { ...baseProduct, stock: 3 };
    mockedService.getById.mockResolvedValue(product);
    const store = createStore({ selectedProduct: product });
    render(
      <Provider store={store}>
        <>
          <ProductDetail productId="1" />
        </>
      </Provider>,
    );
    const input = await screen.findByDisplayValue("1");

    fireEvent.change(input, { target: { value: "99" } });
    fireEvent.click(screen.getByTestId("add-to-cart"));

    expect(store.getState().cart.items).toHaveLength(1);
    expect(store.getState().cart.items[0].quantity).toBe(3);
  });
});

const blueVariant = {
  id: 11,
  productId: 1,
  name: "Midnight Blue",
  sku: "PHONE-BLUE",
  price: 999,
  stock: 8,
  img: "/phone-blue.jpg",
  active: true,
};
const graphiteVariant = {
  id: 12,
  productId: 1,
  name: "Graphite",
  sku: "PHONE-GRAPHITE",
  price: 1099,
  stock: 3,
  img: "/phone-graphite.jpg",
  active: true,
};

const variantProduct: Product = {
  ...baseProduct,
  variants: [blueVariant, graphiteVariant],
  defaultVariantId: blueVariant.id,
};

describe("ProductDetail variants", () => {
  it("renders a selector for multiple variants and updates price, stock and image", async () => {
    mockedService.getById.mockResolvedValue(variantProduct);
    render(
      <Provider store={createStore({ selectedProduct: variantProduct })}>
        <ProductDetail productId="1" />
      </Provider>,
    );

    expect(await screen.findByTestId("variant-selector")).toBeInTheDocument();
    expect(screen.getByTestId("product-price")).toHaveTextContent("$999.00");

    fireEvent.click(screen.getByTestId(`variant-option-${graphiteVariant.id}`));

    expect(screen.getByTestId("product-price")).toHaveTextContent("$1099.00");
    expect(screen.getByTestId("stock-status")).toHaveTextContent("Only 3 left");
    expect(screen.getByAltText("Phone X")).toHaveAttribute("src", "/phone-graphite.jpg");
  });

  it("adds the selected variant to the cart", async () => {
    mockedService.getById.mockResolvedValue(variantProduct);
    const store = createStore({ selectedProduct: variantProduct });
    render(
      <Provider store={store}>
        <ProductDetail productId="1" />
      </Provider>,
    );

    fireEvent.click(await screen.findByTestId(`variant-option-${graphiteVariant.id}`));
    fireEvent.click(screen.getByTestId("add-to-cart"));

    const item = store.getState().cart.items[0];
    expect(item.variantId).toBe(graphiteVariant.id);
    expect(item.variantLabel).toBe("Graphite");
    expect(item.price).toBe(1099);
    expect(item.img).toBe("/phone-graphite.jpg");
  });

  it("hides the selector for a single active variant", async () => {
    const single: Product = {
      ...baseProduct,
      variants: [blueVariant],
      defaultVariantId: blueVariant.id,
    };
    mockedService.getById.mockResolvedValue(single);
    render(
      <Provider store={createStore({ selectedProduct: single })}>
        <ProductDetail productId="1" />
      </Provider>,
    );
    await screen.findByText("Phone X");
    expect(screen.queryByTestId("variant-selector")).not.toBeInTheDocument();
  });

  it("does not send a customer-facing label for a single-variant product", async () => {
    const single: Product = {
      ...baseProduct,
      variants: [blueVariant],
      defaultVariantId: blueVariant.id,
    };
    mockedService.getById.mockResolvedValue(single);
    const store = createStore({ selectedProduct: single });
    render(
      <Provider store={store}>
        <ProductDetail productId="1" />
      </Provider>,
    );
    fireEvent.click(await screen.findByTestId("add-to-cart"));
    expect(store.getState().cart.items[0].variantId).toBe(blueVariant.id);
    expect(store.getState().cart.items[0].variantLabel).toBe("");
  });

  it("shows out-of-stock variants as disabled", async () => {
    const withOutOfStock: Product = {
      ...baseProduct,
      variants: [blueVariant, { ...graphiteVariant, stock: 0 }],
      defaultVariantId: blueVariant.id,
    };
    mockedService.getById.mockResolvedValue(withOutOfStock);
    render(
      <Provider store={createStore({ selectedProduct: withOutOfStock })}>
        <ProductDetail productId="1" />
      </Provider>,
    );
    expect(await screen.findByTestId(`variant-option-${graphiteVariant.id}`)).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("selects the first in-stock variant when the default is sold out", async () => {
    const soldOutDefault: Product = {
      ...baseProduct,
      variants: [{ ...blueVariant, stock: 0 }, graphiteVariant],
      defaultVariantId: blueVariant.id,
    };
    mockedService.getById.mockResolvedValue(soldOutDefault);
    render(
      <Provider store={createStore({ selectedProduct: soldOutDefault })}>
        <ProductDetail productId="1" />
      </Provider>,
    );

    expect(await screen.findByTestId("product-price")).toHaveTextContent("$1099.00");
    expect(screen.getByTestId("stock-status")).toHaveTextContent("Only 3 left");
    expect(screen.getByRole("group", { name: "Options" })).toBeInTheDocument();
  });

  it("disables add-to-cart when there is no active variant", async () => {
    const inactive: Product = {
      ...baseProduct,
      variants: [{ ...blueVariant, active: false }],
      defaultVariantId: null,
    };
    mockedService.getById.mockResolvedValue(inactive);
    render(
      <Provider store={createStore({ selectedProduct: inactive })}>
        <ProductDetail productId="1" />
      </Provider>,
    );
    expect(await screen.findByTestId("add-to-cart")).toHaveTextContent("Unavailable");
    expect(screen.getByTestId("add-to-cart")).toBeDisabled();
  });
});
