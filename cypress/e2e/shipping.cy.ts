describe("Checkout shipping methods", () => {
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
    cy.intercept("GET", "/api/products*", { fixture: "products.json" });
    cy.intercept("GET", "/api/products/1", { fixture: "product-detail.json" });
    cy.intercept("POST", "/api/checkout/create-payment-intent", {
      statusCode: 200,
      body: { clientSecret: "pi_test_secret_123" },
    }).as("createPayment");
  });

  function addItemAndGoToCheckout() {
    cy.visit("/products/1");
    cy.getBySel("add-to-cart").click();
    cy.getBySel("cart-link").first().click();
    cy.getBySel("checkout-btn").click();
  }

  it("selects express and updates the total", () => {
    addItemAndGoToCheckout();
    cy.wait("@createPayment");
    cy.getBySel("shipping-method-heading").should("exist");
    cy.getBySel("shipping-method-express").check();
    cy.getBySel("shipping-amount").should("contain.text", "$9.90");
  });
});

describe("Admin order detail page", () => {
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
    cy.intercept("GET", "/api/orders*", {
      body: {
        orders: [
          {
            id: 1,
            userId: 2,
            items: [{ productId: 1, quantity: 1, price: 100 }],
            total: 100,
            paymentIntentId: "mock_pi_1",
            status: "processing",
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
            ],
          },
        ],
        pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
      },
    }).as("getOrders");
  });

  it("shows detail with timeline and changes status", () => {
    cy.intercept("PATCH", "/api/orders/1/status", {
      statusCode: 200,
      body: {
        id: 1,
        userId: 2,
        items: [],
        total: 100,
        paymentIntentId: "mock_pi_1",
        status: "shipped",
        shippingAddress: null,
        createdAt: "2026-01-20T10:00:00.000Z",
        updatedAt: "2026-01-20T10:00:00.000Z",
        events: [],
      },
    }).as("updateStatus");
    cy.visit("/admin/orders/1");
    cy.wait("@getOrders");
    cy.getBySel("admin-order-heading").should("contain.text", "Order #1");
    cy.getBySel("admin-order-total").should("contain.text", "$100.00");
    cy.getBySel("order-timeline").should("exist");
    cy.getBySel("admin-order-note").type("Left at door");
    cy.getBySel("admin-order-status").select("shipped");
    cy.wait("@updateStatus");
    cy.getBySel("admin-order-saved").should("exist");
  });
});
