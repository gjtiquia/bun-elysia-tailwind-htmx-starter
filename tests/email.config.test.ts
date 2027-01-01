import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

const configPath = fileURLToPath(
    new URL("../email.config.ts", import.meta.url),
);

test("development local mail uses the supplied emulator, not real credentials", async () => {
    const requests: { authorization: string | null; body: unknown }[] = [];
    using emulator = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        async fetch(request) {
            if (
                request.method !== "POST" ||
                new URL(request.url).pathname !== "/emails"
            ) {
                return new Response(null, { status: 404 });
            }
            requests.push({
                authorization: request.headers.get("authorization"),
                body: await request.json(),
            });
            return Response.json({ id: "fixture" });
        },
    });

    const child = startEmail(
        { RESEND_EMULATOR_URL: emulator.url.href },
        `
        const error = await email.sendAsync({
            to: "reader@example.test",
            subject: "Local message",
            html: "<p>Fixture</p>",
            text: "Fixture",
        });
        if (error) throw error;
    `,
    );

    expect(await child.exited).toBe(0);
    expect(requests).toEqual([
        {
            authorization: "Bearer re_local",
            body: {
                from: "starter@example.test",
                to: "reader@example.test",
                subject: "Local message",
                html: "<p>Fixture</p>",
                text: "Fixture",
            },
        },
    ]);
});

test("development local mail requires an explicit loopback origin", async () => {
    for (const [url, error] of [
        [undefined, "RESEND_EMULATOR_URL must be set"],
        ["https://api.resend.com", "must be a loopback HTTP origin"],
        ["http://127.0.0.1:12345/emails", "must be a loopback HTTP origin"],
    ] as const) {
        const child = startEmail({ RESEND_EMULATOR_URL: url });
        expect(await child.exited).not.toBe(0);
        expect(await new Response(child.stderr).text()).toContain(error);
    }
});

test("real delivery requires credentials and production never falls back to local mail", async () => {
    for (const mode of ["development", "production"]) {
        for (const key of ["RESEND_API_KEY", "RESEND_FROM"]) {
            const child = startEmail({
                NODE_ENV: mode,
                EMAIL_DELIVERY: mode === "development" ? "resend" : undefined,
                [key]: " ",
            });
            expect(await child.exited).not.toBe(0);
            expect(await new Response(child.stderr).text()).toContain(
                key + " must be set",
            );
        }
    }

    for (const delivery of ["local", "typo"]) {
        const child = startEmail({
            NODE_ENV: "production",
            EMAIL_DELIVERY: delivery,
        });
        expect(await child.exited).not.toBe(0);
        expect(await new Response(child.stderr).text()).toContain(
            "EMAIL_DELIVERY must be resend",
        );
    }
    const production = startEmail({ NODE_ENV: "production" });
    expect(await production.exited).toBe(0);
});

function startEmail(env: Record<string, string | undefined>, code = "") {
    return Bun.spawn(
        [
            process.execPath,
            "--no-env-file",
            "--eval",
            `
                import { createAppEmailService } from ${JSON.stringify(configPath)};
                const email = createAppEmailService();
                ${code}
            `,
        ],
        {
            env: {
                NODE_ENV: "development",
                RESEND_API_KEY: "re_unused_fixture",
                RESEND_FROM: "unused@example.test",
                ...env,
            },
            stderr: "pipe",
        },
    );
}
