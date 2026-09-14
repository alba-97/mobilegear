import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import OrderTimeline from "@/components/OrderTimeline";

const events = [
  { id: 1, status: "completed", note: "Order placed", createdAt: "2026-01-20T10:00:00.000Z" },
  { id: 2, status: "shipped", note: "", createdAt: "2026-01-22T10:00:00.000Z" },
];

describe("OrderTimeline", () => {
  it("renders nothing without events", () => {
    const { container } = render(<OrderTimeline events={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders each event with status and date", () => {
    render(<OrderTimeline events={events} trackingRef="MG-000001-TRK" />);
    expect(screen.getAllByTestId("timeline-event")).toHaveLength(2);
    expect(screen.getByTestId("tracking-ref")).toHaveTextContent("MG-000001-TRK");
  });

  it("shows event notes when present", () => {
    render(<OrderTimeline events={events} />);
    expect(screen.getByText(/Order placed/)).toBeInTheDocument();
  });
});
