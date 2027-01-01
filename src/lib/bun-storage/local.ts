import type { BunFile } from "bun";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { validateFileKey } from "./file-key";
import { tryCatchAsync, tryCatchSync, type Result } from "../try-catch";

export function createLocalStorageService(directory: string) {
    const root = resolve(directory);

    return {
        file(key: string): Result<BunFile> {
            const keyError = validateFileKey(key);
            if (keyError) return { data: null, error: keyError };

            const { data: file, error } = tryCatchSync(() =>
                Bun.file(join(root, key)),
            );
            if (error) return { data: null, error };

            return { data: file, error: null };
        },
        async listAsync(): Promise<Result<string[]>> {
            const { data: entries, error } = await tryCatchAsync(() =>
                readdir(root, { withFileTypes: true }),
            );
            if (error) {
                if ("code" in error && error.code === "ENOENT") {
                    return { data: [], error: null };
                }
                return { data: null, error };
            }

            const filenames = entries
                .filter(
                    (entry) => entry.isFile() && !validateFileKey(entry.name),
                )
                .map((entry) => entry.name);
            return { data: filenames, error: null };
        },
    };
}
