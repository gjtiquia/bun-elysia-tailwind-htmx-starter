import { pathToFileURL } from "node:url";
import { push } from "drizzle-kit/cli";
import { drizzle } from "drizzle-orm/libsql";
import { tryCatchAsync, tryCatchSync, type Result } from "../lib/try-catch";
import { runBackfillsAsync } from "./backfill";

export type Database = ReturnType<typeof drizzle>;

export async function createDatabaseAsync(dbFilename: string): Promise<Result<Database>> {
    const validationError = await validateDatabaseAsync(dbFilename);
    if (validationError) return { data: null, error: validationError };

    const { data: db, error } = await openDatabaseAsync(dbFilename);
    if (error) return { data: null, error };

    const backfillError = await runBackfillsAsync(db);
    if (backfillError) {
        db.$client.close();
        return { data: null, error: backfillError };
    }

    return { data: db, error: null };
}

async function validateDatabaseAsync(dbFilename: string): Promise<Error | null> {
    const { data: dbExists, error: fileError } = await tryCatchAsync(() => Bun.file(dbFilename).exists());
    if (fileError) return fileError;
    if (!dbExists) {
        return new Error(`${dbFilename} does not exist! \nhint: bun run db:push`);
    }

    // Keep Drizzle's human-readable output so startup failures show the same diagnostics as bun run db:validate.
    const { data, error } = await tryCatchAsync(() =>
        Bun.$`bun run db:validate`
            .env({
                ...process.env,
                DB_FILE_NAME: dbFilename,
                // An empty string disables dotenv override; "false" is truthy.
                DOTENV_CONFIG_OVERRIDE: "",
            })
            .nothrow().quiet(),
    );
    if (error) return error;

    const { stdout, stderr, exitCode } = data;
    if (exitCode !== 0) {
        return new Error(`db:validate non-zero exit code ${exitCode}! \nhint: bun run db:push \nstdout: \n${stdout} \nstderr: \n${stderr}`);
    }
    if (!stdout.includes("No changes detected")) {
        return new Error("db schema is out of sync! \nhint: bun run db:push");
    }

    return null;
}

export async function openDatabaseAsync(filename: string): Promise<Result<Database>> {
    const { data: db, error } = tryCatchSync(() => drizzle(pathToFileURL(filename).href));
    if (error) return { data: null, error };

    const { error: setupError } = await tryCatchAsync(async () => {
        await db.$client.execute("PRAGMA journal_mode = WAL");
        await db.$client.execute("PRAGMA foreign_keys = ON");
    });
    if (setupError) {
        db.$client.close();
        return { data: null, error: setupError };
    }

    return { data: db, error: null };
}

export * from "./schema";
