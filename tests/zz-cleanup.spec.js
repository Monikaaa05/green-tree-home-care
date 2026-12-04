// Removes request rows created by the e2e suite.
// Runs last (file order) and only touches names prefixed with "E2E ".

const { test, expect } = require("@playwright/test");
const { username, password } = require("./helpers");

test("removes e2e fixture requests", async ({ request }) => {

    test.skip(!password, "ADMIN_PASSWORD is not set.");

    const login = await request.post("/api/admin/login", {
        data: { username, password }
    });

    expect(login.ok()).toBeTruthy();

    const response = await request.get("/api/requests");
    expect(response.ok()).toBeTruthy();

    const payload = await response.json();
    const fixtures = (payload.requests || []).filter((entry) =>
        String(entry.name || "").startsWith("E2E ")
    );

    for (const entry of fixtures) {
        const deleted = await request.delete(`/api/requests/${entry.id}`);
        expect(deleted.ok()).toBeTruthy();
    }

    expect(fixtures.length).toBeGreaterThanOrEqual(0);
});
