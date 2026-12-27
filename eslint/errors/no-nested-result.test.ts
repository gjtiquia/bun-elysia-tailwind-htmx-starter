import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("recognize existing Results through sync and async aliases", async () => {
    const messages = await lintSourceAsync(
        "src/example.ts",
        `
        import { tryCatchAsync as attempt, tryCatchSync, type Result } from "./lib/try-catch";
        declare function saveAsync(): Promise<Result<number>>;
        declare function read(): Result<string>;
        const nested = await attempt(() => saveAsync());
        const twice = tryCatchSync(() => read());
        function doubleWrap() { return tryCatchSync(() => read()); }

        const { data, error } = await saveAsync();
        const response = await attempt(() => fetch("/"));
    `,
        ["src/lib/try-catch/index.ts"],
    );
    expect(messages.map((message) => message.line)).toEqual([5, 6, 7]);
    for (const message of messages)
        expect(message.ruleId).toBe("starter/no-nested-result");
});
