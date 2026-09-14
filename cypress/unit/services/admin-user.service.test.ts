import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { adminUserService } from "@/services/admin-user.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockUser = {
  id: 2,
  email: "user@test.com",
  firstName: "Regular",
  lastName: "User",
  role: "user",
  createdAt: "2026-01-15T12:00:00.000Z",
  updatedAt: "2026-01-15T12:00:00.000Z",
  orders: 3,
  spent: 500,
};

describe("adminUserService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches users with optional search", async () => {
    mockedAxios.get.mockResolvedValue({ data: { users: [mockUser] } });

    const result = await adminUserService.getAll("user@test");

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/users?search=user%40test", {
      withCredentials: true,
    });
    expect(result.users).toHaveLength(1);
  });

  it("fetches without search param when empty", async () => {
    mockedAxios.get.mockResolvedValue({ data: { users: [mockUser] } });

    await adminUserService.getAll();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/users", { withCredentials: true });
  });

  it("updates a user role", async () => {
    mockedAxios.patch.mockResolvedValue({ data: { ...mockUser, role: "admin" } });

    const result = await adminUserService.setRole(2, "admin");

    expect(mockedAxios.patch).toHaveBeenCalledWith(
      "/api/admin/users",
      { userId: 2, role: "admin" },
      { withCredentials: true },
    );
    expect(result.role).toBe("admin");
  });
});
