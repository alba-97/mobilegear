describe("Admin reviews page", () => {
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
    cy.intercept("GET", "/api/admin/reviews*", {
      body: {
        reviews: [
          {
            id: 1,
            productId: 1,
            productName: "Phone",
            author: "Regular User",
            rating: 5,
            title: "Great",
            body: "Loved it",
            createdAt: "2026-01-28T10:00:00.000Z",
            updatedAt: "2026-01-28T10:00:00.000Z",
          },
        ],
      },
    }).as("getReviews");
  });

  it("lists and deletes reviews", () => {
    cy.intercept("DELETE", "/api/reviews/1", { statusCode: 204 }).as("deleteReview");
    cy.visit("/admin/reviews", {
      onBeforeLoad(window) {
        cy.stub(window, "confirm").returns(true);
      },
    });
    cy.wait("@getReviews");
    cy.getBySel("admin-review-product").should("contain.text", "Phone");
    cy.getBySel("admin-review-delete").click();
    cy.wait("@deleteReview");
    cy.getBySel("admin-reviews-empty").should("exist");
  });
});
