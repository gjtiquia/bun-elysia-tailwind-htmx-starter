import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("flag environment dumps, not individual settings", async () => {
    const messages = await lintSourceAsync(
        "src/index.ts",
        `
        console.log(process.env);
        console.dir(Bun.env);
        logger.log("Environment", process.env);
        logger.log("Version", process.env.VERSION);
        console.log(process.env.VERSION);
        const env = process.env;
    `,
    );
    expect(messages).toMatchObject([
        { line: 2, ruleId: "no-restricted-syntax" },
        { line: 3, ruleId: "no-restricted-syntax" },
        { line: 4, ruleId: "no-restricted-syntax" },
    ]);
});
