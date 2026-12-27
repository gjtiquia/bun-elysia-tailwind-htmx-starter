import type { BunFile, S3File } from "bun";
import { tryCatchAsync } from "../lib/try-catch";

export { createLocalStorage } from "./local";
export { createS3Storage } from "./s3";

export type Storage = {
    file(key: string): BunFile | S3File;
};

export async function deleteIfExistsAsync(
    file: BunFile | S3File,
): Promise<Error | null> {
    const { error } = await tryCatchAsync(() => file.delete());
    if (!error) return null;

    // S3 already accepts missing keys. Local files throw ENOENT.
    if ("code" in error && error.code === "ENOENT") return null;

    return error;
}
