describe("Recently viewed", () => {
  beforeEach(() => {
    cy.intercept("GET", "/api/products*", { fixture: "products.json" });
    cy.intercept("GET", "/api/products/1", { fixture: "product-detail.json" }).as("getProduct");
  });

  it("shows viewed products on home", () => {
    cy.visit("/products/1");
    cy.wait("@getProduct");
    cy.visit("/");
    cy.getBySel("recent-heading").should("exist");
    cy.getBySel("product-card").should("exist");
  });
});
