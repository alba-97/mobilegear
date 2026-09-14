import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { addressService } from "@/services/address.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockAddress = {
  id: 1,
  label: "Home",
  street: "Main 1",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "US",
  isDefault: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("addressService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches addresses", async () => {
    mockedAxios.get.mockResolvedValue({ data: { addresses: [mockAddress] } });

    const result = await addressService.getAll();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/addresses", { withCredentials: true });
    expect(result.addresses).toHaveLength(1);
  });

  it("creates an address", async () => {
    mockedAxios.post.mockResolvedValue({ data: mockAddress });
    const payload = {
      label: "Home",
      street: "Main 1",
      city: "Springfield",
      state: "SP",
      zipCode: "10001",
      country: "US",
      isDefault: true,
    };

    const result = await addressService.create(payload);

    expect(mockedAxios.post).toHaveBeenCalledWith("/api/addresses", payload, {
      withCredentials: true,
    });
    expect(result.isDefault).toBe(true);
  });

  it("deletes an address and returns its id", async () => {
    mockedAxios.delete.mockResolvedValue({});

    const result = await addressService.remove(1);

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/addresses/1", { withCredentials: true });
    expect(result).toBe(1);
  });

  it("changes the password", async () => {
    mockedAxios.post.mockResolvedValue({ data: { ok: true } });

    await addressService.changePassword("old123", "new12345");

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/auth/password",
      { currentPassword: "old123", newPassword: "new12345" },
      { withCredentials: true },
    );
  });
});
