describe("Reviews section", () => {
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
    cy.intercept("GET", "/api/products/1", { fixture: "product-detail.json" }).as("getProduct");
    cy.intercept("GET", "/api/products/1/reviews", { fixture: "reviews.json" }).as("getReviews");
  });

  it("shows summary and review cards", () => {
    cy.visit("/products/1");
    cy.wait(["@getProduct", "@getReviews"]);
    cy.getBySel("reviews-section").should("exist");
    cy.getBySel("rating-avg").should("contain.text", "5");
    cy.getBySel("review-card").should("exist");
    cy.getBySel("review-title").should("contain.text", "Battery for days");
  });

  it("shows the review form for logged in users", () => {
    cy.visit("/products/1");
    cy.wait("@getReviews");
    cy.getBySel("review-form").should("exist");
    cy.getBySel("review-submit").should("exist");
  });

  it("publishes a review", () => {
    cy.intercept("POST", "/api/products/1/reviews", {
      statusCode: 201,
      body: {
        id: 2,
        productId: 1,
        userId: 2,
        author: "Regular U.",
        rating: 5,
        title: "Fresh take",
        body: "A solid device",
        createdAt: "2026-02-10T10:00:00.000Z",
        updatedAt: "2026-02-10T10:00:00.000Z",
      },
    }).as("createReview");
    cy.visit("/products/1");
    cy.wait("@getReviews");
    cy.getBySel("review-title-input").type("Fresh take");
    cy.getBySel("review-body-input").type("A solid device");
    cy.getBySel("review-submit").click();
    cy.wait("@createReview");
    cy.getBySel("review-card").should("contain.text", "Fresh take");
  });
});
