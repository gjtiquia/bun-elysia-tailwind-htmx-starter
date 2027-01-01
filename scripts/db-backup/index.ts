import { linkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { requiredEnv } from "../../src/lib/env";
import { logger } from "../../src/lib/logger";
import { tryCatchAsync } from "../../src/lib/try-catch";
import { createBackupStorageService } from "../../storage.config";
import { createBackupFilename, createSnapshotAsync } from "./snapshot";
import { createTemporarySnapshot } from "./temporary-snapshot";

process.umask(0o077);
const dbFilename = requiredEnv("DB_FILE_NAME");
const storage = createBackupStorageService();
const filename = createBackupFilename();

const error = await backupDatabaseAsync();
if (error) {
    logger.error("Database backup failed", error);
    process.exit(1);
}

logger.log("Backup created:", filename);

async function backupDatabaseAsync(): Promise<Error | null> {
    const { data: destination, error } = storage.file(filename);
    if (error) return error;

    const isS3File = "presign" in destination;
    const directory = isS3File ? tmpdir() : dirname(destination.name!);
    const { data, error: tempError } = createTemporarySnapshot(directory);
    if (tempError) return tempError;
    using snapshot = data;

    const snapshotError = await createSnapshotAsync(dbFilename, snapshot.path);
    if (snapshotError) return snapshotError;

    const { error: writeError } = await tryCatchAsync(async () => {
        if (isS3File) await Bun.write(destination, Bun.file(snapshot.path));
        else linkSync(snapshot.path, destination.name!);
    });
    return writeError;
}
