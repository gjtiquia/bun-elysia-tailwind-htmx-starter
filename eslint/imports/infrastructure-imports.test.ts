import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each(["src/storage/index.ts", "src/db/index.ts", "src/db/index.cts"])(
    "keep feature policy out of %s",
    async (path) => {
        const messages = await lintSourceAsync(
            path,
            `
            import "../features/a/model";
            import "../lib/try-catch";
        `,
        );
        expect(messages).toMatchObject([
            { line: 2, ruleId: "no-restricted-imports" },
        ]);
    },
);
