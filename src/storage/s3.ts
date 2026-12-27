import { S3Client } from "bun";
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
        file(key: string) {
            validateFileKey(key);
            // S3File.type is empty by default. Infer it from the key just like a local BunFile.
            return client.file(key, { type: Bun.file(key).type });
        },
    };
}
