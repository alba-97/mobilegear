import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import axios from "axios";
import inventoryReducer from "@/store/slices/inventorySlice";
import Inventory from "@/views/admin/Inventory";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const product = {
  id: 1,
  name: "Low Phone",
  description: "desc",
  img: "/img.jpg",
  price: 100,
  category: "smartphone",
  stock: 2,
};

const payload = {
  threshold: 5,
  lowStock: [product],
  stats: { products: 36, units: 100, outOfStock: 0, inventoryValue: 5000 },
};

const store = configureStore({
  reducer: { inventory: inventoryReducer },
});

const renderWith = () =>
  render(
    <Provider store={store}>
      <Inventory />
    </Provider>,
  );

describe("Admin Inventory page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockResolvedValue({ data: payload });
  });

  it("shows stats and low stock rows", async () => {
    renderWith();
    expect(await screen.findByTestId("inventory-heading")).toBeInTheDocument();
    expect(await screen.findByTestId("stat-value")).toHaveTextContent("$5000.00");
    expect(screen.getByTestId("inventory-name")).toHaveTextContent("Low Phone");
  });

  it("restocks a product", async () => {
    mockedAxios.post.mockResolvedValue({ data: { product: { ...product, stock: 12 }, added: 10 } });
    renderWith();
    await screen.findByTestId("inventory-row");

    fireEvent.change(screen.getByTestId("restock-qty"), { target: { value: "10" } });
    fireEvent.click(screen.getByTestId("restock-btn"));

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/admin/inventory",
      { productId: 1, quantity: 10 },
      { withCredentials: true },
    );
  });

  it("shows healthy state when nothing is low", async () => {
    mockedAxios.get.mockResolvedValue({
      data: { ...payload, lowStock: [] },
    });
    renderWith();
    expect(await screen.findByTestId("inventory-healthy")).toBeInTheDocument();
  });

  it("stacks the stat cards on phones and keeps the 2/4-column rhythm above", async () => {
    renderWith();
    const stats = await screen.findByTestId("inventory-stats");

    expect(stats).toHaveClass("grid");
    expect(stats).toHaveClass("grid-cols-1");
    expect(stats).toHaveClass("sm:grid-cols-2");
    expect(stats).toHaveClass("lg:grid-cols-4");
    expect(screen.getByTestId("stat-value")).toHaveTextContent("$5000.00");
    expect(screen.getByTestId("stat-products")).toHaveTextContent("36");
    expect(screen.getByTestId("stat-units")).toHaveTextContent("100");
    expect(screen.getByTestId("stat-out")).toHaveTextContent("0");
  });
});
