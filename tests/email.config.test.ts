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

function startEmail(env: Record<string, string | undefined>, code = "") {
    return Bun.spawn(
        [
            process.execPath,
            "--no-env-file",
            "--eval",
            `
                import { createEmailService } from ${JSON.stringify(configPath)};
                const email = createEmailService();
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
