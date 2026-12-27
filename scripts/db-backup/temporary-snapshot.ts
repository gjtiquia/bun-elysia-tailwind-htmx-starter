import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { logger } from "../../src/lib/logger";
import { tryCatchSync, type Result } from "../../src/lib/try-catch";

// Stage beside a local destination so a single hard link can publish the
// verified file without overwriting an existing one or exposing partial bytes.
export function createTemporarySnapshot(
    parent: string,
): Result<Disposable & { path: string }> {
    const { data: directory, error } = tryCatchSync(() => {
        mkdirSync(parent, { recursive: true });
        return mkdtempSync(join(parent, ".snapshot-"));
    });
    if (error) return { data: null, error };

    const snapshot = {
        path: join(directory, "snapshot.sqlite"),
        [Symbol.dispose]() {
            const { error } = tryCatchSync(() =>
                rmSync(directory, { recursive: true }),
            );
            if (error)
                logger.error("Failed to remove temporary snapshot", error);
        },
    };
    return { data: snapshot, error: null };
}
