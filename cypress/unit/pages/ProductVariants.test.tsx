import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ProductVariants from "@/views/admin/ProductVariants";
import { variantService } from "@/services/variant.service";

vi.mock("@/services/variant.service");
const mockedService = vi.mocked(variantService, true);

const defaultVariant = {
  id: 4,
  productId: 2,
  name: "Default",
  sku: "P2-DEFAULT",
  price: 999,
  stock: 5,
  img: "",
  active: true,
};

const blueVariant = {
  id: 5,
  productId: 2,
  name: "Blue",
  sku: "P2-BLUE",
  price: 1099,
  stock: 3,
  img: "/blue.jpg",
  active: true,
};

describe("Admin ProductVariants page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ variants: [defaultVariant, blueVariant] });
  });

  it("renders the variant table with stock and status", async () => {
    render(<ProductVariants productId="2" />);
    expect(await screen.findByTestId("variants-heading")).toBeInTheDocument();
    expect(screen.getAllByTestId("variant-row")).toHaveLength(2);
    expect(screen.getAllByTestId("variant-name")[1]).toHaveTextContent("Blue");
    expect(screen.getAllByTestId("variant-stock")[1]).toHaveTextContent("3");
  });

  it("creates a variant from the form", async () => {
    mockedService.create.mockResolvedValue(blueVariant);
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");

    fireEvent.change(screen.getByTestId("variant-name-input"), { target: { value: "Blue" } });
    fireEvent.change(screen.getByTestId("variant-sku-input"), { target: { value: "P2-BLUE" } });
    fireEvent.change(screen.getByTestId("variant-price-input"), { target: { value: "1099" } });
    fireEvent.change(screen.getByTestId("variant-stock-input"), { target: { value: "3" } });
    fireEvent.submit(screen.getByTestId("variant-form"));

    await waitFor(() => {
      expect(mockedService.create).toHaveBeenCalledWith(2, {
        name: "Blue",
        sku: "P2-BLUE",
        price: 1099,
        stock: 3,
        img: "",
        active: true,
      });
    });
  });

  it("edits an existing variant", async () => {
    mockedService.update.mockResolvedValue({ ...blueVariant, stock: 8 });
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");

    fireEvent.click(screen.getAllByTestId("edit-variant")[1]);
    fireEvent.change(screen.getByTestId("variant-stock-input"), { target: { value: "8" } });
    fireEvent.submit(screen.getByTestId("variant-form"));

    await waitFor(() => {
      expect(mockedService.update).toHaveBeenCalledWith(
        2,
        5,
        expect.objectContaining({ stock: 8 }),
      );
    });
  });

  it("deactivates a variant after confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mockedService.deactivate.mockResolvedValue({ ...blueVariant, active: false });
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");

    fireEvent.click(screen.getAllByTestId("deactivate-variant")[1]);

    await waitFor(() => {
      expect(mockedService.deactivate).toHaveBeenCalledWith(2, 5);
    });
  });

  it("shows a note for a single-variant product", async () => {
    mockedService.getAll.mockResolvedValue({ variants: [defaultVariant] });
    render(<ProductVariants productId="2" />);
    expect(await screen.findByTestId("variants-simple-note")).toHaveTextContent("single variant");
  });

  it("labels every form field", async () => {
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");
    expect(screen.getByLabelText("Name")).toBe(screen.getByTestId("variant-name-input"));
    expect(screen.getByLabelText("SKU")).toBe(screen.getByTestId("variant-sku-input"));
    expect(screen.getByLabelText("Price")).toBe(screen.getByTestId("variant-price-input"));
    expect(screen.getByLabelText("Stock")).toBe(screen.getByTestId("variant-stock-input"));
    expect(screen.getByLabelText("Image URL")).toBe(screen.getByTestId("variant-img-input"));
  });

  it("hints when Default becomes customer-facing", async () => {
    render(<ProductVariants productId="2" />);
    expect(await screen.findByTestId("variants-rename-hint")).toHaveTextContent("Rename");
  });

  it("reactivates an inactive variant", async () => {
    mockedService.getAll.mockResolvedValue({
      variants: [defaultVariant, { ...blueVariant, active: false }],
    });
    mockedService.update.mockResolvedValue({ ...blueVariant, active: true });
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");

    fireEvent.click(screen.getByTestId("activate-variant"));

    await waitFor(() => {
      expect(mockedService.update).toHaveBeenCalledWith(2, 5, { active: true });
    });
  });

  it("shows save errors next to the form with an alert role", async () => {
    mockedService.create.mockRejectedValue({
      isAxiosError: true,
      response: { data: { message: "SKU exists" } },
    });
    render(<ProductVariants productId="2" />);
    await screen.findByTestId("variants-table");

    fireEvent.change(screen.getByTestId("variant-name-input"), { target: { value: "Blue" } });
    fireEvent.change(screen.getByTestId("variant-sku-input"), { target: { value: "P2-BLUE" } });
    fireEvent.change(screen.getByTestId("variant-price-input"), { target: { value: "1" } });
    fireEvent.change(screen.getByTestId("variant-stock-input"), { target: { value: "1" } });
    fireEvent.submit(screen.getByTestId("variant-form"));

    const error = await screen.findByTestId("variant-form-error");
    expect(error).toHaveTextContent("SKU exists");
    expect(error).toHaveAttribute("role", "alert");
  });
});
