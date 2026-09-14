import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import Profile from "@/views/Profile";
import { addressService } from "@/services/address.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/address.service");
const mockedService = vi.mocked(addressService, true);

const user: User = {
  id: 2,
  firstName: "Regular",
  lastName: "User",
  email: "user@test.com",
  role: "user",
};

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

const store = configureStore({
  reducer: { auth: authReducer },
  preloadedState: {
    auth: { user, isAuthenticated: true, isLoading: false, error: null },
  },
});

const renderWith = () =>
  render(
    <Provider store={store}>
      <Profile />
    </Provider>,
  );

describe("Profile page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ addresses: [mockAddress] });
  });

  it("shows account info", async () => {
    renderWith();
    expect(await screen.findByTestId("profile-name")).toHaveTextContent("Regular User");
    expect(screen.getByTestId("profile-email")).toHaveTextContent("user@test.com");
  });

  it("lists addresses with default badge", async () => {
    renderWith();
    expect(await screen.findByTestId("address-card")).toBeInTheDocument();
    expect(screen.getByTestId("address-default")).toHaveTextContent("Default");
  });

  it("creates an address from the form", async () => {
    mockedService.create.mockImplementation((payload) =>
      Promise.resolve({ ...mockAddress, id: 2, ...payload }),
    );
    renderWith();
    await screen.findByTestId("address-card");

    fireEvent.change(screen.getByTestId("address-street"), { target: { value: "Work Ave 9" } });
    fireEvent.change(screen.getByTestId("address-city"), { target: { value: "Springfield" } });
    fireEvent.change(screen.getByTestId("address-state"), { target: { value: "SP" } });
    fireEvent.change(screen.getByTestId("address-zip"), { target: { value: "10002" } });
    fireEvent.change(screen.getByTestId("address-country"), { target: { value: "US" } });
    fireEvent.click(screen.getByTestId("address-save"));

    expect(await screen.findByText("Work Ave 9", { exact: false })).toBeInTheDocument();
  });

  it("updates the password", async () => {
    mockedService.changePassword.mockResolvedValue(undefined);
    renderWith();
    await screen.findByTestId("password-form");

    fireEvent.change(screen.getByTestId("current-password"), { target: { value: "user123" } });
    fireEvent.change(screen.getByTestId("new-password"), { target: { value: "newpass1" } });
    fireEvent.click(screen.getByTestId("password-submit"));

    expect(await screen.findByTestId("password-success")).toBeInTheDocument();
    expect(mockedService.changePassword).toHaveBeenCalledWith("user123", "newpass1");
  });
});
