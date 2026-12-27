import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each(["index.ts", "index.test.ts", "tests/example.ts"])(
    "portable packages and their tests cannot import project code in %s",
    async (file) => {
        const root = file.startsWith("tests/") ? "../../../.." : "../../..";
        const messages = await lintSourceAsync(
            `src/lib/example/${file}`,
            `
            import { requiredEnv } from "${root}/src/lib/env";
            import "node:path";
            import "bun";
            import "./internal";
            import somePackage from "external-package";
            import type { Database } from "${root}/src/db";
            export * from "${root}/src/features/counter/service";
            export { default as router } from "${root}/src/router";
            import "${root}/src/routes";
            type App = typeof import("${root}/src/index");
            const config = import("${root}/storage.config");
            require("${root}/scripts/new-command");
            `,
            ["src/lib/env/index.ts", "storage.config.ts"],
        );
        expect(messages.map(({ line }) => line)).toEqual([
            7, 8, 9, 10, 11, 12, 13,
        ]);
        for (const message of messages)
            expect(message.ruleId).toBe("starter/no-app-imports");
    },
);

test("package tests can use bun:test but not application test helpers", async () => {
    const messages = await lintSourceAsync(
        "src/lib/logger/index.test.ts",
        `
        import { test } from "bun:test";
        import { createTestDirectory } from "../../../tests/support/test-directory";
        `,
        ["tests/support/test-directory.ts"],
    );
    expect(messages).toMatchObject([
        { line: 3, ruleId: "starter/no-app-imports" },
    ]);
});
