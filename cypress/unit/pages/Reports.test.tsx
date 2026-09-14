import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import axios from "axios";
import reportsReducer from "@/store/slices/reportsSlice";
import Reports from "@/views/admin/Reports";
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

const store = configureStore({
  reducer: { reports: reportsReducer },
});

const renderWith = () =>
  render(
    <Provider store={store}>
      <Reports />
    </Provider>,
  );

describe("Admin Reports page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockResolvedValue({ data: report });
  });

  it("shows headline stats and charts", async () => {
    renderWith();
    expect(await screen.findByTestId("reports-heading")).toBeInTheDocument();
    expect(await screen.findByTestId("report-revenue")).toHaveTextContent("$1000.00");
    expect(screen.getByTestId("report-orders")).toHaveTextContent("4");
    expect(screen.getAllByTestId("chart-bar").length).toBeGreaterThan(0);
    expect(screen.getByTestId("top-product")).toHaveTextContent("Phone");
  });
});
