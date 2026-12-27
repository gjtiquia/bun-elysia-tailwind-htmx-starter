import { defineConfig } from "@playwright/test";

const port = process.env.BROWSER_TEST_PORT ?? "4173";
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
    testDir: "tests/browser",
    testMatch: "**/*.browser.ts",
    workers: 1,
    use: { baseURL },
    webServer: {
        command: "bun tests/browser/server.ts",
        env: { PORT: port },
        gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
        url: baseURL,
    },
});
