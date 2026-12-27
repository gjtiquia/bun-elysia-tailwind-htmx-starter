import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("allow guaranteed cleanup without swallowing exceptions", async () => {
    const messages = await lintSourceAsync(
        "src/example.ts",
        `
        try { read(); } catch {}
        try { read(); } finally { cleanup(); }
    `,
    );
    expect(messages).toMatchObject([
        { line: 2, ruleId: "no-restricted-syntax" },
    ]);
});
