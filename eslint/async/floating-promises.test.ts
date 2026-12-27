import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("even void can discard an unexecuted Drizzle operation", async () => {
    const messages = await lintSourceAsync(
        "src/example.ts",
        `
        import type { LibSQLDatabase } from "drizzle-orm/libsql";
        import { int, sqliteTable } from "drizzle-orm/sqlite-core";
        declare const db: LibSQLDatabase;
        const rows = sqliteTable("rows", { id: int().primaryKey() });
        db.select().from(rows);
        void db.select().from(rows);
        Promise.resolve(1);
        void Promise.resolve(1);
        await db.select().from(rows);
    `,
    );
    expect(messages.map((message) => message.line)).toEqual([6, 7, 8, 9]);
    for (const message of messages)
        expect(message.ruleId).toBe("@typescript-eslint/no-floating-promises");
});
