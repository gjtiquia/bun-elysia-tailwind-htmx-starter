import { expect, onTestFinished, test } from "bun:test";
import { createTestAppAsync } from "../support/test-app";

test("a new release invalidates every script and stylesheet in the layout", async () => {
    const { app } = await createTestAppAsync({ environment: "production" });
    await app.modules;
    const previousVersion = process.env.VERSION;
    onTestFinished(() => {
        if (previousVersion === undefined) delete process.env.VERSION;
        else process.env.VERSION = previousVersion;
    });

    for (const version of ["first", "next & final"]) {
        process.env.VERSION = version;
        const home = await app.handle(new Request("http://localhost/"));
        const html = await home.text();
        for (const name of ["htmx.min.js", "styles.css", "index.js"]) {
            const path = `/public/${name}?v=${encodeURIComponent(version)}`;
            expect(html).toContain(path);
            const asset = await app.handle(
                new Request("http://localhost" + path),
            );
            expect(asset.status).toBe(200);
            expect(asset.headers.get("cache-control")).toContain(
                "max-age=86400",
            );
        }
    }
});

test("development serves watcher outputs without reusing old validators", async () => {
    const { app } = await createTestAppAsync({ environment: "development" });
    await app.modules;
    for (const name of ["styles.css", "index.js"]) {
        const response = await app.handle(
            new Request("http://localhost/public/" + name),
        );
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(response.headers.has("etag")).toBe(false);
        expect(await response.text()).toBe(
            await Bun.file("src/frontend/public/" + name).text(),
        );
    }
});
