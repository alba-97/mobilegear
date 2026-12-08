import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import SearchBox from "@/components/SearchBox";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const suggestions = [
  { id: 1, name: "Bass Buds 2", price: 129, category: "accessories", img: "/img.jpg" },
];

function mockFetch(body: unknown) {
  window.fetch = vi.fn().mockResolvedValue({
    json: () => Promise.resolve(body),
  }) as unknown as typeof fetch;
}

describe("SearchBox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockFetch({ suggestions: [] });
  });

  it("navigates to the catalog on submit", async () => {
    render(<SearchBox />);

    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "buds" } });
    fireEvent.submit(screen.getByTestId("navbar-search").closest("form")!);

    expect(mockPush).toHaveBeenCalledWith("/products?searchTerm=buds&page=1");
  });

  it("calls onNavigate after a submit navigates", () => {
    const onNavigate = vi.fn();
    render(<SearchBox onNavigate={onNavigate} />);

    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "buds" } });
    fireEvent.submit(screen.getByTestId("navbar-search").closest("form")!);

    expect(mockPush).toHaveBeenCalledWith("/products?searchTerm=buds&page=1");
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("shows suggestions after typing", async () => {
    mockFetch({ suggestions });
    render(<SearchBox />);

    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "buds" } });

    expect(await screen.findByTestId("search-suggestion")).toHaveTextContent("Bass Buds 2");
  });

  it("shows recent history on focus when empty", async () => {
    render(<SearchBox />);
    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "buds" } });
    fireEvent.submit(screen.getByTestId("navbar-search").closest("form")!);

    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "" } });
    fireEvent.focus(screen.getByTestId("navbar-search"));

    expect(await screen.findByTestId("search-history-item")).toHaveTextContent("buds");
  });

  it("clears the history", async () => {
    render(<SearchBox />);
    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "buds" } });
    fireEvent.submit(screen.getByTestId("navbar-search").closest("form")!);
    fireEvent.change(screen.getByTestId("navbar-search"), { target: { value: "" } });
    fireEvent.focus(screen.getByTestId("navbar-search"));

    fireEvent.click(await screen.findByTestId("search-history-clear"));

    expect(window.localStorage.getItem("mg_search_history")).toBeNull();
  });
});
