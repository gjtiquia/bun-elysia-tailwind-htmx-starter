import { join, resolve } from "node:path";
import { validateFileKey } from "./file-key";

export function createLocalStorage(directory: string) {
    const root = resolve(directory);

    return {
        file(key: string) {
            validateFileKey(key);
            return Bun.file(join(root, key));
        },
    };
}
