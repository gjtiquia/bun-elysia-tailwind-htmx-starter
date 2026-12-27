import { expect, test } from "bun:test";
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
