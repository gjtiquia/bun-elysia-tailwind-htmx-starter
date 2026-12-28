import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import concurrently from "concurrently";
import {
    createInstalledServiceLoader,
    DASHBOARD_PORT,
    startFleet,
} from "emulates/fleet";
import { createServer } from "emulates/notifications/server";
import { readResendEmulatorUrl } from "../../email.config";
import { getDevelopmentHosts } from "../../src/features/server/dev-hosts";
import { tryCatchAsync } from "../../src/lib/try-catch";

const mode = process.argv[2];
const delivery = process.env.EMAIL_DELIVERY ?? "local";
if (delivery !== "local" && delivery !== "resend") {
    throw new Error("EMAIL_DELIVERY must be local or resend");
}

const network = mode === "network";
if (network) {
    console.warn(
        "Network mode: anyone who can reach the app or dashboard can use it, including reading sign-in codes and managing emulators.",
    );
}
const servicesOnly = mode === "services";
const splitApp = mode === "app";
const splitUrl =
    splitApp && delivery === "local" ? readResendEmulatorUrl() : undefined;

const shutdown = new AbortController();
process.once("SIGINT", () => shutdown.abort());
process.once("SIGTERM", () => shutdown.abort());

const localMail = servicesOnly || (!splitApp && delivery === "local");
const fleet = localMail ? await startMailboxAsync() : null;
const apiUrl = fleet?.manifest.services.resend.url ?? splitUrl;

try {
    if (servicesOnly && !shutdown.signal.aborted) {
        console.log(
            `EMAIL_DELIVERY=local RESEND_EMULATOR_URL=${apiUrl} bun run dev:app`,
        );
        await new Promise<void>((resolve) => {
            shutdown.signal.addEventListener("abort", () => resolve(), {
                once: true,
            });
        });
    } else if (!shutdown.signal.aborted) {
        await runWatchersAsync(apiUrl);
    }
} finally {
    await fleet?.close();
}

async function runWatchersAsync(resendUrl?: string) {
    const devTemp = join(import.meta.dir, "../../temp/dev");
    mkdirSync(devTemp, { recursive: true });

    // Bun's --watch restarts the process with its original environment.
    const directory = mkdtempSync(join(devTemp, "session-"));
    try {
        const watchers = concurrently(
            [
                {
                    command: network
                        ? "bun run dev:server --network"
                        : "bun run dev:server",
                    env: {
                        DEV_PORT_FILE: join(directory, "port"),
                        ...(resendUrl
                            ? { RESEND_EMULATOR_URL: resendUrl }
                            : {}),
                    },
                },
                "bun run dev:tailwind",
                "bun run dev:scripts",
            ],
            { killOthersOn: ["failure", "success"] },
        );
        const { error } = await tryCatchAsync(() => watchers.result);
        if (error) process.exitCode = 1;
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

async function startMailboxAsync() {
    const { dashboard } = getDevelopmentHosts(network);
    const host = "127.0.0.1";
    const fleet = await startFleet(
        {
            control: { host, port: 0 },
            services: { resend: { host, port: 0 } },
        },
        {
            load: createInstalledServiceLoader({
                projectRoot: process.cwd(),
                services: ["resend"],
            }),
            dashboard: ({ manifest }) =>
                startDashboardAsync(dashboard.host, manifest.adminBase),
        },
    );
    console.log("Local Resend:", fleet.manifest.services.resend.url);
    const mailbox = new URL("/?view=email", fleet.manifest.dashboard);
    for (const address of dashboard.addresses) {
        mailbox.hostname = address;
        console.log("Mailbox:", mailbox.href);
    }
    return fleet;
}

async function startDashboardAsync(host: string, fleet: string) {
    const options = {
        host,
        fleet,
        title: "emulates",
        defaultTab: "notifications",
    } as const;
    // Bind directly to avoid a race between checking a port and starting the dashboard.
    for (let port = DASHBOARD_PORT; port < DASHBOARD_PORT + 10; port++) {
        const { data, error } = await tryCatchAsync(() =>
            createServer({ ...options, port }),
        );
        if (!error) return data;
        if (!("code" in error) || error.code !== "EADDRINUSE") throw error;
    }
    return createServer({ ...options, port: 0 });
}
