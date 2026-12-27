# Do local and S3 storage need a common file library?

For the operations we use, Bun already provides a common file API.
The starter checks keys before opening a file and keeps HTTP delivery separate from storage.

## What we reviewed

We looked at Unstorage, Flystorage and Files SDK as alternatives to maintaining our own adapters.
This was a library review, not a performance comparison.
Files SDK supported native Bun S3, but its filesystem adapter added metadata sidecars.
Using the filesystem adapter still wouldn't exercise S3 signing or redirects.
We needed a [local S3 test](s3-emulators.md) regardless of the library.

## What we ran

On Bun 1.4.4 we wrote, read and deleted files through native local and S3 handles.
With a strict local S3 emulator we also downloaded a PDF key, a text key and an extensionless key.
The signed responses returned the original bytes with PDF, plain text and binary content types respectively.
This checked delivery, not whether arbitrary bytes form a valid PDF.

Three differences affected the implementation:

- A local handle could still report `exists() === true` after checking existence, reading and deleting the file.
  A fresh handle reported false. See the [local test](../../src/lib/bun-storage/local.test.ts).
- Deleting a missing local file threw `ENOENT`; S3 accepted a second delete.
  [Cleanup](../../src/lib/bun-storage/index.ts) treats an already missing file as success.
- An S3 handle's `type` was empty by default, even when the stored object had a content type.
  The [S3 adapter](../../src/lib/bun-storage/s3.ts) uses Bun's filename inference.
  [File delivery](../../src/lib/bun-storage/file-response.ts) signs the type and disposition for each response.

Run `bun test src/lib/bun-storage` for local behavior and offline signing, then `bun run test:s3` for real HTTP with the emulator.
Reconsider a library if a new backend or shared operation would otherwise require substantial custom code.
Keep upload validation in the consuming feature; filename inference isn't content validation.
