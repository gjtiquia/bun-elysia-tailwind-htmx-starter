# Change a live database

For a single VPS, the simplest option is to stop the app while you make the change.

## Rehearse on a copy

- [Restore a backup to a new file](backups.md#inspect-a-production-snapshot-locally).
  Use the release you're deploying. Check the filename before every command.
- For a push, read the plan from `bun run db:validate`. Stop on unexpected renames, drops, deletes or table rebuilds.
  Don't use `--force` to get past a warning. [What can go wrong?](experiments/schema-changes.md#push-on-populated-sqlite)
- For a [manual migration](../migrations/README.md), follow its README.
  If two branches changed the same tables, test them together in deployment order. Folder timestamps don't decide that order.

## Deploy

1. Stop the app and other writers. Take a final backup and keep the previous release available.
2. Apply the change you rehearsed. If it fails, check the schema and rows before retrying.
3. Compare row counts, IDs, sample values, indexes and triggers with the backup.
   When rebuilding an AUTOINCREMENT table, preserve `sqlite_sequence` or you may reuse deleted IDs.
4. Expect no rows from `PRAGMA foreign_key_check;`, `ok` from `PRAGMA integrity_check;` and no changes from `bun run db:validate`.
5. Start the matching release, test reads and writes, then record which database you upgraded.

## If you need the old release

Test the old app on the upgraded copy first. [Startup](../src/db/validate-database.ts) allows some additions,
but a successful start doesn't prove old writes still work. Never push an older schema to clear a warning.

After removing a column the old app needs, repair the database or [restore the backup](backups.md#replace-the-configured-database).
Restoring also undoes unrelated writes and session revocations. Reconcile those before reopening access.

## If the app must stay online

Add the new column first. Deploy a version that reads the old column and writes both in one transaction.
Stop all older writers before copying data in batches. Recheck every pair before removing the old column.
If an older writer returned, look for stale values as well as missing ones.

Even with WAL, [a table rebuild can block writes](experiments/schema-changes.md#what-did-batching-buy).
Plan a pause if both releases can't safely write during the change.
