import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import returnsReducer from "@/store/slices/returnsSlice";
import ReturnRequestForm from "@/components/ReturnRequestForm";
import { returnService } from "@/services/return.service";
import { Order } from "@/store/slices/orderSlice";

vi.mock("@/services/return.service");
const mockedService = vi.mocked(returnService, true);

const mockOrder = {
  id: 1,
  userId: 2,
  items: [{ productId: 1, quantity: 2, price: 49 }],
  total: 98,
  paymentIntentId: "mock_pi_1",
  status: "completed",
  shippingAddress: {
    street: "Main 1",
    city: "Springfield",
    state: "SP",
    zipCode: "10001",
    country: "US",
  },
  createdAt: "2026-01-20T10:00:00.000Z",
} as unknown as Order;

const onDone = vi.fn();

const renderWith = () => {
  const store = configureStore({ reducer: { returns: returnsReducer } });
  return render(
    <Provider store={store}>
      <ReturnRequestForm order={mockOrder} onDone={onDone} />
    </Provider>,
  );
};

describe("ReturnRequestForm", () => {
  it("requires selecting an item", async () => {
    renderWith();
    fireEvent.change(screen.getByTestId("return-reason"), {
      target: { value: "This cable never worked properly" },
    });
    fireEvent.click(screen.getByTestId("return-submit"));
    expect(await screen.findByTestId("return-error")).toHaveTextContent("Select at least one item");
  });

  it("submits the selected items", async () => {
    mockedService.request.mockResolvedValue({
      id: 9,
      orderId: 1,
      userId: 2,
      userEmail: "user@test.com",
      status: "requested",
      reason: "This cable never worked properly",
      items: [],
      totalRefund: 49,
      createdAt: "2026-02-10T10:00:00.000Z",
      updatedAt: "2026-02-10T10:00:00.000Z",
    });
    const done = vi.fn();
    const store = configureStore({ reducer: { returns: returnsReducer } });
    render(
      <Provider store={store}>
        <ReturnRequestForm order={mockOrder} onDone={done} />
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("return-item-check"));
    fireEvent.change(screen.getByTestId("return-reason"), {
      target: { value: "This cable never worked properly" },
    });
    fireEvent.click(screen.getByTestId("return-submit"));
    expect(await screen.findByText("Request return")).toBeInTheDocument();
    expect(done).toHaveBeenCalled();
    expect(mockedService.request).toHaveBeenCalledWith(1, {
      items: [{ productId: 1, quantity: 1 }],
      reason: "This cable never worked properly",
    });
  });

  it("sends the variant id when the order line has one", async () => {
    const variantOrder = {
      ...mockOrder,
      items: [
        { productId: 1, variantId: 7, variantLabel: "Blue", quantity: 2, price: 49 },
        { productId: 1, variantId: 8, variantLabel: "Black", quantity: 1, price: 49 },
      ],
    } as unknown as Order;
    mockedService.request.mockResolvedValue({
      id: 10,
      orderId: 1,
      userId: 2,
      userEmail: "user@test.com",
      status: "requested",
      reason: "This cable never worked properly",
      items: [],
      totalRefund: 49,
      createdAt: "2026-02-10T10:00:00.000Z",
      updatedAt: "2026-02-10T10:00:00.000Z",
    });
    const store = configureStore({ reducer: { returns: returnsReducer } });
    render(
      <Provider store={store}>
        <ReturnRequestForm order={variantOrder} onDone={vi.fn()} />
      </Provider>,
    );

    expect(screen.getAllByTestId("return-item")).toHaveLength(2);
    fireEvent.click(screen.getAllByTestId("return-item-check")[1]);
    fireEvent.change(screen.getByTestId("return-reason"), {
      target: { value: "The black one stopped charging" },
    });
    fireEvent.click(screen.getByTestId("return-submit"));

    expect(mockedService.request).toHaveBeenCalledWith(1, {
      items: [{ productId: 1, variantId: 8, quantity: 1 }],
      reason: "The black one stopped charging",
    });
  });
});
