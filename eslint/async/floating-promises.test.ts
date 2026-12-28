import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("even void can discard an unexecuted Drizzle operation", async () => {
    const messages = await lintSourceAsync(
        "src/example.ts",
        `
        import type { LibSQLDatabase } from "drizzle-orm/libsql";
        import type { SQLiteTable } from "drizzle-orm/sqlite-core";
        declare const db: LibSQLDatabase;
        declare const rowsTable: SQLiteTable;
        db.select().from(rowsTable);
        void db.select().from(rowsTable);
        Promise.resolve(1);
        void Promise.resolve(1);
        await db.select().from(rowsTable);
    `,
    );
    expect(messages.map((message) => message.line)).toEqual([6, 7, 8, 9]);
    for (const message of messages)
        expect(message.ruleId).toBe("@typescript-eslint/no-floating-promises");
});
