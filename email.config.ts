import { createEmailService } from "./src/features/email/service";
import { requiredEnv } from "./src/lib/env";
import { logger } from "./src/lib/logger";

export function createAppEmailService() {
    const isDevelopment = process.env.NODE_ENV === "development";
    const delivery =
        process.env.EMAIL_DELIVERY ?? (isDevelopment ? "local" : "resend");

    if (isDevelopment && delivery === "local") {
        return createEmailService(
            "re_local",
            "starter@example.test",
            readResendEmulatorUrl(),
        );
    }
    if (delivery !== "resend") {
        throw new Error(
            "EMAIL_DELIVERY must be resend (local is only available in development)",
        );
    }

    const key = requiredEnv("RESEND_API_KEY");
    const from = requiredEnv("RESEND_FROM");
    if (isDevelopment) logger.warn("Real email enabled: sending via Resend");
    return createEmailService(key, from, "https://api.resend.com");
}

export function readResendEmulatorUrl() {
    const value = process.env.RESEND_EMULATOR_URL;
    if (!value?.trim()) {
        throw new Error(
            "RESEND_EMULATOR_URL must be set for local mail. Run bun run dev, or use the URL printed by bun run dev:services.",
        );
    }

    const url = URL.parse(value);
    if (
        url?.protocol !== "http:" ||
        (url.hostname !== "127.0.0.1" && url.hostname !== "[::1]") ||
        url.href !== url.origin + "/"
    ) {
        throw new Error("RESEND_EMULATOR_URL must be a loopback HTTP origin");
    }
    return url.origin;
}
