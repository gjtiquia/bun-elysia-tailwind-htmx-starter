import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("report dropped Results, not stored values or unrelated data/error objects", async () => {
    const messages = await lintSourceAsync(
        "src/example.ts",
        `
        import type { Result } from "./lib/try-catch";
        declare function read(): Result<number>;
        declare function saveAsync(): Promise<Result<number>>;
        read();
        await saveAsync();
        void read();

        let cached: Result<number>;
        cached = read();
        function unrelated() { return { data: 1, error: null }; }
        unrelated();
    `,
        ["src/lib/try-catch/index.ts"],
    );
    expect(messages.map((message) => message.line)).toEqual([5, 6, 7]);
    for (const message of messages)
        expect(message.ruleId).toBe("starter/no-discarded-result");
});
