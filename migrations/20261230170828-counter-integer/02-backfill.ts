import { and, eq, isNull } from "drizzle-orm";
import { openMigrationDatabaseAsync } from "../open-database";
import { counterTable } from "./01-schema";
import { checkCounterTableAsync } from "./check-counter-table";

const db = await openMigrationDatabaseAsync("bigint");
try {
    const rowCount = await db.transaction(async (tx) => {
        await checkCounterTableAsync((sql) => tx.run(sql), counterTable);
        const rows = await tx
            .select()
            .from(counterTable)
            .where(isNull(counterTable.countInteger))
            .orderBy(counterTable.id)
            .limit(500);

        for (const row of rows) {
            // SQLite casts 'oops' to zero. Accept only canonical, non-negative JS integers.
            const count = Number(row.count);
            if (
                !Number.isSafeInteger(count) ||
                count < 0 ||
                String(count) !== row.count
            ) {
                throw new Error(`Invalid text count at id ${row.id}`);
            }

            // libSQL can return only the prefix before a NUL. Check the original in SQLite too.
            const updated = await tx
                .update(counterTable)
                .set({ countInteger: BigInt(count) })
                .where(
                    and(
                        eq(counterTable.id, row.id),
                        eq(counterTable.count, row.count),
                    ),
                );
            if (updated.rowsAffected !== 1) {
                throw new Error(`Invalid text count at id ${row.id}`);
            }
        }
        return rows.length;
    });
    console.log(`Backfilled ${rowCount} rows. Repeat until zero.`);
} finally {
    db.$client.close();
}
