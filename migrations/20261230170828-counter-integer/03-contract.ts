import { openMigrationDatabaseAsync } from "../open-database";
import { counterTable } from "./01-schema";
import checkSql from "./03-check.sql" with { type: "text" };
import contractSql from "./03-contract.sql" with { type: "text" };
import { checkCounterTableAsync } from "./check-counter-table";

const db = await openMigrationDatabaseAsync("bigint");
try {
    // Drizzle's tx.run() executes only the first statement of this SQL file.
    const tx = await db.$client.transaction("write");
    try {
        await checkCounterTableAsync((sql) => tx.execute(sql), counterTable);
        const { rows } = await tx.execute(checkSql);
        if (rows.length) throw new Error(String(rows[0].reason));

        await tx.executeMultiple(contractSql);
        await tx.commit();
    } finally {
        tx.close(); // Rolls back if we didn't commit.
    }
    console.log("Contracted. Verify schema and data before restarting.");
} finally {
    db.$client.close();
}
