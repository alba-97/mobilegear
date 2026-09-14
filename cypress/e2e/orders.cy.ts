describe("Order history page", () => {
  beforeEach(() => {
    localStorage.setItem(
      "user",
      JSON.stringify({
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@test.com",
        role: "user",
      }),
    );
    cy.intercept("GET", "/api/products*", { fixture: "products.json" });
    cy.intercept("GET", "/api/orders/my-orders", { fixture: "orders.json" }).as("getOrders");
    cy.visit("/orders");
  });

  it("displays order history heading", () => {
    cy.getBySel("order-history-heading").should("exist");
  });

  it("shows orders after loading", () => {
    cy.wait("@getOrders");
    cy.getBySel("order-number").should("exist");
    cy.getBySel("order-total").should("exist");
    cy.getBySel("order-status-delivered").should("exist");
  });

  it("shows shipping address", () => {
    cy.wait("@getOrders");
    cy.getBySel("shipping-address").should("contain.text", "123 Main St");
    cy.getBySel("shipping-address").should("contain.text", "Springfield");
  });

  it("shows order items", () => {
    cy.wait("@getOrders");
    cy.getBySel("order-item").should("contain.text", "iPhone 15 Pro");
  });

  it("opens the order detail from the order number", () => {
    cy.intercept("GET", "/api/orders/1", {
      body: {
        id: 1,
        userId: 1,
        items: [],
        total: 100,
        paymentIntentId: "mock_pi_1",
        status: "delivered",
        shippingAddress: null,
        createdAt: "2026-01-20T10:00:00.000Z",
        updatedAt: "2026-01-20T10:00:00.000Z",
        events: [],
      },
    }).as("getOrder");
    cy.wait("@getOrders");
    cy.getBySel("order-number").first().click();
    cy.wait("@getOrder");
    cy.url().should("include", "/orders/1");
    cy.getBySel("order-detail-heading").should("exist");
  });

  it("buys the order items again", () => {
    cy.intercept("GET", "/api/products/1", { fixture: "product-detail.json" }).as("getProduct");
    cy.wait("@getOrders");
    cy.getBySel("buy-again").first().click();
    cy.wait("@getProduct");
    cy.url().should("include", "/cart");
  });
});
