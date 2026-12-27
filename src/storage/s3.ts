import { S3Client, type S3File } from "bun";
import { tryCatchSync, type Result } from "../lib/try-catch";
import { validateFileKey } from "./file-key";

type S3StorageOptions = {
    endpoint: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
};

export function createS3Storage(options: S3StorageOptions) {
    const client = new S3Client(options);

    return {
        file(key: string): Result<S3File> {
            const keyError = validateFileKey(key);
            if (keyError) return { data: null, error: keyError };

            // S3File.type is empty by default. Infer it from the key just like a local BunFile.
            const { data: file, error } = tryCatchSync(() =>
                client.file(key, { type: Bun.file(key).type }),
            );
            if (error) return { data: null, error };

            return { data: file, error: null };
        },
    };
}
