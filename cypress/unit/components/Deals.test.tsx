import { render, screen, waitFor, within, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Deals from "@/components/Deals";
import { couponService } from "@/services/coupon.service";
import type { PublicCoupon } from "@/interfaces/coupon";

vi.mock("@/services/coupon.service");
const mockedService = vi.mocked(couponService, true);

const welcome: PublicCoupon = {
  code: "WELCOME10",
  kind: "percent",
  value: 10,
  minTotal: 0,
  endsAt: "2027-01-01",
};

const gear: PublicCoupon = {
  code: "GEAR20",
  kind: "fixed",
  value: 20,
  minTotal: 150,
  endsAt: "2026-12-31T00:00:00.000Z",
};

const freeship: PublicCoupon = {
  code: "FREESHIP",
  kind: "freeship",
  value: 1,
  minTotal: 50,
  endsAt: "2026-12-15T00:00:00.000Z",
};

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useRealTimers();
  mockedService.getPublic.mockReset();
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const renderDeals = (coupons: PublicCoupon[]) => {
  mockedService.getPublic.mockResolvedValue({ coupons });
  return render(<Deals />);
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe("Deals", () => {
  it("stays hidden while the request is loading", () => {
    mockedService.getPublic.mockReturnValue(new Promise(() => {}));

    render(<Deals />);

    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });

  it("hides when no coupons qualify", async () => {
    renderDeals([]);
    await waitFor(() => expect(mockedService.getPublic).toHaveBeenCalledTimes(1));
    await flush();

    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });

  it("hides when the endpoint fails", async () => {
    mockedService.getPublic.mockRejectedValue(new Error("offline"));
    render(<Deals />);
    await flush();

    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });

  it("hides when the payload is not an array", async () => {
    mockedService.getPublic.mockResolvedValue({ coupons: null } as never);
    render(<Deals />);
    await flush();

    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });

  it("renders code, value, minimum and UTC expiry for every coupon", async () => {
    renderDeals([welcome, gear, freeship]);
    const section = await screen.findByTestId("deals-section");

    expect(within(section).getByTestId("deals-heading")).toHaveTextContent("Deals");
    const cards = screen.getAllByTestId("deal-card");
    expect(cards).toHaveLength(3);

    expect(within(cards[0]).getByTestId("deal-badge")).toHaveTextContent("Percent off");
    expect(within(cards[0]).getByTestId("deal-value")).toHaveTextContent("10% off");
    expect(within(cards[0]).getByTestId("deal-code")).toHaveTextContent("WELCOME10");
    expect(within(cards[0]).getByTestId("deal-min")).toHaveTextContent("No minimum");
    expect(within(cards[0]).getByTestId("deal-expiry")).toHaveTextContent("Ends Jan 1, 2027");

    expect(within(cards[1]).getByTestId("deal-badge")).toHaveTextContent("Amount off");
    expect(within(cards[1]).getByTestId("deal-value")).toHaveTextContent("$20.00 off");
    expect(within(cards[1]).getByTestId("deal-min")).toHaveTextContent("Min. order $150.00");
    expect(within(cards[1]).getByTestId("deal-expiry")).toHaveTextContent("Ends Dec 31, 2026");

    expect(within(cards[2]).getByTestId("deal-badge")).toHaveTextContent("Free shipping");
    expect(within(cards[2]).getByTestId("deal-value")).toHaveTextContent("Free shipping");
  });

  it("writes the code, confirms it live and resets the button after two seconds", async () => {
    renderDeals([welcome, gear]);
    await screen.findByTestId("deals-section");
    const cards = screen.getAllByTestId("deal-card");
    const button = within(cards[0]).getByTestId("deal-copy");

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith("WELCOME10");
    expect(screen.getByTestId("deals-status")).toHaveTextContent("Copied WELCOME10");
    expect(button).toHaveTextContent("Copied");
    expect(within(cards[1]).getByTestId("deal-copy")).toHaveTextContent("Copy code");

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(button).toHaveTextContent("Copy code");
  });

  it("keeps confirmations independent across cards", async () => {
    renderDeals([welcome, gear]);
    await screen.findByTestId("deals-section");
    const buttons = screen.getAllByTestId("deal-copy");

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(buttons[0]);
      await Promise.resolve();
    });

    expect(buttons[0]).toHaveTextContent("Copied");
    expect(buttons[1]).toHaveTextContent("Copy code");

    await act(async () => {
      fireEvent.click(buttons[1]);
      await Promise.resolve();
    });

    expect(buttons[0]).toHaveTextContent("Copy code");
    expect(buttons[1]).toHaveTextContent("Copied");
    expect(screen.getByTestId("deals-status")).toHaveTextContent("Copied GEAR20");
  });

  it("falls back to a manual-copy message when writeText rejects", async () => {
    writeText.mockRejectedValueOnce(new Error("denied"));
    renderDeals([welcome]);
    await screen.findByTestId("deals-section");

    const button = screen.getByTestId("deal-copy");
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith("WELCOME10");
    expect(screen.getByTestId("deals-status")).toHaveTextContent(
      "Copy failed. Select the code and copy it manually.",
    );
    expect(button).toHaveTextContent("Copy code");
    expect(window.getSelection()?.toString()).toBe("WELCOME10");
  });

  it("falls back cleanly when the clipboard API is missing", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    renderDeals([welcome]);
    await screen.findByTestId("deals-section");

    fireEvent.click(screen.getByTestId("deal-copy"));

    expect(screen.getByTestId("deals-status")).toHaveTextContent(
      "Copy failed. Select the code and copy it manually.",
    );
    expect(window.getSelection()?.toString()).toBe("WELCOME10");
  });

  it("renders long codes without dropping them", async () => {
    const longCode = "SUPERLONGCODE1234567890ABCDEFGHIJKLMNOP";
    renderDeals([{ ...welcome, code: longCode }]);
    const code = await screen.findByTestId("deal-code");

    expect(code).toHaveTextContent(longCode);
    expect(code.className).toContain("break-all");
  });

  it("does not update state after unmounting before the response", async () => {
    let resolve: (value: { coupons: PublicCoupon[] }) => void = () => {};
    mockedService.getPublic.mockReturnValue(
      new Promise((res) => {
        resolve = res;
      }),
    );

    const { unmount } = render(<Deals />);
    unmount();

    await act(async () => {
      resolve({ coupons: [welcome] });
      await Promise.resolve();
    });

    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });
});
