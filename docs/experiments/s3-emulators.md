# Do S3 browser tests need a separate server installation?

No. A strict in-memory server exercised Bun's S3 client over HTTP without a container, external binary or cloud account.
The default filesystem already provides persistence during development.

## What we compared

We ran three prototypes on macOS ARM64. First startup to an HTTP response below 500 took approximately:

- 28 ms for `emulates` 1.9.1 in the test process.
- 67 ms for a native VersityGW 1.12.0 process.
- 4,010 ms for SeaweedFS 4.59 through Docker Compose.

The timer included starting each server, not installing packages, downloading images or running the browser.
These were individual readiness observations, not throughput measurements or cross-platform benchmarks.

All three stored the PNG, served the original bytes through signed inline and attachment URLs,
rejected an unsigned read with 403 and returned 404 after deletion. The same Playwright upload and download test passed on each.
VersityGW and SeaweedFS retained the file across restarts. The in-memory server could restore a snapshot,
but a fresh bucket per test run was simpler.

## What to check next time

Run `bun run test:s3` for the current browser path. The [test server](../../tests/browser/server.ts) uses strict authentication,
fixture credentials and a disposable bucket. The [download check](../../tests/browser/storage.browser.ts) requires a redirect
to another origin, reads the bytes and retries without the signature. A silent fallback to local storage must fail.
Deletion and restart were separate prototype checks.

Revisit the alternatives if development needs persistent S3 state or the emulator lacks an operation the app uses.
A local pass does not establish a provider's support for signed response headers or permanent deletion of versioned objects.
No live provider was tested.
