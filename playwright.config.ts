import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "tests/browser",
    testMatch: "**/*.browser.ts",
    workers: 1,
    webServer: {
        command: "bun tests/browser/server.ts",
        gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
        // Playwright exposes named captures to workers. Its baseURL fixture reads PLAYWRIGHT_TEST_BASE_URL.
        wait: {
            stdout: /Ready: (?<playwright_test_base_url>http:\/\/127\.0\.0\.1:\d+)(?: (?<test_mailbox>http:\/\/127\.0\.0\.1:\d+))?\r?\n/,
        },
    },
});
