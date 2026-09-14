describe("Admin users page", () => {
  beforeEach(() => {
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: 1,
        firstName: "Admin",
        lastName: "User",
        email: "admin@test.com",
        role: "admin",
      }),
    );
    cy.intercept("GET", "/api/admin/users*", {
      body: {
        users: [
          {
            id: 2,
            email: "user@test.com",
            firstName: "Regular",
            lastName: "User",
            role: "user",
            createdAt: "2026-01-15T12:00:00.000Z",
            updatedAt: "2026-01-15T12:00:00.000Z",
            orders: 3,
            spent: 500,
          },
        ],
      },
    }).as("getUsers");
  });

  it("lists users and promotes one", () => {
    cy.intercept("PATCH", "/api/admin/users", {
      statusCode: 200,
      body: {
        id: 2,
        email: "user@test.com",
        firstName: "Regular",
        lastName: "User",
        role: "admin",
        createdAt: "2026-01-15T12:00:00.000Z",
        updatedAt: "2026-01-15T12:00:00.000Z",
      },
    }).as("promote");
    cy.visit("/admin/users", {
      onBeforeLoad(window) {
        cy.stub(window, "confirm").returns(true);
      },
    });
    cy.wait("@getUsers");
    cy.getBySel("user-name").should("contain.text", "Regular User");
    cy.getBySel("user-role").select("admin");
    cy.wait("@promote");
    cy.getBySel("user-admin-badge").should("exist");
  });
});
