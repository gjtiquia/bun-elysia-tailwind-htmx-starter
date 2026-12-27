# Can one change stay with the tool it belongs to?

Keep tests with each command and rule. In the first layout, three independent maintenance tasks all edited
the same verification script. In the second layout their edits didn't overlap.

## What changed

We tried the same requests against two disposable source snapshots. The starting point had a flat scripts folder,
one module exporting the local lint rules and a single runner that prepared a project and checked all the tools.
The second snapshot separated command directories and ESLint policies. Fresh agents got the same tasks and local guidance.
We compared the resulting files, not just whether tests passed. We excluded build artifacts and caches from that comparison.

- Change the discarded Result diagnostic to mention zero and test the advice.
  Before: edit the shared rule module and shared verifier. After: edit the rule and its test in `eslint/errors/`.
- List production consumers before tests. Before: edit the inspector and shared verifier.
  After: edit the report entry and its test. [Collection](../../scripts/inspect-consumers/collect-consumers.ts) didn't change.
- Remove the inspector, leaving other tools working. Before: remove its entry and disentangle fixtures the lint check also used.
  After: remove one command directory and its package script. No ESLint edits.

The new layout didn't always reduce file counts. Removing the inspector deleted more files.
The useful difference was that unrelated owners didn't have to coordinate changes to the same file.

In follow-up trials, one agent added a rule forbidding production imports from tests.
It still had to coordinate overlapping import restrictions because ESLint replaces options for the same rule.
Another added a browser import listing command. Its test ran through `bun run check` without an edit to the runner.
These additions stayed in disposable copies.

## Which constraints earned a check?

- Each registered local rule has a [layout test](../../eslint/rule-layout.test.ts).
  Moving a sibling test to an unrelated name made the check fail with its missing path.
  This doesn't judge whether every helper deserves its own file.
- An early test glob missed deeper directories silently. We switched to standard `.test.ts` files and recursive discovery.
  A probe four levels below `scripts/` ran in the tooling suite. Normal application tests still ran separately.
- Splitting rules initially produced conflicting advice for returning a wrapper around an existing Result.
  The [overlap case](../../eslint/errors/no-nested-result.test.ts) now gets one instruction: remove the wrapper.

## Cost and rerun

On macOS ARM64 with Bun 1.4.4 and Node 22.13.0, median wall times across three warm runs in separate processes:

- `bun test`: 1.28 s before, 1.30 s after.
- `bun run test:tools`: 0.71 s before, 1.76 s after.
- `bun run check`: 4.67 s before, 5.83 s after.

These are paired timings, not directly comparable to the [earlier run](engineering-feedback.md) on another Node version.
Each lint test now gets isolated project files and type information. A focused test doesn't have to prepare unrelated fixtures.
Revisit sharing setup if the full suite gets slow. Don't trade away running a single test independently.

To repeat, give separate copies of the same revision to fresh contributors, one task per copy.
Ask them to verify their own work without naming files. Compare shared edits, unplanned behavior and the checks that actually ran.
The trials are small and the test discovery mechanism changed after the first comparison.
They don't establish how often future contributors will choose the right boundary.
