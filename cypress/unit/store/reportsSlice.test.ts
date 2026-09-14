import { describe, it, expect, vi, beforeEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import axios from "axios";
import reportsReducer, { fetchReports, setPeriod } from "@/store/slices/reportsSlice";
import type { SalesReport } from "@/lib/reports";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const report: SalesReport = {
  revenue: 1000,
  orders: 4,
  avgTicket: 250,
  discountGiven: 20,
  byDay: [{ day: "2026-02-09", revenue: 1000, orders: 4 }],
  byCategory: [{ category: "smartphone", revenue: 1000, units: 4 }],
  topProducts: [{ productId: 1, name: "Phone", units: 4, revenue: 1000 }],
  byStatus: [{ status: "completed", count: 4 }],
};

const createStore = () =>
  configureStore({
    reducer: { reports: reportsReducer },
  });

describe("reportsSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the report for the requested period", async () => {
    mockedAxios.get.mockResolvedValue({ data: report });
    const store = createStore();

    await store.dispatch(fetchReports(7));

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/reports?days=7", {
      withCredentials: true,
    });
    expect(store.getState().reports.report?.revenue).toBe(1000);
    expect(store.getState().reports.period).toBe(7);
  });

  it("changes the period", () => {
    const store = createStore();
    store.dispatch(setPeriod(90));
    expect(store.getState().reports.period).toBe(90);
  });
});
