import { expect, onTestFinished, test } from "bun:test";
import {
    createAppStorageService,
    createBackupStorageService,
} from "../storage.config";

test("the same filename resolves to different S3 keys for the server and backup commands", () => {
    const settings = {
        APP_STORAGE: "s3",
        BACKUP_STORAGE: "s3",
        S3_PREFIX: "recipes/production",
        S3_BUCKET: "shared",
        S3_ENDPOINT: "https://storage.invalid",
        S3_REGION: "us-east-1",
        S3_ACCESS_KEY_ID: "fixture",
        S3_SECRET_ACCESS_KEY: "fixture-secret",
    };
    for (const [key, value] of Object.entries(settings)) {
        const previous = process.env[key];
        onTestFinished(() => {
            if (previous === undefined) delete process.env[key];
            else process.env[key] = previous;
        });
        process.env[key] = value;
    }

    const files = createAppStorageService();
    const backups = createBackupStorageService();
    expect(files.file("example.sqlite").data?.name).toBe(
        "recipes/production/files/example.sqlite",
    );
    expect(backups.file("example.sqlite").data?.name).toBe(
        "recipes/production/backups/example.sqlite",
    );
});
