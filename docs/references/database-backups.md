# Database backups

The [3-2-1 rule](https://www.cisa.gov/sites/default/files/publications/data_backup_options.pdf)
calls for three copies including the original, on two types of media, with one copy offsite.
For a small VPS, an automated offsite backup is a practical start, not full 3-2-1.
Use separate credentials and a destination that survives loss of the VPS or its account.
Do not give the VPS unrestricted control over backup history.

## Capture a consistent copy

In SQLite [WAL mode](https://sqlite.org/wal.html), committed writes can still be in the write-ahead log.
Copying just the main database file while it is live can miss them.
Use the [SQLite Online Backup API](https://sqlite.org/backup.html) or [VACUUM INTO](https://sqlite.org/lang_vacuum.html#vacuuminto)
to produce a consistent snapshot while the database is in use.

A database backup captures database contents, not uploads stored in a filesystem or object store.
Back up those bytes separately and keep versions that match the references in retained database backups.

## Plan the restore

Choose backup frequency by how much recent data you can lose.
Set retention to cover failures you might discover late, not just the latest snapshot.
Treat snapshots like production data: encrypt them, restrict access and use isolated local copies only when authorized.

Regularly restore into an isolated environment.
Check database integrity, read representative records and open an upload referenced by those records.
Record how long recovery takes and check it against how much downtime you can tolerate.
