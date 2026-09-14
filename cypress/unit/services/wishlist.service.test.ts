import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { wishlistService } from "@/services/wishlist.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockResponse = {
  items: [{ id: 1, productId: 1, createdAt: "2026-01-01T00:00:00.000Z", product: null }],
  ids: [1],
};

describe("wishlistService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the wishlist", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockResponse });

    const result = await wishlistService.getAll();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/wishlist", { withCredentials: true });
    expect(result.ids).toEqual([1]);
  });

  it("adds a product", async () => {
    mockedAxios.post.mockResolvedValue({ data: mockResponse });

    const result = await wishlistService.add(1);

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/wishlist",
      { productId: 1 },
      { withCredentials: true },
    );
    expect(result.items).toHaveLength(1);
  });

  it("removes a product", async () => {
    mockedAxios.delete.mockResolvedValue({});

    await wishlistService.remove(1);

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/wishlist/1", { withCredentials: true });
  });
});
