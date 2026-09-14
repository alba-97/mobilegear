describe("Coupons in checkout", () => {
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

  it("applies a valid coupon and shows the discount", () => {
    cy.intercept("POST", "/api/coupons/validate", {
      statusCode: 200,
      body: { code: "WELCOME10", kind: "percent", discount: 79.9 },
    }).as("validateCoupon");
    addItemAndGoToCheckout();
    cy.wait("@createPayment");
    cy.getBySel("coupon-input").type("WELCOME10");
    cy.getBySel("coupon-apply").click();
    cy.wait("@validateCoupon");
    cy.getBySel("coupon-applied").should("exist");
    cy.getBySel("discount-amount").should("exist");
  });

  it("shows an error for invalid coupons", () => {
    cy.intercept("POST", "/api/coupons/validate", {
      statusCode: 400,
      body: { message: "Invalid coupon code" },
    }).as("validateCoupon");
    addItemAndGoToCheckout();
    cy.wait("@createPayment");
    cy.getBySel("coupon-input").type("NOPE");
    cy.getBySel("coupon-apply").click();
    cy.wait("@validateCoupon");
    cy.getBySel("coupon-error").should("contain.text", "Invalid coupon code");
  });
});

describe("Admin coupons page", () => {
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
    cy.intercept("GET", "/api/coupons", {
      body: {
        coupons: [
          {
            id: 1,
            code: "WELCOME10",
            kind: "percent",
            value: 10,
            minTotal: 0,
            startsAt: "2026-01-01T00:00:00.000Z",
            endsAt: "2027-01-01T00:00:00.000Z",
            maxUses: 0,
            uses: 3,
            active: true,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
    }).as("getCoupons");
  });

  it("lists and creates coupons", () => {
    cy.intercept("POST", "/api/coupons", {
      statusCode: 201,
      body: {
        id: 2,
        code: "GEAR20",
        kind: "fixed",
        value: 20,
        minTotal: 150,
        startsAt: "2026-01-01T00:00:00.000Z",
        endsAt: "2027-01-01T00:00:00.000Z",
        maxUses: 100,
        uses: 0,
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    }).as("createCoupon");
    cy.visit("/admin/coupons");
    cy.wait("@getCoupons");
    cy.getBySel("coupon-row-code").should("contain.text", "WELCOME10");
    cy.getBySel("coupon-code").type("GEAR20");
    cy.getBySel("coupon-create").click();
    cy.wait("@createCoupon");
    cy.getBySel("coupon-row").should("contain.text", "GEAR20");
  });
});

describe("Free shipping coupon", () => {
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

  it("waives express shipping with FREESHIP", () => {
    cy.intercept("POST", "/api/coupons/validate", {
      statusCode: 200,
      body: { code: "FREESHIP", kind: "freeship", discount: 0 },
    }).as("validateCoupon");
    cy.visit("/products/1");
    cy.getBySel("add-to-cart").click();
    cy.getBySel("cart-link").first().click();
    cy.getBySel("checkout-btn").click();
    cy.wait("@createPayment");
    cy.getBySel("shipping-method-express").check();
    cy.getBySel("shipping-amount").should("contain.text", "$9.90");
    cy.getBySel("coupon-input").type("FREESHIP");
    cy.getBySel("coupon-apply").click();
    cy.wait("@validateCoupon");
    cy.getBySel("coupon-applied").should("exist");
    cy.getBySel("shipping-amount").should("contain.text", "Free");
  });
});
