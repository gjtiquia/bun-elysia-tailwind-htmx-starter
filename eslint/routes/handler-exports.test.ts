import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each([
    [
        "src/routes/session-redirect.ts",
        "export function redirectWithCookies(location: string) { return Response.redirect(location); }",
    ],
    [
        "src/routes/sign-in/response.tsx",
        "export function signInResponse(status: number) { return new Response(null, { status }); }",
    ],
    ["src/routes/api/report.ts", "export const GET = 1;"],
    ["src/routes/reports.ts", "export declare function GET(): void;"],
    ["src/routes/fragments/card.ts", "function GET() {} export type { GET };"],
    ["src/routes/settings.ts", "function GET() {} export function helper() {}"],
])("require a handler export in %s", async (path, source) => {
    const messages = await lintSourceAsync(path, source);
    expect(messages).toMatchObject([
        { ruleId: "starter/handler-exports", messageId: "missingHandler" },
    ]);
});

test("reject page actions even when a handler file also exports GET", async () => {
    const messages = await lintSourceAsync(
        "src/routes/settings/api/index.tsx",
        `
        export function GET() {}
        export async function POST() {}
        const update = () => {};
        export { update as PATCH };
        `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [3, "pageMethod"],
        [5, "pageMethod"],
    ]);
});

test.each([
    [
        "src/routes/account/[id].ts",
        "const accountPage = () => {}; export { accountPage as GET };",
    ],
    [
        "src/routes/sign-in/index.tsx",
        "export function GET() {} export function formResponse() {}",
    ],
    ["src/routes/api/account.ts", "export async function POST() {}"],
    [
        "src/routes/fragments/counter/increment.tsx",
        "export const POST = () => {};",
    ],
    ["src/routes/account/profile.test.tsx", "export function POST() {}"],
    ["src/routes/account/tests/fixture.ts", "export const data = {};"],
    ["src/routes/sign-in/_router.ts", "export default function router() {}"],
    ["src/features/auth/response.ts", "export function signInResponse() {}"],
])("allow %s", async (path, source) => {
    expect(await lintSourceAsync(path, source)).toEqual([]);
});
