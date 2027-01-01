import { expect, spyOn, test } from "bun:test";
import { status, t } from "elysia";
import { logger } from "../../src/lib/logger";
import { createTestAppAsync } from "../support/test-app";

for (const [environment, expected] of [
    ["development", "private database detail"],
    ["production", "Internal Server Error"],
    [undefined, "Internal Server Error"],
    ["staging", "Internal Server Error"],
] as const) {
    test(`unexpected errors with NODE_ENV=${environment ?? "(unset)"}`, async () => {
        const { app } = await createTestAppAsync({ environment });
        const error = new Error("private database detail");
        app.post("/reports/:id", () => {
            throw error;
        });

        using log = spyOn(logger, "error").mockImplementation(() => {});
        const response = await app.handle(
            new Request("http://localhost/reports/42?token=secret", {
                method: "POST",
            }),
        );

        expect(response.status).toBe(500);
        expect(await response.text()).toBe(expected);
        expect(log).toHaveBeenCalledTimes(1);
        expect(log).toHaveBeenCalledWith("POST /reports/:id", error);
    });
}

test("a thrown server status keeps its HTTP meaning without leaking the message", async () => {
    const { app } = await createTestAppAsync({ environment: "production" });
    app.get("/reports", () => {
        throw status(503, "private details");
    });

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const response = await app.handle(new Request("http://localhost/reports"));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private details");
    expect(log).toHaveBeenCalledTimes(1);
});

test("invalid server output is a failure, not a client validation error", async () => {
    const { app } = await createTestAppAsync({ environment: "production" });
    app.get("/reports", () => ({ title: "private" }), {
        response: t.Object({ title: t.String({ minLength: 10 }) }),
    });

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const response = await app.handle(new Request("http://localhost/reports"));
    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Internal Server Error");
    expect(log).toHaveBeenCalledTimes(1);
});

test("missing routes and ordinary input errors stay quiet", async () => {
    const { app } = await createTestAppAsync();
    app.post("/reports", () => "ok", { body: t.Object({ id: t.Number() }) });
    using log = spyOn(logger, "error").mockImplementation(() => {});
    const missing = await app.handle(new Request("http://localhost/missing"));
    expect(missing.status).toBe(404);

    const invalid = await app.handle(
        new Request("http://localhost/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
        }),
    );
    expect(invalid.status).toBe(422);
    expect(log).not.toHaveBeenCalled();
});
