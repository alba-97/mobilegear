describe("Admin inventory page", () => {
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
    cy.intercept("GET", "/api/admin/inventory*", {
      body: {
        threshold: 5,
        lowStock: [
          {
            id: 1,
            name: "Low Phone",
            description: "desc",
            price: 100,
            category: "smartphone",
            stock: 2,
            img: "/img.jpg",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        stats: { products: 36, units: 100, outOfStock: 0, inventoryValue: 5000 },
      },
    }).as("getInventory");
  });

  it("shows stats and restocks", () => {
    cy.intercept("POST", "/api/admin/inventory", {
      statusCode: 200,
      body: {
        product: {
          id: 1,
          name: "Low Phone",
          description: "desc",
          price: 100,
          category: "smartphone",
          stock: 12,
          img: "/img.jpg",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        added: 10,
      },
    }).as("restock");
    cy.visit("/admin/inventory");
    cy.wait("@getInventory");
    cy.getBySel("stat-value").should("contain.text", "$5000.00");
    cy.getBySel("restock-qty").clear().type("10");
    cy.getBySel("restock-btn").click();
    cy.wait("@restock");
    cy.getBySel("inventory-healthy").should("exist");
  });
});
