describe("Admin reports page", () => {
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
    cy.intercept("GET", "/api/admin/reports*", {
      body: {
        revenue: 1000,
        orders: 4,
        avgTicket: 250,
        discountGiven: 20,
        byDay: [{ day: "2026-02-09", revenue: 1000, orders: 4 }],
        byCategory: [{ category: "smartphone", revenue: 1000, units: 4 }],
        topProducts: [{ productId: 1, name: "Phone", units: 4, revenue: 1000 }],
        byStatus: [{ status: "completed", count: 4 }],
      },
    }).as("getReports");
  });

  it("shows stats, charts and top products", () => {
    cy.visit("/admin/reports");
    cy.wait("@getReports");
    cy.getBySel("reports-heading").should("exist");
    cy.getBySel("report-revenue").should("contain.text", "$1000.00");
    cy.getBySel("chart-bar").should("exist");
    cy.getBySel("top-product").should("contain.text", "Phone");
  });

  it("switches period", () => {
    cy.visit("/admin/reports");
    cy.wait("@getReports");
    cy.getBySel("reports-period").select("7");
    cy.wait("@getReports");
  });
});
