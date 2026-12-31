import type { ResultSet } from "@libsql/client";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import { isDeepStrictEqual } from "node:util";

// Counter has no indexes, triggers or extra constraints. Even a backfill can
// delete rows if someone added a UNIQUE constraint with ON CONFLICT REPLACE.
export async function checkCounterTableAsync(
    executeAsync: (sql: string) => Promise<ResultSet>,
    snapshot: SQLiteTable,
) {
    const { rows: objects } = await executeAsync(
        "SELECT type, sql FROM sqlite_schema WHERE tbl_name = 'counter' COLLATE NOCASE",
    );
    const [table] = objects;
    const extraRules =
        /\b(AUTOINCREMENT|CHECK|COLLATE|CONFLICT|REFERENCES|STRICT|VIRTUAL|WITHOUT)\b/i;
    if (
        objects.length !== 1 ||
        table.type !== "table" ||
        extraRules.test(String(table.sql))
    ) {
        throw new Error(
            "Unexpected counter schema. Review constraints, indexes and triggers.",
        );
    }

    const { rows: actual } = await executeAsync("PRAGMA table_xinfo(counter)");
    const expected = getTableConfig(snapshot).columns.map((column, index) => ({
        cid: BigInt(index),
        name: column.name,
        type: column.getSQLType().toUpperCase(),
        pk: BigInt(column.primary),
        // SQLite reports notnull = 0 for the implicit INTEGER PRIMARY KEY.
        notnull: BigInt(column.notNull && !column.primary),
        dflt_value: null,
        hidden: 0n,
    }));
    if (!isDeepStrictEqual(actual, expected)) {
        throw new Error("Unexpected counter schema. Check the step.");
    }
}
