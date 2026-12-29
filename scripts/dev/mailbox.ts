import {
    createInstalledServiceLoader,
    DASHBOARD_PORT,
    startFleet,
} from "emulates/fleet";
import { createServer } from "emulates/notifications/server";
import { getDevelopmentHosts } from "../../src/features/server/dev-hosts";
import { tryCatchAsync } from "../../src/lib/try-catch";

export async function startMailboxAsync(network: boolean) {
    const { ipv4 } = getDevelopmentHosts(network);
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
                startDashboardAsync(ipv4.host, manifest.adminBase),
        },
    );
    console.log("Local Resend:", fleet.manifest.services.resend.url);
    const mailbox = new URL("/?view=email", fleet.manifest.dashboard);
    for (const address of ipv4.addresses) {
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
