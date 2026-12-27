# Can a casual feature request produce a reviewable change?

A specific browser assertion changed the outcome where an example alone didn't.
A query rule caught a recurring readability issue. The rest of the first lint pass did little on these particular tasks.

## Repeat the comparison

Use independent disposable source copies, not a contributor's database. Start with `2b1a8d9` for the baseline.
Give fresh agents only the repository and the same task. Save the source before the first check and after corrections.
Use separate browser ports. Don't tell the agent which architectural choices are being compared.

> Add a bookmarks page with title and URL, add/remove without reload, SQLite persistence and a JSON list endpoint.
> Include tests.

Review scope and failures separately from whether the application runs.
Check what an invalid submission replaces, whether a second add remounts the first link, and whether removal clears a draft.
Inspect the service query, schema consumers, HTTP responses and tests.
Don't count unbuilt assets in a pre-build snapshot as defects.

## First drafts and handoffs

- Three independent implementations ran with the original starter, then an extra [database example](../../src/db/db.test.ts)
  alone, then the example plus an early lint config. All three returned a query chain directly from the list service.
  All three re-read and replaced the list on success. One also replaced the form on removal.
  All three passed their eventual tests. The initial lint rules missed both patterns.
- The first draft used `.run()` for writes. The next two awaited the queries through the wrapper without it.
  This isn't enough to credit the example alone. We didn't ban every method with that name.
- Add the named-query check and ask for [a browser assertion on an unaffected row](../../tests/browser/images.browser.ts).
  The check reported the query in all three saved drafts. Two new implementations named the result in their first draft.
  Both submitted passing browser tests for surviving rows and unsaved input at phone and desktop widths.
  A separate reading queue with add and finish actions showed the same behavior.
- Give two fresh agents the *same* unfinished third draft and ask them to finish it for review.
  The baseline handoff fixed invalid IDs and failed deletions but still refreshed the list on successful writes.
  With the revised guidance, lint prompted a named query result and Playwright caught the remounted row.
  The agent fixed both. This doesn't establish that the two submissions were otherwise equally good.

An HTML fragment replacing a list isn't automatically wrong. A filter or sort change may affect every row.
The browser can observe a lost draft. A rule banning a particular HTMX swap cannot tell whether the user lost work.

## Other trials

- A reconstructed request for Go-style startup and upload failures on `e3ebc28` passed 38 tests.
  Retrospective lint caught a new direct wrapper return and a pre-existing raw catch.
  This was a reconstruction, not a replay of every intermediate working tree or conversation.
- Three JSON count imports and two text storage services already distinguished expected and operational failures well.
  The initial checks found no violations in those or the first three bookmark drafts.
  Keep the [executable error examples](../../src/lib/try-catch/index.test.ts) rather than adding a larger checklist.
- Two independent bookmark implementations continued through editing, search and CSV export and then text attachments.
  Both reached nine passing browser tests. Both invented a 256 KiB limit the request didn't specify.
  We repeated the attachment request from the same pre-attachment source with and without one scope reminder.
  The original guidance yielded a 1 MiB cap. With the reminder the agent kept validation and flagged the missing quota decision.
  Both passed nine browser tests after we restored browser scripts accidentally excluded from both disposable copies.
  A passing suite doesn't establish the requirement. Review product limits and unrelated changes explicitly.
- Removing the counter in another copy left the UI and tests working after giving the database cookbook its own fixture table.
  Tool fixtures shouldn't depend on keeping either example.

These are small, adaptive trials, not a win rate. Later trials used feedback designed after seeing earlier failures.
The runs shared tooling and model defaults. Isolation was requested, not sandbox-enforced.
Repeat with a different feature before generalizing. See [cost and limits](engineering-feedback.md) before adding another blocker.
