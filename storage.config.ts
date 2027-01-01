import "dotenv/config";
import {
    createLocalStorageService,
    createS3StorageService,
} from "./src/lib/bun-storage";
import { requiredEnv } from "./src/lib/env";

export function createAppStorageService() {
    const provider = process.env.APP_STORAGE ?? "local";
    if (provider === "local") return createLocalStorageService("data/files");
    if (provider === "s3")
        return createS3StorageService(readS3Options("files"));

    throw new Error("APP_STORAGE must be local or s3");
}

export function createBackupStorageService() {
    const provider = process.env.BACKUP_STORAGE ?? "local";
    if (provider === "local") return createLocalStorageService("data/backups");
    if (provider === "s3")
        return createS3StorageService(readS3Options("backups"));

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
