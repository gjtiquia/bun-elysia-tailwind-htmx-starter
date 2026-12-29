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
    snapshotPath: string,
    targetPath: string,
    options: { canReplaceExisting: boolean },
): Promise<Error | null> {
    if (!existsSync(targetPath)) {
        const hasSidecar = ["-wal", "-shm", "-journal"].some((suffix) =>
            existsSync(targetPath + suffix),
        );
        if (hasSidecar)
            return new Error(
                `Found SQLite sidecars without a database at ${targetPath}`,
            );

        const { error } = tryCatchSync(() =>
            linkSync(snapshotPath, targetPath),
        );
        return error;
    }

    if (!options.canReplaceExisting)
        return new Error(`Output already exists: ${targetPath}`);
    if (!lstatSync(targetPath).isFile())
        return new Error(`Expected a regular file: ${targetPath}`);

    // Recovery must also work with read-only S3 credentials. Keep this copy locally.
    const previousPath = join("data", "before-restore", createBackupFilename());
    const { data, error: tempError } = createTemporarySnapshot(
        dirname(previousPath),
    );
    if (tempError) return tempError;
    using copy = data;
    const preserveError = await createSnapshotAsync(targetPath, copy.path, {
        requireExclusive: true,
    });
    if (preserveError) return preserveError;
    const { error: saveError } = tryCatchSync(() =>
        linkSync(copy.path, previousPath),
    );
    if (saveError) return saveError;
    logger.log("Previous database saved locally:", previousPath);

    // Let SQLite replace the contents transactionally, including any WAL state.
    const { error } = await tryCatchAsync(async () => {
        using source = new DatabaseSync(snapshotPath, { readOnly: true });
        await backup(source, targetPath);
    });
    return error;
}
