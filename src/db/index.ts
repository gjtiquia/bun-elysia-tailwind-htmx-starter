import { pathToFileURL } from "node:url";
import { push } from "drizzle-kit/cli";
import { drizzle } from "drizzle-orm/libsql";
import { runBackfillsAsync } from "./backfill";

export type Database = Awaited<ReturnType<typeof createDatabaseAsync>>;

export async function createDatabaseAsync(dbFilename: string) {
    const dbExists = await Bun.file(dbFilename).exists();
    if (!dbExists) {
        throw new Error(`${dbFilename} does not exist! \nhint: bun run db:push`);
    }

    // Keep Drizzle's human-readable output so startup failures show the same diagnostics as bun run db:validate.
    const { stdout, stderr, exitCode } = await Bun.$`bun run db:validate`
        .env({ ...process.env, DB_FILE_NAME: dbFilename })
        .nothrow().quiet();
    if (exitCode !== 0) {
        throw new Error(`db:validate non-zero exit code ${exitCode}! \nhint: bun run db:push \nstdout: \n${stdout} \nstderr: \n${stderr}`);
    }
    if (!stdout.includes("No changes detected")) {
        throw new Error("db schema is out of sync! \nhint: bun run db:push");
    }

    const db = await openDatabaseAsync(dbFilename);
    await runBackfillsAsync(db);
    return db;
}

export async function openDatabaseAsync(filename: string) {
    const db = drizzle(pathToFileURL(filename).href);
    await db.$client.execute("PRAGMA journal_mode = WAL");
    await db.$client.execute("PRAGMA foreign_keys = ON");
    return db;
}

export * from "./schema";
