import { describe, it, expect } from "vitest";
import { guestCheckoutSchema, shippingAddressSchema } from "@/utils/schemas/checkoutSchemas";

describe("shippingAddressSchema", () => {
  const validAddress = {
    street: "123 Main St",
    city: "Springfield",
    state: "IL",
    zipCode: "62704",
    country: "US",
  };

  it("validates a correct address", async () => {
    await expect(shippingAddressSchema.validate(validAddress)).resolves.toEqual(validAddress);
  });

  it("rejects missing street", async () => {
    const { street, ...data } = validAddress;
    void street;
    await expect(shippingAddressSchema.validate(data)).rejects.toThrow(
      "Street address is required",
    );
  });

  it("rejects missing city", async () => {
    const { city, ...data } = validAddress;
    void city;
    await expect(shippingAddressSchema.validate(data)).rejects.toThrow("City is required");
  });

  it("rejects missing state", async () => {
    const { state, ...data } = validAddress;
    void state;
    await expect(shippingAddressSchema.validate(data)).rejects.toThrow("State is required");
  });

  it("rejects missing zipCode", async () => {
    const { zipCode, ...data } = validAddress;
    void zipCode;
    await expect(shippingAddressSchema.validate(data)).rejects.toThrow("ZIP code is required");
  });

  it("rejects missing country", async () => {
    const { country, ...data } = validAddress;
    void country;
    await expect(shippingAddressSchema.validate(data)).rejects.toThrow("Country is required");
  });
});

describe("guestCheckoutSchema", () => {
  const validGuest = {
    street: "123 Main St",
    city: "Springfield",
    state: "IL",
    zipCode: "62704",
    country: "US",
    email: "guest@example.com",
  };

  it("validates a guest checkout with a valid email", async () => {
    await expect(guestCheckoutSchema.validate(validGuest)).resolves.toMatchObject(validGuest);
  });

  it("requires an email", async () => {
    const { email, ...data } = validGuest;
    void email;
    await expect(guestCheckoutSchema.validate(data)).rejects.toThrow("Email is required");
  });

  it("rejects an invalid email", async () => {
    await expect(guestCheckoutSchema.validate({ ...validGuest, email: "nope" })).rejects.toThrow(
      "Enter a valid email address",
    );
  });

  it("still requires every address field", async () => {
    const { street, ...data } = validGuest;
    void street;
    await expect(guestCheckoutSchema.validate(data)).rejects.toThrow("Street address is required");
  });
});
