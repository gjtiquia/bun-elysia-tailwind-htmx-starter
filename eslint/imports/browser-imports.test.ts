import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each(["index.ts", "index.mts"])(
    "browser scripts allow type imports but not server code in %s",
    async (name) => {
        const messages = await lintSourceAsync(
            `src/pages/scripts/${name}`,
            `
        import type { Database } from "../../db";
        import "../../db/schema";
        import "../../lib/bun-storage";
        import "../../../storage.config";
        import "drizzle-orm";
        import "node:fs";
        import "../../features/b/service";
        import "bun:sqlite";
        import "../../../auth.config";
        import "../../../email.config.ts";
        import "resend";
        import "better-auth";
        import "better-auth/adapters/drizzle";
        import "better-auth/client";
    `,
        );
        expect(messages.map((message) => message.line)).toEqual([
            3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
        ]);
        for (const message of messages)
            expect(message.ruleId).toBe(
                "@typescript-eslint/no-restricted-imports",
            );
    },
);
