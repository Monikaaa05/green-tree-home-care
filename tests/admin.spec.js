// =========================================================
// End-to-end tests — admin dashboard
// =========================================================

const { test, expect } = require("@playwright/test");
const { username, password } = require("./helpers");

test.describe("admin dashboard", () => {

    test.skip(
        !password,
        "ADMIN_PASSWORD is not set (a hash-only setup cannot be used by the e2e suite)."
    );

    test("signs in, manages a request, and signs out", async ({ page, request }) => {

        const unique = Date.now();
        const name = `E2E Admin ${unique}`;
        const phone = `9${String(unique).slice(-9)}`;
        const future = new Date(Date.now() + 4 * 86400000)
            .toISOString()
            .slice(0, 10);

        /* Seed one request through the public API. */
        const created = await request.post("/api/requests", {
            data: {
                name,
                patientName: `Patient ${unique}`,
                email: `e2e-${unique}@example.com`,
                phone,
                service: "Nursing Care",
                preferredDate: future,
                preferredTime: "Morning",
                message: "Created by the Playwright suite."
            }
        });

        expect(created.status()).toBe(201);

        /* Admin APIs are closed to anonymous callers. */
        expect((await page.request.get("/api/admin/me")).status()).toBe(401);
        expect((await page.request.get("/api/requests")).status()).toBe(401);

        await page.goto("/admin/login");

        await expect(page.locator("#loginView")).toBeVisible();
        await expect(page.locator("#dashboardView")).toBeHidden();

        /* Wrong password is rejected. */
        await page.locator("#username").fill(username);
        await page.locator("#password").fill("definitely-not-the-password");
        await page.locator("#loginButton").click();

        await expect(page.locator("#loginError")).toBeVisible();
        await expect(page.locator("#loginError")).toContainText("Invalid");

        /* Correct password reaches the dashboard. */
        await page.locator("#password").fill(password);
        await page.locator("#loginButton").click();

        await expect(page.locator("#dashboardView")).toBeVisible();
        await expect(page.locator("#loginView")).toBeHidden();
        await expect(page.locator("#statTotal")).not.toHaveText("—");

        /* Search for the seeded request. */
        await page.locator("#searchInput").fill(name);

        const row = page.locator("#requestsBody tr").filter({ hasText: name });
        await expect(row).toHaveCount(1);
        await expect(row).toContainText("Nursing Care");

        /* Open details, update status. */
        await row.locator(".row-open").click();
        await expect(page.locator("#detailDialog")).toBeVisible();
        await expect(page.locator("#detailName")).toHaveText(name);
        await expect(page.locator("#detailPhone")).toHaveText(phone);

        await page.locator("#detailStatus").selectOption("Contacted");
        await page.locator("#saveStatusButton").click();

        await expect(page.locator("#statusMessage")).toContainText(
            "status updated"
        );
        await expect(page.locator("#detailDialog")).toBeHidden();
        await expect(row.locator(".badge")).toHaveText("Contacted");

        /* Delete with confirmation. */
        await row.locator(".row-open").click();
        await page.locator("#deleteButton").click();
        await expect(page.locator("#confirmDialog")).toBeVisible();
        await page.locator("#confirmDeleteButton").click();

        await expect(page.locator("#statusMessage")).toContainText("deleted");
        await expect(page.locator("#emptyState")).toBeVisible();

        /* Admin layout stays within the viewport on mobile. */
        await page.setViewportSize({ width: 375, height: 812 });
        const overflow = await page.evaluate(() => {
            const root = document.documentElement;
            return root.scrollWidth - root.clientWidth;
        });
        expect(overflow).toBeLessThanOrEqual(1);

        /* Sign out. */
        await page.locator("#logoutButton").click();
        await expect(page.locator("#loginView")).toBeVisible();
        await expect(page.locator("#loginButton")).toHaveText("Sign in");

        expect((await page.request.get("/api/admin/me")).status()).toBe(401);

        await page.goto("/admin/dashboard");
        await expect(page.locator("#loginView")).toBeVisible();
        await expect(page.locator("#dashboardView")).toBeHidden();
    });
});
