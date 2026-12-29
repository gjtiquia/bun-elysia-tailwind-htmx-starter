import { readResendEmulatorUrl } from "../../email.config";
import { startMailboxAsync } from "./mailbox";
import { runWatchersAsync } from "./watchers";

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
const fleet = localMail ? await startMailboxAsync(network) : null;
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
        const serverEnv = apiUrl ? { RESEND_EMULATOR_URL: apiUrl } : undefined;
        await runWatchersAsync(network, serverEnv);
    }
} finally {
    await fleet?.close();
}
