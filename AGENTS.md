# Working on the starter

- Follow the [project code conventions](CODE_CONVENTIONS.md) when writing or reviewing code.
- For placement, HTTP routes and browser behavior, follow the [working examples](docs/architecture.md).
- For HTMX 4, see [markup](.agents/skills/htmx-guidance/SKILL.md) and [debugging](.agents/skills/htmx-debugging/SKILL.md).
- For Drizzle queries, transactions or `Promise.all` with SQLite, follow [db.test.ts](src/db/db.test.ts).
- For failures, see [error handling](docs/architecture.md#error-handling) and [examples](src/lib/try-catch.test.ts).
  Avoid `return tryCatchAsync(...)`. Name the result, return early on error and leave success last.
- For schema or storage changes, check the [development guide](docs/README.md).
  Never apply schema changes to a contributor's database or use live cloud credentials for tests.
- For a changed workflow, new term or design decision, check [where to write](docs/README.md#where-to-write).

Run `bun test` and `bun run build`. Edit JS and CSS sources, not the generated files in `src/pages/public/`.
Include regenerated assets with their source changes.
For UI changes, run `bun run test:browser` and try the interaction at relevant viewport sizes, including after a swap.
See [setup](README.md#setup) for prerequisites.
