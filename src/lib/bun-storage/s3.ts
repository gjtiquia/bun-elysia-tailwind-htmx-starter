import { S3Client, type S3File } from "bun";
import { validateFileKey } from "./file-key";
import { tryCatchAsync, tryCatchSync, type Result } from "../try-catch";

type S3StorageOptions = {
    endpoint: string;
    region: string;
    bucket: string;
    prefix: string;
    accessKeyId: string;
    secretAccessKey: string;
};

export function createS3StorageService(options: S3StorageOptions) {
    const { prefix, ...credentials } = options;
    if (prefix !== "" && prefix.split("/").some(validateFileKey)) {
        throw new Error("Invalid storage prefix");
    }

    const root = prefix === "" ? "" : `${prefix}/`;
    const client = new S3Client(credentials);

    return {
        file(key: string): Result<S3File> {
            const keyError = validateFileKey(key);
            if (keyError) return { data: null, error: keyError };

            // S3File.type is empty by default. Infer it from the key just like a local BunFile.
            const { data: file, error } = tryCatchSync(() =>
                client.file(root + key, { type: Bun.file(key).type }),
            );
            if (error) return { data: null, error };

            return { data: file, error: null };
        },
        async listAsync(): Promise<Result<string[]>> {
            const filenames: string[] = [];
            const seenTokens = new Set<string>();
            let continuationToken: string | undefined;

            while (true) {
                const { data: page, error } = await tryCatchAsync(() =>
                    client.list({
                        prefix: root,
                        delimiter: "/",
                        continuationToken,
                    }),
                );
                if (error) return { data: null, error };

                for (const { key } of page.contents ?? []) {
                    if (!key.startsWith(root)) continue;

                    const filename = key.slice(root.length);
                    if (!validateFileKey(filename)) filenames.push(filename);
                }

                if (!page.isTruncated) return { data: filenames, error: null };

                const nextToken = page.nextContinuationToken;
                if (!nextToken || seenTokens.has(nextToken)) {
                    return {
                        data: null,
                        error: new Error("Invalid S3 continuation token"),
                    };
                }
                seenTokens.add(nextToken);
                continuationToken = nextToken;
            }
        },
    };
}
