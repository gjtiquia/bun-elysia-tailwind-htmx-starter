import { expect, test } from "bun:test";
import { imagesTable } from "../../src/db/schema";
import { createTestAppAsync } from "../support/test-app";

const origin = "http://localhost";

test("the example starts on a cacheable static page", async () => {
    const { app } = await createTestAppAsync();
    const start = await app.handle(new Request(origin + "/prefetch"));
    expect(start.status).toBe(302);
    expect(start.headers.get("location")).toBe("/prefetch/static");

    const page = await app.handle(new Request(origin + "/prefetch/static"));
    expect(page.status).toBe(200);
    expect(page.headers.get("cache-control")).toBe("private, max-age=60");
    expect(await page.text()).toStartWith("<!doctype html>");
});

test("only the counter shell is reusable, not the value", async () => {
    const { app } = await createTestAppAsync();
    const page = await app.handle(new Request(origin + "/prefetch/counter"));
    expect(page.headers.get("cache-control")).toBe("private, max-age=60");
    expect(await page.text()).not.toContain("<output");

    const response = await app.handle(
        new Request(origin + "/fragments/prefetch/count"),
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("text/html");
    const fragment = await response.text();
    expect(fragment).not.toContain("<html");
    expect(fragment).toContain(">0</output>");
});

test("images are rendered from current metadata without the upload controls", async () => {
    const { app, services } = await createTestAppAsync();
    await services.db.insert(imagesTable).values({
        filename: "sample.png",
        originalFilename: "a & b.png",
        createdAt: new Date(0),
        lastModifiedAt: new Date(0),
    });

    const response = await app.handle(new Request(origin + "/prefetch/images"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const page = await response.text();
    expect(page).toContain("a &amp; b.png");
    expect(page).not.toContain("<form");
});

test("even the signed-out account view stays out of HTTP caches", async () => {
    const { app } = await createTestAppAsync();
    const response = await app.handle(
        new Request(origin + "/prefetch/account"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toContain("Not signed in");
});
