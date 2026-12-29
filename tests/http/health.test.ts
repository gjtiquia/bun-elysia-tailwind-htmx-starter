import { expect, test } from "bun:test";
import { createTestAppAsync } from "../support/test-app";

test("the health check responds without a session", async () => {
    const { app } = await createTestAppAsync();
    const response = await app.handle(
        new Request("http://localhost/api/health"),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("hello world");
});
