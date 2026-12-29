import { dirname, resolve } from "node:path";
import { requiredEnv } from "../../src/lib/env";
import { logger } from "../../src/lib/logger";
import { tryCatchAsync } from "../../src/lib/try-catch";
import { createBackupStorage } from "../../storage.config";
import { isBackupFilename, verifySnapshot } from "../db-backup/snapshot";
import { createTemporarySnapshot } from "../db-backup/temporary-snapshot";
import { restoreDatabaseAsync } from "./restore-database";

process.umask(0o077);
const [filename, flag, output, ...extra] = process.argv.slice(2);
if (
    !filename ||
    !isBackupFilename(filename) ||
    extra.length ||
    (flag !== undefined && (flag !== "--output" || !output?.trim()))
) {
    logger.error(
        "Usage: bun run db:restore <backup filename> [--output <new file>]",
    );
    process.exit(1);
}

const targetPath = resolve(output ?? requiredEnv("DB_FILE_NAME"));
const storage = createBackupStorage();
const error = await restoreAsync();
if (error) {
    logger.error("Database restore failed", error);
    process.exit(1);
}

logger.log("Database restored:", targetPath);

async function restoreAsync(): Promise<Error | null> {
    const { data: source, error } = storage.file(filename);
    if (error) return error;

    const { data, error: tempError } = createTemporarySnapshot(
        dirname(targetPath),
    );
    if (tempError) return tempError;
    using snapshot = data;

    const { error: downloadError } = await tryCatchAsync(() =>
        Bun.write(snapshot.path, source),
    );
    if (downloadError) return downloadError;

    const validationError = verifySnapshot(snapshot.path);
    if (validationError) return validationError;

    if (!output) {
        logger.warn(
            "Stop the application and close all database clients before restoring.",
        );
        logger.warn(
            `Restore ${filename} to ${targetPath}? This replaces the database.`,
        );
        if (prompt('Type "restore" to continue:') !== "restore") {
            return new Error("Restore cancelled");
        }
    }

    const restoreError = await restoreDatabaseAsync(snapshot.path, targetPath, {
        canReplaceExisting: !output,
    });
    return restoreError;
}
