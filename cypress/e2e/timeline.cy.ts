describe("Order tracking timeline", () => {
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
    cy.intercept("GET", "/api/orders/my-orders", {
      body: {
        orders: [
          {
            id: 1,
            userId: 2,
            items: [],
            total: 199,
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
        ],
        pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
      },
    }).as("getOrders");
  });

  it("shows the timeline with tracking reference", () => {
    cy.visit("/orders");
    cy.wait("@getOrders");
    cy.getBySel("order-timeline").should("exist");
    cy.getBySel("tracking-ref").should("contain.text", "MG-000001-TRK");
    cy.getBySel("timeline-event").should("have.length", 2);
  });
});
