import "dotenv/config";
import { createLocalStorage, createS3Storage } from "./src/lib/bun-storage";
import { requiredEnv } from "./src/lib/env";

export function createAppStorage() {
    const provider = process.env.APP_STORAGE ?? "local";
    if (provider === "local") return createLocalStorage("data/files");
    if (provider === "s3") return createS3Storage(readS3Options("files"));

    throw new Error("APP_STORAGE must be local or s3");
}

export function createBackupStorage() {
    const provider = process.env.BACKUP_STORAGE ?? "local";
    if (provider === "local") return createLocalStorage("data/backups");
    if (provider === "s3") return createS3Storage(readS3Options("backups"));

    throw new Error("BACKUP_STORAGE must be local or s3");
}

// The server and backup commands can run with different credentials.
function readS3Options(directory: string) {
    return {
        endpoint: requiredEnv("S3_ENDPOINT"),
        region: requiredEnv("S3_REGION"),
        bucket: requiredEnv("S3_BUCKET"),
        prefix: `${requiredEnv("S3_PREFIX")}/${directory}`,
        accessKeyId: requiredEnv("S3_ACCESS_KEY_ID"),
        secretAccessKey: requiredEnv("S3_SECRET_ACCESS_KEY"),
    };
}
