import { existsSync, linkSync, lstatSync } from "node:fs";
import { dirname, join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { logger } from "../../src/lib/logger";
import { tryCatchAsync, tryCatchSync } from "../../src/lib/try-catch";
import {
    createBackupFilename,
    createSnapshotAsync,
} from "../db-backup/snapshot";
import { createTemporarySnapshot } from "../db-backup/temporary-snapshot";

export async function restoreDatabaseAsync(
    snapshot: string,
    target: string,
    options: { replace: boolean },
): Promise<Error | null> {
    if (!existsSync(target)) {
        const hasSidecar = ["-wal", "-shm", "-journal"].some((suffix) =>
            existsSync(target + suffix),
        );
        if (hasSidecar)
            return new Error(
                `Found SQLite sidecars without a database at ${target}`,
            );

        const { error } = tryCatchSync(() => linkSync(snapshot, target));
        return error;
    }

    if (!options.replace) return new Error(`Output already exists: ${target}`);
    if (!lstatSync(target).isFile())
        return new Error(`Expected a regular file: ${target}`);

    // Recovery must also work with read-only S3 credentials. Keep this copy locally.
    const previous = join("data", "before-restore", createBackupFilename());
    const { data, error: tempError } = createTemporarySnapshot(
        dirname(previous),
    );
    if (tempError) return tempError;
    using copy = data;
    const preserveError = await createSnapshotAsync(target, copy.path, {
        requireExclusive: true,
    });
    if (preserveError) return preserveError;
    const { error: saveError } = tryCatchSync(() =>
        linkSync(copy.path, previous),
    );
    if (saveError) return saveError;
    logger.log("Previous database saved locally:", previous);

    // Let SQLite replace the contents transactionally, including any WAL state.
    const { error } = await tryCatchAsync(async () => {
        using source = new DatabaseSync(snapshot, { readOnly: true });
        await backup(source, target);
    });
    return error;
}
