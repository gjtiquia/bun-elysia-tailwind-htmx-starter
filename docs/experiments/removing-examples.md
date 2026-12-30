# What breaks when an example goes away?

Try [removing an example](../architecture.md#remove-an-example) in a fresh copy before adding a layer to make removal easier.
Explicit registration in a router was easy to find. A dependency in a database tutorial was not.

## Delete or adapt?

We gave fresh agents source copies without history, contributor databases or credentials.
They got the task and repository guidance, not a list of files. We compared edits and verification.
These were small, iterative trials on one machine. They show where work went, not how often a future contributor will succeed.

- Keep only the gallery, or remove both demos and keep the database and storage.
  Both initial attempts had to rewrite the transaction examples. One left a broken link in the agent guide.
  After moving the table into the cookbook, both repeats left the cookbook unchanged and the local links resolved.
  The blank app started against a fresh SQLite file with an empty schema. Retired endpoints returned 404.
- Adapt the counter into a stock tracker. One trial retained the table and JSON endpoint.
  Another removed the gallery too, but left an unused emulator dependency.
  Don't infer permission to discard stored data or public URLs from a request to change the UI.
- Keep the counter without storage, or keep uploads without S3. Both passed checks and browser tests.
  Removing S3 touched image cleanup only because it named both native handle types.
  Naming that union in storage let the local-only copy use the unchanged image service.
- Try a fourth image format. First, changing the stored extension list still meant editing the same advice twice.
  On the repeat, `supported-images.ts` was the only handwritten production
  source changed. The trial verified preview, upload and download locally, not codec availability on other hosts.
  The extra format isn't part of the starter.

## What did authentication change?

We tried six fresh copies after adding email sign-in. Five removed the counter, the gallery, auth, auth plus email,
or all examples. The sixth replaced the counter with saved notes. We kept the original table declarations in each copy.
All six passed their remaining checks and browser tests. Two started on loopback but stopped printing `localhost`:
the server had relied on auth's trusted origins to announce its own URLs.

- Run the actual dev command with the preferred port occupied. Check the printed addresses, release the port, edit a source
  file and check the URLs again. A passing browser suite only proves its own server started.
- Check what a passing command still tests. One gallery removal retired `test:s3`. The blank app added a test-only download.
  We kept that idea: [test signed and unsigned reads](../../tests/browser/storage.browser.ts) even without an upload UI.
- Removing email meant editing both the watcher launcher and Playwright's readiness pattern.
  Watchers now take server environment settings without knowing about mail. The readiness line only requires the app URL.
  Check that sign-in still reads messages when the second URL is present.

We repeated all six changes, with fresh attempts for the gallery and blank app and replays for the other four.
All six printed `localhost`, kept their fallback port through a watch reload and passed both storage modes.
We checked retired routes for 404s. These trials preserved the schema; they didn't test dropping or migrating tables.

## What the tools can tell us

Run `bun run inspect counterTable`. Before isolation, it showed 30 references in one cookbook file.
But a blanket ban on tests importing tables would also reject image HTTP tests that seed actual metadata.
The distinction is whether the test needs the application schema to demonstrate its behavior.

We also tried a separate connection module so the cookbook could run with the schema and backfill files missing.
That solved a problem the starter doesn't have. Removing the demos leaves an empty schema, not a missing database layer.
Keep connection setup in the database entry and let the cookbook own only the rows and table it needs.

In another copy we introduced four dependencies. Lint blocked a database import of feature code.
The inspector highlighted a cross-feature call and showed both edges of a cycle, without identifying it as a cycle.
At the time neither flagged a side-effect import of test support from production.

## What earned a check?

- A draft CSV route imported its formatter from test support. The old check passed.
  Both agents finishing the draft noticed and fixed it, with or without the new rule.
  [ESLint now catches the draft itself](../../eslint/imports/production-imports.test.ts), including side-effect imports.
  This covers direct relative imports of test files and directories, plus `bun:test`, not dynamic or transitive dependencies.
- We tried `import-x/no-cycle` with a TypeScript resolver. It ignored type-only cycles and caught a pair of modules
  that read each other's values before initialization. It also flagged mutually recursive functions that worked.
  We found no cycles in the application that justified adding the plugin and resolver. Revisit if initialization breaks recur.
- We tried retiring WebP for new uploads while preserving old downloads. Two agents independently changed the shared
  browser server to seed a legacy upload for every scenario. Guidance alone didn't keep the fixture local.
  We added HTTP cases that seed fixed keys without calling the current writer.
  Removing WebP from the format list made the old WebP request return 404 while generated-key tests stayed green.
  The next agent kept the server unchanged and verified old files through the HTTP tests.
  These small trials don't isolate the effect of the example from differences between agents. WebP remains supported.

## CSS is another dependency

Limiting Tailwind to the source directory still picked up generated JavaScript and test-only utilities.
With [explicit TypeScript sources](../../src/frontend/input.css), watch and build picked up utilities in new TSX and browser TS.
Probes in tests, generated JS, root notes and tooling stayed out.
Removing the two source files and rebuilding restored identical CSS. Use a fresh build to check removals.

## Design references

- [Parnas on modularity](https://doi.org/10.1145/361598.361623): keep a changeable decision behind one boundary.
- [Dependency direction](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html):
  storage shouldn't import a gallery's file policy.
- [YAGNI](https://martinfowler.com/bliki/Yagni.html): another abstraction has a maintenance cost too.
- [Tailwind source detection](https://tailwindcss.com/docs/detecting-classes-in-source-files).
