// =========================================================
// End-to-end tests — public website
// =========================================================

const { test, expect } = require("@playwright/test");

test.describe("public website", () => {

    test("loads the homepage with all core sections", async ({ page }) => {
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));

        await page.goto("/");

        await expect(page).toHaveTitle(/Green Tree Home Care/);
        await expect(page.locator("h1")).toContainText("Quality home care");
        await expect(page.locator(".service-card")).toHaveCount(5);

        for (const id of [
            "about",
            "services",
            "service-area",
            "care-finder",
            "how-it-works",
            "why-us",
            "faq",
            "care-assistant",
            "contact"
        ]) {
            await expect(page.locator(`#${id}`)).toHaveCount(1);
        }

        expect(errors).toEqual([]);
    });

    test("switches to Tamil and remembers the choice", async ({ page }) => {
        await page.goto("/");

        await page.locator("#languageSelect").selectOption("ta");

        await expect(page.locator("html")).toHaveAttribute("lang", "ta");
        await expect(page.locator(".nav-links a").first()).toHaveText("முகப்பு");
        await expect(page.locator("h1")).toContainText("தரமான");

        await page.reload();

        await expect(page.locator("html")).toHaveAttribute("lang", "ta");
        await expect(page.locator("#languageSelect")).toHaveValue("ta");
    });

    test("service enquiry preselects the service in the form", async ({ page }) => {
        await page.goto("/");

        await page.locator('[data-enquire-service="Physiotherapy Care"]').click();

        await expect(page.locator("#serviceRequired")).toHaveValue("Physiotherapy Care");
        await expect(page.locator("#contactName")).toBeFocused();
    });

    test("validates the request form before submitting", async ({ page }) => {
        await page.goto("/");

        await page.locator('#contactForm button[type="submit"]').click();

        await expect(page.locator("#contactNameError")).toBeVisible();
        await expect(page.locator("#contactNameError")).toHaveText("Please enter your name.");
        await expect(page.locator("#contactName")).toBeFocused();
        await expect(page.locator("#contactName")).toHaveAttribute("aria-invalid", "true");
    });

    test("submits a valid request and shows the success state", async ({ page }) => {
        await page.goto("/");

        await page.locator("#contactName").fill("E2E Form Tester");
        await page.locator("#patientName").fill("E2E Patient");
        await page.locator("#contactPhone").fill("9876543210");

        const future = new Date(Date.now() + 3 * 86400000)
            .toISOString()
            .slice(0, 10);

        await page.locator("#preferredDate").fill(future);
        await page.locator("#serviceRequired").selectOption("Elder Care");
        await page.locator("#preferredTime").selectOption("Morning");

        await page.locator('#contactForm button[type="submit"]').click();

        await expect(page.locator("#formStatus")).toBeVisible();
        await expect(page.locator("#formStatus")).toContainText(
            "Your request has been saved"
        );
        await expect(page.locator("#whatsappActions")).toBeVisible();
        await expect(page.locator("#contactName")).toHaveValue("");
    });

    test("checks pincode availability", async ({ page }) => {
        await page.goto("/");

        await page.locator("#pincodeInput").fill("641025");
        await page.locator("#areaCheckButton").click();

        await expect(page.locator("#areaResult")).toContainText("Service available");

        await page.locator("#pincodeInput").fill("12");
        await page.locator("#areaCheckButton").click();

        await expect(page.locator("#areaResult")).toContainText(
            "Please enter a valid 6-digit pincode"
        );
    });

    test("opens the FAQ accordion accessibly", async ({ page }) => {
        await page.goto("/");

        const button = page.locator(".faq-question").first();
        const answer = page.locator(".faq-answer").first();

        await expect(button).toHaveAttribute("aria-expanded", "false");
        await button.click();

        await expect(button).toHaveAttribute("aria-expanded", "true");
        await expect(answer).toBeVisible();
        await expect(answer).toContainText("Nursing Care");

        await button.click();
        await expect(button).toHaveAttribute("aria-expanded", "false");
        await expect(answer).toBeHidden();
    });

    test("care finder recommends a service", async ({ page }) => {
        await page.goto("/");

        await page.locator('.care-option[data-care="nursing"]').click();

        await expect(page.locator("#careResult")).toBeVisible();
        await expect(page.locator("#resultTitle")).toHaveText("Nursing Care");
        await expect(page.locator("#careResultService")).toHaveText("Nursing Care");
        await expect(page.locator("#step1")).toBeHidden();
    });

    test("care assistant answers predefined questions", async ({ page }) => {
        await page.goto("/");

        await page.locator('[data-question="What services do you provide?"]').click();

        await expect(page.locator(".ai-message.bot-message")).toHaveCount(2);
        await expect(page.locator(".ai-message.bot-message").last()).toContainText(
            "Nursing Care"
        );

        await page.locator("#aiUserInput").fill("Is this an emergency?");
        await page.locator("#aiSendButton").click();

        await expect(page.locator(".ai-message.bot-message").last()).toContainText(
            "medical emergency"
        );
    });

    test("has no horizontal overflow at key widths", async ({ page }) => {
        for (const width of [1440, 1024, 768, 430, 375]) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto("/");

            const overflow = await page.evaluate(() => {
                const root = document.documentElement;
                return root.scrollWidth - root.clientWidth;
            });

            expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(1);
        }
    });

    test("mobile menu works and there is no horizontal overflow", async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await page.goto("/");

        const overflow = await page.evaluate(() => {
            const root = document.documentElement;
            return root.scrollWidth - root.clientWidth;
        });

        expect(overflow).toBeLessThanOrEqual(1);

        const toggle = page.locator("#menuToggle");
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("#primaryNav")).toBeVisible();

        await page.keyboard.press("Escape");
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
    });
});
