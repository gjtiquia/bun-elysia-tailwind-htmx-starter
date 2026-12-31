# What did Drizzle actually preserve?

Keep push for ordinary changes. A successful diff says nothing about the meaning of existing rows.
Use a [deliberate migration](../../migrations/README.md) when the application must decide how to convert them.

## Push on populated SQLite

We ran the starter commands on disposable files with Bun 1.4.4, Drizzle Kit and ORM 1.0.0-rc.4,
`@libsql/client` 0.18.0 and local libSQL 0.5.29. We cloned each seed for preview and execution and
compared schema objects, rows, storage classes and foreign keys afterward. These aren't promises about future versions.

- Adding an optional column or one with a constant default preserved both rows. An expression default failed at execution.
  Tightening nullability worked on clean data. It failed with existing NULLs, even with a new default.
- Adding a required text field without a default asked for a decision. Approving it ran `DELETE FROM "item" where true`
  before adding the field. Both rows were lost. Doing this to a parent left an orphan despite an ON DELETE CASCADE.
- During a rename, choosing **rename** retained both values. Choosing **create** and approving the drop retained
  both IDs with two NULLs. Outside a terminal, unresolved decisions returned exit 2, including on preview.
- Changing a text column to integer rebuilt the table. `'007'` became integer 7; `'not-a-number'` stayed text.
  Check `typeof(column)`, not just the declared type. The rebuild also lost a manually added trigger in a separate trial.
- A duplicate unique index failed. A preceding column addition in the same tested push rolled back.
  Adding a foreign key over an orphan succeeded but `PRAGMA foreign_key_check` reported a violation.
  A clean rebuild of the starter's auth parent preserved its linked account and session.

To reproduce the type change, push a disposable table with an integer ID and a text field, insert the two strings above,
change the field to `int()`, preview, push and query both value and `typeof`. Never rehearse on your development file.

We tried adding a required image extension derived from each storage key. Adding it as nullable and backfilling worked.
Pushing NOT NULL preserved the two live rows but reset `sqlite_sequence` from 40 to 2: higher IDs had been deleted.
The next upload got ID 3. A separate rebuild preserving the high-water mark issued 41.
Both files and a fresh push showed no remaining diff. Check [AUTOINCREMENT](https://sqlite.org/autoinc.html)
before rebuilding tables with public IDs.

A second rehearsal started with the scaffold command and copied the full application schema.
One offline transaction preserved the previous high-water mark of 90. The next upload got ID 91.
An invalid filename stopped the conversion without changing the file. A later push added just the requested index.

## Why not generate just the difficult changes?

[Push](https://orm.drizzle.team/docs/drizzle-kit-push) compares code to the database.
[Generate](https://orm.drizzle.team/docs/drizzle-kit-generate) compares code to saved snapshots.
If you switch to [migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate), test the starting point on both existing
and empty databases. Use [custom SQL](https://orm.drizzle.team/docs/kit-custom-migrations) for data changes in that history.

[Pull](https://orm.drizzle.team/docs/drizzle-kit-pull) reads a database into source files.
Use a separate output folder and a disposable copy. `pull --init` also writes migration metadata.

We pushed a populated starter schema, ran `drizzle-kit pull --init` in an empty migration directory,
then tried both a continuous migration history and an intervening push.

- The baseline registered on the existing file. The generated SQL was commented out. Replaying that file on an
  empty database failed; uncommenting it hit invalid AUTOINCREMENT syntax. A baseline generated from the original
  application declarations worked on a fresh file. Don't assume an introspected baseline can bootstrap a new environment.
- A generated ADD COLUMN migration and a custom data migration worked on the baselined file. Repeating migrate was a no-op.
  Applying an ordinary initial create migration to an already pushed database without history failed: table already exists.
- We pushed a new `tag` field directly. Preview then saw no changes, but generate still emitted ADD COLUMN from
  the previous snapshot. Migrate failed with `duplicate column name: tag` on that file. Fresh replay of the repaired chain worked.

## Can an old release still run?

Even `push --explain --output json` returned `missing_hints` instead of the plan for a populated extra column.
Rather than automatically confirm data loss, [startup](../../src/db/validate-database.ts) plans on a temporary
schema-only database.
[Regression tests](../../src/db/tests/schema-compatibility.test.ts) exercise the installed CLI and check writes.

Startup tolerates independent tables, plain non-unique column indexes, optional columns and simple literal defaults.
It rejects ambiguous plans, rebuilds and new child tables with foreign keys.
It doesn't assume a new column is safe on a table with CHECK constraints.
Triggers, virtual tables, STRICT tables and generated columns aren't supported at startup.

We ran a text Counter release with the new startup check through [three phases](../../migrations/20261230170828-counter-integer/).
The old HTTP handler incremented 41 to 42 before expansion and to 43 after it. We deliberately restarted it after
backfill and incremented to 44. Contract rejected the stale integer 43. After repair and another batch, the current
app read 44 and incremented to 45. An unrelated image row survived. Three more previews and pushes saw no changes.

Kit reported a partial index as unconditional. Its `json_extract` predicate rejected ordinary text inserts.
Startup checks SQLite index metadata too.

Opening the closed WAL file read-only failed with SQLITE_CANTOPEN on this machine. SQLite needed to recreate sidecars.
The check opens the existing file with creation disabled and uses query-only mode. No app rows go to the temporary file.

## Can the backfill use Drizzle?

Yes. The [backfill](../../migrations/20261230170828-counter-integer/02-backfill.ts) uses the same libSQL driver and
awaited Drizzle transactions as the app. An invalid count rolls back earlier updates in that batch.

In the earlier Bun SQLite experiment the default number mapping made IDs 9007199254740992 and 9007199254740993
indistinguishable. An update reported one change but hit the wrong row. libSQL's default mode rejects unsafe integers.
The migration requests `intMode: "bigint"` and uses `$type<bigint>()` in its
[expanded snapshot](../../migrations/20261230170828-counter-integer/01-schema.ts) to match the values returned.
The regression test checks both IDs and the signed 64-bit maximum.

libSQL returned only `42` for a text value containing `42`, a NUL and `x`. The update now matches the original text
as well as the ID and must affect one row. A separate Bun SQLite connection verifies the original bytes survived.

For this fixture Kit pushed the initial declaration and reported `no_changes` after expansion and contraction
against their respective snapshots. A populated extra column returned `missing_hints`, not a clean comparison.
The fixtures contain Counter and Images, before authentication was added in this simulated history.
We then pushed the current schema onto a migrated copy. Kit added four Auth tables and three indexes.
The count and image metadata survived, the next image received ID 41 after 40 was deleted, and the next preview was clean.
Never push an older snapshot over a newer database.

## Why check Counter inside each step?

On a disposable file, Kit's preview accepted equivalent SQL formatting, but also reported `no_changes` for an extra
inline CHECK, a trigger, a collation and STRICT mode. Checking column metadata alone missed a different problem:
an unexpected UNIQUE constraint with ON CONFLICT REPLACE let a backfill of two equal counts silently delete one row.

The [Counter guard](../../migrations/20261230170828-counter-integer/check-counter-table.ts) checks the columns
against the historical Drizzle declaration and rejects unexpected indexes, triggers and constraint keywords.
The [final check](../../migrations/20261230170828-counter-integer/03-check.sql) checks dependencies before dropping the table.
These checks are specific to the two simple Counter definitions, not a general schema comparison.

## What did batching buy?

On Apple silicon we ran three local libSQL trials per case. Separate processes attempted a point read on the affected
table and an unrelated write about 5 ms after their previous attempts. Each file had 200,000 rows, about 49 MiB,
WAL, synchronous NORMAL and automatic checkpoints disabled. The rebuild started with the replacement column filled.
These are ranges, not service guarantees. Busy timeout was zero.

| Change                          | Wall time  | Longest write lock | App writes successful |
| ------------------------------- | ---------- | ------------------ | --------------------- |
| One UPDATE                      | 164–171 ms | 164–171 ms         | 0 of 77               |
| 40 batches, at least 4 ms apart | 375–520 ms | 5–7 ms             | 137 of 221            |
| Rebuild and recreate index      | 136–150 ms | 136–139 ms         | 2 of 68               |

Locks here mean time from acquiring BEGIN IMMEDIATE through returning from COMMIT.
No sampled reads failed. With a 25 ms busy timeout, 120 of 120 writes during batches succeeded, but only 2 of 11
during rebuild. The test writer reopened its own connection after BUSY: reusing a failed libSQL connection
sometimes left it locked or reported success invisible to a second connection. Don't assume blind retries are safe.
The separate Bun SQLite trials also showed shorter locks with batches.

Killing the writer inside the fourth batch left the first 15,000 conversions committed. Retrying only missing values
finished correctly. Killing the single transaction before commit left zero conversions.
Long readers can pin the WAL: one held a snapshot while roughly 47 MiB accumulated.

Check the engine actually doing the work. Direct ALTER COLUMN SET NOT NULL failed in local libSQL (SQLite 3.45.1)
and Bun SQLite (3.51.0), but worked on clean rows in Node 26.15.0 (3.54.1).
[SQLite added this syntax in 3.53](https://sqlite.org/releaselog/3_53_0.html).
See [SQLite transactions](https://sqlite.org/lang_transaction.html) and [WAL](https://sqlite.org/wal.html).
