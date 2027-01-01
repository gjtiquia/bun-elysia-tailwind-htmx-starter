# Bun storage

Copy `bun-storage/` and [try-catch/](../try-catch/index.ts) into the same parent directory, including their tests.
No other packages or starter configuration are required.

- `createLocalStorageService(directory)` opens native `BunFile` handles under the given directory.
- `createS3StorageService({ endpoint, region, bucket, prefix, accessKeyId, secretAccessKey })` opens native `S3File` handles.
  Pass `prefix: ""` for the bucket root, or a path such as `backups/daily`. Invalid prefixes throw at construction.
- `file(key)` returns `{ data, error }`. Check `error` before using the handle.
  A key is one filename, not a path: ASCII letters, digits, underscores, hyphens, and internal dots.
  The same rules apply to each S3 prefix segment.
- `listAsync()` returns a `Result<string[]>` of direct filenames, not paths.
  It skips unsafe names, directories, and local symlinks, returns an empty list for a missing local directory, and follows S3 pages.
  Order is unspecified. S3 credentials need permission to list the bucket.
- `deleteIfExistsAsync(file)` returns `Error | null`; a missing file is not an error.
- `createFileResponseAsync(file, { disposition, signedUrlExpiresInSeconds })` in `file-response.ts`
  serves a local file or redirects to a presigned S3 URL. Authorize the request first. Use attachments for untrusted content.

An application can choose its directory in a `storage.config.ts` file. The package doesn't look for one.

```ts
import { createLocalStorageService } from "./lib/bun-storage";

const storage = createLocalStorageService("data/files");
const { data: file, error } = storage.file("notes.txt");
if (error) throw error;
await file.write("hello");
```

Use a trusted local directory: native file handles do not prevent symlink traversal.
Run `bun test ./bun-storage ./try-catch` from their parent directory.
Tests use temporary local files, offline presigning, and stubbed S3 listings.
