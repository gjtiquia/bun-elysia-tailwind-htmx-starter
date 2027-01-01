import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("keep internal errors out of HTTP bodies, not out of server logs", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/count.ts",
        `
        export function POST(inputs: { failure: Error; cause: Readonly<Error>; input: { message: string } }) {
            const { failure, cause, input } = inputs;
            status(500, failure.message);
            new Response(cause.stack, { status: 500 });
            Response.json({ error: failure }, { status: 500 });
            status(500, { detail: failure["message"] });
            console.error(failure);
            logger.error("Count failed", failure);
            status(422, input.message);
            if (input.message) return { detail: cause.message };
            return "Could not save the count.";
        }
        function diagnostic(error: Error) { return error.message; }
    `,
    );

    expect(messages.map(({ line }) => line)).toEqual([4, 5, 6, 7, 11]);
    for (const message of messages)
        expect(message.ruleId).toBe("starter/no-error-response");
});

test("check direct returns from variable-declared HTTP handlers", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/count.ts",
        `
        export const GET = (inputs: { failure: Error }) => ({ message: inputs.failure.message } as const);
        export const POST = (inputs: { failure: Error }) => {
            return { message: inputs.failure.message };
        };
        export const PATCH = function update(inputs: { failure: Error }) {
            return { message: inputs.failure.message };
        };
        export const PUT = (inputs: { message: string }) => ({ message: inputs.message });
        const diagnostic = (failure: Error) => ({ message: failure.message });
    `,
    );

    expect(messages).toMatchObject([
        { line: 2, ruleId: "starter/no-error-response" },
        { line: 4, ruleId: "starter/no-error-response" },
        { line: 7, ruleId: "starter/no-error-response" },
    ]);
});

test("check thrown failure details returned from the router hook", async () => {
    const messages = await lintSourceAsync(
        "src/router.ts",
        `
        app.onError(({ error }: { error: TypeError }) => {
            if (error.stack) return error.message;
            return status(500, \`Failure: \${error.message}\`);
        });
        app.onError(({ error }: { error: TypeError }) => ({ message: error.message }));
    `,
    );
    expect(messages).toMatchObject([
        { line: 3, ruleId: "starter/no-error-response" },
        { line: 4, ruleId: "starter/no-error-response" },
        { line: 6, ruleId: "starter/no-error-response" },
    ]);
});

test("don't render exception details in retry forms or JSON", async () => {
    const messages = await lintSourceAsync(
        "src/routes/fragments/upload.tsx",
        `
        export function POST(inputs: { error?: Error }) {
            const { error } = inputs;
            if (retry && error) return <Retry error={error.message} />;
            if (invalid) return <Retry error="Choose a file." />;
            return Response.json({ message: error?.message });
        }
    `,
    );
    const leaks = messages.filter(
        ({ ruleId }) => ruleId === "starter/no-error-response",
    );
    expect(leaks.map(({ line }) => line)).toEqual([4, 6]);
});
