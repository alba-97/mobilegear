import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError } from "axios";
import { configureStore } from "@reduxjs/toolkit";
import returnsReducer, {
  fetchMyReturns,
  fetchAllReturns,
  requestReturn,
  decideReturn,
  setReturnFilter,
} from "@/store/slices/returnsSlice";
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

const createStore = () =>
  configureStore({
    reducer: { returns: returnsReducer },
  });

describe("returnsSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches my returns", async () => {
    mockedService.getMine.mockResolvedValue({ returns: [mockReturn] });
    const store = createStore();

    await store.dispatch(fetchMyReturns());

    expect(store.getState().returns.items).toHaveLength(1);
  });

  it("requests a return and prepends it", async () => {
    mockedService.request.mockResolvedValue(mockReturn);
    const store = createStore();

    await store.dispatch(
      requestReturn({
        orderId: 1,
        payload: { items: [{ productId: 1, quantity: 1 }], reason: "Faulty cable, please refund" },
      }),
    );

    expect(store.getState().returns.items[0].id).toBe(1);
  });

  it("stores request errors", async () => {
    const axiosError = new AxiosError("Request failed");
    axiosError.response = { data: { message: "Only completed orders can be returned" } } as never;
    mockedService.request.mockRejectedValue(axiosError);
    const store = createStore();

    await store.dispatch(
      requestReturn({
        orderId: 1,
        payload: { items: [{ productId: 1, quantity: 1 }], reason: "Faulty cable, please refund" },
      }),
    );

    expect(store.getState().returns.error).toContain("Only completed");
  });

  it("fetches all with the active filter and decides", async () => {
    mockedService.getAll.mockResolvedValue({ returns: [mockReturn] });
    mockedService.decide.mockResolvedValue({ ...mockReturn, status: "approved" });
    const store = createStore();
    store.dispatch(setReturnFilter("requested"));

    await store.dispatch(fetchAllReturns());

    expect(mockedService.getAll).toHaveBeenCalledWith("requested");

    await store.dispatch(decideReturn({ id: 1, status: "approved" }));

    expect(store.getState().returns.items[0].status).toBe("approved");
  });
});
