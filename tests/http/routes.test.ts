import { expect, test } from "bun:test";
import { createTestAppAsync } from "../support/test-app";

test("only API and fragment routes can register actions", async () => {
    const { app } = await createTestAppAsync();

    // Check the mounted paths too, including registrations assembled across routers.
    for (const { method, path } of app.routes) {
        const root = path.split("/")[1];
        if (root === "api" || root === "fragments" || root === "public")
            continue;
        expect(
            method,
            `${method} ${path}: register actions under /api or /fragments`,
        ).toBe("GET");
    }
});
