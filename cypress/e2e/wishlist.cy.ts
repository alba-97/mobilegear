describe("Wishlist page", () => {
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
  });

  const wishlistBody = {
    items: [
      {
        id: 1,
        productId: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
        product: {
          id: 1,
          name: "Samsung Galaxy S24",
          description: "Flagship phone",
          img: "/products/p0.png",
          price: 799,
          category: "smartphone",
          stock: 10,
        },
      },
    ],
    ids: [1],
  };

  it("shows saved items", () => {
    cy.intercept("GET", "/api/wishlist", { body: wishlistBody }).as("getWishlist");
    cy.visit("/wishlist");
    cy.wait("@getWishlist");
    cy.getBySel("wishlist-heading").should("exist");
    cy.getBySel("wishlist-item-name").should("contain.text", "Samsung Galaxy S24");
  });

  it("shows empty state when nothing saved", () => {
    cy.intercept("GET", "/api/wishlist", { body: { items: [], ids: [] } });
    cy.visit("/wishlist");
    cy.getBySel("wishlist-empty").should("exist");
    cy.getBySel("wishlist-browse").should("exist");
  });

  it("toggles wishlist from a product card", () => {
    cy.intercept("GET", "/api/wishlist", { body: { items: [], ids: [] } });
    cy.intercept("POST", "/api/wishlist", { statusCode: 201, body: wishlistBody }).as(
      "saveWishlist",
    );
    cy.visit("/products");
    cy.getBySel("wishlist-toggle").first().click();
    cy.wait("@saveWishlist");
    cy.getBySel("wishlist-toggle").first().should("contain.text", "Saved");
  });

  it("removes an item from the wishlist page", () => {
    cy.intercept("GET", "/api/wishlist", { body: wishlistBody }).as("getWishlist");
    cy.intercept("DELETE", "/api/wishlist/1", { statusCode: 204 }).as("removeWishlist");
    cy.visit("/wishlist");
    cy.wait("@getWishlist");
    cy.getBySel("wishlist-remove").click();
    cy.wait("@removeWishlist");
    cy.getBySel("wishlist-empty").should("exist");
  });
});
