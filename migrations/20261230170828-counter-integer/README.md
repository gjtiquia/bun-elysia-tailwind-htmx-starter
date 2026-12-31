# Convert Counter from text to integer

In this example, the app had Counter and Images. We added Auth later with `db:push`.
This is a simulation. The starter already uses integers. Don't run these scripts on your app.

A normal push can leave `"hello"` in an integer column. This migration converts `"42"` to `42` and stops on invalid text.

## Try it safely

Run the [test](migration.test.ts) from the project root. It creates its own temporary databases.

```bash
bun test --path-ignore-patterns="" ./migrations/20261230170828-counter-integer/
```

## Run the steps by hand

Use a copy matching [the old schema](00-schema.ts). Stop writes and [take a backup](../../docs/backups.md).
Run the commands below, not the SQL files directly.

```bash
file=/absolute/path/to/historical-copy.sqlite
migration=migrations/20261230170828-counter-integer

# Add countInteger alongside the original text.
bun "$migration/01-expand.ts" "$file"
```

Step 2 converts up to 500 rows. Repeat until you see `Backfilled 0 rows`.

```bash
bun "$migration/02-backfill.ts" "$file"
```

Step 3 removes the text column. First confirm [this check](03-check.sql) returns no rows.

```bash
bun "$migration/03-contract.ts" "$file"
```

Compare IDs and counts with the backup. Check that the updated app can read and increment the counter.

## If a step fails

Keep writes stopped. Check the columns with `PRAGMA table_info(counter);` before retrying.

- Text only: start at step 1.
- Both columns: correct any invalid text, then repeat step 2.
  If a count changed, reset only its stale `countInteger` to `NULL` first.
- `count` is an integer: don't rerun anything. Verify or [restore](../../docs/backups.md#replace-the-configured-database).
