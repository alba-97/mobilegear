import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import returnsReducer from "@/store/slices/returnsSlice";
import AdminReturns from "@/views/admin/Returns";
import { returnService } from "@/services/return.service";

vi.mock("@/services/return.service");
const mockedService = vi.mocked(returnService, true);

const mockReturn = {
  id: 1,
  orderId: 1,
  userId: 2,
  userEmail: "user@test.com",
  status: "requested" as const,
  reason: "Faulty cable",
  items: [{ productId: 1, productName: "Charger", quantity: 1, price: 49 }],
  totalRefund: 49,
  createdAt: "2026-02-04T10:00:00.000Z",
  updatedAt: "2026-02-04T10:00:00.000Z",
};

const renderWith = () => {
  const store = configureStore({ reducer: { returns: returnsReducer } });
  return render(
    <Provider store={store}>
      <AdminReturns />
    </Provider>,
  );
};

describe("Admin Returns page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ returns: [mockReturn] });
    window.confirm = vi.fn(() => true);
  });

  it("lists return requests", async () => {
    renderWith();
    expect(await screen.findByTestId("admin-returns-heading")).toBeInTheDocument();
    expect(await screen.findByTestId("admin-return-title")).toHaveTextContent("user@test.com");
  });

  it("approves a requested return", async () => {
    mockedService.decide.mockResolvedValue({ ...mockReturn, status: "approved" });
    renderWith();
    await screen.findByTestId("admin-return-card");

    fireEvent.click(screen.getByTestId("admin-return-approve"));

    expect(mockedService.decide).toHaveBeenCalledWith(1, "approved");
  });

  it("filters by status", async () => {
    renderWith();
    await screen.findByTestId("admin-return-card");

    fireEvent.change(screen.getByTestId("admin-returns-filter"), { target: { value: "refunded" } });

    expect(mockedService.getAll).toHaveBeenLastCalledWith("refunded");
  });
});
