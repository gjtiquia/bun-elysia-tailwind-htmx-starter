import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { logger } from "../../lib/logger";
import { tryCatchSync } from "../../lib/try-catch";

export function listenOnHosts(
    port: number,
    hosts: readonly string[],
    fetch: (request: Request) => Response | Promise<Response>,
) {
    const servers: Bun.Server<undefined>[] = [];
    for (const hostname of hosts) {
        const { data, error } = tryCatchSync(() =>
            Bun.serve({
                hostname,
                port,
                fetch,
                reusePort: false,
                idleTimeout: 30,
            }),
        );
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
    const savedPort = environment === "development" ? devPortFile : undefined;
    if (savedPort && existsSync(savedPort)) {
        const { data, error } = tryCatchSync(() =>
            readFileSync(savedPort, "utf8"),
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
            if (savedPort) {
                const { error: saveError } = tryCatchSync(() =>
                    writeFileSync(savedPort, String(port)),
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
