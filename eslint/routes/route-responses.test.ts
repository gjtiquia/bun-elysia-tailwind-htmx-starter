import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("an API must not render markup, even when wrapped in a Response", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/auth/send.tsx",
        `
        export function POST() {
            if (a) return <SignInPage />;
            if (b) return new Response("<form>retry</form>");
            if (c) return \`<span>\${value}</span>\`;
            return <main><p>message</p></main>;
        }
    `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [3, "html"],
        [4, "html"],
        [5, "html"],
        [6, "html"],
    ]);
});

test("check expression bodies and declared HTML content even with an opaque body", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/preview.ts",
        `
        export const GET = () => "<p>hello</p>";
        export const POST = () => new Response(render(), {headers: {"Content-Type": "text/html; charset=utf-8"}});
        headers.set("content-type", "text/html; charset=utf-8");
        `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [2, "html"],
        [3, "html"],
        [4, "html"],
    ]);
});

test("fragments cannot import a feature's page layout under another name", async () => {
    const messages = await lintSourceAsync(
        "src/routes/fragments/profile.tsx",
        `
        import { ProfileLayout as View } from "../../features/profile/layouts/ProfileLayout";
        export function GET() { return <View />; }
    `,
    );
    expect(messages.map(({ messageId }) => messageId)).toEqual(["document"]);
});

test("fragments don't render a full document or import its layout", async () => {
    const messages = await lintSourceAsync(
        "src/routes/fragments/profile.tsx",
        `
        import { BaseLayout as View } from "../../frontend/layouts/BaseLayout";
        export function GET() {
            if(a) return <View />;
            if(b) return new Response("<!DOCTYPE html><html></html>");
            if(c) return <BaseLayout />;
            return <html />;
        }
    `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [2, "document"],
        [5, "document"],
        [6, "document"],
        [7, "document"],
    ]);
});

test.each(["src/routes/account.ts", "src/routes/fragments/account.ts"])(
    "keep JSON out of %s",
    async (path) => {
        const messages = await lintSourceAsync(
            path,
            `
        export function GET() {
            if (a) return Response.json({email});
            return { email };
        }
    `,
        );
        expect(
            messages.map(({ line, messageId }) => [line, messageId]),
        ).toEqual([
            [3, "data"],
            [4, "data"],
        ]);
    },
);

test.each([
    "export const GET = () => ({ count: 1 });",
    "export const GET = (() => ({ count: 1 } as const)) satisfies () => object;",
    "export const GET = () => { return [1]; };",
    "export const GET = function render() { return { count: 1 }; };",
])("reject page data from %s", async (handler) => {
    const messages = await lintSourceAsync("src/routes/count.tsx", handler);
    expect(messages).toMatchObject([
        { ruleId: "starter/route-responses", messageId: "data" },
    ]);
});

test("allow page markup from an arrow and data from its helper", async () => {
    const messages = await lintSourceAsync(
        "src/routes/count.tsx",
        `
        const props = () => ({ count: 1 });
        export const GET = () => <Count {...props()} />;
    `,
    );
    expect(messages).toEqual([]);
});

test("allow data, plain text, files and redirects from APIs", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/account.tsx",
        `
        export function GET() {
            const emailBody = <Welcome />;
            if (preview) return Response.json({ preview: <Preview /> });
            if(a) return { html: "<p>example</p>" };
            if(b) return Response.json({email});
            if(c) return "hello world";
            if(d) return new Response(file);
            return new Response(null, {status:303,headers:{location:"/sign-in"}});
        }
    `,
    );
    expect(messages).toEqual([]);
});

test("allow a fragment with a component, a helper and HTMX navigation", async () => {
    const messages = await lintSourceAsync(
        "src/routes/fragments/profile.tsx",
        `
        import { Card } from "../../frontend/components/Card";
        import type { Props } from "../../frontend/layouts/BaseLayout";
        import { type Profile } from "../../frontend/layouts/BaseLayout";
        function props() { return { name: "Sample" }; }
        export function GET() {
            if (a) return new Response(null,{status:204,headers:{"HX-Redirect":"/account"}});
            return <Card {...props()} />;
        }
    `,
    );
    expect(messages).toEqual([]);
});
