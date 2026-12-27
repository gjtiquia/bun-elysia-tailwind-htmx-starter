import type { Database } from "./index";

export async function runBackfillsAsync(
    _database: Database,
): Promise<Error | null> {
    // data backfills here if necessary
    return null;
}
