import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each([
    "src/routes/api/count-export.ts",
    "src/features/books/scripts/index.mts",
    "src/db/index.ts",
    "scripts/export/index.ts",
    "src/lib/bun-storage/index.cts",
])("keep test dependencies out of %s", async (path) => {
    const messages = await lintSourceAsync(
        path,
        `
        import { countCsv } from "../../../tests/support/count-export";
        import "./tests/setup";
        export * from "./books.test";
        import type { Fixture } from "./books.test.tsx";
        import { expect } from "bun:test";
        import "../../tests/http/books.test";
        import "./books.test.helpers";

        import "./contest";
        import "./test-data";
        import "package/tests/client";
        export function GET() {}
    `,
    );
    expect(messages.map((message) => message.line)).toEqual([
        2, 3, 4, 5, 6, 7, 8,
    ]);
    for (const message of messages) {
        expect(message.ruleId).toBe("no-restricted-imports");
    }
});

test.each([
    "src/db/connection.test.ts",
    "src/features/books/tests/setup.ts",
    "scripts/export/tests/s3.test.ts",
])("allow test helpers in %s", async (path) => {
    const messages = await lintSourceAsync(
        path,
        `
            import { expect } from "bun:test";
            import "../../tests/support/test-directory";
        `,
    );
    expect(messages).toEqual([]);
});
