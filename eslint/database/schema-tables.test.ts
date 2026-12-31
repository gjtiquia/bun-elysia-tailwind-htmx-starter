import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

const tableDefinition = `
    import { int, sqliteTable } from "drizzle-orm/sqlite-core";
    export const booksTable = sqliteTable("books", { id: int().primaryKey() });
`;

test.each(["src/features/books/model.ts", "src/db/books.ts"])(
    "keep SQLite table builders out of %s",
    async (path) => {
        const messages = await lintSourceAsync(
            path,
            `
        import { sqliteTable } from "drizzle-orm/sqlite-core";
        import { sqliteTable as declareTable } from "drizzle-orm/sqlite-core";
        import * as sqlite from "drizzle-orm/sqlite-core";
        import { sqliteTableCreator } from "drizzle-orm/sqlite-core/table";
        import { snakeCase as naming } from "drizzle-orm/sqlite-core/casing";
        export { sqliteTable as makeTable } from "drizzle-orm/sqlite-core";
    `,
        );
        expect(messages.map((message) => message.line)).toEqual([
            2, 3, 4, 5, 6, 7,
        ]);
        for (const message of messages) {
            expect(message.ruleId).toBe(
                "@typescript-eslint/no-restricted-imports",
            );
            expect(message.message).toContain(
                "Declare application SQLite tables in src/db/schema.ts",
            );
        }
    },
);

test("allow querying existing tables and importing Drizzle types", async () => {
    const messages = await lintSourceAsync(
        "src/features/books/model.ts",
        `
        import { booksTable } from "../../db/schema";
        import type { sqliteTable } from "drizzle-orm/sqlite-core";
        import type * as SQLite from "drizzle-orm/sqlite-core";
        import { getTableConfig, type SQLiteTable, type sqliteTableCreator } from "drizzle-orm/sqlite-core";
        export type { sqliteTableCreator } from "drizzle-orm/sqlite-core";
        getTableConfig(booksTable);
    `,
    );
    expect(messages).toEqual([]);
});

test.each([
    "src/db/schema.ts",
    "src/db/connection.test.ts",
    "src/db/tests/drizzle.test.ts",
    "src/features/books/tests/setup.ts",
    "tests/support/book-table.ts",
])("allow table definitions in %s", async (path) => {
    expect(await lintSourceAsync(path, tableDefinition)).toEqual([]);
});
