# Working on the starter

- Follow the [project code conventions](CODE_CONVENTIONS.md) when writing or reviewing code.
- For placement, HTTP routes and browser behavior, follow the [working examples](docs/architecture.md).
- Starting a new app? See [removing an example](docs/architecture.md#remove-an-example).
- For HTMX 4, see [markup](.agents/skills/htmx-guidance/SKILL.md) and [debugging](.agents/skills/htmx-debugging/SKILL.md).
- For Drizzle queries, transactions or `Promise.all` with SQLite, follow [drizzle.test.ts](src/db/tests/drizzle.test.ts).
- For failures, see [error handling](docs/architecture.md#error-handling) and [examples](src/lib/try-catch/index.test.ts).
- [src/lib](src/lib/README.md) is a curated collection of portable packages. Add one only with explicit approval.
- For scripts, ESLint rules and their separate test suite, follow [tooling](docs/README.md#before-review).
- Before moving or sharing code, use `bun run inspect <name>` to see which files actually use an export.
  For ownership and dependency decisions, see [what to share](docs/architecture.md#decide-what-to-share).
- For schema or storage changes, check the [development guide](docs/README.md).
  Never apply schema changes to a contributor's database or use live cloud credentials for tests.
- Preserve existing safeguards. Flag missing product decisions such as upload limits instead of inventing a default.
- For a changed workflow, new term or design decision, check [where to write](docs/README.md#where-to-write).

Run `bun run check` (lint, fast tests, build and tooling fixtures).
Before submitting, review all changes, including new files, against the [checklist](tests/REVIEW_CHECKLIST.md) it prints.
Fix issues within scope, rerun affected checks and flag anything unresolved.
Edit JS and CSS sources, not generated files in `src/frontend/public/`. Include regenerated assets with their source changes.
For UI changes, run `bun run test:browser` and try the interaction at relevant viewport sizes, including after a swap.
For a single-item change, test that an unaffected row stays mounted.
Keep unsaved input outside the swap. Refresh a list when its membership or ordering needs recomputing.
See [setup](README.md#setup) for prerequisites.
