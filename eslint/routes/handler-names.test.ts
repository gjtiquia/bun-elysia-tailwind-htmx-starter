import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("reserve uppercase route handlers for HTTP methods", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/account.ts",
        `
        export async function GET_JSON() {}
        export async function VERIFY() {}
        export async function ALL() {}
        export const GET_HTML = () => "hello";
        export function GET() {}
        export async function POST() {}
        function renderValidationError() {}
        async function verifyCodeAsync() {}
        const TTL = 10;
    `,
    );
    expect(messages.map(({ line }) => line)).toEqual([2, 3, 4, 5]);
});
