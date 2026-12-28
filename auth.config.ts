import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { requiredEnv } from "./src/lib/env";

export function createAuthConfig(
    port: number,
    devHosts: readonly string[] = ["127.0.0.1"],
): {
    origin: string;
    trustedOrigins?: string[];
    cookiePrefix?: string;
    secret: string;
    rateLimit: boolean;
} {
    if (process.env.NODE_ENV === "development") {
        const origin = new URL(`http://localhost:${port}`).origin;
        return {
            origin,
            trustedOrigins: [
                origin,
                ...devHosts.map(
                    (host) => new URL(`http://${host}:${port}`).origin,
                ),
            ],
            // Cookies are shared across ports on the same host.
            cookiePrefix: `better-auth-${port}`,
            secret: loadDevelopmentSecret(),
            rateLimit: false,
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
    return { origin: url.origin, secret, rateLimit: true };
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
