import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { requiredEnv } from "./src/lib/env";

export function createAuthConfig(
    port: number,
    origins: string[],
): {
    origin: string;
    trustedOrigins?: string[];
    cookiePrefix?: string;
    secret: string;
    isRateLimitEnabled: boolean;
} {
    if (process.env.NODE_ENV === "development") {
        const [origin] = origins;
        if (!origin) throw new Error("Missing development origin");
        return {
            origin,
            trustedOrigins: origins,
            // Cookies are shared across ports on the same host.
            cookiePrefix: `better-auth-${port}`,
            secret: loadDevelopmentSecret(),
            isRateLimitEnabled: false,
        };
    }

    const secret = requiredEnv("BETTER_AUTH_SECRET");
    if (secret.trim().length < 32) {
        throw new Error(
            "BETTER_AUTH_SECRET must be at least 32 characters!\nhint: openssl rand -base64 32",
        );
    }
    const url = new URL(requiredEnv("BETTER_AUTH_URL"));
    if (url.protocol !== "https:" || url.href !== url.origin + "/") {
        throw new Error(
            "BETTER_AUTH_URL must be an HTTPS origin, e.g. https://app.example.com",
        );
    }
    return { origin: url.origin, secret, isRateLimitEnabled: true };
}

// One random key per checkout. Restarting the watcher shouldn't sign everyone out.
function loadDevelopmentSecret() {
    const path = "data/.auth-secret";
    if (!existsSync(path)) {
        mkdirSync("data", { recursive: true });
        writeFileSync(path, randomBytes(32).toString("base64"), {
            flag: "wx",
            mode: 0o600,
        });
    }
    const secret = readFileSync(path, "utf8");
    if (secret.length < 32)
        throw new Error(`Invalid development secret: ${path}`);
    return secret;
}
