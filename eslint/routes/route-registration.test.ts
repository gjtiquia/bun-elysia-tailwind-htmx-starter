import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("route paths belong to the matching handler file and HTTP method", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/_router.ts",
        `
        import { Elysia } from "elysia";
        import * as account from "./account";
        import * as page from "../account";
        export default function router() {
            return new Elysia({prefix:"/api"})
                .get("/account", () => page.GET())
                .post("/account", () => account.GET())
                .get("/reports", () => account.GET())
                .get("/account", () => account.GET())
                .post("/account", account.GET)
                .get("/other", async () => { return await account.GET(); });
        }
    `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [7, "location"],
        [8, "method"],
        [9, "location"],
        [11, "method"],
        [12, "location"],
    ]);
});

test("the page router must not claim API or fragment paths", async () => {
    const messages = await lintSourceAsync(
        "src/routes/_router.ts",
        `
        import { Elysia } from "elysia";
        new Elysia()
            .get("/api/account", () => ({}))
            .post("/fragments/user", () => "hello")
            .get("/apiary", () => "ok");
    `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [4, "surface"],
        [5, "surface"],
    ]);
});

test.each([
    ["src/routes/_router.ts", ""],
    ["src/routes/sign-in/_router.ts", "/sign-in"],
])("only register GET in %s", async (path, prefix) => {
    const messages = await lintSourceAsync(
        path,
        `
        import { Elysia } from "elysia";
        import * as account from "./[id]";
        import * as page from "./index";
        const app = new Elysia({ prefix: "${prefix}" });
        app.get("/", page.GET)
            .get("/:id", ({ params }) => account.GET(params.id))
            .post("/", () => "submit")
            .head("/:id", () => "head")
            .route("patch", "/:id", () => "patch")
            .all("/any", () => "any")
            .route("GET", "/alternate", () => "ok");
        const client = { post(path: string, body: string) {} };
        client.post("/submit", "body");
        client.post("/api/account", "body");
        `,
    );
    expect(messages.map(({ line, messageId }) => [line, messageId])).toEqual([
        [8, "pageMethod"],
        [9, "pageMethod"],
        [10, "pageMethod"],
        [11, "pageMethod"],
    ]);
});

test.each(["api", "fragments"])(
    "allow actions in the %s router",
    async (tree) => {
        const messages = await lintSourceAsync(
            `src/routes/${tree}/_router.ts`,
            `
        import { Elysia } from "elysia";
        import * as increment from "./increment";
        new Elysia({ prefix: "/${tree}" }).post("/increment", increment.POST);
        `,
        );
        expect(messages).toEqual([]);
    },
);

test("allow index routes, resource subpaths and unrelated method calls", async () => {
    const messages = await lintSourceAsync(
        "src/routes/api/images/_router.ts",
        `
        import { Elysia } from "elysia";
        import * as list from "./index";
        import * as image from "./[id]";
        new Elysia({prefix:"/images"})
            .get("/", () => list.GET())
            .get("/:id", () => image.GET())
            .get("/:id/download", () => image.GET());
        const cache = new Map();
        cache.get("/api/example");
    `,
    );
    expect(messages).toEqual([]);
});
