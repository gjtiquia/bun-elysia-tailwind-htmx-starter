import { expect, test } from "bun:test";
import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createTestDirectory } from "./support/test-directory";

const settings = {
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    BETTER_AUTH_URL: "https://example.test",
    RESEND_API_KEY: "re_fixture",
    RESEND_FROM: "starter@example.test",
};

test("only explicit development can start without credentials", () => {
    for (const mode of [undefined, "production", "staging", "developmnt"]) {
        const result = configure(
            createTestDirectory(),
            mode ? { NODE_ENV: mode } : {},
        );
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr.toString()).toContain(
            "BETTER_AUTH_SECRET must be set",
        );
    }
});

test("development generates a private, stable key per checkout", () => {
    const directory = createTestDirectory();
    const env = {
        NODE_ENV: "development",
        RESEND_EMULATOR_URL: "http://127.0.0.1:12345",
    };
    const first = configure(directory, env);
    expect(first.exitCode).toBe(0);
    expect(JSON.parse(first.stdout.toString())).toMatchObject({
        origin: "http://localhost:3012",
        trustedOrigins: ["http://localhost:3012", "http://127.0.0.1:3012"],
        cookiePrefix: "better-auth-3012",
        rateLimit: false,
    });
    expect(statSync(join(directory, "data/.auth-secret")).mode & 0o777).toBe(
        0o600,
    );
    expect(configure(directory, env).stdout).toEqual(first.stdout);
    expect(configure(createTestDirectory(), env).stdout).not.toEqual(
        first.stdout,
    );
    expect(
        configure(directory, { ...env, EMAIL_DELIVERY: "resend" }).exitCode,
    ).not.toBe(0);
});

test("development trusts each configured host on the actual port", () => {
    const configured = configure(
        createTestDirectory(),
        {
            NODE_ENV: "development",
            RESEND_EMULATOR_URL: "http://127.0.0.1:12345",
        },
        ["127.0.0.1", "[::1]", "100.64.12.34"],
    );

    expect(configured.exitCode).toBe(0);
    expect(JSON.parse(configured.stdout.toString()).trustedOrigins).toEqual([
        "http://localhost:3012",
        "http://127.0.0.1:3012",
        "http://[::1]:3012",
        "http://100.64.12.34:3012",
    ]);
});

test("production requires a secret, HTTPS origin and real delivery configuration", () => {
    const directory = createTestDirectory();
    const production = { ...settings, NODE_ENV: "production" };
    for (const key of Object.keys(settings)) {
        const failed = configure(directory, { ...production, [key]: " " });
        expect(failed.exitCode).not.toBe(0);
        expect(failed.stderr.toString()).toContain(key + " must be set");
    }
    for (const invalid of [
        { BETTER_AUTH_SECRET: "short" },
        { BETTER_AUTH_URL: "http://example.test" },
        { BETTER_AUTH_URL: "https://example.test/path" },
        { EMAIL_DELIVERY: "local" },
        { EMAIL_DELIVERY: "typo" },
    ]) {
        expect(
            configure(directory, { ...production, ...invalid }).exitCode,
        ).not.toBe(0);
    }
    const configured = configure(directory, production, [
        "127.0.0.1",
        "[::1]",
        "100.64.12.34",
    ]);
    expect(configured.exitCode).toBe(0);
    expect(JSON.parse(configured.stdout.toString())).toEqual({
        origin: "https://example.test",
        rateLimit: true,
        keyHash: expect.any(String),
    });
});

// Keep .env and generated secrets out of the contributor's checkout.
function configure(
    cwd: string,
    env: Record<string, string | undefined>,
    devHosts?: string[],
) {
    return Bun.spawnSync(
        [
            process.execPath,
            "--no-env-file",
            "--eval",
            `
        import { createAuthConfig } from ${JSON.stringify(resolve("auth.config.ts"))};
        import { createEmailService } from ${JSON.stringify(resolve("email.config.ts"))};
        const {secret, ...config} = createAuthConfig(3012, ${JSON.stringify(devHosts)});
        createEmailService();
        console.log(JSON.stringify({ ...config, keyHash: String(Bun.hash(secret)) }));
    `,
        ],
        { cwd, env },
    );
}
