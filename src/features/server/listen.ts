import type { AnyElysia } from "elysia";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { logger } from "../../lib/logger";
import { tryCatchSync } from "../../lib/try-catch";

export function listenOnHosts(
    port: number,
    hosts: readonly string[],
    createApp: () => AnyElysia,
) {
    const servers: Bun.Server<unknown>[] = [];
    for (const hostname of hosts) {
        // Upgrades need the Elysia server that accepted this connection, not just app.handle.
        const { data, error } = tryCatchSync(() => {
            const app = createApp();
            app.listen({ hostname, port, reusePort: false });
            if (!app.server) throw new Error("Missing server");
            return app.server;
        });
        if (error) {
            for (const server of servers) {
                server.stop(true).catch((stopError: unknown) => {
                    logger.warn(
                        `Could not stop listener at ${server.url}`,
                        stopError,
                    );
                });
            }

            // Bun can report EADDRINUSE if IPv6 loopback disappears after discovery.
            if (
                "code" in error &&
                error.code === "EADDRINUSE" &&
                hostname === "[::1]" &&
                !Object.values(networkInterfaces()).some((addresses) =>
                    addresses?.some(({ address }) => address === "::1"),
                )
            ) {
                throw new Error(
                    `Cannot bind to ${hostname}: address is not assigned`,
                    {
                        cause: error,
                    },
                );
            }
            throw error;
        }
        servers.push(data);
    }
    return servers;
}

// Try the real bind, not a probe that releases the port before the app can use it.
export function listenOnPort(
    preferredPort: number,
    environment: string | undefined,
    listen: (port: number) => void,
    devPortFile?: string,
): Error | null {
    const portFile = environment === "development" ? devPortFile : undefined;
    if (portFile && existsSync(portFile)) {
        const { data, error } = tryCatchSync(() =>
            readFileSync(portFile, "utf8"),
        );
        if (error) return error;
        preferredPort = Number(data);
    }
    if (
        !Number.isInteger(preferredPort) ||
        preferredPort < 1 ||
        preferredPort > 65535
    ) {
        return new Error("PORT must be an integer between 1 and 65535");
    }

    for (let port = preferredPort; ; port++) {
        const { error } = tryCatchSync(() => listen(port));
        if (!error) {
            if (portFile) {
                const { error: saveError } = tryCatchSync(() =>
                    writeFileSync(portFile, String(port)),
                );
                if (saveError)
                    logger.warn(
                        "Could not remember the port for watch mode",
                        saveError,
                    );
            }
            return null;
        }
        if (environment !== "development" || port === 65535) return error;
        if (!("code" in error) || error.code !== "EADDRINUSE") return error;
        logger.warn(`Port ${port} is in use, trying ${port + 1}`);
    }
}
