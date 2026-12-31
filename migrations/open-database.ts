import type { IntMode } from "@libsql/client";
import { openDatabaseAsync } from "../src/db/connection";

export async function openMigrationDatabaseAsync(intMode: IntMode = "number") {
    const [filename, ...extra] = Bun.argv.slice(2);
    if (!filename || extra.length) {
        console.error(`Usage: bun ${Bun.main} <existing.sqlite>`);
        process.exit(1);
    }

    const { data: db, error } = await openDatabaseAsync(filename, {
        create: false,
        intMode,
        journalMode: "preserve",
    });
    if (error) {
        console.error("Cannot open migration database", error);
        process.exit(1);
    }
    return db;
}
