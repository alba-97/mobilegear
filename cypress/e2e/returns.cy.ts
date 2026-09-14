describe("Returns flow", () => {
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
        status: "completed",
        shippingAddress: {
          street: "Main 1",
          city: "Springfield",
          state: "SP",
          zipCode: "10001",
          country: "US",
        },
        createdAt: "2026-01-20T10:00:00.000Z",
        updatedAt: "2026-01-20T10:00:00.000Z",
        events: [],
      },
    }).as("getOrder");
  });

  it("requests a return from the order detail", () => {
    cy.intercept("POST", "/api/orders/1/returns", {
      statusCode: 201,
      body: {
        id: 9,
        orderId: 1,
        userId: 2,
        userEmail: "user@test.com",
        status: "requested",
        reason: "This cable never worked properly",
        items: [],
        totalRefund: 999,
        createdAt: "2026-02-10T10:00:00.000Z",
        updatedAt: "2026-02-10T10:00:00.000Z",
      },
    }).as("requestReturn");
    cy.visit("/orders/1");
    cy.wait("@getOrder");
    cy.getBySel("return-open-form").click();
    cy.getBySel("return-item-check").first().check();
    cy.getBySel("return-reason").type("This cable never worked properly");
    cy.getBySel("return-submit").click();
    cy.wait("@requestReturn");
    cy.getBySel("return-sent").should("exist");
  });

  it("lists my returns", () => {
    cy.intercept("GET", "/api/returns", {
      body: {
        returns: [
          {
            id: 9,
            orderId: 1,
            userId: 2,
            userEmail: "user@test.com",
            status: "requested",
            reason: "This cable never worked properly",
            items: [{ productId: 1, productName: "Phone", quantity: 1, price: 999 }],
            totalRefund: 999,
            createdAt: "2026-02-10T10:00:00.000Z",
            updatedAt: "2026-02-10T10:00:00.000Z",
          },
        ],
      },
    }).as("getReturns");
    cy.visit("/returns");
    cy.wait("@getReturns");
    cy.getBySel("returns-heading").should("exist");
    cy.getBySel("return-card").should("exist");
    cy.getBySel("return-status-requested").should("exist");
  });
});

describe("Admin returns queue", () => {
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
    cy.intercept("GET", "/api/admin/returns*", {
      body: {
        returns: [
          {
            id: 9,
            orderId: 1,
            userId: 2,
            userEmail: "user@test.com",
            status: "requested",
            reason: "This cable never worked properly",
            items: [{ productId: 1, productName: "Phone", quantity: 1, price: 999 }],
            totalRefund: 999,
            createdAt: "2026-02-10T10:00:00.000Z",
            updatedAt: "2026-02-10T10:00:00.000Z",
          },
        ],
      },
    }).as("getReturns");
  });

  it("approves a requested return", () => {
    cy.intercept("PATCH", "/api/admin/returns/9", {
      statusCode: 200,
      body: {
        id: 9,
        orderId: 1,
        userId: 2,
        userEmail: "user@test.com",
        status: "approved",
        reason: "This cable never worked properly",
        items: [],
        totalRefund: 999,
        createdAt: "2026-02-10T10:00:00.000Z",
        updatedAt: "2026-02-10T10:00:00.000Z",
      },
    }).as("decideReturn");
    cy.visit("/admin/returns", {
      onBeforeLoad(window) {
        cy.stub(window, "confirm").returns(true);
      },
    });
    cy.wait("@getReturns");
    cy.getBySel("admin-return-approve").click();
    cy.wait("@decideReturn");
  });
});
