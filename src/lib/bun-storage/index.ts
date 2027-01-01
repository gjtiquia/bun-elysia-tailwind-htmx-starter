import type { BunFile, S3File } from "bun";
import { tryCatchAsync, type Result } from "../try-catch";

export type { Result } from "../try-catch";

export { createLocalStorageService } from "./local";
export { createS3StorageService } from "./s3";

export type StorageFile = BunFile | S3File;

export type StorageService = {
    file(key: string): Result<StorageFile>;
};

export async function deleteIfExistsAsync(
    file: StorageFile,
): Promise<Error | null> {
    const { error } = await tryCatchAsync(() => file.delete());
    if (!error) return null;

    // S3 already accepts missing keys. Local files throw ENOENT.
    if ("code" in error && error.code === "ENOENT") return null;

    return error;
}
