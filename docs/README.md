# Development

For setup and commands see the [README](../README.md). To add or remove a feature, start with [architecture](architecture.md).

[Report a failure](architecture.md#report-failures) or [debug a request on a VPS](operations.md).
For comparisons and past results, see [experiments](experiments/README.md).

## Before review

Use `bun test` while iterating. Run `bun run check` before review and the separate [browser tests](#test-storage) for UI.
Run `bun run lint` for the [source check](../scripts/verify-typescript-sources/index.ts) and [ESLint](../eslint.config.ts).
Use TypeScript for root scripts, config and code under `src/`, `scripts/`, `eslint/` and `tests/`, including the tools themselves.
Only the generated browser bundle and vendored HTMX are exempt from the JavaScript file check.
Keep test helpers out of application imports. If both need a behavior, define it in the feature and test it from outside.
Run `bun run test:tools` for the separate tooling suite. To focus on one behavior, add `-t "dropped Results"`.
Each command lives under `scripts/<command>/` with an `index.ts`. ESLint policies live under `eslint/<concern>/`.
Give each custom rule a `<rule-id>.rule.ts` file and a sibling `<rule-id>.test.ts`.
[Bun](../bunfig.toml) skips these folders during `bun test`. The tooling command searches both recursively.
[Why the tests moved](experiments/tool-ownership.md)

ESLint flags whole environment dumps and [internal errors in HTTP responses](../eslint/errors/no-error-response.test.ts).
It checks direct uses, not data flow through helpers or intermediate strings. Test the actual response too.

Before extracting or moving code, run `bun run inspect GalleryItem` or pass a path like `src/features/images`.
The [report](../scripts/inspect-consumers/index.ts) searches the original declaration's path or name, not import aliases.
Use `src/` for application exports or `eslint/` and `scripts/` for tooling.
It counts distinct external files and shows reference counts, local use, tests and type-only consumers separately.
Without a search it shows uses between feature folders and single-consumer exports in `lib/`, `shared/` or `model.ts`.
One consumer is a reason to look, not a reason to inline. A route, component or independently testable rule can still belong apart.
See [what the checks miss](experiments/engineering-feedback.md).

## Database

Drizzle uses libSQL with a local SQLite file. Set `DB_FILE_NAME` to a path, not a URL.
Await queries inside the transaction and use its `tx` for related writes.
[Why libSQL?](experiments/sqlite-drivers.md)
See [Drizzle examples](../src/db/db.test.ts) for parallel reads, sequential writes, rollback and `SQLITE_BUSY`.
They use the [real connection](../src/db/index.ts) but own their table. Feature tests use the application schema.

Edit [the schema](../src/db/schema.ts). The server refuses to start with pending changes.
Review `bun run db:validate` before applying `bun run db:push` to your local database. Removing a table can delete data.

## Browser assets

Edit [the CSS entry](../src/pages/input.css) and [browser scripts](../src/pages/scripts/index.ts), then run `bun run build`.
Tailwind scans TypeScript and TSX under `src/`, excluding colocated `*.test.*` files.
If you introduce a different template language or source root, register it in the CSS entry.
Commit the rebuilt CSS and JS with their sources. [HTMX 4](https://four.htmx.org/docs) is vendored separately.
When updating HTMX, review the [official skills](https://four.htmx.org/docs/editor-support/#ai-coding-assistants) too.
We copied `dist/skills/htmx-guidance.md` and `htmx-debugging.md` from `htmx.org@4.0.0` (0BSD) without edits.
Each lives at `.agents/skills/<name>/SKILL.md`. Keep them matched to the vendored script, not the npm default tag.

Production caches static files for a day. Set `VERSION` per release to invalidate CSS and JS URLs.
By default the server uses the Git revision, or a startup timestamp without a commit.

## Storage

[Local storage](../src/storage/local.ts) creates `data/` on the first upload. The database stores keys, not paths or URLs.
Use a [safe filename](../src/storage/file-key.ts) as the key, not a path or an uploaded display name.
Local and S3 storage accept any file type. The [images feature](../src/features/images/image-format.ts) validates images.

`storage.file(key)` returns a `Result`. Check `error` before using the native `BunFile` or `S3File` in `data`.
[Why not a storage library?](experiments/storage-abstractions.md)
See [file operations](../src/storage/local.test.ts) and [S3 signing](../src/storage/s3.test.ts).
Open a fresh handle after deletion because Bun can cache an earlier `exists()` result.

To use a private S3-compatible bucket instead:

1. Fill in the five S3 settings from [the example](../.env.example) in your untracked `.env`.
   For Backblaze B2, use the bucket's HTTPS S3 endpoint without the bucket name and its matching region.
2. Switch from the local constructor to the S3 block in [src/index.ts](../src/index.ts). Restart the server.
   Supply credentials that can read, write and delete objects. Existing files aren't copied.

[File responses](../src/storage/file-response.ts) serve local files directly or redirect to signed S3 links.
The [image route](../src/routes/api/images/%5Bid%5D.ts) chooses the link lifetime and whether to display or download.
Use attachments for untrusted files. Only serve validated content inline.
Anyone who can access the demo can request a link. Add access checks and upload quotas before public deployment.

## Test storage

Run `bun run test:browser` for filesystem storage or `bun run test:s3` for the same tests against an in-memory S3 server.
[The test server](../tests/browser/server.ts) uses a fresh database and disposable storage for each run.
Neither command needs a storage switch or your S3 settings.
The S3 run exercises Bun's client and signed downloads, not compatibility with a specific provider.
See [what we tried with three S3 servers](experiments/s3-emulators.md).

## Where to write

- Setup and everyday commands belong in the root README. Update the closest topic for contributor workflows.
  Add a page for a distinct task only, and link it here.
- For reusable evidence from a comparison or prototype, follow the [experiment guide](experiments/README.md#when-to-write-a-note).
- When competing meanings would change behavior, define the preferred domain term in a root `GLOSSARY.md`.
- For a costly, surprising tradeoff, add the next numbered [decision record](adr/0001-html-and-json.md) in `docs/adr/`.
  Give context, choice and reason in one to three sentences. Link a reversal from the original without rewriting its history.
