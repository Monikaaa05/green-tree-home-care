// =========================================================
// Playwright configuration
// =========================================================

const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "./tests",
    timeout: 30_000,
    expect: { timeout: 7_000 },
    fullyParallel: false,
    workers: 1,
    retries: 0,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: "http://127.0.0.1:5000",
        trace: "on-first-retry",
        screenshot: "only-on-failure"
    },
    webServer: {
        command: "node backend/server.js",
        url: "http://127.0.0.1:5000/api/health",
        reuseExistingServer: true,
        timeout: 25_000
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] }
        }
    ]
});
