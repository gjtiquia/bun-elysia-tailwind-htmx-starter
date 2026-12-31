# Which corrections can we make before review?

Keep the fast tests fast. Add a separate [pre-review command](../README.md#before-review) for mechanical checks.
Use the browser for state that must survive a swap. Treat the number of consumers as a question about ownership, not a verdict.

## What a green build missed

We added the same deliberately faulty service to two disposable copies of `2b1a8d9`.
The original build and 48 tests passed. The new [ESLint config](../../eslint.config.ts) reported eight issues:

- An async helper without the suffix and a direct return of an awaited Drizzle query.
- A direct return from a catch wrapper, a second wrapper around an existing result and a raw catch.
- A discarded storage result, an ignored result after awaiting a call and an unawaited Drizzle query.

These were seeded mistakes, not eight observed defects in the starter.
Run `bun run test:tools` for [positive and negative cases](../../eslint/errors/no-discarded-result.test.ts) in temporary projects.
Each expected diagnostic has a source line. A false positive elsewhere can't stand in for a missed error.

- Use existing rules for floating promises (including thenables), direct import restrictions and simple syntax.
  The same type checker lets [local rules](../../eslint.config.ts) recognize the starter's result types
  and awaitable Drizzle calls without banning a method name like `.get()`.
  A synchronous query builder may intentionally return a query for composition.
  Don't use `void` to silence a floating promise: a discarded lazy Drizzle write might never execute.
- This is not a proof of error handling. Assigning a result for later is legal, even if the caller never checks it.
  An early prototype flagged reassignment. The fixtures now allow that, unrelated `data` and `error` shapes and `try/finally`.
  The naming check targets lowercase async function declarations, not callbacks, uppercase handlers or TSX components.
  Import checks cover direct specifiers, not every path through a barrel or dynamic import.
- Don't ban all throws or assume every returned error means rollback.
  [Run the transaction examples](../../src/db/tests/drizzle.test.ts).
  No static rule here knows which writes should survive.

## Are single-consumer exports misplaced?

The first prototype counted 41 of 57 exports with one production consumer.
It missed `drizzle.config.ts` importing `requiredEnv`. Including config files changed the count to 40.
Many are deliberately separate: handlers match URLs, browser scripts have one entry point and components own markup.

Try `bun run inspect GalleryItem`. The upload route is its only external production consumer.
The gallery in the declaring file also renders it. Moving it into the route would reverse the dependency.
In [an extended app](agent-extensions.md), one router referenced the same schema twice for add and edit.
That's one consuming file but two contracts sharing a rule.

The report follows TypeScript symbols through aliases and re-exports. It counts identifier uses, not function calls.
A value use takes precedence over type-only uses in the same file. Tests don't add production consumers.
The current report also checks `scripts/`, `migrations/` and `eslint/` alongside `src/`, `tests/` and `*.config.ts`.
The feature comparison only knows `src/features/<name>/`.
Namespace property access works, but passing a whole namespace around, runtime lookup or side effects can hide relationships.
Zero external uses doesn't mean dead code. Search for the symbol and check the entry points before deleting anything.

## What we left out

A prototype counted static JSX classes in the starter and an early bookmarks draft.
Adding the feature took us from 26 to 42 class attributes and 25 to 31 distinct utilities.
A new spacing utility was reasonable for labels. Changing a page gap to a different *existing* utility evaded the check.
The same three utilities appeared on both buttons and inputs. Neither a theme nor a shared component follows from that.
Revisit if several screens establish a real shared visual contract.

We kept tools and experiment notes out of Tailwind's source scan.
An inspector variable and ordinary words in these notes generated unused CSS utilities.
Compare generated assets after a build, not just the application's TypeScript diff.

## Cost

On macOS ARM64, Bun 1.4.4, Node 26.15, ESLint 10.17, typescript-eslint 8.77 and TypeScript 5.9.3:
median wall times for three separate processes after installation and warm-up, excluding browser tests:

- `bun test`: 314 ms before, 313 ms after. This difference is noise.
- `bun run lint`: 1.11 s including typed parsing. `bun run inspect`: 0.74 s, on demand.
- `bun run check`: 3.04 s including lint, tests, build and tool fixtures.

The frozen install grew from 289 to 373 packages. TypeScript was already installed transitively.
We pinned the existing compiler because the latest major tested was outside the parser's peer range.
These timings predate the TypeScript source guard and the separate tests for each rule.
The TypeScript conversion declared two already installed dependencies directly:
`@typescript-eslint/utils` for typed rules and `jiti` so Node-based ESLint clients can load the config without a special flag.
Rerun the fixtures and timings when upgrading the compiler or ESLint, or if the project grows enough to slow the feedback loop.
