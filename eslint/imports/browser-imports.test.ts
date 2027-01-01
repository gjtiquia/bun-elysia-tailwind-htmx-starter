import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each(["index.ts", "index.mts"])(
    "browser scripts allow type imports but not server code in %s",
    async (name) => {
        const messages = await lintSourceAsync(
            `src/frontend/scripts/${name}`,
            `
        import type { DatabaseService } from "../../db";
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

test("check literal runtime loads without blocking browser helpers or type queries", async () => {
    const messages = await lintSourceAsync(
        "src/frontend/scripts/index.ts",
        `
        const loadServiceAsync = () => import("../../features/counter/service.js");
        const db = require("../../db");
        const loadSchemaAsync = () => import("../../db/schema");
        const loadAuthAsync = () => import("better-auth");
        const loadFsAsync = () => import("node:fs");
        const loadClientAsync = () => import("better-auth/client");
        type Db = typeof import("../../db");
        require("browser-sdk/service.js");
        `,
    );
    expect(messages.map(({ line }) => line)).toEqual([2, 3, 4, 5, 6]);
});

test("the email sender is server-only, but its type is portable", async () => {
    const messages = await lintSourceAsync(
        "src/features/books/scripts/index.ts",
        `
        import type { EmailService } from "../../../lib/resend-email";
        import { createEmailService } from "../../../lib/resend-email";
        const loadAsync = () => import("../../../lib/resend-email/index.js");
        require("../../../lib/resend-email");
        `,
    );
    expect(messages.map(({ line }) => line)).toEqual([3, 4, 5]);
});

test("browser import boundaries match server modules with explicit extensions", async () => {
    const extensions = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"];
    const serverModules = [
        "../../features/counter/service",
        "../../db",
        "../../lib/bun-storage",
        "../../../auth.config",
        "../../../email.config",
        "../../../storage.config",
    ];
    const blocked = serverModules.flatMap((path) =>
        extensions.map((extension) => `import "${path}.${extension}";`),
    );
    const allowed = [
        'import type { Count } from "../../features/counter/service.js";',
        'import "../../features/counter/service-client.js";',
        'import "../../features/counter/db-browser.js";',
        'import "../../../storage.config.client.js";',
        'import "better-auth/client";',
        'import "browser-sdk/service.js";',
        'import "idb/db.js";',
    ];
    const messages = await lintSourceAsync(
        "src/frontend/scripts/counter.ts",
        [...blocked, ...allowed].join("\n"),
    );
    expect(messages.map(({ line, ruleId }) => [line, ruleId])).toEqual(
        blocked.map((_, i) => [
            i + 1,
            "@typescript-eslint/no-restricted-imports",
        ]),
    );
});
