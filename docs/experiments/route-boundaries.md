# Would a misplaced feature pass review checks?

The initial auth example put account HTML and JSON in a fourth top-level router.
It used `GET_JSON`, `VERIFY` and `ALL`, and re-exported tables from a separate auth schema.
Application and browser tests passed: clients couldn't tell where the handlers or tables lived.
Even the async naming check only matched functions starting with lowercase letters.

We restored that layout in a disposable checkout and ran the revised lint checks over the affected files.
Twelve diagnostics covered the extra router, missing prefix, misplaced API registration, handler paths and names,
method mismatches and the table builder import. These are overlapping signals, not twelve independent bugs.

- [Built-in checks](../../eslint/routes/handler-names.config.ts) reserve uppercase function names for HTTP verbs.
  [Root imports](../../eslint/routes/router-imports.config.ts) keep route registrations in the three trees.
  [Table builder restrictions](../../eslint/database/schema-tables.config.ts) exempt type imports and disposable test schemas.
  Moving the declarations left the physical SQLite schema unchanged. Drizzle reported no pending changes.
- [Registration checks](../../eslint/routes/route-registration.rule.ts) compare direct namespace calls with the literal
  path and verb. [Prefix checks](../../eslint/routes/router-prefix.rule.ts) compare the child directory with its segment.
  Index handlers and the two image responses sharing `[id]` are intentional counterexamples.
  Run `bun run test:tools` for isolated positive and negative examples.
- A profile trial separated its GET page and JSON endpoint. A notes trial put a native form POST in the page tree.
  That matched the sign-in example and passed lint, but a page listing now included actions and helper files.
  We changed both the example and the checks.
  [Handler exports](../../eslint/routes/handler-exports.rule.ts) require a callable HTTP method and limit pages to GET.
  [Response checks](../../eslint/routes/route-responses.rule.ts) catch direct JSX in APIs, page layouts in fragments
  and JSON returned from a page. [The mounted router test](../../tests/http/routes.test.ts) also checks effective methods.

Replaying the old page tree caught five POST registrations, five handler exports and two helper files.
In fresh copies, a contributor adding notes used `POST /api/notes` with a 303 back to `GET /notes`.
Another added a live word count and a JSON endpoint, separating the page, fragment and API on the first try.
These were placement trials, not runtime verification of the proposed features.

Lint sees the file open in the editor. It cannot follow arbitrary wrappers, prove every child is mounted
or tell what an imported function renders.
Use [the routing examples](../architecture.md#add-a-route) and HTTP tests for the response contract.
