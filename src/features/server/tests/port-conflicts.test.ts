import { expect, spyOn, test } from "bun:test";
import { Elysia } from "elysia";
import { join } from "node:path";
import { createTestDirectory } from "../../../../tests/support/test-directory";
import { logger } from "../../../lib/logger";
import { getDevelopmentHosts } from "../dev-hosts";
import { listenOnHosts, listenOnPort } from "../listen";

const loopbacks = getDevelopmentHosts(false).listeners;

test.skipIf(!loopbacks.includes("[::1]"))(
    "a conflict on an additional host moves every listener and releases the partial bind",
    async () => {
        using blocker = Bun.serve({
            hostname: "[::1]",
            port: 0,
            fetch: () => new Response("busy"),
        });
        using warning = spyOn(logger, "warn").mockImplementation(() => {});
        const createApp = () => new Elysia().get("/", () => "ready");
        const servers: Bun.Server<unknown>[] = [];
        const blockedPort = Number(blocker.url.port);

        try {
            const error = listenOnPort(blockedPort, "development", (port) => {
                servers.push(...listenOnHosts(port, loopbacks, createApp));
            });
            expect(error).toBeNull();
            const port = Number(servers[0]?.url.port);
            expect(port).toBeGreaterThan(blockedPort);
            expect(servers.map((server) => server.port)).toEqual([port, port]);
            for (const host of ["localhost", ...loopbacks]) {
                const response = await fetch(`http://${host}:${port}`);
                expect(await response.text()).toBe("ready");
            }

            using reclaimed = Bun.serve({
                hostname: "127.0.0.1",
                port: blockedPort,
                reusePort: false,
                fetch: () => new Response("reclaimed"),
            });
            expect(await (await fetch(reclaimed.url)).text()).toBe("reclaimed");
            expect(await (await fetch(blocker.url)).text()).toBe("busy");
        } finally {
            await Promise.all(servers.map((server) => server.stop(true)));
        }
    },
);

test("a reload stays on the fallback port when the original port becomes available", () => {
    using warning = spyOn(logger, "warn").mockImplementation(() => {});
    const file = join(createTestDirectory(), "port");
    const first = listenOnPort(
        3000,
        "development",
        (port) => {
            if (port === 3000)
                throw Object.assign(new Error("busy"), { code: "EADDRINUSE" });
        },
        file,
    );
    expect(first).toBeNull();

    const attempts: number[] = [];
    expect(
        listenOnPort(3000, "development", (port) => attempts.push(port), file),
    ).toBeNull();
    expect(
        listenOnPort(3000, "production", (port) => attempts.push(port), file),
    ).toBeNull();
    expect(attempts).toEqual([3001, 3000]);
});
