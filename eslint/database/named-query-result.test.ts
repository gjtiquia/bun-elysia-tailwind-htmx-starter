import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("name service query results without forcing synchronous builders to execute", async () => {
    const messages = await lintSourceAsync(
        "src/features/books/service.ts",
        `
        import type { LibSQLDatabase } from "drizzle-orm/libsql";
        import { int, sqliteTable } from "drizzle-orm/sqlite-core";
        declare const db: LibSQLDatabase;
        const books = sqliteTable("books", { id: int().primaryKey() });
        async function listAsync() { return await db.select().from(books); }
        async function getAsync() { return db.select().from(books); }
        function buildQuery() { return db.select().from(books); }
    `,
    );
    expect(messages.map((message) => message.line)).toEqual([6, 7]);
    for (const message of messages)
        expect(message.ruleId).toBe("starter/named-query-result");
});
