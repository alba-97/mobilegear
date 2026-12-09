describe("Compare page", () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.intercept("GET", "/api/products*", { fixture: "products.json" });
  });

  it("shows empty state and toggles from cards", () => {
    cy.visit("/compare");
    cy.getBySel("compare-empty").should("exist");

    cy.visit("/products");
    cy.getBySel("compare-toggle").first().click();
    cy.getBySel("compare-toggle").first().should("contain.text", "Compare");

    cy.getBySel("compare-link").click();
    cy.url().should("include", "/compare");
    cy.getBySel("compare-column").should("have.length", 1);
    cy.getBySel("compare-table").should("exist");
  });

  it("clears all compared products", () => {
    cy.visit("/products");
    cy.getBySel("compare-toggle").first().click();
    cy.getBySel("compare-link").click();
    cy.getBySel("compare-clear").click();
    cy.getBySel("compare-empty").should("exist");
  });
});
