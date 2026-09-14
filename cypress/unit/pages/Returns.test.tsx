import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import returnsReducer from "@/store/slices/returnsSlice";
import Returns from "@/views/Returns";
import { returnService } from "@/services/return.service";

vi.mock("@/services/return.service");
const mockedService = vi.mocked(returnService, true);

const mockReturn = {
  id: 1,
  orderId: 1,
  userId: 2,
  userEmail: "user@test.com",
  status: "requested" as const,
  reason: "Faulty cable, please refund",
  items: [{ productId: 1, productName: "Charger", quantity: 1, price: 49 }],
  totalRefund: 49,
  createdAt: "2026-02-04T10:00:00.000Z",
  updatedAt: "2026-02-04T10:00:00.000Z",
};

const renderWith = () => {
  const store = configureStore({ reducer: { returns: returnsReducer } });
  return render(
    <Provider store={store}>
      <Returns />
    </Provider>,
  );
};

describe("Returns page", () => {
  it("shows empty state without requests", async () => {
    mockedService.getMine.mockResolvedValue({ returns: [] });
    renderWith();
    expect(await screen.findByTestId("returns-empty")).toBeInTheDocument();
  });

  it("lists requests with status and refund", async () => {
    mockedService.getMine.mockResolvedValue({ returns: [mockReturn] });
    renderWith();
    expect(await screen.findByTestId("return-card")).toBeInTheDocument();
    expect(screen.getByTestId("return-status-requested")).toBeInTheDocument();
    expect(screen.getByTestId("return-total")).toHaveTextContent("$49.00");
  });
});
