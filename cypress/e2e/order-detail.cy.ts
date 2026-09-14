describe("Order detail page", () => {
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
    cy.intercept("GET", "/api/orders/1", {
      body: {
        id: 1,
        userId: 2,
        items: [{ productId: 1, quantity: 2, price: 999 }],
        total: 1998,
        paymentIntentId: "mock_pi_1",
        status: "shipped",
        trackingRef: "MG-000001-TRK",
        shippingAddress: {
          street: "Main 1",
          city: "Springfield",
          state: "SP",
          zipCode: "10001",
          country: "US",
        },
        createdAt: "2026-01-20T10:00:00.000Z",
        updatedAt: "2026-01-20T10:00:00.000Z",
        events: [
          {
            id: 1,
            status: "completed",
            note: "Order placed",
            createdAt: "2026-01-20T10:00:00.000Z",
          },
          { id: 2, status: "shipped", note: "", createdAt: "2026-01-22T10:00:00.000Z" },
        ],
      },
    }).as("getOrder");
  });

  it("shows items, address, timeline and total", () => {
    cy.visit("/orders/1");
    cy.wait("@getOrder");
    cy.getBySel("order-detail-heading").should("contain.text", "Order #1");
    cy.getBySel("order-detail-item").should("exist");
    cy.getBySel("order-detail-address").should("exist");
    cy.getBySel("order-timeline").should("exist");
    cy.getBySel("order-detail-total").should("contain.text", "$1998.00");
  });

  it("links back to the order history", () => {
    cy.visit("/orders/1");
    cy.wait("@getOrder");
    cy.getBySel("back-to-orders").click();
    cy.url().should("include", "/orders");
  });
});
