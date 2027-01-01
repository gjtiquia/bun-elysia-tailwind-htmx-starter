import type { IntMode } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { tryCatchAsync, tryCatchSync, type Result } from "../lib/try-catch";

export type DatabaseService = ReturnType<typeof drizzle>;

interface OpenDatabaseOptions {
    create?: boolean;
    intMode?: IntMode;
    journalMode?: "wal" | "preserve";
}

export async function openDatabaseAsync(
    filename: string,
    {
        create = true,
        intMode = "number",
        journalMode = "wal",
    }: OpenDatabaseOptions = {},
): Promise<Result<DatabaseService>> {
    const { data: db, error } = tryCatchSync(() => {
        const url = createDatabaseUrl(filename, create);
        return drizzle({ connection: { url, intMode } });
    });
    if (error) return { data: null, error };

    const { error: setupError } = await tryCatchAsync(async () => {
        if (journalMode === "wal") {
            await db.$client.execute("PRAGMA journal_mode = WAL");
        }
        await db.$client.execute("PRAGMA foreign_keys = ON");
    });
    if (setupError) {
        db.$client.close();
        return { data: null, error: setupError };
    }

    return { data: db, error: null };
}

function createDatabaseUrl(filename: string, create: boolean) {
    // SQLite stops reading a URI at an encoded NUL and can open a different file.
    if (filename.includes("\0")) throw new Error("Invalid database filename");
    if (create) return pathToFileURL(filename).href;

    // Resolve symlinks before URL conversion collapses paths like link/../file.
    const url = pathToFileURL(realpathSync.native(filename));

    // @libsql/client 0.18 rejects mode on its own URL. Pass SQLite's file URI
    // as the encoded path so SQLite itself opens read/write without CREATE.
    url.searchParams.set("mode", "rw");
    return `file:${encodeURIComponent(url.href)}`;
}
