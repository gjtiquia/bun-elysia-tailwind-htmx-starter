import { openMigrationDatabaseAsync } from "../open-database";
import { counterTable } from "./00-schema";
import expandSql from "./01-expand.sql" with { type: "text" };
import { checkCounterTableAsync } from "./check-counter-table";

const db = await openMigrationDatabaseAsync("bigint");
try {
    await db.transaction(async (tx) => {
        await checkCounterTableAsync((sql) => tx.run(sql), counterTable);
        await tx.run(expandSql);
    });
    console.log("Expanded. Keep writers stopped. Run backfill next.");
} finally {
    db.$client.close();
}
