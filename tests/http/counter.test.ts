import { expect, spyOn, test } from "bun:test";
import { logger } from "../../src/lib/logger";
import { createTestAppAsync } from "../support/test-app";

test("increments persist from the HTML fragment to the JSON endpoint", async () => {
    const { app } = await createTestAppAsync();
    const readCount = () =>
        app.handle(new Request("http://localhost/api/count"));

    const initial = await readCount();
    expect(await initial.json()).toEqual({ count: 0 });
    for (const count of [1, 2]) {
        const fragment = await app.handle(
            new Request("http://localhost/fragments/counter/increment", {
                method: "POST",
            }),
        );
        expect(fragment.status).toBe(200);
        expect(fragment.headers.get("content-type")).toContain("text/html");
        expect(await fragment.text()).toContain(`>${count}</output>`);

        const snapshot = await readCount();
        expect(snapshot.status).toBe(200);
        expect(snapshot.headers.get("content-type")).toContain(
            "application/json",
        );
        expect(await snapshot.json()).toEqual({ count });
    }
});

test("an unexpected database failure is reported once, without sending details to the client", async () => {
    const { app, services } = await createTestAppAsync({
        environment: "production",
    });
    await services.db.$client.execute("PRAGMA query_only = ON");

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const response = await app.handle(
        new Request("http://localhost/fragments/counter/increment", {
            method: "POST",
        }),
    );
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("SQLITE_READONLY");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
        "POST /fragments/counter/increment",
        expect.objectContaining({ code: "SQLITE_READONLY" }),
    );
});
