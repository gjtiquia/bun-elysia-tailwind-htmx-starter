import { readResendEmulatorUrl } from "../../email.config";
import { startMailboxAsync } from "./mailbox";
import { runWatchersAsync } from "./watchers";

const mode = process.argv[2];
const delivery = process.env.EMAIL_DELIVERY ?? "local";
if (delivery !== "local" && delivery !== "resend") {
    throw new Error("EMAIL_DELIVERY must be local or resend");
}

const isNetworkMode = mode === "network";
if (isNetworkMode) {
    console.warn(
        "Network mode: anyone who can reach the app or dashboard can use it, including reading sign-in codes and managing emulators.",
    );
}
const isServicesOnly = mode === "services";
const isAppOnly = mode === "app";
const splitEmulatorUrl =
    isAppOnly && delivery === "local" ? readResendEmulatorUrl() : undefined;

const shutdown = new AbortController();
process.once("SIGINT", () => shutdown.abort());
process.once("SIGTERM", () => shutdown.abort());

const shouldStartMailbox =
    isServicesOnly || (!isAppOnly && delivery === "local");
const fleet = shouldStartMailbox
    ? await startMailboxAsync(isNetworkMode)
    : null;
const resendEmulatorUrl =
    fleet?.manifest.services.resend.url ?? splitEmulatorUrl;

try {
    if (isServicesOnly && !shutdown.signal.aborted) {
        console.log(
            `EMAIL_DELIVERY=local RESEND_EMULATOR_URL=${resendEmulatorUrl} bun run dev:app`,
        );
        await new Promise<void>((resolve) => {
            shutdown.signal.addEventListener("abort", () => resolve(), {
                once: true,
            });
        });
    } else if (!shutdown.signal.aborted) {
        const serverEnv = resendEmulatorUrl
            ? { RESEND_EMULATOR_URL: resendEmulatorUrl }
            : undefined;
        await runWatchersAsync(isNetworkMode, serverEnv);
    }
} finally {
    await fleet?.close();
}
