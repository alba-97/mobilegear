import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import Users from "@/views/admin/Users";
import { adminUserService } from "@/services/admin-user.service";

vi.mock("@/services/admin-user.service");
const mockedService = vi.mocked(adminUserService, true);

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

describe("Admin Users page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ users: [mockUser] });
    window.confirm = vi.fn(() => true);
  });

  it("lists users with stats", async () => {
    render(<Users />);
    expect(await screen.findByTestId("users-heading")).toBeInTheDocument();
    expect(await screen.findByTestId("user-name")).toHaveTextContent("Regular User");
    expect(screen.getByTestId("user-spent")).toHaveTextContent("$500.00");
  });

  it("searches by name or email", async () => {
    mockedService.getAll.mockImplementation((search?: string) =>
      Promise.resolve({ users: search ? [] : [mockUser] }),
    );
    render(<Users />);
    await screen.findByTestId("user-row");

    fireEvent.change(screen.getByTestId("users-search"), { target: { value: "admin" } });

    expect(await screen.findByText("No users found.")).toBeInTheDocument();
    expect(mockedService.getAll).toHaveBeenLastCalledWith("admin");
  });

  it("changes a role after confirm", async () => {
    mockedService.setRole.mockResolvedValue({ ...mockUser, role: "admin" });
    render(<Users />);
    await screen.findByTestId("user-row");

    fireEvent.change(screen.getByTestId("user-role"), { target: { value: "admin" } });

    expect(mockedService.setRole).toHaveBeenCalledWith(2, "admin");
    expect(await screen.findByTestId("user-admin-badge")).toBeInTheDocument();
  });
});
