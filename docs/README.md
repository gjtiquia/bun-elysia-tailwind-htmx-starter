# Development

For setup and commands see the [README](../README.md). To add or remove a feature, start with [architecture](architecture.md).

[Report a failure](architecture.md#report-failures) or [debug a request on a VPS](operations.md).
[Sign in locally, configure real mail or deploy](authentication.md). [Inspect cookies](cookies.md).
For options and past results, see [research](research/README.md) and [experiments](experiments/README.md).
For reusable engineering concepts, see [references](references/README.md).

## Before review

Use `bun test` while iterating. Run `bun run check` before review and the separate [browser tests](#test-storage) for UI.
After the automated checks pass, use the printed [checklist](../tests/REVIEW_CHECKLIST.md) to review your changes.
Run `bun run lint` for [TypeScript sources](../scripts/verify-typescript-sources/index.ts),
[source layout](../scripts/verify-source-layout/index.ts) and [ESLint](../eslint.config.ts).
Use TypeScript for root scripts, config and code under `src/`, `scripts/`, `migrations/`, `eslint/` and `tests/`.
Only the generated browser bundle and vendored HTMX are exempt from the JavaScript file check.
[Portable packages](../src/lib/README.md) can import each other.
ESLint checks their imports, including in tests, for dependencies on project code outside `src/lib/`.
In `src/` and `scripts/`, [name tests](../CODE_CONVENTIONS.md#tests) after a sibling file or put them in a local `tests/` folder.
Keep test helpers out of application imports. If both need a behavior, define it in the feature and test it from outside.
Run `bun run test:tools` for the separate tooling suite. To focus on one behavior, add `-t "dropped Results"`.
Reusable commands start at `scripts/<command>/index.ts`. ESLint policies live under `eslint/<concern>/`.
Use numbered scripts under `migrations/` for [one-off database changes](../migrations/README.md).
Give each custom rule a `<rule-id>.rule.ts` file and a sibling `<rule-id>.test.ts`.
[Bun](../bunfig.toml) skips these folders during `bun test`. The tooling command searches all three recursively.
[Why the tests moved](experiments/tool-ownership.md)

ESLint flags whole environment dumps and [internal errors in HTTP responses](../eslint/errors/no-error-response.test.ts).
It checks direct uses, not data flow through helpers or intermediate strings. Test the actual response too.

Before extracting or moving code, run `bun run inspect GalleryItem` or pass a path like `src/features/images`.
The [report](../scripts/inspect-consumers/index.ts) searches the original declaration's path or name, not import aliases.
Use `src/` for application exports, `eslint/`, `scripts/` or `migrations/` for tooling, or a root config like `storage.config.ts`.
It counts distinct external files and shows reference counts, local use, tests and type-only consumers separately.
Without a search it shows uses between feature folders and single-consumer exports in `lib/`, `shared/` or `model.ts`.
One consumer is a reason to look, not a reason to inline. A route, component or independently testable rule can still belong apart.
See [what the checks miss](experiments/engineering-feedback.md).

## Runtime files

Use the gitignored `temp/` for disposable working files in development or production.
Each operation owns its directory and cleanup. For example, [the watcher](experiments/development-ports.md) keeps its port
in `temp/dev/session-*/port` so a restart can reuse it without coordinating with other runs.
TypeScript and `bun test` skip `temp/` during discovery. After stopping all processes, you can delete `temp/`.
Keep persistent files in `data/` and the database, never in `temp/`.

## Database

Drizzle uses libSQL with a local SQLite file. Set `DB_FILE_NAME` to a path, not a URL.
Await queries inside the transaction and use its `tx` for related writes.
[Why libSQL?](experiments/sqlite-drivers.md)
See [Drizzle examples](../src/db/tests/drizzle.test.ts) for parallel reads, sequential writes, rollback and `SQLITE_BUSY`.
They use the [real connection](../src/db/connection.ts) but own their table. Feature tests use the application schema.

[Back up, list and restore SQLite snapshots](backups.md), including a production copy for local inspection.

Declare all application tables in [the current schema](../src/db/schema.ts).
Review `bun run db:validate` before `bun run db:push`. Startup tolerates some additions but never applies a migration.
If the change needs a [manual migration](../migrations/README.md), run `bun run db:migration:scaffold <name>`
before editing the schema. See the [release checklist](database-releases.md) before changing a live database.

## Browser assets

Edit [the CSS entry](../src/frontend/input.css) and [browser entry](../src/frontend/scripts/index.ts), then run `bun run build`.
Tailwind scans TypeScript and TSX under `src/`, excluding `*.test.*` files and local `tests/` folders.
If you introduce a different template language or source root, register it in the CSS entry.
Commit the rebuilt CSS and JS with their sources. [HTMX 4](https://four.htmx.org/docs) is vendored separately.
When updating HTMX, review the [official skills](https://four.htmx.org/docs/editor-support/#ai-coding-assistants) too.
We copied `dist/skills/htmx-guidance.md` and `htmx-debugging.md` from `htmx.org@4.0.0` (0BSD) without edits.
Each lives at `.agents/skills/<name>/SKILL.md`. Keep them matched to the vendored script, not the npm default tag.

Production caches static files for a day. Set `VERSION` per release to invalidate CSS and JS URLs.
By default the server uses the Git revision, or a startup timestamp without a commit.
Restart after a production rebuild. In development the two watched outputs bypass the static file cache.
See [why](experiments/browser-navigation.md#deployment-and-watcher-checks).

Open `/prefetch` to [compare static HTML, a live count and server-rendered pages](research/navigation-prefetching.md).
Don't prefetch the entire navigation: [even a no-store response can be used at click time](experiments/browser-navigation.md).

## Real-time examples

Open `/realtime` in two tabs and choose different transports. Send a message and compare the requests in the Network panel.

- [Polling](../src/routes/api/realtime/messages.ts) checks for updates every 3 seconds and sends messages by HTTP POST.
- [Server-sent events](../src/routes/api/realtime/events.ts) stream updates as they happen. Sending still uses HTTP POST.
- [WebSocket](../src/routes/api/realtime/_router.ts) carries messages in both directions.

The [browser](../src/features/realtime/scripts/realtime.ts) gets the same [20-message snapshot](../src/features/realtime/chat.ts)
on each update or reconnect. It's a public, single-process demo. Names are anonymous labels, not verified identities.
Remove it before deployment unless you want anyone who can reach the app to read and post messages.

## Image uploads

On `/images`, choose a large photo. Compare the preview, dimensions and bytes before clicking Upload.
Every selection goes through [processImageAsync](../src/features/images/scripts/process-image.ts).
Tune `maxEdgePx` and `quality` there. The browser keeps files within the dimensions byte-for-byte, including metadata.
Larger images become stills. The server stores the file you preview, not a second copy of the original.
If your app needs originals, animation or metadata removal, decide that before accepting uploads.

The [form](../src/features/images/components/ImageUploadForm.tsx) needs JavaScript and HTMX.
Processing and uploading have separate indicators. A failed resize never falls back to uploading the source.
A client can bypass the form entirely, so keep [server validation](../src/features/images/image-format.ts).
[Why native Canvas?](experiments/image-processing.md)

## Storage

[Local storage](../src/lib/bun-storage/local.ts) creates `data/files/` on the first upload.
The database stores keys, not paths or URLs.
Use a [safe filename](../src/lib/bun-storage/file-key.ts) as the key, not a path or an uploaded display name.
Local and S3 storage accept any file type. The [images feature](../src/features/images/image-format.ts) validates images.

`storage.file(key)` returns a `Result`. Check `error` before using the native `BunFile` or `S3File` in `data`.
[Why not a storage library?](experiments/storage-abstractions.md)
See [file operations](../src/lib/bun-storage/local.test.ts) and [S3 signing](../src/lib/bun-storage/s3.test.ts).
Open a fresh handle after deletion because Bun can cache an earlier `exists()` result.

[storage.config.ts](../storage.config.ts) selects application and backup storage independently.
`APP_STORAGE` and `BACKUP_STORAGE` each default to `local`. Only the selected S3 client needs credentials.
If you used the old flat `data/` directory, move your application files into `data/files/` or keep the previous root in config.
Switching storage never moves files.

To use a private S3-compatible bucket:

1. Fill in the `S3_*` settings from [the example](../.env.example) in your untracked `.env` or process environment.
   Use the HTTPS S3 endpoint without the bucket name and the provider's matching region.
   Choose a unique `S3_PREFIX` per project and environment, e.g. `recipe-book/production`. Don't add a trailing slash.
2. Set `APP_STORAGE=s3` for uploads under `recipe-book/production/files/` and restart the server.
   Grant read, write and delete for those files only.
   For off-site [database backups](backups.md), set `BACKUP_STORAGE=s3` in the backup process instead or as well.
   This uses `recipe-book/production/backups/`. Use separate process credentials to isolate access.
   [Prefixes organize keys, not permissions](references/object-storage.md).

[File responses](../src/lib/bun-storage/file-response.ts) serve local files directly or redirect to signed S3 links.
The [image route](../src/routes/api/images/%5Bid%5D.ts) chooses the link lifetime and whether to display or download.
Use attachments for untrusted files. Only serve validated content inline.
Anyone who can access the demo can request a link. Add access checks and upload quotas before public deployment.

## Test storage

Run `bun run test:browser` for filesystem storage or `bun run test:s3` for the same tests against an in-memory S3 server.
[The test server](../tests/browser/server.ts) uses a fresh database and disposable storage for each run.
Neither command needs a storage switch or your S3 settings.
[Backup command tests](../scripts/db-backup/tests/s3.test.ts) also run against the emulator as part of `bun run test:tools`.
The [storage test](../tests/browser/storage.browser.ts) requests a file from a test-only endpoint, even without the gallery.
The S3 run exercises Bun's client and signed downloads, not compatibility with a specific provider.
See [what we tried with three S3 servers](experiments/s3-emulators.md).

## Where to write

- Setup and everyday commands belong in the root README. Update the closest topic for contributor workflows.
  Add a page for a distinct task only, and link it here.
- Put cross-project engineering concepts and tradeoffs in [references](references/README.md).
- Put project-specific comparisons of options in [research](research/README.md).
- For reusable evidence from a comparison or prototype, follow the [experiment guide](experiments/README.md#when-to-write-a-note).
- When competing meanings would change behavior, define the preferred domain term in a root `GLOSSARY.md`.
- For a costly, surprising tradeoff, add the next numbered [decision record](adr/0001-html-and-json.md) in `docs/adr/`.
  Give context, choice and reason in one to three sentences. Link a reversal from the original without rewriting its history.
