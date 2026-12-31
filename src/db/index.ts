import type { Result } from "../lib/try-catch";
import { openDatabaseAsync, type Database } from "./connection";
import { validateDatabaseAsync } from "./validate-database";

export async function createDatabaseAsync(dbFilename: string): Promise<Result<Database>> {
    const validationError = await validateDatabaseAsync(dbFilename);
    if (validationError) return { data: null, error: validationError };

    const { data: db, error } = await openDatabaseAsync(dbFilename, { create: false });
    if (error) return { data: null, error };

    return { data: db, error: null };
}

export { openDatabaseAsync, type Database };
export * from "./schema";
