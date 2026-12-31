# Can we restore a running SQLite app's data without copying its WAL?

Yes. Use the [SQLite backup API](https://sqlite.org/backup.html), available through Bun's `node:sqlite` module.
[The commands](../backups.md) don't start the app or require the current schema.

## Snapshot and restore

We ran Bun 1.4.4 with a local libSQL database in WAL mode.
A main-file copy missed a committed row. Both `VACUUM INTO ?` and the backup API captured it.
The backup API also let SQLite replace an existing database in a transaction, rather than renaming a file over a database
that might have outstanding writes in its sidecars. We used the same API in both directions.

- On macOS, opening a closed WAL database read-only could fail when SQLite needed to recreate its sidecars.
  Check the source exists before opening it for normal access. Switch the **snapshot** to rollback journal mode
  and verify it independently with `PRAGMA integrity_check`.
- SQLite also accepts a zero-byte file as a new database. Reject empty downloads explicitly.
  A [damaged freelist count](../../scripts/db-restore/tests/restore-safety.test.ts) left rows readable but failed `integrity_check`.
- SQLite could restore over a database with an idle client still connected. An exclusive lock check caught an open
  WAL client before saving the previous state. This is a preflight check, not a lock across the whole restore.
  Stop the app, close Studio and run only one restore at a time.
- A WAL destination with a different page size can reject replacement. Use `--output` for a new file.
  Stage new files on the destination filesystem. A hard link publishes the checked file without a second copy or clobbering a name.

## Two checkouts, one private bucket

We started the app with production settings in one disposable checkout and a strict in-memory S3 emulator.
A signed download fetched the uploaded bytes under the project's `files/` prefix.
We saved a snapshot at count 4, then incremented the running app to 5.

A second checkout used different credentials to list and restore the snapshot to a new file.
The local Studio proxy returned 4. Incrementing the copy to 6 left the first app at 5 and the normal development database empty.
After an abrupt shutdown with a nonempty WAL, in-place recovery kept 5 in the safety copy
and the restarted app returned 4.

Run `bun run test:tools` for the [live snapshot](../../scripts/db-backup/index.test.ts),
[recovery](../../scripts/db-restore/index.test.ts) and [emulated S3](../../scripts/db-backup/tests/s3.test.ts) regressions.
In separate copies we replaced the snapshot with a raw copy, skipped integrity checks, removed the lock check
and stopped after one S3 page. The tests failed for each change.
The S3 test uses 1,001 backup keys because a one-page result can silently omit the newest object.
The emulator checks signatures, not a real provider's permission policies or retention guarantees.
