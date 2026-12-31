import { expect, spyOn, test } from "bun:test";
import { Elysia } from "elysia";
import { logger } from "../../lib/logger";
import { listenOnPort } from "./listen";

test("development retries a real bind and serves the selected port", async () => {
    using blocker = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: () => new Response("busy"),
    });
    using warning = spyOn(logger, "warn").mockImplementation(() => {});
    const portInUse = Number(blocker.url.port);
    const app = new Elysia().get("/", () => "ready");
    const attempts: number[] = [];
    try {
        const error = listenOnPort(portInUse, "development", (port) => {
            attempts.push(port);
            app.listen({ hostname: "127.0.0.1", port, reusePort: false });
        });
        expect(error).toBeNull();
        expect(attempts[0]).toBe(portInUse);
        expect(attempts[1]).toBe(portInUse + 1);
        if (!app.server) throw new Error("Missing server");
        expect(attempts.at(-1)).toBe(app.server.port);
        expect(await (await fetch(app.server.url)).text()).toBe("ready");
        expect(await (await fetch(blocker.url)).text()).toBe("busy");
    } finally {
        if (app.server) await app.stop();
    }
});

test("only a busy development port may change the address", () => {
    for (const mode of ["production", "staging", undefined]) {
        const attempts: number[] = [];
        const busy = Object.assign(new Error("busy"), { code: "EADDRINUSE" });
        const error = listenOnPort(3000, mode, (port) => {
            attempts.push(port);
            throw busy;
        });
        expect(error).toBe(busy);
        expect(attempts).toEqual([3000]);
    }
    const denied = Object.assign(new Error("denied"), { code: "EACCES" });
    expect(
        listenOnPort(3000, "development", () => {
            throw denied;
        }),
    ).toBe(denied);
    for (const port of [0, 65536, 3000.5, NaN]) {
        expect(listenOnPort(port, "development", () => {})).toBeInstanceOf(
            Error,
        );
    }
});
