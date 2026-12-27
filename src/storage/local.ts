import type { BunFile } from "bun";
import { join, resolve } from "node:path";
import { tryCatchSync, type Result } from "../lib/try-catch";
import { validateFileKey } from "./file-key";

export function createLocalStorage(directory: string) {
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
    };
}
