describe("Profile page", () => {
  beforeEach(() => {
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: 2,
        firstName: "Regular",
        lastName: "User",
        email: "user@test.com",
        role: "user",
      }),
    );
    cy.intercept("GET", "/api/addresses", {
      body: {
        addresses: [
          {
            id: 1,
            label: "Home",
            street: "Main Street 123",
            city: "Springfield",
            state: "SP",
            zipCode: "10001",
            country: "USA",
            isDefault: true,
            createdAt: "2026-01-15T12:00:00.000Z",
            updatedAt: "2026-01-15T12:00:00.000Z",
          },
        ],
      },
    }).as("getAddresses");
  });

  it("shows account info and addresses", () => {
    cy.visit("/profile");
    cy.wait("@getAddresses");
    cy.getBySel("profile-heading").should("exist");
    cy.getBySel("profile-email").should("contain.text", "user@test.com");
    cy.getBySel("address-card").should("exist");
    cy.getBySel("address-default").should("exist");
  });

  it("creates an address", () => {
    cy.intercept("POST", "/api/addresses", {
      statusCode: 201,
      body: {
        id: 2,
        label: "Work",
        street: "Industrial Ave 456",
        city: "Springfield",
        state: "SP",
        zipCode: "10002",
        country: "USA",
        isDefault: false,
        createdAt: "2026-02-10T10:00:00.000Z",
        updatedAt: "2026-02-10T10:00:00.000Z",
      },
    }).as("createAddress");
    cy.visit("/profile");
    cy.wait("@getAddresses");
    cy.getBySel("address-street").type("Industrial Ave 456");
    cy.getBySel("address-city").type("Springfield");
    cy.getBySel("address-state").type("SP");
    cy.getBySel("address-zip").type("10002");
    cy.getBySel("address-country").type("USA");
    cy.getBySel("address-save").click();
    cy.wait("@createAddress");
    cy.getBySel("address-card").should("contain.text", "Industrial Ave 456");
  });

  it("changes the password", () => {
    cy.intercept("POST", "/api/auth/password", {
      statusCode: 200,
      body: { ok: true },
    }).as("changePassword");
    cy.visit("/profile");
    cy.wait("@getAddresses");
    cy.getBySel("current-password").type("user123");
    cy.getBySel("new-password").type("newpass1");
    cy.getBySel("password-submit").click();
    cy.wait("@changePassword");
    cy.getBySel("password-success").should("exist");
  });
});
