import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { variantService } from "@/services/variant.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const variant = {
  id: 4,
  productId: 2,
  name: "Blue",
  sku: "PHONE-BLUE",
  price: 1099,
  stock: 5,
  img: "/blue.jpg",
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("variantService admin CRUD", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists all variants for a product", async () => {
    mockedAxios.get.mockResolvedValue({ data: { variants: [variant] } });

    const result = await variantService.getAll(2);

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/products/2/variants", {
      withCredentials: true,
    });
    expect(result.variants).toEqual([variant]);
  });

  it("creates a variant", async () => {
    const input = { name: "Blue", sku: "PHONE-BLUE", price: 1099, stock: 5 };
    mockedAxios.post.mockResolvedValue({ data: variant });

    const result = await variantService.create(2, input);

    expect(mockedAxios.post).toHaveBeenCalledWith("/api/admin/products/2/variants", input, {
      withCredentials: true,
    });
    expect(result).toEqual(variant);
  });

  it("updates a variant", async () => {
    const input = { stock: 9 };
    mockedAxios.put.mockResolvedValue({ data: { ...variant, stock: 9 } });

    const result = await variantService.update(2, 4, input);

    expect(mockedAxios.put).toHaveBeenCalledWith("/api/admin/products/2/variants/4", input, {
      withCredentials: true,
    });
    expect(result.stock).toBe(9);
  });

  it("soft-deactivates a variant", async () => {
    mockedAxios.delete.mockResolvedValue({ data: { ...variant, active: false } });

    const result = await variantService.deactivate(2, 4);

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/admin/products/2/variants/4", {
      withCredentials: true,
    });
    expect(result.active).toBe(false);
  });
});
