describe("Navbar search", () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.intercept("GET", "/api/products*", { fixture: "products.json" });
    cy.visit("/");
  });

  it("shows suggestions while typing", () => {
    cy.intercept("GET", "/api/products/suggest*", {
      body: {
        suggestions: [
          { id: 1, name: "Bass Buds 2", price: 129, category: "accessories", img: "/img.jpg" },
        ],
      },
    }).as("suggest");
    cy.getBySel("navbar-search").type("buds");
    cy.wait("@suggest");
    cy.getBySel("search-suggestion").should("contain.text", "Bass Buds 2");
  });

  it("goes to the catalog on submit", () => {
    cy.getBySel("navbar-search").type("buds{enter}");
    cy.url().should("include", "/products");
    cy.url().should("include", "searchTerm=buds");
  });

  it("remembers recent searches", () => {
    cy.getBySel("navbar-search").type("buds{enter}");
    cy.visit("/");
    cy.getBySel("navbar-search").click();
    cy.getBySel("search-history-item").should("contain.text", "buds");
  });
});

describe("Rating filter", () => {
  beforeEach(() => {
    cy.intercept("GET", "/api/products*", { fixture: "products.json" }).as("getProducts");
    cy.visit("/products");
  });

  it("filters by minimum rating", () => {
    cy.getBySel("min-rating").select("4");
    cy.getBySel("apply-filters").click();
    cy.url().should("include", "minRating=4");
  });
});
