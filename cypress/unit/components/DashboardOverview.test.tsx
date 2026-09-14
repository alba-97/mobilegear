import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import DashboardOverview from "@/components/DashboardOverview";

const orders = [
  { id: 1, total: 100, status: "completed" },
  { id: 2, total: 50, status: "pending" },
  { id: 3, total: 25, status: "cancelled" },
];

const products = [
  { id: 1, name: "Phone", stock: 2, price: 100 },
  { id: 2, name: "Case", stock: 0, price: 10 },
  { id: 3, name: "Charger", stock: 50, price: 30 },
];

describe("DashboardOverview", () => {
  it("shows revenue excluding cancelled orders", () => {
    render(<DashboardOverview orders={orders} products={products} />);
    expect(screen.getByTestId("overview-revenue")).toHaveTextContent("$150.00");
    expect(screen.getByTestId("overview-pending")).toHaveTextContent("1");
  });

  it("lists low stock products with inventory link", () => {
    render(<DashboardOverview orders={orders} products={products} />);
    expect(screen.getByTestId("overview-low")).toHaveTextContent("2");
    expect(screen.getByTestId("overview-out")).toHaveTextContent("1");
    expect(screen.getAllByTestId("overview-low-item")).toHaveLength(2);
    expect(screen.getByTestId("overview-inventory-link")).toHaveAttribute(
      "href",
      "/admin/inventory",
    );
  });

  it("hides the restock panel when stock is healthy", () => {
    render(
      <DashboardOverview orders={orders} products={[{ id: 9, name: "Ok", stock: 30, price: 5 }]} />,
    );
    expect(screen.queryByTestId("overview-low-heading")).not.toBeInTheDocument();
  });
});
