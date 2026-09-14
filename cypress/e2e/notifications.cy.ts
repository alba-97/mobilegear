describe("Notifications page", () => {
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
    cy.intercept("GET", "/api/notifications*", {
      body: {
        notifications: [
          {
            id: 1,
            kind: "order_shipped",
            title: "Order #1 shipped",
            body: "Tracking MG-000001-TRK.",
            link: "/orders",
            readAt: null,
            createdAt: "2026-01-22T10:00:00.000Z",
          },
        ],
        unread: 1,
      },
    }).as("getNotifications");
  });

  it("lists notifications with unread count", () => {
    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("notifications-heading").should("exist");
    cy.getBySel("notification-card").should("exist");
    cy.getBySel("notifications-unread").should("contain.text", "(1)");
  });

  it("marks all as read", () => {
    cy.intercept("POST", "/api/notifications", {
      statusCode: 200,
      body: { marked: 1 },
    }).as("readAll");
    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("notifications-read-all").click();
    cy.wait("@readAll");
    cy.getBySel("notifications-unread").should("not.exist");
  });

  it("shows the bell badge in the navbar", () => {
    cy.visit("/");
    cy.wait("@getNotifications");
    cy.getBySel("notification-badge").should("contain.text", "1");
  });

  it("filters to unread only", () => {
    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("notifications-filter").click();
    cy.getBySel("notification-card").should("exist");
  });

  it("marks one notification as read", () => {
    cy.intercept("PATCH", "/api/notifications/1/read", {
      statusCode: 200,
      body: { ok: true },
    }).as("markRead");
    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("notification-mark-read").click();
    cy.wait("@markRead");
    cy.getBySel("notifications-unread").should("not.exist");
  });
});
