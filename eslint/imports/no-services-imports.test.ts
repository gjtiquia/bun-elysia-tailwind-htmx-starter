import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each([
    "src/features/books/service.ts",
    "src/features/books/tests/permissions.test.ts",
    "src/frontend/components/Book.tsx",
    "src/frontend/scripts/index.mts",
    "src/db/index.cts",
])("keep the application Services type out of %s", async (file) => {
    const root = "../".repeat(file.split("/").length - 2);
    const messages = await lintSourceAsync(
        file,
        `
        import type { Services } from "${root}router";
        import { type Services as Dependencies } from "${root}./router.js";
        type Inputs = import("${root}router").Services;
        import type * as app from "${root}router";
        type AppServices = app.Services;
        export type { Services as All } from "${root}router";
        export * from "${root}router";
        interface Extended extends app.Services {}
        class Consumer implements app.Services {}
        interface Direct extends Services {}
        `,
        ["src/router.ts"],
    );
    expect(messages.map(({ line }) => line)).toEqual([2, 3, 4, 6, 7, 8, 9, 10]);
    for (const message of messages) {
        expect(message.ruleId).toBe("starter/no-services-imports");
        expect(message.message).toContain("Pass only");
    }
});

test("allow unrelated types with the same name and individual dependencies", async () => {
    const messages = await lintSourceAsync(
        "src/features/books/service.ts",
        `
        import type { Services as Other } from "some-package/router";
        import type { DatabaseService } from "../../db";
        interface Services { db: DatabaseService }
        export type { Services };
        `,
        ["src/router.ts"],
    );
    expect(messages).toEqual([]);
});

test.each([
    "src/index.ts",
    "src/routes/_router.ts",
    "src/routes/api/books.ts",
    "tests/support/test-app.ts",
])("application wiring can use Services in %s", async (file) => {
    const root = "../".repeat(file.split("/").length - 1);
    const messages = await lintSourceAsync(
        file,
        `
        import type { Services } from "${root}src/router";
        export function GET(services: Services) {}
        `,
        ["src/router.ts"],
    );
    expect(messages).toEqual([]);
});
